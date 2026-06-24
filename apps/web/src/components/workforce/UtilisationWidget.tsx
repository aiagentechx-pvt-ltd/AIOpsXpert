"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { workforceClient } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Users, UserCheck, Coffee, WifiOff, Activity } from 'lucide-react';

interface UtilisationData {
  teamUtilisationPct: number;
  assignedCount: number;
  availableCount: number;
  onBreakCount: number;
  offlineCount: number;
}

const POLL_MS = 60_000;

export function UtilisationWidget() {
  const [data, setData] = useState<UtilisationData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await workforceClient.getUtilisationMetrics();
      setData(res?.data ?? res);
    } catch {
      // silently fail — widget is supplementary
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, POLL_MS);
    return () => clearInterval(interval);
  }, [load]);

  const pct = data?.teamUtilisationPct ?? 0;
  const barColor = pct >= 70 ? '#10b981' : pct >= 40 ? '#f59e0b' : '#ef4444';

  const buckets = [
    { label: 'Assigned', count: data?.assignedCount ?? 0, icon: UserCheck, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
    { label: 'Available', count: data?.availableCount ?? 0, icon: Users, color: 'text-sky-500', bg: 'bg-sky-500/10' },
    { label: 'On Break', count: data?.onBreakCount ?? 0, icon: Coffee, color: 'text-amber-500', bg: 'bg-amber-500/10' },
    { label: 'Offline', count: data?.offlineCount ?? 0, icon: WifiOff, color: 'text-slate-500', bg: 'bg-slate-500/10' },
  ];

  if (loading) {
    return <div className="h-24 animate-pulse bg-slate-100 dark:bg-background rounded-xl border border-slate-200 dark:border-border mb-6" />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
      {/* Main Utilisation Gauge Card (Spans 2 columns) */}
      <Card className="lg:col-span-2 bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none transition-all hover:shadow-md">
        <CardContent className="p-4 flex flex-col justify-center h-full">
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                <Activity size={16} />
              </div>
              <span className="text-sm font-semibold text-slate-900 dark:text-white font-heading">Team Utilisation</span>
            </div>
            <span className="text-xl font-bold text-slate-900 dark:text-white">{pct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden mb-2">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${pct}%`, backgroundColor: barColor }}
            />
          </div>
          <p className="text-[10px] text-slate-500 dark:text-muted-foreground truncate">
            {pct >= 70 ? 'Healthy load — technicians are active'
              : pct >= 40 ? 'Moderate capacity available'
              : 'Low — many technicians idle'}
          </p>
        </CardContent>
      </Card>

      {/* Metric Cards (1 column each) */}
      {buckets.map(({ label, count, icon: Icon, color, bg }) => (
        <Card key={label} className="bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none transition-all hover:shadow-md">
          <CardContent className="p-4 flex flex-col justify-center h-full">
            <div className="flex items-center justify-between">
              <div className={`p-2 rounded-lg ${bg} ${color}`}>
                <Icon size={18} />
              </div>
              <span className="text-2xl font-bold text-slate-900 dark:text-white">{count}</span>
            </div>
            <div className="mt-2">
              <span className="text-xs font-medium text-slate-500 dark:text-muted-foreground">{label}</span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
