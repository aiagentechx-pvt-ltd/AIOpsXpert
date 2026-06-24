import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'invoice_line_item' })
export class InvoiceLineItemEntity extends BaseTenantEntity {

  @Index()
  @Column({ name: 'invoice_id', type: 'uuid' })
  invoiceId!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'numeric', precision: 12, scale: 4, default: 1 })
  quantity!: number;

  @Column({ name: 'unit_price', type: 'numeric', precision: 14, scale: 2, default: 0 })
  unitPrice!: number;

  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
  amount!: number;
}
