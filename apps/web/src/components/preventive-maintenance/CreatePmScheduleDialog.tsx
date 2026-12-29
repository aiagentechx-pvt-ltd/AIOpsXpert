'use client';

import React, { useEffect, useState } from 'react';
import { pmFieldId, PmScheduleFields } from '@/components/preventive-maintenance/PmScheduleFields';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/context/AuthContext';
import { assetClient, pmClient, siteClient, templateClient } from '@/lib/api';
import { LOADING_CHOICES, loadChoices, readRefusal } from '@/lib/create-work-order-form';
import { EMPTY_PM_SCHEDULE_FORM, missingFields, toCreatePmScheduleRequest, type PmScheduleForm } from '@/lib/pm-schedule-form';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const UNCONFIRMED = 'No confirmation came back. Check the list before you try again: the schedule may have been saved.';

export const CreatePmScheduleDialog: React.FC<Props> = ({ open, onClose, onSaved }) => {
  const { loading: signInLoading } = useAuth();
  const [form, setForm] = useState(EMPTY_PM_SCHEDULE_FORM);
  const [assets, setAssets] = useState(LOADING_CHOICES);
  const [sites, setSites] = useState(LOADING_CHOICES);
  const [templates, setTemplates] = useState(LOADING_CHOICES);
  const [showMissing, setShowMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const missing = showMissing ? missingFields(form) : [];
  const everyListHasOptions = [assets, sites, templates].every(({ options }) => options.length > 0);
  const change = (changed: Partial<PmScheduleForm>) => setForm((current) => ({ ...current, ...changed }));

  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_PM_SCHEDULE_FORM);
    setShowMissing(false);
    setError('');
  }, [open]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  useEffect(() => {
    if (!open || signInLoading) return;
    setAssets(LOADING_CHOICES);
    setSites(LOADING_CHOICES);
    setTemplates(LOADING_CHOICES);
    void loadChoices(assetClient.listAssets()).then(setAssets);
    void loadChoices(siteClient.listSites()).then(setSites);
    // This client takes the list out of its answer itself, so it is put back into `data`.
    void loadChoices(templateClient.listChecklistTemplates().then((data) => ({ data }))).then(setTemplates);
  }, [open, signInLoading]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !everyListHasOptions) return;
    setShowMissing(true);
    const [firstMissing] = missingFields(form);
    const { category } = form;
    // `!category` is among the missing fields; it is repeated for the compiler.
    if (firstMissing || !category) return document.getElementById(pmFieldId(firstMissing))?.focus();

    setSaving(true);
    setError('');
    try {
      await pmClient.createSchedule(toCreatePmScheduleRequest({ ...form, category }));
      onSaved();
      onClose();
    } catch (failure) {
      setError(readRefusal(failure) ?? UNCONFIRMED);
    } finally {
      setSaving(false);
    }
  };

  // Escape and the close button do nothing while a request runs: closing would hide its answer.
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !saving && onClose()}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto bg-background border-border">
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">New PM Schedule</DialogTitle>
            <DialogDescription>The new schedule is saved as a draft.</DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-4">
            <PmScheduleFields
              form={form}
              assets={assets}
              sites={sites}
              templates={templates}
              missing={missing}
              onChange={change}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <DialogFooter className="mt-6 gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            {/* Not `disabled` while a request runs: the button would lose the keyboard focus. */}
            <Button
              type="submit"
              className="min-h-11 aria-disabled:opacity-50"
              disabled={!everyListHasOptions}
              aria-disabled={saving}
            >
              {saving ? 'Creating…' : 'Create schedule'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
