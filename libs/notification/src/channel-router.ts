import { WhatsAppProvider } from './whatsapp.provider';
import { PushNotificationProvider } from './firebase.provider';

/**
 * Pure channel selection logic for notifications.
 *
 * Why pure: the routing decision (which channel(s) to use, in what order, fallback
 * chain) must be testable without touching Meta, Firebase, SMTP, or SMS APIs. The
 * router decides — providers send.
 *
 * Channel priority (default order):
 *   1. WhatsApp  — Indian factory floor's de-facto comms; richest format.
 *   2. Push      — instant when the mobile app is foregrounded.
 *   3. Email     — durable archive for supervisors/finance.
 *   4. SMS       — last-resort fallback when WhatsApp is undeliverable.
 *
 * Each step is short-circuiting: as soon as a channel succeeds, we stop. SLA-breach
 * alerts override the user's mute settings (you can't opt out of compliance pings).
 */

export type NotificationChannel = 'whatsapp' | 'push' | 'email' | 'sms' | 'inApp';

export interface NotificationPreference {
  userId: string;
  channels: Record<NotificationChannel, boolean>;
  preferredLocale?: string; // e.g. "te", "hi", "en"
  preferredOrder?: NotificationChannel[];
  /** When true, mandatory channels (SLA, compliance) override the per-channel mutes. */
  honorOverrides?: boolean;
}

export interface NotificationRecipient {
  userId: string;
  phoneNumber?: string;
  pushTokens?: string[];
  email?: string;
  smsNumber?: string;
  locale?: string;
}

export interface ChannelMessage {
  title: string;
  /** Plain-text body for free-form channels (push, SMS, in-app). */
  body: string;
  /** Optional WhatsApp template name (pre-approved by Meta). */
  whatsappTemplate?: string;
  /** Variable substitutions used by the WhatsApp template. */
  whatsappVariables?: string[];
  /** When true, the router ignores user opt-outs (used for SLA/compliance alerts). */
  mandatory?: boolean;
  /** Free-form structured data forwarded to push payloads. */
  data?: Record<string, string>;
}

export interface ChannelSendResult {
  channel: NotificationChannel;
  ok: boolean;
  error?: string;
}

export interface SmsProvider {
  sendSms(to: string, body: string): Promise<void>;
}

export interface EmailProvider {
  sendEmail(to: string, subject: string, body: string): Promise<void>;
}

export interface InAppSink {
  recordInApp(userId: string, title: string, body: string, data?: Record<string, string>): Promise<void>;
}

export interface ChannelRouterDeps {
  whatsapp?: WhatsAppProvider;
  push?: PushNotificationProvider;
  email?: EmailProvider;
  sms?: SmsProvider;
  inApp?: InAppSink;
}

const DEFAULT_ORDER: NotificationChannel[] = ['whatsapp', 'push', 'email', 'sms', 'inApp'];

export class NotificationChannelRouter {
  constructor(private readonly deps: ChannelRouterDeps) {}

  /**
   * Sends the message via the first channel that is (a) enabled for the user and
   * (b) backed by a configured provider. Returns one result per attempted channel
   * so callers can audit-log delivery.
   *
   * Stops at the first success. SLA-breach / compliance messages set
   * `mandatory: true`; those bypass user opt-outs but still respect missing providers.
   */
  async send(
    recipient: NotificationRecipient,
    message: ChannelMessage,
    preference: NotificationPreference | null,
  ): Promise<ChannelSendResult[]> {
    const order = preference?.preferredOrder ?? DEFAULT_ORDER;
    const results: ChannelSendResult[] = [];

    for (const channel of order) {
      if (!this.canUseChannel(channel, recipient, preference, message.mandatory ?? false)) {
        continue;
      }
      const result = await this.deliver(channel, recipient, message, preference?.preferredLocale);
      results.push(result);
      if (result.ok && !message.mandatory) break;
      if (result.ok && channel !== 'inApp') {
        // In-app is always recorded as an audit trail even after another channel succeeds.
        continue;
      }
    }

    // Always record an in-app entry when a sink is available — gives users a UI history.
    if (this.deps.inApp && !results.some((r) => r.channel === 'inApp')) {
      const inAppResult = await this.deliver('inApp', recipient, message, preference?.preferredLocale);
      results.push(inAppResult);
    }

    return results;
  }

  /**
   * Convenience: send to several recipients in parallel. Returns a Map keyed by
   * `userId` so the caller can correlate failures.
   */
  async fanOut(
    recipients: NotificationRecipient[],
    message: ChannelMessage,
    preferences: Map<string, NotificationPreference | null>,
  ): Promise<Map<string, ChannelSendResult[]>> {
    const result = new Map<string, ChannelSendResult[]>();
    await Promise.all(
      recipients.map(async (r) => {
        const pref = preferences.get(r.userId) ?? null;
        result.set(r.userId, await this.send(r, message, pref));
      }),
    );
    return result;
  }

  /**
   * Decides whether a channel is eligible for delivery. Considers: provider availability,
   * recipient channel address, user opt-out status, and `mandatory` overrides.
   */
  private canUseChannel(
    channel: NotificationChannel,
    recipient: NotificationRecipient,
    preference: NotificationPreference | null,
    mandatory: boolean,
  ): boolean {
    if (preference && preference.channels[channel] === false && !mandatory) return false;
    switch (channel) {
      case 'whatsapp':
        return Boolean(this.deps.whatsapp) && Boolean(recipient.phoneNumber);
      case 'push':
        return Boolean(this.deps.push) && (recipient.pushTokens?.length ?? 0) > 0;
      case 'email':
        return Boolean(this.deps.email) && Boolean(recipient.email);
      case 'sms':
        return Boolean(this.deps.sms) && Boolean(recipient.smsNumber ?? recipient.phoneNumber);
      case 'inApp':
        return Boolean(this.deps.inApp);
    }
  }

  private async deliver(
    channel: NotificationChannel,
    recipient: NotificationRecipient,
    message: ChannelMessage,
    locale: string | undefined,
  ): Promise<ChannelSendResult> {
    try {
      switch (channel) {
        case 'whatsapp':
          await this.deps.whatsapp!.sendMessage({
            to: recipient.phoneNumber!,
            templateName: message.whatsappTemplate,
            body: message.whatsappTemplate ? undefined : message.body,
            variables: message.whatsappVariables,
            languageCode: locale ?? recipient.locale ?? 'en',
          });
          return { channel, ok: true };
        case 'push': {
          const tokens = recipient.pushTokens ?? [];
          for (const token of tokens) {
            await this.deps.push!.sendToDevice(token, message.title, message.body, message.data);
          }
          return { channel, ok: true };
        }
        case 'email':
          await this.deps.email!.sendEmail(recipient.email!, message.title, message.body);
          return { channel, ok: true };
        case 'sms':
          await this.deps.sms!.sendSms(recipient.smsNumber ?? recipient.phoneNumber!, message.body);
          return { channel, ok: true };
        case 'inApp':
          await this.deps.inApp!.recordInApp(recipient.userId, message.title, message.body, message.data);
          return { channel, ok: true };
      }
    } catch (err) {
      return { channel, ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
}
