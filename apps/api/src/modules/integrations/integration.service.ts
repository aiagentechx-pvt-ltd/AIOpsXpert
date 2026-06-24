import { Injectable, Inject, Logger } from '@nestjs/common';
import { TallyConnector } from '@aiopsxpert/integration';
import { EVENT_BUS, StandardEventType, JsonObject } from '@aiopsxpert/domain';
import { EventBus } from '@aiopsxpert/event-bus';

@Injectable()
export class IntegrationService {
  private readonly logger = new Logger(IntegrationService.name);
  private tally: TallyConnector;

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus
  ) {
    this.tally = new TallyConnector(process.env.TALLY_ENDPOINT ?? 'http://localhost:9000');
  }

  async syncWorkOrderToTally(tenantId: string, workOrder: JsonObject) {
    this.logger.log(`Syncing WO ${workOrder.id} to Tally`, { tenantId });

    const result = await this.tally.sendOutbound({
      type: 'WorkOrder',
      id: workOrder.id,
      amount: workOrder.totalCost || 0,
      debitLedger: 'Maintenance Expenses',
      creditLedger: 'Cash'
    });

    return result;
  }

  async syncPurchaseOrderToTally(tenantId: string, purchaseOrder: JsonObject) {
    this.logger.log(`Syncing PO ${purchaseOrder.id} to Tally`, { tenantId });

    const result = await this.tally.sendOutbound({
      type: 'PurchaseOrder',
      id: purchaseOrder.id,
      amount: purchaseOrder.totalCost || 0,
      debitLedger: 'Purchase Account',
      creditLedger: 'Vendor Payable'
    });

    return result;
  }
}
