export class PmNumberingEngine {
  /**
   * Generates PM code from tenant's format string.
   * Supports: {YYYY}, {MM}, {SEQ:N}, {SITE}, {CAT}
   * Example: 'PM-{YYYY}-{SEQ:4}' → 'PM-2026-0042'
   */
  generateCode(
    format: string,
    context: { year: number; month: number; sequence: number; siteCode?: string; category?: string }
  ): string {
    let code = format;

    // Replace Year
    code = code.replace('{YYYY}', context.year.toString());
    code = code.replace('{YY}', context.year.toString().slice(-2));

    // Replace Month
    const paddedMonth = context.month.toString().padStart(2, '0');
    code = code.replace('{MM}', paddedMonth);

    // Replace Sequence {SEQ:N}
    const seqMatch = code.match(/\{SEQ:(\d+)\}/);
    if (seqMatch) {
      const padLength = parseInt(seqMatch[1], 10);
      const paddedSequence = context.sequence.toString().padStart(padLength, '0');
      code = code.replace(seqMatch[0], paddedSequence);
    } else {
       // Default sequence replacement if length not specified e.g. {SEQ}
       code = code.replace('{SEQ}', context.sequence.toString().padStart(4, '0'));
    }

    // Replace Site Code
    if (context.siteCode) {
      code = code.replace('{SITE}', context.siteCode.toUpperCase());
    }

    // Replace Category
    if (context.category) {
      code = code.replace('{CAT}', context.category.substring(0, 3).toUpperCase());
    }

    return code;
  }
}
