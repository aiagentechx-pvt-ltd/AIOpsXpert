import { Inject, Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  AssetDependency,
  AssetDependencyCriticality,
  AssetDependencyRepository,
  AssetDependencyType,
  AssetImpactGraph,
  ASSET_DEPENDENCY_REPOSITORY,
  TenantContext,
  ValidationError,
  EntityNotFoundError,
  computeDownstreamImpact,
  findUpstreamRisks,
  validateAssetDependency,
} from '@aiopsxpert/domain';

export interface CreateDependencyDto {
  sourceAssetId: string;
  dependentAssetId: string;
  dependencyType: AssetDependencyType;
  criticality?: AssetDependencyCriticality;
  notes?: string;
}

@Injectable()
export class AssetDependencyService {
  constructor(
    @Inject(ASSET_DEPENDENCY_REPOSITORY)
    private readonly repository: AssetDependencyRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async createDependency(dto: CreateDependencyDto): Promise<AssetDependency> {
    const error = validateAssetDependency(dto.sourceAssetId, dto.dependentAssetId);
    if (error) throw new ValidationError(error);

    return this.repository.save({
      id: uuidv4(),
      tenantId: this.tenantId,
      sourceAssetId: dto.sourceAssetId,
      dependentAssetId: dto.dependentAssetId,
      dependencyType: dto.dependencyType,
      criticality: dto.criticality ?? AssetDependencyCriticality.Hard,
      notes: dto.notes,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async listForAsset(assetId: string): Promise<{ outgoing: AssetDependency[]; incoming: AssetDependency[] }> {
    const [outgoing, incoming] = await Promise.all([
      this.repository.findOutgoing(this.tenantId, assetId),
      this.repository.findIncoming(this.tenantId, assetId),
    ]);
    return { outgoing, incoming };
  }

  async deleteDependency(id: string): Promise<void> {
    const dep = await this.repository.findById(this.tenantId, id);
    if (!dep) throw new EntityNotFoundError('AssetDependency', id);
    await this.repository.softDelete(this.tenantId, id);
  }

  async computeImpact(
    assetId: string,
    direction: 'downstream' | 'upstream',
    maxDepth?: number,
  ): Promise<AssetImpactGraph> {
    const allEdges = await this.repository.findAllByTenant(this.tenantId);
    if (direction === 'downstream') {
      return computeDownstreamImpact(assetId, allEdges, { maxDepth });
    }
    return findUpstreamRisks(assetId, allEdges, { maxDepth });
  }
}
