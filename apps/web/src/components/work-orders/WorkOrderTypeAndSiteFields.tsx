'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { WorkOrderType } from '@aiopsxpert/domain';
import { RequiredSelect } from '@/components/RequiredSelect';
import type { Choices, RequiredField } from '@/lib/create-work-order-form';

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
