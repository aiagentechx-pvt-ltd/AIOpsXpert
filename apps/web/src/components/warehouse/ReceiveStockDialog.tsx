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

interface ReceiveStockDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const WAREHOUSE_TYPES = [
  { value: 'rm', label: 'Raw Material (RM)' },
  { value: 'fg', label: 'Finished Goods (FG)' },
] as const;

const QUALITY_OPTIONS = [
  { value: '', label: 'Category default' },
  { value: 'unrestricted', label: 'Unrestricted' },
  { value: 'quarantine', label: 'Quarantine (QC pending)' },
] as const;

const EMPTY = {
  materialId: '',
  materialVariantId: '',
  warehouseType: 'rm',
  warehouseLocationId: '',
  quantity: '',
  initialQualityStatus: '',
  reason: '',
};

export const ReceiveStockDialog: React.FC<ReceiveStockDialogProps> = ({ open, onClose, onSaved }) => {
  const { user } = useAuth();
  const [form, setForm] = useState({ ...EMPTY });
  const [materials, setMaterials] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY });
    setVariants([]);
    setError('');
    Promise.all([
      warehouseClient.listMaterials().catch(() => []),
      warehouseClient.listLocations().catch(() => []),
    ]).then(([mats, locs]) => {
      setMaterials(Array.isArray(mats) ? mats : (mats as any)?.data ?? []);
      setLocations(Array.isArray(locs) ? locs : (locs as any)?.data ?? []);
    });
  }, [open]);

  const selectedMaterial = materials.find((m) => m.id === form.materialId);

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleMaterialChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const materialId = e.target.value;
    setForm((prev) => ({ ...prev, materialId, materialVariantId: '' }));
    setVariants([]);
    const material = materials.find((m) => m.id === materialId);
    if (material?.hasVariants) {
      const res = await warehouseClient.listVariants(materialId).catch(() => []);
      setVariants(Array.isArray(res) ? res : (res as any)?.data ?? []);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.materialId || !form.quantity) {
      setError('Material and quantity are required.');
      return;
    }
    if (selectedMaterial?.hasVariants && !form.materialVariantId) {
      setError('This material has variants — select one.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await warehouseClient.receiveStock({
        materialId: form.materialId,
        materialVariantId: form.materialVariantId || undefined,
        warehouseType: form.warehouseType,
        warehouseLocationId: form.warehouseLocationId || undefined,
        quantity: Number(form.quantity),
        initialQualityStatus: form.initialQualityStatus || undefined,
        reason: form.reason || undefined,
        createdBy: user?.userId ?? '',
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
                <Label htmlFor="recv-wh-type">Warehouse <span className="text-destructive">*</span></Label>
                <select
                  id="recv-wh-type"
                  value={form.warehouseType}
                  onChange={set('warehouseType')}
                  required
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {WAREHOUSE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedMaterial?.hasVariants && (
              <div className="space-y-1.5">
                <Label htmlFor="recv-variant">Variant <span className="text-destructive">*</span></Label>
                <select
                  id="recv-variant"
                  value={form.materialVariantId}
                  onChange={set('materialVariantId')}
                  required
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select variant…</option>
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.variantCode}{v.color ? ` · ${v.color}` : ''}{v.size ? ` · ${v.size}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recv-qty">
                  Quantity{selectedMaterial ? ` (${selectedMaterial.baseUnitOfMeasure})` : ''} <span className="text-destructive">*</span>
                </Label>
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
                <Label htmlFor="recv-location">Location</Label>
                <select
                  id="recv-location"
                  value={form.warehouseLocationId}
                  onChange={set('warehouseLocationId')}
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Zone level (put away later)</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.code} — {l.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recv-quality">Initial Quality Status</Label>
                <select
                  id="recv-quality"
                  value={form.initialQualityStatus}
                  onChange={set('initialQualityStatus')}
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {QUALITY_OPTIONS.map((q) => (
                    <option key={q.value} value={q.value}>{q.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recv-reason">Reference / Note</Label>
                <Input
                  id="recv-reason"
                  value={form.reason}
                  onChange={set('reason')}
                  placeholder="e.g. PO number, GRN note"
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
