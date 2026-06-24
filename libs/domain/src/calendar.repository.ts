import { BusinessCalendar, Holiday } from './index';

export interface CalendarRepository {
  findCalendarById(tenantId: string, id: string): Promise<BusinessCalendar | null>;
  findCalendarByTenant(tenantId: string): Promise<BusinessCalendar[]>;
  saveCalendar(calendar: BusinessCalendar): Promise<BusinessCalendar>;
  
  findHolidaysByCalendar(tenantId: string, calendarId: string): Promise<Holiday[]>;
  saveHoliday(holiday: Holiday): Promise<Holiday>;
  deleteHoliday(tenantId: string, id: string): Promise<void>;
}
