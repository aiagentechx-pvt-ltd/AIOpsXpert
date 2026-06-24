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

interface LocationDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const EMPTY = {
  locationCode: '',
  zone: '',
  aisle: '',
  rack: '',
  bin: '',
  description: '',
  maxCapacity: '',
};

export const LocationDialog: React.FC<LocationDialogProps> = ({ open, onClose, onSaved }) => {
  const [form, setForm] = useState({ ...EMPTY });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY });
    setError('');
  }, [open]);

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.locationCode) {
      setError('Location code is required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await warehouseClient.createLocation({
        locationCode: form.locationCode,
        zone: form.zone || undefined,
        aisle: form.aisle || undefined,
        rack: form.rack || undefined,
        bin: form.bin || undefined,
        description: form.description || undefined,
        maxCapacity: form.maxCapacity ? Number(form.maxCapacity) : undefined,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to create location. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[480px] bg-background border-border">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">Add Location</DialogTitle>
          </DialogHeader>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="loc-code">Location Code <span className="text-destructive">*</span></Label>
              <Input
                id="loc-code"
                value={form.locationCode}
                onChange={set('locationCode')}
                placeholder="e.g. WH-A1-R2-B3"
                required
                className="border-border bg-background text-foreground focus-visible:ring-ring"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="loc-zone">Zone</Label>
                <Input
                  id="loc-zone"
                  value={form.zone}
                  onChange={set('zone')}
                  placeholder="e.g. Zone-A"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-aisle">Aisle</Label>
                <Input
                  id="loc-aisle"
                  value={form.aisle}
                  onChange={set('aisle')}
                  placeholder="e.g. A1"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="loc-rack">Rack</Label>
                <Input
                  id="loc-rack"
                  value={form.rack}
                  onChange={set('rack')}
                  placeholder="e.g. R2"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-bin">Bin</Label>
                <Input
                  id="loc-bin"
                  value={form.bin}
                  onChange={set('bin')}
                  placeholder="e.g. B3"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="loc-capacity">Max Capacity</Label>
                <Input
                  id="loc-capacity"
                  type="number"
                  min="0"
                  value={form.maxCapacity}
                  onChange={set('maxCapacity')}
                  placeholder="Optional"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-desc">Description</Label>
                <Input
                  id="loc-desc"
                  value={form.description}
                  onChange={set('description')}
                  placeholder="Optional note"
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
              {loading ? 'Creating…' : 'Create Location'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
