"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { findRangeProblem, MAX_RANGE_DAYS, PERIOD_PRESETS, type PeriodChoice } from '@/lib/breakdown-filters';

const FIELD_CLASS = 'h-11 border-slate-400 bg-background focus-visible:ring-2 dark:border-slate-500 dark:[color-scheme:dark]';
const PROBLEM_ID = 'breakdown-period-problem';

interface BreakdownPeriodPickerProps {
  period: PeriodChoice;
  /** The latest day a custom period may include, as YYYY-MM-DD. */
  today: string;
  /** Called only with a period that can be sent. */
  onChange: (period: PeriodChoice) => void;
}

export function BreakdownPeriodPicker({ period, today, onChange }: BreakdownPeriodPickerProps) {
  const t = useTranslations('breakdownControlCenter.filters');
  // What the user is entering. It differs from `period` while a custom range still has a problem.
  const [draft, setDraft] = useState<PeriodChoice>(period);
  const lastSentPeriod = useRef<PeriodChoice | undefined>(undefined);
  const problem = findRangeProblem(draft, today);
  const { preset, fromDate, toDate } = period;

  // The period can also change from outside, for example with the browser's Back button. A change made here comes back
  // a moment later, when the user may already have typed on, so it must not replace the draft. The fields are compared
  // one by one, because `period` is a new object on every render of the bar.
  useEffect(() => {
    const sent = lastSentPeriod.current;
    if (sent && sent.preset === preset && sent.fromDate === fromDate && sent.toDate === toDate) return;
    // Forget it, so that going back to that period later does update the draft.
    lastSentPeriod.current = undefined;
    setDraft({ preset, fromDate, toDate });
  }, [preset, fromDate, toDate]);

  const choose = (change: Partial<PeriodChoice>) => {
    const next = { ...draft, ...change };
    setDraft(next);
    if (findRangeProblem(next, today)) return;
    // Without dates for a preset, as the address bar returns it, so that the effect above recognises it.
    const sendable: PeriodChoice = next.preset === 'custom' ? next : { preset: next.preset };
    lastSentPeriod.current = sendable;
    onChange(sendable);
  };

  const dateField = (name: 'fromDate' | 'toDate') => (
    <div className="space-y-2">
      <Label htmlFor={`breakdown-${name}`}>{t(name)}</Label>
      <Input
        id={`breakdown-${name}`}
        type="date"
        max={today}
        value={(name === 'fromDate' ? draft.fromDate : draft.toDate) ?? ''}
        aria-invalid={problem !== undefined}
        aria-describedby={problem && PROBLEM_ID}
        className={FIELD_CLASS}
        onChange={(event) => choose({ [name]: event.target.value || undefined })}
      />
    </div>
  );

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="breakdown-period">{t('period')}</Label>
          <Select value={draft.preset} onValueChange={(value: PeriodChoice['preset']) => choose({ preset: value })}>
            <SelectTrigger id="breakdown-period" className={FIELD_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-background text-foreground">
              {PERIOD_PRESETS.map((each) => (
                <SelectItem key={each} value={each} className="min-h-11 focus:bg-muted focus:text-foreground">
                  {t(`preset.${each}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {draft.preset === 'custom' && dateField('fromDate')}
        {draft.preset === 'custom' && dateField('toDate')}
      </div>
      {problem && (
        <p id={PROBLEM_ID} role="alert" className="text-sm text-red-700 dark:text-red-400">
          {t(`rangeProblem.${problem}`, { max: MAX_RANGE_DAYS })}
        </p>
      )}
    </div>
  );
}
