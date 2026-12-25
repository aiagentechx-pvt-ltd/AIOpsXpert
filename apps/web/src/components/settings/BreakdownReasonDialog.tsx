"use client";

import React, { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { BreakdownReasonResponse } from '@aiopsxpert/api-contracts';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { breakdownReasonClient } from '@/lib/api';
import { parseReasonName, readSaveFailure, REASON_NAME_MAX_LENGTH } from '@/lib/breakdown-reason-form';

interface BreakdownReasonDialogProps {
  /** The reason as it was last loaded; absent when the user adds one. */
  reason?: BreakdownReasonResponse;
  onClose: () => void;
  onSaved: (saved: BreakdownReasonResponse) => void;
  /** Loads the reasons again, which also gives this dialog its new `reason`. */
  onReload: () => Promise<BreakdownReasonResponse[]>;
}

/** The keys of the messages the dialog can show, in the `breakdownReasons` texts. */
type DialogMessage = 'nameTaken' | 'conflict' | 'reloadFailed' | 'noAccess' | 'saveFailed';

/** Adds a breakdown reason, or renames, deactivates or reactivates one. */
export const BreakdownReasonDialog: React.FC<BreakdownReasonDialogProps> = ({ reason, onClose, onSaved, onReload }) => {
  const t = useTranslations('breakdownReasons');
  const tCommon = useTranslations('common');
  const openedFrom = useRef(document.activeElement);
  const [nameText, setNameText] = useState(reason?.name ?? '');
  const [isActive, setIsActive] = useState(reason?.isActive ?? true);
  const [showNameError, setShowNameError] = useState(false);
  const [message, setMessage] = useState<DialogMessage | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const name = parseReasonName(nameText);

  const reloadAfterConflict = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const reasons = await onReload();
      const current = reasons.find((other) => other.id === reason?.id);
      if (current) {
        setNameText(current.name);
        setIsActive(current.isActive);
      }
      setShowNameError(false);
      setMessage('conflict');
    } catch {
      // Whatever went wrong, the next step is the same: load again before saving.
      setMessage('reloadFailed');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    setShowNameError(true);
    if (name === null) return;

    setIsBusy(true);
    setMessage(null);
    try {
      const saved = reason
        ? await breakdownReasonClient.update(reason.id, { name, isActive, expectedVersion: reason.version })
        : await breakdownReasonClient.create({ name });
      onSaved(saved);
    } catch (error) {
      const failure = readSaveFailure(error);
      if (failure === 'conflict') await reloadAfterConflict();
      else setMessage(failure === 'failed' ? 'saveFailed' : failure);
    } finally {
      setIsBusy(false);
    }
  };

  /** Escape and the close button would otherwise hide the answer to a request that is still running. */
  const closeUnlessBusy = () => {
    if (!isBusy) onClose();
  };

  // The dialog has no trigger of its own, so without this a keyboard user would start again at the top of the page.
  const returnFocus = (event: Event) => {
    event.preventDefault();
    if (openedFrom.current instanceof HTMLElement) openedFrom.current.focus();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && closeUnlessBusy()}>
      <DialogContent className="sm:max-w-[480px] bg-background border-border" onCloseAutoFocus={returnFocus}>
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle className="text-foreground">{t(reason ? 'editTitle' : 'addTitle')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          {message && (
            <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
              {t(message)}
            </p>
          )}

          <div className="mt-4 grid gap-4">
            <ReasonNameField text={nameText} isInvalid={showNameError && name === null} onChange={setNameText} />
            {reason && <ActiveField isActive={isActive} onChange={setIsActive} />}
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={onClose} disabled={isBusy}>
              {tCommon('cancel')}
            </Button>
            {/* Not `disabled` while a request runs: the button would lose the keyboard focus. */}
            {message === 'reloadFailed' ? (
              <Button type="button" className="min-h-11 aria-disabled:opacity-50" onClick={reloadAfterConflict} aria-disabled={isBusy}>
                {t('retry')}
              </Button>
            ) : (
              <Button type="submit" className="min-h-11 aria-disabled:opacity-50" aria-disabled={isBusy}>
                {isBusy ? t('saving') : tCommon('save')}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

interface ReasonNameFieldProps {
  text: string;
  isInvalid: boolean;
  onChange: (text: string) => void;
}

/** No `maxLength`: it would cut a pasted name without a word. The message says the limit instead. */
function ReasonNameField({ text, isInvalid, onChange }: ReasonNameFieldProps) {
  const t = useTranslations('breakdownReasons');
  return (
    <div className="space-y-1.5">
      <Label htmlFor="reason-name">{t('nameLabel')}</Label>
      <Input
        id="reason-name"
        autoComplete="off"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        aria-required
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? 'reason-name-error' : undefined}
        className="h-11 border-slate-400 bg-white text-foreground focus-visible:ring-2 aria-[invalid=true]:border-red-600 dark:border-slate-500 dark:bg-slate-900"
      />
      {isInvalid && (
        <p id="reason-name-error" role="alert" className="text-xs text-red-700 dark:text-red-400">
          {t('invalidName', { max: REASON_NAME_MAX_LENGTH })}
        </p>
      )}
    </div>
  );
}

interface ActiveFieldProps {
  isActive: boolean;
  onChange: (isActive: boolean) => void;
}

function ActiveField({ isActive, onChange }: ActiveFieldProps) {
  const t = useTranslations('breakdownReasons');
  return (
    <div className="space-y-1.5">
      <div className="flex min-h-11 items-center gap-3">
        <Switch id="reason-active" checked={isActive} onCheckedChange={onChange} aria-describedby="reason-active-help" />
        <Label htmlFor="reason-active">{t('activeLabel')}</Label>
      </div>
      <p id="reason-active-help" className="text-xs text-muted-foreground">{t('activeHelp')}</p>
    </div>
  );
}
