'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, ShieldAlert } from 'lucide-react';
import { Button } from '../ui/button';
import { useRouter } from 'next/navigation';
import { escalationClient } from '@/lib/api';

export interface EscalationAlert {
  taskId: string;
  workOrderId: string;
  title: string;
  priority: string;
  slaPercentage: number;
  status: 'amber' | 'orange' | 'red';
  triggers: string[];
  assignedRole: string;
}

export const EscalationAlertBanner = () => {
  const [alerts, setAlerts] = useState<EscalationAlert[]>([]);
  const router = useRouter();

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const response = await escalationClient.getActiveEscalations();
        const data = (response as any)?.data ?? response;
        if (Array.isArray(data)) {
          setAlerts(data);
        }
      } catch (error) {
        // Silently fail — escalation alerts are non-critical UI
      }
    };

    fetchAlerts();
    const interval = setInterval(fetchAlerts, 60000); // Poll every 60s
    return () => clearInterval(interval);
  }, []);

  if (alerts.length === 0) return null;

  const topAlert = alerts[0];
  const colorClass =
    topAlert.status === 'red'
      ? 'bg-red-500/10 border-red-500/20 text-red-800 dark:text-red-400'
      : topAlert.status === 'orange'
        ? 'bg-orange-500/10 border-orange-500/20 text-orange-800 dark:text-orange-400'
        : 'bg-amber-500/10 border-amber-500/20 text-amber-800 dark:text-amber-400';

  return (
    <div
      className={`p-4 rounded-lg border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 ${colorClass}`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`p-2 rounded-full ${
            topAlert.status === 'red' ? 'bg-red-500/20' : topAlert.status === 'orange' ? 'bg-orange-500/20' : 'bg-amber-500/20'
          }`}
        >
          {topAlert.status === 'red' ? <ShieldAlert size={20} /> : <AlertCircle size={20} />}
        </div>
        <div>
          <h4 className="font-bold text-sm">
            {topAlert.status === 'red' ? 'SLA Breached' : 'SLA Warning'}
            {alerts.length > 1 && ` (+${alerts.length - 1} more)`}
          </h4>
          <p className="text-xs mt-0.5">
            Work Order: <strong>{topAlert.title}</strong> is at {topAlert.slaPercentage}% SLA.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 w-full sm:w-auto">
        <Button
          variant="outline"
          size="sm"
          className="w-full sm:w-auto border-current/20 hover:bg-current/10"
          onClick={() => router.push(`/work-orders/${topAlert.workOrderId}`)}
        >
          View WO
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="w-full sm:w-auto gap-2 border-current/20 hover:bg-current/10"
          onClick={() => router.push(`/work-orders/${topAlert.workOrderId}?reassign=true`)}
        >
          Reassign <ArrowRight size={14} />
        </Button>
      </div>
    </div>
  );
};
