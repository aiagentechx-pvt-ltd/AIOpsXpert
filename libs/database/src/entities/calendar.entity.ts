import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'business_calendar' })
export class BusinessCalendarEntity extends BaseTenantEntity {

  @Column()
  name!: string;

  @Column()
  timezone!: string;

  @Column({ name: 'work_days', type: 'jsonb' })
  workDays!: number[]; // e.g. [1, 2, 3, 4, 5] for Mon-Fri

  @Column({ name: 'work_start_time' })
  workStartTime!: string; // '09:00:00'

  @Column({ name: 'work_end_time' })
  workEndTime!: string; // '17:00:00'

  @Column({ name: 'is_24x7', default: false })
  is24x7!: boolean;
}

@Entity({ name: 'holiday' })
export class HolidayEntity extends BaseTenantEntity {

  @Column({ name: 'calendar_id' })
  calendarId!: string;

  @Column({ type: 'date' })
  date!: Date;

  @Column()
  name!: string;

  @Column({ name: 'is_half_day', default: false })
  isHalfDay!: boolean;
}
