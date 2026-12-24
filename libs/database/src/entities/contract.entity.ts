import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity, BaseTenantTimestamptzEntity } from './base.entity';
import {
  ContractCoverageType,
  ContractCreditModel,
  ContractCreditStatus,
  ContractCreditTrigger,
  ServiceContractType,
} from '@aiopsxpert/domain';

@Entity({ name: 'vendor' })
// Vendor codes are unique per tenant, not globally — see migration 1782000100000.
@Index('uq_vendor_tenant_code', ['tenantId', 'vendorCode'], {
  unique: true,
  where: '"is_deleted" = false',
})
export class VendorEntity extends BaseTenantEntity {

  @Column()
  name!: string;

  @Column({ name: 'vendor_code' })
  vendorCode!: string;

  @Column({ name: 'contact_name', nullable: true })
  contactName?: string;

  @Column({ name: 'contact_phone', nullable: true })
  contactPhone?: string;

  @Column({ name: 'contact_email', nullable: true })
  contactEmail?: string;

  @Column({ type: 'text', nullable: true })
  address?: string;

  @Column({ name: 'specializations', type: 'jsonb', nullable: true })
  specializations?: string[];

  @Column({ name: 'is_internal', default: false })
  isInternal!: boolean;

  @Column({ type: 'numeric', precision: 3, scale: 2, nullable: true })
  rating?: number;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @Column({ name: 'gst_number', nullable: true })
  gstNumber?: string;

  /** Two-character Indian state code (e.g. "27" Maharashtra, "37" Andhra Pradesh).
   *  Used to decide CGST+SGST (same state as tenant) vs IGST (inter-state). */
  @Column({ name: 'state_code', length: 8, nullable: true })
  stateCode?: string;
}

@Entity({ name: 'service_contract' })
export class ServiceContractEntity extends BaseTenantEntity {

  @Column({ name: 'asset_id', nullable: true })
  assetId?: string;

  @Column({ name: 'asset_category_id', nullable: true })
  assetCategoryId?: string;

  @Column({ name: 'contract_type', type: 'enum', enum: ServiceContractType })
  contractType!: ServiceContractType;

  @Column({ name: 'vendor_id' })
  vendorId!: string;

  @Column({ name: 'contract_number' })
  contractNumber!: string;

  @Column({ name: 'start_date', type: 'date' })
  startDate!: Date;

  @Column({ name: 'end_date', type: 'date' })
  endDate!: Date;

  @Column({ name: 'coverage_type', type: 'enum', enum: ContractCoverageType })
  coverageType!: ContractCoverageType;

  @Column({ name: 'response_sla_minutes', type: 'int', nullable: true })
  responseSlaMinutes?: number;

  @Column({ name: 'resolution_sla_minutes', type: 'int', nullable: true })
  resolutionSlaMinutes?: number;

  @Column({ name: 'currency_code', length: 3, nullable: true })
  currencyCode?: string;

  @Column({ name: 'cost_per_period', type: 'numeric', precision: 12, scale: 2, nullable: true })
  costPerPeriod?: number;

  @Column({ name: 'cost_period', nullable: true }) // 'monthly' | 'quarterly' | 'annually'
  costPeriod?: string;

  @Column({ name: 'auto_renew', default: false })
  autoRenew!: boolean;

  @Column({ name: 'renewal_reminder_days', type: 'int', nullable: true })
  renewalReminderDays?: number;

  @Column({ name: 'terms_document_url', nullable: true })
  termsDocumentUrl?: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  // Credit policy — see docs/architecture/contract-credit-engine.md
  @Column({
    name: 'credit_model',
    type: 'varchar',
    length: 32,
    default: ContractCreditModel.None,
  })
  creditModel!: ContractCreditModel;

  @Column({ name: 'credit_unit_amount', type: 'numeric', precision: 14, scale: 2, nullable: true })
  creditUnitAmount?: number;

  @Column({ name: 'credit_cap_per_month', type: 'numeric', precision: 14, scale: 2, nullable: true })
  creditCapPerMonth?: number;

  @Column({ name: 'grace_period_minutes', type: 'int', nullable: true })
  gracePeriodMinutes?: number;
}

@Entity({ name: 'contract_credit_event' })
@Index('IDX_contract_credit_event_tenant_status', ['tenantId', 'status'])
// The migration owns IDX_contract_credit_event_contract on (tenant_id, contract_id, breach_started_at DESC): @Index cannot express a descending column.
@Index('IDX_contract_credit_event_contract', { synchronize: false })
// The migration owns IDX_contract_credit_event_asset on (tenant_id, asset_id, breach_started_at DESC): @Index cannot express a descending column.
@Index('IDX_contract_credit_event_asset', { synchronize: false })
// The credit engine's idempotency key: one live credit per tenant, contract and work order.
@Index('IDX_contract_credit_event_workorder_unique', ['tenantId', 'contractId', 'workOrderId'], {
  unique: true,
  where: '"work_order_id" IS NOT NULL AND "is_deleted" = false',
})
export class ContractCreditEventEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'contract_id', type: 'uuid' })
  contractId!: string;

  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'work_order_id', type: 'uuid', nullable: true })
  workOrderId?: string;

  @Column({ name: 'downtime_event_id', type: 'uuid', nullable: true })
  downtimeEventId?: string;

  @Column({ name: 'trigger', type: 'varchar', length: 32 })
  trigger!: ContractCreditTrigger;

  @Column({ name: 'breach_started_at', type: 'timestamptz' })
  breachStartedAt!: Date;

  @Column({ name: 'breach_ended_at', type: 'timestamptz', nullable: true })
  breachEndedAt?: Date;

  @Column({ name: 'breach_minutes', type: 'int' })
  breachMinutes!: number;

  @Column({ name: 'credit_model', type: 'varchar', length: 32 })
  creditModel!: ContractCreditModel;

  @Column({ name: 'credit_amount', type: 'numeric', precision: 14, scale: 2 })
  creditAmount!: number;

  @Column({ name: 'currency_code', type: 'char', length: 3 })
  currencyCode!: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 32,
    default: ContractCreditStatus.Earned,
  })
  status!: ContractCreditStatus;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes?: string;

  @Column({ name: 'claimed_by', type: 'uuid', nullable: true })
  claimedBy?: string;

  @Column({ name: 'claimed_at', type: 'timestamptz', nullable: true })
  claimedAt?: Date;

  @Column({ name: 'applied_invoice_ref', nullable: true })
  appliedInvoiceRef?: string;

  @Column({ name: 'computation_version', type: 'int' })
  computationVersion!: number;

  @Column({ name: 'computed_at', type: 'timestamptz', default: () => 'now()' })
  computedAt!: Date;

  @Column({ name: 'recomputed_at', type: 'timestamptz', nullable: true })
  recomputedAt?: Date;
}

