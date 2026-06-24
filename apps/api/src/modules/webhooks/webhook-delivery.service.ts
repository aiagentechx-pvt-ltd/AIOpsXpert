import { Injectable, Inject, Logger, OnModuleInit } from '@nestjs/common';
import { EVENT_BUS, EventBus } from '@aiopsxpert/domain';
import { WebhookService } from './webhook.service';
import { createHmac } from 'crypto';

@Injectable()
export class WebhookDeliveryService implements OnModuleInit {
  private readonly logger = new Logger(WebhookDeliveryService.name);

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    private readonly webhookService: WebhookService,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe('*', async (event) => {
      await this.deliver(event);
    });
  }

  private async deliver(event: any): Promise<void> {
    const { tenantId, eventType } = event;
    if (!tenantId || !eventType) return;

    let subscriptions: any[];
    try {
      subscriptions = await this.webhookService.findActiveForEvent(tenantId, String(eventType));
    } catch {
      return;
    }

    if (!subscriptions.length) return;

    const body = JSON.stringify({ event });
    const timestamp = Date.now();

    for (const sub of subscriptions) {
      const signature = this.sign(sub.secret, timestamp, body);
      await this.deliverToSubscription(sub, body, timestamp, signature);
    }
  }

  private sign(secret: string, timestamp: number, body: string): string {
    return createHmac('sha256', secret)
      .update(`${timestamp}.${body}`)
      .digest('hex');
  }

  private async deliverToSubscription(sub: any, body: string, timestamp: number, signature: string): Promise<void> {
    const MAX_ATTEMPTS = 3;
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const res = await fetch(sub.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-MMS-Signature': `sha256=${signature}`,
            'X-MMS-Timestamp': String(timestamp),
          },
          body,
          signal: AbortSignal.timeout(10_000),
        });

        if (res.ok) {
          await this.webhookService.recordDelivery(sub.tenantId, sub, true);
          return;
        }

        lastError = new Error(`HTTP ${res.status}`);
      } catch (err) {
        lastError = err;
        if (attempt < MAX_ATTEMPTS) {
          await new Promise(r => setTimeout(r, attempt * 500));
        }
      }
    }

    this.logger.warn(`Webhook delivery failed after ${MAX_ATTEMPTS} attempts id=${sub.id} url=${sub.url} err=${lastError}`);
    await this.webhookService.recordDelivery(sub.tenantId, sub, false);
  }
}
