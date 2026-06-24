"use client";

import React, { useEffect, useState } from 'react';
import { Box, Package, Pencil, Tag } from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { MaterialDialog } from '@/components/warehouse/MaterialDialog';
import { warehouseClient } from '@/lib/api';

interface Material {
  id: string;
  materialCode: string;
  name: string;
  description?: string;
  categoryId?: string;
  categoryName?: string;
  baseUom: string;
  reorderPoint?: number;
  status: string;
  variantCount?: number;
}

interface Category {
  id: string;
  name: string;
}

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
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
      const catsArr: Category[] = Array.isArray(cats) ? cats : (cats as any)?.data ?? [];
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
    if (selectedCategory) result = result.filter((m) => m.categoryId === selectedCategory);
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(
        (m) => m.name.toLowerCase().includes(lower) || m.materialCode.toLowerCase().includes(lower)
      );
    }
    setFiltered(result);
  }, [materials, selectedCategory, searchTerm]);

  const openAdd = () => { setEditMaterial(null); setDialogOpen(true); };
  const openEdit = (m: Material) => { setEditMaterial(m); setDialogOpen(true); };

  const statusBadge = (status: string) => {
    const active = status === 'ACTIVE' || !status;
    return (
      <Badge
        variant="outline"
        className={active
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] uppercase'
          : 'border-muted text-muted-foreground text-[10px] uppercase'}
      >
        {active ? 'Active' : status}
      </Badge>
    );
  };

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
                    <TableHead className="text-foreground font-semibold">Base UoM</TableHead>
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
                        <span className="text-sm text-foreground">{m.categoryName ?? '—'}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs font-mono">{m.baseUom}</Badge>
                      </TableCell>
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
                      <p className="text-foreground">{m.categoryName ?? 'Uncategorized'}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase font-semibold text-muted-foreground mb-0.5">Base UoM</p>
                      <p className="text-foreground font-mono">{m.baseUom}</p>
                    </div>
                    {m.reorderPoint != null && (
                      <div>
                        <p className="text-xs uppercase font-semibold text-muted-foreground mb-0.5">Reorder At</p>
                        <p className="text-foreground">{m.reorderPoint} {m.baseUom}</p>
                      </div>
                    )}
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
