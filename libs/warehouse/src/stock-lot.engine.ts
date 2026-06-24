import { QualityStatus, StockLotSnapshot, StockMovementType } from '@aiopsxpert/domain';

/**
 * Bumped whenever a formula changes in a way downstream consumers must track.
 * Mirrors `CONTRACT_CREDIT_ENGINE_VERSION` (`libs/billing`).
 */
export const STOCK_LOT_ENGINE_VERSION = 1;

export type IssueReason =
  | 'lot_closed'
  | 'quality_status_not_unrestricted'
  | 'lot_frozen'
  | 'lot_expired'
  | 'insufficient_available_quantity'
  | 'invalid_quantity';

export interface IssueValidationResult {
  eligible: boolean;
  reason?: IssueReason;
  availableQuantity: number;
}

export interface FefoAllocation {
  stockLotId: string;
  quantity: number;
}

export interface FefoPickResult {
  fulfilled: boolean;
  allocations: FefoAllocation[];
  shortfall: number;
  totalAvailable: number;
}

export interface ReceiptInput {
  materialId: string;
  materialVariantId?: string;
  quantity: number;
  initialQualityStatus: QualityStatus;
}

export interface ReceiptResult {
  movementType: StockMovementType;
  quantity: number;
  initialQualityStatus: QualityStatus;
  initialReservedQuantity: number;
}

/**
 * Pure, deterministic engine over stock-lot state. Has no I/O — application
 * services load `StockLotSnapshot`s from the repository, call this engine to
 * validate/compute the transition, then persist the resulting movement and
 * lot-quantity delta. Mirrors `ContractCreditEngine` (`libs/billing`).
 */
export class StockLotEngine {
  /** Available-to-Promise (ADR-0047): on-hand minus reserved. Never negative by construction. */
  static calculateAvailableQuantity(lot: Pick<StockLotSnapshot, 'quantityOnHand' | 'reservedQuantity'>): number {
    return Math.max(0, lot.quantityOnHand - lot.reservedQuantity);
  }

  /** Status/quality/freeze/expiry gates shared by `validateIssue` and `isPickable` — quantity-independent. */
  private static failingGate(lot: StockLotSnapshot, asOfDate: Date): IssueReason | undefined {
    if (lot.status !== 'open') return 'lot_closed';
    if (lot.qualityStatus !== 'unrestricted') return 'quality_status_not_unrestricted';
    if (lot.isFrozen) return 'lot_frozen';
    if (lot.expiryDate && lot.expiryDate <= asOfDate) return 'lot_expired';
    return undefined;
  }

  /**
   * The single ATP rule (ADR-0047): a lot may only be debited (pick / consume /
   * transfer / dispatch / scrap) when open, unrestricted, unfrozen, unexpired,
   * and the requested quantity does not exceed what's available.
   */
  static validateIssue(
    lot: StockLotSnapshot,
    quantity: number,
    asOfDate: Date = new Date()
  ): IssueValidationResult {
    const availableQuantity = this.calculateAvailableQuantity(lot);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { eligible: false, reason: 'invalid_quantity', availableQuantity };
    }

    const gateFailure = this.failingGate(lot, asOfDate);
    if (gateFailure) {
      return { eligible: false, reason: gateFailure, availableQuantity };
    }

    if (quantity > availableQuantity) {
      return { eligible: false, reason: 'insufficient_available_quantity', availableQuantity };
    }

    return { eligible: true, availableQuantity };
  }

  /** True only when every ATP/quality/freeze/expiry gate passes and some quantity is available — the FEFO pick-candidate filter. */
  static isPickable(lot: StockLotSnapshot, asOfDate: Date = new Date()): boolean {
    if (this.failingGate(lot, asOfDate)) return false;
    return this.calculateAvailableQuantity(lot) > 0;
  }

  /**
   * FEFO picking (ADR-0038/0047): pickable lots ordered by soonest expiry
   * first (nulls — non-expiring stock — sort last), greedily allocated until
   * `requiredQuantity` is satisfied. Never over-allocates a single lot beyond
   * its available quantity. Deterministic for fixed inputs.
   */
  static selectFefoLots(
    candidates: StockLotSnapshot[],
    requiredQuantity: number,
    asOfDate: Date = new Date()
  ): FefoPickResult {
    const pickable = candidates
      .filter((lot) => this.isPickable(lot, asOfDate))
      .slice()
      .sort((a, b) => {
        const aTime = a.expiryDate ? a.expiryDate.getTime() : Number.POSITIVE_INFINITY;
        const bTime = b.expiryDate ? b.expiryDate.getTime() : Number.POSITIVE_INFINITY;
        if (aTime !== bTime) return aTime - bTime;
        return a.id.localeCompare(b.id);
      });

    const totalAvailable = pickable.reduce((sum, lot) => sum + this.calculateAvailableQuantity(lot), 0);

    const allocations: FefoAllocation[] = [];
    let remaining = requiredQuantity;
    for (const lot of pickable) {
      if (remaining <= 0) break;
      const available = this.calculateAvailableQuantity(lot);
      if (available <= 0) continue;
      const take = Math.min(available, remaining);
      allocations.push({ stockLotId: lot.id, quantity: take });
      remaining -= take;
    }

    return {
      fulfilled: remaining <= 0,
      allocations,
      shortfall: Math.max(0, remaining),
      totalAvailable,
    };
  }

  /**
   * Computes the shape of a receipt (Layer 1 always opens a new lot — putaway
   * consolidation strategy is ADR-0051, Layer 2). The category's
   * `defaultReceiptStatus` (ADR-0047) decides whether the lot opens
   * `unrestricted` or `quarantine`.
   */
  static buildReceipt(input: ReceiptInput): ReceiptResult {
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      throw new RangeError('Receipt quantity must be a positive number');
    }
    return {
      movementType: 'receipt',
      quantity: input.quantity,
      initialQualityStatus: input.initialQualityStatus,
      initialReservedQuantity: 0,
    };
  }
}
