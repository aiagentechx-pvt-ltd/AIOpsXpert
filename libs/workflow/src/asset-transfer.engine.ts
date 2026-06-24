import { 
  AssetTransferLog, 
  AssetTransferStatus 
} from '@aiopsxpert/domain';
import { systemClock } from '@aiopsxpert/utils';

export class InvalidTransferStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTransferStateError';
  }
}

export class AssetTransferEngine {
  constructor(private readonly clock = systemClock) {}

  /**
   * Evaluates if an asset transfer can be initiated.
   */
  canInitiate(currentStatus?: AssetTransferStatus): boolean {
    if (!currentStatus) return true; // new transfer
    return currentStatus === AssetTransferStatus.Received || currentStatus === AssetTransferStatus.Cancelled;
  }

  /**
   * Transitions a transfer from Initiated to InTransit.
   */
  markInTransit(transfer: AssetTransferLog): AssetTransferLog {
    if (transfer.status !== AssetTransferStatus.Initiated) {
      throw new InvalidTransferStateError(`Cannot mark as InTransit from status ${transfer.status}`);
    }
    return {
      ...transfer,
      status: AssetTransferStatus.InTransit,
    };
  }

  /**
   * Transitions a transfer to Received and records the receiver.
   */
  receive(transfer: AssetTransferLog, receivedBy: string, notes?: string): AssetTransferLog {
    if (transfer.status !== AssetTransferStatus.InTransit && transfer.status !== AssetTransferStatus.Initiated) {
      throw new InvalidTransferStateError(`Cannot receive from status ${transfer.status}`);
    }
    
    return {
      ...transfer,
      status: AssetTransferStatus.Received,
      receivedBy,
      receivedAt: this.clock(),
      notes: notes ? `${transfer.notes ? transfer.notes + '\n' : ''}${notes}` : transfer.notes
    };
  }

  /**
   * Cancels a pending transfer.
   */
  cancel(transfer: AssetTransferLog): AssetTransferLog {
    if (transfer.status === AssetTransferStatus.Received) {
      throw new InvalidTransferStateError('Cannot cancel a transfer that has already been received');
    }

    return {
      ...transfer,
      status: AssetTransferStatus.Cancelled,
    };
  }
}
