"use client";

import React, { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { BreakdownSlaTargetResponse } from '@aiopsxpert/api-contracts';
import type { WorkOrderPriority } from '@aiopsxpert/domain';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SlaMinutesField } from '@/components/settings/SlaMinutesField';
import { breakdownSlaClient } from '@/lib/api';
import { parseSlaMinutes, readRequestFailure } from '@/lib/breakdown-sla-form';

interface BreakdownSlaDialogProps {
  priority: WorkOrderPriority;
  /** The target as it was last loaded; absent when the priority has none. */
  target?: BreakdownSlaTargetResponse;
  onClose: () => void;
  onSaved: (targets: BreakdownSlaTargetResponse[]) => void;
  /** Loads the targets again, which also gives this dialog its new `target`. */
  onReload: () => Promise<BreakdownSlaTargetResponse[]>;
}

/** The keys of the messages the dialog can show, in the `breakdownSla` texts. */
type DialogMessage = 'conflict' | 'reloadFailed' | 'noAccess' | 'saveFailed';

/** Sets the response and repair minutes of one priority. */
export const BreakdownSlaDialog: React.FC<BreakdownSlaDialogProps> = ({ priority, target, onClose, onSaved, onReload }) => {
  const t = useTranslations('breakdownSla');
  const tCommon = useTranslations('common');
  const openedFrom = useRef(document.activeElement);
  const [responseText, setResponseText] = useState(minutesText(target?.responseMinutes));
  const [repairText, setRepairText] = useState(minutesText(target?.repairMinutes));
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [message, setMessage] = useState<DialogMessage | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const responseMinutes = parseSlaMinutes(responseText);
  const repairMinutes = parseSlaMinutes(repairText);

  const reloadAfterConflict = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      const targets = await onReload();
      const current = targets.find((other) => other.priority === priority);
      setResponseText(minutesText(current?.responseMinutes));
      setRepairText(minutesText(current?.repairMinutes));
      setShowFieldErrors(false);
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
    setShowFieldErrors(true);
    if (responseMinutes === null || repairMinutes === null) return;

    setIsBusy(true);
    setMessage(null);
    try {
      const savedTargets = await breakdownSlaClient.saveAll({
        targets: [{ priority, responseMinutes, repairMinutes, expectedVersion: target?.version }],
      });
      onSaved(savedTargets);
    } catch (error) {
      const failure = readRequestFailure(error);
      if (failure === 'conflict') await reloadAfterConflict();
      else setMessage(failure === 'noAccess' ? 'noAccess' : 'saveFailed');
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
            <DialogTitle className="text-foreground">
              {t('dialogTitle', { priority: t(`priorities.${priority}`) })}
            </DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          {message && (
            <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
              {t(message)}
            </p>
          )}

          <div className="mt-4 grid gap-4">
            <SlaMinutesField
              id="sla-response"
              label={t('responseMinutes')}
              help={t('responseHelp')}
              text={responseText}
              isInvalid={showFieldErrors && responseMinutes === null}
              onChange={setResponseText}
            />
            <SlaMinutesField
              id="sla-repair"
              label={t('repairMinutes')}
              help={t('repairHelp')}
              text={repairText}
              isInvalid={showFieldErrors && repairMinutes === null}
              onChange={setRepairText}
            />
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

function minutesText(minutes?: number): string {
  return minutes === undefined ? '' : String(minutes);
}
