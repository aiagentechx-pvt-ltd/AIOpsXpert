import React from 'react';
import { Label } from '@/components/ui/label';
import type { Choice } from '@/lib/create-work-order-form';

interface RequiredSelectProps {
  id: string;
  label: string;
  /** Shown while nothing is chosen. */
  placeholder: string;
  value: string;
  options: Choice[];
  problem: string | null;
  onChange: (value: string) => void;
}

/** A select with its label, which shows `problem` when nothing is chosen. */
export const RequiredSelect: React.FC<RequiredSelectProps> = ({ id, label, placeholder, value, options, problem, onChange }) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>
      {label} <span aria-hidden>*</span>
    </Label>
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-required
      aria-invalid={problem !== null}
      aria-describedby={problem ? `${id}-problem` : undefined}
      className="w-full h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring aria-[invalid=true]:border-red-600"
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
    {problem && (
      <p id={`${id}-problem`} role="alert" className="text-xs text-red-700 dark:text-red-400">
        {problem}
      </p>
    )}
  </div>
);
