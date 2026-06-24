import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { PurchaseOrderStatus, PurchaseOrderItem } from '@aiopsxpert/domain';

@Entity('purchase_orders')
export class PurchaseOrderEntity extends BaseTenantEntity {
  @Column({ name: 'vendor_id', type: 'uuid' })
  @Index()
  vendorId!: string;

  @Column({ type: 'enum', enum: PurchaseOrderStatus, default: PurchaseOrderStatus.Draft })
  status!: PurchaseOrderStatus;

  @Column({ type: 'jsonb' })
  items!: PurchaseOrderItem[];

  @Column({ name: 'sub_total', type: 'numeric', precision: 12, scale: 2, default: 0 })
  subTotal!: number;

  @Column({ name: 'gst_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  gstAmount!: number;

  @Column({ name: 'total_cost', type: 'numeric', precision: 12, scale: 2, default: 0 })
  totalCost!: number;

  @Column({ name: 'approved_by', nullable: true })
  approvedBy?: string;

  @Column({ name: 'approved_at', nullable: true, type: 'timestamp' })
  approvedAt?: Date;

  @Column({ name: 'expected_delivery_date', nullable: true, type: 'timestamp' })
  expectedDeliveryDate?: Date;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ name: 'gst_rate', type: 'numeric', precision: 5, scale: 2, nullable: true })
  gstRate?: number;

  /** Breakdown of GST amount — populated by the GST engine when the PO is approved.
   *  Either (cgst+sgst) is set for same-state vendors, or igst is set for inter-state. */
  @Column({ name: 'cgst_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  cgstAmount!: number;

  @Column({ name: 'sgst_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  sgstAmount!: number;

  @Column({ name: 'igst_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  igstAmount!: number;

  /** HSN/SAC code for the dominant line item — surfaced on the GSTR-2A summary. */
  @Column({ name: 'hsn_sac', length: 16, nullable: true })
  hsnSac?: string;
}
