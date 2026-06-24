import { Controller, Get, Post, Put, Patch, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { WarehouseService } from './warehouse.service';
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

@ApiTags('Warehouse')
@ApiBearerAuth('JWT')
@Controller('warehouse')
export class WarehouseController {
  constructor(private readonly warehouseService: WarehouseService) {}

  // ── Material Categories ────────────────────────────────────────────────────

  @Get('categories')
  listCategories() {
    return this.warehouseService.listMaterialCategories();
  }

  @Post('categories')
  createCategory(@Body() body: CreateMaterialCategoryRequest) {
    return this.warehouseService.createMaterialCategory(body);
  }

  @Get('categories/:id')
  getCategory(@Param('id') id: string) {
    return this.warehouseService.getMaterialCategory(id);
  }

  @Put('categories/:id')
  updateCategory(@Param('id') id: string, @Body() body: UpdateMaterialCategoryRequest) {
    return this.warehouseService.updateMaterialCategory(id, body);
  }

  // ── Material Master ────────────────────────────────────────────────────────

  @Get('materials')
  listMaterials(@Query('categoryId') categoryId?: string) {
    return this.warehouseService.listMaterials(categoryId);
  }

  @Post('materials')
  createMaterial(@Body() body: CreateMaterialMasterRequest) {
    return this.warehouseService.createMaterial(body);
  }

  @Get('materials/:id')
  getMaterial(@Param('id') id: string) {
    return this.warehouseService.getMaterial(id);
  }

  @Put('materials/:id')
  updateMaterial(@Param('id') id: string, @Body() body: UpdateMaterialMasterRequest) {
    return this.warehouseService.updateMaterial(id, body);
  }

  // ── Material Variants ──────────────────────────────────────────────────────

  @Get('materials/:materialId/variants')
  listVariants(@Param('materialId') materialId: string) {
    return this.warehouseService.listVariants(materialId);
  }

  @Post('materials/:materialId/variants')
  createVariant(@Param('materialId') materialId: string, @Body() body: CreateMaterialVariantRequest) {
    return this.warehouseService.createVariant(materialId, body);
  }

  // ── Material UoMs ──────────────────────────────────────────────────────────

  @Get('materials/:materialId/uoms')
  listUoms(@Param('materialId') materialId: string) {
    return this.warehouseService.listUoms(materialId);
  }

  @Post('materials/:materialId/uoms')
  addUom(@Param('materialId') materialId: string, @Body() body: AddMaterialUomRequest) {
    return this.warehouseService.addUom(materialId, body);
  }

  // ── Warehouse Locations ────────────────────────────────────────────────────

  @Get('locations')
  listLocations(@Query('topologyNodeId') topologyNodeId?: string) {
    return this.warehouseService.listLocations(topologyNodeId);
  }

  @Post('locations')
  createLocation(@Body() body: CreateWarehouseLocationRequest) {
    return this.warehouseService.createLocation(body);
  }

  @Get('locations/:id')
  getLocation(@Param('id') id: string) {
    return this.warehouseService.getLocation(id);
  }

  // ── Stock Lots ─────────────────────────────────────────────────────────────

  @Get('stock-lots')
  listStockLots(
    @Query('materialId') materialId: string,
    @Query('materialVariantId') materialVariantId?: string,
  ) {
    return this.warehouseService.listStockLots(materialId, materialVariantId);
  }

  @Get('stock-lots/:id')
  getStockLot(@Param('id') id: string) {
    return this.warehouseService.getStockLot(id);
  }

  /** Goods-receipt: opens a new lot and records a receipt movement atomically. */
  @Post('receive')
  receiveStock(@Body() body: ReceiveStockRequest) {
    return this.warehouseService.receiveStock(body);
  }

  @Patch('stock-lots/:id/quality-status')
  updateQualityStatus(@Param('id') id: string, @Body() body: UpdateQualityStatusRequest) {
    return this.warehouseService.updateQualityStatus(id, body);
  }

  // ── Stock Movements ────────────────────────────────────────────────────────

  @Get('movements')
  listMovements(
    @Query('materialId') materialId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.warehouseService.listMovements(materialId, from, to);
  }

  @Get('stock-lots/:id/movements')
  listMovementsByLot(@Param('id') id: string) {
    return this.warehouseService.listMovementsByLot(id);
  }

  @Post('movements')
  recordMovement(@Body() body: RecordStockMovementRequest) {
    return this.warehouseService.recordMovement(body);
  }

  // ── ATP ────────────────────────────────────────────────────────────────────

  @Get('atp/:materialId')
  getAtp(
    @Param('materialId') materialId: string,
    @Query('materialVariantId') materialVariantId?: string,
  ) {
    return this.warehouseService.getAtp(materialId, materialVariantId);
  }
}
