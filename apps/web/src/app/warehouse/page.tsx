"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownToLine,
  ArrowRightLeft,
  BarChart2,
  Box,
  ChevronRight,
  MapPin,
  MoveRight,
  PackageCheck,
  PackageSearch,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  Warehouse,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { warehouseClient } from '@/lib/api';
import { ROUTES } from '@/constants/routes';
import { ReceiveStockDialog } from '@/components/warehouse/ReceiveStockDialog';
import { RecordMovementDialog } from '@/components/warehouse/RecordMovementDialog';

interface DashboardKpis {
  totalSkus: number;
  totalLocations: number;
  movementsToday: number;
  openLots: number;
  qualityHolds: number;
  lowStockAlerts: number;
}

interface RecentMovement {
  id: string;
  type: string;
  materialName: string;
  quantity: number;
  uom: string;
  toLocation: string;
  occurredAt: string;
}

/** Lowercase StockMovementType vocabulary (ADR-0038/0047). */
const MOVEMENT_TYPE_STYLES: Record<string, string> = {
  receipt:    'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
  putaway:    'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20',
  pick:       'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
  consume:    'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20',
  produce:    'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  transfer:   'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  adjustment: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  dispatch:   'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
  return:     'bg-lime-500/10 text-lime-600 dark:text-lime-400 border-lime-500/20',
  scrap:      'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
};

/** Lots are fetched per material; cap keeps the page responsive at pilot scale. */
const MATERIAL_FETCH_CAP = 25;

