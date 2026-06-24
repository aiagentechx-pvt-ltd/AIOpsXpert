import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { ShutdownWindow } from '@aiopsxpert/domain';

@Entity({ name: 'shutdown_window' })
@Index(['tenantId', 'siteId'])
export class ShutdownWindowEntity extends BaseTenantEntity implements Omit<ShutdownWindow, keyof BaseTenantEntity> {
  @Column({ name: 'site_id', type: 'uuid' })
  siteId!: string;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ name: 'start_date', type: 'timestamp with time zone' })
  startDate!: Date;

  @Column({ name: 'end_date', type: 'timestamp with time zone' })
  endDate!: Date;

  @Column({ type: 'text' })
  reason!: string;

  @Column({ name: 'is_recurring', default: false })
  isRecurring!: boolean;

  @Column({ name: 'recurrence_rule', type: 'varchar', nullable: true })
  recurrenceRule?: string;
}
