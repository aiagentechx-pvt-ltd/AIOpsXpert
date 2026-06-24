"use client";

import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { assetClient, categoryClient, siteClient } from '@/lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const CreateAssetDialog: React.FC<Props> = ({ open, onClose, onSaved }) => {
  const [name, setName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(''); setSerialNumber(''); setCategoryId(''); setSiteId(''); setError('');
    Promise.all([
      categoryClient.listCategories().catch(() => []),
      siteClient.listSites().catch(() => []),
    ]).then(([cats, sts]) => {
      setCategories(Array.isArray(cats) ? cats : (cats as any)?.data ?? []);
      setSites(Array.isArray(sts) ? sts : (sts as any)?.data ?? []);
    });
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Asset name is required.'); return; }
    setSaving(true); setError('');
    try {
      await assetClient.createAsset({ name, categoryId: categoryId || '', status: 'active' as any, ownership: 'owned' as any, description: undefined });
      onSaved(); onClose();
    } catch {
      setError('Failed to create asset. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[500px] bg-background border-border">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">Add Asset</DialogTitle>
          </DialogHeader>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ca-name">Asset Name <span className="text-destructive">*</span></Label>
              <Input id="ca-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Compressor Unit A" required className="border-border bg-background text-foreground focus-visible:ring-ring" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ca-serial">Serial Number</Label>
              <Input id="ca-serial" value={serialNumber} onChange={e => setSerialNumber(e.target.value)} placeholder="e.g. SN-12345" className="border-border bg-background text-foreground focus-visible:ring-ring" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ca-cat">Category</Label>
                <select id="ca-cat" value={categoryId} onChange={e => setCategoryId(e.target.value)} className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value="">No category</option>
                  {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ca-site">Site</Label>
                <select id="ca-site" value={siteId} onChange={e => setSiteId(e.target.value)} className="w-full h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value="">No site</option>
                  {sites.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Creating…' : 'Add Asset'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
