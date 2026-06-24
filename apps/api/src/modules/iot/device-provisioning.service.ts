import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { 
  SENSOR_DEVICE_REPOSITORY,
  SensorDeviceRepository,
  SensorDevice,
  SensorDeviceStatus
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';
import * as crypto from 'crypto';

@Injectable()
export class DeviceProvisioningService {
  constructor(
    @Inject(SENSOR_DEVICE_REPOSITORY)
    private readonly deviceRepo: SensorDeviceRepository
  ) {}

  async generateProvisioningToken(tenantId: string, deviceType: string): Promise<string> {
    // In a real system, this would be stored in the DB (DeviceProvisioningToken)
    // For MVP, we'll return a signed JWT or simple secure random string.
    const token = crypto.randomBytes(32).toString('hex');
    return token;
  }

  async registerDevice(tenantId: string, payload: {
    assetId: string;
    siteId: string;
    deviceType: string;
    protocol: string;
  }): Promise<{ device: SensorDevice; apiKey: string }> {
    const deviceId = createId('dev');
    const apiKey = crypto.randomBytes(32).toString('hex');
    const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex');

    const device: SensorDevice = {
      id: deviceId,
      tenantId,
      assetId: payload.assetId,
      siteId: payload.siteId,
      deviceType: payload.deviceType,
      protocol: payload.protocol,
      status: SensorDeviceStatus.Active,
      credentials: hashedKey, // store hashed
    };

    const registered = await this.deviceRepo.register(device);

    // Return the raw API key ONCE. It cannot be retrieved again.
    return { device: registered, apiKey };
  }

  async validateDeviceCredentials(tenantId: string, deviceId: string, providedKey: string): Promise<boolean> {
    const devices = await this.deviceRepo.findByTenant(tenantId);
    const device = devices.find(d => d.id === deviceId);
    
    if (!device || device.status !== SensorDeviceStatus.Active || !device.credentials) {
      return false;
    }

    const hashedProvided = crypto.createHash('sha256').update(providedKey).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(hashedProvided), Buffer.from(device.credentials));
  }
}
