import PDFDocument from 'pdfkit';
import { Writable } from 'stream';
import {
  CalibrationCertificate,
  CalibrationRecord,
  CalibrationResult,
  CalibrationSchedule,
} from '@aiopsxpert/domain';
import { evaluateTolerance, combinedUncertainty } from './tolerance';

export interface CertificateContext {
  certificate: CalibrationCertificate;
  record: CalibrationRecord;
  schedule?: CalibrationSchedule;
  asset: {
    id: string;
    name: string;
    serialNumber?: string;
    manufacturer?: string;
    model?: string;
  };
  laboratory: {
    name: string;
    address?: string;
    accreditationNumber?: string;
    logoBuffer?: Buffer;
  };
  customer?: {
    name?: string;
    tenantId: string;
  };
  uncertaintyComponents?: number[];
  signedBy?: {
    name: string;
    designation?: string;
    signatureBuffer?: Buffer; // PNG/JPG of signature
  };
}

/**
 * Generates an ISO 17025 calibration certificate as a PDF and writes it to the given stream.
 * Returns a promise that resolves once the PDF is fully written.
 *
 * Layout: single page, A4. Sections follow ISO 17025 §7.8 (Reporting of results) —
 * header with lab + accreditation, customer + instrument identification, traceability
 * to reference standards, results table with uncertainty, statement of compliance,
 * authorising signatory.
 */
export async function renderCertificatePdf(
  ctx: CertificateContext,
  output: Writable,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    doc.on('error', reject);
    output.on('finish', resolve);
    output.on('error', reject);
    doc.pipe(output);

    drawHeader(doc, ctx);
    doc.moveDown(0.5);
    drawDocumentMeta(doc, ctx);
    doc.moveDown(0.5);
    drawTwoColumn(
      doc,
      'Customer',
      [
        ['Name', ctx.customer?.name ?? '—'],
        ['Tenant', ctx.customer?.tenantId ?? '—'],
      ],
      'Instrument',
      [
        ['Asset', `${ctx.asset.name} (${ctx.asset.id.slice(0, 12)})`],
        ['Manufacturer', ctx.asset.manufacturer ?? '—'],
        ['Model', ctx.asset.model ?? '—'],
        ['Serial No.', ctx.asset.serialNumber ?? '—'],
      ],
    );
    doc.moveDown();
    drawTraceability(doc, ctx);
    doc.moveDown();
    drawResultsTable(doc, ctx);
    doc.moveDown();
    drawComplianceStatement(doc, ctx);
    doc.moveDown(1.5);
    drawSignatory(doc, ctx);
    drawFooter(doc, ctx);

    doc.end();
  });
}

// ─── sections ───────────────────────────────────────────────────────────────

function drawHeader(doc: PDFKit.PDFDocument, ctx: CertificateContext) {
  if (ctx.laboratory.logoBuffer) {
    try {
      doc.image(ctx.laboratory.logoBuffer, 50, 45, { width: 70 });
    } catch {
      // ignore bad logo
    }
  }
  doc.fontSize(18).fillColor('#0f172a').text(ctx.laboratory.name, 130, 50);
  if (ctx.laboratory.address) {
    doc.fontSize(9).fillColor('#475569').text(ctx.laboratory.address, 130, 72);
  }
  if (ctx.laboratory.accreditationNumber) {
    doc.fontSize(9).fillColor('#475569').text(`ISO/IEC 17025 Accreditation: ${ctx.laboratory.accreditationNumber}`, 130, 86);
  }

  doc.moveTo(50, 110).lineTo(545, 110).strokeColor('#cbd5e1').stroke();
  doc.moveDown(2);

  doc.fontSize(16).fillColor('#0f172a').text('Calibration Certificate', { align: 'center' });
}

