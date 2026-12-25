import * as crypto from 'crypto';
import { Connector } from './index';
import { JsonObject } from '@aiopsxpert/domain';
import { PublishEventInput } from '@aiopsxpert/event-bus';

export interface RazorpayPlan {
  id: string;
  entity: 'plan';
  interval: number;
  period: 'monthly' | 'quarterly' | 'yearly';
  item: { id: string; name: string; amount: number; currency: string };
  notes: Record<string, string>;
  created_at: number;
}

export interface RazorpaySubscription {
  id: string;
  entity: 'subscription';
  plan_id: string;
  status: 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'cancelled' | 'completed' | 'expired';
  current_start: number | null;
  current_end: number | null;
  ended_at: number | null;
  quantity: number;
  total_count: number;
  paid_count: number;
  remaining_count: number;
  short_url: string;
  notes: Record<string, string>;
  charge_at: number;
  start_at: number;
  end_at: number;
}

export interface RazorpayCreateSubscriptionInput {
  /** Razorpay plan_id (e.g. "plan_Xy…") */
  planId: string;
  tenantId: string;
  /** Number of billing cycles. -1 = forever. */
  totalCount?: number;
  /** ISO timestamp for when billing should start. Defaults to now. */
  startAt?: Date;
  notifyInfo?: {
    notify_phone?: string;
    notify_email?: string;
  };
}

export interface RazorpayWebhookEvent {
  entity: string;
  account_id: string;
  event: string;
  contains: string[];
  payload: Record<string, { entity: Record<string, unknown> }>;
  created_at: number;
}

const RAZORPAY_API = 'https://api.razorpay.com/v1';

/**
 * Verify the `x-razorpay-signature` header sent with every Razorpay webhook.
 * Uses constant-time comparison to prevent timing attacks.
 *
 * @param rawBody  Raw request body string (before JSON.parse)
 * @param signature  Value of the `x-razorpay-signature` header
 * @param webhookSecret  The Razorpay webhook secret (from the dashboard)
 */
export function verifyRazorpayWebhookSignature(rawBody: string, signature: string, webhookSecret: string): boolean {
  if (!webhookSecret || !signature) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
  } catch {
    // timingSafeEqual throws when the lengths differ, so the signature is wrong.
    return false;
  }
}

export class RazorpayConnector implements Connector {
  constructor(
    private readonly apiKey: string,
    private readonly apiSecret: string,
  ) {}

  // ─── Auth helper ───────────────────────────────────────────────────────────

  private authHeader(): string {
    return 'Basic ' + Buffer.from(`${this.apiKey}:${this.apiSecret}`).toString('base64');
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${RAZORPAY_API}${path}`, {
      method,
      headers: {
        Authorization: this.authHeader(),
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const json = await res.json() as any;
    if (!res.ok) {
      throw new Error(`Razorpay ${method} ${path} failed (${res.status}): ${json?.error?.description ?? res.statusText}`);
    }
    return json as T;
  }

  // ─── Plans ─────────────────────────────────────────────────────────────────

  async createPlan(opts: {
    name: string;
    amountPaise: number;
    currency?: string;
    period: RazorpayPlan['period'];
    interval?: number;
    notes?: Record<string, string>;
  }): Promise<RazorpayPlan> {
    return this.request<RazorpayPlan>('POST', '/plans', {
      period: opts.period,
      interval: opts.interval ?? 1,
      item: {
        name: opts.name,
        amount: opts.amountPaise,
        currency: opts.currency ?? 'INR',
        description: opts.name,
      },
      notes: opts.notes ?? {},
    });
  }

  async fetchPlan(planId: string): Promise<RazorpayPlan> {
    return this.request<RazorpayPlan>('GET', `/plans/${planId}`);
  }

  // ─── Subscriptions ─────────────────────────────────────────────────────────

  async createSubscription(input: RazorpayCreateSubscriptionInput): Promise<RazorpaySubscription> {
    const startAtEpoch = input.startAt ? Math.floor(input.startAt.getTime() / 1000) : undefined;

    const body: Record<string, unknown> = {
      plan_id: input.planId,
      total_count: input.totalCount ?? -1,
      quantity: 1,
      notes: { tenantId: input.tenantId },
    };

    if (startAtEpoch) body.start_at = startAtEpoch;
    if (input.notifyInfo) body.notify_info = input.notifyInfo;

    return this.request<RazorpaySubscription>('POST', '/subscriptions', body);
  }

  async fetchSubscription(subscriptionId: string): Promise<RazorpaySubscription> {
    return this.request<RazorpaySubscription>('GET', `/subscriptions/${subscriptionId}`);
  }

  async cancelSubscription(subscriptionId: string, cancelAtEnd = true): Promise<RazorpaySubscription> {
    return this.request<RazorpaySubscription>('POST', `/subscriptions/${subscriptionId}/cancel`, {
      cancel_at_cycle_end: cancelAtEnd ? 1 : 0,
    });
  }

  // ─── UPI Autopay ──────────────────────────────────────────────────────────
  // Razorpay Subscriptions natively support UPI Autopay (eNACH / UPI mandate).
  // The client uses the checkout.js to authenticate; we just expose the hosted
  // link so the UI can redirect.

  getCheckoutLink(subscription: RazorpaySubscription): string {
    return subscription.short_url;
  }

  // ─── Webhook HMAC verification ─────────────────────────────────────────────

  /** See {@link verifyRazorpayWebhookSignature}. */
  verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string): boolean {
    return verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret);
  }

  // ─── Connector interface ───────────────────────────────────────────────────

  async handleInbound(event: JsonObject): Promise<PublishEventInput> {
    return {
      tenantId: String(event.account_id ?? 'unknown'),
      eventType: `razorpay.${String(event.event ?? 'unknown')}`,
      sourceSystem: 'Razorpay',
      payload: event.payload as any,
    };
  }

  async sendOutbound(data: JsonObject): Promise<JsonObject> {
    const action = String(data.action ?? '');

    if (action === 'create_subscription') {
      const sub = await this.createSubscription({
        planId: String(data.razorpayPlanId ?? data.planId),
        tenantId: String(data.tenantId),
        notifyInfo: data.notifyInfo as any,
      });
      return { success: true, subscriptionId: sub.id, checkoutUrl: sub.short_url };
    }

    if (action === 'cancel_subscription') {
      const sub = await this.cancelSubscription(String(data.subscriptionId), Boolean(data.cancelAtEnd ?? true));
      return { success: true, status: sub.status };
    }

    return { success: false, error: `Unknown action: ${action}` };
  }
}
