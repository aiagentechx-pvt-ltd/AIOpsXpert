"use client";

import React from 'react';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { BreakdownSlaTargetResponse } from '@aiopsxpert/api-contracts';
import type { WorkOrderPriority } from '@aiopsxpert/domain';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SLA_PRIORITIES } from '@/lib/breakdown-sla-form';

interface BreakdownSlaListProps {
  targets: BreakdownSlaTargetResponse[];
  onEdit: (priority: WorkOrderPriority) => void;
}

/** One row for each priority, with or without a target: a table on wide screens, cards on a phone. */
export const BreakdownSlaList: React.FC<BreakdownSlaListProps> = ({ targets, onEdit }) => {
  const t = useTranslations('breakdownSla');
  const rows = SLA_PRIORITIES.map((priority) => ({
    priority,
    name: t(`priorities.${priority}`),
    target: targets.find((target) => target.priority === priority),
  }));

  return (
    <>
      <div className="hidden md:block rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-foreground font-semibold">{t('priority')}</TableHead>
              <TableHead className="text-foreground font-semibold">{t('response')}</TableHead>
              <TableHead className="text-foreground font-semibold">{t('repair')}</TableHead>
              <TableHead className="text-foreground font-semibold text-right">{t('actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ priority, name, target }) => (
              <TableRow key={priority} className="border-border">
                <TableHead scope="row" className="text-foreground font-medium">{name}</TableHead>
                {target ? (
                  <>
                    <TableCell>{t('minutes', { count: target.responseMinutes })}</TableCell>
                    <TableCell>{t('minutes', { count: target.repairMinutes })}</TableCell>
                  </>
                ) : (
                  <TableCell colSpan={2}><NotSet /></TableCell>
                )}
                <TableCell className="text-right"><EditButton priorityName={name} onClick={() => onEdit(priority)} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="space-y-3 md:hidden">
        {rows.map(({ priority, name, target }) => (
          <li key={priority} className="rounded-xl border border-border bg-card p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-foreground">{name}</h2>
              <EditButton priorityName={name} onClick={() => onEdit(priority)} />
            </div>
            {target ? (
              <dl className="grid grid-cols-2 gap-2">
                <dt className="text-muted-foreground">{t('response')}</dt>
                <dd className="text-foreground">{t('minutes', { count: target.responseMinutes })}</dd>
                <dt className="text-muted-foreground">{t('repair')}</dt>
                <dd className="text-foreground">{t('minutes', { count: target.repairMinutes })}</dd>
              </dl>
            ) : (
              <NotSet />
            )}
          </li>
        ))}
      </ul>
    </>
  );
};

function NotSet() {
  const t = useTranslations('breakdownSla');
  return (
    <div>
      <p className="text-foreground">{t('notSet')}</p>
      <p className="text-xs text-muted-foreground">{t('neverPastSla')}</p>
    </div>
  );
}

interface EditButtonProps {
  priorityName: string;
  onClick: () => void;
}

function EditButton({ priorityName, onClick }: EditButtonProps) {
  const t = useTranslations('breakdownSla');
  return (
    <Button variant="outline" className="min-h-11" aria-label={t('editTargets', { priority: priorityName })} onClick={onClick}>
      <Pencil size={16} aria-hidden />
      {t('edit')}
    </Button>
  );
}
