import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { EscalationTriggerCondition, EscalationActionType } from '@aiopsxpert/domain';

@Entity('escalation_rules')
export class EscalationRuleEntity extends BaseTenantEntity {
  @Column()
  name!: string;

  @Column({ type: 'enum', enum: EscalationTriggerCondition, name: 'trigger_condition' })
  triggerCondition!: EscalationTriggerCondition;

  @Column({ name: 'delay_minutes', type: 'int' })
  delayMinutes!: number;

  @Column({ nullable: true })
  priority?: string;

  @Column({ type: 'enum', enum: EscalationActionType, name: 'escalation_action' })
  escalationAction!: EscalationActionType;

  @Column({ name: 'notify_user_ids', type: 'jsonb', default: [] })
  notifyUserIds!: string[];

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
