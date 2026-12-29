'use client';

import React from 'react';
import { PmCategory } from '@aiopsxpert/domain';
import { RequiredSelect } from '@/components/RequiredSelect';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Choices } from '@/lib/create-work-order-form';
import type { PmScheduleField, PmScheduleForm } from '@/lib/pm-schedule-form';

interface PmScheduleFieldsProps {
  form: PmScheduleForm;
  assets: Choices;
  sites: Choices;
  templates: Choices;
  /** The fields to show as missing. */
  missing: PmScheduleField[];
  onChange: (changed: Partial<PmScheduleForm>) => void;
}

const CATEGORY_CHOICES = Object.values(PmCategory).map((id) => ({
  id,
  name: id === PmCategory.Hvac ? 'HVAC' : id.charAt(0).toUpperCase() + id.slice(1),
}));

export function pmFieldId(field: PmScheduleField): string {
  return `pm-${field}`;
}

export const PmScheduleFields: React.FC<PmScheduleFieldsProps> = ({ form, assets, sites, templates, missing, onChange }) => (
  <>
    <RequiredText
      field="name"
      label="Schedule title"
      placeholder="e.g. Monthly compressor inspection"
      value={form.name}
      problem={missing.includes('name') ? 'Enter a title.' : null}
      onChange={(name) => onChange({ name })}
    />
    <RequiredSelect
      id={pmFieldId('category')}
      label="Category"
      placeholder="Select a category…"
      value={form.category}
      options={CATEGORY_CHOICES}
      problem={missing.includes('category') ? 'Select a category.' : null}
      onChange={(category) => onChange({ category: category as PmScheduleForm['category'] })}
    />
    <ListSelect
      field="assetId"
      label="Asset"
      noun="asset"
      choices={assets}
      value={form.assetId}
      isMissing={missing.includes('assetId')}
      onChange={(assetId) => onChange({ assetId })}
    />
    <ListSelect
      field="siteId"
      label="Site"
      noun="site"
      choices={sites}
      value={form.siteId}
      isMissing={missing.includes('siteId')}
      onChange={(siteId) => onChange({ siteId })}
    />
    <ListSelect
      field="checklistTemplateId"
      label="Checklist template"
      noun="checklist template"
      choices={templates}
      value={form.checklistTemplateId}
      isMissing={missing.includes('checklistTemplateId')}
      onChange={(checklistTemplateId) => onChange({ checklistTemplateId })}
    />
    <RequiredText
      field="intervalDays"
      label="Repeat every … days"
      placeholder="e.g. 30"
      value={form.intervalDays}
      problem={missing.includes('intervalDays') ? 'Enter a whole number of at least 1.' : null}
      onChange={(intervalDays) => onChange({ intervalDays })}
    />
    <p className="text-xs text-muted-foreground">The first due date is that many days from today.</p>
  </>
);

interface ListSelectProps {
  field: PmScheduleField;
  label: string;
  /** What the list holds, in the singular, for the messages. */
  noun: string;
  choices: Choices;
  value: string;
  isMissing: boolean;
  onChange: (id: string) => void;
}

const ListSelect: React.FC<ListSelectProps> = ({ field, label, noun, choices, value, isMissing, onChange }) => (
  <RequiredSelect
    id={pmFieldId(field)}
    label={label}
    placeholder={choices.state === 'loading' ? 'Loading…' : `Select the ${noun}…`}
    value={value}
    options={choices.options}
    problem={listProblem(noun, choices, isMissing)}
    onChange={onChange}
  />
);

function listProblem(noun: string, { state, options }: Choices, isMissing: boolean): string | null {
  if (state === 'failed') return `The ${noun}s could not be loaded. Close this window and try again.`;
  if (state === 'ready' && options.length === 0) return `There is no ${noun} yet. Create one first.`;
  return isMissing ? `Select the ${noun}.` : null;
}

interface RequiredTextProps {
  field: PmScheduleField;
  label: string;
  placeholder: string;
  value: string;
  problem: string | null;
  onChange: (text: string) => void;
}

const RequiredText: React.FC<RequiredTextProps> = ({ field, label, placeholder, value, problem, onChange }) => {
  const id = pmFieldId(field);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label} <span aria-hidden>*</span>
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        inputMode={field === 'intervalDays' ? 'numeric' : undefined}
        aria-required
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : undefined}
        className="h-11 border-border bg-background text-foreground focus-visible:ring-ring aria-[invalid=true]:border-red-600"
      />
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-xs text-red-700 dark:text-red-400">
          {problem}
        </p>
      )}
    </div>
  );
};
