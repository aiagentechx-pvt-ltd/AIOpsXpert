import { Controller, Post, Get, Body, Param, Query, UseGuards, Req, HttpCode, HttpStatus, UnauthorizedException, Header, Headers } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { DeviceProvisioningService } from './device-provisioning.service';
import { IoTIngestionService } from './iot-ingestion.service';
import { MqttIngestHandler } from '@aiopsxpert/iot';
import * as crypto from 'crypto';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantContext } from '@aiopsxpert/domain';
import { IotQueryService } from './iot-query.service';

@ApiTags('IoT')
@ApiBearerAuth('JWT')
@Controller('api/v1/iot')
export class IoTController {
  constructor(
    private readonly provisioningService: DeviceProvisioningService,
    private readonly ingestionService: IoTIngestionService,
    private readonly ingestHandler: MqttIngestHandler,
    private readonly iotQueryService: IotQueryService,
  ) {}

  @Post('provisioning/token')
  async generateToken(@CurrentTenant() tenantContext: TenantContext, @Body() body: { deviceType: string }) {
    const tenantId = tenantContext.tenantId;
    const token = await this.provisioningService.generateProvisioningToken(tenantId, body.deviceType);
    return { token };
  }

  @Post('provisioning/register')
  async registerDevice(@Body() payload: { 
    tenantId: string;
    token: string; 
    assetId: string; 
    siteId: string; 
    deviceType: string; 
    protocol: string; 
  }) {
    // In real system, validate token here
    const result = await this.provisioningService.registerDevice(payload.tenantId, {
      assetId: payload.assetId,
      siteId: payload.siteId,
      deviceType: payload.deviceType,
      protocol: payload.protocol
    });
    return result;
  }

  @Post('ingest/webhook')
  @HttpCode(HttpStatus.OK)
  async webhookIngest(@Body() payload: any, @Headers('x-mms-signature') signature: string) {
    // 1. Validate HMAC signature
    const secret = process.env.IOT_WEBHOOK_SECRET || 'test-secret';
    if (!signature) {
      throw new UnauthorizedException('Missing signature');
    }

    const hmac = crypto.createHmac('sha256', secret);
    const digest = hmac.update(JSON.stringify(payload)).digest('hex');
    
    if (signature !== digest) {
      throw new UnauthorizedException('Invalid signature');
    }
    
    // 2. Parse tenant from payload or headers
    const tenantId = payload.tenantId;
    if (!tenantId) throw new Error('Missing tenantId');

    // 3. Process
    const readings = this.ingestHandler.parse(payload, tenantId);
    if (readings.length > 0) {
      await this.ingestionService.processReadings(tenantId, readings);
    }
    return { accepted: readings.length };
  }

  /**
   * Power-consumption time series for the IoT dashboard widget.
   * Returns time-bucketed kW averages over the requested period.
   *
   *   GET /api/v1/iot/power-consumption?assetId=...&from=...&to=...&interval=1 hour
   *
   * If `assetId` is omitted, returns a tenant-wide aggregate across all assets that
   * report `active_power_kw`. `interval` accepts any TimescaleDB `time_bucket` literal.
   */
  @Get('power-consumption')
  async powerConsumption(
    @CurrentTenant() tenantContext: TenantContext,
    @Query('assetId') assetId: string | undefined,
    @Query('readingType') readingType: string = 'active_power_kw',
    @Query('from') fromIso: string | undefined,
    @Query('to') toIso: string | undefined,
    @Query('interval') interval: string = '1 hour',
  ) {
    const to = toIso ? new Date(toIso) : new Date();
    const from = fromIso ? new Date(fromIso) : new Date(to.getTime() - 24 * 3600 * 1000);

    if (assetId) {
      const buckets = await this.iotQueryService.getPowerConsumption(
        tenantContext.tenantId, assetId, readingType, from, to, interval,
      );
      return { assetId, readingType, interval, buckets };
    }

    const topN = await this.iotQueryService.getTopConsumers(
      tenantContext.tenantId, readingType, from, to, 10,
    );

    return {
      readingType,
      interval,
      from: from.toISOString(),
      to: to.toISOString(),
      topConsumers: topN ?? [],
    };
  }
}
