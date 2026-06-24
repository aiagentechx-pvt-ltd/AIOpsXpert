import { describe, it, expect } from 'vitest';
import { StockLotSnapshot } from '@aiopsxpert/domain';
import { StockLotEngine } from './stock-lot.engine';

const MATERIAL_ID = 'mat-1';

function makeLot(overrides: Partial<StockLotSnapshot> = {}): StockLotSnapshot {
  return {
    id: 'lot-1',
    materialId: MATERIAL_ID,
    quantityOnHand: 100,
    reservedQuantity: 0,
    qualityStatus: 'unrestricted',
    status: 'open',
    expiryDate: null,
    isFrozen: false,
    ...overrides,
  };
}

describe('StockLotEngine.calculateAvailableQuantity', () => {
  it('subtracts reserved from on-hand', () => {
    const lot = makeLot({ quantityOnHand: 100, reservedQuantity: 30 });
    expect(StockLotEngine.calculateAvailableQuantity(lot)).toBe(70);
  });

  it('never returns negative even if reserved exceeds on-hand', () => {
    const lot = makeLot({ quantityOnHand: 10, reservedQuantity: 50 });
    expect(StockLotEngine.calculateAvailableQuantity(lot)).toBe(0);
  });
});

describe('StockLotEngine.validateIssue', () => {
  it('is eligible for a valid pick within available quantity', () => {
    const result = StockLotEngine.validateIssue(makeLot({ quantityOnHand: 100 }), 40);
    expect(result.eligible).toBe(true);
    expect(result.availableQuantity).toBe(100);
  });

  it('rejects a quarantined lot', () => {
    const result = StockLotEngine.validateIssue(makeLot({ qualityStatus: 'quarantine' }), 10);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('quality_status_not_unrestricted');
  });

  it('rejects a blocked lot', () => {
    const result = StockLotEngine.validateIssue(makeLot({ qualityStatus: 'blocked' }), 10);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('quality_status_not_unrestricted');
  });

  it('rejects a closed lot', () => {
    const result = StockLotEngine.validateIssue(makeLot({ status: 'closed' }), 10);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('lot_closed');
  });

  it('rejects a frozen lot', () => {
    const result = StockLotEngine.validateIssue(makeLot({ isFrozen: true }), 10);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('lot_frozen');
  });

  it('rejects an expired lot', () => {
    const result = StockLotEngine.validateIssue(
      makeLot({ expiryDate: new Date('2026-01-01') }),
      10,
      new Date('2026-06-01')
    );
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('lot_expired');
  });

  it('accepts a lot expiring exactly on the as-of date as still expired (boundary is exclusive)', () => {
    const asOf = new Date('2026-06-01T00:00:00Z');
    const result = StockLotEngine.validateIssue(makeLot({ expiryDate: asOf }), 10, asOf);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('lot_expired');
  });

  it('hard-rejects over-pick beyond available quantity (negative-stock prevention)', () => {
    const result = StockLotEngine.validateIssue(makeLot({ quantityOnHand: 50, reservedQuantity: 0 }), 51);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('insufficient_available_quantity');
  });

  it('accounts for already-reserved quantity when checking availability', () => {
    const result = StockLotEngine.validateIssue(makeLot({ quantityOnHand: 50, reservedQuantity: 40 }), 11);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe('insufficient_available_quantity');
    expect(result.availableQuantity).toBe(10);
  });

  it('rejects a zero or negative quantity', () => {
    expect(StockLotEngine.validateIssue(makeLot(), 0).reason).toBe('invalid_quantity');
    expect(StockLotEngine.validateIssue(makeLot(), -5).reason).toBe('invalid_quantity');
  });
});

describe('StockLotEngine.isPickable', () => {
  it('is true for an open, unrestricted, unfrozen, unexpired lot with available stock', () => {
    expect(StockLotEngine.isPickable(makeLot())).toBe(true);
  });

  it('is false when fully reserved', () => {
    expect(StockLotEngine.isPickable(makeLot({ quantityOnHand: 10, reservedQuantity: 10 }))).toBe(false);
  });

  it('is false for quarantined, frozen, closed, or expired lots', () => {
    expect(StockLotEngine.isPickable(makeLot({ qualityStatus: 'quarantine' }))).toBe(false);
    expect(StockLotEngine.isPickable(makeLot({ isFrozen: true }))).toBe(false);
    expect(StockLotEngine.isPickable(makeLot({ status: 'closed' }))).toBe(false);
    expect(StockLotEngine.isPickable(makeLot({ expiryDate: new Date('2020-01-01') }))).toBe(false);
  });
});

