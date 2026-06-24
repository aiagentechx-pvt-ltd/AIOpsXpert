'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCw, Filter, Map as MapIcon, AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { fieldServiceClient, woClient } from '@/lib/api';

// Leaflet ships browser-only globals — load the map client-side only.
const DispatchMap = dynamic(() => import('./_components/DispatchMap').then((m) => m.DispatchMap), {
  ssr: false,
  loading: () => (
    <div className="h-[640px] flex items-center justify-center text-muted-foreground text-sm">
      Loading dispatch map…
    </div>
  ),
});

interface DispatchSnapshot {
  sites: any[];
  openWorkOrders: any[];
  technicians: any[];
}

export default function FieldServicePage() {
  const t = useTranslations('fieldService');
  const tc = useTranslations('common');
  const [snapshot, setSnapshot] = useState<DispatchSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fieldServiceClient.getDispatchSnapshot();
      setSnapshot(data?.data ?? data);
    } catch (err: any) {
      setError(err?.message ?? String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  const handleAssign = async (workOrderId: string, technicianId: string) => {
    try {
      await woClient.assignWorkOrder(workOrderId, { userId: technicianId });
    } catch (err: any) {
      throw new Error(err?.message || `Assign failed`);
    }
    await load(); // refresh tech ↔ WO lines + statuses
  };

  const totals = snapshot
    ? {
        techs: snapshot.technicians.length,
        available: (Array.isArray(snapshot.technicians) ? snapshot.technicians : (snapshot.technicians?.data && Array.isArray(snapshot.technicians.data) ? snapshot.technicians.data : [])).filter((t: any) => t.status === 'Available').length,
        openWos: snapshot.openWorkOrders.length,
        unassigned: (Array.isArray(snapshot.openWorkOrders) ? snapshot.openWorkOrders : (snapshot.openWorkOrders?.data && Array.isArray(snapshot.openWorkOrders.data) ? snapshot.openWorkOrders.data : [])).filter((wo: any) => wo.assignedUserIds.length === 0).length,
      }
    : null;

  return (
    <div className="page-container space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-foreground font-heading tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-1">
            Drag a technician onto a work order pin to assign in real time.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="bg-card border-border text-foreground gap-2">
            <Filter size={16} /> {tc('filter')}
          </Button>
          <Button className="btn-premium gap-2" onClick={load} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> {t('refreshLocations')}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="bg-card border-rose-500/20 bg-rose-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="text-rose-500" size={20} />
            <div>
              <p className="text-xs font-bold text-foreground">Could not load dispatch snapshot</p>
              <p className="text-[10px] text-rose-200/60">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {totals && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-muted-foreground">Technicians</p>
              <p className="text-2xl font-bold">{totals.techs}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-muted-foreground">Available</p>
              <p className="text-2xl font-bold text-emerald-500">{totals.available}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-muted-foreground">Open WOs</p>
              <p className="text-2xl font-bold">{totals.openWos}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-[10px] uppercase text-muted-foreground">Unassigned</p>
              <p className="text-2xl font-bold text-amber-500">{totals.unassigned}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="bg-card border-border">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <MapIcon size={18} /> Live Dispatch Map
          </CardTitle>
          <span className="text-xs text-muted-foreground">Refreshes every 30s</span>
        </CardHeader>
        <CardContent>
          {snapshot ? (
            <DispatchMap snapshot={snapshot as any} onAssign={handleAssign} />
          ) : (
            <div className="h-[640px] flex items-center justify-center text-muted-foreground text-sm">
              {loading ? 'Loading dispatch snapshot…' : 'No data'}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
