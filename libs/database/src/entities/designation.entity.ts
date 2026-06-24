import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { Designation, DesignationTier, RoleType } from '@aiopsxpert/domain';

@Entity('designations')
export class DesignationEntity extends BaseTenantEntity implements Designation {
  @Column()
  name!: string;

  @Column({ unique: true })
  code!: string;

  @Column({ type: 'jsonb', name: 'default_role_types' })
  defaultRoleTypes!: RoleType[];

  @Column({ type: 'enum', enum: DesignationTier })
  tier!: DesignationTier;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
