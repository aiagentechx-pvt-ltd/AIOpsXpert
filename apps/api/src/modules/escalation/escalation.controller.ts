import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { EscalationService } from './escalation.service';

@Controller('escalation-rules')
export class EscalationController {
  constructor(private readonly escalationService: EscalationService) {}

  @Get()
  async getRules() {
    return this.escalationService.getRules();
  }

  @Get(':id')
  async getRule(@Param('id') id: string) {
    return this.escalationService.getRule(id);
  }

  @Post()
  async createRule(@Body() body: any) {
    return this.escalationService.createRule(body);
  }

  @Put(':id')
  async updateRule(@Param('id') id: string, @Body() body: any) {
    return this.escalationService.updateRule(id, body);
  }

  @Delete(':id')
  async deleteRule(@Param('id') id: string) {
    await this.escalationService.deleteRule(id);
    return { success: true };
  }
}
