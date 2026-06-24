import type { GpsCoordinates } from './interfaces';

export type AssetScanModality = 'qr' | 'rfid' | 'nfc' | 'barcode';

export interface AssetScanEvent {
  modality: AssetScanModality;
  /** The raw code value read from the scanner. */
  code: string;
  scannedBy: string;
  scannedAt: Date;
  deviceId?: string;
  gpsCoords?: GpsCoordinates;
}

export interface AssetScanResolution {
  assetId: string;
  tenantId: string;
  resolvedVia: AssetScanModality | 'serialNumber' | 'id';
  scannedAt: Date;
  scannedBy: string;
}
