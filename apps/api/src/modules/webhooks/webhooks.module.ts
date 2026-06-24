import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { AppDataSource, WebhookSubscriptionEntity, TypeOrmWebhookSubscriptionRepository } from '@aiopsxpert/database';
import { WEBHOOK_SUBSCRIPTION_REPOSITORY, TenantContext } from '@aiopsxpert/domain';
import { WebhookService } from './webhook.service';
import { WebhookDeliveryService } from './webhook-delivery.service';
import { WebhookController } from './webhook.controller';

@Module({
  controllers: [WebhookController],
  providers: [
    WebhookService,
    WebhookDeliveryService,
    {
      provide: WEBHOOK_SUBSCRIPTION_REPOSITORY,
      useFactory: () => new TypeOrmWebhookSubscriptionRepository(AppDataSource.getRepository(WebhookSubscriptionEntity)),
    },
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
  ],
  exports: [WebhookService],
})
export class WebhooksModule {}
