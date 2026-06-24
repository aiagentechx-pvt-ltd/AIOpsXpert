import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { IndustryType, PmCategoryConfig } from '@aiopsxpert/domain';

@Entity({ name: 'pm_category_config' })
@Index(['tenantId', 'code'], { unique: true })
export class PmCategoryConfigEntity extends BaseTenantEntity implements Omit<PmCategoryConfig, keyof BaseTenantEntity> {
  @Column({ type: 'varchar', length: 100 })
  code!: string;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'enum', enum: IndustryType })
  industryType!: IndustryType;

  @Column({ name: 'is_custom', default: true })
  isCustom!: boolean;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
