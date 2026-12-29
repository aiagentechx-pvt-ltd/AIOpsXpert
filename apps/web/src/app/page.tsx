'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  MapPin,
  Activity,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  ChevronRight,
  ArrowUpRight,
  Clock,
  User,
  Zap,
  Timer,
  RefreshCw,
  DollarSign,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { OeeDashboardWidget } from '@/components/oee/OeeDashboardWidget';
import { dashboardClient, siteClient } from '@/lib/api';
import { EscalationAlertBanner } from '@/components/escalation/EscalationAlertBanner';

import { useTranslations } from 'next-intl';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function DashboardPage() {
  const router = useRouter();
  const t = useTranslations('dashboard');
  const tc = useTranslations('common');
  const [activities, setActivities] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sites, setSites] = useState<any[]>([]);
  const [selectedSite, setSelectedSite] = useState<string>('all');

  const fetchDashboardData = useCallback(async () => {
    try {
      const [metricsRes, sitesRes] = await Promise.all([
        dashboardClient
          .getMetrics(selectedSite !== 'all' ? selectedSite : undefined)
          .then((res) => ({ success: true, data: res }))
          .catch(() => ({ success: false, data: null })),
        siteClient
          .listSites()
          .then((res) => ({ success: true, data: res }))
          .catch(() => ({ success: false, data: [] })),
      ]);

      if (metricsRes.success) {
        setMetrics(metricsRes.data);
      }

      if (sitesRes.success && sites.length === 0) {
        setSites(Array.isArray(sitesRes.data) ? sitesRes.data : ((sitesRes.data as any)?.data ?? []));
      }
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, [selectedSite, sites.length]);

  useEffect(() => {
    fetchDashboardData();
    // Poll every 30 seconds to keep the LIVE badge meaningful
    const interval = setInterval(fetchDashboardData, 30_000);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  const fmtMinutes = (min: number | null | undefined): string => {
    if (!min) return '—';
    if (min < 60) return `${Math.round(min)}m`;
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  const fmtCurrency = (val: number | null | undefined): string => {
    if (!val) return '—';
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L/mo`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(1)}K/mo`;
    return `₹${Math.round(val)}/mo`;
  };

  const m = metrics?.metrics;

  const stats = [
    { label: t('totalAssets'), value: m?.totalAssets ?? '-', icon: Box, color: 'text-blue-400', trend: '+12%' },
    { label: t('activeSites'), value: m?.activeSites ?? '-', icon: MapPin, color: 'text-emerald-400', trend: '+2' },
    { label: t('currentDowntime'), value: m?.currentDowntime ?? '-', icon: Activity, color: 'text-rose-400', trend: '-18%' },
    { label: t('slaCompliance'), value: m?.slaCompliance ?? '-', icon: CheckCircle2, color: 'text-amber-400', trend: '+0.4%' },
    { label: 'MTTR (30d)', value: fmtMinutes(m?.mttrMinutes), icon: Timer, color: 'text-orange-400', trend: '' },
    {
      label: 'Predictive Risks',
      value: m?.predictiveRiskCount ?? '-',
      icon: AlertTriangle,
      color: m?.predictiveRiskCount ? 'text-rose-400' : 'text-emerald-400',
      trend: '',
    },
  ];

  const reliabilityStats = [
    {
      label: 'MTTR (30d)',
      value: fmtMinutes(m?.mttrMinutes),
      icon: Timer,
      color: 'text-orange-400',
      subtext: 'Mean time to repair',
      good: (v: number) => v < 120,
    },
    {
      label: 'MTBF (30d)',
      value: fmtMinutes(m?.mtbfMinutes),
      icon: RefreshCw,
      color: 'text-sky-400',
      subtext: 'Mean time between failures',
      good: (v: number) => v > 2880,
    },
    {
      label: 'Asset Cost',
      value: fmtCurrency(m?.totalMonthlyAssetCost),
      icon: DollarSign,
      color: 'text-violet-400',
      subtext: 'Monthly ownership cost',
      good: () => true,
    },
    {
      label: 'Predictive Risks',
      value: m?.predictiveRiskCount ?? '-',
      icon: AlertTriangle,
      color: m?.predictiveRiskCount ? 'text-rose-400' : 'text-emerald-400',
      subtext: 'High-risk assets flagged',
      good: (v: number) => v === 0,
    },
  ];

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'WorkOrderCreated':
        return <Zap size={14} className="text-primary" />;
      case 'AssignmentPerformed':
        return <User size={14} className="text-amber-400" />;
      case 'TaskCompleted':
        return <CheckCircle2 size={14} className="text-emerald-400" />;
      default:
        return <Activity size={14} className="text-blue-400" />;
    }
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <EscalationAlertBanner />
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 dark:text-white font-heading tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <Select value={selectedSite} onValueChange={setSelectedSite}>
            <SelectTrigger className="w-[200px] bg-white dark:bg-background border border-slate-200 dark:border-border text-slate-900 dark:text-white h-10">
              <SelectValue placeholder="All Sites" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Global KPI (All Sites)</SelectItem>
              {(Array.isArray(sites) ? sites : []).map((site) => (
                <SelectItem key={site.id} value={site.id}>
                  {site.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            className="bg-white dark:bg-background border-slate-200 dark:border-border text-slate-900 dark:text-white"
            onClick={() => router.push('/reports/pm-analytics')}
          >
            PM Insights
          </Button>
          <Button className="btn-premium">Generate Insights</Button>
        </div>
      </div>

      {loading && !m ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="bg-card border-border animate-pulse">
              <CardContent className="p-5 h-[110px]"></CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {stats.map((stat, idx) => (
            <Card key={idx} className="bg-card border-border relative overflow-hidden group">
              <div className={`absolute top-0 left-0 w-1 h-full ${stat.color.replace('text', 'bg')}`}></div>
              <CardContent className="p-5">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground truncate">{stat.label}</p>
                    <h3 className="text-xl font-bold text-foreground mt-1">{stat.value}</h3>
                  </div>
                  <div className={`shrink-0 p-1.5 rounded-lg bg-background border border-border ${stat.color}`}>
                    <stat.icon size={16} />
                  </div>
                </div>
                {stat.trend ? (
                  <div className="mt-3 flex items-center gap-1 text-xs">
                    <span className="text-emerald-400 font-medium flex items-center">
                      <TrendingUp size={10} className="mr-0.5" /> {stat.trend}
                    </span>
                    <span className="text-muted-foreground">vs last month</span>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Modules */}
        <div className="lg:col-span-2 space-y-8">
          <OeeDashboardWidget />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="glass border-border p-6 flex flex-col justify-between overflow-hidden relative min-h-[220px]">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-primary/10 rounded-full blur-2xl"></div>
              <div>
                <CardHeader className="p-0 mb-4">
                  <CardTitle className="text-xl font-bold text-white font-heading">Asset Master</CardTitle>
                  <CardDescription className="text-xs">Central registry for machinery & fleet.</CardDescription>
                </CardHeader>
              </div>
              <Link href="/assets">
                <Button variant="outline" className="w-full justify-between glass border-border text-white text-xs h-10 px-4">
                  Launch Manager <ArrowUpRight size={14} />
                </Button>
              </Link>
            </Card>

            <Card className="glass border-border p-6 flex flex-col justify-between overflow-hidden relative min-h-[220px]">
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-secondary/10 rounded-full blur-2xl"></div>
              <div>
                <CardHeader className="p-0 mb-4">
                  <CardTitle className="text-xl font-bold text-white font-heading">Workforce</CardTitle>
                  <CardDescription className="text-xs">Real-time technician tracking & load.</CardDescription>
                </CardHeader>
              </div>
              <Link href="/workforce">
                <Button variant="outline" className="w-full justify-between glass border-border text-white text-xs h-10 px-4">
                  Manage Team <ArrowUpRight size={14} />
                </Button>
              </Link>
            </Card>
          </div>

          <Card className="border-rose-500/20 bg-rose-500/5 backdrop-blur-md overflow-hidden">
            <div className="flex items-center gap-4 p-4">
              <div className="bg-rose-500/20 p-2 rounded-full">
                <AlertTriangle className="text-rose-500" size={24} />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-white">3 Assets Require Urgent Calibration</h4>
                <p className="text-[10px] text-rose-200/60">Compliance risk detected in Plant B and Depot 4.</p>
              </div>
              <Button variant="ghost" className="text-rose-500 hover:bg-rose-500/10 text-[10px] font-bold">
                FIX NOW <ChevronRight size={12} />
              </Button>
            </div>
          </Card>
        </div>

        {/* Right Column: Live Activity Feed */}
        <div className="lg:col-span-1">
          <Card className="glass border-border h-full">
            <CardHeader className="border-b border-border flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-white font-heading">Activity Feed</CardTitle>
                <CardDescription className="text-xs">Real-time system events</CardDescription>
              </div>
              <Badge className="bg-emerald-500/10 text-emerald-500 border-none animate-pulse">LIVE</Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-white/5">
                {loading ? (
                  <div className="p-8 text-center text-muted-foreground text-xs">Loading activity...</div>
                ) : (
                  (Array.isArray(activities) ? activities : []).map((activity) => (
                    <div key={activity.id} className="p-4 hover:bg-white/[0.02] transition-colors cursor-pointer group">
                      <div className="flex gap-3">
                        <div className="mt-1 w-6 h-6 rounded bg-background flex items-center justify-center border border-border">
                          {getEventIcon(activity.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start mb-1">
                            <p className="text-xs font-bold text-white truncate">
                              {activity.type.replace(/([A-Z])/g, ' $1').trim()}
                            </p>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock size={10} />{' '}
                              {new Date(activity.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground mb-2">
                            {activity.type === 'WorkOrderCreated' &&
                              `New work order ${activity.workOrderId} generated by system.`}
                            {activity.type === 'AssignmentPerformed' &&
                              `Assigned to ${activity.metadata?.toUserId || 'technician'}.`}
                            {activity.type === 'TaskCompleted' && `Maintenance task for ${activity.workOrderId} finalized.`}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-background text-muted-foreground border border-border group-hover:border-primary/50 transition-colors">
                              #{activity.workOrderId}
                            </span>
                            <span className="text-[9px] text-primary italic font-medium">{activity.userId}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
            <CardFooter className="p-4 border-t border-border">
              <Button variant="ghost" className="w-full text-xs text-muted-foreground hover:text-white">
                View Full Audit Log
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
