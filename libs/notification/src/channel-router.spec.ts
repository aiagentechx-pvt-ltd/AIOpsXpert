import { describe, it, expect, vi } from 'vitest';
import {
  NotificationChannelRouter,
  NotificationPreference,
  NotificationRecipient,
  ChannelMessage,
} from './channel-router';

function recipient(overrides: Partial<NotificationRecipient> = {}): NotificationRecipient {
  return {
    userId: 'u1',
    phoneNumber: '+919999000011',
    pushTokens: ['device-1'],
    email: 'tech@example.com',
    locale: 'en',
    ...overrides,
  };
}

function message(overrides: Partial<ChannelMessage> = {}): ChannelMessage {
  return {
    title: 'Task assigned',
    body: 'New task #42 — pump replacement',
    ...overrides,
  };
}

function defaultPrefs(overrides: Partial<NotificationPreference> = {}): NotificationPreference {
  return {
    userId: 'u1',
    channels: { whatsapp: true, push: true, email: true, sms: true, inApp: true },
    preferredLocale: 'en',
    ...overrides,
  };
}

describe('NotificationChannelRouter', () => {
  it('short-circuits at the first successful channel and still records in-app', async () => {
    const whatsapp = { sendMessage: vi.fn().mockResolvedValue(undefined) };
    const push = { sendToDevice: vi.fn(), sendToTopic: vi.fn() };
    const email = { sendEmail: vi.fn() };
    const inApp = { recordInApp: vi.fn().mockResolvedValue(undefined) };

    const router = new NotificationChannelRouter({ whatsapp, push, email, inApp });
    const results = await router.send(recipient(), message(), defaultPrefs());

    expect(whatsapp.sendMessage).toHaveBeenCalledTimes(1);
    expect(push.sendToDevice).not.toHaveBeenCalled();
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(inApp.recordInApp).toHaveBeenCalledTimes(1);
    expect(results.find((r) => r.channel === 'whatsapp')?.ok).toBe(true);
    expect(results.find((r) => r.channel === 'inApp')?.ok).toBe(true);
  });

  it('falls through to push when WhatsApp fails', async () => {
    const whatsapp = { sendMessage: vi.fn().mockRejectedValue(new Error('Meta 4xx')) };
    const push = { sendToDevice: vi.fn().mockResolvedValue(undefined), sendToTopic: vi.fn() };
    const inApp = { recordInApp: vi.fn().mockResolvedValue(undefined) };

    const router = new NotificationChannelRouter({ whatsapp, push, inApp });
    const results = await router.send(recipient(), message(), defaultPrefs());

    expect(whatsapp.sendMessage).toHaveBeenCalled();
    expect(push.sendToDevice).toHaveBeenCalled();
    expect(results.find((r) => r.channel === 'whatsapp')?.ok).toBe(false);
    expect(results.find((r) => r.channel === 'push')?.ok).toBe(true);
  });

  it('respects user opt-out for non-mandatory messages', async () => {
    const whatsapp = { sendMessage: vi.fn() };
    const push = { sendToDevice: vi.fn().mockResolvedValue(undefined), sendToTopic: vi.fn() };
    const inApp = { recordInApp: vi.fn().mockResolvedValue(undefined) };

    const router = new NotificationChannelRouter({ whatsapp, push, inApp });
    const prefs = defaultPrefs({
      channels: { whatsapp: false, push: true, email: true, sms: true, inApp: true },
    });

    await router.send(recipient(), message(), prefs);

    expect(whatsapp.sendMessage).not.toHaveBeenCalled();
    expect(push.sendToDevice).toHaveBeenCalled();
  });

  it('overrides opt-out for mandatory (SLA/compliance) messages', async () => {
    const whatsapp = { sendMessage: vi.fn().mockResolvedValue(undefined) };
    const inApp = { recordInApp: vi.fn().mockResolvedValue(undefined) };

    const router = new NotificationChannelRouter({ whatsapp, inApp });
    const prefs = defaultPrefs({
      channels: { whatsapp: false, push: false, email: false, sms: false, inApp: true },
    });

    await router.send(recipient(), message({ mandatory: true }), prefs);

    expect(whatsapp.sendMessage).toHaveBeenCalled();
  });

  it('uses the recipient locale when no preferred locale is configured', async () => {
    const whatsapp = { sendMessage: vi.fn().mockResolvedValue(undefined) };
    const router = new NotificationChannelRouter({ whatsapp });

    await router.send(
      recipient({ locale: 'te' }),
      message({ whatsappTemplate: 'mms_task_assigned', whatsappVariables: ['Ravi', 'pump'] }),
      null,
    );

    expect(whatsapp.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ languageCode: 'te', templateName: 'mms_task_assigned' }),
    );
  });
});
