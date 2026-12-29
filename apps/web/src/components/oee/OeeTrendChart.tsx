'use client';

import React, { useCallback, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import type { OeeRecord } from '@aiopsxpert/domain';
import { useTranslations } from 'next-intl';
import { oeeClient, assetClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readList } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type TrendPoint = Pick<OeeRecord, 'oee' | 'availability' | 'performance' | 'quality'> & { date: string };

const loadAssets = async () => readList<AssetResponseDto>(await assetClient.listAssets());

export const OeeTrendChart: React.FC = () => {
  const t = useTranslations('common');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [days, setDays] = useState('30');
  const [selectedAsset, setSelectedAsset] = useState('');

  const { state: assetState, rows: assets } = useApiList(loadAssets);
  const loadTrend = useCallback(async () => {
    // The API gives a trend for one asset only, so there is nothing to ask for before the choice.
    if (!selectedAsset) return [];
    return readList<TrendPoint>(await oeeClient.getOeeTrend(selectedAsset, period, parseInt(days, 10)));
  }, [selectedAsset, period, days]);
  const { state: trendState, rows: trend } = useApiList(loadTrend);
  const mustSelectAsset = assets.length > 0 && !selectedAsset;
  const chartState = assetState === 'ready' ? trendState : assetState;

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
              {assets.map((asset) => (
                <SelectItem key={asset.id} value={asset.id}>
                  {asset.name}
                </SelectItem>
              ))}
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
        {mustSelectAsset && <p className="py-8 text-center text-sm text-foreground">{t('selectAssetForTrend')}</p>}
        {!mustSelectAsset && trend.length === 0 && <ListMessage state={chartState} />}
        {trend.length > 0 && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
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
