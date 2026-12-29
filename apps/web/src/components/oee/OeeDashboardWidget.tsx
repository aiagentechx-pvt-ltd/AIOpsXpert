'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { oeeClient } from '@/lib/api';
import { hasOeePage, loadOeeSummary, type OeeSummary } from '@/lib/oee-summary';
import { Activity, AlertTriangle, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

export const OeeDashboardWidget = () => {
  const { user } = useAuth();
  return hasOeePage(user?.menuPermissions) ? <OeeCard /> : null;
};

/** A component of its own, so that a user without the OEE page never sends the request. */
const OeeCard = () => {
  const t = useTranslations('dashboard');
  const tCommon = useTranslations('common');
  const [summary, setSummary] = useState<OeeSummary>({ state: 'loading', records: [] });

  useEffect(() => {
    void loadOeeSummary(oeeClient.getOeeSummary()).then(setSummary);
  }, []);

  const getOeeColor = (oee: number) => {
    if (oee >= 85) return 'text-emerald-700 dark:text-emerald-400';
    if (oee >= 70) return 'text-amber-700 dark:text-amber-400';
    return 'text-rose-700 dark:text-rose-400';
  };

  const getOeeBg = (oee: number) => {
    if (oee >= 85) return 'bg-emerald-500/10 border-emerald-500/20';
    if (oee >= 70) return 'bg-amber-500/10 border-amber-500/20';
    return 'bg-rose-500/10 border-rose-500/20';
  };

  return (
    <Card className="glass border-border">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-lg font-heading text-foreground flex items-center gap-2">
          <Activity className="text-primary" size={20} />
          Equipment Effectiveness (OEE)
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        {summary.state === 'loading' && (
          <p role="status" className="text-sm text-muted-foreground">
            {tCommon('loading')}
          </p>
        )}
        {summary.state === 'loadFailed' && (
          <p role="alert" className="text-sm text-foreground">
            {t('oeeFailed')}
          </p>
        )}
        {summary.state === 'empty' && <p className="text-sm text-foreground">{t('oeeEmpty')}</p>}
        {summary.records.slice(0, 3).map((item, i) => (
          <div key={i} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">{item?.assetId?.substring(0, 8) || 'Unknown'}...</span>
              <div className="flex items-center gap-2">
                {item.oee < 60 && <AlertTriangle size={14} className="text-rose-500" />}
                <span className={`font-bold font-heading ${getOeeColor(item.oee)}`}>{item.oee}%</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className={`p-2 rounded border flex flex-col items-center justify-center ${getOeeBg(item.availability)}`}>
                <span className="text-[10px] text-foreground mb-1 uppercase tracking-wider">Avail</span>
                <span className={`text-sm font-semibold ${getOeeColor(item.availability)}`}>{item.availability}%</span>
              </div>
              <div className={`p-2 rounded border flex flex-col items-center justify-center ${getOeeBg(item.performance)}`}>
                <span className="text-[10px] text-foreground mb-1 uppercase tracking-wider">Perf</span>
                <span className={`text-sm font-semibold ${getOeeColor(item.performance)}`}>{item.performance}%</span>
              </div>
              <div className={`p-2 rounded border flex flex-col items-center justify-center ${getOeeBg(item.quality)}`}>
                <span className="text-[10px] text-foreground mb-1 uppercase tracking-wider">Qual</span>
                <span className={`text-sm font-semibold ${getOeeColor(item.quality)}`}>{item.quality}%</span>
              </div>
            </div>
          </div>
        ))}
        <div className="pt-2 flex justify-end border-t border-border">
          <Link href="/oee" className="text-xs text-foreground hover:underline flex items-center gap-1">
            View Full Report <ArrowRight size={12} />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};
