import { Body, Controller, Post, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiBody } from '@nestjs/swagger';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { CAPABILITY, AssetScanEvent } from '@aiopsxpert/domain';
import { AssetIdentificationService } from './asset-identification.service';

@ApiTags('Asset Scan')
@ApiBearerAuth('JWT')
@Controller()
export class AssetIdentificationController {
  constructor(private readonly service: AssetIdentificationService) {}

  @Post('assets/scan')
  @RequiresCapability(CAPABILITY.QR_SCAN)
  @ApiOperation({
    summary: 'Resolve a QR / NFC / RFID / barcode scan to an asset with active work orders',
    description:
      'Accepts any scan modality and returns the resolved asset + its open work orders in one call. ' +
      'The capability gate checks QR (always) — RFID and NFC scans additionally require those capabilities on the tenant.',
  })
  @ApiBody({ type: Object })
  async scan(@Body() body: Omit<AssetScanEvent, 'scannedBy'>, @Request() req: any) {
    const scannedBy: string = req.user?.sub ?? req.tenantContext?.userId ?? 'unknown';
    const event: AssetScanEvent = {
      ...body,
      scannedBy,
      scannedAt: body.scannedAt ? new Date(body.scannedAt) : new Date(),
    };
    const data = await this.service.resolveScan(event);
    return { success: true, data };
  }
}
