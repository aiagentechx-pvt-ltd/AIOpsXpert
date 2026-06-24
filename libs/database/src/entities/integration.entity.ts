import { Column, Entity, Index } from 'typeorm';
import { IntegrationAuthType, IntegrationProtocol, IntegrationStatus } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'integration' })
export class IntegrationEntity extends BaseTenantEntity {


  @Column({ name: 'system_name' })
  systemName!: string;

  @Column()
  type!: 'inbound' | 'outbound';

  @Column({ type: 'enum', enum: IntegrationProtocol })
  protocol!: IntegrationProtocol;

  @Column({ name: 'auth_type', type: 'enum', enum: IntegrationAuthType })
  authType!: IntegrationAuthType;

  @Column({ type: 'jsonb', default: {} })
  config!: Record<string, unknown>;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}

@Entity({ name: 'integration_log' })
export class IntegrationLogEntity extends BaseTenantEntity {


  @Column({ name: 'integration_id' })
  integrationId!: string;

  @Column({ name: 'event_type' })
  eventType!: string;

  @Column({ type: 'jsonb', default: {} })
  payload!: Record<string, unknown>;

  @Column({ type: 'enum', enum: IntegrationStatus })
  status!: IntegrationStatus;

  @Column({ name: 'error_message', nullable: true })
  errorMessage?: string;

  @Column({ name: 'retry_count', default: 0 })
  retryCount!: number;
}

@Entity({ name: 'data_mapping' })
export class DataMappingEntity extends BaseTenantEntity {


  @Column({ name: 'integration_id' })
  integrationId!: string;

  @Column({ name: 'source_field' })
  sourceField!: string;

  @Column({ name: 'target_field' })
  targetField!: string;

  @Column({ name: 'transformation_rule', nullable: true })
  transformationRule?: string;
}

@Entity({ name: 'connector' })
export class ConnectorEntity extends BaseTenantEntity {


  @Column()
  name!: string;

  @Column({ name: 'system_type' })
  systemType!: string;

  @Column({ name: 'handler_class' })
  handlerClass!: string;

  @Column({ name: 'connector_version' })
  connectorVersion!: string;
}

@Entity({ name: 'event' })
export class EventEntity extends BaseTenantEntity {


  @Column({ name: 'event_type' })
  eventType!: string;

  @Column({ name: 'source_system' })
  sourceSystem!: string;

  @Column({ type: 'jsonb', default: {} })
  payload!: Record<string, unknown>;

  @Column({ name: 'correlation_id' })
  correlationId!: string;

  @Column({ name: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt?: Date;

  @Column({ type: 'enum', enum: IntegrationStatus, default: IntegrationStatus.Pending })
  status!: IntegrationStatus;

  @Column({ name: 'request_id', nullable: true })
  requestId?: string;

  @Column({ name: 'trace_id', nullable: true })
  traceId?: string;

  @Column({ name: 'api_version', nullable: true })
  apiVersion?: string;

  @Column({ name: 'event_version', nullable: true })
  eventVersion?: string;

  @Column({ name: 'connector_version', nullable: true })
  connectorVersion?: string;
}
