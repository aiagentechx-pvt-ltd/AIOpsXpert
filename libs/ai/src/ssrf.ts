/**
 * SSRF protection for tenant-configurable endpoint URLs (Azure OpenAI, self-hosted
 * LLM proxies, Ollama, etc.). Validates the URL before the HTTP client ever touches it.
 *
 * Defence layers:
 *   1. Scheme must be https (or http only if ALLOW_HTTP_ENDPOINT=true, dev-only).
 *   2. Hostname must not resolve to a private/loopback/link-local IP range — checked
 *      by direct string match against the host part (catches IPs in URL).
 *   3. Well-known metadata service addresses are blocked regardless of hostname label.
 *
 * DNS rebinding (hostname → private IP after validation) is not addressed here —
 * that layer belongs in egress firewall / outbound proxy configuration. This validator
 * stops accidental or naive SSRF where the client-supplied URL already contains a
 * private address or `localhost`.
 *
 * Throws {@link SsrfBlockedError} (pure domain error) so the global exception filter
 * maps it to HTTP 422 without framework leakage.
 */

import { SsrfBlockedError } from '@aiopsxpert/domain';

// Private IPv4 CIDR ranges as simple prefix / range checks.
const BLOCKED_IPV4_PREFIXES = [
  '0.',        // 0.0.0.0/8 — "this" network
  '10.',       // 10.0.0.0/8
  '127.',      // 127.0.0.0/8 — loopback
  '169.254.',  // 169.254.0.0/16 — link-local / AWS metadata
  '192.168.',  // 192.168.0.0/16
];

// 172.16.0.0/12 covers 172.16.x.x – 172.31.x.x
function isBlockedRfc1918_172(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts[0] !== '172') return false;
  const second = parseInt(parts[1], 10);
  return second >= 16 && second <= 31;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'ip6-localhost',
  'ip6-loopback',
  'broadcasthost',
]);

// Blocked IPv6 patterns — covers ::1, fc00::/7, fe80::/10.
const BLOCKED_IPV6_PREFIXES = [
  '::1',
  'fc',
  'fd',
  'fe80',
  '::ffff:',  // IPv4-mapped
];

function isBlockedIpv6(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[/, '').replace(/\]$/, '');
  return BLOCKED_IPV6_PREFIXES.some((p) => h.startsWith(p));
}

function isPrivateHost(host: string): boolean {
  const lower = host.toLowerCase();

  if (BLOCKED_HOSTNAMES.has(lower)) return true;
  if (BLOCKED_IPV4_PREFIXES.some((p) => lower.startsWith(p))) return true;
  if (isBlockedRfc1918_172(lower)) return true;
  if (isBlockedIpv6(lower)) return true;

  return false;
}

/**
 * Validate an endpoint URL is safe to use as an outbound LLM provider target.
 * Throws {@link SsrfBlockedError} if the URL is blocked; returns silently if OK.
 *
 * @param rawUrl  The raw URL string from user / tenant config.
 * @param allowHttp  Allow http:// — ONLY for local dev. Never set in production.
 */
export function assertSafeEndpointUrl(rawUrl: string, allowHttp = false): void {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError(rawUrl);
  }

  const scheme = parsed.protocol;
  if (scheme !== 'https:' && !(allowHttp && scheme === 'http:')) {
    throw new SsrfBlockedError(rawUrl);
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateHost(host)) {
    throw new SsrfBlockedError(rawUrl);
  }
}
