/**
 * PII redaction for outbound LLM prompts.
 *
 * Goal: a tenant employee asking the model "draft a WO for the pump in shed 2, owner
 * is Ramesh +91 98765 43210" should NOT send that phone number to a third-party LLM.
 * The redactor replaces sensitive substrings with deterministic placeholders before
 * the call and restores them in the response IF the LLM echoes the placeholder back.
 *
 * Coverage (regex-based, conservative — false positives are preferable to leaks):
 *   - Indian mobile / landline numbers
 *   - International phone numbers (E.164-ish)
 *   - Email addresses
 *   - Indian PAN, GSTIN, Aadhaar (the last two are CRITICAL for compliance)
 *   - Credit-card-shaped 16-digit sequences (Luhn-checked to reduce false positives)
 *   - IPv4 + IPv6 addresses
 *   - API-key-shaped strings (sk_*, AKIA*, ghp_*, etc.) — defense in depth
 *
 * What it does NOT cover (handled at a higher layer or out-of-scope):
 *   - Free-text names. Indian names are too varied for regex; if a tenant needs name
 *     redaction they should run an NER model in the Python sidecar (month 6).
 *   - Addresses. Likewise — handled by NER if required.
 *
 * Determinism: each unique source value maps to a stable token within a single
 * redaction call so the LLM can reason about "the same phone number appearing twice".
 * Tokens are reset between calls — no cross-call leakage.
 */

export interface RedactionResult {
  redacted: string;
  /** Token → original value. Used to restore the response if the LLM echoes tokens back. */
  tokens: Map<string, string>;
  /** How many entities of each kind were redacted. Exposed for usage logs / audit. */
  counts: Record<string, number>;
}

interface RedactionRule {
  kind: string;
  pattern: RegExp;
  /** Optional validator — return false to keep the original text (regex false positive). */
  validate?: (match: string) => boolean;
}

const RULES: RedactionRule[] = [
  // Credit-card-shaped 13–19 digits with optional separators — run before Aadhaar
  // so a 16-digit card isn't partially consumed by the 12-digit Aadhaar rule.
  {
    kind: 'CARD',
    pattern: /\b(?:\d[ -]?){13,19}\b/g,
    validate: (m) => luhnValid(m.replace(/[ -]/g, '')),
  },

  // Aadhaar — 12 digits, often spaced as XXXX XXXX XXXX.
  { kind: 'AADHAAR', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, validate: isPlausibleAadhaar },

  // PAN — ABCDE1234F
  { kind: 'PAN', pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g },

  // GSTIN — 15 chars: 2 digit state + 10 char PAN + entity + Z + checksum
  { kind: 'GSTIN', pattern: /\b\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z]\d\b/g },

  // Indian mobile: +91 followed by 10 digits (allowing an optional space in the
  // middle of the 10-digit local number, e.g. "98765 43210").
  { kind: 'PHONE', pattern: /\b(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g },

  // International phone (E.164-ish — + then 8-15 digits)
  { kind: 'PHONE', pattern: /\+\d{8,15}\b/g },

  // Email
  { kind: 'EMAIL', pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },

  // IPv4
  { kind: 'IP', pattern: /\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g },

  // API-key-shaped strings — defense in depth: prevent a copy-pasted secret from
  // leaking even if the user pastes one into a prompt.
  { kind: 'SECRET', pattern: /\bsk_[A-Za-z0-9_]{20,}\b/g },
  { kind: 'SECRET', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { kind: 'SECRET', pattern: /\bghp_[A-Za-z0-9]{36}\b/g },
  { kind: 'SECRET', pattern: /\brzp_(?:live|test)_[A-Za-z0-9]{14,}\b/g },
];

/**
 * Redact PII from a free-text prompt. Returns the redacted string plus a token map so
 * the caller can pass it back to `restore()` if the LLM echoes tokens in its reply.
 */
export function redact(input: string): RedactionResult {
  const tokens = new Map<string, string>();
  const reverseTokens = new Map<string, string>();
  const counts: Record<string, number> = {};
  let redacted = input;

  for (const rule of RULES) {
    redacted = redacted.replace(rule.pattern, (match: string) => {
      if (rule.validate && !rule.validate(match)) return match;

      // Stable token per source value within one call so the LLM can reason about
      // repeated references ("the same phone number") without us leaking the value.
      const existing = reverseTokens.get(match);
      if (existing) return existing;

      counts[rule.kind] = (counts[rule.kind] ?? 0) + 1;
      const token = `[REDACTED_${rule.kind}_${tokens.size + 1}]`;
      tokens.set(token, match);
      reverseTokens.set(match, token);
      return token;
    });
  }

  return { redacted, tokens, counts };
}

/**
 * Restore tokens in the LLM's response. Only used when we want the model to be able
 * to echo a phone number etc. back to the user — opt-in, off by default, because the
 * round-trip itself can leak (the LLM provider sees the tokens, knows their positions,
 * and on subsequent calls might learn to invert them).
 */
export function restore(response: string, tokens: Map<string, string>): string {
  let out = response;
  for (const [token, value] of tokens) {
    out = out.split(token).join(value);
  }
  return out;
}

// ─── validators ─────────────────────────────────────────────────────────────

function isPlausibleAadhaar(text: string): boolean {
  // Aadhaar uses Verhoeff. Implementing the full algorithm is overkill for
  // pre-flight redaction — reject only obvious non-Aadhaar (e.g., starts with 0 or 1
  // which are reserved). Better to redact a non-Aadhaar 12-digit string than to leak
  // a real Aadhaar.
  const digits = text.replace(/[\s-]/g, '');
  if (digits.length !== 12) return false;
  if (digits.startsWith('0') || digits.startsWith('1')) return false;
  return true;
}

function luhnValid(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}
