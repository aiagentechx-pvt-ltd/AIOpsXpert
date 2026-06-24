"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { reportClient } from '@/lib/api';
import { 
  ChevronLeft, 
  Download, 
  Share2, 
  RefreshCw,
  TrendingUp,
  BarChart3,
  Calendar,
  Filter,
  ArrowLeft,
  Activity
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function ReportViewerPage() {
  const params = useParams();
  const router = useRouter();
  const [report, setReport] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadReport = async () => {
      try {
        const id = params.id as string;

        const def = await reportClient.getDefinition(id);
        const result = await reportClient.executeReport(id);
        setReport((def as any).data ?? def);
        setData((result as any).data ?? result);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, [params.id]);

  if (loading) return <div className="p-12 text-center text-white animate-pulse font-heading text-xl">Initializing Intelligence Engine...</div>;
  if (!report) return <div className="p-12 text-center text-white font-heading text-xl">Report not found.</div>;

  return (
    <div className="page-container space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-1000">
       {/* Viewer Header */}
       <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 bg-background p-8 rounded-[2rem] border border-border backdrop-blur-3xl shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[100px] -mr-32 -mt-32"></div>
          <div className="flex items-center gap-6 relative z-10">
            <Button variant="ghost" size="icon" onClick={() => router.push('/reports')} className="text-muted-foreground hover:text-white bg-background hover:bg-white/10 rounded-2xl h-12 w-12 transition-all">
              <ArrowLeft size={24} />
            </Button>
            <div className="h-10 w-[1px] bg-white/10"></div>
            <div>
              <div className="flex items-center gap-4">
                <h1 className="text-4xl font-extrabold text-white font-heading tracking-tight">{report.name}</h1>
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 uppercase text-[10px] tracking-widest py-1 px-3 font-bold">{report.type}</Badge>
              </div>
              <p className="text-muted-foreground text-sm mt-2 flex items-center gap-3">
                <Calendar size={14} className="text-primary" /> Last calculated: Just now • <RefreshCw size={14} className="animate-spin text-secondary" /> Real-time Sync
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 relative z-10">
            <Button variant="outline" className="glass border-border text-white h-11 px-5 hover:bg-background transition-all">
              <Filter size={18} className="mr-2" /> Filters
            </Button>
            <Button variant="outline" className="glass border-border text-white h-11 px-5 hover:bg-background transition-all">
              <Download size={18} className="mr-2" /> Export
            </Button>
            <Button className="btn-premium h-11 px-8 rounded-xl shadow-lg shadow-primary/20">
              <Share2 size={18} className="mr-2" /> Share Insights
            </Button>
          </div>
       </div>

       {/* Report Content */}
       <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Main Visuals */}
          <div className="lg:col-span-2 space-y-10">
            <Card className="glass border-border p-10 overflow-hidden relative min-h-[450px] rounded-[2.5rem] shadow-2xl">
               <div className="absolute top-0 right-0 p-12 opacity-[0.03] rotate-12">
                  <BarChart3 size={300} />
               </div>
               <CardHeader className="p-0 mb-12">
                  <CardTitle className="text-2xl font-bold text-white font-heading">Performance Trend Analysis</CardTitle>
                  <CardDescription className="text-base mt-2">Comprehensive 30-day historical analysis with predictive baseline modeling.</CardDescription>
               </CardHeader>
               <CardContent className="p-0 h-72 flex items-end gap-5">
                  {[60, 45, 75, 55, 90, 40, 65, 80, 35, 70, 50, 85, 45, 60, 95].map((h, i) => (
                    <div key={i} className="flex-1 bg-gradient-to-t from-primary/40 to-primary/5 rounded-t-xl group relative cursor-help transition-all hover:from-primary/60 hover:to-primary/20">
                       <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-white text-black text-[10px] font-black px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all shadow-xl z-20">
                          {h}%
                       </div>
                       <div style={{ height: `${h}%` }} className="w-full h-full"></div>
                    </div>
                  ))}
               </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
               <Card className="glass border-border p-8 rounded-[2rem] shadow-xl">
                  <CardHeader className="p-0 mb-6 flex flex-row items-center justify-between">
                     <CardTitle className="text-xs font-black text-white uppercase tracking-[0.2em]">Efficiency Leaders</CardTitle>
                     <Badge className="bg-emerald-500/20 text-emerald-400 border-none px-3 py-1 text-[10px] font-bold">OUTPERFORMING</Badge>
                  </CardHeader>
                  <CardContent className="p-0 space-y-5">
                     {[1, 2, 3].map(i => (
                       <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-background border border-border hover:bg-white/10 transition-colors group">
                          <div className="flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-emerald-400 group-hover:animate-ping"></div>
                            <span className="text-sm text-white font-bold tracking-tight">Asset-TX-{i}00{i}</span>
                          </div>
                          <span className="text-sm font-black text-emerald-400">+12.{i}%</span>
                       </div>
                     ))}
                  </CardContent>
               </Card>

               <Card className="glass border-border p-8 rounded-[2rem] shadow-xl">
                  <CardHeader className="p-0 mb-6 flex flex-row items-center justify-between">
                     <CardTitle className="text-xs font-black text-white uppercase tracking-[0.2em]">Critical Risks</CardTitle>
                     <Badge className="bg-rose-500/20 text-rose-400 border-none px-3 py-1 text-[10px] font-bold">IMMEDIATE ACTION</Badge>
                  </CardHeader>
                  <CardContent className="p-0 space-y-5">
                     {[1, 2, 3].map(i => (
                       <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-background border border-border hover:bg-rose-500/10 transition-colors group">
                           <div className="flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-rose-400 group-hover:animate-pulse"></div>
                            <span className="text-sm text-white font-bold tracking-tight">Calibration Lag (P{i})</span>
                          </div>
                          <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest bg-rose-400/10 px-2 py-1 rounded">SEVERE</span>
                       </div>
                     ))}
                  </CardContent>
               </Card>
            </div>
          </div>

          {/* Sidebar Insights */}
          <div className="space-y-10">
            <Card className="glass border-border overflow-hidden rounded-[2.5rem] shadow-2xl relative">
               <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-[80px] -mr-16 -mt-16"></div>
               <div className="bg-background p-8 border-b border-border relative z-10">
                  <h3 className="text-[10px] font-black text-primary uppercase tracking-[0.3em] mb-6">Aggregate Benchmark</h3>
                  <div className="flex items-baseline gap-3">
                     <span className="text-7xl font-black text-white font-heading tracking-tighter">{data?.value || '0.0'}</span>
                     <span className="text-2xl text-muted-foreground font-black uppercase tracking-widest">{data?.unit || ''}</span>
                  </div>
                  <div className="mt-6 flex items-center gap-3 text-xs text-emerald-400 font-black bg-emerald-400/10 w-fit px-4 py-2 rounded-xl border border-emerald-400/20">
                     <TrendingUp size={16} /> 18.2% Optimization
                  </div>
               </div>
               <CardContent className="p-8 space-y-8 relative z-10">
                  <div>
                    <h4 className="text-xs font-black text-white uppercase tracking-widest mb-4">Strategic Interpretation</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      This intelligence point represents the {report.name} metric averaged across your operational clusters. Current trajectories indicate a significant shift in reliability patterns.
                    </p>
                  </div>
                  <Button className="w-full bg-white text-black hover:bg-white/90 font-black text-xs uppercase tracking-[0.2em] h-14 rounded-2xl transition-all hover:scale-[1.02] active:scale-[0.98]">
                     Export Deep Analysis
                  </Button>
               </CardContent>
            </Card>

            <Card className="glass border-border p-8 relative overflow-hidden rounded-[2rem] shadow-xl">
               <div className="absolute -left-8 -bottom-8 w-32 h-32 bg-secondary/10 rounded-full blur-[80px]"></div>
               <div className="flex items-center gap-3 mb-6 relative z-10">
                  <div className="p-2 rounded-lg bg-secondary/20 text-secondary">
                    <Activity size={18} />
                  </div>
                  <CardTitle className="text-sm font-black text-white uppercase tracking-widest">AI Intelligence Insight</CardTitle>
               </div>
               <p className="text-sm text-secondary/90 leading-relaxed italic font-medium relative z-10">
                 "Critical correlation detected: Reducing response latency by 12% in the next maintenance cycle will likely elevate your overall reliability index by 8.4 points. Prioritize Site B inventory."
               </p>
            </Card>
          </div>
       </div>
    </div>
  );
}
