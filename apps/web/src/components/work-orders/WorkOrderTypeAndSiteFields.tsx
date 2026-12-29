'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { WorkOrderType } from '@aiopsxpert/domain';
import { Label } from '@/components/ui/label';
import type { Choice, Choices, RequiredField } from '@/lib/create-work-order-form';

interface WorkOrderTypeAndSiteFieldsProps {
  type?: WorkOrderType;
  siteId: string;
  sites: Choices;
  /** The required fields to show as missing. */
  missing: RequiredField[];
  onTypeChange: (type?: WorkOrderType) => void;
  onSiteChange: (siteId: string) => void;
}

export const WorkOrderTypeAndSiteFields: React.FC<WorkOrderTypeAndSiteFieldsProps> = ({
  type,
  siteId,
  sites,
  missing,
  onTypeChange,
  onSiteChange,
}) => {
  const t = useTranslations('workOrderForm');
  const tCommon = useTranslations('common');
  const types = Object.values(WorkOrderType);

  const siteProblem = () => {
    if (sites.state === 'failed') return t('sitesFailed');
    if (sites.state === 'ready' && sites.options.length === 0) return t('noSites');
    return missing.includes('siteId') ? t('siteMissing') : null;
  };

  return (
    <>
      <RequiredSelect
        id="wo-type"
        label={t('type')}
        placeholder={t('typePlaceholder')}
        value={type ?? ''}
        options={types.map((id) => ({ id, name: t(`types.${id}`) }))}
        problem={missing.includes('type') ? t('typeMissing') : null}
        onChange={(chosen) => onTypeChange(types.find((id) => id === chosen))}
      />
      <RequiredSelect
        id="wo-siteId"
        label={t('site')}
        placeholder={sites.state === 'loading' ? tCommon('loading') : t('sitePlaceholder')}
        value={siteId}
        options={sites.options}
        problem={siteProblem()}
        onChange={onSiteChange}
      />
    </>
  );
};

interface RequiredSelectProps {
  id: string;
  label: string;
  /** Shown while nothing is chosen. */
  placeholder: string;
  value: string;
  options: Choice[];
  problem: string | null;
  onChange: (value: string) => void;
}

const RequiredSelect: React.FC<RequiredSelectProps> = ({ id, label, placeholder, value, options, problem, onChange }) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>
      {label} <span aria-hidden>*</span>
    </Label>
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-required
      aria-invalid={problem !== null}
      aria-describedby={problem ? `${id}-problem` : undefined}
      className="w-full h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring aria-[invalid=true]:border-red-600"
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
    {problem && (
      <p id={`${id}-problem`} role="alert" className="text-xs text-red-700 dark:text-red-400">
        {problem}
      </p>
    )}
  </div>
);
