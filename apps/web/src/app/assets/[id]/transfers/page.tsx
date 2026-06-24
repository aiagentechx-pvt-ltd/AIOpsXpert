'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { assetClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChevronLeft, ArrowRightLeft, Truck, CheckCircle2, Building2, Clock, AlertCircle } from 'lucide-react';

type TransferStatus = 'initiated' | 'in_transit' | 'received';

interface Transfer {
  id: string;
  assetId: string;
  fromSiteId: string;
  toSiteId: string;
  transferredBy: string;
  transferredAt: string;
  reason: string;
  status: TransferStatus;
  receivedBy?: string;
  receivedAt?: string;
  notes?: string;
}

function statusStyle(status: TransferStatus) {
  switch (status) {
    case 'received':
      return 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20';
    case 'in_transit':
      return 'text-amber-600 bg-amber-500/10 border-amber-500/20';
    default:
      return 'text-blue-600 bg-blue-500/10 border-blue-500/20';
  }
}

export default function AssetTransfersPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [asset, setAsset] = useState<any>(null);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ toSiteId: '', reason: '', notes: '' });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [assetRes, transferRes] = await Promise.all([
        assetClient.getAsset(id),
        assetClient.getTransferHistory(id),
      ]);
      setAsset((assetRes as any)?.data ?? assetRes);
      const data = (transferRes as any)?.data ?? transferRes;
      setTransfers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load transfer history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) load();
  }, [id]);

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.toSiteId.trim() || !form.reason.trim()) {
      setError('Destination site and reason are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await assetClient.initiateTransfer(id, {
        toSiteId: form.toSiteId.trim(),
        reason: form.reason.trim(),
        notes: form.notes.trim() || undefined,
      } as any);
      setForm({ toSiteId: '', reason: '', notes: '' });
      setShowForm(false);
      await load();
    } catch (err: any) {
      setError(err?.message ?? 'Could not initiate transfer');
    } finally {
      setSubmitting(false);
    }
  };

  const receiveTransfer = async (transferId: string) => {
    setError(null);
    try {
      await assetClient.receiveTransfer(id, transferId, { receivedNotes: '' } as any);
      await load();
    } catch (err: any) {
      setError(err?.message ?? 'Could not mark transfer received');
    }
  };

  return (
    <div className="page-container max-w-4xl mx-auto py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ChevronLeft size={20} />
        </Button>
        <div className="flex-1">
          <p className="text-xs font-mono text-slate-500">ASSET-{id?.toString().slice(0, 8)}</p>
          <h1 className="text-2xl font-bold tracking-tight">
            {asset?.name ?? 'Asset'} — Transfers & Chain of Custody
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            ISO 17025 calibrated instruments require an unbroken chain of custody. Initiate a transfer
            here when an asset moves between sites, to a vendor for repair, or out on lease.
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)} variant={showForm ? 'outline' : 'default'}>
          {showForm ? 'Cancel' : 'Initiate Transfer'}
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-md border border-red-200 bg-red-50 text-red-700 text-sm">
          <AlertCircle size={16} className="mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowRightLeft size={16} /> New transfer
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitTransfer} className="space-y-4">
              <div>
                <Label htmlFor="toSiteId">Destination site</Label>
                <Input
                  id="toSiteId"
                  value={form.toSiteId}
                  onChange={(e) => setForm({ ...form, toSiteId: e.target.value })}
                  placeholder="site_warehouse_b"
                />
              </div>
              <div>
                <Label htmlFor="reason">Reason</Label>
                <Input
                  id="reason"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Vendor calibration / inter-site move / lease return"
                />
              </div>
              <div>
                <Label htmlFor="notes">Notes (optional)</Label>
                <Input
                  id="notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Tracking number, contact, …"
                />
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Initiate Transfer'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base flex items-center gap-2">
            <Truck size={16} /> Transfer history
          </CardTitle>
          <Badge variant="outline">{transfers.length} records</Badge>
        </CardHeader>
        <CardContent>
          {loading && <p className="text-sm text-slate-500">Loading…</p>}
          {!loading && transfers.length === 0 && (
            <p className="text-sm text-slate-500">No transfers recorded yet.</p>
          )}
          <ul className="divide-y">
            {(Array.isArray(transfers) ? transfers : (transfers?.data && Array.isArray(transfers.data) ? transfers.data : [])).map((t) => (
              <li key={t.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge className={`uppercase text-[10px] ${statusStyle(t.status)}`}>{t.status.replace('_', ' ')}</Badge>
                    <span className="text-xs font-mono text-slate-500">{t.id.slice(0, 8)}</span>
                  </div>
                  <p className="text-sm font-medium flex items-center gap-2">
                    <Building2 size={14} /> {t.fromSiteId} → {t.toSiteId}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{t.reason}</p>
                  {t.notes && <p className="text-xs text-slate-500 italic mt-0.5">{t.notes}</p>}
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                    <Clock size={12} /> Initiated {new Date(t.transferredAt).toLocaleString()} by {t.transferredBy}
                  </p>
                  {t.receivedAt && (
                    <p className="text-xs text-emerald-600 mt-0.5 flex items-center gap-1">
                      <CheckCircle2 size={12} /> Received {new Date(t.receivedAt).toLocaleString()} by{' '}
                      {t.receivedBy ?? 'unknown'}
                    </p>
                  )}
                </div>
                {t.status !== 'received' && (
                  <Button size="sm" onClick={() => receiveTransfer(t.id)}>
                    Mark received
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
