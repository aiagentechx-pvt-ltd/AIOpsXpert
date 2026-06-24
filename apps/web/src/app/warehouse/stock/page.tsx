"use client";

import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  FlaskConical,
  Package,
  PackageCheck,
  PackageX,
  Search,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ReceiveStockDialog } from '@/components/warehouse/ReceiveStockDialog';
import { warehouseClient } from '@/lib/api';

interface StockLot {
  id: string;
  materialId: string;
  materialName?: string;
  materialCode?: string;
  quantity: number;
  reservedQty?: number;
  availableQty?: number;
  uom: string;
  locationCode?: string;
  batchNumber?: string;
  expiryDate?: string;
  qualityStatus: string;
  createdAt: string;
}

interface AtpResult {
  materialId: string;
  availableQty: number;
  uom: string;
  lots: { id: string; qty: number; locationCode: string; expiryDate?: string }[];
}

const QUALITY_STYLES: Record<string, { badge: string; icon: React.FC<any> }> = {
  AVAILABLE:   { badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', icon: PackageCheck },
  QUARANTINE:  { badge: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400', icon: ShieldAlert },
  HOLD:        { badge: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400', icon: ShieldAlert },
  REJECTED:    { badge: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400', icon: PackageX },
  IN_TESTING:  { badge: 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400', icon: FlaskConical },
};

const qStyle = (status: string) => QUALITY_STYLES[status] ?? QUALITY_STYLES['AVAILABLE'];

export default function StockPage() {
  const [lots, setLots] = useState<StockLot[]>([]);
  const [filtered, setFiltered] = useState<StockLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiveOpen, setReceiveOpen] = useState(false);

  // ATP inline check
  const [atpMaterialId, setAtpMaterialId] = useState('');
  const [atpResult, setAtpResult] = useState<AtpResult | null>(null);
  const [atpLoading, setAtpLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      // Fetch lots across all materials - since API needs materialId, fetch top-level materials first
      const mats = await warehouseClient.listMaterials().catch(() => []);
      const matsArr = Array.isArray(mats) ? mats : (mats as any)?.data ?? [];
      const allLots: StockLot[] = [];
      await Promise.all(
        matsArr.slice(0, 20).map(async (m: any) => {
          const lotRes = await warehouseClient.listStockLots(m.id).catch(() => []);
          const lotArr = Array.isArray(lotRes) ? lotRes : (lotRes as any)?.data ?? [];
          lotArr.forEach((l: any) => {
            allLots.push({
              id: l.id,
              materialId: m.id,
              materialName: m.name,
              materialCode: m.materialCode,
              quantity: l.quantity ?? 0,
              reservedQty: l.reservedQty ?? 0,
              availableQty: l.availableQty ?? l.quantity ?? 0,
              uom: l.uom ?? m.baseUom ?? 'pc',
              locationCode: l.locationCode ?? l.location?.locationCode,
              batchNumber: l.batchNumber,
              expiryDate: l.expiryDate,
              qualityStatus: l.qualityStatus ?? 'AVAILABLE',
              createdAt: l.createdAt,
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

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value.toLowerCase();
    setFiltered(!term ? lots : lots.filter(
      (l) => l.materialName?.toLowerCase().includes(term)
        || l.materialCode?.toLowerCase().includes(term)
        || l.batchNumber?.toLowerCase().includes(term)
        || l.locationCode?.toLowerCase().includes(term)
    ));
  };

  const checkAtp = async () => {
    if (!atpMaterialId.trim()) return;
    setAtpLoading(true);
    setAtpResult(null);
    try {
      const res = await warehouseClient.getAtp(atpMaterialId.trim());
      setAtpResult(res as AtpResult);
    } catch {
      setAtpResult(null);
    } finally {
      setAtpLoading(false);
    }
  };

  // KPI counts
  const totalLots = lots.length;
  const availableQty = lots.filter((l) => l.qualityStatus === 'AVAILABLE').reduce((s, l) => s + (l.availableQty ?? l.quantity), 0);
  const onHold = lots.filter((l) => ['QUARANTINE', 'HOLD'].includes(l.qualityStatus)).length;
  const nearExpiry = lots.filter((l) => {
    if (!l.expiryDate) return false;
    const days = (new Date(l.expiryDate).getTime() - Date.now()) / 86400000;
    return days > 0 && days <= 30;
  }).length;

  const kpis = [
    { label: 'Active Lots', value: totalLots, icon: Package, color: 'text-primary' },
    { label: 'Available Qty', value: availableQty.toLocaleString(), icon: PackageCheck, color: 'text-emerald-500' },
    { label: 'On Hold', value: onHold, icon: ShieldAlert, color: 'text-amber-500' },
    { label: 'Near Expiry (30d)', value: nearExpiry, icon: Timer, color: 'text-rose-500' },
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
            <div className="flex-1">
              <Input
                value={atpMaterialId}
                onChange={(e) => setAtpMaterialId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && checkAtp()}
                placeholder="Enter Material ID…"
                className="border-border bg-background text-foreground focus-visible:ring-ring"
              />
            </div>
            <Button variant="outline" onClick={checkAtp} disabled={atpLoading || !atpMaterialId.trim()}>
              <Search className="mr-2 h-4 w-4" />
              {atpLoading ? 'Checking…' : 'Check ATP'}
            </Button>
          </div>
          {atpResult && (
            <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                Available: {atpResult.availableQty} {atpResult.uom}
              </p>
              {atpResult.lots?.length > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  Across {atpResult.lots.length} lot{atpResult.lots.length !== 1 ? 's' : ''}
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
            onChange={handleSearch}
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
                  <TableHead className="text-foreground font-semibold">Batch</TableHead>
                  <TableHead className="text-foreground font-semibold">Available</TableHead>
                  <TableHead className="text-foreground font-semibold">Location</TableHead>
                  <TableHead className="text-foreground font-semibold">Expiry</TableHead>
                  <TableHead className="text-foreground font-semibold">Quality Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((lot) => {
                  const { badge, icon: StatusIcon } = qStyle(lot.qualityStatus);
                  const expiringSoon = lot.expiryDate &&
                    (new Date(lot.expiryDate).getTime() - Date.now()) / 86400000 <= 30 &&
                    (new Date(lot.expiryDate).getTime() - Date.now()) / 86400000 > 0;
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
                        <span className="text-xs font-mono text-foreground">{lot.batchNumber ?? '—'}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-semibold text-foreground">
                          {(lot.availableQty ?? lot.quantity).toLocaleString()} {lot.uom}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs font-mono">
                          {lot.locationCode ?? '—'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {lot.expiryDate ? (
                          <div className={`flex items-center gap-1 text-xs ${expiringSoon ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-muted-foreground'}`}>
                            {expiringSoon && <Timer className="h-3 w-3" />}
                            {new Date(lot.expiryDate).toLocaleDateString()}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${badge} text-[10px] uppercase flex items-center gap-1 w-fit`}>
                          <StatusIcon className="h-3 w-3" />
                          {lot.qualityStatus.replace('_', ' ')}
                        </Badge>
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
