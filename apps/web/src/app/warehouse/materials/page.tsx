"use client";

import React, { useEffect, useState } from 'react';
import { Box, FlaskConical, Layers, Package, Pencil, Tag } from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { MaterialDialog, MaterialCategoryOption } from '@/components/warehouse/MaterialDialog';
import { warehouseClient } from '@/lib/api';

interface Material {
  id: string;
  materialCode: string;
  name: string;
  materialType: string;
  materialCategoryId: string;
  baseUnitOfMeasure: string;
  hasVariants: boolean;
  requiresBatch: boolean;
  reorderPoint?: number;
  status: string;
}

const TYPE_LABELS: Record<string, string> = {
  raw_material: 'Raw Material',
  wip: 'WIP',
  finished_good: 'Finished Good',
};

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [categories, setCategories] = useState<MaterialCategoryOption[]>([]);
  const [filtered, setFiltered] = useState<Material[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editMaterial, setEditMaterial] = useState<Material | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mats, cats] = await Promise.all([
        warehouseClient.listMaterials().catch(() => []),
        warehouseClient.listCategories().catch(() => []),
      ]);
      const matsArr: Material[] = Array.isArray(mats) ? mats : (mats as any)?.data ?? [];
      const catsArr: MaterialCategoryOption[] = Array.isArray(cats) ? cats : (cats as any)?.data ?? [];
      setMaterials(matsArr);
      setCategories(catsArr);
      setFiltered(matsArr);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    let result = materials;
    if (selectedCategory) result = result.filter((m) => m.materialCategoryId === selectedCategory);
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(
        (m) => m.name.toLowerCase().includes(lower) || m.materialCode.toLowerCase().includes(lower)
      );
    }
    setFiltered(result);
  }, [materials, selectedCategory, searchTerm]);

  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name;

  const openAdd = () => { setEditMaterial(null); setDialogOpen(true); };
  const openEdit = (m: Material) => { setEditMaterial(m); setDialogOpen(true); };

  const statusBadge = (status: string) => {
    const active = status === 'active';
    return (
      <Badge
        variant="outline"
        className={active
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] uppercase'
          : 'border-muted text-muted-foreground text-[10px] uppercase'}
      >
        {status || 'active'}
      </Badge>
    );
  };

  const traitBadges = (m: Material) => (
    <div className="flex gap-1">
      {m.hasVariants && (
        <Badge variant="outline" className="border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] uppercase flex items-center gap-1">
          <Layers className="h-3 w-3" /> Variants
        </Badge>
      )}
      {m.requiresBatch && (
        <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400 text-[10px] uppercase flex items-center gap-1">
          <FlaskConical className="h-3 w-3" /> Batch
        </Badge>
      )}
    </div>
  );

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">

      {/* Category filter chips */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant={selectedCategory === '' ? 'default' : 'outline'}
            size="sm"
            className="h-7 text-xs rounded-full"
            onClick={() => setSelectedCategory('')}
          >
            All
          </Button>
          {categories.map((c) => (
            <Button
              key={c.id}
              variant={selectedCategory === c.id ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs rounded-full"
              onClick={() => setSelectedCategory(c.id)}
            >
              <Tag className="mr-1 h-3 w-3" />
              {c.name}
            </Button>
          ))}
        </div>
      )}

      <MasterViewContainer
        title="Materials"
        onSearch={setSearchTerm}
        onAdd={openAdd}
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
              <Box className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No materials found.</p>
              <p className="text-xs text-muted-foreground mt-1">Add your first material to get started.</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={openAdd}>
                Add Material
              </Button>
            </div>
          ) : viewMode === 'table' ? (
            <div className="rounded-xl border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-foreground font-semibold">Material</TableHead>
                    <TableHead className="text-foreground font-semibold">Category</TableHead>
                    <TableHead className="text-foreground font-semibold">Type</TableHead>
                    <TableHead className="text-foreground font-semibold">Base UoM</TableHead>
                    <TableHead className="text-foreground font-semibold">Tracking</TableHead>
                    <TableHead className="text-foreground font-semibold">Reorder Pt.</TableHead>
                    <TableHead className="text-foreground font-semibold">Status</TableHead>
                    <TableHead className="text-right text-foreground font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((m) => (
                    <TableRow
                      key={m.id}
                      className="border-border hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => openEdit(m)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <Package className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-foreground">{m.name}</p>
                            <p className="text-xs font-mono text-muted-foreground uppercase">{m.materialCode}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-foreground">{categoryName(m.materialCategoryId) ?? '—'}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-foreground">{TYPE_LABELS[m.materialType] ?? m.materialType}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs font-mono">{m.baseUnitOfMeasure}</Badge>
                      </TableCell>
                      <TableCell>{traitBadges(m)}</TableCell>
                      <TableCell>
                        <span className="text-sm text-foreground">
                          {m.reorderPoint != null ? m.reorderPoint : '—'}
                        </span>
                      </TableCell>
                      <TableCell>{statusBadge(m.status)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Edit material"
                          onClick={(e) => { e.stopPropagation(); openEdit(m); }}
                        >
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
              {filtered.map((m) => (
                <Card
                  key={m.id}
                  className="border-border bg-card hover:border-primary/40 hover:scale-[1.02] transition-all cursor-pointer group"
                  onClick={() => openEdit(m)}
                >
                  <CardHeader className="pb-2 flex flex-row items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all shrink-0">
                      <Package className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base font-semibold text-foreground truncate">{m.name}</CardTitle>
                      <CardDescription className="text-xs font-mono uppercase">{m.materialCode}</CardDescription>
                    </div>
                    {statusBadge(m.status)}
                  </CardHeader>
                  <CardContent className="pt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div>
                      <p className="text-xs uppercase font-semibold text-muted-foreground mb-0.5">Category</p>
                      <p className="text-foreground">{categoryName(m.materialCategoryId) ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase font-semibold text-muted-foreground mb-0.5">Base UoM</p>
                      <p className="text-foreground font-mono">{m.baseUnitOfMeasure}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase font-semibold text-muted-foreground mb-0.5">Type</p>
                      <p className="text-foreground">{TYPE_LABELS[m.materialType] ?? m.materialType}</p>
                    </div>
                    {m.reorderPoint != null && (
                      <div>
                        <p className="text-xs uppercase font-semibold text-muted-foreground mb-0.5">Reorder At</p>
                        <p className="text-foreground">{m.reorderPoint} {m.baseUnitOfMeasure}</p>
                      </div>
                    )}
                    <div className="col-span-2">{traitBadges(m)}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        }
      </MasterViewContainer>

      <MaterialDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={loadData}
        editMaterial={editMaterial ?? undefined}
        categories={categories}
      />
    </div>
  );
}
