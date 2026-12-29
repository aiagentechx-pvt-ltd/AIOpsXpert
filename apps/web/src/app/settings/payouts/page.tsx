'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ConnectPayoutAccountRequest, NoPayoutAccountResponse, PayoutAccountResponse } from '@aiopsxpert/api-contracts';
import { PayoutAccountDetails } from '@/components/settings/PayoutAccountDetails';
import { PayoutAccountForm } from '@/components/settings/PayoutAccountForm';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { payoutClient } from '@/lib/api';
import { readRequestFailure } from '@/lib/breakdown-sla-form';
import { readRefusal } from '@/lib/payout-account-form';

type LoadState = 'loading' | 'ready' | 'noAccess' | 'loadFailed';
type CurrentAccount = PayoutAccountResponse | NoPayoutAccountResponse;

/**
 * Kept apart from the account, because no later answer about the account holds the secret.
 * The id keeps it from being shown with another account, which a reload can bring.
 */
interface NewWebhookSecret {
  accountId: string;
  value: string;
}

export default function PayoutAccountPage() {
  const t = useTranslations('payoutAccount');
  const { user, loading: signInLoading } = useAuth();
  const [account, setAccount] = useState<CurrentAccount | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [newSecret, setNewSecret] = useState<NewWebhookSecret | null>(null);
  const [success, setSuccess] = useState('');
  const [problem, setProblem] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const loadPage = useCallback(async () => {
    setLoadState('loading');
    setNewSecret(null);
    try {
      setAccount(await payoutClient.findAccount());
      setLoadState('ready');
    } catch (error) {
      setLoadState(readRequestFailure(error) === 'noAccess' ? 'noAccess' : 'loadFailed');
    }
  }, []);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  // A new token can belong to someone with other access, so it loads the page again.
  useEffect(() => {
    if (!signInLoading) void loadPage();
  }, [signInLoading, user?.token, loadPage]);

  /** Returns `null` when this fails too: the user must hear about the failed change, not about a second failure. */
  const reloadAccount = async (): Promise<CurrentAccount | null> => {
    try {
      const current = await payoutClient.findAccount();
      setAccount(current);
      return current;
    } catch {
      return null;
    }
  };

  /** Sends one change at a time: a second connection would replace the first, and with it the webhook secret. */
  const runChange = async (change: () => Promise<void>, describeLostAnswer: (current: CurrentAccount | null) => string) => {
    if (isBusy) return;
    setIsBusy(true);
    setSuccess('');
    setProblem('');
    try {
      await change();
    } catch (error) {
      // The change may have been saved, or someone else may have changed the account.
      const current = await reloadAccount();
      setProblem(readRefusal(error) ?? describeLostAnswer(current));
    } finally {
      setIsBusy(false);
    }
  };

  const connect = (request: ConnectPayoutAccountRequest) =>
    runChange(
      async () => {
        const { webhookSecret, ...connected } = await payoutClient.connectAccount(request);
        setAccount(connected);
        setNewSecret({ accountId: connected.id, value: webhookSecret });
        setSuccess(t('connected'));
      },
      (current) => t(current?.connected ? 'secretNotShown' : 'connectUnconfirmed'),
    );

  const testConnection = () =>
    runChange(
      async () => {
        setAccount(await payoutClient.testAccount());
        setSuccess(t('testPassed'));
      },
      () => t('testUnconfirmed'),
    );

  const remove = () =>
    runChange(
      async () => {
        await payoutClient.removeAccount();
        setSuccess(t('removed'));
        await loadPage();
      },
      (current) => t(current?.connected === false ? 'removed' : 'removeUnconfirmed'),
    );

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-3 md:px-6 md:py-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-heading">{t('title')}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t('description')}</p>
      </div>

      <p role="status" className="text-sm text-emerald-800 dark:text-emerald-300">
        {success}
      </p>
      {problem && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
        >
          {problem}
        </p>
      )}

      {loadState === 'loading' && <LoadingRow />}
      {loadState === 'noAccess' && (
        <p role="alert" className="text-sm text-foreground">
          {t('noAccess')}
        </p>
      )}
      {loadState === 'loadFailed' && (
        <div role="alert" className="space-y-4 text-sm text-foreground">
          <p>{t('loadFailed')}</p>
          <Button variant="outline" className="min-h-11" onClick={loadPage}>
            {t('retry')}
          </Button>
        </div>
      )}
      {loadState === 'ready' && account?.connected === false && (
        <PayoutAccountForm serverAddresses={account.serverAddresses} isBusy={isBusy} onConnect={connect} />
      )}
      {loadState === 'ready' && account?.connected && (
        <PayoutAccountDetails
          account={account}
          webhookSecret={newSecret?.accountId === account.id ? newSecret.value : undefined}
          isBusy={isBusy}
          onSecretSaved={() => setNewSecret(null)}
          onTest={testConnection}
          onRemove={remove}
        />
      )}
    </div>
  );
}

function LoadingRow() {
  const t = useTranslations('common');
  return (
    <div role="status">
      <span className="sr-only">{t('loading')}</span>
      <div className="h-48 animate-pulse motion-reduce:animate-none rounded-lg bg-muted" />
    </div>
  );
}
