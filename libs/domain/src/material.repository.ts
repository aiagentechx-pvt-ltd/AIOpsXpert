import { MaterialCategory, MaterialMaster, MaterialUom, MaterialVariant } from './material';

export interface MaterialCategoryRepository {
  create(category: Omit<MaterialCategory, 'id'>): Promise<MaterialCategory>;
  findByTenant(tenantId: string): Promise<MaterialCategory[]>;
  findById(tenantId: string, id: string): Promise<MaterialCategory | null>;
  update(
    tenantId: string,
    id: string,
    updates: Partial<Omit<MaterialCategory, 'id' | 'tenantId'>>
  ): Promise<MaterialCategory>;
}

export interface MaterialMasterRepository {
  create(material: Omit<MaterialMaster, 'id'>): Promise<MaterialMaster>;
  findByTenant(tenantId: string): Promise<MaterialMaster[]>;
  findById(tenantId: string, id: string): Promise<MaterialMaster | null>;
  findByCode(tenantId: string, materialCode: string): Promise<MaterialMaster | null>;
  findByCategory(tenantId: string, materialCategoryId: string): Promise<MaterialMaster[]>;
  update(
    tenantId: string,
    id: string,
    updates: Partial<Omit<MaterialMaster, 'id' | 'tenantId'>>
  ): Promise<MaterialMaster>;
}

export interface MaterialVariantRepository {
  create(variant: Omit<MaterialVariant, 'id'>): Promise<MaterialVariant>;
  findByMaterial(tenantId: string, materialId: string): Promise<MaterialVariant[]>;
  findById(tenantId: string, id: string): Promise<MaterialVariant | null>;
  update(
    tenantId: string,
    id: string,
    updates: Partial<Omit<MaterialVariant, 'id' | 'tenantId'>>
  ): Promise<MaterialVariant>;
}

export interface MaterialUomRepository {
  create(uom: Omit<MaterialUom, 'id'>): Promise<MaterialUom>;
  findByMaterial(tenantId: string, materialId: string): Promise<MaterialUom[]>;
}
