import { BadRequestException, Body, Controller, Inject, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CONFLICT_RESOLUTION_LOG_REPOSITORY,
  ConflictDecision,
  ConflictResolutionLog,
  ConflictResolutionLogRepository,
  TenantContext,
  UnauthorizedError,
} from '@aiopsxpert/domain';
// Ids are plain uuids, never createId('<prefix>'): the tables written here store id as uuid.
import { createId } from '@aiopsxpert/utils';

interface ResolveDto {
  decision: ConflictDecision;
  reason?: string;
  serverState: Record<string, unknown>;
  localState: Record<string, unknown>;
  entityType?: string;
  entityId?: string;
}

/**
 * Records the user's decision for one offline-sync conflict.
 *
 * `force` requires a written reason — the UI prompts for it and the server
 * rejects the request otherwise. The decision itself is append-only audit;
 * applying the chosen state to the entity is the caller's responsibility
 * (typically the WO / inspection / calibration controller that originally
 * produced the 409). For pilot scope we record the decision and leave
 * application to the next normal sync attempt, which the client triggers
 * after a successful resolve POST.
 */
@ApiTags('Sync')
@ApiBearerAuth('JWT')
@Controller('sync')
export class ConflictResolveController {
  constructor(
    @Inject(CONFLICT_RESOLUTION_LOG_REPOSITORY)
    private readonly logRepo: ConflictResolutionLogRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  @Post('conflicts/:id/resolve')
  async resolve(@Param('id') eventId: string, @Body() dto: ResolveDto): Promise<ConflictResolutionLog> {
    const decidedBy = this.signedInUserId();
    if (dto.decision === 'force' && (!dto.reason || dto.reason.trim().length === 0)) {
      throw new BadRequestException('A reason is required when force-overwriting.');
    }
    if (!['server', 'local', 'force'].includes(dto.decision)) {
      throw new BadRequestException(`Unknown decision "${dto.decision}".`);
    }

    return this.logRepo.save({
      id: createId(),
      tenantId: this.tenantContext.tenantId,
      entityType: dto.entityType ?? 'unknown',
      entityId: dto.entityId ?? eventId,
      decision: dto.decision,
      reason: dto.reason,
      decidedBy,
      decidedAt: new Date(),
      serverStateJson: dto.serverState ?? {},
      localStateJson: dto.localState ?? {},
    });
  }

  /** Who decides always comes from the token, never from the request. */
  private signedInUserId(): string {
    const userId = this.tenantContext.userId;
    if (!userId) {
      throw new UnauthorizedError('Resolving a sync conflict needs a signed-in user: the token carries no user id');
    }
    return userId;
  }
}
