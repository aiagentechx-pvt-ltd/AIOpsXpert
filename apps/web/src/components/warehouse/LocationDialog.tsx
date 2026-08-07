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
import { warehouseClient, siteClient } from '@/lib/api';

interface LocationDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const TAG_TYPES = [
  { value: '', label: 'No tag' },
  { value: 'qr', label: 'QR code' },
  { value: 'barcode', label: 'Barcode' },
  { value: 'rfid', label: 'RFID' },
  { value: 'nfc', label: 'NFC' },
] as const;

const EMPTY = {
  topologyNodeId: '',
  code: '',
  name: '',
  capacityUnits: '',
  locationTagType: '',
  locationTagValue: '',
};

export const LocationDialog: React.FC<LocationDialogProps> = ({ open, onClose, onSaved }) => {
  const [form, setForm] = useState({ ...EMPTY });
  const [sites, setSites] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY });
    setError('');
    siteClient.listSites()
      .then((res) => {
        const arr = Array.isArray(res) ? res : (res as any)?.data ?? [];
        setSites(arr);
      })
      .catch(() => setSites([]));
  }, [open]);

  const set = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.topologyNodeId || !form.code || !form.name) {
      setError('Site, location code, and name are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await warehouseClient.createLocation({
        topologyNodeId: form.topologyNodeId,
        code: form.code,
        name: form.name,
        capacityUnits: form.capacityUnits ? Number(form.capacityUnits) : undefined,
        locationTagType: form.locationTagType || undefined,
        locationTagValue: form.locationTagValue || undefined,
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
              <Label htmlFor="loc-site">Site / Area <span className="text-destructive">*</span></Label>
              <select
                id="loc-site"
                value={form.topologyNodeId}
                onChange={set('topologyNodeId')}
                required
                className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select site…</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="loc-code">Location Code <span className="text-destructive">*</span></Label>
                <Input
                  id="loc-code"
                  value={form.code}
                  onChange={set('code')}
                  placeholder="e.g. WH-A1-R2-B3"
                  required
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-name">Name <span className="text-destructive">*</span></Label>
                <Input
                  id="loc-name"
                  value={form.name}
                  onChange={set('name')}
                  placeholder="e.g. Rack 2, Bin 3"
                  required
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="loc-capacity">Capacity (units)</Label>
                <Input
                  id="loc-capacity"
                  type="number"
                  min="0"
                  value={form.capacityUnits}
                  onChange={set('capacityUnits')}
                  placeholder="Optional"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="loc-tag-type">Scan Tag</Label>
                <select
                  id="loc-tag-type"
                  value={form.locationTagType}
                  onChange={set('locationTagType')}
                  className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {TAG_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {form.locationTagType && (
              <div className="space-y-1.5">
                <Label htmlFor="loc-tag-value">Tag Value</Label>
                <Input
                  id="loc-tag-value"
                  value={form.locationTagValue}
                  onChange={set('locationTagValue')}
                  placeholder="Scanned or printed tag value"
                  className="border-border bg-background text-foreground focus-visible:ring-ring"
                />
              </div>
            )}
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
