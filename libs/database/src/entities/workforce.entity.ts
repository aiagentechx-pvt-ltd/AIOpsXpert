import { Column, Entity, Index } from 'typeorm';
import { UserRole, WorkerSessionStatus } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'app_user' })
export class UserEntity extends BaseTenantEntity {


  @Column()
  name!: string;

  @Column({ type: 'enum', enum: UserRole })
  role!: UserRole;

  @Column({ type: 'jsonb', default: [] })
  skills!: string[];

  @Column({ name: 'skill_level' })
  skillLevel!: number;

  @Column({ name: 'device_token', nullable: true })
  deviceToken?: string;

  @Column({ type: 'numeric', precision: 10, scale: 7, name: 'last_known_lat', nullable: true })
  lastKnownLat?: number;

  @Column({ type: 'numeric', precision: 10, scale: 7, name: 'last_known_lng', nullable: true })
  lastKnownLng?: number;

  @Column({ type: 'timestamp', name: 'last_location_update', nullable: true })
  lastLocationUpdate?: Date;

  @Column({ name: 'site_ids', type: 'jsonb', default: [] })
  siteIds!: string[];
}

@Entity({ name: 'pool' })
export class PoolEntity extends BaseTenantEntity {


  @Column()
  name!: string;

  @Column({ name: 'location_ids', type: 'jsonb', default: [] })
  locationIds!: string[];

  @Column({ name: 'skill_type', type: 'enum', enum: UserRole })
  skillType!: UserRole;
}

@Entity({ name: 'worker_session' })
export class WorkerSessionEntity extends BaseTenantEntity {


  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ name: 'pool_id' })
  poolId!: string;

  @Column({ name: 'work_date', type: 'date' })
  workDate!: string;

  @Column({ name: 'shift_start', type: 'timestamptz' })
  shiftStart!: Date;

  @Column({ name: 'shift_end', type: 'timestamptz' })
  shiftEnd!: Date;

  @Column({ name: 'checkin_time', type: 'timestamptz', nullable: true })
  checkinTime?: Date;

  @Column({ name: 'checkout_time', type: 'timestamptz', nullable: true })
  checkoutTime?: Date;

  @Column({ type: 'enum', enum: WorkerSessionStatus, default: WorkerSessionStatus.Active })
  status!: WorkerSessionStatus;

  @Column({ name: 'current_task_id', nullable: true })
  currentTaskId?: string;
}
