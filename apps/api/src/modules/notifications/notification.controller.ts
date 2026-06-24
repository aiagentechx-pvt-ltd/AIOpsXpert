import { Controller, Get, Post, Put, Body, Param } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { NotificationType } from '@aiopsxpert/domain';

@ApiTags('Notifications')
@ApiBearerAuth('JWT')
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  async getNotifications() {
    return this.notificationService.listNotifications();
  }

  @Get('unread-count')
  async getUnreadCount() {
    return { count: await this.notificationService.countUnread() };
  }

  @Put(':id/read')
  async markAsRead(@Param('id') id: string) {
    await this.notificationService.markAsRead(id);
    return { success: true };
  }

  @Put('read-all')
  async markAllAsRead() {
    await this.notificationService.markAllAsRead();
    return { success: true };
  }

  @Post()
  async send(@Body() body: {
    recipientUserId: string;
    title: string;
    body: string;
    type: NotificationType;
  }) {
    return this.notificationService.sendNotification(body);
  }

  // WhatsApp inbound webhook moved to WhatsAppWebhookController (Sprint 3) —
  // routes are now /webhooks/whatsapp (GET + POST) with HMAC signature verification.
}
