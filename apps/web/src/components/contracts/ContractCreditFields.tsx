import React from 'react';
import { ContractCreditModel } from '@aiopsxpert/domain';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { needsUnitAmount, type ContractCreditForm, type CreditField } from '@/lib/contract-credit-form';

interface ContractCreditFieldsProps {
  form: ContractCreditForm;
  currencyCode: string;
  /** The fields to show as wrong. */
  problems: CreditField[];
  onChange: (changed: Partial<ContractCreditForm>) => void;
}

const CREDIT_MODELS = [
  { value: ContractCreditModel.None, label: 'No credit' },
  { value: ContractCreditModel.DailyCreditAmount, label: 'Amount per day' },
  { value: ContractCreditModel.FixedPerBreach, label: 'Amount per breach' },
  { value: ContractCreditModel.PercentOfMonthly, label: 'Percent of the monthly cost' },
  { value: ContractCreditModel.ProRataHours, label: 'Cost of the late hours' },
];

export const ContractCreditFields: React.FC<ContractCreditFieldsProps> = ({ form, currencyCode, problems, onChange }) => (
  <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <legend className="mb-2 text-sm font-semibold text-foreground">Credit for a late repair</legend>
    <div className="space-y-2">
      <Label htmlFor="creditModel">Credit model</Label>
      <select
        id="creditModel"
        value={form.creditModel}
        onChange={(event) => {
          const chosen = CREDIT_MODELS.find(({ value }) => value === event.target.value);
          if (chosen) onChange({ creditModel: chosen.value });
        }}
        aria-invalid={problems.includes('creditModel')}
        aria-describedby={problems.includes('creditModel') ? 'creditModel-problem' : undefined}
        className="h-11 w-full scroll-mb-12 rounded-md border border-border bg-background px-3 text-sm text-foreground aria-[invalid=true]:border-red-600"
      >
        {CREDIT_MODELS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {problems.includes('creditModel') && (
        <Problem id="creditModel-problem">This credit is a part of the cost. Enter a cost per period first.</Problem>
      )}
    </div>
    {needsUnitAmount(form.creditModel) && (
      <NumberField
        id="unitAmount"
        label={amountLabel(form.creditModel, currencyCode)}
        value={form.unitAmount}
        isRequired
        problem={problems.includes('unitAmount') ? 'Enter a number above 0, with at most two decimals.' : null}
        onChange={(unitAmount) => onChange({ unitAmount })}
      />
    )}
    {form.creditModel !== ContractCreditModel.None && (
      <>
        <NumberField
          id="capPerMonth"
          label={`Most credit per month (${currencyCode})`}
          help="Empty for no limit. 0 gives no credit at all."
          value={form.capPerMonth}
          problem={problems.includes('capPerMonth') ? 'Enter 0 or more, with at most two decimals.' : null}
          onChange={(capPerMonth) => onChange({ capPerMonth })}
        />
        <NumberField
          id="graceMinutes"
          label="Grace period (minutes)"
          help="A repair that is late by no more than this earns no credit."
          value={form.graceMinutes}
          problem={problems.includes('graceMinutes') ? 'Enter whole minutes, 0 or more.' : null}
          onChange={(graceMinutes) => onChange({ graceMinutes })}
        />
      </>
    )}
  </fieldset>
);

function amountLabel(model: ContractCreditModel, currencyCode: string): string {
  if (model === ContractCreditModel.PercentOfMonthly) return 'Percent of the monthly cost (%)';
  return model === ContractCreditModel.DailyCreditAmount
    ? `Credit per day (${currencyCode})`
    : `Credit per breach (${currencyCode})`;
}

interface NumberFieldProps {
  /** The field's own name: the form puts the focus on the first wrong field by it. */
  id: CreditField;
  label: string;
  help?: string;
  value: string;
  isRequired?: boolean;
  problem: string | null;
  onChange: (text: string) => void;
}

const NumberField: React.FC<NumberFieldProps> = ({ id, label, help, value, isRequired = false, problem, onChange }) => (
  <div className="space-y-2">
    <Label htmlFor={id}>
      {label} {isRequired && <span aria-hidden>*</span>}
    </Label>
    <Input
      id={id}
      inputMode="decimal"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-required={isRequired}
      aria-invalid={problem !== null}
      aria-describedby={`${id}-help ${id}-problem`}
      className="h-11 scroll-mb-12 border-border bg-background text-foreground aria-[invalid=true]:border-red-600"
    />
    {help && (
      <p id={`${id}-help`} className="text-xs text-muted-foreground">
        {help}
      </p>
    )}
    {problem && <Problem id={`${id}-problem`}>{problem}</Problem>}
  </div>
);

const Problem: React.FC<React.PropsWithChildren<{ id: string }>> = ({ id, children }) => (
  <p id={id} role="alert" className="text-xs text-red-700 dark:text-red-400">
    {children}
  </p>
);
