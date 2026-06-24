import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Like, Repository } from 'typeorm';
import {
  TopologyNode,
  TopologyNodeRepository,
  TopologyNodeType,
} from '@aiopsxpert/domain';
import { TopologyNodeEntity } from '../entities/topology-node.entity';

@Injectable()
export class TypeOrmTopologyNodeRepository implements TopologyNodeRepository {
  constructor(
    @InjectRepository(TopologyNodeEntity)
    private readonly repository: Repository<TopologyNodeEntity>,
  ) {}

  async findById(tenantId: string, id: string): Promise<TopologyNode | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByCode(tenantId: string, code: string): Promise<TopologyNode | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, code, isDeleted: false },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findChildren(tenantId: string, parentId: string | null): Promise<TopologyNode[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        parentId: parentId === null ? IsNull() : parentId,
        isDeleted: false,
      },
      order: { name: 'ASC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findAncestors(tenantId: string, nodeId: string): Promise<TopologyNode[]> {
    const node = await this.findById(tenantId, nodeId);
    if (!node) return [];
    // materializedPath is "/id1/id2/.../thisId"
    const ids = node.materializedPath.split('/').filter((p) => p && p !== nodeId);
    if (ids.length === 0) return [];
    const ancestors = await this.repository.findByIds(ids);
    return ancestors
      .filter((e) => e.tenantId === tenantId && !e.isDeleted)
      .map((e) => this.toDomain(e))
      // Re-order to match path order (root first)
      .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  }

  async findSubtree(tenantId: string, rootId: string): Promise<TopologyNode[]> {
    const root = await this.findById(tenantId, rootId);
    if (!root) return [];
    const entities = await this.repository.find({
      where: {
        tenantId,
        materializedPath: Like(`${root.materializedPath}%`),
        isDeleted: false,
      },
      order: { materializedPath: 'ASC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findByType(tenantId: string, type: TopologyNodeType): Promise<TopologyNode[]> {
    const entities = await this.repository.find({
      where: { tenantId, nodeType: type, isDeleted: false },
      order: { name: 'ASC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findContainingAsset(tenantId: string, assetId: string): Promise<TopologyNode | null> {
    // Asset's topology_node_id column is populated by the Phase 0.1 migration.
    // We join via raw SQL since AssetEntity isn't imported here.
    const row = await this.repository
      .createQueryBuilder('t')
      .innerJoin('asset', 'a', 'a.topology_node_id = t.id AND a.tenant_id = t.tenant_id')
      .where('a.id = :assetId', { assetId })
      .andWhere('t.tenant_id = :tenantId', { tenantId })
      .andWhere('t.is_deleted = false')
      .getOne();
    return row ? this.toDomain(row) : null;
  }

  async save(node: TopologyNode): Promise<TopologyNode> {
    const entity = this.toEntity(node);
    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  async softDelete(tenantId: string, id: string): Promise<void> {
    await this.repository.update(
      { tenantId, id },
      { isDeleted: true, deletedAt: new Date() },
    );
  }

  private toDomain(entity: TopologyNodeEntity): TopologyNode {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      parentId: entity.parentId ?? null,
      nodeType: entity.nodeType,
      name: entity.name,
      code: entity.code,
      materializedPath: entity.materializedPath,
      attributes: (entity.attributes ?? {}) as Record<string, any>,
      isActive: entity.isActive,
      latitude: entity.latitude !== null && entity.latitude !== undefined ? Number(entity.latitude) : null,
      longitude: entity.longitude !== null && entity.longitude !== undefined ? Number(entity.longitude) : null,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  private toEntity(domain: TopologyNode): TopologyNodeEntity {
    const entity = new TopologyNodeEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.parentId = domain.parentId ?? null;
    entity.nodeType = domain.nodeType;
    entity.name = domain.name;
    entity.code = domain.code;
    entity.materializedPath = domain.materializedPath;
    entity.attributes = (domain.attributes ?? {}) as Record<string, unknown>;
    entity.isActive = domain.isActive;
    entity.latitude = domain.latitude ?? null;
    entity.longitude = domain.longitude ?? null;
    return entity;
  }
}
