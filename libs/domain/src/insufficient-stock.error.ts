export class InsufficientStockError extends Error {
  /** Takes the name and not the id of the part, because the API shows this message to the user. */
  constructor(partName: string, requested: number, available: number) {
    super(`Insufficient stock for part ${partName}. Requested: ${requested}, Available: ${available}`);
    this.name = 'InsufficientStockError';
  }
}
