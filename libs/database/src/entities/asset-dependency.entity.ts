import { Check, Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { AssetDependencyCriticality, AssetDependencyType } from '@aiopsxpert/domain';

@Entity({ name: 'asset_dependency' })
@Index('idx_asset_dep_tenant_source', ['tenantId', 'sourceAssetId'])
@Index('idx_asset_dep_tenant_dependent', ['tenantId', 'dependentAssetId'])
@Index('uq_asset_dep_tenant_pair', ['tenantId', 'sourceAssetId', 'dependentAssetId'], {
  unique: true,
  where: '"is_deleted" = false',
})
@Check('no_self_dependency', '"source_asset_id" <> "dependent_asset_id"')
export class AssetDependencyEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'source_asset_id', type: 'uuid' })
  sourceAssetId!: string;

  @Column({ name: 'dependent_asset_id', type: 'uuid' })
  dependentAssetId!: string;

  @Column({ name: 'dependency_type', type: 'enum', enum: AssetDependencyType, enumName: 'asset_dependency_type_enum' })
  dependencyType!: AssetDependencyType;

  @Column({ type: 'enum', enum: AssetDependencyCriticality, default: AssetDependencyCriticality.Hard })
  criticality!: AssetDependencyCriticality;

  @Column({ type: 'text', nullable: true })
  notes?: string;
}
