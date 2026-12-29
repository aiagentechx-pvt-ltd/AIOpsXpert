'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ArrowLeft, Save, AlertTriangle, Clock, Wrench, Calendar, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';

import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import { oeeClient, assetClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readList } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';
import { DowntimeCauseCategory } from '@aiopsxpert/domain';

const loadAssets = async () => readList<AssetResponseDto>(await assetClient.listAssets());

export default function DowntimeTracker() {
  const router = useRouter();
  const { user } = useAuth();

  const { state, rows: assets } = useApiList(loadAssets);
  const [selectedAsset, setSelectedAsset] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [cause, setCause] = useState<DowntimeCauseCategory>(DowntimeCauseCategory.Breakdown);
  const [description, setDescription] = useState('');
  const [createWO, setCreateWO] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!selectedAsset) return alert('Please select an asset');

    setSaving(true);
    try {
      const startedAt = new Date(`${startDate}T${startTime}`).toISOString();
      const endedAt = endDate && endTime ? new Date(`${endDate}T${endTime}`).toISOString() : undefined;

      await oeeClient.logDowntime({
        assetId: selectedAsset,
        startedAt,
        endedAt,
        causeCategory: cause,
        reportedBy: user?.userId ?? '',
        impactDescription: description,
        createWorkOrder: createWO,
      });
      router.push('/oee');
    } catch (error) {
      alert('Error logging downtime');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/oee')} className="rounded-full">
            <ArrowLeft size={20} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold font-heading text-rose-500 flex items-center gap-2">
              <AlertTriangle size={24} /> Log Downtime Event
            </h1>
            <p className="text-muted-foreground text-sm">Record unplanned machine stops to track MTBF and OEE.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="glass" onClick={() => router.back()} disabled={saving}>
            Cancel
          </Button>
          <Button className="bg-rose-500 hover:bg-rose-600 text-white" onClick={handleSave} disabled={saving}>
            <Save size={16} className="mr-2" /> {saving ? 'Saving...' : 'Save Event'}
          </Button>
        </div>
      </div>

      <Card className="glass border-border border-t-4 border-t-rose-500">
        <CardContent className="p-6 space-y-8">
          {/* Asset Selection */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Wrench size={18} className="text-primary" /> 1. Which Asset is Down?
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="assetId">Asset Name / ID</Label>
                <select
                  id="assetId"
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border bg-input px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="">Select Asset...</option>
                  {assets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name}
                    </option>
                  ))}
                </select>
                {assets.length === 0 && <ListMessage state={state} />}
              </div>
            </div>
          </div>

          <div className="w-full h-px bg-border/50"></div>

          {/* Time Tracking */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Clock size={18} className="text-primary" /> 2. When Did It Stop?
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>Start Date & Time</Label>
                <div className="flex gap-2">
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-input border-border"
                  />
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="bg-input border-border"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>End Date & Time (Leave blank if still down)</Label>
                <div className="flex gap-2">
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-input border-border"
                  />
                  <Input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="bg-input border-border"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="w-full h-px bg-border/50"></div>

          {/* Cause and Details */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <MessageSquare size={18} className="text-primary" /> 3. Cause & Impact
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="cause">Primary Cause Category</Label>
                <select
                  id="cause"
                  value={cause}
                  onChange={(e) => setCause(e.target.value as DowntimeCauseCategory)}
                  className="flex h-10 w-full rounded-md border border-border bg-input px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value={DowntimeCauseCategory.Breakdown}>Unplanned Breakdown (Failure)</option>
                  <option value={DowntimeCauseCategory.WaitingForParts}>Waiting for Spare Parts</option>
                  <option value="changeover">Equipment Changeover / Setup</option>
                  <option value="no_operator">No Operator Available</option>
                  <option value="material_shortage">Material Shortage</option>
                  <option value={DowntimeCauseCategory.PlannedMaintenance}>Planned Maintenance (PM)</option>
                </select>
              </div>

              <div className="col-span-1 md:col-span-2 space-y-2">
                <Label htmlFor="description">Detailed Description</Label>
                <textarea
                  id="description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="flex w-full rounded-md border border-border bg-input px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Describe the failure mode or reason for the stop..."
                />
              </div>

              <div className="col-span-1 md:col-span-2 flex items-center gap-2 p-4 bg-primary/5 rounded-lg border border-primary/20">
                <input
                  type="checkbox"
                  id="createWO"
                  checked={createWO}
                  onChange={(e) => setCreateWO(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary bg-input w-4 h-4"
                />
                <label htmlFor="createWO" className="text-sm font-medium">
                  Automatically create a Breakdown Work Order for this issue
                </label>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
