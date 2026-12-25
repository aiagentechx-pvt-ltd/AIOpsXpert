"use client";

import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { BreakdownFilterOption } from '@aiopsxpert/api-contracts';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MAX_FILTER_VALUES } from '@/lib/breakdown-filters';

interface FilterMultiSelectProps {
  label: string;
  options: BreakdownFilterOption[];
  chosenIds: string[];
  disabled: boolean;
  onToggle: (id: string) => void;
}

export function FilterMultiSelect({ label, options, chosenIds, disabled, onToggle }: FilterMultiSelectProps) {
  const t = useTranslations('breakdownControlCenter.filters');
  const isFull = chosenIds.length >= MAX_FILTER_VALUES;
  const unavailableCount = chosenIds.filter((id) => !options.some((option) => option.id === id)).length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className="h-11 w-full justify-between border-slate-400 hover:bg-muted hover:text-foreground focus-visible:ring-2 dark:border-slate-500"
        >
          <span className="truncate">
            {chosenIds.length === 0 ? label : t('chosenCount', { label, count: chosenIds.length })}
          </span>
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-64 bg-background text-foreground">
        {options.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">{t('nothingToChoose')}</p>}
        {options.map((option) => {
          const isChosen = chosenIds.includes(option.id);
          return (
            <DropdownMenuCheckboxItem
              key={option.id}
              checked={isChosen}
              disabled={isFull && !isChosen}
              onCheckedChange={() => onToggle(option.id)}
              // The menu stays open, so that several values can be chosen in one go.
              onSelect={(event) => event.preventDefault()}
              className="min-h-11 focus:bg-muted focus:text-foreground"
            >
              {option.name}
            </DropdownMenuCheckboxItem>
          );
        })}
        {isFull && <p className="px-3 py-2 text-xs text-muted-foreground">{t('limitReached', { max: MAX_FILTER_VALUES })}</p>}
        {unavailableCount > 0 && (
          <p className="px-3 py-2 text-xs text-muted-foreground">{t('unavailable', { count: unavailableCount })}</p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
