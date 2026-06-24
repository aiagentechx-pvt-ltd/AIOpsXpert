import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { assetClient } from '@/lib/api';

interface TransferAssetModalProps {
  assetId: string;
  assetName: string;
  isOpen: boolean;
  onClose: () => void;
  onTransferInitiated: () => void;
}

export function TransferAssetModal({ assetId, assetName, isOpen, onClose, onTransferInitiated }: TransferAssetModalProps) {
  const [loading, setLoading] = useState(false);
  const [toSiteId, setToSiteId] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  const handleTransfer = async () => {
    if (!toSiteId || !reason) return;

    setLoading(true);
    try {
      await assetClient.initiateTransfer(assetId, { toSiteId, reason, notes });
      onTransferInitiated();
      onClose();
    } catch (error) {
      alert('Failed to initiate transfer. See console for details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="glass border-border sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="text-foreground">Transfer Asset</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Initiate a transfer for <strong className="text-foreground">{assetName}</strong>. This will move the asset to an "In Transit" state until received.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="toSite" className="text-right text-muted-foreground">Destination</Label>
            <Input 
              id="toSite" 
              placeholder="e.g. site-vizag-2" 
              className="col-span-3 bg-background border-border text-foreground placeholder:text-muted-foreground/30"
              value={toSiteId}
              onChange={e => setToSiteId(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="reason" className="text-right text-muted-foreground">Reason</Label>
            <Input 
              id="reason" 
              placeholder="Inter-site balancing, Repair..." 
              className="col-span-3 bg-background border-border text-foreground placeholder:text-muted-foreground/30"
              value={reason}
              onChange={e => setReason(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="notes" className="text-right text-muted-foreground">Notes</Label>
            <Input 
              id="notes" 
              placeholder="Optional notes" 
              className="col-span-3 bg-background border-border text-foreground placeholder:text-muted-foreground/30"
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} className="text-muted-foreground hover:text-white">Cancel</Button>
          <Button onClick={handleTransfer} disabled={loading || !toSiteId || !reason} className="btn-premium">
            {loading ? 'Initiating...' : 'Initiate Transfer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
