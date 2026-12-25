"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { BreakdownFilterOption, BreakdownFilterOptionsResponse } from '@aiopsxpert/api-contracts';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { breakdownControlCenterClient } from '@/lib/api';
import {
  type BreakdownFilterField,
  readBreakdownQuery,
  todayIn,
  withFilterToggled,
  withoutFilters,
  withPeriod,
} from '@/lib/breakdown-filters';
import { BreakdownPeriodPicker } from './BreakdownPeriodPicker';
import { FilterMultiSelect } from './FilterMultiSelect';

interface BreakdownFilterBarProps {
  /** The tenant's time zone, from the summary's `range.timeZone`. Leave it out until a summary has loaded. */
  timeZone?: string;
}

interface Filter {
  field: BreakdownFilterField;
  label: string;
  options: BreakdownFilterOption[];
  chosenIds: string[];
}

/** Period and filters of the Breakdown Control Center. The address bar holds them; read them with `readBreakdownQuery`. */
export function BreakdownFilterBar({ timeZone }: BreakdownFilterBarProps) {
  const t = useTranslations('breakdownControlCenter.filters');
  const searchParams = useSearchParams();
  const query = readBreakdownQuery(new URLSearchParams(searchParams?.toString()));
  const { options, hasFailed, load } = useFilterOptions();

  const filters: Filter[] = [
    { field: 'siteIds', label: t('site'), options: options?.sites ?? [], chosenIds: query.siteIds },
    { field: 'assetIds', label: t('asset'), options: options?.assets ?? [], chosenIds: query.assetIds },
    { field: 'assetCategoryIds', label: t('assetCategory'), options: options?.assetCategories ?? [], chosenIds: query.assetCategoryIds },
    { field: 'breakdownReasonIds', label: t('reason'), options: options?.breakdownReasons ?? [], chosenIds: query.breakdownReasonIds },
    { field: 'technicianUserIds', label: t('technician'), options: options?.technicians ?? [], chosenIds: query.technicianUserIds },
    {
      field: 'priorities',
      label: t('priority'),
      options: (options?.priorities ?? []).map((priority) => ({ id: priority, name: t(`priorityName.${priority}`) })),
      chosenIds: query.priorities,
    },
    {
      field: 'statuses',
      label: t('status'),
      options: (options?.statuses ?? []).map((status) => ({ id: status, name: t(`statusName.${status}`) })),
      chosenIds: query.statuses,
    },
  ];
  const hasFilters = filters.some((filter) => filter.chosenIds.length > 0);

  return (
    <section aria-label={t('title')} className="space-y-4 rounded-lg border border-border bg-card p-4 text-card-foreground">
      <BreakdownPeriodPicker
        period={{ preset: query.preset, fromDate: query.fromDate, toDate: query.toDate }}
        today={todayIn(timeZone, new Date())}
        onChange={(period) => updateAddressBar((params) => withPeriod(params, period))}
      />
      <div aria-busy={!options && !hasFailed} className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {filters.map(({ field, ...filter }) => (
          <FilterMultiSelect
            key={field}
            {...filter}
            disabled={!options}
            onToggle={(id) => updateAddressBar((params) => withFilterToggled(params, field, id))}
          />
        ))}
        <Button
          variant="ghost"
          disabled={!hasFilters}
          className="h-11 hover:bg-muted hover:text-foreground focus-visible:ring-2"
          onClick={() => updateAddressBar(withoutFilters)}
        >
          {t('clear')}
        </Button>
      </div>
      {hasFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700 dark:text-red-400">
          {t('loadFailed')}
          <Button variant="outline" className="h-11 border-slate-400 text-foreground hover:bg-muted hover:text-foreground dark:border-slate-500" onClick={load}>
            {t('retry')}
          </Button>
        </div>
      )}
    </section>
  );
}

/** Loads the options once the session is ready, because before that the client has no token to send. */
function useFilterOptions() {
  const { loading: isSessionLoading } = useAuth();
  const [options, setOptions] = useState<BreakdownFilterOptionsResponse>();
  const [hasFailed, setHasFailed] = useState(false);

  const load = useCallback(async () => {
    setHasFailed(false);
    try {
      setOptions(await breakdownControlCenterClient.getFilterOptions());
    } catch {
      setHasFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!isSessionLoading) void load();
  }, [isSessionLoading, load]);

  return { options, hasFailed, load };
}

/** Starts from the live address, not from the last render, so that two quick choices are both kept. */
function updateAddressBar(change: (params: URLSearchParams) => URLSearchParams): void {
  const { pathname, search, hash } = window.location;
  // Next.js updates `useSearchParams` when the history entry is replaced, without asking the server for the page again.
  window.history.replaceState(null, '', `${pathname}?${change(new URLSearchParams(search))}${hash}`);
}
