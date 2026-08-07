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

export interface MaterialCategoryOption {
  id: string;
  name: string;
  defaultUnitOfMeasure?: string;
  defaultHasVariants?: boolean;
  defaultRequiresBatch?: boolean;
}

interface MaterialDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editMaterial?: any;
  categories: MaterialCategoryOption[];
}

const MATERIAL_TYPES = [
  { value: 'raw_material', label: 'Raw Material' },
  { value: 'wip', label: 'WIP / Intermediate' },
  { value: 'finished_good', label: 'Finished Good' },
] as const;

const STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'discontinued', label: 'Discontinued' },
] as const;

const EMPTY = {
  materialCode: '',
  name: '',
  materialType: 'raw_material',
  materialCategoryId: '',
  baseUnitOfMeasure: '',
  hasVariants: false,
  requiresBatch: false,
  reorderPoint: '',
  status: 'active',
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

  const isEdit = Boolean(editMaterial?.id);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editMaterial) {
      setForm({
        materialCode: editMaterial.materialCode ?? '',
        name: editMaterial.name ?? '',
        materialType: editMaterial.materialType ?? 'raw_material',
        materialCategoryId: editMaterial.materialCategoryId ?? '',
        baseUnitOfMeasure: editMaterial.baseUnitOfMeasure ?? '',
        hasVariants: Boolean(editMaterial.hasVariants),
        requiresBatch: Boolean(editMaterial.requiresBatch),
        reorderPoint: editMaterial.reorderPoint != null ? String(editMaterial.reorderPoint) : '',
        status: editMaterial.status ?? 'active',
      });
    } else {
      setForm({ ...EMPTY });
    }
  }, [open, editMaterial]);

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const setBool = (field: 'hasVariants' | 'requiresBatch') =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.checked }));

  /** Category defaults make material creation a 2-3 field action (ADR-0038). */
  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const categoryId = e.target.value;
    const category = categories.find((c) => c.id === categoryId);
    setForm((prev) => ({
      ...prev,
      materialCategoryId: categoryId,
      baseUnitOfMeasure: prev.baseUnitOfMeasure || category?.defaultUnitOfMeasure || '',
      hasVariants: category?.defaultHasVariants ?? prev.hasVariants,
      requiresBatch: category?.defaultRequiresBatch ?? prev.requiresBatch,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEdit && (!form.materialCode || !form.name || !form.materialCategoryId || !form.baseUnitOfMeasure)) {
      setError('Material code, name, category, and base unit of measure are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (isEdit) {
        await warehouseClient.updateMaterial(editMaterial.id, {
          name: form.name,
          status: form.status,
          reorderPoint: form.reorderPoint ? Number(form.reorderPoint) : undefined,
        });
      } else {
        await warehouseClient.createMaterial({
          materialCode: form.materialCode,
          name: form.name,
          materialType: form.materialType,
          materialCategoryId: form.materialCategoryId,
          baseUnitOfMeasure: form.baseUnitOfMeasure,
          hasVariants: form.hasVariants,
          requiresBatch: form.requiresBatch,
          reorderPoint: form.reorderPoint ? Number(form.reorderPoint) : undefined,
        });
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
              {isEdit ? 'Edit Material' : 'Add Material'}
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
                  disabled={isEdit}
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mat-type">Type <span className="text-destructive">*</span></Label>
                <select
                  id="mat-type"
                  value={form.materialType}
                  onChange={set('materialType')}
                  disabled={isEdit}
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                >
                  {MATERIAL_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="mat-cat">Category <span className="text-destructive">*</span></Label>
                <select
                  id="mat-cat"
                  value={form.materialCategoryId}
                  onChange={handleCategoryChange}
                  required={!isEdit}
                  disabled={isEdit}
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                >
                  <option value="">Select category…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mat-uom">Base UoM <span className="text-destructive">*</span></Label>
                <Input
                  id="mat-uom"
                  value={form.baseUnitOfMeasure}
                  onChange={set('baseUnitOfMeasure')}
                  placeholder="e.g. kg, pc, L"
                  required={!isEdit}
                  disabled={isEdit}
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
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
              {isEdit ? (
                <div className="space-y-1.5">
                  <Label htmlFor="mat-status">Status</Label>
                  <select
                    id="mat-status"
                    value={form.status}
                    onChange={set('status')}
                    className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-end gap-4 pb-1">
                  <label htmlFor="mat-variants" className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                    <input
                      id="mat-variants"
                      type="checkbox"
                      checked={form.hasVariants}
                      onChange={setBool('hasVariants')}
                      className="h-4 w-4 rounded border-border accent-[var(--primary)]"
                    />
                    Variants
                  </label>
                  <label htmlFor="mat-batch" className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                    <input
                      id="mat-batch"
                      type="checkbox"
                      checked={form.requiresBatch}
                      onChange={setBool('requiresBatch')}
                      className="h-4 w-4 rounded border-border accent-[var(--primary)]"
                    />
                    Batch-tracked
                  </label>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Saving…' : isEdit ? 'Update Material' : 'Add Material'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
