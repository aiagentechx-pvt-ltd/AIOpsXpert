import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put } from '@nestjs/common';
import { AutomationService } from './automation.service';
import { CreateAutomationRuleRequest, UpdateAutomationRuleRequest } from '@aiopsxpert/api-contracts';

@Controller('automations')
export class AutomationController {
  constructor(private readonly automationService: AutomationService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createRule(@Body() body: CreateAutomationRuleRequest) {
    return this.automationService.createRule(body);
  }

  @Get()
  async listRules() {
    return this.automationService.listRules();
  }

  @Get(':id')
  async getRuleById(@Param('id') id: string) {
    return this.automationService.getRuleById(id);
  }

  @Put(':id')
  @HttpCode(HttpStatus.OK)
  async updateRule(@Param('id') id: string, @Body() body: UpdateAutomationRuleRequest) {
    return this.automationService.updateRule(id, body);
  }

  @Put(':id/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleActive(@Param('id') id: string, @Body('isActive') isActive: boolean) {
    return this.automationService.toggleActive(id, isActive);
  }
}
