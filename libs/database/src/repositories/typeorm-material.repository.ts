import { Repository } from 'typeorm';
import {
  MaterialCategory,
  MaterialCategoryRepository,
  MaterialMaster,
  MaterialMasterRepository,
  MaterialUom,
  MaterialUomRepository,
  MaterialVariant,
  MaterialVariantRepository,
} from '@aiopsxpert/domain';
import { MaterialCategoryEntity, MaterialMasterEntity, MaterialUomEntity, MaterialVariantEntity } from '../entities/material.entity';

export class TypeOrmMaterialCategoryRepository implements MaterialCategoryRepository {
  constructor(private readonly repository: Repository<MaterialCategoryEntity>) {}

  private mapToDomain(entity: MaterialCategoryEntity): MaterialCategory {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      industryType: entity.industryType,
      defaultUnitOfMeasure: entity.defaultUnitOfMeasure,
      defaultHasVariants: entity.defaultHasVariants,
      defaultRequiresBatch: entity.defaultRequiresBatch,
      defaultReceiptStatus: entity.defaultReceiptStatus,
      regulatoryApprovals: entity.regulatoryApprovals,
      isActive: entity.isActive,
    };
  }

  async create(category: Omit<MaterialCategory, 'id'>): Promise<MaterialCategory> {
    const entity = this.repository.create(category);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<MaterialCategory[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<MaterialCategory | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async update(
    tenantId: string,
    id: string,
    updates: Partial<Omit<MaterialCategory, 'id' | 'tenantId'>>
  ): Promise<MaterialCategory> {
    await this.repository.update({ id, tenantId }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('MaterialCategory not found');
    return updated;
  }
}

export class TypeOrmMaterialMasterRepository implements MaterialMasterRepository {
  constructor(private readonly repository: Repository<MaterialMasterEntity>) {}

  private mapToDomain(entity: MaterialMasterEntity): MaterialMaster {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      materialCode: entity.materialCode,
      name: entity.name,
      materialType: entity.materialType,
      materialCategoryId: entity.materialCategoryId,
      baseUnitOfMeasure: entity.baseUnitOfMeasure,
      hasVariants: entity.hasVariants,
      requiresBatch: entity.requiresBatch,
      status: entity.status,
      reorderPoint: entity.reorderPoint !== undefined && entity.reorderPoint !== null ? Number(entity.reorderPoint) : undefined,
      defaultVendorId: entity.defaultVendorId,
      qrCode: entity.qrCode,
      barcodeValue: entity.barcodeValue,
      attributes: entity.attributes,
    };
  }

  async create(material: Omit<MaterialMaster, 'id'>): Promise<MaterialMaster> {
    const entity = this.repository.create(material);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<MaterialMaster[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<MaterialMaster | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByCode(tenantId: string, materialCode: string): Promise<MaterialMaster | null> {
    const entity = await this.repository.findOne({ where: { tenantId, materialCode } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByCategory(tenantId: string, materialCategoryId: string): Promise<MaterialMaster[]> {
    const entities = await this.repository.find({ where: { tenantId, materialCategoryId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async update(
    tenantId: string,
    id: string,
    updates: Partial<Omit<MaterialMaster, 'id' | 'tenantId'>>
  ): Promise<MaterialMaster> {
    await this.repository.update({ id, tenantId }, updates as any);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('MaterialMaster not found');
    return updated;
  }
}

export class TypeOrmMaterialVariantRepository implements MaterialVariantRepository {
  constructor(private readonly repository: Repository<MaterialVariantEntity>) {}

  private mapToDomain(entity: MaterialVariantEntity): MaterialVariant {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      materialId: entity.materialId,
      variantCode: entity.variantCode,
      color: entity.color,
      size: entity.size,
      qrCode: entity.qrCode,
      barcodeValue: entity.barcodeValue,
      reorderPoint: entity.reorderPoint !== undefined && entity.reorderPoint !== null ? Number(entity.reorderPoint) : undefined,
      status: entity.status,
      attributes: entity.attributes,
    };
  }

  async create(variant: Omit<MaterialVariant, 'id'>): Promise<MaterialVariant> {
    const entity = this.repository.create(variant);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByMaterial(tenantId: string, materialId: string): Promise<MaterialVariant[]> {
    const entities = await this.repository.find({ where: { tenantId, materialId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<MaterialVariant | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async update(
    tenantId: string,
    id: string,
    updates: Partial<Omit<MaterialVariant, 'id' | 'tenantId'>>
  ): Promise<MaterialVariant> {
    await this.repository.update({ id, tenantId }, updates as any);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('MaterialVariant not found');
    return updated;
  }
}

export class TypeOrmMaterialUomRepository implements MaterialUomRepository {
  constructor(private readonly repository: Repository<MaterialUomEntity>) {}

  private mapToDomain(entity: MaterialUomEntity): MaterialUom {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      materialId: entity.materialId,
      uomCode: entity.uomCode,
      conversionFactorToBase: Number(entity.conversionFactorToBase),
      uomType: entity.uomType,
    };
  }

  async create(uom: Omit<MaterialUom, 'id'>): Promise<MaterialUom> {
    const entity = this.repository.create(uom);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByMaterial(tenantId: string, materialId: string): Promise<MaterialUom[]> {
    const entities = await this.repository.find({ where: { tenantId, materialId } });
    return entities.map((e) => this.mapToDomain(e));
  }
}
