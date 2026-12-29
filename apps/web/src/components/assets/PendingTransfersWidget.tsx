'use client';

import React, { useEffect, useState } from 'react';
import { assetClient } from '@/lib/api';
import { readAnswer } from '@/lib/calibration-schedule-form';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Truck, ArrowRight, Clock, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

interface PendingTransfer {
  id: string;
  assetId: string;
  assetName?: string;
  fromSiteId: string;
  toSiteId: string;
  status: string;
  transferredBy: string;
  transferredAt: string;
  reason?: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  initiated: { label: 'Initiated', color: 'text-amber-500', bg: 'bg-amber-500/10' },
  in_transit: { label: 'In Transit', color: 'text-blue-500', bg: 'bg-blue-500/10' },
};

export const PendingTransfersWidget = () => {
  const [transfers, setTransfers] = useState<PendingTransfer[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTransfers = async () => {
    setLoading(true);
    try {
      setTransfers(readAnswer(await assetClient.getPendingTransfers()) ?? []);
    } catch {
      setTransfers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransfers();
    const interval = setInterval(fetchTransfers, 60_000);
    return () => clearInterval(interval);
  }, []);

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch {
      return d;
    }
  };

  if (loading) {
    return (
      <div className="h-16 animate-pulse bg-slate-100 dark:bg-background rounded-xl border border-slate-200 dark:border-border mb-6" />
    );
  }

  // Premium UI Standard: When empty, just show a sleek horizontal banner instead of a giant box
  if (transfers.length === 0) {
    return (
      <Card className="bg-emerald-50 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/10 shadow-sm dark:shadow-none mb-6">
        <CardContent className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-full">
              <CheckCircle2 size={18} />
            </div>
            <span className="font-semibold text-sm">
              All assets are currently at their designated sites. No pending transfers.
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchTransfers}
            className="text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
          >
            <RefreshCw size={14} className="mr-2" /> Refresh
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Premium UI Standard: When there are items, show them in a neat horizontal scrolling row or a compact grid, not a massive vertical list
  return (
    <Card className="bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none mb-6">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Truck className="text-primary" size={18} />
            <span className="text-base font-bold text-slate-900 dark:text-white font-heading">Pending Transfers</span>
            <Badge className="bg-amber-100 dark:bg-amber-400/20 text-amber-600 dark:text-amber-400 border-none ml-2">
              {transfers.length} Action Required
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchTransfers}
            className="text-slate-500 hover:text-slate-900 dark:text-muted-foreground dark:hover:text-white"
          >
            <RefreshCw size={14} className="mr-2" /> Refresh
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {transfers.slice(0, 3).map((t) => {
            const cfg = STATUS_CONFIG[t.status] ?? { label: t.status, color: 'text-slate-500', bg: 'bg-slate-100' };
            return (
              <div
                key={t.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-border bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {t.assetName ?? t.assetId}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500 dark:text-muted-foreground">
                      <span className="truncate max-w-[80px]">{t.fromSiteId}</span>
                      <ArrowRight size={12} className="shrink-0 text-primary" />
                      <span className="truncate max-w-[80px]">{t.toSiteId}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <Badge className={`${cfg.bg} ${cfg.color} border-none text-[10px]`}>{cfg.label}</Badge>
                    <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-muted-foreground">
                      <Clock size={10} />
                      {formatDate(t.transferredAt)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {transfers.length > 3 && (
          <div className="mt-4 text-center">
            <Button variant="link" className="text-xs text-primary">
              View all {transfers.length} pending transfers →
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
