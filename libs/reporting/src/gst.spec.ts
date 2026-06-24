import { describe, it, expect } from 'vitest';
import {
  calculateGst,
  stateCodeFromGstin,
  lookupGstRate,
  buildGstSummary,
} from './gst';

describe('calculateGst — supply-type decision', () => {
  it('splits into CGST+SGST when vendor and tenant share a state code', () => {
    const out = calculateGst({
      taxableAmount: 10000,
      vendorStateCode: '37',
      tenantStateCode: '37',
      rate: 18,
    });
    expect(out.type).toBe('intra-state');
    expect(out.cgst).toBe(900);
    expect(out.sgst).toBe(900);
    expect(out.igst).toBe(0);
    expect(out.totalTax).toBe(1800);
    expect(out.totalWithTax).toBe(11800);
  });

  it('applies IGST when vendor and tenant are in different states', () => {
    const out = calculateGst({
      taxableAmount: 10000,
      vendorStateCode: '27', // Maharashtra
      tenantStateCode: '37', // Andhra Pradesh
      rate: 18,
    });
    expect(out.type).toBe('inter-state');
    expect(out.igst).toBe(1800);
    expect(out.cgst).toBe(0);
    expect(out.sgst).toBe(0);
    expect(out.totalWithTax).toBe(11800);
  });

  it('defaults to inter-state when state codes are missing', () => {
    const out = calculateGst({ taxableAmount: 5000 });
    expect(out.type).toBe('inter-state');
    expect(out.rate).toBe(18);
    expect(out.igst).toBe(900);
  });

  it('respects forceType override', () => {
    const out = calculateGst({
      taxableAmount: 1000,
      vendorStateCode: '27',
      tenantStateCode: '37',
      forceType: 'intra-state',
    });
    expect(out.type).toBe('intra-state');
    expect(out.cgst).toBe(90);
    expect(out.sgst).toBe(90);
  });

  it('keeps CGST + SGST sum exact even with odd taxable values', () => {
    const out = calculateGst({
      taxableAmount: 123.45,
      vendorStateCode: '37',
      tenantStateCode: '37',
      rate: 18,
    });
    expect(out.totalTax).toBe(out.cgst + out.sgst);
  });
});

describe('stateCodeFromGstin', () => {
  it('extracts the first two digits from a valid GSTIN', () => {
    expect(stateCodeFromGstin('27AAACA1234B1Z5')).toBe('27');
  });

  it('returns undefined for malformed inputs', () => {
    expect(stateCodeFromGstin('')).toBeUndefined();
    expect(stateCodeFromGstin('ABCDE')).toBeUndefined();
    expect(stateCodeFromGstin(undefined)).toBeUndefined();
  });
});

describe('lookupGstRate', () => {
  it('returns the configured rate for known HSN', () => {
    expect(lookupGstRate('8413')).toBe(18);
  });

  it('falls back to 18% for unknown codes', () => {
    expect(lookupGstRate('9999')).toBe(18);
    expect(lookupGstRate(null)).toBe(18);
  });
});

describe('buildGstSummary', () => {
  it('rolls up multiple POs per vendor and sorts by total spend', () => {
    const summary = buildGstSummary([
      { id: 'po1', vendorId: 'v1', vendorName: 'A', vendorGstin: '27AAA', taxableAmount: 10000, cgstAmount: 0, sgstAmount: 0, igstAmount: 1800, totalCost: 11800 },
      { id: 'po2', vendorId: 'v1', vendorName: 'A', vendorGstin: '27AAA', taxableAmount: 5000, cgstAmount: 0, sgstAmount: 0, igstAmount: 900, totalCost: 5900 },
      { id: 'po3', vendorId: 'v2', vendorName: 'B', vendorGstin: '37BBB', taxableAmount: 2000, cgstAmount: 180, sgstAmount: 180, igstAmount: 0, totalCost: 2360 },
    ]);
    expect(summary).toHaveLength(2);
    expect(summary[0].vendorId).toBe('v1'); // higher total
    expect(summary[0].invoiceCount).toBe(2);
    expect(summary[0].totalIgst).toBe(2700);
    expect(summary[0].stateCode).toBe('27');
    expect(summary[1].stateCode).toBe('37');
  });
});
