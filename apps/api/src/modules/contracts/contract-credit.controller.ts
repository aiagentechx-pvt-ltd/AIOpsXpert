import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ContractCreditStatus, ContractCreditTrigger, TenantContext } from '@aiopsxpert/domain';
import { ContractCreditService } from './contract-credit.service';

@ApiTags('Contract Credits')
@ApiBearerAuth('JWT')
@Controller('credits')
export class ContractCreditController {
  constructor(
    private readonly creditService: ContractCreditService,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  @Get('contract/:contractId')
  @ApiOperation({ summary: 'List credits for a contract' })
  async listByContract(
    @Param('contractId') contractId: string,
    @Query('status') status?: ContractCreditStatus,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const credits = await this.creditService.listByContract(this.tenantId, contractId, {
      status,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
    return { success: true, data: credits };
  }

  @Get('asset/:assetId')
  @ApiOperation({ summary: 'List credits for an asset' })
  async listByAsset(@Param('assetId') assetId: string) {
    const credits = await this.creditService.listByAsset(this.tenantId, assetId);
    return { success: true, data: credits };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single credit event' })
  async getById(@Param('id') id: string) {
    const credit = await this.creditService.getById(this.tenantId, id);
    return { success: true, data: credit };
  }

  @Post(':id/claim')
  @ApiOperation({ summary: 'Transition credit to claimed' })
  async claim(@Param('id') id: string, @Body() body: { claimedBy: string }) {
    const credit = await this.creditService.claim(this.tenantId, id, body.claimedBy);
    return { success: true, data: credit };
  }

  @Post(':id/dispute')
  @ApiOperation({ summary: 'Transition credit to disputed' })
  async dispute(@Param('id') id: string, @Body() body: { notes: string }) {
    const credit = await this.creditService.dispute(this.tenantId, id, body.notes);
    return { success: true, data: credit };
  }

  @Post(':id/void')
  @ApiOperation({ summary: 'Void a credit' })
  async voidCredit(@Param('id') id: string, @Body() body: { notes?: string }) {
    const credit = await this.creditService.voidCredit(this.tenantId, id, body.notes);
    return { success: true, data: credit };
  }

  @Post(':id/recompute')
  @ApiOperation({ summary: 'Manually recompute a credit with updated breach duration' })
  async recompute(
    @Param('id') id: string,
    @Body() body: { breachMinutes: number; breachEndedAt?: string },
  ) {
    const credit = await this.creditService.manualRecompute(this.tenantId, id, {
      breachMinutes: body.breachMinutes,
      breachEndedAt: body.breachEndedAt ? new Date(body.breachEndedAt) : undefined,
    });
    return { success: true, data: credit };
  }

  @Post('breach')
  @ApiOperation({ summary: 'Manually trigger credit computation for a breach (admin/test)' })
  async triggerBreachCredit(
    @Body()
    body: {
      assetId: string;
      workOrderId?: string;
      breachMinutes: number;
      breachStartedAt: string;
      breachEndedAt?: string;
    },
  ) {
    const credit = await this.creditService.processBreachCredit({
      tenantId: this.tenantId,
      assetId: body.assetId,
      workOrderId: body.workOrderId,
      trigger: ContractCreditTrigger.Manual,
      breachStartedAt: new Date(body.breachStartedAt),
      breachEndedAt: body.breachEndedAt ? new Date(body.breachEndedAt) : undefined,
      breachMinutes: body.breachMinutes,
    });
    return { success: true, data: credit };
  }
}
