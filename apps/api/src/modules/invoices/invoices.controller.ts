import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { InvoiceService } from './invoices.service';
import { CreateInvoiceRequest, SubmitInvoiceRequest, ApproveInvoiceRequest, RejectInvoiceRequest } from '@aiopsxpert/api-contracts';
import { RequirePermissions } from '../../common/guards/auth.guard';

/** Only approving and rejecting need `invoice:approve`. The rule is set per route: a new route that decides an invoice must carry it too. */
@Controller('invoices')
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Get()
  async listInvoices(
    @Query('status') status?: string,
    @Query('vendorId') vendorId?: string
  ) {
    if (vendorId) {
      return this.invoiceService.listByVendor(vendorId);
    }
    return this.invoiceService.listAll(status);
  }

  @Get(':id')
  async getInvoice(@Param('id') id: string) {
    return this.invoiceService.getInvoice(id);
  }

  @Post()
  async createInvoice(@Body() body: CreateInvoiceRequest) {
    return this.invoiceService.createInvoice(body);
  }

  @Post(':id/submit')
  async submitInvoice(@Param('id') id: string, @Body() body: SubmitInvoiceRequest) {
    return this.invoiceService.submitInvoice(id, body);
  }

  @Post(':id/approve')
  @RequirePermissions('invoice:approve')
  async approveInvoice(@Param('id') id: string, @Body() body: ApproveInvoiceRequest) {
    return this.invoiceService.approveInvoice(id, body);
  }

  @Post(':id/reject')
  @RequirePermissions('invoice:approve')
  async rejectInvoice(@Param('id') id: string, @Body() body: RejectInvoiceRequest) {
    return this.invoiceService.rejectInvoice(id, body);
  }
}
