import { Body, Controller, Get, Post } from '@nestjs/common';
import { TemplateService } from './template.service';

@Controller('masters/templates')
export class TemplateController {
  constructor(private readonly templateService: TemplateService) {}

  @Get('checklists')
  listChecklists() {
    return this.templateService.listChecklistTemplates();
  }

  @Post('checklists')
  createChecklist(@Body() body: any) {
    return this.templateService.createChecklistTemplate(body);
  }

  @Get('tasks')
  listTasks() {
    return this.templateService.listTaskTemplates();
  }

  @Post('tasks')
  createTask(@Body() body: any) {
    return this.templateService.createTaskTemplate(body);
  }
}
