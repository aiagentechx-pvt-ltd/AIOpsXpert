'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, Calendar, FileText, ShieldCheck, AlertTriangle, ExternalLink, History } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { calibrationClient } from '@/lib/api';
import { readAnswer } from '@/lib/calibration-schedule-form';
import { CalibrationSchedule, CalibrationDashboard as DashboardData } from '@aiopsxpert/domain';
import { CalibrationDashboard } from '@/components/calibration/CalibrationDashboard';

type LoadState = 'loading' | 'ready' | 'loadFailed';

export default function CalibrationPage() {
  const { user, loading: signInLoading } = useAuth();
  const [schedules, setSchedules] = useState<CalibrationSchedule[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const router = useRouter();

  const loadPage = useCallback(async () => {
    setLoadState('loading');
    try {
      const [schedulesAnswer, dashboardAnswer] = await Promise.all([
        calibrationClient.listSchedules(),
        calibrationClient.getDashboard(),
      ]);
      setSchedules(readAnswer(schedulesAnswer) ?? []);
      setDashboard(readAnswer(dashboardAnswer) ?? null);
      setLoadState('ready');
    } catch {
      setLoadState('loadFailed');
    }
  }, []);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  useEffect(() => {
    if (!signInLoading) void loadPage();
  }, [signInLoading, user?.token, loadPage]);

  const getStatusBadge = (dueDate: Date) => {
    const now = new Date();
    const diff = new Date(dueDate).getTime() - now.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

    if (diff < 0) {
      return (
        <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20 flex items-center gap-1">
          <AlertTriangle size={12} /> Overdue
        </Badge>
      );
    }
    if (days <= 7) {
      return (
        <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 flex items-center gap-1">
          <Calendar size={12} /> Due Soon
        </Badge>
      );
    }
    return (
      <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 flex items-center gap-1">
        <ShieldCheck size={12} /> Healthy
      </Badge>
    );
  };

  return (
    <div className="page-container">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground font-heading mb-2">Calibration Management</h1>
        <p className="text-muted-foreground">Compliance tracking and ISO 17025 standard management.</p>
      </div>

      {loadState === 'loadFailed' ? (
        <div role="alert" className="space-y-4 text-sm text-foreground">
          <p>The calibration schedules could not be loaded.</p>
          <Button variant="outline" className="min-h-11" onClick={loadPage}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <CalibrationDashboard data={dashboard} loading={loadState === 'loading'} />

          <MasterViewContainer
            title="Calibration Schedules"
            onSearch={() => {}}
            onExport={() => {}}
            onAdd={() => router.push('/calibration/new')}
          >
            {(viewMode) => (
              <div className="table-wrapper glass border-border overflow-hidden">
                <Table>
                  <TableHeader className="bg-white/[0.02]">
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-foreground">Asset / Component</TableHead>
                      <TableHead className="text-foreground">Standard Reference</TableHead>
                      <TableHead className="text-foreground">Interval</TableHead>
                      <TableHead className="text-foreground">Status</TableHead>
                      <TableHead className="text-foreground">Next Due Date</TableHead>
                      <TableHead className="text-right text-foreground">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadState === 'ready' && schedules.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                          No calibration schedules yet.
                        </TableCell>
                      </TableRow>
                    )}
                    {schedules.map((schedule) => (
                      <TableRow key={schedule.id} className="border-border table-row-hover">
                        <TableCell>
                          <div>
                            <div className="text-foreground font-medium">{schedule.assetId}</div>
                            {schedule.componentId && <div className="text-xs text-muted-foreground">{schedule.componentId}</div>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <FileText size={14} className="text-primary" />
                            <span className="text-sm">{schedule.standardReference}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {schedule.intervalValue} {schedule.intervalType}
                          </span>
                        </TableCell>
                        <TableCell>{getStatusBadge(schedule.nextDueDate)}</TableCell>
                        <TableCell className="text-sm">{new Date(schedule.nextDueDate).toLocaleDateString()}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="hover:bg-primary/20 hover:text-primary text-muted-foreground"
                              onClick={() => router.push(`/calibration/records?scheduleId=${schedule.id}`)}
                              title="View History"
                            >
                              <History className="h-4 w-4" />
                            </Button>
                            <Button
                              aria-label="Change schedule"
                              variant="ghost"
                              size="icon"
                              className="hover:bg-white/10 text-muted-foreground"
                              onClick={() => router.push(`/calibration/${schedule.id}`)}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </MasterViewContainer>
        </>
      )}
    </div>
  );
}
