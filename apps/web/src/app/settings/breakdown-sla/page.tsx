"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { BreakdownSlaTargetResponse } from '@aiopsxpert/api-contracts';
import type { WorkOrderPriority } from '@aiopsxpert/domain';
import { BreakdownSlaDialog } from '@/components/settings/BreakdownSlaDialog';
import { BreakdownSlaList } from '@/components/settings/BreakdownSlaList';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { breakdownSlaClient } from '@/lib/api';
import { readRequestFailure, SLA_PRIORITIES } from '@/lib/breakdown-sla-form';

type LoadState = 'loading' | 'ready' | 'noAccess' | 'loadFailed';

export default function BreakdownSlaPage() {
  const t = useTranslations('breakdownSla');
  const { user, loading: signInLoading } = useAuth();
  const [targets, setTargets] = useState<BreakdownSlaTargetResponse[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [editedPriority, setEditedPriority] = useState<WorkOrderPriority | null>(null);
  const [savedPriority, setSavedPriority] = useState<WorkOrderPriority | null>(null);

  const reloadTargets = useCallback(async () => {
    const currentTargets = await breakdownSlaClient.list();
    setTargets(currentTargets);
    return currentTargets;
  }, []);

  const loadPage = useCallback(async () => {
    setLoadState('loading');
    try {
      await reloadTargets();
      setLoadState('ready');
    } catch (error) {
      setLoadState(readRequestFailure(error) === 'noAccess' ? 'noAccess' : 'loadFailed');
    }
  }, [reloadTargets]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  // A new token can belong to someone with other access, so it loads the page again.
  useEffect(() => {
    if (!signInLoading) void loadPage();
  }, [signInLoading, user?.token, loadPage]);

  const openDialog = (priority: WorkOrderPriority) => {
    setSavedPriority(null);
    setEditedPriority(priority);
  };

  const showSaved = (savedTargets: BreakdownSlaTargetResponse[]) => {
    setTargets(savedTargets);
    setSavedPriority(editedPriority);
    setEditedPriority(null);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-3 md:px-6 md:py-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-heading">{t('title')}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t('description')}</p>
      </div>

      <p role="status" className="text-sm text-emerald-800 dark:text-emerald-300">
        {savedPriority && t('saved', { priority: t(`priorities.${savedPriority}`) })}
      </p>

      {loadState === 'loading' && <LoadingRows />}
      {loadState === 'noAccess' && <p role="alert" className="text-sm text-foreground">{t('noAccess')}</p>}
      {loadState === 'loadFailed' && (
        <div role="alert" className="space-y-4 text-sm text-foreground">
          <p>{t('loadFailed')}</p>
          <Button variant="outline" className="min-h-11" onClick={loadPage}>{t('retry')}</Button>
        </div>
      )}
      {loadState === 'ready' && <BreakdownSlaList targets={targets} onEdit={openDialog} />}

      {editedPriority && (
        <BreakdownSlaDialog
          priority={editedPriority}
          target={targets.find((target) => target.priority === editedPriority)}
          onClose={() => setEditedPriority(null)}
          onSaved={showSaved}
          onReload={reloadTargets}
        />
      )}
    </div>
  );
}

function LoadingRows() {
  const t = useTranslations('common');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('loading')}</span>
      {SLA_PRIORITIES.map((priority) => (
        <div key={priority} className="h-14 animate-pulse motion-reduce:animate-none rounded-lg bg-muted" />
      ))}
    </div>
  );
}
