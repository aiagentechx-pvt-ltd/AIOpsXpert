"use client";

import React, { useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { BreakdownSummaryResponse } from '@aiopsxpert/api-contracts';
import { BreakdownFilterBar, updateAddressBar } from '@/components/breakdown-control-center/BreakdownFilterBar';
import { BreakdownKpiCards, BreakdownKpiPlaceholders } from '@/components/breakdown-control-center/BreakdownKpiCards';
import { useBreakdownSummary } from '@/components/breakdown-control-center/useBreakdownSummary';
import { Button } from '@/components/ui/button';
import { hasAnyFilter, readBreakdownQuery, withoutFilters } from '@/lib/breakdown-filters';
import { formatPeriod } from '@/lib/breakdown-format';

const BUTTON_CLASS =
  'min-h-11 border-slate-400 text-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-sky-700 dark:border-slate-500 dark:focus-visible:ring-sky-400';

export default function BreakdownControlCenterPage() {
  const t = useTranslations('breakdownControlCenter');
  const tCommon = useTranslations('common');
  const search = useSearchParams()?.toString();
  const query = useMemo(() => readBreakdownQuery(new URLSearchParams(search)), [search]);
  const { load, timeZone, retry } = useBreakdownSummary(query);
  const figures = useRef<HTMLElement>(null);

  // The button that was pressed goes away, so the focus moves to what replaces it.
  const pressAndFocusFigures = (action: () => void) => () => {
    action();
    figures.current?.focus();
  };
  const clearFilters = pressAndFocusFigures(() => updateAddressBar(withoutFilters));

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-3 md:px-6 md:py-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-heading">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
      </div>

      {load.state === 'noAccess' ? (
        <p role="alert" className="rounded-lg border border-border bg-card p-6 text-sm text-foreground">{t('noAccess')}</p>
      ) : (
        <>
          <BreakdownFilterBar timeZone={timeZone} />
          <section ref={figures} tabIndex={-1} aria-label={t('figures')} className="space-y-4 focus:outline-none">
            <p role="status" className="min-h-5 text-sm text-muted-foreground">
              {load.state === 'loading' && (load.summary ? t('updating') : tCommon('loading'))}
            </p>
            {load.state === 'loading' && !load.summary && <BreakdownKpiPlaceholders />}
            {load.state === 'invalidPeriod' && <p role="alert" className="text-sm text-foreground">{t('invalidPeriod')}</p>}
            {load.state === 'loadFailed' && (
              <div role="alert" className="space-y-4 text-sm text-foreground">
                <p>{t('loadFailed')}</p>
                <Button variant="outline" className={BUTTON_CLASS} onClick={pressAndFocusFigures(retry)}>
                  {t('filters.retry')}
                </Button>
              </div>
            )}
            {'summary' in load && load.summary && (
              <Figures
                summary={load.summary}
                onClearFilters={hasAnyFilter(query) ? clearFilters : undefined}
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}

interface FiguresProps {
  summary: BreakdownSummaryResponse;
  /** Left out when no filter is set. */
  onClearFilters?: () => void;
}

function Figures({ summary: { range, kpis }, onClearFilters }: FiguresProps) {
  const t = useTranslations('breakdownControlCenter');
  const locale = useLocale();
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {t('period', { period: formatPeriod(range, locale), timeZone: range.timeZone })}
      </p>
      <BreakdownKpiCards kpis={kpis} />
      {kpis.breakdownCount === 0 && (
        <div className="space-y-4 rounded-lg border border-border bg-card px-4 py-12 text-center">
          <p className="text-sm font-medium text-foreground">{t('empty')}</p>
          {onClearFilters && (
            <Button variant="outline" className={BUTTON_CLASS} onClick={onClearFilters}>{t('filters.clear')}</Button>
          )}
        </div>
      )}
    </>
  );
}
