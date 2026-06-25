"use client";

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  assetClient,
  auditClient
} from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ChevronLeft, 
  RefreshCcw, 
  Settings, 
  Activity, 
  ShieldCheck, 
  History,
  Truck,
  Wrench,
  Calendar
} from 'lucide-react';
import { AuditTimeline } from '@/components/audit/AuditTimeline';

export default function AssetDetailPage() {
  const { id } = useParams()!;
  const router = useRouter();
  
  const [asset, setAsset] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const assetRes = await assetClient.getAsset(id as string);
      const assetData = (assetRes as any).data ?? assetRes;
      setAsset(assetData);

      const auditRes = await auditClient.getEntityLogs('asset', id as string);
      setAuditLogs((auditRes as any).data || auditRes);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  if (loading) return <div className="flex items-center justify-center min-h-screen text-white">Loading Asset...</div>;
  if (!asset) return <div className="flex items-center justify-center min-h-screen text-white">Asset Not Found</div>;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active': return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 uppercase text-[10px]">Active</Badge>;
      case 'maintenance': return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 uppercase text-[10px]">Maintenance</Badge>;
      case 'in_service': return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 uppercase text-[10px]">In Service</Badge>;
      default: return <Badge variant="outline" className="uppercase text-[10px]">{status}</Badge>;
    }
  };

  return (
    <div className="page-container max-w-7xl mx-auto py-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="hover:bg-white/10">
            <ChevronLeft size={20} />
          </Button>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono text-muted-foreground">ASSET-#{id?.toString().slice(0, 8)}</span>
              {getStatusBadge(asset.status)}
            </div>
            <h1 className="text-3xl font-bold text-white font-heading tracking-tight">{asset.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">{asset.description}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={fetchData} className="gap-2">
            <RefreshCcw size={16} /> Refresh
          </Button>
          <Button className="gap-2 bg-primary hover:bg-primary/90">
            <Settings size={16} /> Configure
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Asset Info Card */}
          <Card className="glass border-border overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-border">
              <CardTitle className="text-lg text-white">Asset Specifications</CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-2 md:grid-cols-3 gap-6">
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground">Category</p>
                <p className="text-sm text-white font-medium">{asset.categoryId || 'General'}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground">Ownership</p>
                <p className="text-sm text-white font-medium capitalize">{asset.ownership}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground">Calibration Required</p>
                <p className="text-sm text-white font-medium">{asset.requiresCalibration ? 'Yes' : 'No'}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground">Currency</p>
                <p className="text-sm text-white font-medium">{asset.currencyCode}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground">Version</p>
                <p className="text-sm text-white font-medium">v{asset.version}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground">Site</p>
                <p className="text-sm text-white font-medium">{asset.siteId || 'Global'}</p>
              </div>
            </CardContent>
          </Card>

          {/* Audit Timeline */}
          <Card className="glass border-border">
            <CardHeader className="py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <History size={18} className="text-primary" />
                <CardTitle className="text-lg text-white">Activity Timeline</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <AuditTimeline logs={auditLogs} />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-8">
          <Card className="glass border-border bg-primary/5">
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase tracking-widest text-primary">Health Monitor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/20">
                  <Activity className="text-emerald-500" size={24} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">98%</p>
                  <p className="text-[10px] text-muted-foreground uppercase">Overall Health Score</p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Availability</span>
                  <span className="text-white">99.2%</span>
                </div>
                <div className="w-full bg-background h-1 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full" style={{ width: '99.2%' }} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase tracking-widest text-white">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <Button variant="outline" className="h-auto py-3 flex-col gap-2 border-border bg-white/[0.02]">
                <Truck size={18} className="text-blue-400" />
                <span className="text-[10px] uppercase">Transfer</span>
              </Button>
              <Button variant="outline" className="h-auto py-3 flex-col gap-2 border-border bg-white/[0.02]">
                <Wrench size={18} className="text-amber-400" />
                <span className="text-[10px] uppercase">Breakdown</span>
              </Button>
              <Button variant="outline" className="h-auto py-3 flex-col gap-2 border-border bg-white/[0.02]">
                <Calendar size={18} className="text-purple-400" />
                <span className="text-[10px] uppercase">Schedule</span>
              </Button>
              <Button variant="outline" className="h-auto py-3 flex-col gap-2 border-border bg-white/[0.02]">
                <ShieldCheck size={18} className="text-emerald-400" />
                <span className="text-[10px] uppercase">LOTO</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
