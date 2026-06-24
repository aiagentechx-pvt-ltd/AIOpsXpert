'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Truck, MapPin, ShieldCheck, ShieldAlert, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fieldServiceClient } from '@/lib/api';

interface TravelLog {
  id: string;
  userId: string;
  startCoords?: { lat: number; lng: number; accuracy?: number };
  endCoords?: { lat: number; lng: number; accuracy?: number };
  startedAt?: string;
  arrivedAt?: string;
  distanceKm?: number;
  isGeofenceVerified?: boolean;
  notes?: string;
}

export function TravelLogPanel({ workOrderId }: { workOrderId: string }) {
  const [logs, setLogs] = useState<TravelLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fieldServiceClient.getTravelLogs(workOrderId);
      setLogs((data as any)?.data ?? data as TravelLog[]);
    } catch (err: any) {
      setError(err?.message ?? String(err));
    } finally {
      setLoading(false);
    }
  }, [workOrderId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Card className="glass border-border">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Truck size={18} className="text-primary" />
          <CardTitle className="text-lg text-white">Travel & GPS Trail</CardTitle>
        </div>
        <Button variant="ghost" size="icon" className="hover:bg-white/10" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </Button>
      </CardHeader>
      <CardContent className="p-6">
        {loading && logs.length === 0 && <p className="text-sm text-slate-400">Loading travel history…</p>}
        {error && <p className="text-sm text-rose-400">Could not load travel logs: {error}</p>}
        {!loading && !error && logs.length === 0 && (
          <p className="text-sm text-slate-400">
            No travel recorded yet. Trips start when a technician posts to{' '}
            <code className="rounded bg-background px-1 text-[11px]">/field-service/start-travel</code> from the mobile app.
          </p>
        )}
        <ul className="space-y-3">
          {(Array.isArray(logs) ? logs : (logs?.data && Array.isArray(logs.data) ? logs.data : [])).map((log) => (
            <li key={log.id} className="rounded-lg border border-border bg-white/[0.02] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-400">{log.id.slice(0, 8)}</span>
                {log.isGeofenceVerified ? (
                  <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 gap-1">
                    <ShieldCheck size={12} /> Geofence verified
                  </Badge>
                ) : (
                  <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 gap-1">
                    <ShieldAlert size={12} /> In transit
                  </Badge>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-3 text-[11px]">
                <div>
                  <p className="text-slate-500 uppercase tracking-wide">Technician</p>
                  <p className="text-white font-medium truncate">{log.userId}</p>
                </div>
                <div>
                  <p className="text-slate-500 uppercase tracking-wide">Started</p>
                  <p className="text-white">{log.startedAt ? new Date(log.startedAt).toLocaleString() : '—'}</p>
                </div>
                <div>
                  <p className="text-slate-500 uppercase tracking-wide">Arrived</p>
                  <p className="text-white">{log.arrivedAt ? new Date(log.arrivedAt).toLocaleString() : '—'}</p>
                </div>
                <div>
                  <p className="text-slate-500 uppercase tracking-wide">Distance</p>
                  <p className="text-white">{log.distanceKm !== undefined ? `${log.distanceKm.toFixed(2)} km` : '—'}</p>
                </div>
              </div>
              {(log.startCoords || log.endCoords) && (
                <div className="mt-2 flex flex-col md:flex-row md:items-center gap-2 text-[11px] text-slate-400">
                  {log.startCoords && (
                    <span className="flex items-center gap-1">
                      <MapPin size={12} className="text-emerald-500" />
                      Start {log.startCoords.lat.toFixed(5)}, {log.startCoords.lng.toFixed(5)}
                    </span>
                  )}
                  {log.endCoords && (
                    <span className="flex items-center gap-1">
                      <MapPin size={12} className="text-blue-500" />
                      End {log.endCoords.lat.toFixed(5)}, {log.endCoords.lng.toFixed(5)}
                      {log.endCoords.accuracy !== undefined && (
                        <span className="text-slate-500"> · ±{log.endCoords.accuracy}m</span>
                      )}
                    </span>
                  )}
                </div>
              )}
              {log.notes && <p className="mt-2 text-[11px] italic text-slate-400">{log.notes}</p>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
