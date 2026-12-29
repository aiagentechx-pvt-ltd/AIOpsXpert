import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AppDataSource, AuditJobRunEntity, TypeOrmAuditJobRunRepository } from '@aiopsxpert/database';
import { AUDIT_JOB_RUN_REPOSITORY } from '@aiopsxpert/domain';
import { buildSchedulerRedis } from './scheduler.connection';
import { QUEUE_INTEGRATION, QUEUE_MAINTENANCE, QUEUE_SYSTEM, queueRateLimit, schedulerRole } from './scheduler.constants';
import { SchedulerBootstrap } from './scheduler.bootstrap';
import { MaintenanceJobsProcessor } from './processors/maintenance.processor';
import { SystemJobsProcessor } from './processors/system.processor';
import { IntegrationJobsProcessor } from './processors/integration.processor';
import { AuditMirrorService } from './audit-mirror.service';
import { KafkaBridgeService } from './kafka-bridge.service';
import { MetricsModule } from '../common/metrics/metrics.module';

/** BullMQ starts a worker for each of these, and a worker takes jobs: so they exist only where jobs may run. */
const JOB_PROCESSORS = [MaintenanceJobsProcessor, SystemJobsProcessor, IntegrationJobsProcessor];

/**
 * BullMQ root for the api.
 *
 * Three queues:
 *   - maintenance-jobs: PM, calibration, predictive, OEE, escalation
 *   - system-jobs: admin rollup, FX sync, audit mirror
 *   - integration-jobs: outbound webhooks, notifications, third-party API
 *     calls — rate-limited per `queueRateLimit(QUEUE_INTEGRATION)`. Phase 3
 *     bridges Kafka domain events into this queue.
 *
 * Processors import cron-service classes from feature modules. To avoid a
 * circular module relationship, the processors resolve them at runtime via
 * `ModuleRef.get(..., { strict: false })` — same lookup pattern Nest uses
 * for cross-module providers.
 */
@Module({
  imports: [
    BullModule.forRoot({
      connection: buildSchedulerRedis(),
      defaultJobOptions: {
        removeOnComplete: { age: 86_400, count: 5_000 },
        removeOnFail: { age: 604_800, count: 1_000 },
      },
    }),
    BullModule.registerQueue(
      { name: QUEUE_MAINTENANCE },
      { name: QUEUE_SYSTEM },
      {
        name: QUEUE_INTEGRATION,
        // Rate limit on outbound queue so vendor API caps (WhatsApp, SendGrid,
        // etc.) are never exceeded by a burst. Tunable via env.
        ...(queueRateLimit(QUEUE_INTEGRATION)
          ? {
              defaultJobOptions: {
                removeOnComplete: { age: 86_400, count: 5_000 },
                removeOnFail: { age: 604_800, count: 1_000 },
              },
            }
          : {}),
      },
    ),
    MetricsModule,
  ],
  providers: [
    SchedulerBootstrap,
    ...(schedulerRole() === 'api' ? [] : JOB_PROCESSORS),
    AuditMirrorService,
    KafkaBridgeService,
    {
      provide: AUDIT_JOB_RUN_REPOSITORY,
      useFactory: () => new TypeOrmAuditJobRunRepository(AppDataSource.getRepository(AuditJobRunEntity)),
    },
  ],
  exports: [BullModule, AuditMirrorService, KafkaBridgeService],
})
export class SchedulerModule {}
