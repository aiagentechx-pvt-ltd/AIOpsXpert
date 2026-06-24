import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { Skill } from '@aiopsxpert/domain';

@Entity('skills')
export class SkillEntity extends BaseTenantEntity implements Skill {
  @Column()
  name!: string;

  @Column({ unique: true })
  code!: string;

  @Column({ type: 'varchar' })
  category!: 'technical' | 'safety' | 'certification' | 'general';

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
