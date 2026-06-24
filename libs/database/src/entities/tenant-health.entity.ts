import { Column, Entity, PrimaryColumn, CreateDateColumn } from 'typeorm';
import { TenantHealth } from '@aiopsxpert/domain';

@Entity('tenant_health')
export class TenantHealthEntity implements TenantHealth {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('uuid')
  tenantId!: string;

  @Column({ name: 'calculated_at', type: 'timestamp' })
  calculatedAt!: Date;

  @Column('int')
  dau!: number;

  @Column('int')
  wau!: number;

  @Column('int')
  mau!: number;

  @Column({ name: 'wo_velocity', type: 'int' })
  woVelocity!: number;

  @Column({ name: 'pm_compliance', type: 'float' })
  pmCompliance!: number;

  @Column({ name: 'active_workers', type: 'int' })
  activeWorkers!: number;

  @Column({ name: 'total_assets', type: 'int' })
  totalAssets!: number;

  @Column({ name: 'health_score', type: 'float' })
  healthScore!: number;

  @Column({ type: 'varchar', length: 20 })
  status!: 'healthy' | 'at_risk' | 'churned';

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
