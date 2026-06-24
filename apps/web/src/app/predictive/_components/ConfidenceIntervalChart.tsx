'use client';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Line
} from 'recharts';

const data = Array.from({ length: 20 }).map((_, i) => {
  const base = 50 + Math.sin(i / 3) * 10;
  return {
    time: `${i}:00`,
    value: i === 15 ? 95 : base + (Math.random() - 0.5) * 5,
    lower: base - 10,
    upper: base + 10
  };
});

export function ConfidenceIntervalChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="time" hide />
        <YAxis hide domain={[0, 120]} />
        <Tooltip />
        <Area
          type="monotone"
          dataKey="upper"
          stroke="none"
          fill="#6366f1"
          fillOpacity={0.1}
          stackId="1"
        />
        <Area
          type="monotone"
          dataKey="lower"
          stroke="none"
          fill="#fff"
          fillOpacity={1}
          stackId="2"
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="#6366f1"
          strokeWidth={2}
          fill="none"
        />
        {/* Highlight the anomaly point */}
        <Area
          type="monotone"
          dataKey={(d) => d.value > d.upper ? d.value : null}
          stroke="#f43f5e"
          strokeWidth={3}
          fill="none"
          connectNulls={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
