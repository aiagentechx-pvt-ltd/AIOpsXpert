import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { CreateServiceContractRequest, UpdateServiceContractRequest } from '@aiopsxpert/api-contracts';
import { ProcurementService } from './procurement.service';
import { VendorIntelligenceService } from './vendor-intelligence.service';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { CAPABILITY } from '@aiopsxpert/domain';

@Controller('masters/procurement')
export class ProcurementController {
  constructor(
    private readonly procurementService: ProcurementService,
    private readonly vendorIntelligenceService: VendorIntelligenceService,
  ) {}

  @Get('vendors')
  listVendors() {
    return this.procurementService.listVendors();
  }

  @Get('vendors/:id')
  getVendor(@Param('id') id: string) {
    return this.procurementService.getVendor(id);
  }

  @Post('vendors')
  createVendor(@Body() body: any) {
    return this.procurementService.createVendor(body);
  }

  @Get('contracts')
  listAllContracts() {
    return this.procurementService.listAllContracts();
  }

  @Get('contracts/:id')
  getContract(@Param('id') id: string) {
    return this.procurementService.getContract(id);
  }

  @Get('vendors/:vendorId/contracts')
  listContracts(@Param('vendorId') vendorId: string) {
    return this.procurementService.listContractsByVendor(vendorId);
  }

  @Get('assets/:assetId/contracts')
  listAssetContracts(@Param('assetId') assetId: string) {
    return this.procurementService.listContractsByAsset(assetId);
  }

  @Get('vendors/:id/performance')
  getVendorPerformance(@Param('id') id: string) {
    return this.procurementService.getVendorPerformance(id);
  }

  @Get('vendors/:id/intelligence')
  @RequiresCapability(CAPABILITY.VENDOR_INTELLIGENCE)
  getVendorIntelligence(@Param('id') id: string) {
    return this.vendorIntelligenceService.computeScorecard(id);
  }

  @Post('contracts')
  createContract(@Body() body: CreateServiceContractRequest) {
    return this.procurementService.createContract(body);
  }

  @Put('contracts/:id')
  updateContract(@Param('id') id: string, @Body() body: UpdateServiceContractRequest) {
    return this.procurementService.updateContract(id, body);
  }
}
