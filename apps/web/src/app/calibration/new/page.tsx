'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormContext } from 'react-hook-form';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import { CalibrationScheduleForm } from '@/components/calibration/CalibrationScheduleForm';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext';
import { assetClient, calibrationClient } from '@/lib/api';
import { readCalibrationAssets, type CalibrationScheduleValues } from '@/lib/calibration-schedule-form';
import { CalibrationIntervalType } from '@aiopsxpert/domain';
import { ArrowLeft } from 'lucide-react';

type LoadState = 'loading' | 'ready' | 'loadFailed';

/** #332 adds the serial number to the API's answer. */
type CalibrationAsset = AssetResponseDto & { serialNumber?: string };

const NEW_SCHEDULE: CalibrationScheduleValues = {
  assetId: '',
  intervalType: CalibrationIntervalType.Days,
  intervalValue: 365,
  autoCreateWorkOrder: true,
  standardReference: 'ISO 17025',
  responsibleRole: '',
};

const TEXTS = {
  assetHeading: 'Asset Selection',
  save: 'Create Schedule',
  saving: 'Creating...',
  saved: 'Calibration schedule created successfully',
  notSaved: 'Failed to create calibration schedule',
};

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
      {loadState === 'ready' && assets.length > 0 && (
        <CalibrationScheduleForm
          initialValues={NEW_SCHEDULE}
          assetField={<AssetSelect assets={assets} />}
          texts={TEXTS}
          onSave={(values) => calibrationClient.createSchedule(values)}
        />
      )}
    </div>
  );
}

/** The field of the schedule form that picks the asset. */
function AssetSelect({ assets }: { assets: CalibrationAsset[] }) {
  const { control } = useFormContext<CalibrationScheduleValues>();

  return (
    <FormField
      control={control}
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
  );
}
