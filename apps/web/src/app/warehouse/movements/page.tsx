"use client";

import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRightLeft,
  ArrowUpFromLine,
  CalendarDays,
  Factory,
  Filter,
  MoveRight,
  PackageOpen,
  RefreshCw,
  Trash2,
  Truck,
  Undo2,
} from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RecordMovementDialog } from '@/components/warehouse/RecordMovementDialog';
import { ReceiveStockDialog } from '@/components/warehouse/ReceiveStockDialog';
import { warehouseClient } from '@/lib/api';

interface Movement {
  id: string;
  movementType: string;
  materialName?: string;
  materialCode?: string;
  quantity: number;
  uom?: string;
  fromLocationCode?: string;
  toLocationCode?: string;
  reason?: string;
  reference?: string;
  occurredAt: string;
}

/** Full StockMovementType vocabulary (ADR-0038/0047). */
const TYPE_META: Record<string, { label: string; badge: string; icon: React.FC<any> }> = {
  receipt:    { label: 'Receipt',    badge: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400', icon: ArrowDownToLine },
  putaway:    { label: 'Putaway',    badge: 'border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400', icon: PackageOpen },
  pick:       { label: 'Pick',       badge: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400', icon: ArrowUpFromLine },
  consume:    { label: 'Consume',    badge: 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400', icon: MoveRight },
  produce:    { label: 'Produce',    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', icon: Factory },
  transfer:   { label: 'Transfer',   badge: 'border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400', icon: ArrowRightLeft },
  adjustment: { label: 'Adjustment', badge: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400', icon: RefreshCw },
  dispatch:   { label: 'Dispatch',   badge: 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400', icon: Truck },
  return:     { label: 'Return',     badge: 'border-lime-500/30 bg-lime-500/10 text-lime-600 dark:text-lime-400', icon: Undo2 },
  scrap:      { label: 'Scrap',      badge: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400', icon: Trash2 },
};

const typeMeta = (type: string) => TYPE_META[type] ?? TYPE_META['transfer'];

const ALL_TYPES = Object.keys(TYPE_META);

export default function MovementsPage() {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [filtered, setFiltered] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [movRes, matRes, locRes] = await Promise.all([
        warehouseClient.listMovements().catch(() => []),
        warehouseClient.listMaterials().catch(() => []),
        warehouseClient.listLocations().catch(() => []),
      ]);
      const movArr = Array.isArray(movRes) ? movRes : (movRes as any)?.data ?? [];
      const matArr = Array.isArray(matRes) ? matRes : (matRes as any)?.data ?? [];
      const locArr = Array.isArray(locRes) ? locRes : (locRes as any)?.data ?? [];
      const materialById = new Map<string, any>(matArr.map((m: any) => [m.id, m]));
      const locationById = new Map<string, any>(locArr.map((l: any) => [l.id, l]));

      const arr: Movement[] = movArr.map((m: any) => {
        const material = materialById.get(m.materialId);
        return {
          id: m.id,
          movementType: m.movementType,
          materialName: material?.name,
          materialCode: material?.materialCode,
          quantity: Number(m.quantity ?? 0),
          uom: material?.baseUnitOfMeasure,
          fromLocationCode: locationById.get(m.fromLocationId)?.code,
          toLocationCode: locationById.get(m.toLocationId)?.code,
          reason: m.reason,
          reference: m.referenceType && m.referenceId ? `${m.referenceType}:${m.referenceId}` : undefined,
          occurredAt: m.occurredAt ?? m.createdAt,
        };
      });
      setMovements(arr);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    let result = movements;
    if (typeFilter) result = result.filter((m) => m.movementType === typeFilter);
    if (search) {
      const lower = search.toLowerCase();
      result = result.filter(
        (m) => m.materialName?.toLowerCase().includes(lower)
          || m.materialCode?.toLowerCase().includes(lower)
          || m.reason?.toLowerCase().includes(lower)
          || m.reference?.toLowerCase().includes(lower)
          || m.fromLocationCode?.toLowerCase().includes(lower)
          || m.toLocationCode?.toLowerCase().includes(lower)
      );
    }
    setFiltered(result);
  }, [movements, search, typeFilter]);

  // Movement type counts for summary chips
  const typeCounts = ALL_TYPES.map((t) => ({
    type: t,
    count: movements.filter((m) => m.movementType === t).length,
    ...typeMeta(t),
  }));

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Movements</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Full stock movement ledger — receipts, issues, transfers</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setReceiveOpen(true)}>
            <ArrowDownToLine className="mr-2 h-4 w-4" />
            Receive
          </Button>
          <Button size="sm" onClick={() => setMoveOpen(true)} className="bg-primary text-primary-foreground hover:bg-primary/90">
            <ArrowRightLeft className="mr-2 h-4 w-4" />
            Record Movement
          </Button>
        </div>
      </div>

      {/* Type summary chips */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={typeFilter === '' ? 'default' : 'outline'}
          size="sm"
          className="h-7 text-xs rounded-full"
          onClick={() => setTypeFilter('')}
        >
          All ({movements.length})
        </Button>
        {typeCounts.filter((tc) => tc.count > 0).map(({ type, label, badge, icon: Icon, count }) => (
          <Button
            key={type}
            variant={typeFilter === type ? 'default' : 'outline'}
            size="sm"
            className={`h-7 text-xs rounded-full ${typeFilter === type ? '' : badge}`}
            onClick={() => setTypeFilter(typeFilter === type ? '' : type)}
          >
            <Icon className="mr-1 h-3 w-3" />
            {label} ({count})
          </Button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by material, reason, reference, location…"
          className="pl-10 border-border bg-background text-foreground focus-visible:ring-ring"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border border-border">
          <ArrowRightLeft className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No movements found.</p>
          <p className="text-xs text-muted-foreground mt-1">
            {search || typeFilter ? 'Try clearing your filters.' : 'Record the first stock movement to get started.'}
          </p>
          {!search && !typeFilter && (
            <div className="flex gap-2 mt-4">
              <Button variant="outline" size="sm" onClick={() => setReceiveOpen(true)}>
                <ArrowDownToLine className="mr-2 h-3 w-3" /> Receive Stock
              </Button>
              <Button variant="outline" size="sm" onClick={() => setMoveOpen(true)}>
                <ArrowRightLeft className="mr-2 h-3 w-3" /> Record Movement
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-foreground font-semibold">Type</TableHead>
                <TableHead className="text-foreground font-semibold">Material</TableHead>
                <TableHead className="text-foreground font-semibold">Quantity</TableHead>
                <TableHead className="text-foreground font-semibold">From → To</TableHead>
                <TableHead className="text-foreground font-semibold">Reason / Ref</TableHead>
                <TableHead className="text-foreground font-semibold">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((m) => {
                const { label, badge, icon: TypeIcon } = typeMeta(m.movementType);
                return (
                  <TableRow key={m.id} className="border-border hover:bg-muted/30 transition-colors">
                    <TableCell>
                      <Badge variant="outline" className={`${badge} text-[10px] uppercase flex items-center gap-1 w-fit`}>
                        <TypeIcon className="h-3 w-3" />
                        {label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{m.materialName ?? 'Unknown'}</p>
                        <p className="text-xs font-mono text-muted-foreground">{m.materialCode}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-semibold text-foreground">
                        {m.quantity.toLocaleString()} {m.uom ?? ''}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="text-[10px] font-mono">
                          {m.fromLocationCode ?? '—'}
                        </Badge>
                        <ArrowRightLeft className="h-3 w-3 shrink-0 text-muted-foreground/50" />
                        <Badge variant="secondary" className="text-[10px] font-mono">
                          {m.toLocationCode ?? '—'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-muted-foreground">
                        {m.reason ?? m.reference ?? '—'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarDays className="h-3 w-3 shrink-0" />
                        {new Date(m.occurredAt).toLocaleDateString()}
                        <span className="text-muted-foreground/60">
                          {new Date(m.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <RecordMovementDialog open={moveOpen} onClose={() => setMoveOpen(false)} onSaved={loadData} />
      <ReceiveStockDialog open={receiveOpen} onClose={() => setReceiveOpen(false)} onSaved={loadData} />
    </div>
  );
}
