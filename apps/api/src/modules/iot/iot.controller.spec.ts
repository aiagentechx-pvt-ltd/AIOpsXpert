import 'reflect-metadata';
import { createHmac } from 'crypto';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { MqttIngestHandler } from '@aiopsxpert/iot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IoTController } from './iot.controller';

const SECRET = 'configured-for-this-test';
const PAYLOAD = {
  tenantId: 'tenant-1',
  deviceId: 'device-1',
  assetId: 'asset-1',
  metrics: [{ name: 'temperature', value: 71.5, unit: 'C' }],
};

function sign(payload: object, secret: string): string {
  return createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
}

describe('IoTController webhook', () => {
  const processReadings = vi.fn();
  const logError = vi.spyOn(Logger.prototype, 'error');
  let controller: IoTController;

  beforeEach(() => {
    processReadings.mockReset();
    logError.mockReset();
    const ingestionService = Object.assign(Object.create(null), { processReadings });
    // The webhook never uses these two services.
    const provisioningService = Object.create(null);
    const queryService = Object.create(null);
    controller = new IoTController(provisioningService, ingestionService, new MqttIngestHandler(), queryService);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['unset: a signed request', undefined, sign(PAYLOAD, 'any-other-value')],
    ['unset: an unsigned request', undefined, undefined],
    ['empty: a request signed with an empty secret', '', sign(PAYLOAD, '')],
    ['empty: an unsigned request', '', undefined],
  ])(
    '#198 TC1 with the secret %s is rejected and the missing variable is logged',
    async (_case, secret, signature) => {
      vi.stubEnv('IOT_WEBHOOK_SECRET', secret);

      await expect(controller.webhookIngest(PAYLOAD, signature)).rejects.toThrow(UnauthorizedException);

      expect(processReadings).not.toHaveBeenCalled();
      expect(logError).toHaveBeenCalledTimes(1);
      expect(logError).toHaveBeenCalledWith(expect.stringContaining('IOT_WEBHOOK_SECRET'));
    },
  );

  it('#198 TC2 a correctly signed request is accepted', async () => {
    vi.stubEnv('IOT_WEBHOOK_SECRET', SECRET);

    const result = await controller.webhookIngest(PAYLOAD, sign(PAYLOAD, SECRET));

    expect(result).toEqual({ accepted: 1 });
    expect(processReadings).toHaveBeenCalledWith('tenant-1', [expect.objectContaining({ deviceId: 'device-1' })]);
  });

  it.each([
    ['missing', undefined],
    ['made with another secret', sign(PAYLOAD, 'another-secret')],
    ['made for another payload', sign({ ...PAYLOAD, tenantId: 'tenant-2' }, SECRET)],
    ['too short', sign(PAYLOAD, SECRET).slice(0, -2)],
    ['too long', `${sign(PAYLOAD, SECRET)}00`],
    ['not hexadecimal', 'é'.repeat(64)],
  ])('#198 TC3 a request whose signature is %s is rejected', async (_case, signature) => {
    vi.stubEnv('IOT_WEBHOOK_SECRET', SECRET);

    await expect(controller.webhookIngest(PAYLOAD, signature)).rejects.toThrow(UnauthorizedException);

    expect(processReadings).not.toHaveBeenCalled();
  });
});
