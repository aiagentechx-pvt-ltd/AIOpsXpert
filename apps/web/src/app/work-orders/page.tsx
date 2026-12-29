'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CreateWorkOrderDialog } from '@/components/work-orders/CreateWorkOrderDialog';
import { woClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ClipboardList, Clock, AlertCircle, CheckCircle2, MoreHorizontal, ChevronRight, User, Wrench } from 'lucide-react';
import { useTranslations } from 'next-intl';

export default function WorkOrderPage() {
  const [workOrders, setWorkOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams()!;
  const t = useTranslations();

  useEffect(() => {
    if (searchParams.get('create') === 'true') setCreateOpen(true);
  }, [searchParams]);

  useEffect(() => {
    const fetchWorkOrders = async () => {
      try {
        const response = await woClient.listWorkOrders();

        const mappedOrders =
          (response as any).data?.map((wo: any) => ({
            id: wo.id,
            title: wo.title || `Work Order #${wo.id.slice(0, 8)}`,
            type: wo.type,
            priority: wo.priority,
            status: wo.status,
            assetId: wo.assetId,
            dueDate: wo.dueDate || 'N/A',
            progress: 0, // In a real system, calculate from tasks
          })) || [];

        setWorkOrders(mappedOrders);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };

    fetchWorkOrders();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
        return (
          <Badge variant="outline" className="text-blue-400 border-blue-400/30 bg-blue-400/10 uppercase text-[10px]">
            Open
          </Badge>
        );
      case 'in_progress':
        return (
          <Badge variant="outline" className="text-amber-400 border-amber-400/30 bg-amber-400/10 uppercase text-[10px]">
            In Progress
          </Badge>
        );
      case 'completed':
        return (
          <Badge variant="outline" className="text-emerald-400 border-emerald-400/30 bg-emerald-400/10 uppercase text-[10px]">
            Completed
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="uppercase text-[10px]">
            {status}
          </Badge>
        );
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'critical':
        return <Badge className="bg-rose-500 text-white border-none text-[10px] uppercase">Critical</Badge>;
      case 'high':
        return <Badge className="bg-orange-500 text-white border-none text-[10px] uppercase">High</Badge>;
      default:
        return (
          <Badge variant="secondary" className="text-[10px] uppercase">
            {priority}
          </Badge>
        );
    }
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <MasterViewContainer title="Work Orders" onSearch={() => {}} onExport={() => {}} onAdd={() => setCreateOpen(true)}>
        {(viewMode) =>
          viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Work Order</TableHead>
                    <TableHead className="text-foreground">Type</TableHead>
                    <TableHead className="text-foreground">Priority</TableHead>
                    <TableHead className="text-foreground">Status</TableHead>
                    <TableHead className="text-foreground">Due Date</TableHead>
                    <TableHead className="text-right text-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workOrders.map((wo) => (
                    <TableRow
                      key={wo.id}
                      className="border-border hover:bg-muted/30 transition-colors cursor-pointer group"
                      onClick={() => router.push(`/work-orders/${wo.id}`)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                            <ClipboardList size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-foreground">{wo.title}</div>
                            <div className="text-[10px] text-muted-foreground font-mono">ID: {wo.id.slice(0, 8)}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize text-xs font-medium">{wo.type}</TableCell>
                      <TableCell>{getPriorityBadge(wo.priority)}</TableCell>
                      <TableCell>{getStatusBadge(wo.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock size={12} />
                          {wo.dueDate}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {workOrders.map((wo) => (
                <Card key={wo.id} className="glass border-border hover:border-primary/50 transition-all group overflow-hidden">
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start">
                      <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                        <ClipboardList size={20} />
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {getStatusBadge(wo.status)}
                        {getPriorityBadge(wo.priority)}
                      </div>
                    </div>
                    <div className="mt-4">
                      <CardTitle className="text-lg font-bold font-heading line-clamp-1">{wo.title}</CardTitle>
                      <CardDescription className="text-[10px] font-mono uppercase tracking-tighter">
                        ID: {wo.id.slice(0, 12)}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 py-3 border-y border-border/50">
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Asset ID</p>
                        <p className="text-xs font-bold truncate">{wo.assetId || 'Unassigned'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Due Date</p>
                        <p className="text-xs font-bold">{wo.dueDate}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="flex -space-x-2">
                        {(wo.assignees ?? []).slice(0, 3).map((a: any, i: number) => (
                          <div
                            key={i}
                            className="w-6 h-6 rounded-full border-2 border-background bg-muted flex items-center justify-center overflow-hidden"
                          >
                            <User size={12} className="text-muted-foreground" />
                          </div>
                        ))}
                        {(wo.assignees ?? []).length === 0 && <span className="text-xs text-muted-foreground">Unassigned</span>}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-[10px] uppercase font-bold text-primary hover:text-primary hover:bg-primary/10"
                        onClick={() => router.push(`/work-orders/${wo.id}`)}
                      >
                        View Details <ChevronRight size={14} className="ml-1" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        }
      </MasterViewContainer>

      <CreateWorkOrderDialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          router.replace('/work-orders');
        }}
        onSaved={() => {
          router.replace('/work-orders');
        }}
      />
    </div>
  );
}
