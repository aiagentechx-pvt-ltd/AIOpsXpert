import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { 
  AssetStatus, 
  WorkOrderPriority, 
  AssetType, 
  AssetOwnership, 
  AssetTransferStatus, 
  DowntimeCauseCategory 
} from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';
import { TopologyNodeEntity } from './topology-node.entity';

@Entity({ name: 'asset_category' })
@Index('IDX_asset_category_approval_status', ['tenantId', 'approvalStatus'])
export class AssetCategoryEntity extends BaseTenantEntity {

  @Column()
  name!: string;

  @Column({ name: 'industry_type' })
  industryType!: string;

  @Column({ name: 'criticality_default', type: 'enum', enum: WorkOrderPriority, default: WorkOrderPriority.Medium })
  criticalityDefault!: WorkOrderPriority;

  @Column({ name: 'approval_status', default: 'active' })
  approvalStatus!: string;

  @Column({ name: 'regulatory_approvals', type: 'jsonb', default: '[]' })
  regulatoryApprovals!: string[];

  @Column({ name: 'approved_by', nullable: true })
  approvedBy?: string;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;
}

@Entity({ name: 'asset' })
@Index(['tenantId', 'assetType', 'status'])
@Index('uq_asset_tenant_barcode', ['tenantId', 'barcodeValue'], { unique: true, where: '"barcode_value" IS NOT NULL' })
@Index('uq_asset_tenant_rfid', ['tenantId', 'rfidTagId'], { unique: true, where: '"rfid_tag_id" IS NOT NULL' })
@Index('idx_asset_import_batch', ['tenantId', 'importBatchId'])
@Index('idx_asset_topology_node', ['tenantId', 'topologyNodeId'])
export class AssetEntity extends BaseTenantEntity {

  @Column()
  name!: string;

  @Column({ name: 'category_id' })
  categoryId!: string;

  @Column({ name: 'asset_type', type: 'enum', enum: AssetType })
  assetType!: AssetType;

  @Index({ unique: true })
  @Column({ name: 'serial_number' })
  serialNumber!: string;

  @Column({ name: 'site_id' })
  siteId!: string;

  @Column({ name: 'parent_asset_id', nullable: true })
  parentAssetId?: string;

  @Column({ type: 'enum', enum: AssetStatus, default: AssetStatus.Grn })
  status!: AssetStatus;

  @Column()
  mobility!: string;

  @Column()
  deployment!: string;

  @Column({ type: 'enum', enum: AssetOwnership, default: AssetOwnership.Owned })
  ownership!: AssetOwnership;

  @Column({ name: 'ownership_vendor', nullable: true })
  ownershipVendor?: string;

  @Column({ name: 'ownership_contract_ref', type: 'varchar', nullable: true })
  ownershipContractRef?: string | null;

  @Column({ name: 'ownership_start_date', type: 'date', nullable: true })
  ownershipStartDate?: Date;

  @Column({ name: 'ownership_end_date', type: 'date', nullable: true })
  ownershipEndDate?: Date;

  @Column({ name: 'currency_code', length: 3, nullable: true })
  currencyCode?: string;

  @Column({ name: 'ownership_cost_per_month', type: 'numeric', precision: 10, scale: 2, nullable: true })
  ownershipCostPerMonth?: number;

  @Column({ name: 'grn_reference_id', nullable: true })
  grnReferenceId?: string;

  @Column({ name: 'commissioning_date', type: 'timestamptz', nullable: true })
  commissioningDate?: Date;

  @Column({ name: 'installation_date', type: 'timestamptz', nullable: true })
  installationDate?: Date;

  @Column({ nullable: true })
  manufacturer?: string;

  @Column({ nullable: true })
  model?: string;

  @Column({ name: 'warranty_expiry', type: 'date', nullable: true })
  warrantyExpiry?: Date;

  @Column({ name: 'requires_calibration', default: false })
  requiresCalibration!: boolean;

  @Column({ name: 'calibration_status', default: 'not_required' })
  calibrationStatus!: string;

  @Column({ name: 'next_calibration_date', type: 'date', nullable: true })
  nextCalibrationDate?: Date;

  @Column({ name: 'gps_enabled', default: false })
  gpsEnabled!: boolean;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  latitude?: number;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  longitude?: number;

  @Column({ name: 'qr_code', nullable: true })
  qrCode?: string;

  @Column({ name: 'nfc_tag', nullable: true })
  nfcTag?: string;

  @Column({ name: 'barcode_value', nullable: true })
  barcodeValue?: string;

  @Column({ name: 'rfid_tag_id', nullable: true })
  rfidTagId?: string;

  @Column({ name: 'custom_attributes', type: 'jsonb', nullable: true })
  customAttributes?: Record<string, any>;

  @Column({ name: 'import_batch_id', type: 'uuid', nullable: true })
  importBatchId?: string;

  @Column({ name: 'topology_node_id', type: 'uuid', nullable: true })
  topologyNodeId?: string;

  @ManyToOne(() => TopologyNodeEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'topology_node_id', foreignKeyConstraintName: 'asset_topology_node_id_fkey' })
  topologyNode?: TopologyNodeEntity;

}

@Entity({ name: 'asset_transfer_log' })
export class AssetTransferLogEntity extends BaseTenantEntity {

  @Column({ name: 'asset_id' })
  assetId!: string;

  @Column({ name: 'from_site_id' })
  fromSiteId!: string;

  @Column({ name: 'to_site_id' })
  toSiteId!: string;

  @Column({ name: 'transferred_by' })
  transferredBy!: string;

  @Column({ name: 'transferred_at', type: 'timestamptz' })
  transferredAt!: Date;

  @Column()
  reason!: string;

  @Column({ type: 'enum', enum: AssetTransferStatus })
  status!: AssetTransferStatus;

  @Column({ name: 'received_by', nullable: true })
  receivedBy?: string;

  @Column({ name: 'received_at', type: 'timestamptz', nullable: true })
  receivedAt?: Date;

  @Column({ type: 'text', nullable: true })
  notes?: string;
}

@Entity({ name: 'downtime_record' })
export class DowntimeRecordEntity extends BaseTenantEntity {

  @Column({ name: 'asset_id' })
  assetId!: string;

  @Column({ name: 'work_order_id', nullable: true })
  workOrderId?: string;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt?: Date;

  @Column({ name: 'duration_minutes', type: 'int', nullable: true })
  durationMinutes?: number;

  @Column({ name: 'cause_category', type: 'enum', enum: DowntimeCauseCategory })
  causeCategory!: DowntimeCauseCategory;

  @Column({ name: 'reported_by' })
  reportedBy!: string;

  @Column({ name: 'reported_at', type: 'timestamptz' })
  reportedAt!: Date;

  @Column({ name: 'impact_description', type: 'text', nullable: true })
  impactDescription?: string;

  @Column({ name: 'is_planned', default: false })
  isPlanned!: boolean;
}

@Entity({ name: 'component' })
export class ComponentEntity extends BaseTenantEntity {

  @Column({ name: 'asset_id' })
  assetId!: string;

  @Column()
  name!: string;

  @Column()
  type!: string;
}
