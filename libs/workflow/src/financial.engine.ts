import { PurchaseOrder, PurchaseOrderItem } from '@aiopsxpert/domain';

export class FinancialEngine {
  /**
   * Calculates GST for a list of items and updates the total cost.
   * @param items List of purchase order items
   * @param defaultGstRate Default GST rate to apply if not specified on item (e.g. 18)
   */
  calculatePurchaseOrderGST(items: PurchaseOrderItem[], defaultGstRate: number = 18): {
    subTotal: number;
    gstAmount: number;
    totalCost: number;
    updatedItems: PurchaseOrderItem[];
  } {
    let subTotal = 0;
    let totalGstAmount = 0;

    const updatedItems = items.map(item => {
      const itemSubTotal = item.quantity * item.unitCost;
      const gstRate = item.gstRate ?? defaultGstRate;
      const gstAmount = (itemSubTotal * gstRate) / 100;
      
      subTotal += itemSubTotal;
      totalGstAmount += gstAmount;

      return {
        ...item,
        gstRate,
        gstAmount
      };
    });

    return {
      subTotal,
      gstAmount: totalGstAmount,
      totalCost: subTotal + totalGstAmount,
      updatedItems
    };
  }

  /**
   * Validates a GST number (basic Indian format check)
   */
  validateGSTNumber(gstNumber: string): boolean {
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return gstRegex.test(gstNumber);
  }
}
