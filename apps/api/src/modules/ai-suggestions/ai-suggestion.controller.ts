import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { ApproveAiSuggestionRequest, RejectAiSuggestionRequest } from '@aiopsxpert/api-contracts';
import { CAPABILITY } from '@aiopsxpert/domain';
import { AiSuggestionService } from './ai-suggestion.service';
import { AiSuggestionStatus, AiSuggestionType } from '@aiopsxpert/domain';

@ApiTags('AI Suggestions')
@ApiBearerAuth('JWT')
@Controller('ai/suggestions')
@RequiresCapability(CAPABILITY.AI_GOVERNANCE)
export class AiSuggestionController {
  constructor(private readonly service: AiSuggestionService) {}

  @Get()
  @ApiOperation({ summary: 'List AI suggestions (approval inbox)' })
  @ApiQuery({ name: 'status', enum: ['proposed', 'approved', 'rejected', 'auto_executed', 'expired'], required: false })
  @ApiQuery({ name: 'assetId', required: false })
  @ApiQuery({ name: 'type', required: false })
  async list(
    @Query('status') status?: AiSuggestionStatus,
    @Query('assetId') assetId?: string,
    @Query('type') type?: AiSuggestionType,
  ) {
    const data = await this.service.list({ status, assetId, type });
    return { success: true, data };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single AI suggestion' })
  async getById(@Param('id') id: string) {
    const data = await this.service.getById(id);
    return { success: true, data };
  }

  @Get(':id/explanation')
  @ApiOperation({ summary: 'Get provenance and explanation for an AI suggestion' })
  async getExplanation(@Param('id') id: string) {
    const data = await this.service.getExplanation(id);
    return { success: true, data };
  }

  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve an AI suggestion — creates the underlying action' })
  async approve(
    @Param('id') id: string,
    @Body() body: ApproveAiSuggestionRequest,
  ) {
    const data = await this.service.approve(id, body);
    return { success: true, data };
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject an AI suggestion' })
  async reject(
    @Param('id') id: string,
    @Body() body: RejectAiSuggestionRequest,
  ) {
    const data = await this.service.reject(id, body);
    return { success: true, data };
  }

  @Post('policies')
  @ApiOperation({ summary: 'Upsert an AI suggestion governance policy for a suggestion type' })
  async updatePolicy(@Body() body: any) {
    const data = await this.service.updatePolicy(body);
    return { success: true, data };
  }
}
