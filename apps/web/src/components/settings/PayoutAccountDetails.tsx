'use client';

import React, { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { PayoutAccountResponse } from '@aiopsxpert/api-contracts';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { webhookAddress } from '@/lib/payout-account-form';
import { PUBLIC_CONFIG } from '@/lib/public-config';

interface PayoutAccountDetailsProps {
  account: PayoutAccountResponse;
  /** Only there right after connecting, until the user says that it is saved. */
  webhookSecret?: string;
  isBusy: boolean;
  onSecretSaved: () => void;
  onTest: () => Promise<void>;
  /** Settles when the attempt has ended, also when it failed. */
  onRemove: () => Promise<void>;
}

/**
 * Shows the connected account, and tests or removes it. While a request runs, the buttons are `aria-disabled` and not
 * `disabled`, which would take the keyboard focus from them; the page ignores a second request.
 */
export const PayoutAccountDetails: React.FC<PayoutAccountDetailsProps> = ({
  account,
  webhookSecret,
  isBusy,
  onSecretSaved,
  onTest,
  onRemove,
}) => {
  const t = useTranslations('payoutAccount');
  const locale = useLocale();

  // The contract types it as a `Date`, but JSON brings it as a text.
  const testedAt = account.testedAt
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(account.testedAt))
    : t('notTested');

  return (
    <div className="max-w-2xl space-y-6">
      {account.mode === 'test' && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          {t('testModeNote')}
        </p>
      )}

      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Fact name={t('keyId')} value={account.keyId} />
        <Fact name={t('mode')} value={account.mode === 'test' ? t('testMode') : t('liveMode')} />
        <Fact name={t('accountNumber')} value={t('accountEnding', { lastFour: account.accountLastFour })} />
        <Fact name={t('lastTest')} value={testedAt} />
      </dl>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">{t('webhookTitle')}</h2>
        <CopyableText name={t('webhookAddress')} text={webhookAddress(PUBLIC_CONFIG.apiBaseUrl, account.webhookPath)} />
        {webhookSecret && (
          <>
            <CopyableText name={t('webhookSecret')} text={webhookSecret} />
            <p className="text-sm text-foreground">{t('secretShownOnce')}</p>
            <Button variant="outline" className="min-h-11 hover:bg-muted" onClick={onSecretSaved}>
              {t('secretSaved')}
            </Button>
          </>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          className="min-h-11 hover:bg-muted aria-disabled:opacity-50"
          onClick={onTest}
          aria-disabled={isBusy}
        >
          {t('test')}
        </Button>
        <RemoveAccountDialog isBusy={isBusy} onRemove={onRemove} />
      </div>
    </div>
  );
};

function Fact({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd className="break-all text-foreground">{value}</dd>
    </div>
  );
}

type CopyResult = 'copied' | 'copyFailed';

function CopyableText({ name, text }: { name: string; text: string }) {
  const t = useTranslations('payoutAccount');
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null);

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyResult('copied');
    } catch {
      // The browser refuses it without permission, and has no clipboard at all on a page without HTTPS.
      setCopyResult('copyFailed');
    }
  };

  return (
    <div className="space-y-1.5">
      <p className="text-sm text-muted-foreground">{name}</p>
      <div className="flex flex-wrap items-center gap-3">
        <code className="min-w-0 break-all rounded-md bg-muted px-3 py-2 text-sm text-foreground">{text}</code>
        <Button variant="outline" className="min-h-11 hover:bg-muted" onClick={copyText} aria-label={t('copyName', { name })}>
          {t('copy')}
        </Button>
        <span role="status" className="text-sm text-foreground">
          {copyResult && t(copyResult)}
        </span>
      </div>
    </div>
  );
}

function RemoveAccountDialog({ isBusy, onRemove }: Pick<PayoutAccountDetailsProps, 'isBusy' | 'onRemove'>) {
  const t = useTranslations('payoutAccount');
  const tCommon = useTranslations('common');
  const [isOpen, setIsOpen] = useState(false);

  const removeAndClose = async () => {
    await onRemove();
    setIsOpen(false);
  };

  /** Escape and the close button would otherwise hide that a removal is still running. */
  const changeUnlessBusy = (open: boolean) => {
    if (!isBusy) setIsOpen(open);
  };

  return (
    <Dialog open={isOpen} onOpenChange={changeUnlessBusy}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="min-h-11 text-red-700 hover:bg-muted aria-disabled:opacity-50 dark:text-red-400"
          aria-disabled={isBusy}
        >
          {t('remove')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px] bg-background border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">{t('removeTitle')}</DialogTitle>
          <DialogDescription>{t('removeQuestion')}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" className="min-h-11 hover:bg-muted" onClick={() => setIsOpen(false)} disabled={isBusy}>
            {tCommon('cancel')}
          </Button>
          <Button
            className="min-h-11 bg-red-700 text-white hover:bg-red-800 aria-disabled:opacity-50"
            onClick={removeAndClose}
            aria-disabled={isBusy}
          >
            {isBusy ? t('removing') : t('remove')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
