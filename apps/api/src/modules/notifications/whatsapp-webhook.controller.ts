import { Controller, Get, Post, Body, Query, Headers, Inject, Logger, BadRequestException, ForbiddenException } from '@nestjs/common';
import { Public } from '../../common/guards/auth.guard';
import {
  parseInboundWhatsApp,
  classifyWhatsAppCommand,
  WhatsAppInboundMessage,
} from '@aiopsxpert/notification';
import {
  EVENT_BUS,
  EventBus,
  WORKFORCE_REPOSITORY,
  WorkforceRepository,
  TASK_REPOSITORY,
  TaskRepository,
} from '@aiopsxpert/domain';
import * as crypto from 'crypto';

/**
 * Inbound webhook for WhatsApp Business API replies.
 *
 * Two endpoints:
 *   - GET  /webhooks/whatsapp   verification handshake (Meta sends hub.challenge once)
 *   - POST /webhooks/whatsapp   receives every inbound message
 *
 * Both are @Public() because Meta authenticates by:
 *   1. Returning the configured verify token on the GET handshake.
 *   2. Signing every POST body with X-Hub-Signature-256 (HMAC-SHA256 of the raw body
 *      using the App Secret as the key).
 *
 * On a recognised "done" reply, we look up the technician by phone, find their most
 * recently in-progress task, and publish a `task.complete-requested` event onto the
 * shared bus. Downstream services (work-order service, audit, automation) react to
 * that event the same way they would to a mobile-app completion.
 */
@Controller('webhooks/whatsapp')
export class WhatsAppWebhookController {
  private readonly logger = new Logger(WhatsAppWebhookController.name);

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    @Inject(WORKFORCE_REPOSITORY) private readonly workforce: WorkforceRepository,
    @Inject(TASK_REPOSITORY) private readonly tasks: TaskRepository,
  ) {}

  /**
   * GET verification — Meta calls this once when the webhook URL is registered.
   * Echoes `hub.challenge` only when `hub.verify_token` matches `WHATSAPP_VERIFY_TOKEN`.
   */
  @Public()
  @Get()
  async verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const expected = process.env.WHATSAPP_VERIFY_TOKEN ?? '';
    if (mode === 'subscribe' && token && token === expected) {
      return challenge;
    }
    throw new ForbiddenException('Verification token mismatch');
  }

  @Public()
  @Post()
  async receive(
    @Headers('x-hub-signature-256') signatureHeader: string | undefined,
    @Body() body: any,
  ): Promise<{ accepted: number }> {
    this.assertValidSignature(signatureHeader, body);

    const messages = parseInboundWhatsApp(body);
    if (messages.length === 0) return { accepted: 0 };

    let processed = 0;
    for (const msg of messages) {
      try {
        await this.handleMessage(msg);
        processed += 1;
      } catch (err) {
        this.logger.warn(
          `Failed to handle inbound WhatsApp message from ${msg.from}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return { accepted: processed };
  }

  private async handleMessage(msg: WhatsAppInboundMessage) {
    const command = classifyWhatsAppCommand(msg.text);
    if (command === 'unknown' || command === 'help') {
      // No-op — the outbound side may answer with a help template via automation rules.
      return;
    }

    // Find the technician by phone number across all tenants the workforce repo serves.
    const user = await this.findUserByPhone(msg.from);
    if (!user) {
      this.logger.debug(`Inbound WhatsApp from unknown phone ${msg.from} — dropping`);
      return;
    }

    if (command === 'done') {
      const task = await this.findInProgressTask(user.tenantId, user.id);
      if (!task) {
        this.logger.debug(`User ${user.id} replied DONE but has no in-progress task`);
        return;
      }
      await this.eventBus.publish({
        tenantId: user.tenantId,
        eventType: 'task.complete-requested',
        sourceSystem: 'WhatsApp',
        payload: {
          taskId: task.id,
          workOrderId: task.workOrderId,
          userId: user.id,
          channel: 'whatsapp',
          messageId: msg.messageId,
          rawText: msg.text,
        },
      });
    }

    if (command === 'reject') {
      await this.eventBus.publish({
        tenantId: user.tenantId,
        eventType: 'task.reject-requested',
        sourceSystem: 'WhatsApp',
        payload: {
          userId: user.id,
          channel: 'whatsapp',
          messageId: msg.messageId,
          rawText: msg.text,
        },
      });
    }
  }

  private async findUserByPhone(phone: string) {
    const findByPhone = (this.workforce as any).findByPhone as
      | ((phone: string) => Promise<any | null>)
      | undefined;
    if (typeof findByPhone === 'function') {
      return findByPhone.call(this.workforce, phone);
    }
    return null;
  }

  private async findInProgressTask(tenantId: string, userId: string) {
    const tasks = await this.tasks.listTasksByAssignedUser(tenantId, userId);
    return tasks.find((t) => t.status === 'in_progress' || (t.status as any) === 'InProgress') ?? null;
  }

  private assertValidSignature(signatureHeader: string | undefined, body: any) {
    const appSecret = process.env.WHATSAPP_APP_SECRET;
    if (!appSecret) {
      // No secret configured — accept everything but log loudly so prod misconfig is obvious.
      this.logger.warn('WHATSAPP_APP_SECRET not set — webhook signature verification disabled');
      return;
    }
    if (!signatureHeader) {
      throw new BadRequestException({
        intlCode: 'error.whatsapp.signature_missing',
        message: 'X-Hub-Signature-256 header missing',
      });
    }
    const expected =
      'sha256=' +
      crypto.createHmac('sha256', appSecret).update(JSON.stringify(body)).digest('hex');
    // Constant-time comparison.
    if (!safeCompare(signatureHeader, expected)) {
      throw new ForbiddenException({
        intlCode: 'error.whatsapp.signature_invalid',
        message: 'WhatsApp signature verification failed',
      });
    }
  }
}

function safeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
