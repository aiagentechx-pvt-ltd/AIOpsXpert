"use client";

import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  Ban,
  Package,
  PackageCheck,
  PackageX,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReceiveStockDialog } from '@/components/warehouse/ReceiveStockDialog';
import { warehouseClient } from '@/lib/api';

interface StockLot {
  id: string;
  materialId: string;
  materialName?: string;
  materialCode?: string;
  uom?: string;
  quantityOnHand: number;
  reservedQuantity: number;
  warehouseLocationId?: string;
  locationCode?: string;
  batchId?: string;
  qualityStatus: string;
  status: string;
}

interface AtpResult {
  materialId: string;
  totalAvailable: number;
  lots: { id: string; availableQuantity: number }[];
}

/** Domain QualityStatus vocabulary (ADR-0047): a lot is pickable only when `unrestricted`. */
const QUALITY_STYLES: Record<string, { label: string; badge: string; icon: React.FC<any> }> = {
  unrestricted: { label: 'Unrestricted', badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', icon: PackageCheck },
  quarantine:   { label: 'Quarantine',   badge: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400', icon: ShieldAlert },
  blocked:      { label: 'Blocked',      badge: 'border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400', icon: Ban },
  rejected:     { label: 'Rejected',     badge: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400', icon: PackageX },
};

const QUALITY_TRANSITIONS = ['unrestricted', 'quarantine', 'blocked', 'rejected'] as const;

const qStyle = (status: string) => QUALITY_STYLES[status] ?? QUALITY_STYLES['unrestricted'];

/** Lots are fetched per material; cap keeps the page responsive at pilot scale. */
const MATERIAL_FETCH_CAP = 25;

export default function StockPage() {
  const [lots, setLots] = useState<StockLot[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<StockLot[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [updatingLotId, setUpdatingLotId] = useState('');

  // ATP inline check
  const [atpMaterialId, setAtpMaterialId] = useState('');
  const [atpResult, setAtpResult] = useState<AtpResult | null>(null);
  const [atpLoading, setAtpLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [matsRes, locsRes] = await Promise.all([
        warehouseClient.listMaterials().catch(() => []),
        warehouseClient.listLocations().catch(() => []),
      ]);
      const matsArr = Array.isArray(matsRes) ? matsRes : (matsRes as any)?.data ?? [];
      const locsArr = Array.isArray(locsRes) ? locsRes : (locsRes as any)?.data ?? [];
      setMaterials(matsArr);
      const locationById = new Map<string, any>(locsArr.map((l: any) => [l.id, l]));

      const allLots: StockLot[] = [];
      await Promise.all(
        matsArr.slice(0, MATERIAL_FETCH_CAP).map(async (m: any) => {
          const lotRes = await warehouseClient.listStockLots(m.id).catch(() => []);
          const lotArr = Array.isArray(lotRes) ? lotRes : (lotRes as any)?.data ?? [];
          lotArr.forEach((l: any) => {
            allLots.push({
              id: l.id,
              materialId: m.id,
              materialName: m.name,
              materialCode: m.materialCode,
              uom: m.baseUnitOfMeasure,
              quantityOnHand: Number(l.quantityOnHand ?? 0),
              reservedQuantity: Number(l.reservedQuantity ?? 0),
              warehouseLocationId: l.warehouseLocationId,
              locationCode: locationById.get(l.warehouseLocationId)?.code,
              batchId: l.batchId,
              qualityStatus: l.qualityStatus ?? 'unrestricted',
              status: l.status ?? 'open',
            });
          });
        })
      );
      setLots(allLots);
      setFiltered(allLots);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (!searchTerm) { setFiltered(lots); return; }
    const term = searchTerm.toLowerCase();
    setFiltered(lots.filter(
      (l) => l.materialName?.toLowerCase().includes(term)
        || l.materialCode?.toLowerCase().includes(term)
        || l.batchId?.toLowerCase().includes(term)
        || l.locationCode?.toLowerCase().includes(term)
    ));
  }, [lots, searchTerm]);

  const handleQualityChange = async (lot: StockLot, next: string) => {
    if (next === lot.qualityStatus) return;
    setUpdatingLotId(lot.id);
    try {
      await warehouseClient.updateQualityStatus(lot.id, next);
      await loadData();
    } finally {
      setUpdatingLotId('');
    }
  };

  const checkAtp = async () => {
    if (!atpMaterialId) return;
    setAtpLoading(true);
    setAtpResult(null);
    try {
      const res = await warehouseClient.getAtp(atpMaterialId);
      const data = (res as any)?.data ?? res;
      setAtpResult(data as AtpResult);
    } catch {
      setAtpResult(null);
    } finally {
      setAtpLoading(false);
    }
  };

  const atpMaterial = materials.find((m) => m.id === atpMaterialId);
  const available = (l: StockLot) => l.quantityOnHand - l.reservedQuantity;

  // KPI counts
  const totalLots = lots.filter((l) => l.status === 'open').length;
  const availableQty = lots
    .filter((l) => l.qualityStatus === 'unrestricted' && l.status === 'open')
    .reduce((s, l) => s + available(l), 0);
  const quarantineCount = lots.filter((l) => l.qualityStatus === 'quarantine').length;
  const blockedCount = lots.filter((l) => ['blocked', 'rejected'].includes(l.qualityStatus)).length;

  const kpis = [
    { label: 'Open Lots', value: totalLots, icon: Package, color: 'text-primary' },
    { label: 'Available Qty', value: availableQty.toLocaleString(), icon: PackageCheck, color: 'text-emerald-500' },
    { label: 'In Quarantine', value: quarantineCount, icon: ShieldAlert, color: 'text-amber-500' },
    { label: 'Blocked / Rejected', value: blockedCount, icon: PackageX, color: 'text-rose-500' },
  ];

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Stock Overview</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Lot-level inventory with quality status and ATP</p>
        </div>
        <Button onClick={() => setReceiveOpen(true)} size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">
          <ArrowDownToLine className="mr-2 h-4 w-4" />
          Receive Stock
        </Button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="border-border bg-card">
            <CardContent className="p-4 flex flex-col gap-1 min-h-[90px] justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</span>
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
              {loading ? (
                <div className="h-7 w-16 animate-pulse rounded bg-muted" />
              ) : (
                <span className="text-2xl font-bold text-foreground">{value}</span>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ATP quick check */}
      <Card className="border-border bg-card">
        <CardContent className="p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">ATP Check — Available to Promise</p>
          <div className="flex gap-2">
            <select
              value={atpMaterialId}
              onChange={(e) => { setAtpMaterialId(e.target.value); setAtpResult(null); }}
              className="flex-1 h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Select material…</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>{m.materialCode} — {m.name}</option>
              ))}
            </select>
            <Button variant="outline" onClick={checkAtp} disabled={atpLoading || !atpMaterialId}>
              <Search className="mr-2 h-4 w-4" />
              {atpLoading ? 'Checking…' : 'Check ATP'}
            </Button>
          </div>
          {atpResult && (
            <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                Available: {atpResult.totalAvailable?.toLocaleString?.() ?? atpResult.totalAvailable} {atpMaterial?.baseUnitOfMeasure ?? ''}
              </p>
              {atpResult.lots?.length > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  Across {atpResult.lots.length} unrestricted lot{atpResult.lots.length !== 1 ? 's' : ''} (FEFO order)
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Search + table */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by material, batch, location…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 border-border bg-background text-foreground focus-visible:ring-ring"
          />
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border border-border">
            <Package className="h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">No stock lots found.</p>
            <p className="text-xs text-muted-foreground mt-1">Receive stock to create the first lot.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setReceiveOpen(true)}>
              <ArrowDownToLine className="mr-2 h-3 w-3" /> Receive Stock
            </Button>
          </div>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-foreground font-semibold">Material</TableHead>
                  <TableHead className="text-foreground font-semibold">On Hand</TableHead>
                  <TableHead className="text-foreground font-semibold">Available</TableHead>
                  <TableHead className="text-foreground font-semibold">Location</TableHead>
                  <TableHead className="text-foreground font-semibold">Batch</TableHead>
                  <TableHead className="text-foreground font-semibold">Quality Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((lot) => {
                  const { label, badge, icon: StatusIcon } = qStyle(lot.qualityStatus);
                  return (
                    <TableRow key={lot.id} className="border-border hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <Package className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-foreground">{lot.materialName ?? 'Unknown'}</p>
                            <p className="text-xs font-mono text-muted-foreground">{lot.materialCode}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-foreground">
                          {lot.quantityOnHand.toLocaleString()} {lot.uom}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-semibold text-foreground">
                          {available(lot).toLocaleString()} {lot.uom}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs font-mono">
                          {lot.locationCode ?? 'zone'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-mono text-muted-foreground" title={lot.batchId}>
                          {lot.batchId ? `${lot.batchId.slice(0, 8)}…` : '—'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={`${badge} text-[10px] uppercase flex items-center gap-1 w-fit shrink-0`}>
                            <StatusIcon className="h-3 w-3" />
                            {label}
                          </Badge>
                          <select
                            aria-label="Change quality status"
                            value={lot.qualityStatus}
                            disabled={updatingLotId === lot.id || lot.status !== 'open'}
                            onChange={(e) => handleQualityChange(lot, e.target.value)}
                            className="h-7 rounded-md border border-border bg-background px-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                          >
                            {QUALITY_TRANSITIONS.map((q) => (
                              <option key={q} value={q}>{QUALITY_STYLES[q].label}</option>
                            ))}
                          </select>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <ReceiveStockDialog open={receiveOpen} onClose={() => setReceiveOpen(false)} onSaved={loadData} />
    </div>
  );
}
