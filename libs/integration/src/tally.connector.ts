import { Connector } from './index';
import { JsonObject, StandardEventType } from '@aiopsxpert/domain';
import { PublishEventInput } from '@aiopsxpert/event-bus';

/**
 * Tally Prime / Tally ERP 9 connector.
 *
 * Outbound:
 *   - Work-order cost completion → Journal Voucher (Maintenance Expense ↔ Vendor/Cash)
 *   - Purchase order completion → Purchase Voucher with GST breakup
 *
 * Inbound:
 *   - Vendor master from Tally (Ledger Group "Sundry Creditors") → MMS vendor list
 *
 * Tally exposes an ODBC/HTTP XML endpoint (`http://localhost:9000` by default). The
 * shape of the XML follows Tally's XML schema verbatim. We let Tally Prime's
 * "Allow XML/HTTP API" toggle do the auth; firewalling is handled by the customer.
 */

const TALLY_VENDOR_INBOUND_EVENT = 'tally.vendor.synced';

export interface JournalVoucherInput {
  voucherDate: Date;
  narration: string;
  /** Account that gets debited (your expense GL). */
  debitLedger: string;
  /** Account that gets credited (vendor or cash/bank). */
  creditLedger: string;
  /** Total amount in INR. */
  amount: number;
  /** Optional reference number (work order id, invoice number, etc.). */
  reference?: string;
}

export interface PurchaseVoucherInput {
  voucherDate: Date;
  vendorLedger: string;
  totalAmount: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  items: Array<{ ledger: string; hsn?: string; amount: number; description?: string }>;
  reference?: string;
  narration?: string;
}

export interface VendorMasterSyncResult {
  importedCount: number;
  events: PublishEventInput[];
}

export class TallyConnector implements Connector {
  constructor(
    private readonly tallyUrl: string,
    private readonly opts: { companyName?: string } = {},
  ) {}

  /**
   * Generic Connector#handleInbound entry point. Tally sends back an XML envelope
   * containing one or more `<LEDGER>` records when we ask for vendor master data.
   * We convert each row to a `tally.vendor.synced` event so the procurement service
   * can upsert the vendor by name.
   */
  async handleInbound(event: JsonObject): Promise<PublishEventInput[]> {
    const tenantId = String(event['tenantId'] ?? 'default');
    const ledgers = Array.isArray(event['ledgers']) ? (event['ledgers'] as JsonObject[]) : [];
    if (ledgers.length === 0) return [];

    return ledgers
      .filter((ledger) => String(ledger['parentGroup'] ?? '').toLowerCase().includes('creditor'))
      .map((ledger) => ({
        tenantId,
        eventType: TALLY_VENDOR_INBOUND_EVENT,
        sourceSystem: 'Tally',
        payload: {
          name: String(ledger['name'] ?? '').trim(),
          gstin: String(ledger['gstin'] ?? '').trim() || null,
          address: String(ledger['address'] ?? '').trim() || null,
          phone: String(ledger['phone'] ?? '').trim() || null,
          email: String(ledger['email'] ?? '').trim() || null,
          openingBalance: ledger['openingBalance'] ?? null,
        },
      }));
  }

  /**
   * Backwards-compatible single-voucher outbound. Defaults to a journal voucher
   * (the format the previous stub produced).
   */
  async sendOutbound(data: JsonObject): Promise<JsonObject> {
    return this.postJournalVoucher({
      voucherDate: data['voucherDate'] ? new Date(String(data['voucherDate'])) : new Date(),
      narration: String(data['narration'] ?? 'Auto-posted from AIOpsXpert'),
      debitLedger: String(data['debitLedger'] ?? 'Maintenance Expenses'),
      creditLedger: String(data['creditLedger'] ?? 'Cash'),
      amount: Number(data['amount'] ?? 0),
      reference: data['reference'] ? String(data['reference']) : undefined,
    });
  }

