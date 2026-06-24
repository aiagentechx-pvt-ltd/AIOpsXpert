'use client';

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList
} from 'recharts';

const data = [
  { name: 'HVAC Chiller A', criticality: 85, probability: 90, risk: 76 },
  { name: 'Conveyor Motor B', criticality: 60, probability: 45, risk: 27 },
  { name: 'CNC Machine 01', criticality: 95, probability: 15, risk: 14 },
  { name: 'Air Compressor C', criticality: 40, probability: 30, risk: 12 },
  { name: 'Water Pump D', criticality: 30, probability: 10, risk: 3 },
];

export function RiskHeatmap() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis 
          type="number" 
          dataKey="criticality" 
          name="Criticality" 
          unit="%" 
          domain={[0, 100]}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: '#64748b' }}
          label={{ value: 'Criticality (Impact)', position: 'bottom', offset: 0, fontSize: 12 }}
        />
        <YAxis 
          type="number" 
          dataKey="probability" 
          name="Probability" 
          unit="%" 
          domain={[0, 100]}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: '#64748b' }}
          label={{ value: 'Probability (Likelihood)', angle: -90, position: 'insideLeft', fontSize: 12 }}
        />
        <ZAxis type="number" dataKey="risk" range={[100, 1000]} />
        <Tooltip cursor={{ strokeDasharray: '3 3' }} />
        <Scatter name="Assets" data={data}>
          {(Array.isArray(data) ? data : (data?.data && Array.isArray(data.data) ? data.data : [])).map((entry, index) => (
            <Cell 
              key={`cell-${index}`} 
              fill={entry.risk > 50 ? '#ef4444' : entry.risk > 20 ? '#f59e0b' : '#10b981'} 
              fillOpacity={0.7}
            />
          ))}
          <LabelList dataKey="name" position="top" style={{ fontSize: '10px', fill: '#64748b' }} />
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  );
}
