'use client';

import { useTranslations } from 'next-intl';
import type { ListState } from '@/lib/use-api-list';

/** Stands where a list has no rows, and says why. */
export function ListMessage({ state }: { state: ListState }) {
  const t = useTranslations('common');
  if (state === 'loading') {
    return (
      <p role="status" className="py-8 text-center text-sm text-foreground">
        {t('loading')}
      </p>
    );
  }
  if (state === 'loadFailed') {
    return (
      <p role="alert" className="py-8 text-center text-sm text-foreground">
        {t('loadFailed')}
      </p>
    );
  }
  return <p className="py-8 text-center text-sm text-foreground">{t('noData')}</p>;
}