export default function WarehouseDashboardPage() {
  const [kpis, setKpis] = useState<DashboardKpis>({
    totalSkus: 0, totalLocations: 0, movementsToday: 0,
    openLots: 0, qualityHolds: 0, lowStockAlerts: 0,
  });
  const [recentMovements, setRecentMovements] = useState<RecentMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [matsRes, locsRes, movsRes] = await Promise.all([
        warehouseClient.listMaterials().catch(() => []),
        warehouseClient.listLocations().catch(() => []),
        warehouseClient.listMovements().catch(() => []),
      ]);

      const mats = Array.isArray(matsRes) ? matsRes : (matsRes as any)?.data ?? [];
      const locs = Array.isArray(locsRes) ? locsRes : (locsRes as any)?.data ?? [];
      const movs = Array.isArray(movsRes) ? movsRes : (movsRes as any)?.data ?? [];

      const materialById = new Map<string, any>(mats.map((m: any) => [m.id, m]));
      const locationById = new Map<string, any>(locs.map((l: any) => [l.id, l]));

      // Lot-derived KPIs: quality holds + low stock vs reorder point
      let openLots = 0;
      let qualityHolds = 0;
      const onHandByMaterial = new Map<string, number>();
      await Promise.all(
        mats.slice(0, MATERIAL_FETCH_CAP).map(async (m: any) => {
          const lotRes = await warehouseClient.listStockLots(m.id).catch(() => []);
          const lotArr = Array.isArray(lotRes) ? lotRes : (lotRes as any)?.data ?? [];
          lotArr.forEach((l: any) => {
            if (l.status === 'open') openLots += 1;
            if (['quarantine', 'blocked'].includes(l.qualityStatus)) qualityHolds += 1;
            if (l.status === 'open' && l.qualityStatus === 'unrestricted') {
              const available = Number(l.quantityOnHand ?? 0) - Number(l.reservedQuantity ?? 0);
              onHandByMaterial.set(m.id, (onHandByMaterial.get(m.id) ?? 0) + available);
            }
          });
        })
      );
      const lowStockAlerts = mats
        .slice(0, MATERIAL_FETCH_CAP)
        .filter((m: any) => m.reorderPoint != null && (onHandByMaterial.get(m.id) ?? 0) < Number(m.reorderPoint))
        .length;

      const today = new Date().toDateString();
      const movementsToday = movs.filter(
        (m: any) => new Date(m.occurredAt ?? m.createdAt).toDateString() === today
      ).length;

      setKpis({
        totalSkus: mats.length,
        totalLocations: locs.length,
        movementsToday,
        openLots,
        qualityHolds,
        lowStockAlerts,
      });

      setRecentMovements(
        movs.slice(0, 10).map((m: any) => {
          const material = materialById.get(m.materialId);
          return {
            id: m.id,
            type: m.movementType,
            materialName: material?.name ?? 'Unknown',
            quantity: Number(m.quantity ?? 0),
            uom: material?.baseUnitOfMeasure ?? '',
            toLocation: locationById.get(m.toLocationId)?.code ?? '—',
            occurredAt: m.occurredAt ?? m.createdAt,
          };
        })
      );
    } catch {
      // Silently degrade — page still renders with zeros
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const kpiCards = [
    { label: 'Total SKUs', value: kpis.totalSkus, icon: Box, color: 'text-primary' },
    { label: 'Locations', value: kpis.totalLocations, icon: MapPin, color: 'text-cyan-500' },
    { label: 'Movements Today', value: kpis.movementsToday, icon: ArrowRightLeft, color: 'text-violet-500' },
    { label: 'Open Lots', value: kpis.openLots, icon: PackageCheck, color: 'text-emerald-500' },
    { label: 'Quality Holds', value: kpis.qualityHolds, icon: ShieldAlert, color: 'text-rose-500' },
    { label: 'Low Stock Alerts', value: kpis.lowStockAlerts, icon: TrendingDown, color: 'text-amber-500' },
  ];

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Warehouse className="w-6 h-6 text-primary" />
            Warehouse
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Raw material &amp; finished goods management</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setMoveOpen(true)}>
            <ArrowRightLeft className="mr-2 h-4 w-4" />
            Transfer
          </Button>
          <Button size="sm" onClick={() => setReceiveOpen(true)} className="bg-primary text-primary-foreground hover:bg-primary/90">
            <ArrowDownToLine className="mr-2 h-4 w-4" />
            Receive Stock
          </Button>
        </div>
      </div>

      {/* Alert banner */}
      {(kpis.lowStockAlerts > 0 || kpis.qualityHolds > 0) && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <div className="flex-1 text-sm">
            <span className="font-semibold text-amber-600 dark:text-amber-400">Attention — </span>
            <span className="text-foreground">
              {kpis.lowStockAlerts > 0 && `${kpis.lowStockAlerts} material${kpis.lowStockAlerts !== 1 ? 's' : ''} below reorder point.`}
              {kpis.qualityHolds > 0 && ` ${kpis.qualityHolds} lot${kpis.qualityHolds !== 1 ? 's' : ''} on quality hold.`}
            </span>
          </div>
          <Link href={ROUTES.WAREHOUSE_STOCK}>
            <Button variant="ghost" size="sm" className="text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 shrink-0 h-7 text-xs">
              View stock <ChevronRight className="ml-1 h-3 w-3" />
            </Button>
          </Link>
        </div>
      )}

      {/* KPI strip — max 6 cards, ≤140px height */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="border-border bg-card">
            <CardContent className="p-4 flex flex-col gap-1 min-h-[100px] justify-between">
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

      {/* Quick navigation */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Materials', desc: 'SKU catalog & variants', href: ROUTES.WAREHOUSE_MATERIALS, icon: Box },
          { label: 'Locations', desc: 'Zones, racks & bins', href: ROUTES.WAREHOUSE_LOCATIONS, icon: MapPin },
          { label: 'Stock', desc: 'Lots, ATP & quality status', href: ROUTES.WAREHOUSE_STOCK, icon: PackageSearch },
          { label: 'Movements', desc: 'Receipts, issues & transfers', href: ROUTES.WAREHOUSE_MOVEMENTS, icon: BarChart2 },
        ].map(({ label, desc, href, icon: Icon }) => (
          <Link key={href} href={href}>
            <Card className="border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer group">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground truncate">{desc}</p>
                </div>
                <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent movements */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold text-foreground">Recent Movements</CardTitle>
          <Link href={ROUTES.WAREHOUSE_MOVEMENTS}>
            <Button variant="ghost" size="sm" className="text-xs text-primary h-7">
              View all <MoveRight className="ml-1 h-3 w-3" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : recentMovements.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ArrowRightLeft className="h-8 w-8 text-muted-foreground/40 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No movements recorded yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Receive stock or record a transfer to get started.</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setReceiveOpen(true)}>
                <ArrowDownToLine className="mr-2 h-3 w-3" /> Receive First Stock
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentMovements.map((m) => (
                <div key={m.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/40 transition-colors">
                  <Badge
                    variant="outline"
                    className={`text-[10px] uppercase font-bold shrink-0 ${MOVEMENT_TYPE_STYLES[m.type] ?? ''}`}
                  >
                    {m.type}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{m.materialName}</p>
                    <p className="text-xs text-muted-foreground">→ {m.toLocation}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-foreground">{m.quantity} {m.uom}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(m.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ReceiveStockDialog open={receiveOpen} onClose={() => setReceiveOpen(false)} onSaved={loadData} />
      <RecordMovementDialog open={moveOpen} onClose={() => setMoveOpen(false)} onSaved={loadData} />
    </div>
  );
}
