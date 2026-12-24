"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { BreakdownReasonResponse } from '@aiopsxpert/api-contracts';
import { BreakdownReasonDialog } from '@/components/settings/BreakdownReasonDialog';
import { BreakdownReasonList } from '@/components/settings/BreakdownReasonList';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { breakdownReasonClient } from '@/lib/api';
import { sortReasonsByName, withSavedReason } from '@/lib/breakdown-reason-form';
import { readRequestFailure } from '@/lib/breakdown-sla-form';

type LoadState = 'loading' | 'ready' | 'noAccess' | 'loadFailed';

/** The open dialog; `reasonId` is absent when it adds a reason. */
interface OpenDialog {
  reasonId?: string;
}

const ADD_REASON: OpenDialog = {};

const LOADING_ROW_COUNT = 4;

export default function BreakdownReasonsPage() {
  const t = useTranslations('breakdownReasons');
  const { user, loading: signInLoading } = useAuth();
  const [reasons, setReasons] = useState<BreakdownReasonResponse[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);

  const reloadReasons = useCallback(async () => {
    const currentReasons = sortReasonsByName(await breakdownReasonClient.listAll());
    setReasons(currentReasons);
    return currentReasons;
  }, []);

  const loadPage = useCallback(async () => {
    setLoadState('loading');
    try {
      await reloadReasons();
      setLoadState('ready');
    } catch (error) {
      setLoadState(readRequestFailure(error) === 'noAccess' ? 'noAccess' : 'loadFailed');
    }
  }, [reloadReasons]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  // A new token can belong to someone with other access, so it loads the page again.
  useEffect(() => {
    if (!signInLoading) void loadPage();
  }, [signInLoading, user?.token, loadPage]);

  const openDialog = (opened: OpenDialog) => {
    setSavedName(null);
    setDialog(opened);
  };

  const showSaved = (saved: BreakdownReasonResponse) => {
    setReasons((current) => withSavedReason(current, saved));
    setSavedName(saved.name);
    setDialog(null);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-3 md:px-6 md:py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-heading">{t('title')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t('description')}</p>
        </div>
        {loadState === 'ready' && (
          <Button className="min-h-11" onClick={() => openDialog(ADD_REASON)}>
            <Plus size={16} aria-hidden />
            {t('add')}
          </Button>
        )}
      </div>

      <p role="status" className="text-sm text-emerald-800 dark:text-emerald-300 [overflow-wrap:anywhere]">
        {savedName && t('saved', { name: savedName })}
      </p>

      {loadState === 'loading' && <LoadingRows />}
      {loadState === 'noAccess' && <p role="alert" className="text-sm text-foreground">{t('noAccess')}</p>}
      {loadState === 'loadFailed' && (
        <div role="alert" className="space-y-4 text-sm text-foreground">
          <p>{t('loadFailed')}</p>
          <Button variant="outline" className="min-h-11" onClick={loadPage}>{t('retry')}</Button>
        </div>
      )}
      {loadState === 'ready' && reasons.length === 0 && <EmptyList />}
      {loadState === 'ready' && reasons.length > 0 && (
        <BreakdownReasonList reasons={reasons} onEdit={(reason) => openDialog({ reasonId: reason.id })} />
      )}

      {dialog && (
        <BreakdownReasonDialog
          reason={reasons.find((reason) => reason.id === dialog.reasonId)}
          onClose={() => setDialog(null)}
          onSaved={showSaved}
          onReload={reloadReasons}
        />
      )}
    </div>
  );
}

function EmptyList() {
  const t = useTranslations('breakdownReasons');
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-16 text-center">
      <p className="text-sm font-medium text-foreground">{t('empty')}</p>
      <p className="text-xs text-muted-foreground mt-1">{t('emptyHelp')}</p>
    </div>
  );
}

function LoadingRows() {
  const t = useTranslations('common');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('loading')}</span>
      {Array.from({ length: LOADING_ROW_COUNT }, (_, row) => (
        <div key={row} className="h-14 animate-pulse motion-reduce:animate-none rounded-lg bg-muted" />
      ))}
    </div>
  );
}
