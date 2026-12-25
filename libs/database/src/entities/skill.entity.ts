import { Column, Entity, Unique } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { Skill } from '@aiopsxpert/domain';

@Entity('skills')
@Unique('UQ_skills_tenant_code', ['tenantId', 'code'])
export class SkillEntity extends BaseTenantEntity implements Skill {
  @Column()
  name!: string;

  @Column()
  code!: string;

  @Column({ type: 'varchar' })
  category!: 'technical' | 'safety' | 'certification' | 'general';

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
