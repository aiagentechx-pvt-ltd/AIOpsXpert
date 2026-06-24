'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Zap, ShieldAlert } from 'lucide-react';
import { AnomalyScatterPlot } from '../_components/AnomalyScatterPlot';
import { ConfidenceIntervalChart } from '../_components/ConfidenceIntervalChart';

export default function PredictiveAnomaliesPage() {
  const anomalies = [
    { id: '1', asset: 'CNC Machine 01', type: 'Vibration', value: '12.5', expected: '4.2', score: '0.92', time: '10 mins ago' },
    { id: '2', asset: 'HVAC Chiller A', type: 'Temperature', value: '105', expected: '78', score: '0.85', time: '45 mins ago' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center">
          <ShieldAlert className="mr-3 h-8 w-8 text-rose-500" />
          Anomaly Detection
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Statistical and ML-based deviation monitoring</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent Outliers</CardTitle>
            <CardDescription>Detected deviations from established baselines</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(Array.isArray(anomalies) ? anomalies : (anomalies?.data && Array.isArray(anomalies.data) ? anomalies.data : [])).map((anom) => (
                <div key={anom.id} className="flex items-center justify-between p-4 border rounded-lg dark:border-slate-800 bg-rose-50/30 dark:bg-rose-900/10 border-rose-100 dark:border-rose-900/30">
                  <div className="flex items-center space-x-4">
                    <div className="p-2 bg-rose-100 text-rose-600 dark:bg-rose-900/50 rounded-lg">
                      <Zap className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-bold">{anom.asset}</h4>
                      <p className="text-xs text-slate-500">{anom.type} deviation detected</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-rose-600">{anom.value} <span className="text-xs text-slate-400 font-normal">vs {anom.expected}</span></div>
                    <div className="text-xs text-slate-400">{anom.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Confidence Interval Analysis</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ConfidenceIntervalChart />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Global Anomaly Distribution</CardTitle>
        </CardHeader>
        <CardContent className="h-[400px]">
          <AnomalyScatterPlot />
        </CardContent>
      </Card>
    </div>
  );
}
