'use client';

import React, { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalibrationIntervalType } from '@aiopsxpert/domain';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  calibrationScheduleSchema,
  readScheduleSaveMessage,
  type CalibrationScheduleValues,
} from '@/lib/calibration-schedule-form';

interface CalibrationScheduleFormProps {
  initialValues: CalibrationScheduleValues;
  /** Shows the asset: a field of this form, or fixed text. */
  assetField: ReactNode;
  texts: { assetHeading: string; save: string; saving: string; saved: string; notSaved: string };
  onSave: (values: CalibrationScheduleValues) => Promise<unknown>;
}

/** The form to create or change a calibration schedule. It returns to the list once the schedule is saved. */
export function CalibrationScheduleForm({ initialValues, assetField, texts, onSave }: CalibrationScheduleFormProps) {
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(calibrationScheduleSchema),
    defaultValues: initialValues,
  });

  async function onSubmit(values: CalibrationScheduleValues) {
    setSaving(true);
    try {
      await onSave(values);
      toast.success(texts.saved);
      router.push('/calibration');
    } catch (error) {
      toast.error(readScheduleSaveMessage(error, texts.notSaved));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="glass border-border rounded-2xl p-8">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <ShieldCheck className="text-primary h-5 w-5" /> {texts.assetHeading}
            </h3>

            {assetField}
          </div>

          <div className="space-y-6 pt-4 border-t border-border">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <ChevronRight className="text-primary h-5 w-5" /> Schedule Configuration
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="intervalType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground">Interval Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="glass border-border text-foreground">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="glass border-border">
                        <SelectItem value={CalibrationIntervalType.Days}>Days</SelectItem>
                        <SelectItem value={CalibrationIntervalType.UsageHours}>Usage Hours</SelectItem>
                        <SelectItem value={CalibrationIntervalType.CycleCount}>Cycles</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="intervalValue"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground">Interval Value</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} className="glass border-border text-foreground" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="standardReference"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground">Standard Reference *</FormLabel>
                    <FormControl>
                      <Input {...field} className="glass border-border text-foreground" placeholder="e.g. ISO 17025" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="tolerance"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground">Tolerance (Optional)</FormLabel>
                    <FormControl>
                      <Input {...field} className="glass border-border text-foreground" placeholder="e.g. ±0.01mm" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="responsibleRole"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Responsible Role *</FormLabel>
                  <FormControl>
                    <Input {...field} className="glass border-border text-foreground" placeholder="e.g. Quality Manager" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="autoCreateWorkOrder"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-4 glass">
                  <div className="space-y-0.5">
                    <FormLabel className="text-foreground text-base">Auto-Create Work Order</FormLabel>
                    <div className="text-sm text-muted-foreground">
                      Automatically generate a work order when calibration is due.
                    </div>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>

          <div className="flex justify-end gap-4 pt-6">
            <Button type="button" variant="ghost" onClick={() => router.back()} className="text-muted-foreground">
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90 text-white px-12 h-12 rounded-xl text-lg font-semibold shadow-lg shadow-primary/20"
              disabled={saving}
            >
              {saving ? texts.saving : texts.save}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
