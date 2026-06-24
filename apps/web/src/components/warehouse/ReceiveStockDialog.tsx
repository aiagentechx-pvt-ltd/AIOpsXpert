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

interface ReceiveStockDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface FormData {
  materialId: string;
  locationId: string;
  quantity: string;
  batchNumber: string;
  supplierLotNumber: string;
  expiryDate: string;
}

const EMPTY: FormData = {
  materialId: '',
  locationId: '',
  quantity: '',
  batchNumber: '',
  supplierLotNumber: '',
  expiryDate: '',
};

export const ReceiveStockDialog: React.FC<ReceiveStockDialogProps> = ({ open, onClose, onSaved }) => {
  const [form, setForm] = useState<FormData>(EMPTY);
  const [materials, setMaterials] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(EMPTY);
    setError('');
    Promise.all([
      warehouseClient.listMaterials().catch(() => []),
      warehouseClient.listLocations().catch(() => []),
    ]).then(([mats, locs]) => {
      setMaterials(Array.isArray(mats) ? mats : (mats as any)?.data ?? []);
      setLocations(Array.isArray(locs) ? locs : (locs as any)?.data ?? []);
    });
  }, [open]);

  const set = (field: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.materialId || !form.locationId || !form.quantity) {
      setError('Material, location, and quantity are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await warehouseClient.receiveStock({
        materialId: form.materialId,
        locationId: form.locationId,
        quantity: Number(form.quantity),
        batchNumber: form.batchNumber || undefined,
        supplierLotNumber: form.supplierLotNumber || undefined,
        expiryDate: form.expiryDate || undefined,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to receive stock. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[520px] bg-background border-border">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">Receive Stock</DialogTitle>
          </DialogHeader>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recv-material">Material <span className="text-destructive">*</span></Label>
                <select
                  id="recv-material"
                  value={form.materialId}
                  onChange={set('materialId')}
                  required
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select material…</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>{m.name ?? m.materialCode}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recv-location">Location <span className="text-destructive">*</span></Label>
                <select
                  id="recv-location"
                  value={form.locationId}
                  onChange={set('locationId')}
                  required
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select location…</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.locationCode ?? l.code}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recv-qty">Quantity <span className="text-destructive">*</span></Label>
                <Input
                  id="recv-qty"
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
                <Label htmlFor="recv-batch">Batch / Lot Number</Label>
                <Input
                  id="recv-batch"
                  value={form.batchNumber}
                  onChange={set('batchNumber')}
                  placeholder="e.g. BATCH-001"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recv-supplier-lot">Supplier Lot #</Label>
                <Input
                  id="recv-supplier-lot"
                  value={form.supplierLotNumber}
                  onChange={set('supplierLotNumber')}
                  placeholder="Supplier reference"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recv-expiry">Expiry Date</Label>
                <Input
                  id="recv-expiry"
                  type="date"
                  value={form.expiryDate}
                  onChange={set('expiryDate')}
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Receiving…' : 'Receive Stock'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
