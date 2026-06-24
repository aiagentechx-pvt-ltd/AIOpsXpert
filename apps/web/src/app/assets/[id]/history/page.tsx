"use client";

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { woClient, assetClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, Wrench, AlertTriangle, Zap, CheckCircle2, History, ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function AssetHistoryPage() {
  const { id } = useParams();
  const router = useRouter();
  
  const [asset, setAsset] = useState<any>(null);
  const [workOrders, setWorkOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const assetRes = await assetClient.getAsset(id as string);
        setAsset((assetRes as any)?.data ?? assetRes);

        const woRes = await woClient.listWorkOrders({ assetId: id as string });
        setWorkOrders((woRes as any)?.data ?? woRes);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [id]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case 'approved': return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
      case 'in_progress': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      case 'open':
      case 'created': return 'text-blue-500 bg-blue-500/10 border-blue-500/20';
      default: return 'text-muted-foreground bg-background border-border';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'breakdown': return <AlertTriangle size={16} className="text-rose-500" />;
      case 'maintenance': return <Wrench size={16} className="text-blue-500" />;
      case 'inspection': return <CheckCircle2 size={16} className="text-amber-500" />;
      default: return <Zap size={16} className="text-muted-foreground" />;
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading asset history...</div>;
  }

  return (
    <div className="page-container max-w-5xl mx-auto py-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" size="icon" onClick={() => router.back()} className="hover:bg-white/10">
          <ChevronLeft size={20} />
        </Button>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono text-muted-foreground">ASSET-#{id?.toString().slice(0, 8)}</span>
            <Badge variant="outline" className="uppercase text-[10px]">{asset?.status || 'Unknown'}</Badge>
          </div>
          <h1 className="text-3xl font-bold text-white font-heading tracking-tight">
            {asset?.name || 'Asset'} Maintenance History
          </h1>
        </div>
      </div>

      {/* Timeline */}
      <Card className="glass border-border overflow-hidden">
        <CardHeader className="border-b border-border py-4 flex flex-row justify-between items-center bg-white/[0.02]">
          <div className="flex items-center gap-2">
            <History size={18} className="text-primary" />
            <CardTitle className="text-lg text-white">Work Order Timeline</CardTitle>
          </div>
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
            {workOrders.length} Records
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {workOrders.length === 0 ? (
            <div className="p-12 text-center">
              <History size={32} className="mx-auto text-muted-foreground mb-4 opacity-50" />
              <p className="text-muted-foreground">No maintenance history recorded for this asset yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {(Array.isArray(workOrders) ? workOrders : (workOrders?.data && Array.isArray(workOrders.data) ? workOrders.data : [])).map((wo) => (
                <div 
                  key={wo.id} 
                  className="p-6 hover:bg-white/[0.01] transition-colors cursor-pointer group flex flex-col sm:flex-row gap-4 sm:gap-6 items-start sm:items-center justify-between"
                  onClick={() => router.push(`/work-orders/${wo.id}`)}
                >
                  <div className="flex items-start gap-4 flex-1">
                    <div className="p-3 rounded-xl bg-background border border-border group-hover:border-white/20 transition-colors">
                      {getTypeIcon(wo.type)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge className={`text-[10px] uppercase ${getStatusColor(wo.status)}`}>
                          {wo.status}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] uppercase bg-background">
                          {wo.type}
                        </Badge>
                        {wo.priority === 'critical' && (
                          <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20 text-[10px] uppercase">
                            Critical
                          </Badge>
                        )}
                      </div>
                      <h3 className="font-bold text-white text-base group-hover:text-primary transition-colors">
                        {wo.title}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1 max-w-xl">
                        {wo.actualBreakdownReason || wo.description || 'No additional details provided'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2">
                    <p className="text-xs text-muted-foreground">
                      {new Date(wo.createdAt).toLocaleDateString(undefined, { 
                        year: 'numeric', month: 'short', day: 'numeric' 
                      })}
                    </p>
                    {wo.completedAt && (
                      <p className="text-[10px] text-emerald-500 font-medium">
                        Completed in {formatDistanceToNow(new Date(wo.completedAt), { addSuffix: false })}
                      </p>
                    )}
                    <Button variant="ghost" size="sm" className="hidden sm:flex group-hover:text-primary transition-colors h-8">
                      View Details <ArrowRight size={14} className="ml-2" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
