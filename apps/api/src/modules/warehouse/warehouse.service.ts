import { Injectable, Inject } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  MATERIAL_CATEGORY_REPOSITORY,
  MATERIAL_MASTER_REPOSITORY,
  MATERIAL_VARIANT_REPOSITORY,
  MATERIAL_UOM_REPOSITORY,
  WAREHOUSE_LOCATION_REPOSITORY,
  STOCK_LOT_REPOSITORY,
  STOCK_MOVEMENT_REPOSITORY,
  MaterialCategoryRepository,
  MaterialMasterRepository,
  MaterialVariantRepository,
  MaterialUomRepository,
  WarehouseLocationRepository,
  StockLotRepository,
  StockMovementRepository,
  TenantContext,
  EntityNotFoundError,
  QualityStatus,
  StockReceiptStatus,
} from '@aiopsxpert/domain';
import { StockLotEngine } from '@aiopsxpert/warehouse';
import {
  CreateMaterialCategoryRequest,
  UpdateMaterialCategoryRequest,
  CreateMaterialMasterRequest,
  UpdateMaterialMasterRequest,
  CreateMaterialVariantRequest,
  AddMaterialUomRequest,
  CreateWarehouseLocationRequest,
  ReceiveStockRequest,
  RecordStockMovementRequest,
  UpdateQualityStatusRequest,
} from '@aiopsxpert/api-contracts';

