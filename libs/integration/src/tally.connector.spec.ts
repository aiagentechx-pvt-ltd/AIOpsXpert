import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TallyConnector, TALLY_VENDOR_INBOUND_EVENT } from './tally.connector';

const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => '<RESPONSE>Created Successfully</RESPONSE>',
  } as any);
});

afterEach(() => {
  global.fetch = originalFetch;
});

function afterEach(fn: () => void) {
  // local helper since Vitest's afterEach is imported lazily in some setups
  (globalThis as any).afterEach?.(fn);
}

describe('TallyConnector — outbound vouchers', () => {
  it('posts a journal voucher with debit/credit ledgers in the expected XML shape', async () => {
    const connector = new TallyConnector('http://localhost:9000', { companyName: 'Vizag Pilot Co' });
    const result = await connector.postJournalVoucher({
      voucherDate: new Date('2026-05-15T00:00:00Z'),
      narration: 'WO-42 labour + parts',
      debitLedger: 'Maintenance Expenses',
      creditLedger: 'Sundry Creditors',
      amount: 12500,
      reference: 'WO-42',
    });

    expect(result.success).toBe(true);
    const fetchMock = global.fetch as any;
    const xml = fetchMock.mock.calls[0][1].body as string;
    expect(xml).toContain('VCHTYPE="Journal"');
    expect(xml).toContain('Maintenance Expenses');
    expect(xml).toContain('Sundry Creditors');
    expect(xml).toContain('<AMOUNT>12500.00</AMOUNT>');
    expect(xml).toContain('<AMOUNT>-12500.00</AMOUNT>');
    expect(xml).toContain('<REFERENCE>WO-42</REFERENCE>');
    expect(xml).toContain('<SVCURRENTCOMPANY>Vizag Pilot Co</SVCURRENTCOMPANY>');
  });

  it('posts a purchase voucher with CGST/SGST/IGST breakdown', async () => {
    const connector = new TallyConnector('http://localhost:9000');
    await connector.postPurchaseVoucher({
      voucherDate: new Date('2026-05-15T00:00:00Z'),
      vendorLedger: 'ABC Spares Pvt Ltd',
      totalAmount: 11800,
      cgst: 900,
      sgst: 900,
      items: [{ ledger: 'Spare Parts', hsn: '8483', amount: 10000, description: 'Bearing 6205' }],
      reference: 'PO-77',
    });

    const xml = (global.fetch as any).mock.calls[0][1].body as string;
    expect(xml).toContain('VCHTYPE="Purchase"');
    expect(xml).toContain('Output CGST');
    expect(xml).toContain('Output SGST');
    expect(xml).not.toContain('Output IGST');
    expect(xml).toContain('<HSNCODE>8483</HSNCODE>');
  });

  it('swaps to IGST when only the inter-state component is provided', async () => {
    const connector = new TallyConnector('http://localhost:9000');
    await connector.postPurchaseVoucher({
      voucherDate: new Date('2026-05-15T00:00:00Z'),
      vendorLedger: 'Maharashtra Filters',
      totalAmount: 11800,
      igst: 1800,
      items: [{ ledger: 'Filters', amount: 10000 }],
    });
    const xml = (global.fetch as any).mock.calls[0][1].body as string;
    expect(xml).toContain('Output IGST');
    expect(xml).not.toContain('Output CGST');
  });

  it('returns a clear no-op when TALLY_URL is missing', async () => {
    const connector = new TallyConnector('');
    const res = await connector.postJournalVoucher({
      voucherDate: new Date(),
      narration: 'n',
      debitLedger: 'd',
      creditLedger: 'c',
      amount: 100,
    });
    expect(res).toEqual({ success: false, reason: 'no_url' });
  });
});

describe('TallyConnector — vendor master inbound', () => {
  it('translates Sundry Creditors ledgers into vendor.synced events', async () => {
    const connector = new TallyConnector('http://localhost:9000');
    const events = await connector.handleInbound({
      tenantId: 'tenant-pilot',
      ledgers: [
        { name: 'ABC Spares', parentGroup: 'Sundry Creditors', gstin: '27AAACA1234B1Z5', phone: '+919900112233' },
        { name: 'Cement Supplier', parentGroup: 'Sundry Debtors' }, // wrong group — filtered out
        { name: 'Wireshop', parentGroup: 'Sundry Creditors', email: 'sales@wireshop.in' },
      ],
    });
    expect(events).toHaveLength(2);
    expect(events[0].eventType).toBe(TALLY_VENDOR_INBOUND_EVENT);
    expect(events.map((e) => (e.payload as any).name).sort()).toEqual(['ABC Spares', 'Wireshop']);
    expect((events[0].payload as any).gstin).toBe('27AAACA1234B1Z5');
  });
});
