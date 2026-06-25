import { BaseApiClient } from './base.client';

export class WarehouseClient extends BaseApiClient {
  public static readonly BASE_PATH = 'warehouse';

  // ── Material Categories ────────────────────────────────────────────────────

  async listCategories(): Promise<any[]> {
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/categories`);
  }

  async getCategory(id: string): Promise<any> {
    return this.get<any>(`/${WarehouseClient.BASE_PATH}/categories/${id}`);
  }

  async createCategory(data: any): Promise<any> {
    return this.post<any>(`/${WarehouseClient.BASE_PATH}/categories`, data);
  }

  async updateCategory(id: string, data: any): Promise<any> {
    return this.put<any>(`/${WarehouseClient.BASE_PATH}/categories/${id}`, data);
  }

  // ── Material Master ────────────────────────────────────────────────────────

  async listMaterials(params?: { categoryId?: string }): Promise<any[]> {
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/materials`, { params });
  }

  async getMaterial(id: string): Promise<any> {
    return this.get<any>(`/${WarehouseClient.BASE_PATH}/materials/${id}`);
  }

  async createMaterial(data: any): Promise<any> {
    return this.post<any>(`/${WarehouseClient.BASE_PATH}/materials`, data);
  }

  async updateMaterial(id: string, data: any): Promise<any> {
    return this.put<any>(`/${WarehouseClient.BASE_PATH}/materials/${id}`, data);
  }

  // ── Material Variants ──────────────────────────────────────────────────────

  async listVariants(materialId: string): Promise<any[]> {
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/materials/${materialId}/variants`);
  }

  async createVariant(materialId: string, data: any): Promise<any> {
    return this.post<any>(`/${WarehouseClient.BASE_PATH}/materials/${materialId}/variants`, data);
  }

  // ── Material UoMs ──────────────────────────────────────────────────────────

  async listUoms(materialId: string): Promise<any[]> {
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/materials/${materialId}/uoms`);
  }

  async addUom(materialId: string, data: any): Promise<any> {
    return this.post<any>(`/${WarehouseClient.BASE_PATH}/materials/${materialId}/uoms`, data);
  }

  // ── Warehouse Locations ────────────────────────────────────────────────────

  async listLocations(params?: { topologyNodeId?: string }): Promise<any[]> {
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/locations`, { params });
  }

  async getLocation(id: string): Promise<any> {
    return this.get<any>(`/${WarehouseClient.BASE_PATH}/locations/${id}`);
  }

  async createLocation(data: any): Promise<any> {
    return this.post<any>(`/${WarehouseClient.BASE_PATH}/locations`, data);
  }

  // ── Stock Lots ─────────────────────────────────────────────────────────────

  async listStockLots(materialId: string, materialVariantId?: string): Promise<any[]> {
    const params: Record<string, string> = { materialId };
    if (materialVariantId !== undefined) params.materialVariantId = materialVariantId;
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/stock-lots`, { params });
  }

  async getStockLot(id: string): Promise<any> {
    return this.get<any>(`/${WarehouseClient.BASE_PATH}/stock-lots/${id}`);
  }

  async receiveStock(data: any): Promise<any> {
    return this.post<any>(`/${WarehouseClient.BASE_PATH}/receive`, data);
  }

  async updateQualityStatus(stockLotId: string, qualityStatus: string): Promise<any> {
    return this.patch<any>(
      `/${WarehouseClient.BASE_PATH}/stock-lots/${stockLotId}/quality-status`,
      { qualityStatus },
    );
  }

  // ── Stock Movements ────────────────────────────────────────────────────────

  async listMovements(params?: { materialId?: string; from?: string; to?: string }): Promise<any[]> {
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/movements`, { params });
  }

  async listMovementsByLot(stockLotId: string): Promise<any[]> {
    return this.get<any[]>(`/${WarehouseClient.BASE_PATH}/stock-lots/${stockLotId}/movements`);
  }

  async recordMovement(data: any): Promise<any> {
    return this.post<any>(`/${WarehouseClient.BASE_PATH}/movements`, data);
  }

  // ── ATP ────────────────────────────────────────────────────────────────────

  async getAtp(materialId: string, materialVariantId?: string): Promise<any> {
    return this.get<any>(`/${WarehouseClient.BASE_PATH}/atp/${materialId}`, {
      params: materialVariantId ? { materialVariantId } : undefined,
    });
  }
}
