'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ConnectPayoutAccountRequest } from '@aiopsxpert/api-contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { findWrongFields, trimAccount } from '@/lib/payout-account-form';

interface PayoutAccountFormProps {
  /** What the tenant must allow in its account before it can connect. */
  serverAddresses: string[];
  isBusy: boolean;
  /** Settles when the attempt has ended, also when it failed. */
  onConnect: (account: ConnectPayoutAccountRequest) => Promise<void>;
}

/** Connects the account the tenant pays its vendors from. */
export const PayoutAccountForm: React.FC<PayoutAccountFormProps> = ({ serverAddresses, isBusy, onConnect }) => {
  const t = useTranslations('payoutAccount');
  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [showFieldErrors, setShowFieldErrors] = useState(false);

  const account = trimAccount({ keyId, keySecret, accountNumber });
  const wrongFields = findWrongFields(account);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    setShowFieldErrors(true);
    if (wrongFields.length > 0) return;

    await onConnect(account);
    // A secret that did not work must not stay on the page. The empty field is no mistake of the user.
    setKeySecret('');
    setShowFieldErrors(false);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-foreground">{t('allowlistTitle')}</h2>
        {serverAddresses.length > 0 ? (
          <>
            <p className="text-sm text-muted-foreground">{t('allowlistHelp')}</p>
            <ul className="space-y-1 font-mono text-sm text-foreground">
              {serverAddresses.map((address) => (
                <li key={address}>{address}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t('noServerAddresses')}</p>
        )}
      </section>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">{t('formTitle')}</h2>
        <AccountField
          id="payout-key-id"
          label={t('keyId')}
          text={keyId}
          error={showFieldErrors && wrongFields.includes('keyId') ? t('keyIdError') : undefined}
          onChange={setKeyId}
        />
        <AccountField
          id="payout-key-secret"
          label={t('keySecret')}
          text={keySecret}
          isSecret
          error={showFieldErrors && wrongFields.includes('keySecret') ? t('keySecretError') : undefined}
          onChange={setKeySecret}
        />
        <AccountField
          id="payout-account-number"
          label={t('accountNumber')}
          text={accountNumber}
          error={showFieldErrors && wrongFields.includes('accountNumber') ? t('accountNumberError') : undefined}
          onChange={setAccountNumber}
        />
        {/* Not `disabled` while a request runs: the button would lose the keyboard focus. */}
        <Button type="submit" className="min-h-11 text-slate-950 aria-disabled:opacity-50" aria-disabled={isBusy}>
          {isBusy ? t('connecting') : t('connect')}
        </Button>
      </form>
    </div>
  );
};

interface AccountFieldProps {
  id: string;
  label: string;
  text: string;
  /** Hides the text, and keeps the browser from filling in or offering to save a password. */
  isSecret?: boolean;
  /** Shown under the field; absent while the text is fine or has not been checked. */
  error?: string;
  onChange: (text: string) => void;
}

const AccountField: React.FC<AccountFieldProps> = ({ id, label, text, isSecret, error, onChange }) => {
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={isSecret ? 'password' : 'text'}
        autoComplete={isSecret ? 'new-password' : 'off'}
        spellCheck={false}
        value={text}
        onChange={(event) => onChange(event.target.value)}
        aria-required
        aria-invalid={error !== undefined}
        aria-describedby={error && errorId}
        className="h-11 border-slate-400 bg-white text-foreground focus-visible:ring-2 aria-[invalid=true]:border-red-600 dark:border-slate-500 dark:bg-slate-900"
      />
      {error && (
        <p id={errorId} role="alert" className="text-xs text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};
