"use client";

import React, { useEffect, useState } from 'react';
import { MapPin, Pencil } from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { LocationDialog } from '@/components/warehouse/LocationDialog';
import { warehouseClient } from '@/lib/api';

interface Location {
  id: string;
  locationCode: string;
  zone?: string;
  aisle?: string;
  rack?: string;
  bin?: string;
  description?: string;
  maxCapacity?: number;
  isActive: boolean;
}

export default function LocationsPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [filtered, setFiltered] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const locs = await warehouseClient.listLocations().catch(() => []);
      const arr: Location[] = Array.isArray(locs) ? locs : (locs as any)?.data ?? [];
      setLocations(arr);
      setFiltered(arr);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleSearch = (term: string) => {
    if (!term) { setFiltered(locations); return; }
    const lower = term.toLowerCase();
    setFiltered(locations.filter(
      (l) => l.locationCode.toLowerCase().includes(lower)
        || l.zone?.toLowerCase().includes(lower)
        || l.aisle?.toLowerCase().includes(lower)
    ));
  };

  const addressBadge = (loc: Location) => {
    const parts = [loc.zone, loc.aisle, loc.rack, loc.bin].filter(Boolean);
    return parts.length > 0 ? (
      <div className="flex gap-1 flex-wrap">
        {parts.map((p) => (
          <Badge key={p} variant="secondary" className="text-[10px] font-mono">{p}</Badge>
        ))}
      </div>
    ) : <span className="text-muted-foreground text-xs">—</span>;
  };

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">
      <MasterViewContainer
        title="Locations"
        onSearch={handleSearch}
        onAdd={() => setDialogOpen(true)}
        onExport={() => {}}
      >
        {(viewMode) =>
          loading ? (
            <div className="space-y-3 p-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <MapPin className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No locations configured yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Add warehouse zones, aisles, racks, and bins.</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setDialogOpen(true)}>
                Add First Location
              </Button>
            </div>
          ) : viewMode === 'table' ? (
            <div className="rounded-xl border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-foreground font-semibold">Location Code</TableHead>
                    <TableHead className="text-foreground font-semibold">Address</TableHead>
                    <TableHead className="text-foreground font-semibold">Capacity</TableHead>
                    <TableHead className="text-foreground font-semibold">Status</TableHead>
                    <TableHead className="text-right text-foreground font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((loc) => (
                    <TableRow key={loc.id} className="border-border hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center shrink-0">
                            <MapPin className="h-4 w-4 text-cyan-500" />
                          </div>
                          <span className="text-sm font-semibold font-mono text-foreground">{loc.locationCode}</span>
                        </div>
                      </TableCell>
                      <TableCell>{addressBadge(loc)}</TableCell>
                      <TableCell>
                        <span className="text-sm text-foreground">
                          {loc.maxCapacity != null ? `${loc.maxCapacity} units` : '—'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={loc.isActive !== false
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] uppercase'
                            : 'border-muted text-muted-foreground text-[10px] uppercase'}
                        >
                          {loc.isActive !== false ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" aria-label="Edit location" disabled>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((loc) => (
                <Card key={loc.id} className="border-border bg-card hover:border-primary/40 hover:scale-[1.02] transition-all">
                  <CardHeader className="pb-2 flex flex-row items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-cyan-500/10 flex items-center justify-center shrink-0">
                      <MapPin className="h-4 w-4 text-cyan-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-sm font-bold font-mono text-foreground">{loc.locationCode}</CardTitle>
                      {loc.description && (
                        <p className="text-xs text-muted-foreground truncate">{loc.description}</p>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={loc.isActive !== false
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] uppercase shrink-0'
                        : 'border-muted text-muted-foreground text-[10px] uppercase shrink-0'}
                    >
                      {loc.isActive !== false ? 'Active' : 'Inactive'}
                    </Badge>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border">
                      {[loc.zone, loc.aisle, loc.rack, loc.bin].filter(Boolean).map((p) => (
                        <Badge key={p} variant="secondary" className="text-xs font-mono">{p}</Badge>
                      ))}
                      {loc.maxCapacity != null && (
                        <Badge variant="outline" className="text-xs ml-auto">Cap: {loc.maxCapacity}</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        }
      </MasterViewContainer>

      <LocationDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={loadData}
      />
    </div>
  );
}
