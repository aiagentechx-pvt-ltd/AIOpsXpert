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

interface MaterialDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editMaterial?: any;
  categories: { id: string; name: string }[];
}

const EMPTY = {
  materialCode: '',
  name: '',
  description: '',
  categoryId: '',
  baseUom: 'pc',
  reorderPoint: '',
  reorderQty: '',
};

export const MaterialDialog: React.FC<MaterialDialogProps> = ({
  open,
  onClose,
  onSaved,
  editMaterial,
  categories,
}) => {
  const [form, setForm] = useState({ ...EMPTY });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editMaterial) {
      setForm({
        materialCode: editMaterial.materialCode ?? '',
        name: editMaterial.name ?? '',
        description: editMaterial.description ?? '',
        categoryId: editMaterial.categoryId ?? '',
        baseUom: editMaterial.baseUom ?? 'pc',
        reorderPoint: String(editMaterial.reorderPoint ?? ''),
        reorderQty: String(editMaterial.reorderQty ?? ''),
      });
    } else {
      setForm({ ...EMPTY });
    }
  }, [open, editMaterial]);

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.materialCode || !form.name || !form.baseUom) {
      setError('Material code, name, and unit of measure are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payload = {
        materialCode: form.materialCode,
        name: form.name,
        description: form.description || undefined,
        categoryId: form.categoryId || undefined,
        baseUom: form.baseUom,
        reorderPoint: form.reorderPoint ? Number(form.reorderPoint) : undefined,
        reorderQty: form.reorderQty ? Number(form.reorderQty) : undefined,
      };
      if (editMaterial?.id) {
        await warehouseClient.updateMaterial(editMaterial.id, payload);
      } else {
        await warehouseClient.createMaterial(payload);
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save material. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[540px] bg-background border-border">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">
              {editMaterial ? 'Edit Material' : 'Add Material'}
            </DialogTitle>
          </DialogHeader>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="mat-code">Material Code <span className="text-destructive">*</span></Label>
                <Input
                  id="mat-code"
                  value={form.materialCode}
                  onChange={set('materialCode')}
                  placeholder="e.g. RM-001"
                  required
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mat-uom">Base UoM <span className="text-destructive">*</span></Label>
                <Input
                  id="mat-uom"
                  value={form.baseUom}
                  onChange={set('baseUom')}
                  placeholder="e.g. kg, pc, L"
                  required
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mat-name">Material Name <span className="text-destructive">*</span></Label>
              <Input
                id="mat-name"
                value={form.name}
                onChange={set('name')}
                placeholder="Full material name"
                required
                className="border-border bg-background text-foreground focus-visible:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mat-desc">Description</Label>
              <Input
                id="mat-desc"
                value={form.description}
                onChange={set('description')}
                placeholder="Optional description"
                className="border-border bg-background text-foreground focus-visible:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mat-cat">Category</Label>
              <select
                id="mat-cat"
                value={form.categoryId}
                onChange={set('categoryId')}
                className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="mat-reorder-pt">Reorder Point</Label>
                <Input
                  id="mat-reorder-pt"
                  type="number"
                  min="0"
                  step="any"
                  value={form.reorderPoint}
                  onChange={set('reorderPoint')}
                  placeholder="Min qty before reorder"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mat-reorder-qty">Reorder Quantity</Label>
                <Input
                  id="mat-reorder-qty"
                  type="number"
                  min="0"
                  step="any"
                  value={form.reorderQty}
                  onChange={set('reorderQty')}
                  placeholder="Qty to reorder"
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
              {loading ? 'Saving…' : editMaterial ? 'Update Material' : 'Add Material'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
