import { BaseApiClient } from './base.client';

export class CalendarClient extends BaseApiClient {
  public static readonly BASE_PATH = 'masters/calendars';
  public static readonly ROUTES = {
    LIST: '',
    CREATE: '',
    HOLIDAYS: ':calendarId/holidays',
  } as const;

  constructor(baseUrl: string) {
    super(baseUrl);
  }

  async listCalendars(): Promise<any[]> {
    return this.get<any[]>(`/${CalendarClient.BASE_PATH}${CalendarClient.ROUTES.LIST}`);
  }

  async createCalendar(data: any): Promise<any> {
    return this.post<any>(`/${CalendarClient.BASE_PATH}${CalendarClient.ROUTES.CREATE}`, data);
  }

  async listHolidays(calendarId: string): Promise<any[]> {
    return this.get<any[]>(`/${CalendarClient.BASE_PATH}/${CalendarClient.ROUTES.HOLIDAYS.replace(':calendarId', calendarId)}`);
  }

  async addHoliday(calendarId: string, data: any): Promise<any> {
    return this.post<any>(`/${CalendarClient.BASE_PATH}/${CalendarClient.ROUTES.HOLIDAYS.replace(':calendarId', calendarId)}`, data);
  }
}
