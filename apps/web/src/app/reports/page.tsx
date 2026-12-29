'use client';

import React from 'react';
import Link from 'next/link';
import type { ReportDefinition } from '@aiopsxpert/domain';
import { reportClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readReports } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';
import {
  BarChart3,
  LayoutDashboard,
  Clock,
  Share2,
  Plus,
  ChevronRight,
  TrendingUp,
  PieChart,
  Settings2,
  Activity,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const loadReports = async () => readReports<ReportDefinition>(await reportClient.listDefinitions());

export default function ReportsPage() {
  const { state, rows: reports } = useApiList(loadReports);

  const preBuiltReports = [
    {
      id: 'mttr',
      name: 'MTTR Analysis',
      description: 'Mean Time To Repair trends across assets.',
      type: 'pre_built',
      metric: 'MTTR',
      icon: TrendingUp,
      color: 'text-rose-400',
    },
    {
      id: 'mtbf',
      name: 'MTBF Report',
      description: 'Mean Time Between Failures reliability tracking.',
      type: 'pre_built',
      metric: 'MTBF',
      icon: BarChart3,
      color: 'text-blue-400',
    },
    {
      id: 'pm-compliance',
      name: 'PM Compliance',
      description: 'Preventive maintenance completion rates.',
      type: 'pre_built',
      metric: 'PM_COMPLIANCE',
      icon: PieChart,
      color: 'text-emerald-400',
    },
  ];

  return (
    <div className="page-container space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-5xl font-extrabold text-white font-heading tracking-tight text-glow">Intelligence Hub</h1>
          <p className="text-muted-foreground mt-3 text-lg max-w-2xl">
            Empower your facility with data-driven decisions. Access deep reliability analytics or build bespoke operational
            dashboards.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="text-muted-foreground hover:text-white">
            <Activity className="mr-2 h-4 w-4" /> Live Ops
          </Button>
          <Link href="/reports/builder">
            <Button className="btn-premium shadow-lg shadow-primary/20 h-12 px-6">
              <Plus className="mr-2 h-5 w-5" /> Create Dashboard
            </Button>
          </Link>
        </div>
      </div>

      <div className="space-y-8">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <BarChart3 size={20} />
            </div>
            Reliability Analytics
          </h2>
          <span className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Standard Benchmarks</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {preBuiltReports.map((report) => (
            <Card
              key={report.id}
              className="glass border-border hover:border-primary/50 transition-all group cursor-pointer overflow-hidden relative shadow-2xl"
            >
              <div className="absolute -right-8 -top-8 w-32 h-32 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-all duration-500"></div>
              <CardHeader className="p-8">
                <div
                  className={`w-14 h-14 rounded-2xl bg-background flex items-center justify-center ${report.color} mb-6 border border-border group-hover:scale-110 group-hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] transition-all duration-500`}
                >
                  <report.icon size={28} />
                </div>
                <CardTitle className="text-2xl text-white group-hover:text-primary transition-colors font-heading">
                  {report.name}
                </CardTitle>
                <CardDescription className="text-muted-foreground text-sm leading-relaxed mt-2">
                  {report.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="px-8 pb-8">
                <Button
                  variant="ghost"
                  className="w-full justify-between text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground hover:text-white p-0 group-hover:translate-x-1 transition-transform"
                >
                  View Analytics <ChevronRight size={14} />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="space-y-8">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="p-2 rounded-lg bg-secondary/10 text-secondary">
              <LayoutDashboard size={20} />
            </div>
            Custom Dashboards
          </h2>
          <span className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Bespoke Views</span>
        </div>

        {state !== 'ready' && <ListMessage state={state} />}
        {state === 'ready' &&
          (reports.length === 0 ? (
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 to-secondary/20 rounded-3xl blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
              <Card className="glass border-dashed border-border p-20 text-center relative">
                <div className="mx-auto w-24 h-24 rounded-3xl bg-background flex items-center justify-center text-muted-foreground mb-8 border border-border animate-pulse">
                  <LayoutDashboard size={40} />
                </div>
                <h3 className="text-2xl font-bold text-foreground">No custom dashboards yet</h3>
                <p className="text-muted-foreground mt-3 text-lg max-w-md mx-auto">
                  Combine metrics, charts, and maps into a single unified view tailored for your team.
                </p>
                <Link href="/reports/builder" className="mt-10 inline-block">
                  <Button className="h-12 px-8 bg-white text-black hover:bg-white/90 font-bold rounded-xl transition-all hover:scale-105 active:scale-95">
                    Start Building Your View
                  </Button>
                </Link>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {reports.map((report) => (
                <Link key={report.id} href={`/reports/${report.id}`}>
                  <Card className="glass border-border hover:border-secondary/50 transition-all group overflow-hidden shadow-xl hover:-translate-y-1">
                    <CardHeader className="p-6">
                      <div className="flex justify-between items-start">
                        <Badge
                          variant="outline"
                          className="bg-secondary/10 text-secondary border-secondary/20 px-3 py-1 font-bold"
                        >
                          CUSTOM
                        </Badge>
                        <div className="flex gap-3">
                          {report.isShared && <Share2 size={16} className="text-muted-foreground" />}
                          <Settings2
                            size={16}
                            className="text-muted-foreground hover:text-white cursor-pointer transition-colors"
                          />
                        </div>
                      </div>
                      <CardTitle className="text-xl text-foreground mt-6 group-hover:text-secondary transition-colors font-heading">
                        {report.name}
                      </CardTitle>
                      <div className="flex items-center gap-3 mt-3">
                        <div className="w-6 h-6 rounded-full bg-background flex items-center justify-center border border-border">
                          <span className="text-[10px] text-white font-bold">{report.createdBy?.charAt(0) || 'S'}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">Created by {report.createdBy || 'System Admin'}</span>
                      </div>
                    </CardHeader>
                    <CardContent className="px-6 pb-6 pt-2">
                      <div className="h-32 bg-black/40 rounded-xl border border-border flex flex-col items-center justify-center gap-3 group-hover:bg-black/60 transition-all overflow-hidden relative">
                        <div className="flex gap-2">
                          <div className="w-8 h-8 rounded bg-background border border-border"></div>
                          <div className="w-12 h-8 rounded bg-background border border-border"></div>
                          <div className="w-8 h-8 rounded bg-background border border-border"></div>
                        </div>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">
                          {Object.keys(report.config?.widgets || {}).length || 0} Dynamic Widgets
                        </span>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-4">
                          <span className="text-[10px] font-bold text-secondary uppercase tracking-widest">Open Dashboard</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          ))}
      </div>
    </div>
  );
}
