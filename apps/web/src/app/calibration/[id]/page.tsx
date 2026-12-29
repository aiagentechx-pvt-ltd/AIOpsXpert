'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { CalibrationSchedule } from '@aiopsxpert/domain';
import { ArrowLeft } from 'lucide-react';
import { CalibrationScheduleForm } from '@/components/calibration/CalibrationScheduleForm';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { assetClient, calibrationClient } from '@/lib/api';
import { findSchedule, readAnswer, readScheduleValues, toScheduleChange } from '@/lib/calibration-schedule-form';

type LoadState = 'loading' | 'ready' | 'unknown' | 'loadFailed';

const TEXTS = {
  assetHeading: 'Asset',
  save: 'Save Changes',
  saving: 'Saving...',
  saved: 'Calibration schedule changed successfully',
  notSaved: 'Failed to change calibration schedule',
};

/** The name of the asset, or its id when the asset cannot be read. */
async function readAssetName(assetId: string): Promise<string> {
  try {
    return readAnswer(await assetClient.getAsset(assetId))?.name ?? assetId;
  } catch {
    // The schedule can be changed without the name; the list shows the id as well.
    return assetId;
  }
}

export default function EditCalibrationSchedulePage() {
  const id = useParams<{ id: string }>()?.id ?? '';
  const { user, loading: signInLoading } = useAuth();
  const [schedule, setSchedule] = useState<CalibrationSchedule | null>(null);
  const [assetName, setAssetName] = useState('');
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const router = useRouter();

  const loadSchedule = useCallback(async () => {
    setLoadState('loading');
    try {
      const savedSchedule = await findSchedule(id, (scheduleId) => calibrationClient.getSchedule(scheduleId));
      if (savedSchedule) setAssetName(await readAssetName(savedSchedule.assetId));
      setSchedule(savedSchedule);
      setLoadState(savedSchedule ? 'ready' : 'unknown');
    } catch {
      setLoadState('loadFailed');
    }
  }, [id]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  useEffect(() => {
    if (!signInLoading) void loadSchedule();
  }, [signInLoading, user?.token, loadSchedule]);

  return (
    <div className="page-container max-w-3xl mx-auto py-8">
      <div className="mb-8 flex items-center gap-4">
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
          <h1 className="text-3xl font-bold text-foreground font-heading">Change Calibration Schedule</h1>
          <p className="text-muted-foreground">Define compliance tracking for precision instruments.</p>
        </div>
      </div>

      {loadState === 'loading' && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading the schedule...
        </p>
      )}
      {loadState === 'unknown' && (
        <p role="alert" className="text-sm text-foreground">
          This calibration schedule does not exist.
        </p>
      )}
      {loadState === 'loadFailed' && (
        <div role="alert" className="space-y-4 text-sm text-foreground">
          <p>The calibration schedule could not be loaded.</p>
          <Button variant="outline" className="min-h-11" onClick={loadSchedule}>
            Try again
          </Button>
        </div>
      )}
      {loadState === 'ready' && schedule && (
        <CalibrationScheduleForm
          initialValues={readScheduleValues(schedule)}
          assetField={<p className="text-foreground font-medium">{assetName}</p>}
          texts={TEXTS}
          onSave={(values) => calibrationClient.updateSchedule(id, toScheduleChange(values))}
        />
      )}
    </div>
  );
}
