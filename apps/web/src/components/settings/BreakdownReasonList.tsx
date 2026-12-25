"use client";

import React from 'react';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { BreakdownReasonResponse } from '@aiopsxpert/api-contracts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface BreakdownReasonListProps {
  reasons: BreakdownReasonResponse[];
  onEdit: (reason: BreakdownReasonResponse) => void;
}

/** Every reason, deactivated ones included: a table on wide screens, cards on a phone. */
export const BreakdownReasonList: React.FC<BreakdownReasonListProps> = ({ reasons, onEdit }) => {
  const t = useTranslations('breakdownReasons');
  return (
    <>
      <div className="hidden md:block rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-foreground font-semibold">{t('name')}</TableHead>
              <TableHead className="text-foreground font-semibold">{t('status')}</TableHead>
              <TableHead className="text-foreground font-semibold text-right">{t('actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reasons.map((reason) => (
              <TableRow key={reason.id} className="border-border">
                <TableHead scope="row" className="text-foreground font-medium [overflow-wrap:anywhere]">{reason.name}</TableHead>
                <TableCell><StatusBadge isActive={reason.isActive} /></TableCell>
                <TableCell className="text-right">
                  <EditButton name={reason.name} onClick={() => onEdit(reason)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="space-y-3 md:hidden">
        {reasons.map((reason) => (
          <li key={reason.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="space-y-2">
              <h2 className="font-medium text-foreground [overflow-wrap:anywhere]">{reason.name}</h2>
              <StatusBadge isActive={reason.isActive} />
            </div>
            <EditButton name={reason.name} onClick={() => onEdit(reason)} />
          </li>
        ))}
      </ul>
    </>
  );
};

function StatusBadge({ isActive }: { isActive: boolean }) {
  const t = useTranslations('breakdownReasons');
  return isActive ? (
    <Badge variant="outline" className="border-emerald-600 text-emerald-800 dark:border-emerald-500/50 dark:text-emerald-300">
      {t('active')}
    </Badge>
  ) : (
    <Badge variant="outline" className="border-border text-muted-foreground">{t('inactive')}</Badge>
  );
}

interface EditButtonProps {
  name: string;
  onClick: () => void;
}

function EditButton({ name, onClick }: EditButtonProps) {
  const t = useTranslations('breakdownReasons');
  return (
    <Button variant="outline" className="min-h-11" aria-label={t('editReason', { name })} onClick={onClick}>
      <Pencil size={16} aria-hidden />
      {t('edit')}
    </Button>
  );
}
