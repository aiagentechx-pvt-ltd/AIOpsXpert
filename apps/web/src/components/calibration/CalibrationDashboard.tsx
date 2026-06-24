import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  FileCheck,
  TrendingUp,
  Percent
} from 'lucide-react';
import { CalibrationDashboard as CalibrationDashboardData } from '@aiopsxpert/domain';

interface CalibrationDashboardProps {
  data: CalibrationDashboardData | null;
  loading: boolean;
}

export function CalibrationDashboard({ data, loading }: CalibrationDashboardProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-2xl glass animate-pulse bg-background" />
        ))}
      </div>
    );
  }

  const metrics = [
    {
      title: 'Compliant Assets',
      value: data?.compliantCount || 0,
      icon: <CheckCircle2 className="text-emerald-500" size={20} />,
      color: 'emerald',
      suffix: 'Assets'
    },
    {
      title: 'Due Soon',
      value: data?.dueCount || 0,
      icon: <Clock className="text-amber-500" size={20} />,
      color: 'amber',
      suffix: 'Next 7 Days'
    },
    {
      title: 'Overdue',
      value: data?.overdueCount || 0,
      icon: <AlertCircle className="text-rose-500" size={20} />,
      color: 'rose',
      suffix: 'Requires Action'
    },
    {
      title: 'Compliance Rate',
      value: data ? Math.round(data.compliancePercentage) : 100,
      icon: <Percent className="text-primary" size={20} />,
      color: 'primary',
      suffix: 'ISO 17025 Target'
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
      {(Array.isArray(metrics) ? metrics : (metrics?.data && Array.isArray(metrics.data) ? metrics.data : [])).map((metric, idx) => (
        <Card key={idx} className="glass border-border hover:border-border transition-all overflow-hidden relative group">
          <div className={`absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full bg-${metric.color}-500/10 blur-2xl group-hover:bg-${metric.color}-500/20 transition-all`} />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-muted-foreground">{metric.title}</p>
              <div className={`w-10 h-10 rounded-xl bg-${metric.color}-500/10 flex items-center justify-center border border-${metric.color}-500/20`}>
                {metric.icon}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white font-heading">
              {metric.value}
              {metric.title === 'Compliance Rate' && '%'}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <TrendingUp size={12} className={metric.color === 'rose' ? 'text-rose-500 rotate-180' : 'text-emerald-500'} />
              {metric.suffix}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
