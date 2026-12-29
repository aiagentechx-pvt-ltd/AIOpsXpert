'use client';

import React, { useCallback, useState } from 'react';
import { oeeClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readList } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';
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
  const [groupBy, setGroupBy] = useState<'site' | 'assetType'>('site');
  const [days, setDays] = useState<number>(30);

  const loadBenchmark = useCallback(
    async () => readList<BenchmarkRow>(await oeeClient.getBenchmark(groupBy, days)),
    [groupBy, days],
  );
  const { state, rows: benchmarkRows } = useApiList(loadBenchmark);

  const maxOee = benchmarkRows.length ? Math.max(...benchmarkRows.map((row) => row.avgOee), 1) : 100;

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
        {benchmarkRows.length === 0 ? (
          <ListMessage state={state} />
        ) : (
          <div className="space-y-4">
            {benchmarkRows.map((row) => (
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
