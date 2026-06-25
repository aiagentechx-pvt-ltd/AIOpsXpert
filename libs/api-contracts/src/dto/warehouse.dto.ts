import { IsString, IsOptional, IsEnum, IsNotEmpty, IsNumber, IsDateString } from 'class-validator';
import type {
  CaptureMethod,
  LocationTagType,
  QualityStatus,
  StockMovementType,
  WarehouseType,
} from '@aiopsxpert/domain';

export class CreateWarehouseLocationRequest {
  @IsString()
  @IsNotEmpty()
  topologyNodeId!: string;

  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsNumber()
  @IsOptional()
  capacityUnits?: number;

  @IsString()
  @IsOptional()
  locationTagValue?: string;

  @IsEnum(['qr', 'barcode', 'rfid', 'nfc'])
  @IsOptional()
  locationTagType?: LocationTagType;
}

/** Goods-receipt: opens a new StockLot and records a `receipt` StockMovement. */
export class ReceiveStockRequest {
  @IsString()
  @IsNotEmpty()
  materialId!: string;

  @IsString()
  @IsOptional()
  materialVariantId?: string;

  @IsString()
  @IsOptional()
  batchId?: string;

  @IsEnum(['rm', 'fg'])
  warehouseType!: WarehouseType;

  @IsString()
  @IsOptional()
  warehouseLocationId?: string;

  @IsString()
  @IsOptional()
  topologyNodeId?: string;

  @IsNumber()
  @IsNotEmpty()
  quantity!: number;

  /** Overrides the category default — for cases where QC holds apply on arrival. */
  @IsEnum(['unrestricted', 'quarantine', 'blocked', 'rejected'])
  @IsOptional()
  initialQualityStatus?: QualityStatus;

  @IsString()
  @IsOptional()
  rfidTagId?: string;

  @IsString()
  @IsOptional()
  nfcTagId?: string;

  @IsString()
  @IsOptional()
  serializedCode?: string;

  @IsString()
  @IsOptional()
  reason?: string;

  @IsEnum(['qr_scan', 'barcode_scan', 'rfid_scan', 'nfc_scan', 'manual'])
  @IsOptional()
  captureMethod?: CaptureMethod;

  @IsString()
  @IsOptional()
  capturedTagValue?: string;

  @IsDateString()
  @IsOptional()
  occurredAt?: string;

  @IsString()
  @IsNotEmpty()
  createdBy!: string;
}

/** Generic stock movement — for pick, consume, transfer, dispatch, adjustment, scrap, return. */
export class RecordStockMovementRequest {
  @IsEnum(['receipt', 'putaway', 'pick', 'consume', 'produce', 'transfer', 'adjustment', 'dispatch', 'return', 'scrap'])
  movementType!: StockMovementType;

  @IsString()
  @IsNotEmpty()
  stockLotId!: string;

  @IsString()
  @IsNotEmpty()
  materialId!: string;

  @IsString()
  @IsOptional()
  materialVariantId?: string;

  @IsNumber()
  @IsNotEmpty()
  quantity!: number;

  @IsString()
  @IsOptional()
  fromLocationId?: string;

  @IsString()
  @IsOptional()
  toLocationId?: string;

  @IsString()
  @IsOptional()
  referenceType?: string;

  @IsString()
  @IsOptional()
  referenceId?: string;

  @IsString()
  @IsOptional()
  reason?: string;

  @IsEnum(['qr_scan', 'barcode_scan', 'rfid_scan', 'nfc_scan', 'manual'])
  @IsOptional()
  captureMethod?: CaptureMethod;

  @IsString()
  @IsOptional()
  capturedTagValue?: string;

  @IsDateString()
  @IsOptional()
  occurredAt?: string;

  @IsString()
  @IsNotEmpty()
  createdBy!: string;
}

export class UpdateQualityStatusRequest {
  @IsEnum(['unrestricted', 'quarantine', 'blocked', 'rejected'])
  qualityStatus!: QualityStatus;
}
