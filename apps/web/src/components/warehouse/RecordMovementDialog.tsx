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
import { useAuth } from '@/context/AuthContext';

interface RecordMovementDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const MOVEMENT_TYPES = [
  { value: 'transfer', label: 'Transfer' },
  { value: 'putaway', label: 'Putaway' },
  { value: 'pick', label: 'Pick' },
  { value: 'consume', label: 'Consume (production issue)' },
  { value: 'dispatch', label: 'Dispatch' },
  { value: 'return', label: 'Return' },
  { value: 'adjustment', label: 'Adjustment' },
  { value: 'scrap', label: 'Scrap / Write-off' },
] as const;

const EMPTY = {
  materialId: '',
  stockLotId: '',
  movementType: 'transfer',
  quantity: '',
  toLocationId: '',
  reason: '',
};

export const RecordMovementDialog: React.FC<RecordMovementDialogProps> = ({ open, onClose, onSaved }) => {
  const { user } = useAuth();
  const [form, setForm] = useState({ ...EMPTY });
  const [materials, setMaterials] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [lotsLoading, setLotsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY });
    setLots([]);
    setError('');
    Promise.all([
      warehouseClient.listMaterials().catch(() => []),
      warehouseClient.listLocations().catch(() => []),
    ]).then(([mats, locs]) => {
      setMaterials(Array.isArray(mats) ? mats : (mats as any)?.data ?? []);
      setLocations(Array.isArray(locs) ? locs : (locs as any)?.data ?? []);
    });
  }, [open]);

  const locationCode = (id?: string) => locations.find((l) => l.id === id)?.code;
  const selectedLot = lots.find((l) => l.id === form.stockLotId);
  const availableQty = selectedLot
    ? Number(selectedLot.quantityOnHand ?? 0) - Number(selectedLot.reservedQuantity ?? 0)
    : undefined;

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleMaterialChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const materialId = e.target.value;
    setForm((prev) => ({ ...prev, materialId, stockLotId: '' }));
    setLots([]);
    if (!materialId) return;
    setLotsLoading(true);
    try {
      const res = await warehouseClient.listStockLots(materialId).catch(() => []);
      const arr = Array.isArray(res) ? res : (res as any)?.data ?? [];
      setLots(arr.filter((l: any) => l.status === 'open'));
    } finally {
      setLotsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.materialId || !form.stockLotId || !form.quantity) {
      setError('Material, stock lot, and quantity are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await warehouseClient.recordMovement({
        movementType: form.movementType,
        stockLotId: form.stockLotId,
        materialId: form.materialId,
        materialVariantId: selectedLot?.materialVariantId || undefined,
        quantity: Number(form.quantity),
        fromLocationId: selectedLot?.warehouseLocationId || undefined,
        toLocationId: form.toLocationId || undefined,
        reason: form.reason || undefined,
        createdBy: user?.userId ?? '',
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
      <DialogContent className="sm:max-w-[520px] bg-background border-border">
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
                <Label htmlFor="mv-material">Material <span className="text-destructive">*</span></Label>
                <select
                  id="mv-material"
                  value={form.materialId}
                  onChange={handleMaterialChange}
                  required
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select material…</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>{m.materialCode} — {m.name}</option>
                  ))}
                </select>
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
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mv-lot">Stock Lot <span className="text-destructive">*</span></Label>
              <select
                id="mv-lot"
                value={form.stockLotId}
                onChange={set('stockLotId')}
                required
                disabled={!form.materialId || lotsLoading}
                className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
              >
                <option value="">
                  {lotsLoading ? 'Loading lots…' : !form.materialId ? 'Select a material first' : lots.length === 0 ? 'No open lots for this material' : 'Select lot…'}
                </option>
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>
                    {`${locationCode(l.warehouseLocationId) ?? 'zone'} · ${Number(l.quantityOnHand ?? 0) - Number(l.reservedQuantity ?? 0)} available · ${l.qualityStatus}`}
                  </option>
                ))}
              </select>
              {selectedLot && selectedLot.qualityStatus !== 'unrestricted' && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  This lot is {selectedLot.qualityStatus} — issue movements will be rejected until it is released.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="mv-qty">
                  Quantity{availableQty != null ? ` (avail: ${availableQty})` : ''} <span className="text-destructive">*</span>
                </Label>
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
                    <option key={l.id} value={l.id}>{l.code} — {l.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mv-reason">Reason / Reference</Label>
              <Input
                id="mv-reason"
                value={form.reason}
                onChange={set('reason')}
                placeholder="e.g. WO-123 issue, cycle-count adjustment"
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
