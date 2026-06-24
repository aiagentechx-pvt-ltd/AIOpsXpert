import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TenantContext, WoDraftResult } from '@aiopsxpert/domain';
import { AiDraftService, DraftWorkOrderInput } from './ai-draft.service';

@ApiTags('AI')
@ApiBearerAuth('JWT')
@Controller('api/v1/ai')
export class AiDraftController {
  constructor(
    private readonly draftService: AiDraftService,
    private readonly tenantContext: TenantContext,
  ) {}

  @Post('draft-work-order')
  async draftWorkOrder(@Body() input: DraftWorkOrderInput): Promise<WoDraftResult> {
    return this.draftService.draft(this.tenantContext.tenantId, input);
  }
}
