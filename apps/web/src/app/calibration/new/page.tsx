'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { assetClient, calibrationClient } from '@/lib/api';
import {
  calibrationScheduleSchema,
  readCalibrationAssets,
  readScheduleSaveMessage,
  type CalibrationScheduleValues,
} from '@/lib/calibration-schedule-form';
import { CalibrationIntervalType } from '@aiopsxpert/domain';
import { ArrowLeft, ShieldCheck, ChevronRight } from 'lucide-react';

type LoadState = 'loading' | 'ready' | 'loadFailed';

/** #332 adds the serial number to the API's answer. */
type CalibrationAsset = AssetResponseDto & { serialNumber?: string };

export default function NewCalibrationSchedulePage() {
  const { user, loading: signInLoading } = useAuth();
  const [assets, setAssets] = useState<CalibrationAsset[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const router = useRouter();

  const loadAssets = useCallback(async () => {
    setLoadState('loading');
    try {
      setAssets(readCalibrationAssets(await assetClient.listAssets()));
      setLoadState('ready');
    } catch {
      setLoadState('loadFailed');
    }
  }, []);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  useEffect(() => {
    if (!signInLoading) void loadAssets();
  }, [signInLoading, user?.token, loadAssets]);

  return (
    <div className="page-container max-w-3xl mx-auto py-8">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            aria-label="Back"
            variant="ghost"
            size="icon"
            onClick={() => router.back()}
            className="rounded-full hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground font-heading">New Calibration Schedule</h1>
            <p className="text-muted-foreground">Define compliance tracking for precision instruments.</p>
          </div>
        </div>
      </div>

      {loadState === 'loading' && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading assets...
        </p>
      )}
      {loadState === 'loadFailed' && (
        <div role="alert" className="space-y-4 text-sm text-foreground">
          <p>The assets could not be loaded.</p>
          <Button variant="outline" className="min-h-11" onClick={loadAssets}>
            Try again
          </Button>
        </div>
      )}
      {loadState === 'ready' && assets.length === 0 && (
        <p className="text-sm text-foreground">No asset needs calibration, so there is nothing to schedule.</p>
      )}
      {loadState === 'ready' && assets.length > 0 && <CalibrationScheduleForm assets={assets} />}
    </div>
  );
}

function CalibrationScheduleForm({ assets }: { assets: CalibrationAsset[] }) {
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(calibrationScheduleSchema),
    defaultValues: {
      assetId: '',
      intervalType: CalibrationIntervalType.Days,
      intervalValue: 365,
      autoCreateWorkOrder: true,
      standardReference: 'ISO 17025',
      responsibleRole: '',
    },
  });

  async function onSubmit(values: CalibrationScheduleValues) {
    setSaving(true);
    try {
      await calibrationClient.createSchedule(values);
      toast.success('Calibration schedule created successfully');
      router.push('/calibration');
    } catch (error) {
      toast.error(readScheduleSaveMessage(error, 'Failed to create calibration schedule'));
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
              <ShieldCheck className="text-primary h-5 w-5" /> Asset Selection
            </h3>

            <FormField
              control={form.control}
              name="assetId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground">Select Asset *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="glass border-border text-foreground">
                        <SelectValue placeholder="Select an instrument" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="glass border-border">
                      {assets.map((asset) => (
                        <SelectItem key={asset.id} value={asset.id}>
                          {asset.serialNumber ? `${asset.name} (${asset.serialNumber})` : asset.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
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
              {saving ? 'Creating...' : 'Create Schedule'}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
