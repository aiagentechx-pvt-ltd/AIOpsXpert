"use client";

import React from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_SLA_TARGET_MINUTES } from '@/lib/breakdown-sla-form';

interface SlaMinutesFieldProps {
  id: string;
  label: string;
  /** Says from when to when the minutes are counted. */
  help: string;
  text: string;
  isInvalid: boolean;
  onChange: (text: string) => void;
}

/** A text field rather than a number field, which reports an unreadable entry as empty. */
export const SlaMinutesField: React.FC<SlaMinutesFieldProps> = ({ id, label, help, text, isInvalid, onChange }) => {
  const t = useTranslations('breakdownSla');
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        aria-required
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? `${errorId} ${helpId}` : helpId}
        className="h-11 border-slate-400 bg-white text-foreground focus-visible:ring-2 aria-[invalid=true]:border-red-600 dark:border-slate-500 dark:bg-slate-900"
      />
      {isInvalid && (
        <p id={errorId} role="alert" className="text-xs text-red-700 dark:text-red-400">
          {t('invalidMinutes', { max: MAX_SLA_TARGET_MINUTES })}
        </p>
      )}
      <p id={helpId} className="text-xs text-muted-foreground">{help}</p>
    </div>
  );
};
