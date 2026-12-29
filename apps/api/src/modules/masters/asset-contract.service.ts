import { Inject, Injectable } from '@nestjs/common';
import {
  Asset,
  ASSET_REPOSITORY,
  AssetRepository,
  EntityNotFoundError,
  JsonObject,
  PROCUREMENT_REPOSITORY,
  ProcurementRepository,
  TenantContext,
  UNIT_OF_WORK,
  UnauthorizedError,
  UnitOfWork,
  ValidationError,
} from '@aiopsxpert/domain';
import { AssetResponseDto, LinkAssetContractRequest } from '@aiopsxpert/api-contracts';
import { CONTRACT_OWNERSHIPS } from '@aiopsxpert/billing';
import { AppAuditService } from '../audit/app-audit.service';
import { AssetService } from './asset.service';

const AUDIT_ENTITY_TYPE = 'ASSET';
const AUDIT_ACTION_UPDATE = 'UPDATE';

/**
 * Says how a tenant holds an asset, and under which service contract.
 * The tenant and the user always come from the token (TenantContext), never from the request.
 */
@Injectable()
export class AssetContractService {
  constructor(
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(PROCUREMENT_REPOSITORY)
    private readonly procurementRepo: ProcurementRepository,
    private readonly assetService: AssetService,
    private readonly auditService: AppAuditService,
    private readonly tenantContext: TenantContext,
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Saves the ownership and the contract with one audit row, both or neither, and returns the asset. */
  async link(assetId: string, request: LinkAssetContractRequest): Promise<AssetResponseDto> {
    const byUserId = this.signedInUserId();
    // Before the transaction, because this repository does not take part in it and would wait for a second connection.
    await this.checkContract(request);
    await this.unitOfWork.runInTransaction(() => this.saveWithAuditRow(assetId, request, byUserId));
    return this.assetService.getAsset(assetId);
  }

  private async checkContract({ ownership, contractId }: LinkAssetContractRequest): Promise<void> {
    if (contractId === null) return;
    if (!CONTRACT_OWNERSHIPS.has(ownership)) {
      throw new ValidationError(`An asset with the ownership "${ownership}" cannot have a contract`);
    }
    const contract = await this.procurementRepo.findContractById(this.tenantContext.tenantId, contractId);
    if (!contract) throw new EntityNotFoundError('ServiceContract', contractId);
  }

  private async saveWithAuditRow(
    assetId: string,
    { ownership, contractId }: LinkAssetContractRequest,
    byUserId: string,
  ): Promise<void> {
    const tenantId = this.tenantContext.tenantId;
    const before = await this.assetRepo.findById(tenantId, assetId);
    if (!before) throw new EntityNotFoundError('Asset', assetId);

    const after: Asset = { ...before, ownership, ownershipContractRef: contractId ?? undefined };
    await this.assetRepo.save(after);
    await this.auditService.record({
      entityType: AUDIT_ENTITY_TYPE,
      entityId: assetId,
      action: AUDIT_ACTION_UPDATE,
      oldValue: toAuditValue(before),
      newValue: toAuditValue(after),
      context: {
        tenantId,
        performedBy: byUserId,
        requestId: this.tenantContext.requestId,
        correlationId: this.tenantContext.correlationId,
        traceId: this.tenantContext.traceId,
      },
    });
  }

  private signedInUserId(): string {
    const userId = this.tenantContext.userId;
    if (!userId) {
      throw new UnauthorizedError('Linking a contract needs a signed-in user: the token carries no user id');
    }
    return userId;
  }
}

function toAuditValue({ ownership, ownershipContractRef }: Asset): JsonObject {
  return { ownership, contractId: ownershipContractRef ?? null };
}
