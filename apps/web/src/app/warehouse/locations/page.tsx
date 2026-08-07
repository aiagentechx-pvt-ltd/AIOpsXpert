"use client";

import React, { useEffect, useState } from 'react';
import { MapPin, QrCode } from 'lucide-react';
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
  topologyNodeId: string;
  code: string;
  name: string;
  capacityUnits?: number;
  locationTagType?: string;
  locationTagValue?: string;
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
      (l) => l.code.toLowerCase().includes(lower)
        || l.name.toLowerCase().includes(lower)
    ));
  };

  const tagBadge = (loc: Location) =>
    loc.locationTagType ? (
      <Badge variant="outline" className="border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-[10px] uppercase flex items-center gap-1 w-fit">
        <QrCode className="h-3 w-3" />
        {loc.locationTagType}
      </Badge>
    ) : (
      <span className="text-muted-foreground text-xs">—</span>
    );

  const statusBadge = (loc: Location) => (
    <Badge
      variant="outline"
      className={loc.isActive !== false
        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] uppercase'
        : 'border-muted text-muted-foreground text-[10px] uppercase'}
    >
      {loc.isActive !== false ? 'Active' : 'Inactive'}
    </Badge>
  );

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
              <p className="text-xs text-muted-foreground mt-1">Add warehouse zones, racks, and bins.</p>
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
                    <TableHead className="text-foreground font-semibold">Name</TableHead>
                    <TableHead className="text-foreground font-semibold">Capacity</TableHead>
                    <TableHead className="text-foreground font-semibold">Scan Tag</TableHead>
                    <TableHead className="text-foreground font-semibold">Status</TableHead>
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
                          <span className="text-sm font-semibold font-mono text-foreground">{loc.code}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-foreground">{loc.name}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-foreground">
                          {loc.capacityUnits != null ? `${loc.capacityUnits} units` : '—'}
                        </span>
                      </TableCell>
                      <TableCell>{tagBadge(loc)}</TableCell>
                      <TableCell>{statusBadge(loc)}</TableCell>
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
                      <CardTitle className="text-sm font-bold font-mono text-foreground">{loc.code}</CardTitle>
                      <p className="text-xs text-muted-foreground truncate">{loc.name}</p>
                    </div>
                    {statusBadge(loc)}
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border">
                      {tagBadge(loc)}
                      {loc.capacityUnits != null && (
                        <Badge variant="outline" className="text-xs ml-auto">Cap: {loc.capacityUnits}</Badge>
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