describe('StockLotEngine.selectFefoLots', () => {
  it('picks from the soonest-expiring lot first', () => {
    const lots = [
      makeLot({ id: 'lot-late', quantityOnHand: 100, expiryDate: new Date('2026-12-31') }),
      makeLot({ id: 'lot-soon', quantityOnHand: 100, expiryDate: new Date('2026-07-01') }),
    ];
    const result = StockLotEngine.selectFefoLots(lots, 30, new Date('2026-06-01'));
    expect(result.fulfilled).toBe(true);
    expect(result.allocations).toEqual([{ stockLotId: 'lot-soon', quantity: 30 }]);
  });

  it('spills over into the next-soonest lot once the first is exhausted', () => {
    const lots = [
      makeLot({ id: 'lot-a', quantityOnHand: 20, expiryDate: new Date('2026-07-01') }),
      makeLot({ id: 'lot-b', quantityOnHand: 50, expiryDate: new Date('2026-08-01') }),
    ];
    const result = StockLotEngine.selectFefoLots(lots, 35, new Date('2026-06-01'));
    expect(result.fulfilled).toBe(true);
    expect(result.allocations).toEqual([
      { stockLotId: 'lot-a', quantity: 20 },
      { stockLotId: 'lot-b', quantity: 15 },
    ]);
  });

  it('excludes quarantined, frozen, and expired lots from candidates', () => {
    const lots = [
      makeLot({ id: 'lot-quarantine', quantityOnHand: 100, qualityStatus: 'quarantine' }),
      makeLot({ id: 'lot-frozen', quantityOnHand: 100, isFrozen: true }),
      makeLot({ id: 'lot-expired', quantityOnHand: 100, expiryDate: new Date('2020-01-01') }),
      makeLot({ id: 'lot-good', quantityOnHand: 5, expiryDate: new Date('2026-09-01') }),
    ];
    const result = StockLotEngine.selectFefoLots(lots, 5, new Date('2026-06-01'));
    expect(result.allocations).toEqual([{ stockLotId: 'lot-good', quantity: 5 }]);
  });

  it('reports a shortfall and does not over-allocate when total available is insufficient', () => {
    const lots = [makeLot({ id: 'lot-a', quantityOnHand: 10 })];
    const result = StockLotEngine.selectFefoLots(lots, 25);
    expect(result.fulfilled).toBe(false);
    expect(result.shortfall).toBe(15);
    expect(result.totalAvailable).toBe(10);
    expect(result.allocations).toEqual([{ stockLotId: 'lot-a', quantity: 10 }]);
  });

  it('treats non-expiring lots (no expiryDate) as lowest FEFO priority', () => {
    const lots = [
      makeLot({ id: 'lot-no-expiry', quantityOnHand: 100, expiryDate: null }),
      makeLot({ id: 'lot-expiring', quantityOnHand: 100, expiryDate: new Date('2026-12-01') }),
    ];
    const result = StockLotEngine.selectFefoLots(lots, 10, new Date('2026-06-01'));
    expect(result.allocations).toEqual([{ stockLotId: 'lot-expiring', quantity: 10 }]);
  });
});

describe('StockLotEngine.buildReceipt', () => {
  it('builds a receipt with the category default quality status and zero reservation', () => {
    const result = StockLotEngine.buildReceipt({
      materialId: MATERIAL_ID,
      quantity: 500,
      initialQualityStatus: 'quarantine',
    });
    expect(result).toEqual({
      movementType: 'receipt',
      quantity: 500,
      initialQualityStatus: 'quarantine',
      initialReservedQuantity: 0,
    });
  });

  it('throws on a non-positive receipt quantity', () => {
    expect(() =>
      StockLotEngine.buildReceipt({ materialId: MATERIAL_ID, quantity: 0, initialQualityStatus: 'unrestricted' })
    ).toThrow(RangeError);
  });
});
