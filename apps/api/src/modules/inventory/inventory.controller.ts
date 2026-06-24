import { Controller, Get, Post, Put, Patch, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';

@ApiTags('Inventory')
@ApiBearerAuth('JWT')
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('parts')
  async listParts() {
    return this.inventoryService.listParts();
  }

  @Get('metrics')
  async getMetrics() {
    return this.inventoryService.getMetrics();
  }

  @Get('parts/:id')
  async getPart(@Param('id') id: string) {
    return this.inventoryService.getPart(id);
  }

  @Post('parts')
  async createPart(@Body() body: any) {
    return this.inventoryService.createPart(body);
  }

  @Put('parts/:id')
  async updatePart(@Param('id') id: string, @Body() body: any) {
    return this.inventoryService.updatePart(id, body);
  }

  @Post('usage')
  async logUsage(@Body() body: any) {
    return this.inventoryService.logUsage(body);
  }

  @Get('alerts/low-stock')
  async getLowStockAlerts() {
    return this.inventoryService.getLowStockAlerts();
  }

  // ===== PARTS INDENT =====

  @Post('indents')
  async createIndent(@Body() body: any) {
    return this.inventoryService.createIndent(body);
  }

  @Get('indents')
  async listIndents(@Query('workOrderId') workOrderId?: string) {
    if (workOrderId) {
      return this.inventoryService.listIndentsByWorkOrder(workOrderId);
    }
    return this.inventoryService.listIndents();
  }

  @Get('indents/pending')
  async listPendingIndents() {
    return this.inventoryService.listPendingIndents();
  }

  @Get('indents/:id')
  async getIndent(@Param('id') id: string) {
    return this.inventoryService.getIndent(id);
  }

  @Patch('indents/:id/approve')
  async approveIndent(@Param('id') id: string, @Body() body: { approvedBy: string }) {
    return this.inventoryService.approveIndent(id, body.approvedBy);
  }

  @Patch('indents/:id/reject')
  async rejectIndent(@Param('id') id: string, @Body() body: { rejectedBy: string; reason: string }) {
    return this.inventoryService.rejectIndent(id, body.rejectedBy, body.reason);
  }
}

