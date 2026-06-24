import { Inject, Injectable } from '@nestjs/common';
import {
  AssetNote,
  AssetNoteRepository,
  AssetNoteType,
  AssetNoteVisibility,
  ASSET_NOTE_REPOSITORY,
  EntityNotFoundError,
  TenantContext,
} from '@aiopsxpert/domain';
import { randomUUID } from 'crypto';

export interface AddNoteDto {
  assetId: string;
  noteType: AssetNoteType;
  body: string;
  attachments?: string[];
  linkedWorkOrderId?: string;
  linkedSparePartIds?: string[];
  tags?: string[];
  visibility?: AssetNoteVisibility;
  authorDesignation?: string;
}

@Injectable()
export class AssetNoteService {
  constructor(
    @Inject(ASSET_NOTE_REPOSITORY)
    private readonly repo: AssetNoteRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  async add(authorId: string, dto: AddNoteDto): Promise<AssetNote> {
    const { tenantId } = this.tenantContext;
    const note: AssetNote = {
      id: randomUUID(),
      tenantId,
      assetId: dto.assetId,
      authorId,
      authorDesignation: dto.authorDesignation,
      noteType: dto.noteType,
      body: dto.body,
      attachments: dto.attachments ?? [],
      linkedWorkOrderId: dto.linkedWorkOrderId,
      linkedSparePartIds: dto.linkedSparePartIds ?? [],
      tags: dto.tags ?? [],
      visibility: dto.visibility ?? 'org',
      isPinned: false,
      createdAt: new Date(),
    };
    return this.repo.save(note);
  }

  async listForAsset(
    assetId: string,
    options?: { limit?: number; includeUnpinned?: boolean },
  ): Promise<AssetNote[]> {
    const { tenantId } = this.tenantContext;
    return this.repo.findByAsset(tenantId, assetId, options);
  }

  async pin(id: string): Promise<AssetNote> {
    const { tenantId } = this.tenantContext;
    const note = await this.repo.findById(tenantId, id);
    if (!note) {
      throw new EntityNotFoundError('AssetNote', id);
    }
    return this.repo.pin(tenantId, id);
  }

  async searchByTag(tag: string, limit?: number): Promise<AssetNote[]> {
    const { tenantId } = this.tenantContext;
    return this.repo.searchByTag(tenantId, tag, limit);
  }

  async findRecent(limit?: number): Promise<AssetNote[]> {
    const { tenantId } = this.tenantContext;
    return this.repo.findRecent(tenantId, limit);
  }

  async getLastNForAsset(assetId: string, n: number): Promise<AssetNote[]> {
    const { tenantId } = this.tenantContext;
    return this.repo.findByAsset(tenantId, assetId, { limit: n, includeUnpinned: true });
  }
}
