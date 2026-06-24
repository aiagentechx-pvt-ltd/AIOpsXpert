/**
 * GST calculator for Indian purchase orders + invoices.
 *
 * Rule of thumb under the GST regime:
 *   - Same-state supply  → CGST (Central) + SGST (State), each at half the rate.
 *   - Inter-state supply → IGST (Integrated), full rate.
 *
 * The state of supply is determined by the vendor's place of supply vs. the
 * receiving tenant's registered place. We use a two-character state code (the
 * first two digits of a GSTIN). Default rate is 18% — adjust per HSN/SAC code via
 * `lookupGstRate()` when a tenant-specific rate card is configured.
 *
 * All amounts in INR with 2-decimal rounding. We round HALF_UP on each individual
 * component then recompute the total — that's the rule auditors check on GSTR-2A
 * reconciliation.
 */

export interface GstInput {
  /** Taxable value before GST. */
  taxableAmount: number;
  /** Vendor's state code (first two digits of GSTIN). */
  vendorStateCode?: string;
  /** Tenant's state code. */
  tenantStateCode?: string;
  /** Tax rate as a percentage (e.g. 18 means 18%). Defaults to 18. */
  rate?: number;
  /** Optional override: if set, forces the supply type regardless of state codes. */
  forceType?: 'intra-state' | 'inter-state';
}

export interface GstBreakdown {
  taxableAmount: number;
  rate: number;
  type: 'intra-state' | 'inter-state';
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  totalWithTax: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Computes the GST breakdown for a single PO/invoice. Defaults to 18% IGST when no
 * state codes are supplied — that's the safer assumption (slight over-collection
 * caught at GSTR reconciliation vs. under-collection penalty).
 */
export function calculateGst(input: GstInput): GstBreakdown {
  const rate = input.rate ?? 18;
  const taxableAmount = round2(input.taxableAmount);
  const type = decideSupplyType(input);
  const totalTax = round2((taxableAmount * rate) / 100);

  if (type === 'intra-state') {
    const cgst = round2(totalTax / 2);
    const sgst = round2(totalTax - cgst); // keeps the sum exact
    return {
      taxableAmount,
      rate,
      type,
      cgst,
      sgst,
      igst: 0,
      totalTax: round2(cgst + sgst),
      totalWithTax: round2(taxableAmount + cgst + sgst),
    };
  }

  return {
    taxableAmount,
    rate,
    type,
    cgst: 0,
    sgst: 0,
    igst: totalTax,
    totalTax,
    totalWithTax: round2(taxableAmount + totalTax),
  };
}

function decideSupplyType(input: GstInput): 'intra-state' | 'inter-state' {
  if (input.forceType) return input.forceType;
  if (!input.vendorStateCode || !input.tenantStateCode) return 'inter-state';
  return input.vendorStateCode === input.tenantStateCode ? 'intra-state' : 'inter-state';
}

/**
 * Extracts the two-character state code from a GSTIN. GSTIN format:
 *   `<2-digit state code><10-char PAN><1 entity><1 Z><1 checksum>` → 15 chars total.
 * Returns undefined for malformed inputs.
 */
export function stateCodeFromGstin(gstin: string | undefined | null): string | undefined {
  if (!gstin) return undefined;
  const trimmed = gstin.trim();
  if (trimmed.length < 2) return undefined;
  const code = trimmed.slice(0, 2);
  return /^\d{2}$/.test(code) ? code : undefined;
}

/**
 * Looks up the GST rate for an HSN/SAC code. Defaults to 18% when unknown. For the
 * pilot we hard-code the maintenance-relevant categories; for production this
 * should be loaded from a per-tenant rate card.
 */
const DEFAULT_RATES: Record<string, number> = {
  '8413': 18, // pumps
  '8414': 18, // compressors
  '8421': 18, // filters
  '8483': 18, // gears + bearings
  '8501': 18, // motors
  '8504': 18, // transformers
  '8536': 18, // electrical switches
  '8537': 18, // panels
  '8544': 18, // wiring
  '9027': 18, // measurement instruments
  // Calibration / inspection services
  '998719': 18, // maintenance and repair services
  '998712': 18, // installation services
};

export function lookupGstRate(hsnOrSac: string | undefined | null): number {
  if (!hsnOrSac) return 18;
  return DEFAULT_RATES[hsnOrSac.trim()] ?? 18;
}

// ─── Monthly summary report ─────────────────────────────────────────────────

export interface PurchaseOrderForGst {
  id: string;
  vendorId: string;
  vendorName?: string;
  vendorGstin?: string;
  approvedAt?: Date;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalCost: number;
  hsnSac?: string;
}

export interface GstSummaryRow {
  vendorId: string;
  vendorName?: string;
  vendorGstin?: string;
  /** Inferred from vendor GSTIN; useful when reconciling against GSTR-2A. */
  stateCode?: string;
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalWithTax: number;
  invoiceCount: number;
}

/**
 * Per-vendor monthly roll-up for GSTR-2A reconciliation. Tenants use this to
 * cross-check the auto-populated GSTR-2A against what they actually paid.
 */
export function buildGstSummary(orders: PurchaseOrderForGst[]): GstSummaryRow[] {
  const byVendor = new Map<string, GstSummaryRow>();
  for (const po of orders) {
    let row = byVendor.get(po.vendorId);
    if (!row) {
      row = {
        vendorId: po.vendorId,
        vendorName: po.vendorName,
        vendorGstin: po.vendorGstin,
        stateCode: stateCodeFromGstin(po.vendorGstin),
        totalTaxable: 0,
        totalCgst: 0,
        totalSgst: 0,
        totalIgst: 0,
        totalWithTax: 0,
        invoiceCount: 0,
      };
      byVendor.set(po.vendorId, row);
    }
    row.totalTaxable = round2(row.totalTaxable + (po.taxableAmount ?? 0));
    row.totalCgst = round2(row.totalCgst + (po.cgstAmount ?? 0));
    row.totalSgst = round2(row.totalSgst + (po.sgstAmount ?? 0));
    row.totalIgst = round2(row.totalIgst + (po.igstAmount ?? 0));
    row.totalWithTax = round2(row.totalWithTax + (po.totalCost ?? 0));
    row.invoiceCount += 1;
  }
  return Array.from(byVendor.values()).sort((a, b) => (b.totalWithTax - a.totalWithTax));
}
