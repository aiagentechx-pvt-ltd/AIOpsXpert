import { Repository } from 'typeorm';
import { WebhookSubscription, WebhookSubscriptionRepository } from '@aiopsxpert/domain';
import { WebhookSubscriptionEntity } from '../entities/webhook-subscription.entity';

export class TypeOrmWebhookSubscriptionRepository implements WebhookSubscriptionRepository {
  constructor(private readonly repo: Repository<WebhookSubscriptionEntity>) {}

  async findByTenant(tenantId: string): Promise<WebhookSubscription[]> {
    const entities = await this.repo.find({ where: { tenantId, isDeleted: false }, order: { createdAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<WebhookSubscription | null> {
    const entity = await this.repo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.toDomain(entity) : null;
  }

  async findActiveByEventType(tenantId: string, eventType: string): Promise<WebhookSubscription[]> {
    const all = await this.repo.find({ where: { tenantId, isActive: true, isDeleted: false } });
    return all
      .filter(e => e.eventTypes.includes('*') || e.eventTypes.includes(eventType))
      .map(e => this.toDomain(e));
  }

  async save(subscription: WebhookSubscription): Promise<WebhookSubscription> {
    const entity = this.toEntity(subscription);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repo.update({ tenantId, id }, { isDeleted: true, isActive: false });
  }

  private toDomain(e: WebhookSubscriptionEntity): WebhookSubscription {
    return {
      id: e.id,
      tenantId: e.tenantId,
      url: e.url,
      eventTypes: e.eventTypes,
      secret: e.secret,
      description: e.description,
      isActive: e.isActive,
      lastDeliveredAt: e.lastDeliveredAt,
      failureCount: e.failureCount,
    };
  }

  private toEntity(d: WebhookSubscription): WebhookSubscriptionEntity {
    const e = new WebhookSubscriptionEntity();
    e.id = d.id;
    e.tenantId = d.tenantId;
    e.url = d.url;
    e.eventTypes = d.eventTypes;
    e.secret = d.secret;
    e.description = d.description;
    e.isActive = d.isActive;
    e.lastDeliveredAt = d.lastDeliveredAt;
    e.failureCount = d.failureCount;
    return e;
  }
}
