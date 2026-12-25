import { Column, Entity, Unique } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { Designation, DesignationTier, RoleType } from '@aiopsxpert/domain';

@Entity('designations')
@Unique('UQ_designations_tenant_code', ['tenantId', 'code'])
export class DesignationEntity extends BaseTenantEntity implements Designation {
  @Column()
  name!: string;

  @Column()
  code!: string;

  @Column({ type: 'jsonb', name: 'default_role_types' })
  defaultRoleTypes!: RoleType[];

  @Column({ type: 'enum', enum: DesignationTier })
  tier!: DesignationTier;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
