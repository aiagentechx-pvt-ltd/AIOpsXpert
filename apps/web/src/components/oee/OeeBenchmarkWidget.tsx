'use client';

import React, { useEffect, useState } from 'react';
import { oeeClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BarChart2, TrendingUp } from 'lucide-react';

interface BenchmarkRow {
  group: string;
  avgOee: number;
  avgAvailability: number;
  avgPerformance: number;
  avgQuality: number;
  recordCount: number;
}

const OEE_COLOR = (oee: number) => {
  if (oee >= 80) return 'bg-emerald-500';
  if (oee >= 60) return 'bg-amber-400';
  return 'bg-rose-500';
};

const OEE_TEXT = (oee: number) => {
  if (oee >= 80) return 'text-emerald-400';
  if (oee >= 60) return 'text-amber-400';
  return 'text-rose-400';
};

export const OeeBenchmarkWidget = () => {
  const [data, setData] = useState<BenchmarkRow[]>([]);
  const [groupBy, setGroupBy] = useState<'site' | 'assetType'>('site');
  const [days, setDays] = useState<number>(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const rows = await oeeClient.getBenchmark(groupBy, days);
        setData(rows ?? []);
      } catch {
        setData([]);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [groupBy, days]);

  const maxOee = data.length ? Math.max(...data.map((d) => d.avgOee), 1) : 100;

  return (
    <Card className="glass border-border bg-black/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-lg font-heading text-foreground flex items-center gap-2">
            <BarChart2 className="text-primary" size={20} />
            OEE Benchmark
          </CardTitle>
          <div className="flex gap-2">
            <Select value={groupBy} onValueChange={(v) => setGroupBy(v as 'site' | 'assetType')}>
              <SelectTrigger className="h-8 w-[130px] text-xs bg-background border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="site">By Site</SelectItem>
                <SelectItem value="assetType">By Asset Type</SelectItem>
              </SelectContent>
            </Select>
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger className="h-8 w-[90px] text-xs bg-background border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 days</SelectItem>
                <SelectItem value="30">30 days</SelectItem>
                <SelectItem value="90">90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="text-xs text-muted-foreground animate-pulse">Loading benchmark data...</div>
          </div>
        ) : data.length === 0 ? (
          <div className="flex items-center justify-center h-40">
            <p className="text-xs text-muted-foreground">No OEE data available for the selected period.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {data.map((row) => (
              <div key={row.group} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground font-medium truncate max-w-[140px]">{row.group}</span>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span>
                      A: <span className="text-foreground font-mono">{row.avgAvailability}%</span>
                    </span>
                    <span>
                      P: <span className="text-foreground font-mono">{row.avgPerformance}%</span>
                    </span>
                    <span>
                      Q: <span className="text-foreground font-mono">{row.avgQuality}%</span>
                    </span>
                    <span className={`font-bold font-mono text-sm ${OEE_TEXT(row.avgOee)}`}>{row.avgOee}%</span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-background overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${OEE_COLOR(row.avgOee)}`}
                    style={{ width: `${(row.avgOee / maxOee) * 100}%` }}
                  />
                </div>
                <div className="text-[10px] text-muted-foreground text-right">{row.recordCount} records</div>
              </div>
            ))}
            <div className="flex items-center gap-3 pt-2 border-t border-border text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" /> ≥80% World-class
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-amber-400 inline-block" /> 60–79% Acceptable
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-rose-500 inline-block" /> &lt;60% Critical
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
