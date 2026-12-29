'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { oeeClient, assetClient } from '@/lib/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';

interface OeeTrendChartProps {
  assetId?: string;
}

export const OeeTrendChart: React.FC<OeeTrendChartProps> = ({ assetId }) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [days, setDays] = useState('30');
  const [selectedAsset, setSelectedAsset] = useState<string>(assetId || '');
  const [assets, setAssets] = useState<any[]>([]);

  useEffect(() => {
    assetClient
      .listAssets()
      .then((d) => setAssets(Array.isArray(d) ? d : ((d as any)?.data ?? [])))
      .catch(() => setAssets([]));
  }, []);

  useEffect(() => {
    if (!selectedAsset) return;
    fetchTrendData();
  }, [selectedAsset, period, days]);

  const fetchTrendData = async () => {
    setLoading(true);
    try {
      const trendData = await oeeClient.getOeeTrend(selectedAsset, period, parseInt(days, 10));
      setData(trendData || []);
    } catch (error) {
      setData([]); // Or mock data if needed for display
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="glass border-border shadow-xl">
      <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between pb-2 border-b border-border space-y-4 md:space-y-0">
        <div>
          <CardTitle className="text-xl font-heading text-white">OEE Trend</CardTitle>
          <CardDescription>Track equipment performance over time</CardDescription>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <Select value={selectedAsset} onValueChange={setSelectedAsset}>
            <SelectTrigger className="w-[180px] border-border bg-background text-foreground">
              <SelectValue placeholder="Select Asset" />
            </SelectTrigger>
            <SelectContent>
              {assets.map((a: any) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name ?? a.id}
                </SelectItem>
              ))}
              {assets.length === 0 && (
                <SelectItem value="" disabled>
                  No assets found
                </SelectItem>
              )}
            </SelectContent>
          </Select>
          <Select value={period} onValueChange={(val: any) => setPeriod(val)}>
            <SelectTrigger className="w-[120px] bg-black/20 border-border text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
            </SelectContent>
          </Select>
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger className="w-[120px] bg-black/20 border-border text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 Days</SelectItem>
              <SelectItem value="30">Last 30 Days</SelectItem>
              <SelectItem value="90">Last 90 Days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="pt-6 h-[400px]">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="animate-spin text-primary" size={32} />
          </div>
        ) : data.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            No trend data available for the selected criteria.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis dataKey="date" stroke="rgba(255,255,255,0.5)" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }} />
              <YAxis stroke="rgba(255,255,255,0.5)" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }} domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(0,0,0,0.8)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                }}
                itemStyle={{ color: 'white', fontSize: '14px' }}
              />
              <Legend wrapperStyle={{ paddingTop: '20px' }} />
              <Line
                type="monotone"
                dataKey="oee"
                name="OEE %"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="availability"
                name="Availability %"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                opacity={0.6}
              />
              <Line
                type="monotone"
                dataKey="performance"
                name="Performance %"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
                opacity={0.6}
              />
              <Line
                type="monotone"
                dataKey="quality"
                name="Quality %"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={false}
                opacity={0.6}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
};
