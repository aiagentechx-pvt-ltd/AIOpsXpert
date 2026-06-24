import { Repository } from 'typeorm';
import {
  AssetNote,
  AssetNoteRepository,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { AssetNoteEntity } from '../entities/asset-note.entity';

function toDomain(entity: AssetNoteEntity): AssetNote {
  return {
    id: entity.id,
    tenantId: entity.tenantId,
    assetId: entity.assetId,
    authorId: entity.authorId,
    authorDesignation: entity.authorDesignation,
    noteType: entity.noteType,
    body: entity.body,
    attachments: entity.attachments ?? [],
    linkedWorkOrderId: entity.linkedWorkOrderId,
    linkedSparePartIds: entity.linkedSparePartIds ?? [],
    tags: entity.tags ?? [],
    visibility: entity.visibility,
    isPinned: entity.isPinned,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}

export class TypeOrmAssetNoteRepository implements AssetNoteRepository {
  constructor(private readonly repository: Repository<AssetNoteEntity>) {}

  async save(note: AssetNote): Promise<AssetNote> {
    const entity = this.repository.create({
      id: note.id,
      tenantId: note.tenantId,
      assetId: note.assetId,
      authorId: note.authorId,
      authorDesignation: note.authorDesignation,
      noteType: note.noteType,
      body: note.body,
      attachments: note.attachments,
      linkedWorkOrderId: note.linkedWorkOrderId,
      linkedSparePartIds: note.linkedSparePartIds,
      tags: note.tags,
      visibility: note.visibility,
      isPinned: note.isPinned,
    });
    const saved = await this.repository.save(entity);
    return toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<AssetNote | null> {
    const entity = await this.repository.findOne({
      where: { id, tenantId, isDeleted: false },
    });
    return entity ? toDomain(entity) : null;
  }

  async findByAsset(
    tenantId: string,
    assetId: string,
    options?: { limit?: number; includeUnpinned?: boolean },
  ): Promise<AssetNote[]> {
    const limit = options?.limit ?? 20;
    const includeUnpinned = options?.includeUnpinned ?? true;

    const qb = this.repository
      .createQueryBuilder('note')
      .where('note.tenant_id = :tenantId', { tenantId })
      .andWhere('note.asset_id = :assetId', { assetId })
      .andWhere('note.is_deleted = false');

    if (!includeUnpinned) {
      qb.andWhere('note.is_pinned = true');
    }

    const entities = await qb
      .orderBy('note.is_pinned', 'DESC')
      .addOrderBy('note.created_at', 'DESC')
      .limit(limit)
      .getMany();

    return entities.map(toDomain);
  }

  async findPinned(tenantId: string, assetId: string): Promise<AssetNote[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isPinned: true, isDeleted: false },
      order: { createdAt: 'DESC' },
    });
    return entities.map(toDomain);
  }

  async searchByTag(tenantId: string, tag: string, limit = 50): Promise<AssetNote[]> {
    const entities = await this.repository
      .createQueryBuilder('note')
      .where('note.tenant_id = :tenantId', { tenantId })
      .andWhere('note.is_deleted = false')
      .andWhere('note.tags @> CAST(:tag AS jsonb)', { tag: JSON.stringify([tag]) })
      .orderBy('note.created_at', 'DESC')
      .limit(limit)
      .getMany();

    return entities.map(toDomain);
  }

  async findRecent(tenantId: string, limit = 20): Promise<AssetNote[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return entities.map(toDomain);
  }

  async pin(tenantId: string, id: string): Promise<AssetNote> {
    await this.repository.update({ id, tenantId, isDeleted: false }, { isPinned: true });
    const updated = await this.findById(tenantId, id);
    if (!updated) {
      throw new EntityNotFoundError('AssetNote', id);
    }
    return updated;
  }

  async update(tenantId: string, id: string, updates: Partial<AssetNote>): Promise<AssetNote> {
    const { id: _id, tenantId: _tid, createdAt: _cat, ...safeUpdates } = updates as any;
    await this.repository.update({ id, tenantId, isDeleted: false }, safeUpdates);
    const updated = await this.findById(tenantId, id);
    if (!updated) {
      throw new EntityNotFoundError('AssetNote', id);
    }
    return updated;
  }
}
