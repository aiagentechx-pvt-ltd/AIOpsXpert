import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CalendarService } from './calendar.service';

@Controller('masters/calendars')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get()
  listCalendars() {
    return this.calendarService.listCalendars();
  }

  @Post()
  createCalendar(@Body() body: any) {
    return this.calendarService.createCalendar(body);
  }

  @Get(':id/holidays')
  listHolidays(@Param('id') id: string) {
    return this.calendarService.listHolidays(id);
  }

  @Post(':id/holidays')
  addHoliday(@Param('id') id: string, @Body() body: any) {
    return this.calendarService.addHoliday(id, body);
  }
}
