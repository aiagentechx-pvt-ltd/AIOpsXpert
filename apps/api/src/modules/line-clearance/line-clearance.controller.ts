import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiHeader } from '@nestjs/swagger';
import {
  StartLineClearanceDto,
  RespondChecklistItemDto,
  SignGateDto,
  RejectGateDto,
  RecordEvidenceDto,
} from '@aiopsxpert/api-contracts';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { LineClearanceService } from './line-clearance.service';

/**
 * Signing and rejecting a gate are decisions in a regulated record, so they need
 * `line-clearance:sign`. The rule is set per route: a new route that decides a gate must carry it too.
 */
@ApiTags('Line Clearance')
@ApiBearerAuth('JWT')
@Controller('api/v1/line-clearance')
export class LineClearanceController {
  constructor(private readonly lcService: LineClearanceService) {}

  @Post()
  @ApiOperation({ summary: 'Start a new line clearance workflow instance' })
  startLineClearance(@Body() dto: StartLineClearanceDto) {
    return this.lcService.startLineClearance(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List line clearance instances for the tenant' })
  listLineClearances(@Query('status') status?: string) {
    return this.lcService.listLineClearances(status);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single line clearance instance' })
  getLineClearance(@Param('id') id: string) {
    return this.lcService.getLineClearance(id);
  }

  @Post(':id/checklist')
  @ApiOperation({ summary: 'Respond to a checklist item in the current stage' })
  @ApiHeader({ name: 'X-Idempotency-Key', required: false, description: 'Client idempotency key' })
  respondChecklist(@Param('id') id: string, @Body() dto: RespondChecklistItemDto) {
    return this.lcService.respondChecklistItem(id, dto);
  }

  @Post(':id/gate/sign')
  @ApiOperation({ summary: 'Sign (approve) a gate after identity verification' })
  @ApiHeader({ name: 'X-Idempotency-Key', required: false })
  @RequirePermissions('line-clearance:sign')
  signGate(@Param('id') id: string, @Body() dto: SignGateDto) {
    return this.lcService.signGate(id, dto);
  }

  @Post(':id/gate/reject')
  @ApiOperation({ summary: 'Reject a gate with a documented reason' })
  @ApiHeader({ name: 'X-Idempotency-Key', required: false })
  @RequirePermissions('line-clearance:sign')
  rejectGate(@Param('id') id: string, @Body() dto: RejectGateDto) {
    return this.lcService.rejectGate(id, dto);
  }

  @Post(':id/evidence')
  @ApiOperation({ summary: 'Record evidence attachment for a stage (idempotent by X-Idempotency-Key)' })
  @ApiHeader({ name: 'X-Idempotency-Key', required: true, description: 'Client-generated UUID — prevents duplicate uploads on retry' })
  recordEvidence(@Param('id') id: string, @Body() dto: RecordEvidenceDto) {
    return this.lcService.recordEvidence(id, dto);
  }
}
