'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CreateWorkOrderDialog } from '@/components/work-orders/CreateWorkOrderDialog';
import { useAuth } from '@/context/AuthContext';
import { siteClient, woClient } from '@/lib/api';
import { loadWorkOrderRows, type WorkOrderRow } from '@/lib/work-order-rows';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ClipboardList, Clock, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

type LoadState = 'loading' | 'ready' | 'loadFailed' | 'retrying';

export default function WorkOrderPage() {
  const [workOrders, setWorkOrders] = useState<WorkOrderRow[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  /** Raised to load the list again. */
  const [loadCount, setLoadCount] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams()!;
  const { user, loading: signInLoading } = useAuth();
  const t = useTranslations('workOrderForm');
  const tCommon = useTranslations('common');

  useEffect(() => {
    if (searchParams.get('create') === 'true') setCreateOpen(true);
  }, [searchParams]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  useEffect(() => {
    if (signInLoading) return;
    // A later load replaces this one, so its answer no longer counts.
    let isReplaced = false;
    const loadList = async () => {
      try {
        const rows = await loadWorkOrderRows(woClient.listWorkOrders(), siteClient.listSites());
        if (isReplaced) return;
        setWorkOrders(rows);
        setLoadState('ready');
      } catch {
        if (!isReplaced) setLoadState('loadFailed');
      }
    };
    void loadList();
    return () => {
      isReplaced = true;
    };
  }, [signInLoading, user?.token, loadCount]);

  const loadAgain = () => setLoadCount((count) => count + 1);

  const retry = () => {
    if (loadState === 'retrying') return;
    setLoadState('retrying');
    loadAgain();
  };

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
        {(viewMode) => {
          if (loadState === 'loading') {
            return (
              <p role="status" className="text-sm text-muted-foreground">
                {tCommon('loading')}
              </p>
            );
          }
          // The button stays while retrying, so that it keeps the keyboard focus.
          if (loadState === 'loadFailed' || loadState === 'retrying') {
            return (
              <div role="alert" className="space-y-4 text-sm text-foreground">
                <p>{loadState === 'retrying' ? tCommon('loading') : t('listFailed')}</p>
                <Button
                  variant="outline"
                  className="min-h-11 aria-disabled:opacity-50"
                  aria-disabled={loadState === 'retrying'}
                  onClick={retry}
                >
                  {t('retry')}
                </Button>
              </div>
            );
          }
          if (workOrders.length === 0) return <p className="text-sm text-foreground">{t('listEmpty')}</p>;
          // "N/A" and "Unassigned" are fixed texts: the list's answer has no due date, asset or assignee.
          return viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Work Order</TableHead>
                    <TableHead className="text-foreground">{t('type')}</TableHead>
                    <TableHead className="text-foreground">{t('site')}</TableHead>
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
                      <TableCell className="text-xs font-medium">{t(`types.${wo.type}`)}</TableCell>
                      <TableCell className="text-xs font-medium">{wo.siteName ?? t('siteUnknown')}</TableCell>
                      <TableCell>{getPriorityBadge(wo.priority)}</TableCell>
                      <TableCell>{getStatusBadge(wo.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock size={12} />
                          N/A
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
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">{t('type')}</p>
                        <p className="text-xs font-bold">{t(`types.${wo.type}`)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">{t('site')}</p>
                        <p className="text-xs font-bold">{wo.siteName ?? t('siteUnknown')}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Asset ID</p>
                        <p className="text-xs font-bold truncate">Unassigned</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Due Date</p>
                        <p className="text-xs font-bold">N/A</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-xs text-muted-foreground">Unassigned</span>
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
          );
        }}
      </MasterViewContainer>

      <CreateWorkOrderDialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          router.replace('/work-orders');
        }}
        onSaved={() => {
          router.replace('/work-orders');
          loadAgain();
        }}
      />
    </div>
  );
}
