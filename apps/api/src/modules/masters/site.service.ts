import { Inject, Injectable } from '@nestjs/common';
import { SITE_REPOSITORY, SiteRepository, TenantContext, EntityNotFoundError } from '@aiopsxpert/domain';
import { CreateSiteDto, SiteResponseDto } from '@aiopsxpert/api-contracts';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class SiteService {
  constructor(
    @Inject(SITE_REPOSITORY)
    private readonly repository: SiteRepository,
    private readonly tenantContext: TenantContext
  ) {}

  async createSite(dto: CreateSiteDto): Promise<SiteResponseDto> {
    const site = await this.repository.save({
      ...dto,
      id: uuidv4(),
      tenantId: this.tenantContext.tenantId,
      geofenceRadiusMeters: dto.geofenceRadiusMeters ?? 100
    } as any);

    return this.toResponse(site);
  }

  async listSites(): Promise<SiteResponseDto[]> {
    const sites = await this.repository.findAll(this.tenantContext.tenantId);
    return sites.map(s => this.toResponse(s));
  }

  async getSite(id: string): Promise<SiteResponseDto> {
    const site = await this.repository.findById(this.tenantContext.tenantId, id);
    if (!site) {
      throw new EntityNotFoundError('Site', id);
    }
    return this.toResponse(site);
  }

  async updateSite(id: string, patch: Partial<CreateSiteDto>): Promise<SiteResponseDto> {
    const existing = await this.repository.findById(this.tenantContext.tenantId, id);
    if (!existing) {
      throw new EntityNotFoundError('Site', id);
    }
    const merged = { ...existing, ...patch, id, tenantId: this.tenantContext.tenantId };
    const saved = await this.repository.save(merged as any);
    return this.toResponse(saved);
  }

  async deleteSite(id: string): Promise<void> {
    const existing = await this.repository.findById(this.tenantContext.tenantId, id);
    if (!existing) {
      throw new EntityNotFoundError('Site', id);
    }
    if (typeof (this.repository as any).delete === 'function') {
      await (this.repository as any).delete(this.tenantContext.tenantId, id);
    } else {
      // Fall back to soft delete via BaseTenantEntity flag.
      await this.repository.save({ ...existing, isDeleted: true, deletedAt: new Date() } as any);
    }
  }

  private toResponse(entity: any): SiteResponseDto {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      address: entity.address,
      latitude: entity.latitude,
      longitude: entity.longitude,
      siteType: entity.siteType,
      geofenceRadiusMeters: entity.geofenceRadiusMeters,
      accessInstructions: entity.accessInstructions,
      operatingHours: entity.operatingHours,
      contactName: entity.contactName,
      contactPhone: entity.contactPhone
    };
  }
}
