import { Body, Controller, Delete, Get, Param, Post, Put, Headers, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PlanEnforcementGuard, RequirePlanLimit } from '../pricing/plan-enforcement.guard';
import { AssetService } from './asset.service';
import { AssetContractService } from './asset-contract.service';
import { AssetDependencyService, CreateDependencyDto } from './asset-dependency.service';
import {
  CreateAssetCategoryRequest,
  CreateAssetDto,
  InitiateTransferDto,
  ReceiveTransferDto,
  ReportDowntimeDto,
  ResolveDowntimeDto,
  InitiateAssetDecisionDto,
  LinkAssetContractRequest,
} from '@aiopsxpert/api-contracts';
import { CAPABILITY } from '@aiopsxpert/domain';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { UuidParam } from '../../common/decorators/uuid-param.decorator';
import { RequirePermissions } from '../../common/guards/auth.guard';

@ApiTags('Assets')
@ApiBearerAuth('JWT')
@Controller('assets')
export class AssetController {
  constructor(
    private readonly assetService: AssetService,
    private readonly dependencyService: AssetDependencyService,
    private readonly contractService: AssetContractService,
  ) {}

  @Post()
  @UseGuards(PlanEnforcementGuard)
  @RequirePlanLimit('asset')
  createAsset(@Body() body: CreateAssetDto) {
    return this.assetService.createAsset(body);
  }

  @Get()
  listAssets() {
    return this.assetService.listAssets();
  }

  @Get(':id')
  getAsset(@Param('id') id: string) {
    return this.assetService.getAsset(id);
  }

  @Get('qr/:qrCode')
  getAssetByQr(@Param('qrCode') qrCode: string) {
    return this.assetService.getAssetByQr(qrCode);
  }


  @Put(':id/contract')
  @RequirePermissions('settings:manage')
  linkContract(@UuidParam('id') id: string, @Body() body: LinkAssetContractRequest) {
    return this.contractService.link(id, body);
  }

  // --- Transfer Endpoints ---

  @Get('transfers/pending')
  listPendingTransfers() {
    return this.assetService.listPendingTransfers();
  }

  @Post(':id/transfers')
  initiateTransfer(
    @Param('id') assetId: string,
    @Body() body: InitiateTransferDto
  ) {
    return this.assetService.initiateTransfer(assetId, body);
  }

  @Post(':id/transfers/:transferId/receive')
  receiveTransfer(
    @Param('id') assetId: string,
    @Param('transferId') transferId: string,
    @Body() body: ReceiveTransferDto
  ) {
    return this.assetService.receiveTransfer(assetId, transferId, body);
  }

  @Get(':id/transfers')
  getTransferHistory(@Param('id') assetId: string) {
    return this.assetService.getTransferHistory(assetId);
  }

  // --- Downtime Endpoints ---

  @Post(':id/downtime')
  reportDowntime(
    @Param('id') assetId: string,
    @Body() body: ReportDowntimeDto
  ) {
    return this.assetService.reportDowntime(assetId, body);
  }

  @Post(':id/downtime/:downtimeId/resolve')
  resolveDowntime(
    @Param('id') assetId: string,
    @Param('downtimeId') downtimeId: string,
    @Body() body: ResolveDowntimeDto
  ) {
    return this.assetService.resolveDowntime(assetId, downtimeId, body);
  }

  @Get(':id/metrics')
  getAssetMetrics(
    @Param('id') assetId: string,
    @Query('days') days?: string
  ) {
    return this.assetService.getAssetMetrics(assetId, days ? parseInt(days) : 30);
  }

  // --- Postmortem / Decision Endpoints ---

  @Post(':id/decisions')
  initiateDecision(
    @Param('id') assetId: string,
    @Body() body: InitiateAssetDecisionDto
  ) {
    return this.assetService.initiateDecision(assetId, body);
  }

  @Get(':id/decisions')
  getAssetDecisions(@Param('id') assetId: string) {
    return this.assetService.getAssetDecisions(assetId);
  }

  // --- Dependency Graph Endpoints ---

  @Post(':id/dependencies')
  @RequiresCapability(CAPABILITY.DEPENDENCY_GRAPH)
  createDependency(
    @Param('id') sourceAssetId: string,
    @Body() body: CreateDependencyDto,
  ) {
    return this.dependencyService.createDependency({ ...body, sourceAssetId });
  }

  @Get(':id/dependencies')
  @RequiresCapability(CAPABILITY.DEPENDENCY_GRAPH)
  listDependencies(@Param('id') assetId: string) {
    return this.dependencyService.listForAsset(assetId);
  }

  @Delete(':id/dependencies/:depId')
  @RequiresCapability(CAPABILITY.DEPENDENCY_GRAPH)
  deleteDependency(
    @Param('id') _assetId: string,
    @Param('depId') depId: string,
  ) {
    return this.dependencyService.deleteDependency(depId);
  }

  @Get(':id/impact')
  @RequiresCapability(CAPABILITY.DEPENDENCY_GRAPH)
  getImpact(
    @Param('id') assetId: string,
    @Query('direction') direction: 'downstream' | 'upstream' = 'downstream',
    @Query('maxDepth') maxDepth?: string,
  ) {
    return this.dependencyService.computeImpact(
      assetId,
      direction,
      maxDepth ? parseInt(maxDepth, 10) : undefined,
    );
  }
}
