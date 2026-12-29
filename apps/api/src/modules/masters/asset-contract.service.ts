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
} from '@aiopsxpert/domain';
import { AssetResponseDto, LinkAssetContractRequest } from '@aiopsxpert/api-contracts';
import { assertOwnershipAllowsContract } from '@aiopsxpert/billing';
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

  /** Saves the ownership and the contract with one audit row, both or neither. Saves nothing when both stay as they are. */
  async link(assetId: string, request: LinkAssetContractRequest): Promise<AssetResponseDto> {
    const byUserId = this.signedInUserId();
    // Before the transaction: the procurement repository does not take part in a unit of work,
    // so inside it this read would wait for a second connection.
    const contractId = await this.findContractId(request);
    await this.unitOfWork.runInTransaction(() =>
      this.saveWithAuditRow(assetId, { ownership: request.ownership, contractId }, byUserId),
    );
    return this.assetService.getAsset(assetId);
  }

  /** The id as it is stored, because credits compare it as text and a request may write it in capitals. */
  private async findContractId({ ownership, contractId }: LinkAssetContractRequest): Promise<string | null> {
    if (contractId === null) return null;
    assertOwnershipAllowsContract(ownership);
    const contract = await this.procurementRepo.findContractById(this.tenantContext.tenantId, contractId);
    if (!contract) throw new EntityNotFoundError('ServiceContract', contractId);
    return contract.id;
  }

  private async saveWithAuditRow(
    assetId: string,
    { ownership, contractId }: LinkAssetContractRequest,
    byUserId: string,
  ): Promise<void> {
    const tenantId = this.tenantContext.tenantId;
    // Locked, so that two changes at once run one after the other and each records the true old values.
    const before = await this.assetRepo.findByIdForUpdate(tenantId, assetId);
    if (!before) throw new EntityNotFoundError('Asset', assetId);

    const after: Asset = { ...before, ownership, ownershipContractRef: contractId ?? undefined };
    if (before.ownership === after.ownership && before.ownershipContractRef === after.ownershipContractRef) return;

    await this.assetRepo.save(after);
    await this.auditService.record({
      entityType: AUDIT_ENTITY_TYPE,
      entityId: before.id,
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