function drawDocumentMeta(doc: PDFKit.PDFDocument, ctx: CertificateContext) {
  const cert = ctx.certificate;
  const rows: Array<[string, string]> = [
    ['Certificate No.', cert.certificateNumber],
    ['Issued by', cert.issuedBy],
    ['Issued at', new Date(cert.issuedAt).toLocaleString()],
    ['Valid until', new Date(cert.validUntil).toLocaleDateString()],
  ];
  drawKeyValueGrid(doc, rows);
}

function drawTwoColumn(
  doc: PDFKit.PDFDocument,
  leftTitle: string,
  leftRows: Array<[string, string]>,
  rightTitle: string,
  rightRows: Array<[string, string]>,
) {
  const startY = doc.y;
  doc.fontSize(11).fillColor('#0f172a').text(leftTitle, 50, startY, { underline: true });
  doc.fontSize(11).fillColor('#0f172a').text(rightTitle, 300, startY, { underline: true });
  doc.moveDown(0.3);
  let leftY = doc.y;
  let rightY = doc.y;

  for (const [label, value] of leftRows) {
    doc.fontSize(9).fillColor('#64748b').text(label, 50, leftY, { width: 70 });
    doc.fontSize(10).fillColor('#0f172a').text(value, 120, leftY, { width: 160 });
    leftY += 14;
  }
  for (const [label, value] of rightRows) {
    doc.fontSize(9).fillColor('#64748b').text(label, 300, rightY, { width: 70 });
    doc.fontSize(10).fillColor('#0f172a').text(value, 370, rightY, { width: 175 });
    rightY += 14;
  }
  doc.y = Math.max(leftY, rightY) + 4;
  doc.x = 50;
}

function drawTraceability(doc: PDFKit.PDFDocument, ctx: CertificateContext) {
  doc.fontSize(11).fillColor('#0f172a').text('Traceability to reference standards', { underline: true });
  doc.moveDown(0.3);
  doc.fontSize(9).fillColor('#0f172a').text(
    `Calibration performed against ${ctx.record.referenceStandard}. ` +
      `Method follows ISO/IEC 17025:2017 §7.2 — traceable to SI units through the ` +
      `national metrology institute hierarchy.`,
  );
}

function drawResultsTable(doc: PDFKit.PDFDocument, ctx: CertificateContext) {
  doc.fontSize(11).fillColor('#0f172a').text('Measurement results', { underline: true });
  doc.moveDown(0.3);

  const tableTop = doc.y;
  const columns = [
    { label: 'Quantity', x: 50, width: 110 },
    { label: 'Expected', x: 160, width: 80 },
    { label: 'Measured', x: 240, width: 80 },
    { label: 'Tolerance', x: 320, width: 75 },
    { label: 'Deviation', x: 395, width: 75 },
    { label: 'Result', x: 470, width: 75 },
  ];

  doc.fontSize(9).fillColor('#475569');
  for (const col of columns) {
    doc.text(col.label, col.x, tableTop, { width: col.width });
  }
  doc.moveTo(50, tableTop + 12).lineTo(545, tableTop + 12).strokeColor('#cbd5e1').stroke();

  const rowY = tableTop + 16;
  const rec = ctx.record;
  const tolerance = rec.tolerance ?? 0;
  const window =
    rec.measuredValue !== undefined && rec.expectedValue !== undefined && rec.tolerance !== undefined
      ? evaluateTolerance(rec.measuredValue, rec.expectedValue, rec.tolerance)
      : null;
  const inSpec = !window?.isOutOfTolerance && rec.result !== CalibrationResult.Fail;

  doc.fontSize(10).fillColor('#0f172a');
  doc.text(rec.referenceStandard.split(' ')[0] || 'Primary quantity', columns[0].x, rowY, { width: columns[0].width });
  doc.text(format(rec.expectedValue), columns[1].x, rowY, { width: columns[1].width });
  doc.text(format(rec.measuredValue), columns[2].x, rowY, { width: columns[2].width });
  doc.text(format(tolerance), columns[3].x, rowY, { width: columns[3].width });
  doc.text(format(window?.deviation), columns[4].x, rowY, { width: columns[4].width });
  doc.fillColor(inSpec ? '#15803d' : '#b91c1c').text(inSpec ? 'PASS' : 'FAIL', columns[5].x, rowY, { width: columns[5].width });

  doc.fillColor('#0f172a');
  doc.y = rowY + 22;

  if (ctx.uncertaintyComponents && ctx.uncertaintyComponents.length > 0) {
    const U = combinedUncertainty(ctx.uncertaintyComponents, 2);
    doc.fontSize(9).fillColor('#475569').text(
      `Expanded uncertainty U (k=2, ≈95% confidence): ±${U.toFixed(4)} ` +
        `(JCGM 100:2008 — GUM).`,
    );
  }
}

