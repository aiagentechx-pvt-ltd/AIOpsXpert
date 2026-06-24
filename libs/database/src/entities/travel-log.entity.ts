import { Entity, Column, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { GpsCoordinates } from '@aiopsxpert/domain';

@Entity({ name: 'travel_log' })
@Index(['tenantId', 'userId', 'startedAt'])
@Index(['tenantId', 'workOrderId'])
export class TravelLogEntity extends BaseTenantEntity {
  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ name: 'work_order_id', nullable: true })
  workOrderId?: string;

  @Column({ type: 'jsonb', nullable: true, name: 'start_coords' })
  startCoords?: GpsCoordinates;

  @Column({ type: 'jsonb', name: 'end_coords' })
  endCoords!: GpsCoordinates;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true, name: 'distance_km' })
  distanceKm?: number;

  @Column({ type: 'timestamp', nullable: true, name: 'started_at' })
  startedAt?: Date;

  @Column({ type: 'timestamp', name: 'arrived_at' })
  arrivedAt!: Date;

  @Column({ name: 'is_geofence_verified', default: false })
  isGeofenceVerified!: boolean;
}
