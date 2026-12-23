import { Body, Controller, Get, Param, Patch, Post, Delete, HttpCode, HttpStatus } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { WorkOrderType, WorkOrderTypePolicy } from '@aiopsxpert/domain';
import { UpdateWoTypePolicyDto } from '@aiopsxpert/api-contracts';
import { CurrentUser } from '../../common/decorators/user.decorator';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('capabilities')
  async getCapabilities() {
    return this.settingsService.getCapabilities();
  }

  @Get('wo-type-policies')
  async getAllPolicies() {
    return this.settingsService.getAllPolicies();
  }

  @Post('wo-type-policies/reset')
  @HttpCode(HttpStatus.OK)
  async resetPolicies() {
    await this.settingsService.resetWoTypePolicies();
    return { success: true };
  }

  @Get('wo-type-policies/:type')
  async getPolicy(@Param('type') type: WorkOrderType) {
    return this.settingsService.getPolicyByType(type);
  }

  @Patch('wo-type-policies/:type')
  async updatePolicy(
    @Param('type') type: WorkOrderType,
    @Body() updates: UpdateWoTypePolicyDto
  ) {
    return this.settingsService.updateWoTypePolicy(type, updates);
  }

  @Post('wo-type-policies')
  async savePolicy(@Body() policy: Partial<WorkOrderTypePolicy>) {
    return this.settingsService.savePolicy(policy);
  }

  @Get('api-keys')
  async listApiKeys() {
    return this.settingsService.listApiKeys();
  }

  @Post('api-keys')
  async createApiKey(
    @Body() body: { name: string; scope: string },
    @CurrentUser() userId: string,
  ) {
    return this.settingsService.createApiKey(body.name, body.scope as any, userId);
  }

  @Delete('api-keys/:id')
  async revokeApiKey(@Param('id') id: string) {
    await this.settingsService.revokeApiKey(id);
    return { success: true };
  }
}
