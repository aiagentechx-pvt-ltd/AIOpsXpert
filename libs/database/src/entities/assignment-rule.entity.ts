import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { AssignmentRule, AssignmentRuleConditions, AssignmentRuleStrategy } from '@aiopsxpert/domain';

@Entity('assignment_rules')
export class AssignmentRuleEntity extends BaseTenantEntity implements AssignmentRule {
  @Column()
  name!: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @Column({ type: 'int' })
  priority!: number;

  @Column({ type: 'jsonb' })
  conditions!: AssignmentRuleConditions;

  @Column({ type: 'jsonb' })
  strategy!: AssignmentRuleStrategy;
}
