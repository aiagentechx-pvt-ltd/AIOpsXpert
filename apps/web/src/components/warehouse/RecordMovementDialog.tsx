"use client";

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { warehouseClient } from '@/lib/api';

interface RecordMovementDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const MOVEMENT_TYPES = ['TRANSFER', 'ISSUE', 'ADJUSTMENT', 'RETURN'] as const;

export const RecordMovementDialog: React.FC<RecordMovementDialogProps> = ({ open, onClose, onSaved }) => {
  const [stockLots, setStockLots] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    stockLotId: '',
    movementType: 'TRANSFER' as (typeof MOVEMENT_TYPES)[number],
    quantity: '',
    toLocationId: '',
    referenceNumber: '',
    notes: '',
  });

  useEffect(() => {
    if (!open) return;
    setForm({ stockLotId: '', movementType: 'TRANSFER', quantity: '', toLocationId: '', referenceNumber: '', notes: '' });
    setError('');
    warehouseClient.listLocations().catch(() => []).then((locs) => {
      setLocations(Array.isArray(locs) ? locs : (locs as any)?.data ?? []);
    });
  }, [open]);

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.stockLotId || !form.quantity) {
      setError('Stock lot and quantity are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await warehouseClient.recordMovement({
        stockLotId: form.stockLotId,
        movementType: form.movementType,
        quantity: Number(form.quantity),
        toLocationId: form.toLocationId || undefined,
        referenceNumber: form.referenceNumber || undefined,
        notes: form.notes || undefined,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to record movement. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[480px] bg-background border-border">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">Record Movement</DialogTitle>
          </DialogHeader>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="mv-lot">Stock Lot ID <span className="text-destructive">*</span></Label>
                <Input
                  id="mv-lot"
                  value={form.stockLotId}
                  onChange={set('stockLotId')}
                  placeholder="Lot ID"
                  required
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mv-type">Movement Type</Label>
                <select
                  id="mv-type"
                  value={form.movementType}
                  onChange={set('movementType')}
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {MOVEMENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="mv-qty">Quantity <span className="text-destructive">*</span></Label>
                <Input
                  id="mv-qty"
                  type="number"
                  min="0.001"
                  step="any"
                  value={form.quantity}
                  onChange={set('quantity')}
                  required
                  placeholder="0"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mv-to-loc">To Location</Label>
                <select
                  id="mv-to-loc"
                  value={form.toLocationId}
                  onChange={set('toLocationId')}
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">None / same location</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.locationCode ?? l.code}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mv-ref">Reference Number</Label>
              <Input
                id="mv-ref"
                value={form.referenceNumber}
                onChange={set('referenceNumber')}
                placeholder="PO / WO / Transfer reference"
                className="border-border bg-background text-foreground focus-visible:ring-ring"
              />
            </div>
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Recording…' : 'Record Movement'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
