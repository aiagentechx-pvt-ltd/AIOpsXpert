'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CreatePmScheduleDialog } from '@/components/preventive-maintenance/CreatePmScheduleDialog';
import { useAuth } from '@/context/AuthContext';
import { pmClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, Calendar, Clock, CheckCircle2, Play, AlertCircle } from 'lucide-react';

type LoadState = 'loading' | 'ready' | 'loadFailed';

export default function PmMasterPage() {
  const { user, loading: signInLoading } = useAuth();
  const [schedules, setSchedules] = useState<any[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [createOpen, setCreateOpen] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams()!;

  useEffect(() => {
    if (searchParams.get('create') === 'true') setCreateOpen(true);
  }, [searchParams]);

  const loadPage = useCallback(async () => {
    setLoadState('loading');
    try {
      const data = await pmClient.listSchedules();
      setSchedules(Array.isArray(data) ? data : ((data as any)?.data ?? []));
      setLoadState('ready');
    } catch {
      setLoadState('loadFailed');
    }
  }, []);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  // A new token can belong to someone with other access, so it loads the page again.
  useEffect(() => {
    if (!signInLoading) void loadPage();
  }, [signInLoading, user?.token, loadPage]);

  const getStatusBadge = (nextDue: string) => {
    const dueDate = new Date(nextDue);
    const now = new Date();
    const diffDays = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 3600 * 24));

    if (diffDays < 0) return <Badge className="bg-red-500/10 text-red-500 border-red-500/20">Overdue</Badge>;
    if (diffDays <= 3) return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20">Due Soon</Badge>;
    return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Scheduled</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'critical':
        return <Badge className="bg-red-600 text-white hover:bg-red-600">Critical</Badge>;
      case 'high':
        return <Badge variant="destructive">High</Badge>;
      case 'medium':
        return <Badge className="bg-amber-600">Medium</Badge>;
      default:
        return <Badge variant="secondary">Low</Badge>;
    }
  };

  return (
    <div className="page-container">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white font-heading">Preventive Maintenance</h1>
          <p className="text-muted-foreground">Manage your recurring maintenance schedules and tasks.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="glass" onClick={() => router.push('/preventive-maintenance/calendar')}>
            <Calendar className="mr-2 h-4 w-4" /> Calendar View
          </Button>
          <Button onClick={() => setCreateOpen(true)}>+ Add Schedule</Button>
        </div>
      </div>

      <MasterViewContainer title="" onSearch={() => {}} onExport={() => {}}>
        {(viewMode) => {
          if (loadState === 'loading') {
            return (
              <p role="status" className="py-12 text-center text-sm text-foreground">
                Loading schedules…
              </p>
            );
          }
          if (loadState === 'loadFailed') {
            return (
              <div role="alert" className="space-y-4 py-12 text-center text-sm text-foreground">
                <p>The maintenance schedules could not be loaded.</p>
                <Button variant="outline" className="min-h-11 text-foreground" onClick={loadPage}>
                  Try again
                </Button>
              </div>
            );
          }
          if (schedules.length === 0) {
            return (
              <p role="status" className="py-12 text-center text-sm text-foreground">
                No maintenance schedules yet. Click <strong>Add Schedule</strong> to create the first one.
              </p>
            );
          }
          return viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-white/[0.02]">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-white">Asset & Template</TableHead>
                    <TableHead className="text-white">Frequency</TableHead>
                    <TableHead className="text-white">Status</TableHead>
                    <TableHead className="text-white">Next Due Date</TableHead>
                    <TableHead className="text-white">Auto-Schedule</TableHead>
                    <TableHead className="text-right text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedules.map((pm) => (
                    <TableRow key={pm.id} className="border-border table-row-hover">
                      <TableCell>
                        <div>
                          <div className="text-white font-medium">{pm.assetName}</div>
                          <div className="text-xs text-muted-foreground">{pm.templateName}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-primary" />
                          <span>
                            Every {pm.intervalValue} {pm.intervalType}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(pm.nextDue)}</TableCell>
                      <TableCell className="text-white">{new Date(pm.nextDue).toLocaleDateString()}</TableCell>
                      <TableCell>
                        {pm.autoSchedule ? (
                          <div className="flex items-center gap-1 text-emerald-500">
                            <CheckCircle2 size={14} /> <span className="text-xs">Enabled</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <AlertCircle size={14} /> <span className="text-xs">Manual</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="hover:bg-primary/20 text-primary"
                            title="Generate Work Order"
                          >
                            <Play className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="hover:bg-white/10 text-muted-foreground">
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
              {schedules.map((pm) => (
                <Card key={pm.id} className="glass border-border hover:border-primary/50 transition-all group">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-lg font-bold text-white font-heading">{pm.assetName}</CardTitle>
                    {getStatusBadge(pm.nextDue)}
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="text-sm text-primary mb-2 font-medium">{pm.templateName}</div>
                    <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                      <div className="flex justify-between">
                        <span>Frequency:</span>
                        <span className="text-white">Every {pm.intervalValue} days</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Next Due:</span>
                        <span className="text-white font-semibold">{new Date(pm.nextDue).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between items-center mt-2">
                        <span>Auto-Schedule:</span>
                        {pm.autoSchedule ? (
                          <Badge variant="outline" className="text-[10px] h-5 border-emerald-500/50 text-emerald-400">
                            Cron Enabled
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] h-5 border-white/20">
                            Manual Trigger
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-4 border-t border-border flex justify-between items-center">
                    <Button variant="ghost" className="text-primary hover:bg-primary/10 h-8 px-3 text-xs">
                      Edit Schedule
                    </Button>
                    <Button size="sm" className="h-8 px-3 text-xs gap-2">
                      <Play size={12} /> Generate WO
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          );
        }}
      </MasterViewContainer>

      <CreatePmScheduleDialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          router.replace('/preventive-maintenance');
        }}
        onSaved={() => {
          router.replace('/preventive-maintenance');
        }}
      />
    </div>
  );
}