@Injectable()
export class WarehouseService {
  constructor(
    @Inject(MATERIAL_CATEGORY_REPOSITORY)
    private readonly materialCategoryRepo: MaterialCategoryRepository,
    @Inject(MATERIAL_MASTER_REPOSITORY)
    private readonly materialMasterRepo: MaterialMasterRepository,
    @Inject(MATERIAL_VARIANT_REPOSITORY)
    private readonly materialVariantRepo: MaterialVariantRepository,
    @Inject(MATERIAL_UOM_REPOSITORY)
    private readonly materialUomRepo: MaterialUomRepository,
    @Inject(WAREHOUSE_LOCATION_REPOSITORY)
    private readonly warehouseLocationRepo: WarehouseLocationRepository,
    @Inject(STOCK_LOT_REPOSITORY)
    private readonly stockLotRepo: StockLotRepository,
    @Inject(STOCK_MOVEMENT_REPOSITORY)
    private readonly stockMovementRepo: StockMovementRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  // ── Material Categories ────────────────────────────────────────────────────

  async listMaterialCategories() {
    return this.materialCategoryRepo.findByTenant(this.tenantId);
  }

  async getMaterialCategory(id: string) {
    const cat = await this.materialCategoryRepo.findById(this.tenantId, id);
    if (!cat) throw new EntityNotFoundError('MaterialCategory', id);
    return cat;
  }

  async createMaterialCategory(dto: CreateMaterialCategoryRequest) {
    return this.materialCategoryRepo.create({
      ...dto,
      id: uuidv4(),
      tenantId: this.tenantId,
      defaultHasVariants: dto.defaultHasVariants ?? false,
      defaultRequiresBatch: dto.defaultRequiresBatch ?? false,
      defaultReceiptStatus: dto.defaultReceiptStatus ?? 'unrestricted',
      regulatoryApprovals: dto.regulatoryApprovals ?? [],
      isActive: true,
    });
  }

  async updateMaterialCategory(id: string, dto: UpdateMaterialCategoryRequest) {
    await this.getMaterialCategory(id);
    return this.materialCategoryRepo.update(this.tenantId, id, dto);
  }

  // ── Material Master ────────────────────────────────────────────────────────

  async listMaterials(categoryId?: string) {
    if (categoryId) {
      return this.materialMasterRepo.findByCategory(this.tenantId, categoryId);
    }
    return this.materialMasterRepo.findByTenant(this.tenantId);
  }

  async getMaterial(id: string) {
    const mat = await this.materialMasterRepo.findById(this.tenantId, id);
    if (!mat) throw new EntityNotFoundError('MaterialMaster', id);
    return mat;
  }

  async createMaterial(dto: CreateMaterialMasterRequest) {
    return this.materialMasterRepo.create({
      ...dto,
      id: uuidv4(),
      tenantId: this.tenantId,
      hasVariants: dto.hasVariants ?? false,
      requiresBatch: dto.requiresBatch ?? false,
      status: 'active',
    });
  }

  async updateMaterial(id: string, dto: UpdateMaterialMasterRequest) {
    await this.getMaterial(id);
    return this.materialMasterRepo.update(this.tenantId, id, dto);
  }

  // ── Material Variants ──────────────────────────────────────────────────────

  async listVariants(materialId: string) {
    await this.getMaterial(materialId);
    return this.materialVariantRepo.findByMaterial(this.tenantId, materialId);
  }

  async createVariant(materialId: string, dto: CreateMaterialVariantRequest) {
    await this.getMaterial(materialId);
    return this.materialVariantRepo.create({
      ...dto,
      id: uuidv4(),
      tenantId: this.tenantId,
      materialId,
      status: 'active',
    });
  }

  // ── Material UoMs ──────────────────────────────────────────────────────────

  async listUoms(materialId: string) {
    await this.getMaterial(materialId);
    return this.materialUomRepo.findByMaterial(this.tenantId, materialId);
  }

  async addUom(materialId: string, dto: AddMaterialUomRequest) {
    await this.getMaterial(materialId);
    return this.materialUomRepo.create({
      ...dto,
      id: uuidv4(),
      tenantId: this.tenantId,
      materialId,
    });
  }

  // ── Warehouse Locations ────────────────────────────────────────────────────

  async listLocations(topologyNodeId?: string) {
    if (topologyNodeId) {
      return this.warehouseLocationRepo.findByTopologyNode(this.tenantId, topologyNodeId);
    }
    return this.warehouseLocationRepo.findByTenant(this.tenantId);
  }

  async getLocation(id: string) {
    const loc = await this.warehouseLocationRepo.findById(this.tenantId, id);
    if (!loc) throw new EntityNotFoundError('WarehouseLocation', id);
    return loc;
  }

  async createLocation(dto: CreateWarehouseLocationRequest) {
    return this.warehouseLocationRepo.create({
      ...dto,
      id: uuidv4(),
      tenantId: this.tenantId,
      isActive: true,
    });
  }

  // ── Stock Lots ─────────────────────────────────────────────────────────────

  async listStockLots(materialId: string, materialVariantId?: string) {
    return this.stockLotRepo.findByMaterial(this.tenantId, materialId, materialVariantId);
  }

  async getStockLot(id: string) {
    const lot = await this.stockLotRepo.findById(this.tenantId, id);
    if (!lot) throw new EntityNotFoundError('StockLot', id);
    return lot;
  }

  /**
   * Goods-receipt: validates via StockLotEngine, opens a new lot, records a
   * `receipt` movement. The category's `defaultReceiptStatus` is the source of
   * truth for initial quality status when the caller does not override it.
   */
  async receiveStock(dto: ReceiveStockRequest) {
    const material = await this.getMaterial(dto.materialId);
    const category = await this.getMaterialCategory(material.materialCategoryId);

    const initialQualityStatus: QualityStatus =
      dto.initialQualityStatus ?? (category.defaultReceiptStatus as QualityStatus);

    const receiptResult = StockLotEngine.buildReceipt({
      materialId: dto.materialId,
      materialVariantId: dto.materialVariantId,
      quantity: dto.quantity,
      initialQualityStatus,
    });

    const stockLotId = uuidv4();
    const lot = await this.stockLotRepo.create({
      id: stockLotId,
      tenantId: this.tenantId,
      materialId: dto.materialId,
      materialVariantId: dto.materialVariantId,
      batchId: dto.batchId,
      warehouseType: dto.warehouseType,
      warehouseLocationId: dto.warehouseLocationId,
      topologyNodeId: dto.topologyNodeId,
      quantityOnHand: receiptResult.quantity,
      reservedQuantity: receiptResult.initialReservedQuantity,
      qualityStatus: receiptResult.initialQualityStatus,
      status: 'open',
      rfidTagId: dto.rfidTagId,
      nfcTagId: dto.nfcTagId,
      serializedCode: dto.serializedCode,
    });

    const movement = await this.stockMovementRepo.create({
      id: uuidv4(),
      tenantId: this.tenantId,
      movementType: receiptResult.movementType,
      materialId: dto.materialId,
      materialVariantId: dto.materialVariantId,
      stockLotId: lot.id,
      quantity: receiptResult.quantity,
      toLocationId: dto.warehouseLocationId,
      reason: dto.reason,
      captureMethod: dto.captureMethod,
      capturedTagValue: dto.capturedTagValue,
      occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date(),
      createdBy: dto.createdBy,
    });

    return { lot, movement };
  }

  // ── Stock Movements ────────────────────────────────────────────────────────

  async listMovements(materialId?: string, from?: string, to?: string) {
    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;
    if (materialId) {
      return this.stockMovementRepo.findByMaterial(this.tenantId, materialId, fromDate, toDate);
    }
    return this.stockMovementRepo.findByTenant(this.tenantId, fromDate, toDate);
  }

  async listMovementsByLot(stockLotId: string) {
    await this.getStockLot(stockLotId);
    return this.stockMovementRepo.findByStockLot(this.tenantId, stockLotId);
  }

  /**
   * Records a generic debit movement (pick/consume/transfer/dispatch/adjustment/
   * scrap/return) after validating ATP via StockLotEngine.
   */
  async recordMovement(dto: RecordStockMovementRequest) {
    const lot = await this.getStockLot(dto.stockLotId);

    const debitTypes: typeof dto.movementType[] = ['pick', 'consume', 'transfer', 'dispatch', 'scrap', 'return', 'adjustment'];
    if (debitTypes.includes(dto.movementType)) {
      const validation = StockLotEngine.validateIssue(
        {
          id: lot.id,
          materialId: lot.materialId,
          materialVariantId: lot.materialVariantId,
          quantityOnHand: lot.quantityOnHand,
          reservedQuantity: lot.reservedQuantity,
          qualityStatus: lot.qualityStatus,
          status: lot.status,
        },
        dto.quantity,
      );
      if (!validation.eligible) {
        throw new Error(
          `Cannot record movement: ${validation.reason} (available: ${validation.availableQuantity})`,
        );
      }
      await this.stockLotRepo.applyQuantityDelta(this.tenantId, lot.id, -dto.quantity);
    } else if (dto.movementType === 'produce' || dto.movementType === 'putaway') {
      await this.stockLotRepo.applyQuantityDelta(this.tenantId, lot.id, dto.quantity);
    }

    return this.stockMovementRepo.create({
      id: uuidv4(),
      tenantId: this.tenantId,
      movementType: dto.movementType,
      materialId: dto.materialId,
      materialVariantId: dto.materialVariantId,
      stockLotId: dto.stockLotId,
      quantity: dto.quantity,
      fromLocationId: dto.fromLocationId,
      toLocationId: dto.toLocationId,
      referenceType: dto.referenceType,
      referenceId: dto.referenceId,
      reason: dto.reason,
      captureMethod: dto.captureMethod,
      capturedTagValue: dto.capturedTagValue,
      occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date(),
      createdBy: dto.createdBy,
    });
  }

  async updateQualityStatus(stockLotId: string, dto: UpdateQualityStatusRequest) {
    await this.getStockLot(stockLotId);
    return this.stockLotRepo.updateQualityStatus(this.tenantId, stockLotId, dto.qualityStatus);
  }

  /** Available-to-Promise query: available lots for a material, FEFO ordered. */
  async getAtp(materialId: string, materialVariantId?: string) {
    const candidates = await this.stockLotRepo.findPickCandidates(
      this.tenantId,
      materialId,
      materialVariantId,
    );
    const lots = candidates.map((lot) => ({
      ...lot,
      availableQuantity: StockLotEngine.calculateAvailableQuantity(lot),
    }));
    const totalAvailable = lots.reduce((sum, l) => sum + l.availableQuantity, 0);
    return { materialId, materialVariantId, lots, totalAvailable };
  }
}
