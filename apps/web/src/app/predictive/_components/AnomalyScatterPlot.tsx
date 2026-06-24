'use client';

import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface AnomalyPoint {
  x: number;
  y: number;
  score?: number;
  isAnomaly?: boolean;
}

interface Props {
  data?: AnomalyPoint[];
}

export function AnomalyScatterPlot({ data = [] }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        No anomaly data available.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis type="number" dataKey="x" name="Time/Index" hide />
        <YAxis type="number" dataKey="y" name="Value" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
        <ZAxis type="number" dataKey="score" range={[50, 400]} />
        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
        <Scatter name="Readings" data={data}>
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={entry.isAnomaly ? '#f43f5e' : '#6366f1'}
              fillOpacity={entry.isAnomaly ? 0.9 : 0.4}
            />
          ))}
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  );
}
