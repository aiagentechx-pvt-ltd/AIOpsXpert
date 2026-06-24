import { Injectable, Inject } from '@nestjs/common';
import { WEBHOOK_SUBSCRIPTION_REPOSITORY, WebhookSubscriptionRepository, WebhookSubscription, TenantContext, EntityNotFoundError } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { randomBytes } from 'crypto';

export interface RegisterWebhookDto {
  url: string;
  eventTypes: string[];
  description?: string;
}

@Injectable()
export class WebhookService {
  constructor(
    @Inject(WEBHOOK_SUBSCRIPTION_REPOSITORY)
    private readonly repo: WebhookSubscriptionRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listSubscriptions(): Promise<WebhookSubscription[]> {
    return this.repo.findByTenant(this.tenantId);
  }

  async register(dto: RegisterWebhookDto): Promise<WebhookSubscription> {
    const subscription: WebhookSubscription = {
      id: uuidv4(),
      tenantId: this.tenantId,
      url: dto.url,
      eventTypes: dto.eventTypes,
      description: dto.description,
      secret: randomBytes(32).toString('hex'),
      isActive: true,
      failureCount: 0,
    };
    return this.repo.save(subscription);
  }

  async delete(id: string): Promise<void> {
    const existing = await this.repo.findById(this.tenantId, id);
    if (!existing) throw new EntityNotFoundError('WebhookSubscription', id);
    return this.repo.delete(this.tenantId, id);
  }

  async getById(id: string): Promise<WebhookSubscription> {
    const sub = await this.repo.findById(this.tenantId, id);
    if (!sub) throw new EntityNotFoundError('WebhookSubscription', id);
    return sub;
  }

  async findActiveForEvent(tenantId: string, eventType: string): Promise<WebhookSubscription[]> {
    return this.repo.findActiveByEventType(tenantId, eventType);
  }

  async recordDelivery(tenantId: string, sub: WebhookSubscription, success: boolean): Promise<void> {
    await this.repo.save({
      ...sub,
      lastDeliveredAt: new Date(),
      failureCount: success ? 0 : sub.failureCount + 1,
      isActive: !success && sub.failureCount + 1 >= 5 ? false : sub.isActive,
    });
  }
}
