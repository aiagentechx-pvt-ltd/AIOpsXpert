"use client";

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { BreakdownSummaryResponse } from '@aiopsxpert/api-contracts';
import { formatCount, formatMinutes } from '@/lib/breakdown-format';

const GRID_CLASS = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4';
const CARD_COUNT = 7;

interface BreakdownKpiCardsProps {
  kpis: BreakdownSummaryResponse['kpis'];
}

export function BreakdownKpiCards({ kpis }: BreakdownKpiCardsProps) {
  const t = useTranslations('breakdownControlCenter');
  const locale = useLocale();

  const minutesCard = (label: string, minutes: number | null) => (
    <KpiCard label={label} value={formatMinutes(minutes, locale)} spokenValue={minutes === null ? t('noValue') : undefined} />
  );

  return (
    <div className={GRID_CLASS}>
      <KpiCard label={t('kpi.breakdownCount')} value={formatCount(kpis.breakdownCount, locale)} />
      {minutesCard(t('kpi.totalDowntime'), kpis.totalDowntimeMinutes)}
      {minutesCard(t('kpi.averageDowntime'), kpis.averageDowntimeMinutes)}
      {minutesCard(t('kpi.meanTimeToRespond'), kpis.meanTimeToRespondMinutes)}
      {minutesCard(t('kpi.meanTimeToRepair'), kpis.meanTimeToRepairMinutes)}
      <KpiCard
        label={t('kpi.open')}
        value={formatCount(kpis.openCount, locale)}
        note={t('kpi.resolved', { count: formatCount(kpis.resolvedCount, locale) })}
      />
      <KpiCard label={t('kpi.pastSla')} value={formatCount(kpis.pastSlaCount, locale)} />
    </div>
  );
}

/** Stands in for the cards while the first figures load. */
export function BreakdownKpiPlaceholders() {
  return (
    <div aria-hidden className={GRID_CLASS}>
      {Array.from({ length: CARD_COUNT }, (_, card) => (
        <div key={card} className="h-28 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: string;
  /** What a screen reader says instead of a value that is only a sign. */
  spokenValue?: string;
  note?: string;
}

function KpiCard({ label, value, spokenValue = value, note }: KpiCardProps) {
  const name = [`${label}: ${spokenValue}`, note].filter(Boolean).join(', ');
  return (
    <div
      role="group"
      aria-label={name}
      tabIndex={0}
      className="rounded-lg border border-border bg-card p-5 text-card-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:focus-visible:outline-sky-400"
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums [overflow-wrap:anywhere]">{value}</p>
      {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}
