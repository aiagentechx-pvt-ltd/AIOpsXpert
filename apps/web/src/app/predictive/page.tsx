'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Brain, TrendingUp, AlertCircle, Clock } from 'lucide-react';
import { TrendChart } from './_components/TrendChart';
import { RiskHeatmap } from './_components/RiskHeatmap';

export default function PredictivePage() {
  const alerts = [
    { asset: 'HVAC Chiller A', risk: 'Critical', probability: '85%', estTime: '48h', reason: 'Increasing Vibration' },
    { asset: 'Conveyor Motor B', risk: 'Warning', probability: '42%', estTime: '12d', reason: 'High Temperature Spike' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center">
            <Brain className="mr-3 h-8 w-8 text-indigo-500" />
            Predictive Maintenance
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">AI-driven failure probability and trend analysis</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk Heatmap */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Asset Risk Portfolio</CardTitle>
            <CardDescription>Probability vs Criticality matrix</CardDescription>
          </CardHeader>
          <CardContent className="h-[400px]">
            <RiskHeatmap />
          </CardContent>
        </Card>

        {/* Critical Predictions */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Near-Term Failure Predictions</CardTitle>
            <CardDescription>High-confidence maintenance recommendations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(Array.isArray(alerts) ? alerts : (alerts?.data && Array.isArray(alerts.data) ? alerts.data : [])).map((alert, i) => (
                <div key={i} className="flex items-center justify-between p-4 border rounded-xl bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center space-x-4">
                    <div className={`p-3 rounded-full ${alert.risk === 'Critical' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
                      <AlertCircle className="h-6 w-6" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-slate-100">{alert.asset}</h4>
                      <p className="text-sm text-slate-500">{alert.reason}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <Badge variant={alert.risk === 'Critical' ? 'destructive' : 'default'} className={alert.risk === 'Warning' ? 'bg-amber-500 hover:bg-amber-600' : ''}>
                        {alert.risk} Risk
                      </Badge>
                      <span className="text-lg font-bold">{alert.probability}</span>
                    </div>
                    <div className="flex items-center text-sm text-slate-500 mt-1">
                      <Clock className="h-3 w-3 mr-1" />
                      Est. Time: {alert.estTime}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Trend Analysis Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <TrendingUp className="mr-2 h-5 w-5 text-emerald-500" />
            Vibration Trend Analysis (7-Day Rolling Window)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-[400px]">
          <TrendChart />
        </CardContent>
      </Card>
    </div>
  );
}
