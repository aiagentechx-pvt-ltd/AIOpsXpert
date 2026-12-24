import 'reflect-metadata';
import { createHmac } from 'crypto';
import { BadRequestException, ForbiddenException, Logger, UnauthorizedException } from '@nestjs/common';
import { WoTaskStatus } from '@aiopsxpert/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WhatsAppWebhookController } from './whatsapp-webhook.controller';

const SECRET = 'configured-for-this-test';
const TECHNICIAN_PHONE = '15550100';
const DONE_MESSAGE = {
  entry: [{ changes: [{ value: { messages: [{ from: TECHNICIAN_PHONE, id: 'message-1', text: { body: 'done' } }] } }] }],
};

function sign(body: object, secret: string): string {
  return `sha256=${createHmac('sha256', secret).update(JSON.stringify(body)).digest('hex')}`;
}

describe('WhatsAppWebhookController', () => {
  const publish = vi.fn();
  const logError = vi.spyOn(Logger.prototype, 'error');
  let controller: WhatsAppWebhookController;

  beforeEach(() => {
    publish.mockReset();
    logError.mockReset();
    // The sender is a known technician with a task in progress, so an accepted message always publishes.
    const eventBus = Object.assign(Object.create(null), { publish });
    const workforce = Object.assign(Object.create(null), {
      findByPhone: async () => ({ id: 'user-1', tenantId: 'tenant-1' }),
    });
    const tasks = Object.assign(Object.create(null), {
      listTasksByAssignedUser: async () => [{ id: 'task-1', workOrderId: 'work-order-1', status: WoTaskStatus.InProgress }],
    });
    controller = new WhatsAppWebhookController(eventBus, workforce, tasks);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['unset, signed message', undefined, sign(DONE_MESSAGE, 'any-other-value')],
    ['unset, unsigned message', undefined, undefined],
    ['empty, message signed with an empty secret', '', sign(DONE_MESSAGE, '')],
    ['empty, unsigned message', '', undefined],
  ])(
    '#223 TC1 without a configured secret every message is refused and the variable is named: %s',
    async (_case, secret, signature) => {
      vi.stubEnv('WHATSAPP_APP_SECRET', secret);

      await expect(controller.receive(signature, DONE_MESSAGE)).rejects.toThrow(UnauthorizedException);

      expect(publish).not.toHaveBeenCalled();
      expect(logError).toHaveBeenCalledTimes(1);
      expect(logError).toHaveBeenCalledWith(expect.stringContaining('WHATSAPP_APP_SECRET'));
    },
  );

  it('#223 TC2 a correctly signed message is accepted', async () => {
    vi.stubEnv('WHATSAPP_APP_SECRET', SECRET);

    const result = await controller.receive(sign(DONE_MESSAGE, SECRET), DONE_MESSAGE);

    expect(result).toEqual({ accepted: 1 });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-1', eventType: 'task.complete-requested' }),
    );
  });

  it.each([
    ['missing', undefined, BadRequestException],
    ['made with another secret', sign(DONE_MESSAGE, 'another-secret'), ForbiddenException],
    ['made for another message', sign({ entry: [] }, SECRET), ForbiddenException],
    ['too short', sign(DONE_MESSAGE, SECRET).slice(0, -2), ForbiddenException],
  ])('#223 TC3 a message whose signature is not valid publishes nothing: %s', async (_case, signature, refusal) => {
    vi.stubEnv('WHATSAPP_APP_SECRET', SECRET);

    await expect(controller.receive(signature, DONE_MESSAGE)).rejects.toThrow(refusal);

    expect(publish).not.toHaveBeenCalled();
  });

  it.each([undefined, SECRET])('#223 TC5 the verification request does not depend on the secret: %s', async (secret) => {
    vi.stubEnv('WHATSAPP_APP_SECRET', secret);
    vi.stubEnv('WHATSAPP_VERIFY_TOKEN', 'verify-token');

    expect(await controller.verify('subscribe', 'verify-token', 'challenge-1')).toBe('challenge-1');
  });
});
