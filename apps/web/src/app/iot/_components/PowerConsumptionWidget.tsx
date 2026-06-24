'use client';

import { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Zap, TrendingUp, TrendingDown } from 'lucide-react';
import { iotClient } from '@/lib/api';

interface Bucket {
  bucket: string;
  avg: number | null;
  min: number | null;
  max: number | null;
}

interface TopConsumer {
  assetId: string;
  avgValue: number;
  sampleCount: number;
}

interface Props {
  timeRange: '1h' | '24h' | '7d' | '30d';
  assetId?: string;
}

const intervalForRange: Record<Props['timeRange'], string> = {
  '1h': '5 minutes',
  '24h': '1 hour',
  '7d': '6 hours',
  '30d': '1 day',
};

function rangeToFromIso(range: Props['timeRange']): string {
  const now = new Date();
  const ms: Record<Props['timeRange'], number> = {
    '1h': 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000,
  };
  return new Date(now.getTime() - ms[range]).toISOString();
}

function meanAndDelta(buckets: Bucket[]): { mean: number; delta: number } {
  const values = (Array.isArray(buckets) ? buckets : (buckets?.data && Array.isArray(buckets.data) ? buckets.data : [])).map((b) => b.avg ?? 0).filter((v) => Number.isFinite(v));
  if (values.length === 0) return { mean: 0, delta: 0 };
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const half = Math.floor(values.length / 2) || 1;
  const recentMean = values.slice(-half).reduce((sum, v) => sum + v, 0) / half;
  const earlierMean = values.slice(0, half).reduce((sum, v) => sum + v, 0) / half || recentMean;
  return { mean, delta: ((recentMean - earlierMean) / earlierMean) * 100 };
}

function bucketLabel(iso: string, range: Props['timeRange']): string {
  const d = new Date(iso);
  if (range === '1h' || range === '24h') {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function PowerConsumptionWidget({ timeRange, assetId }: Props) {
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [topConsumers, setTopConsumers] = useState<TopConsumer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      readingType: 'active_power_kw',
      from: rangeToFromIso(timeRange),
      interval: intervalForRange[timeRange],
    });
    if (assetId) params.set('assetId', assetId);

    iotClient.getPowerConsumption(params)
      .then((data) => {
        setBuckets(Array.isArray(data?.buckets) ? data.buckets : []);
        setTopConsumers(Array.isArray(data?.topConsumers) ? data.topConsumers : []);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(String(err.message || err));
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [timeRange, assetId]);

  const { mean, delta } = meanAndDelta(buckets);
  const peak = buckets.reduce((max, b) => Math.max(max, b.max ?? 0), 0);
  const trendIcon = delta >= 0 ? TrendingUp : TrendingDown;
  const trendClass = delta >= 0 ? 'text-amber-500' : 'text-emerald-500';
  const chartData = (Array.isArray(buckets) ? buckets : (buckets?.data && Array.isArray(buckets.data) ? buckets.data : [])).map((b) => ({
    label: bucketLabel(b.bucket, timeRange),
    value: b.avg ?? 0,
    max: b.max ?? 0,
  }));

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-amber-500" />
          <CardTitle className="text-base">Power Consumption (kW)</CardTitle>
        </div>
        {!loading && !error && buckets.length > 0 && (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-500">avg {mean.toFixed(1)} kW</span>
            <span className="text-slate-500">peak {peak.toFixed(1)} kW</span>
            {Number.isFinite(delta) && (
              <span className={`flex items-center gap-1 ${trendClass}`}>
                {(() => { const Icon = trendIcon; return <Icon className="h-3.5 w-3.5" />; })()}
                {Math.abs(delta).toFixed(1)}%
              </span>
            )}
          </div>
        )}
      </CardHeader>
      <CardContent>
        {loading && <p className="text-sm text-slate-500">Loading…</p>}
        {error && <p className="text-sm text-red-500">Could not load power consumption: {error}</p>}
        {!loading && !error && buckets.length === 0 && !assetId && topConsumers.length === 0 && (
          <p className="text-sm text-slate-500">
            No power readings yet. Connect a Modbus/MQTT power meter with reading type{' '}
            <code className="rounded bg-slate-100 px-1">active_power_kw</code> to populate this widget.
          </p>
        )}
        {!loading && !error && buckets.length > 0 && (
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} unit=" kW" dx={-10} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  formatter={(value: number) => `${value.toFixed(1)} kW`}
                />
                <ReferenceArea y1={mean} y2={peak} fill="#fde68a" fillOpacity={0.15} stroke="none" />
                <Area type="monotone" dataKey="value" stroke="#f59e0b" strokeWidth={2} fill="#fcd34d" fillOpacity={0.35} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {!loading && !error && !assetId && topConsumers.length > 0 && (
          <div className="mt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Top consumers ({timeRange})</h4>
            <ul className="space-y-1.5">
              {topConsumers.slice(0, 10).map((c, idx) => (
                <li key={c.assetId} className="flex items-center justify-between text-sm">
                  <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                    #{idx + 1} {c.assetId}
                  </span>
                  <span className="font-medium tabular-nums">{c.avgValue.toFixed(1)} kW</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