function drawComplianceStatement(doc: PDFKit.PDFDocument, ctx: CertificateContext) {
  doc.fontSize(11).fillColor('#0f172a').text('Statement of compliance', { underline: true });
  doc.moveDown(0.3);

  const window =
    ctx.record.measuredValue !== undefined && ctx.record.expectedValue !== undefined && ctx.record.tolerance !== undefined
      ? evaluateTolerance(ctx.record.measuredValue, ctx.record.expectedValue, ctx.record.tolerance)
      : null;
  const passing = !window?.isOutOfTolerance && ctx.record.result !== CalibrationResult.Fail;

  const text = passing
    ? 'The instrument identified above conforms to the tolerance specified for the measured quantity. ' +
      'This certificate is valid until the date stated above, provided the instrument is used within the ' +
      'environmental and operational conditions for which it was calibrated.'
    : 'The instrument identified above DOES NOT conform to the tolerance specified. Any measurements made ' +
      'with this instrument since the previous successful calibration should be reviewed.';
  doc.fontSize(9).fillColor(passing ? '#0f172a' : '#b91c1c').text(text);
}

function drawSignatory(doc: PDFKit.PDFDocument, ctx: CertificateContext) {
  const startY = doc.y;
  if (ctx.signedBy?.signatureBuffer) {
    try {
      doc.image(ctx.signedBy.signatureBuffer, 50, startY, { fit: [150, 50] });
    } catch {
      // ignore
    }
  }
  doc.fontSize(9).fillColor('#475569').text('Authorised signatory', 50, startY + 55);
  doc.fontSize(11).fillColor('#0f172a').text(ctx.signedBy?.name ?? ctx.certificate.issuedBy, 50, startY + 68);
  if (ctx.signedBy?.designation) {
    doc.fontSize(9).fillColor('#475569').text(ctx.signedBy.designation, 50, startY + 84);
  }
}

function drawFooter(doc: PDFKit.PDFDocument, ctx: CertificateContext) {
  doc.fontSize(8).fillColor('#94a3b8').text(
    `Certificate ${ctx.certificate.certificateNumber} generated ${new Date().toISOString()} • ` +
      'This document is electronically signed and is valid without manual signature when delivered through the AIOpsXpert platform.',
    50,
    790,
    { width: 495, align: 'center' },
  );
}

// ─── helpers ────────────────────────────────────────────────────────────────

function drawKeyValueGrid(doc: PDFKit.PDFDocument, rows: Array<[string, string]>) {
  const startY = doc.y;
  rows.forEach(([label, value], i) => {
    const x = 50 + (i % 2) * 250;
    const y = startY + Math.floor(i / 2) * 16;
    doc.fontSize(9).fillColor('#64748b').text(label, x, y, { width: 80 });
    doc.fontSize(10).fillColor('#0f172a').text(value, x + 90, y, { width: 160 });
  });
  doc.y = startY + Math.ceil(rows.length / 2) * 16 + 4;
  doc.x = 50;
}

function format(value: number | undefined): string {
  if (value === undefined || value === null) return '—';
  return Number(value).toFixed(4);
}
