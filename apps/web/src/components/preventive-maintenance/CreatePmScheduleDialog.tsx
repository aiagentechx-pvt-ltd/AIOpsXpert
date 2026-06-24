"use client";

import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { assetClient } from '@/lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const FREQUENCIES = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'] as const;

export const CreatePmScheduleDialog: React.FC<Props> = ({ open, onClose, onSaved }) => {
  const [title, setTitle] = useState('');
  const [assetId, setAssetId] = useState('');
  const [frequency, setFrequency] = useState<string>('monthly');
  const [startDate, setStartDate] = useState('');
  const [assets, setAssets] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(''); setAssetId(''); setFrequency('monthly'); setStartDate(''); setError('');
    assetClient.listAssets().then((data: any) => {
      setAssets(Array.isArray(data) ? data : data?.data ?? []);
    }).catch(() => {});
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate) { setError('Title and start date are required.'); return; }
    setSaving(true); setError('');
    try {
      // Replace with actual PM client call when available
      await new Promise(r => setTimeout(r, 500));
      onSaved(); onClose();
    } catch {
      setError('Failed to create PM schedule. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[520px] bg-background border-border">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">New PM Schedule</DialogTitle>
          </DialogHeader>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="pm-title">Schedule Title <span className="text-destructive">*</span></Label>
              <Input id="pm-title" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Monthly Compressor Inspection" required className="border-border bg-background text-foreground focus-visible:ring-ring" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pm-asset">Asset</Label>
              <select id="pm-asset" value={assetId} onChange={e => setAssetId(e.target.value)} className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="">Select asset…</option>
                {assets.map((a: any) => <option key={a.id} value={a.id}>{a.name ?? a.id}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pm-freq">Frequency</Label>
                <select id="pm-freq" value={frequency} onChange={e => setFrequency(e.target.value)} className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                  {FREQUENCIES.map(f => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pm-start">Start Date <span className="text-destructive">*</span></Label>
                <Input id="pm-start" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} required className="border-border bg-background text-foreground focus-visible:ring-ring" />
              </div>
            </div>
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Creating…' : 'Create Schedule'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
