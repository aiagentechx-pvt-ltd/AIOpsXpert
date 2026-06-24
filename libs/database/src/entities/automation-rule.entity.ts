import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { AutomationTriggerEvent, AutomationCondition, AutomationAction } from '@aiopsxpert/domain';

@Entity('automation_rules')
export class AutomationRuleEntity extends BaseTenantEntity {
  @Column()
  name!: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @Column({ type: 'enum', enum: AutomationTriggerEvent, name: 'trigger_event' })
  @Index()
  triggerEvent!: AutomationTriggerEvent;

  @Column({ type: 'jsonb' })
  conditions!: AutomationCondition[];

  @Column({ type: 'jsonb' })
  actions!: AutomationAction[];

  @Column({ name: 'execution_count', type: 'int', default: 0 })
  executionCount!: number;

  @Column({ name: 'last_executed_at', nullable: true, type: 'timestamp' })
  lastExecutedAt?: Date;
}
