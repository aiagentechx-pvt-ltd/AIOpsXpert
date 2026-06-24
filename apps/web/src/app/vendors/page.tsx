'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { procurementClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Building2, Phone, Mail, Star, ExternalLink, MoreHorizontal, X, AlertCircle, Plus,
} from 'lucide-react';
import { toast } from 'sonner';

interface Vendor {
  id: string;
  name: string;
  code?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  isInternal?: boolean;
  isActive?: boolean;
  gstin?: string;
}

interface VendorForm {
  name: string;
  code: string;
  contactName: string;
  phone: string;
  email: string;
  isInternal: boolean;
  gstin: string;
}

const emptyForm: VendorForm = {
  name: '', code: '', contactName: '', phone: '', email: '', isInternal: false, gstin: '',
};

export default function VendorMasterPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<VendorForm>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await procurementClient.listVendors();
      const list = Array.isArray(res) ? res : ((res as any)?.data ?? []);
      setVendors(list);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load vendors');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Vendor name is required');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await procurementClient.createVendor({
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        contactName: form.contactName.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        gstin: form.gstin.trim() || undefined,
        isInternal: form.isInternal,
        isActive: true,
      });
      toast.success('Vendor created');
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (err: any) {
      setError(err?.message ?? 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-700">
      {error && (
        <div className="flex items-center gap-2 rounded-md border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {showForm && (
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 py-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Plus size={16} /> New vendor
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}>
              <X size={16} />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitVendor} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Name *</Label>
                <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <Label htmlFor="code">Vendor code</Label>
                <Input id="code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="contactName">Contact person</Label>
                <Input id="contactName" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="gstin">GSTIN</Label>
                <Input id="gstin" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} placeholder="Optional (Indian tenants)" />
              </div>
              <div className="md:col-span-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={form.isInternal}
                    onChange={(e) => setForm({ ...form, isInternal: e.target.checked })}
                  />
                  Internal vendor (own subsidiary / in-house team)
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
                  <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create vendor'}</Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <MasterViewContainer
        title="Vendors"
        onSearch={() => {}}
        onExport={() => {}}
        onAdd={() => setShowForm(true)}
      >
        {(viewMode) => (
          viewMode === 'table' ? (
            <div className="table-wrapper bg-card border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead>Vendor Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>GSTIN</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center text-slate-400">Loading vendors…</TableCell></TableRow>
                  )}
                  {!loading && vendors.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center text-slate-400">No vendors yet. Click <strong>Add</strong> to create one.</TableCell></TableRow>
                  )}
                  {(Array.isArray(vendors) ? vendors : (vendors?.data && Array.isArray(vendors.data) ? vendors.data : [])).map((vendor) => (
                    <TableRow key={vendor.id} className="border-border hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Building2 className="text-primary" size={18} />
                          </div>
                          <div className="font-bold">{vendor.name}</div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{vendor.code ?? '—'}</TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="text-xs font-medium">{vendor.contactName ?? '—'}</div>
                          {vendor.phone && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Phone size={10} /> {vendor.phone}
                            </div>
                          )}
                          {vendor.email && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Mail size={10} /> {vendor.email}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-[10px]">{vendor.gstin ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant={vendor.isInternal ? 'secondary' : 'outline'} className="text-[10px] uppercase">
                          {vendor.isInternal ? 'Internal' : 'External'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={vendor.isActive ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-slate-500/10 text-slate-400'}>
                          {vendor.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(Array.isArray(vendors) ? vendors : (vendors?.data && Array.isArray(vendors.data) ? vendors.data : [])).map((vendor) => (
                <Card key={vendor.id} className="bg-card border-border hover:border-primary/50 transition-all group overflow-hidden">
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start">
                      <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                        <Building2 size={24} />
                      </div>
                      <Badge variant="outline" className={vendor.isActive ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px]' : 'bg-slate-500/10 text-slate-400 text-[10px]'}>
                        {vendor.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <div className="mt-4">
                      <CardTitle className="text-xl font-bold font-heading">{vendor.name}</CardTitle>
                      <CardDescription className="text-xs font-mono uppercase tracking-tighter">{vendor.code ?? '—'}</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 py-3 border-y border-border/50">
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Contact</p>
                        <p className="text-xs font-bold">{vendor.contactName ?? '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Type</p>
                        <p className="text-xs font-bold">{vendor.isInternal ? 'Internal' : 'External'}</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {vendor.phone && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Phone size={12} className="text-primary" /> {vendor.phone}
                        </div>
                      )}
                      {vendor.email && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail size={12} className="text-primary" /> {vendor.email}
                        </div>
                      )}
                      {vendor.gstin && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                          GSTIN: {vendor.gstin}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        )}
      </MasterViewContainer>
    </div>
  );
}