  /**
   * Post a completed work-order's labour+parts cost as a Tally Journal Voucher.
   * Debits Maintenance Expenses and credits the supplier (or Cash for in-house jobs).
   */
  async postJournalVoucher(input: JournalVoucherInput): Promise<JsonObject> {
    const xml = this.buildJournalVoucherXml(input);
    return this.post(xml);
  }

  /**
   * Post a Purchase Voucher with explicit CGST/SGST/IGST split. Used when a PO is
   * approved/closed against an Indian vendor.
   */
  async postPurchaseVoucher(input: PurchaseVoucherInput): Promise<JsonObject> {
    const xml = this.buildPurchaseVoucherXml(input);
    return this.post(xml);
  }

  /**
   * Pulls the Sundry Creditors ledger from Tally. Returns the events the caller can
   * publish onto the EventBus to drive vendor upsert in MMS.
   */
  async fetchVendorMaster(tenantId: string): Promise<VendorMasterSyncResult> {
    const xml = this.buildVendorMasterRequestXml();
    const resp = await this.post(xml);
    const ledgers = this.parseLedgerListXml(String(resp['rawXml'] ?? ''));
    const inbound = await this.handleInbound({ tenantId, ledgers });
    return { importedCount: inbound.length, events: inbound };
  }

  // ─── XML builders ───────────────────────────────────────────────────────────

  private buildJournalVoucherXml(input: JournalVoucherInput): string {
    const date = formatTallyDate(input.voucherDate);
    return wrapEnvelope(
      'Import Data',
      `
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>Vouchers</REPORTNAME>
          ${this.companyXml()}
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE xmlns:UDF="TallyUDF">
            <VOUCHER VCHTYPE="Journal" ACTION="Create">
              <DATE>${date}</DATE>
              <VOUCHERTYPENAME>Journal</VOUCHERTYPENAME>
              ${input.reference ? `<REFERENCE>${escapeXml(input.reference)}</REFERENCE>` : ''}
              <NARRATION>${escapeXml(input.narration)}</NARRATION>
              <ALLLEDGERENTRIES.LIST>
                <LEDGERNAME>${escapeXml(input.debitLedger)}</LEDGERNAME>
                <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                <AMOUNT>-${input.amount.toFixed(2)}</AMOUNT>
              </ALLLEDGERENTRIES.LIST>
              <ALLLEDGERENTRIES.LIST>
                <LEDGERNAME>${escapeXml(input.creditLedger)}</LEDGERNAME>
                <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                <AMOUNT>${input.amount.toFixed(2)}</AMOUNT>
              </ALLLEDGERENTRIES.LIST>
            </VOUCHER>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>`,
    );
  }

  private buildPurchaseVoucherXml(input: PurchaseVoucherInput): string {
    const date = formatTallyDate(input.voucherDate);
    const taxRows: string[] = [];
    if (input.cgst) taxRows.push(this.taxRow('Output CGST', input.cgst));
    if (input.sgst) taxRows.push(this.taxRow('Output SGST', input.sgst));
    if (input.igst) taxRows.push(this.taxRow('Output IGST', input.igst));

    const itemRows = input.items
      .map(
        (item) => `
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>${escapeXml(item.ledger)}</LEDGERNAME>
          <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
          <AMOUNT>-${item.amount.toFixed(2)}</AMOUNT>
          ${item.hsn ? `<HSNCODE>${escapeXml(item.hsn)}</HSNCODE>` : ''}
          ${item.description ? `<NARRATION>${escapeXml(item.description)}</NARRATION>` : ''}
        </ALLLEDGERENTRIES.LIST>`,
      )
      .join('');

    return wrapEnvelope(
      'Import Data',
      `
      <IMPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>Vouchers</REPORTNAME>
          ${this.companyXml()}
        </REQUESTDESC>
        <REQUESTDATA>
          <TALLYMESSAGE xmlns:UDF="TallyUDF">
            <VOUCHER VCHTYPE="Purchase" ACTION="Create">
              <DATE>${date}</DATE>
              <VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME>
              ${input.reference ? `<REFERENCE>${escapeXml(input.reference)}</REFERENCE>` : ''}
              ${input.narration ? `<NARRATION>${escapeXml(input.narration)}</NARRATION>` : ''}
              <PARTYLEDGERNAME>${escapeXml(input.vendorLedger)}</PARTYLEDGERNAME>
              <ALLLEDGERENTRIES.LIST>
                <LEDGERNAME>${escapeXml(input.vendorLedger)}</LEDGERNAME>
                <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                <AMOUNT>${input.totalAmount.toFixed(2)}</AMOUNT>
              </ALLLEDGERENTRIES.LIST>
              ${itemRows}
              ${taxRows.join('')}
            </VOUCHER>
          </TALLYMESSAGE>
        </REQUESTDATA>
      </IMPORTDATA>`,
    );
  }

