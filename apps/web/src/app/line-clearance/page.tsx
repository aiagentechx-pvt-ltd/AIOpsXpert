'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ClipboardCheck, Plus, Clock, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  in_progress: { label: 'In Progress', color: 'bg-amber-100 text-amber-700', icon: <Clock className="h-3 w-3" /> },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-700', icon: <CheckCircle2 className="h-3 w-3" /> },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700', icon: <XCircle className="h-3 w-3" /> },
  aborted: { label: 'Aborted', color: 'bg-slate-100 text-slate-700', icon: <AlertCircle className="h-3 w-3" /> },
};

// Sample data — replace with API calls once backend is deployed
const sampleInstances = [
  {
    id: 'lci_001',
    definitionVersionId: 'defv_lc_tablet_compression_v1',
    assetId: 'asset_tc_01',
    assetName: 'Tablet Press #1 (Cadmach)',
    batchId: 'batch_001',
    batchNumber: 'TAB-2026-0052',
    status: 'in_progress',
    startedBy: 'operator_rajesh',
    startedAt: '2026-05-26T07:30:00Z',
    currentStageId: 'stage_material_removal',
  },
  {
    id: 'lci_002',
    definitionVersionId: 'defv_lc_tablet_compression_v1',
    assetId: 'asset_tc_02',
    assetName: 'Tablet Press #2 (Fette)',
    batchId: 'batch_002',
    batchNumber: 'TAB-2026-0051',
    status: 'completed',
    startedBy: 'operator_priya',
    startedAt: '2026-05-25T06:45:00Z',
    completedAt: '2026-05-25T08:10:00Z',
    currentStageId: null,
  },
  {
    id: 'lci_003',
    definitionVersionId: 'defv_lc_tablet_compression_v1',
    assetId: 'asset_tc_03',
    assetName: 'Tablet Press #3 (Manesty)',
    batchId: null,
    batchNumber: null,
    status: 'rejected',
    startedBy: 'operator_amit',
    startedAt: '2026-05-25T13:00:00Z',
    currentStageId: 'stage_area_cleanliness',
  },
];

const STAGE_NAMES: Record<string, string> = {
  stage_area_cleanliness: 'Area Cleanliness Verification',
  stage_material_removal: 'Material & Label Removal',
  stage_documentation: 'Documentation & Line Setup',
  stage_final_approval: 'Final QA Approval',
};

export default function LineClearancePage() {
  const router = useRouter();
  const [showStartForm, setShowStartForm] = useState(false);
  const [assetId, setAssetId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');

  const inProgress = sampleInstances.filter(i => i.status === 'in_progress').length;
  const completedToday = sampleInstances.filter(i => i.status === 'completed').length;

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="h-7 w-7 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Line Clearance</h1>
            <p className="text-sm text-muted-foreground">GxP-regulated area clearance workflows (Schedule M)</p>
          </div>
        </div>
        <Button onClick={() => setShowStartForm(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Start Line Clearance
        </Button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">In Progress</p>
            <p className="text-3xl font-bold text-amber-600">{inProgress}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Completed Today</p>
            <p className="text-3xl font-bold text-green-600">{completedToday}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="text-3xl font-bold">{sampleInstances.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Start form inline card */}
      {showStartForm && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="text-base">Start New Line Clearance</CardTitle>
            <CardDescription>Select the asset and batch for this clearance run.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium block mb-1">Asset ID</label>
                <input
                  className="w-full border rounded px-3 py-2 text-sm"
                  placeholder="e.g. asset_tc_01"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">Batch Number (optional)</label>
                <input
                  className="w-full border rounded px-3 py-2 text-sm"
                  placeholder="e.g. TAB-2026-0053"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  // In production: POST /api/v1/line-clearance then navigate to [id]
                  setShowStartForm(false);
                  router.push('/line-clearance/lci_new');
                }}
              >
                Start
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowStartForm(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* LC list */}
      <div className="space-y-3">
        {sampleInstances.map((lc) => {
          const cfg = STATUS_CONFIG[lc.status] ?? STATUS_CONFIG['in_progress'];
          return (
            <Card
              key={lc.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => router.push(`/line-clearance/${lc.id}`)}
            >
              <CardContent className="pt-4 flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-sm">{lc.assetName}</span>
                    {lc.batchNumber && (
                      <span className="text-xs text-muted-foreground bg-slate-100 px-2 py-0.5 rounded">
                        Batch: {lc.batchNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Started by {lc.startedBy} · {new Date(lc.startedAt).toLocaleString()}
                    {lc.completedAt && ` · Completed ${new Date(lc.completedAt).toLocaleString()}`}
                  </p>
                  {lc.currentStageId && (
                    <p className="text-xs text-blue-600 mt-1">
                      Current stage: {STAGE_NAMES[lc.currentStageId] ?? lc.currentStageId}
                    </p>
                  )}
                </div>
                <Badge className={`${cfg.color} flex items-center gap-1 shrink-0`}>
                  {cfg.icon}
                  {cfg.label}
                </Badge>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
