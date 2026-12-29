export class InsufficientStockError extends Error {
  /** `part` is the name the user knows the part by, because the API shows this message. */
  constructor(part: string, requested: number, available: number) {
    super(`Insufficient stock for part ${part}. Requested: ${requested}, Available: ${available}`);
    this.name = 'InsufficientStockError';
  }
}
