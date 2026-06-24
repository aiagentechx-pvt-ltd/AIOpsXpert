"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { inventoryClient } from '@/lib/api';
import { PartModal } from '@/components/inventory/PartModal';
import { ArrowUpRight, Package, MoreHorizontal } from 'lucide-react';

export default function InventoryMasterPage() {
  const [parts, setParts] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<any>(null);
  const router = useRouter();

  const loadData = async () => {
    try {
      setLoading(true);
      setFetchError('');
      const [partsRes, metricsRes] = await Promise.all([
        inventoryClient.listParts(),
        inventoryClient.getMetrics()
      ]);
      setParts((partsRes as any)?.data ?? partsRes);
      setMetrics((metricsRes as any)?.data ?? metricsRes);
    } catch {
      setFetchError('Unable to load inventory data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getStockBadge = (current: number, min: number) => {
    if (current <= 0) return <Badge variant="destructive">Out of Stock</Badge>;
    if (current <= min) return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20">Low Stock</Badge>;
    return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">In Stock</Badge>;
  };

  if (fetchError) {
    return (
      <div className="page-container flex items-center justify-center min-h-[40vh]">
        <div className="text-center space-y-3 max-w-md">
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
            <span className="text-destructive text-xl">!</span>
          </div>
          <p className="text-foreground font-medium">{fetchError}</p>
          <button onClick={loadData} className="text-sm text-primary hover:underline">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="bg-card border-border bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Total Inventory Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">
              ${(metrics?.totalValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
              <ArrowUpRight size={12} /> Live tracking
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Low Stock Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{metrics?.lowStockCount || 0} Items</div>
            <p className="text-[10px] text-muted-foreground mt-1 italic">Below minimum threshold</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Out of Stock</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${metrics?.outOfStockCount > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
              {metrics?.outOfStockCount || 0} Items
            </div>
            <p className="text-[10px] text-muted-foreground mt-1 italic">Empty bins</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Consumption (MTD)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{metrics?.consumptionMtd || 0} Units</div>
            <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
              Used in WOs
            </p>
          </CardContent>
        </Card>
      </div>

      <MasterViewContainer
        title="Spare Parts Inventory"
        onSearch={() => {}}
        onExport={() => {}}
        onAdd={() => {
          setEditingPart(null);
          setIsModalOpen(true);
        }}
      >
        {(viewMode) => (
          viewMode === 'table' ? (
            <div className="table-wrapper bg-card border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-white/[0.02]">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-white">Part Name & Number</TableHead>
                    <TableHead className="text-white">Category</TableHead>
                    <TableHead className="text-white">Current Stock</TableHead>
                    <TableHead className="text-white">Unit Cost</TableHead>
                    <TableHead className="text-white">Location</TableHead>
                    <TableHead className="text-right text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!loading && parts.length === 0 && (
                    <TableRow>
                      <td colSpan={7} className="py-16 text-center text-muted-foreground text-sm">No inventory parts found. Add your first part to get started.</td>
                    </TableRow>
                  )}
                  {(Array.isArray(parts) ? parts : (parts?.data && Array.isArray(parts.data) ? parts.data : [])).map((part) => (
                    <TableRow key={part.id} className="border-border table-row-hover">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center border border-border">
                            <Package size={16} className="text-primary" />
                          </div>
                          <div>
                            <div className="text-white font-medium">{part.name}</div>
                            <div className="text-[10px] font-mono text-muted-foreground uppercase">{part.partNumber}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{part.category}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="font-bold text-white">{part.currentStock} {part.unit}</span>
                          {getStockBadge(part.currentStock, part.minStock)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-white font-medium">${part.unitCost.toFixed(2)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">{part.location}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" className="hover:bg-primary/20 text-primary" title="Edit Part" onClick={() => {
                            setEditingPart(part);
                            setIsModalOpen(true);
                          }}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(Array.isArray(parts) ? parts : (parts?.data && Array.isArray(parts.data) ? parts.data : [])).map((part) => (
                <Card key={part.id} className="bg-card border-border hover:border-primary/50 transition-all group">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 group-hover:bg-primary group-hover:text-white transition-colors">
                        <Package size={20} />
                      </div>
                      <div>
                        <CardTitle className="text-lg font-bold text-white font-heading">{part.name}</CardTitle>
                        <CardDescription className="text-[10px] font-mono uppercase">{part.partNumber}</CardDescription>
                      </div>
                    </div>
                    {getStockBadge(part.currentStock, part.minStock)}
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                      <div>
                        <span className="text-[10px] uppercase font-bold block mb-1">Stock Level</span>
                        <span className="text-white font-bold">{part.currentStock} {part.unit}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold block mb-1">Location</span>
                        <span className="text-white">{part.location}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold block mb-1">Category</span>
                        <span className="text-white">{part.category}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-white">${part.unitCost?.toFixed(2)}</div>
                        <div className="text-[10px] text-muted-foreground">{part.unit}</div>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-2 pb-4 px-6 border-t border-border bg-white/[0.02]">
                    <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" onClick={() => {
                      setEditingPart(part);
                      setIsModalOpen(true);
                    }}>
                      Edit Part Details
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )
        )}
      </MasterViewContainer>

      <PartModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingPart(null);
        }}
        partToEdit={editingPart}
        onSaved={loadData}
      />
    </div>
  );
}
