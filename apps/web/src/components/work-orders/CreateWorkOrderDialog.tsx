'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { WorkOrderPriority } from '@aiopsxpert/domain';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WorkOrderTypeAndSiteFields } from '@/components/work-orders/WorkOrderTypeAndSiteFields';
import { useAuth } from '@/context/AuthContext';
import { assetClient, siteClient, woClient } from '@/lib/api';
import {
  EMPTY_WORK_ORDER_FORM,
  LOADING_CHOICES,
  loadChoices,
  missingFields,
  readRefusal,
  toCreateWorkOrderRequest,
  type Choices,
  type WorkOrderForm,
} from '@/lib/create-work-order-form';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const CreateWorkOrderDialog: React.FC<Props> = ({ open, onClose, onSaved }) => {
  const t = useTranslations('workOrderForm');
  const tPriority = useTranslations('breakdownSla.priorities');
  const tCommon = useTranslations('common');
  const { loading: signInLoading } = useAuth();
  const [form, setForm] = useState(EMPTY_WORK_ORDER_FORM);
  const [sites, setSites] = useState<Choices>(LOADING_CHOICES);
  const [assets, setAssets] = useState<Choices>(LOADING_CHOICES);
  const [showMissing, setShowMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const missing = showMissing ? missingFields(form) : [];
  const change = (changed: Partial<WorkOrderForm>) => setForm((current) => ({ ...current, ...changed }));

  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_WORK_ORDER_FORM);
    setShowMissing(false);
    setError('');
  }, [open]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  useEffect(() => {
    if (!open || signInLoading) return;
    setSites(LOADING_CHOICES);
    setAssets(LOADING_CHOICES);
    void loadChoices(siteClient.listSites()).then(setSites);
    void loadChoices(assetClient.listAssets()).then(setAssets);
  }, [open, signInLoading]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setShowMissing(true);
    const [firstMissing] = missingFields(form);
    const { type } = form;
    // `!type` is among the missing fields; it is repeated for the compiler.
    if (firstMissing || !type) return document.getElementById(`wo-${firstMissing}`)?.focus();

    setSaving(true);
    setError('');
    try {
      await woClient.createWorkOrder(toCreateWorkOrderRequest({ ...form, type }));
      onSaved();
      onClose();
    } catch (failure) {
      setError(readRefusal(failure) ?? t('unconfirmed'));
    } finally {
      setSaving(false);
    }
  };

  // Escape and the close button do nothing while a request runs: closing would hide its answer.
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !saving && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto bg-background border-border">
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">{t('title')}</DialogTitle>
          </DialogHeader>

          <div className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wo-title">
                {t('titleLabel')} <span aria-hidden>*</span>
              </Label>
              <Input
                id="wo-title"
                value={form.title}
                onChange={(event) => change({ title: event.target.value })}
                placeholder={t('titlePlaceholder')}
                aria-required
                aria-invalid={missing.includes('title')}
                aria-describedby={missing.includes('title') ? 'wo-title-problem' : undefined}
                className="h-11 border-border bg-background text-foreground focus-visible:ring-ring aria-[invalid=true]:border-red-600"
              />
              {missing.includes('title') && (
                <p id="wo-title-problem" role="alert" className="text-xs text-red-700 dark:text-red-400">
                  {t('titleMissing')}
                </p>
              )}
            </div>

            <WorkOrderTypeAndSiteFields
              type={form.type}
              siteId={form.siteId}
              sites={sites}
              missing={missing}
              onTypeChange={(type) => change({ type })}
              onSiteChange={(siteId) => change({ siteId })}
            />

            <div className="space-y-1.5">
              <Label htmlFor="wo-desc">{t('description')}</Label>
              <Input
                id="wo-desc"
                value={form.description}
                onChange={(event) => change({ description: event.target.value })}
                placeholder={t('descriptionPlaceholder')}
                className="h-11 border-border bg-background text-foreground focus-visible:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wo-asset">{t('asset')}</Label>
              <select
                id="wo-asset"
                value={form.assetId}
                onChange={(event) => change({ assetId: event.target.value })}
                className="w-full h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">{assets.state === 'loading' ? tCommon('loading') : t('noAsset')}</option>
                {assets.options.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name}
                  </option>
                ))}
              </select>
              {assets.state === 'failed' && (
                <p role="status" className="text-xs text-muted-foreground">
                  {t('assetsFailed')}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label id="wo-priority">{t('priority')}</Label>
              <div role="group" aria-labelledby="wo-priority" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.values(WorkOrderPriority).map((priority) => (
                  <button
                    key={priority}
                    type="button"
                    aria-pressed={form.priority === priority}
                    onClick={() => change({ priority })}
                    className={`min-h-11 rounded-lg border text-center text-xs font-bold uppercase transition-all ${
                      form.priority === priority
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'bg-background border-border text-muted-foreground hover:border-primary/50'
                    }`}
                  >
                    {tPriority(priority)}
                  </button>
                ))}
              </div>
            </div>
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
              {tCommon('cancel')}
            </Button>
            {/* Not `disabled` while a request runs: the button would lose the keyboard focus. */}
            <Button type="submit" className="min-h-11 aria-disabled:opacity-50" aria-disabled={saving}>
              {saving ? t('creating') : t('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
