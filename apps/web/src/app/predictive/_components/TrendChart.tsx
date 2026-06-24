'use client';

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

interface TrendPoint {
  time: string;
  value?: number;
  prediction?: number | null;
}

interface Props {
  data?: TrendPoint[];
  warningThreshold?: number;
  criticalThreshold?: number;
}

export function TrendChart({ data = [], warningThreshold = 6, criticalThreshold = 8 }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        No trend data available.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
        <Area type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" />
        <Area type="monotone" dataKey="prediction" stroke="#f59e0b" strokeWidth={3} strokeDasharray="5 5" fill="transparent" />
        <ReferenceLine y={warningThreshold} label="Warning" stroke="#f59e0b" strokeDasharray="3 3" />
        <ReferenceLine y={criticalThreshold} label="Critical" stroke="#ef4444" strokeDasharray="3 3" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
