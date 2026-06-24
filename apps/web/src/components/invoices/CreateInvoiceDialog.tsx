"use client";

import React, { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Trash2, Save } from 'lucide-react';
import { invoiceClient } from '@/lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const EMPTY_LINE = () => ({ description: '', quantity: 1, unitPrice: 0 });

export const CreateInvoiceDialog: React.FC<Props> = ({ open, onClose, onSaved }) => {
  const [vendorId, setVendorId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [lineItems, setLineItems] = useState([EMPTY_LINE()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setVendorId(''); setInvoiceNumber(''); setCurrency('USD');
    setLineItems([EMPTY_LINE()]); setError('');
  };

  const handleOpenChange = (v: boolean) => { if (!v) { reset(); onClose(); } };

  const setItem = (i: number, field: string, value: any) =>
    setLineItems(prev => prev.map((it, idx) => idx === i ? { ...it, [field]: value } : it));

  const total = lineItems.reduce((s, it) => s + it.quantity * it.unitPrice, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      await invoiceClient.createInvoice({ vendorId, invoiceNumber, currency, taxAmount: 0, discountAmount: 0, lineItems });
      reset(); onSaved(); onClose();
    } catch {
      setError('Failed to create invoice. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[680px] bg-background border-border">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">Create Invoice</DialogTitle>
          </DialogHeader>

          {error && (
            <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ci-vendor">Vendor ID <span className="text-destructive">*</span></Label>
                <Input id="ci-vendor" placeholder="ven_..." value={vendorId} onChange={e => setVendorId(e.target.value)} required className="border-border bg-background text-foreground focus-visible:ring-ring" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ci-num">Invoice # <span className="text-destructive">*</span></Label>
                <Input id="ci-num" placeholder="INV-001" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} required className="border-border bg-background text-foreground focus-visible:ring-ring" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ci-cur">Currency</Label>
                <Input id="ci-cur" placeholder="USD" value={currency} onChange={e => setCurrency(e.target.value)} className="border-border bg-background text-foreground focus-visible:ring-ring" />
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-foreground">Line Items</p>
                <Button type="button" variant="outline" size="sm" onClick={() => setLineItems(p => [...p, EMPTY_LINE()])}>
                  <Plus className="mr-1 h-3 w-3" /> Add Item
                </Button>
              </div>
              {lineItems.map((item, i) => (
                <div key={i} className="grid grid-cols-[1fr_80px_100px_80px_32px] gap-2 items-end border-b border-border pb-3 last:border-0">
                  <div className="space-y-1">
                    {i === 0 && <Label className="text-xs">Description</Label>}
                    <Input placeholder="Description" value={item.description} onChange={e => setItem(i, 'description', e.target.value)} required className="border-border bg-background text-foreground focus-visible:ring-ring h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    {i === 0 && <Label className="text-xs">Qty</Label>}
                    <Input type="number" min="1" value={item.quantity} onChange={e => setItem(i, 'quantity', Number(e.target.value))} className="border-border bg-background text-foreground focus-visible:ring-ring h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    {i === 0 && <Label className="text-xs">Unit Price</Label>}
                    <Input type="number" min="0" step="0.01" value={item.unitPrice} onChange={e => setItem(i, 'unitPrice', Number(e.target.value))} className="border-border bg-background text-foreground focus-visible:ring-ring h-8 text-sm" />
                  </div>
                  <div className="space-y-1">
                    {i === 0 && <Label className="text-xs">Total</Label>}
                    <div className="h-8 flex items-center px-2 border border-border bg-muted rounded-md font-mono text-xs">
                      {(item.quantity * item.unitPrice).toFixed(2)}
                    </div>
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => setLineItems(p => p.filter((_, idx) => idx !== i))}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
              <div className="flex justify-end pt-1">
                <span className="text-sm font-bold font-mono text-foreground">
                  Total: {currency} {total.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" onClick={() => { reset(); onClose(); }} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving || lineItems.length === 0}>
              {saving ? 'Saving…' : <><Save className="mr-1.5 h-3.5 w-3.5" /> Save Invoice</>}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
