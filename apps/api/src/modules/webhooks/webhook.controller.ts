import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { WebhookService, RegisterWebhookDto } from './webhook.service';
import { RequirePermissions } from '../../common/guards/auth.guard';

@ApiTags('Webhooks')
@ApiBearerAuth('JWT')
@Controller('webhooks/subscriptions')
@RequirePermissions('settings:write')
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @Get()
  @RequirePermissions('settings:read')
  list() {
    return this.webhookService.listSubscriptions();
  }

  @Post()
  register(@Body() body: RegisterWebhookDto) {
    return this.webhookService.register(body);
  }

  @Get(':id')
  @RequirePermissions('settings:read')
  getById(@Param('id') id: string) {
    return this.webhookService.getById(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.webhookService.delete(id);
  }
}
