'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Activity, AlertTriangle, ShieldCheck, WifiOff } from 'lucide-react';
import { AssetHealthGauge } from './_components/AssetHealthGauge';
import { SensorReadingChart } from './_components/SensorReadingChart';
import { PowerConsumptionWidget } from './_components/PowerConsumptionWidget';
import { adminClient } from '@/lib/api';

type TimeRange = '1h' | '24h' | '7d' | '30d';

interface IotStats {
  activeDevices?: number;
  offlineDevices?: number;
  criticalAlerts?: number;
  healthyAssetsPercent?: number;
  topAssets?: Array<{ name: string; score: number; trend: string }>;
}

export default function IoTDashboardPage() {
  const [timeRange, setTimeRange] = useState<TimeRange>('24h');
  const [iotStats, setIotStats] = useState<IotStats>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminClient.getHealthScores()
      .then((data: any) => {
        const scores = Array.isArray(data) ? data : data?.data ?? [];
        setIotStats({
          activeDevices: scores.length,
          offlineDevices: scores.filter((s: any) => s.score < 20).length,
          criticalAlerts: scores.filter((s: any) => s.score < 50).length,
          healthyAssetsPercent: scores.length > 0
            ? Math.round((scores.filter((s: any) => s.score >= 70).length / scores.length) * 100)
            : 0,
          topAssets: scores.slice(0, 3).map((s: any) => ({
            name: s.assetName ?? s.name ?? s.id,
            score: s.score ?? 0,
            trend: s.trend ?? 'stable',
          })),
        });
      })
      .catch(() => setIotStats({}))
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: 'Active Devices', value: loading ? '—' : String(iotStats.activeDevices ?? 0), icon: Activity, status: undefined },
    { label: 'Offline Devices', value: loading ? '—' : String(iotStats.offlineDevices ?? 0), icon: WifiOff, status: 'warning' as const },
    { label: 'Critical Alerts', value: loading ? '—' : String(iotStats.criticalAlerts ?? 0), icon: AlertTriangle, status: 'danger' as const },
    { label: 'Healthy Assets', value: loading ? '—' : `${iotStats.healthyAssetsPercent ?? 0}%`, icon: ShieldCheck, status: 'success' as const },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">IoT Operations</h1>
          <p className="text-muted-foreground mt-1">Monitor asset health and sensor telemetry</p>
        </div>
        <div className="flex space-x-2">
          {(['1h', '24h', '7d', '30d'] as TimeRange[]).map((r) => (
            <Button key={r} variant={timeRange === r ? 'default' : 'outline'} onClick={() => setTimeRange(r)} size="sm">
              {r}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <Card key={i} className="bg-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-3xl font-bold mt-2 text-foreground">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-xl ${
                  stat.status === 'danger' ? 'bg-red-100 text-red-600 dark:bg-red-900/30' :
                  stat.status === 'warning' ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/30' :
                  stat.status === 'success' ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30' :
                  'bg-blue-100 text-blue-600 dark:bg-blue-900/30'
                }`}>
                  <stat.icon className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="h-full bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">Fleet Telemetry Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <SensorReadingChart timeRange={timeRange} data={[]} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="h-full bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">Critical Assets Health</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {(iotStats.topAssets ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No asset health data available.</p>
              ) : (
                (iotStats.topAssets ?? []).map((a, i) => (
                  <AssetHealthGauge key={i} assetName={a.name} score={a.score} trend={a.trend as any} />
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PowerConsumptionWidget timeRange={timeRange} />
      </div>
    </div>
  );
}
