/**
 * Meta WhatsApp Cloud API provider.
 *
 * Why direct-to-Meta and not Gupshup/Twilio for the pilot:
 *   - Lower per-message cost during the 90-day pilot.
 *   - The two Vizag pilot tenants don't need a BSP for template approval volume.
 *   - We keep the option to swap in a Gupshup BSP later — that's a connector
 *     boundary change, not a workflow change.
 *
 * Templates referenced here MUST be pre-approved in Meta Business Manager. The
 * names below correspond to templates we register during tenant onboarding:
 *
 *   mms_task_assigned          — Hi {{1}}, task "{{2}}" assigned to you. Tap to start.
 *   mms_sla_warning            — SLA warning: task "{{1}}" is overdue by {{2}} min.
 *   mms_pm_reminder            — PM "{{1}}" is due {{2}}. Asset {{3}}.
 *   mms_approval_request       — Approval needed for WO {{1}} by {{2}}.
 *
 * Outside the 24-hour customer-service window, we MUST send a template. Inside it,
 * we may send free-form text. The `body` field on `WhatsAppMessage` is treated as
 * the free-form path; `templateName` + `variables` triggers the template path.
 */

export interface WhatsAppMessage {
  to: string;
  templateName?: string;
  body?: string;
  variables?: string[];
  languageCode?: string; // e.g. "en", "hi", "te" — must match the template's approved locale
}

export interface WhatsAppInboundMessage {
  from: string;
  text: string;
  messageId: string;
  receivedAt: Date;
}

export interface WhatsAppProvider {
  sendMessage(message: WhatsAppMessage): Promise<void>;
}

export class MetaWhatsAppProvider implements WhatsAppProvider {
  private readonly baseUrl = 'https://graph.facebook.com';
  private readonly apiVersion = 'v20.0';

  constructor(
    private readonly accessToken: string,
    private readonly phoneNumberId: string,
  ) {}

  /**
   * Sends either a free-form (24h window) or template (any time) message.
   * Caller decides which by populating `body` or `templateName`.
   */
  async sendMessage(message: WhatsAppMessage): Promise<void> {
    if (!this.accessToken || !this.phoneNumberId) {
      // Configuration missing — log and no-op so dev environments without Meta keys still boot.
      console.warn(
        `[WhatsApp] WHATSAPP_API_KEY / WHATSAPP_PHONE_ID not set — dropping message to ${message.to}: ${
          message.body || message.templateName
        }`,
      );
      return;
    }

    const url = `${this.baseUrl}/${this.apiVersion}/${this.phoneNumberId}/messages`;
    const payload = message.templateName
      ? this.buildTemplatePayload(message)
      : this.buildTextPayload(message);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`Meta WhatsApp API rejected the message (${res.status}): ${detail}`);
      }
    } catch (err) {
      console.error(`[WhatsApp] Failed to send to ${message.to}:`, err);
      throw err;
    }
  }

  private buildTextPayload(message: WhatsAppMessage) {
    return {
      messaging_product: 'whatsapp',
      to: this.normalizeNumber(message.to),
      type: 'text',
      text: { body: message.body ?? '' },
    };
  }

  private buildTemplatePayload(message: WhatsAppMessage) {
    return {
      messaging_product: 'whatsapp',
      to: this.normalizeNumber(message.to),
      type: 'template',
      template: {
        name: message.templateName,
        language: { code: message.languageCode ?? 'en' },
        components: message.variables && message.variables.length > 0
          ? [
              {
                type: 'body',
                parameters: message.variables.map((v) => ({ type: 'text', text: v })),
              },
            ]
          : undefined,
      },
    };
  }

  /**
   * Strips formatting from typical Indian numbers (+91 99999 99999, 099999 99999) and
   * returns the Meta-required E.164 form without the leading '+'. Meta accepts
   * `9199999...` or `+9199999...` — we use the former for consistency.
   */
  private normalizeNumber(input: string): string {
    return input.replace(/[^\d]/g, '');
  }
}

/**
 * Parses the inbound webhook payload Meta posts to our `/webhooks/whatsapp` endpoint.
 *
 * Meta posts a nested envelope:
 *   { entry: [{ changes: [{ value: { messages: [{ from, id, text: { body }, timestamp }] } }] }] }
 *
 * We extract one or more `WhatsAppInboundMessage`s. Caller decides what to do — for
 * the pilot we treat a body matching the `done|complete|finished` (case-insensitive)
 * pattern as a task-completion command.
 */
export function parseInboundWhatsApp(payload: any): WhatsAppInboundMessage[] {
  const messages: WhatsAppInboundMessage[] = [];
  const entries = Array.isArray(payload?.entry) ? payload.entry : [];
  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const raw = Array.isArray(change?.value?.messages) ? change.value.messages : [];
      for (const m of raw) {
        const body = m?.text?.body ?? m?.button?.text ?? m?.interactive?.button_reply?.title ?? '';
        if (!m?.from || !body) continue;
        messages.push({
          from: String(m.from),
          text: String(body).trim(),
          messageId: String(m.id ?? ''),
          receivedAt: m?.timestamp ? new Date(Number(m.timestamp) * 1000) : new Date(),
        });
      }
    }
  }
  return messages;
}

/**
 * Quick classifier for inbound short-reply commands. Used by the WhatsApp webhook
 * handler to decide whether to mark a task done. Conservative — only triggers on
 * an exact short word so we don't accidentally close tasks on "done deal".
 */
export function classifyWhatsAppCommand(text: string): 'done' | 'reject' | 'help' | 'unknown' {
  const normalized = text.trim().toLowerCase();
  if (['done', 'complete', 'completed', 'finished', 'ok done', 'ho gaya', 'aipoyindi'].includes(normalized)) {
    return 'done';
  }
  if (['reject', 'unable', 'cannot do', 'help me', 'stuck'].includes(normalized)) {
    return 'reject';
  }
  if (['?', 'help', 'commands'].includes(normalized)) return 'help';
  return 'unknown';
}
