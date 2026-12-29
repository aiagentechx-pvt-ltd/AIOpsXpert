"use client";

import { useEffect, useState } from 'react';
import type { BreakdownSummaryResponse } from '@aiopsxpert/api-contracts';
import { useAuth } from '@/context/AuthContext';
import { breakdownControlCenterClient } from '@/lib/api';
import { type BreakdownQuery, findRangeProblem, todayIn } from '@/lib/breakdown-filters';
import { readSummaryFailure, type SummaryFailure } from '@/lib/breakdown-summary-failure';

/** While `loading`, `summary` holds the previous figures, if there are any. */
type SummaryLoad =
  | { state: 'loading'; summary?: BreakdownSummaryResponse }
  | { state: 'ready'; summary: BreakdownSummaryResponse }
  | { state: SummaryFailure };

/** Loads the figures for the query, and again when it changes. Pass the same `query` object until its content changes. */
export function useBreakdownSummary(query: BreakdownQuery) {
  const { user, loading: isSessionLoading } = useAuth();
  const [load, setLoad] = useState<SummaryLoad>({ state: 'loading' });
  const [timeZone, setTimeZone] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const hasRangeProblem = findRangeProblem(query, todayIn(timeZone, new Date())) !== undefined;

  // A new token can belong to someone with other access, so what the old one loaded goes.
  // This must stay above the next effect, which keeps the figures it finds.
  useEffect(() => {
    setLoad({ state: 'loading' });
    setTimeZone(undefined);
  }, [user?.token]);

  useEffect(() => {
    // The API client has no token until the sign-in is read, so an earlier request would be refused.
    if (isSessionLoading || hasRangeProblem) return;

    let isOutdated = false;
    setLoad((current) => ({ state: 'loading', summary: 'summary' in current ? current.summary : undefined }));
    breakdownControlCenterClient.getSummary(query).then(
      (summary) => {
        if (isOutdated) return;
        setTimeZone(summary.range.timeZone);
        setLoad({ state: 'ready', summary });
      },
      (error: unknown) => {
        if (!isOutdated) setLoad({ state: readSummaryFailure(error) });
      }
    );
    return () => {
      isOutdated = true;
    };
  }, [isSessionLoading, user?.token, query, hasRangeProblem, attempt]);

  const shownLoad: SummaryLoad = hasRangeProblem ? { state: 'invalidPeriod' } : load;
  return { load: shownLoad, timeZone, retry: () => setAttempt((count) => count + 1) };
}
