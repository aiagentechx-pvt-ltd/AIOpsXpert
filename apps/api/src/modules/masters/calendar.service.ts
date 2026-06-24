import { Injectable, Inject } from '@nestjs/common';
import { CALENDAR_REPOSITORY, CalendarRepository, BusinessCalendar, Holiday, TenantContext, EntityNotFoundError } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CalendarService {
  constructor(
    @Inject(CALENDAR_REPOSITORY)
    private readonly calendarRepository: CalendarRepository,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listCalendars(): Promise<BusinessCalendar[]> {
    return this.calendarRepository.findCalendarByTenant(this.tenantId);
  }

  async getCalendar(id: string): Promise<BusinessCalendar> {
    const calendar = await this.calendarRepository.findCalendarById(this.tenantId, id);
    if (!calendar) throw new EntityNotFoundError('BusinessCalendar', id);
    return calendar;
  }

  async createCalendar(data: any): Promise<BusinessCalendar> {
    return this.calendarRepository.saveCalendar({
      ...data,
      id: uuidv4(),
      tenantId: this.tenantId
    });
  }

  async listHolidays(calendarId: string): Promise<Holiday[]> {
    return this.calendarRepository.findHolidaysByCalendar(this.tenantId, calendarId);
  }

  async addHoliday(calendarId: string, data: any): Promise<Holiday> {
    return this.calendarRepository.saveHoliday({
      ...data,
      id: uuidv4(),
      tenantId: this.tenantId,
      calendarId,
      date: new Date(data.date)
    });
  }
}
