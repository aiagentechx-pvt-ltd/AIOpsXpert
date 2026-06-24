import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CalendarRepository, BusinessCalendar, Holiday } from '@aiopsxpert/domain';
import { BusinessCalendarEntity, HolidayEntity } from '../entities/calendar.entity';

@Injectable()
export class TypeOrmCalendarRepository implements CalendarRepository {
  constructor(
    @InjectRepository(BusinessCalendarEntity)
    private readonly calendarRepo: Repository<BusinessCalendarEntity>,
    @InjectRepository(HolidayEntity)
    private readonly holidayRepo: Repository<HolidayEntity>
  ) {}

  async findCalendarById(tenantId: string, id: string): Promise<BusinessCalendar | null> {
    const entity = await this.calendarRepo.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToCalendarDomain(entity) : null;
  }

  async findCalendarByTenant(tenantId: string): Promise<BusinessCalendar[]> {
    const entities = await this.calendarRepo.find({
      where: { tenantId, isDeleted: false }
    });
    return entities.map(e => this.mapToCalendarDomain(e));
  }

  async saveCalendar(calendar: BusinessCalendar): Promise<BusinessCalendar> {
    const entity = this.mapToCalendarEntity(calendar);
    const saved = await this.calendarRepo.save(entity);
    return this.mapToCalendarDomain(saved);
  }

  async findHolidaysByCalendar(tenantId: string, calendarId: string): Promise<Holiday[]> {
    const entities = await this.holidayRepo.find({
      where: { tenantId, calendarId, isDeleted: false },
      order: { date: 'ASC' }
    });
    return entities.map(e => this.mapToHolidayDomain(e));
  }

  async saveHoliday(holiday: Holiday): Promise<Holiday> {
    const entity = this.mapToHolidayEntity(holiday);
    const saved = await this.holidayRepo.save(entity);
    return this.mapToHolidayDomain(saved);
  }

  async deleteHoliday(tenantId: string, id: string): Promise<void> {
    await this.holidayRepo.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() });
  }

  private mapToCalendarDomain(entity: BusinessCalendarEntity): BusinessCalendar {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      timezone: entity.timezone,
      workDays: entity.workDays,
      workStartTime: entity.workStartTime,
      workEndTime: entity.workEndTime,
      is24x7: entity.is24x7
    };
  }

  private mapToCalendarEntity(domain: BusinessCalendar): BusinessCalendarEntity {
    const entity = new BusinessCalendarEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.timezone = domain.timezone;
    entity.workDays = domain.workDays;
    entity.workStartTime = domain.workStartTime;
    entity.workEndTime = domain.workEndTime;
    entity.is24x7 = domain.is24x7;
    return entity;
  }

  private mapToHolidayDomain(entity: HolidayEntity): Holiday {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      calendarId: entity.calendarId,
      date: entity.date,
      name: entity.name,
      isHalfDay: entity.isHalfDay
    };
  }

  private mapToHolidayEntity(domain: Holiday): HolidayEntity {
    const entity = new HolidayEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.calendarId = domain.calendarId;
    entity.date = domain.date;
    entity.name = domain.name;
    entity.isHalfDay = domain.isHalfDay;
    return entity;
  }
}