  private buildVendorMasterRequestXml(): string {
    return wrapEnvelope(
      'Export Data',
      `
      <EXPORTDATA>
        <REQUESTDESC>
          <REPORTNAME>List of Ledgers</REPORTNAME>
          ${this.companyXml()}
          <STATICVARIABLES>
            <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
            <ACCOUNTTYPE>Sundry Creditors</ACCOUNTTYPE>
          </STATICVARIABLES>
        </REQUESTDESC>
      </EXPORTDATA>`,
    );
  }

  private taxRow(ledger: string, amount: number): string {
    return `
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>${escapeXml(ledger)}</LEDGERNAME>
        <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
        <AMOUNT>-${amount.toFixed(2)}</AMOUNT>
      </ALLLEDGERENTRIES.LIST>`;
  }

  private companyXml(): string {
    return this.opts.companyName ? `<SVCURRENTCOMPANY>${escapeXml(this.opts.companyName)}</SVCURRENTCOMPANY>` : '';
  }

  /**
   * Tiny line-level parser that pulls `<LEDGER NAME="…">` and a handful of child
   * fields. Avoids pulling in a full XML parser dependency just for vendor sync.
   */
  private parseLedgerListXml(xml: string): JsonObject[] {
    if (!xml) return [];
    const ledgers: JsonObject[] = [];
    const ledgerRe = /<LEDGER[^>]*NAME="([^"]+)"[^>]*>([\s\S]*?)<\/LEDGER>/g;
    let match: RegExpExecArray | null;
    while ((match = ledgerRe.exec(xml)) !== null) {
      const name = match[1];
      const body = match[2];
      ledgers.push({
        name,
        parentGroup: pickTag(body, 'PARENT') || null,
        gstin: pickTag(body, 'PARTYGSTIN') || null,
        address: pickTag(body, 'ADDRESS') || null,
        phone: pickTag(body, 'LEDGERPHONE') || null,
        email: pickTag(body, 'EMAIL') || null,
        openingBalance: pickTag(body, 'OPENINGBALANCE') || null,
      });
    }
    return ledgers;
  }

  private async post(xmlPayload: string): Promise<JsonObject> {
    if (!this.tallyUrl) {
      console.warn('[Tally] TALLY_URL not set — dropping outbound XML');
      return { success: false, reason: 'no_url' };
    }
    try {
      const res = await fetch(this.tallyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml' },
        body: xmlPayload,
      });
      const rawXml = await res.text();
      return { success: res.ok, status: res.status, rawXml };
    } catch (err) {
      console.error('[Tally] POST failed', err);
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
}

// ─── helpers ───────────────────────────────────────────────────────────────

function wrapEnvelope(request: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>${request}</TALLYREQUEST>
  </HEADER>
  <BODY>${body}
  </BODY>
</ENVELOPE>`;
}

function formatTallyDate(date: Date): string {
  return date.toISOString().split('T')[0].replace(/-/g, '');
}

function escapeXml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pickTag(body: string, tag: string): string | undefined {
  const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(body);
  return m ? m[1].trim() : undefined;
}

export { TALLY_VENDOR_INBOUND_EVENT };
