'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Circle, Lock, ChevronRight, Upload, Camera } from 'lucide-react';

type ChecklistResponseType = 'yes_no' | 'numeric' | 'text' | 'photo';

interface ChecklistItem {
  id: string;
  text: string;
  responseType: ChecklistResponseType;
  isRequired: boolean;
  acceptanceCriteria?: string;
  response?: string | boolean | number;
}

interface Gate {
  id: string;
  name: string;
  requiresEvidenceTypes: string[];
  allowOfflineSign: boolean;
  status: 'pending' | 'approved' | 'rejected';
}

interface Stage {
  id: string;
  sequenceOrder: number;
  name: string;
  description: string;
  allowOfflineSign: boolean;
  status: 'pending' | 'in_progress' | 'completed' | 'rejected';
  checklistItems: ChecklistItem[];
  gates: Gate[];
}

// Sample instance data
const sampleStages: Stage[] = [
  {
    id: 'stage_area_cleanliness',
    sequenceOrder: 1,
    name: 'Area Cleanliness Verification',
    description: 'Verify the compression area is clean and free of previous batch materials.',
    allowOfflineSign: true,
    status: 'completed',
    checklistItems: [
      { id: 'ci_ac_01', text: 'Previous batch materials, labels, and packaging have been completely removed from the area', responseType: 'yes_no', isRequired: true, response: true },
      { id: 'ci_ac_02', text: 'Compression machine hopper is empty and visually clean', responseType: 'yes_no', isRequired: true, response: true },
      { id: 'ci_ac_03', text: 'Floor and bench surfaces are free of powder residue', responseType: 'yes_no', isRequired: true, response: true },
      { id: 'ci_ac_04', text: 'Cleaning log signed by cleaning personnel', responseType: 'yes_no', isRequired: true, response: true },
      { id: 'ci_ac_05', text: 'Area status board updated to CLEANED', responseType: 'yes_no', isRequired: true, response: true },
      { id: 'ci_ac_06', text: 'Photograph of clean compression area', responseType: 'photo', isRequired: true, response: 'photo_uploaded' },
    ],
    gates: [
      { id: 'gate_ac_operator_sign', name: 'Operator sign-off — Area Cleanliness', requiresEvidenceTypes: ['photo'], allowOfflineSign: true, status: 'approved' },
    ],
  },
  {
    id: 'stage_material_removal',
    sequenceOrder: 2,
    name: 'Material & Label Removal',
    description: 'Verify all materials from the previous batch have been removed and reconciled.',
    allowOfflineSign: true,
    status: 'in_progress',
    checklistItems: [
      { id: 'ci_mr_01', text: 'Previous batch batch number confirmed on removal checklist', responseType: 'text', isRequired: true, acceptanceCriteria: 'Enter previous batch number', response: 'TAB-2026-0051' },
      { id: 'ci_mr_02', text: 'All in-process materials (IPC samples, rejected tablets) removed and logged', responseType: 'yes_no', isRequired: true },
      { id: 'ci_mr_03', text: 'All product labels and batch records from previous batch removed from area', responseType: 'yes_no', isRequired: true },
      { id: 'ci_mr_04', text: 'Punch and die set removed and sent for cleaning / storage', responseType: 'yes_no', isRequired: true },
      { id: 'ci_mr_05', text: 'Weigh balance tared and zero-checked', responseType: 'yes_no', isRequired: true },
      { id: 'ci_mr_06', text: 'Actual yield of previous batch recorded (kg)', responseType: 'numeric', isRequired: true, acceptanceCriteria: 'Must be within ± 2% of theoretical yield' },
    ],
    gates: [
      { id: 'gate_mr_operator_sign', name: 'Operator sign-off — Material Removal', requiresEvidenceTypes: [], allowOfflineSign: true, status: 'pending' },
    ],
  },
  {
    id: 'stage_documentation',
    sequenceOrder: 3,
    name: 'Documentation & Line Setup',
    description: 'Verify batch documentation is in place and machine is set up for the new batch.',
    allowOfflineSign: true,
    status: 'pending',
    checklistItems: [],
    gates: [],
  },
  {
    id: 'stage_final_approval',
    sequenceOrder: 4,
    name: 'Final QA Approval',
    description: 'QA officer reviews all stages and approves the line clearance.',
    allowOfflineSign: false,
    status: 'pending',
    checklistItems: [],
    gates: [],
  },
];

function StageStatusIcon({ status }: { status: Stage['status'] }) {
  if (status === 'completed') return <CheckCircle2 className="h-5 w-5 text-green-600" />;
  if (status === 'in_progress') return <Circle className="h-5 w-5 text-blue-500 fill-blue-100" />;
  return <Circle className="h-5 w-5 text-slate-300" />;
}

function ChecklistItemRow({ item, onRespond }: { item: ChecklistItem; onRespond: (itemId: string, response: string | boolean | number) => void }) {
  const responded = item.response !== undefined;

  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg border ${responded ? 'bg-green-50 border-green-100' : 'bg-white border-slate-100'}`}>
      <div className="mt-0.5">
        {responded ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Circle className="h-4 w-4 text-slate-300" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm">{item.text}</p>
        {item.acceptanceCriteria && (
          <p className="text-xs text-muted-foreground mt-0.5">{item.acceptanceCriteria}</p>
        )}
        {!responded && (
          <div className="mt-2 flex gap-2">
            {item.responseType === 'yes_no' && (
              <>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onRespond(item.id, true)}>Yes</Button>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onRespond(item.id, false)}>No</Button>
              </>
            )}
            {item.responseType === 'photo' && (
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => onRespond(item.id, 'photo_uploaded')}>
                <Camera className="h-3 w-3" /> Upload Photo
              </Button>
            )}
            {item.responseType === 'numeric' && (
              <div className="flex gap-1">
                <input className="border rounded px-2 py-1 text-xs w-24" placeholder="0.00" />
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onRespond(item.id, 0)}>Submit</Button>
              </div>
            )}
            {item.responseType === 'text' && (
              <div className="flex gap-1">
                <input className="border rounded px-2 py-1 text-xs w-40" placeholder="Enter value..." />
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onRespond(item.id, 'submitted')}>Submit</Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LineClearanceInstancePage() {
  const { id } = useParams<{ id: string }>()!;
  const router = useRouter();
  const [stages, setStages] = useState<Stage[]>(sampleStages);

  const activeStage = stages.find(s => s.status === 'in_progress');
  const completedCount = stages.filter(s => s.status === 'completed').length;

  function handleRespond(stageId: string, itemId: string, response: string | boolean | number) {
    setStages(prev => prev.map(s =>
      s.id !== stageId ? s : {
        ...s,
        checklistItems: s.checklistItems.map(i => i.id === itemId ? { ...i, response } : i),
      },
    ));
  }

  function allRequiredResponded(stage: Stage) {
    return stage.checklistItems.filter(i => i.isRequired).every(i => i.response !== undefined);
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="cursor-pointer hover:underline" onClick={() => router.push('/line-clearance')}>Line Clearance</span>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground font-medium">Instance {id}</span>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Tablet Compression Line Clearance</h1>
          <p className="text-sm text-muted-foreground">Tablet Press #1 · Batch TAB-2026-0052 · Started 07:30</p>
        </div>
        <Badge className="bg-amber-100 text-amber-700">{completedCount}/{stages.length} stages done</Badge>
      </div>

      {/* Stage progress timeline */}
      <div className="flex gap-2 items-center">
        {stages.map((s, idx) => (
          <div key={s.id} className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
              s.status === 'completed' ? 'bg-green-100 text-green-700' :
              s.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
              'bg-slate-100 text-slate-500'
            }`}>
              <StageStatusIcon status={s.status} />
              {s.sequenceOrder}. {s.name.split(' ')[0]}
            </div>
            {idx < stages.length - 1 && <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />}
          </div>
        ))}
      </div>

      {/* Active stage detail */}
      {activeStage && (
        <Card className="border-blue-200">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-base">{activeStage.name}</CardTitle>
                <CardDescription>{activeStage.description}</CardDescription>
              </div>
              {!activeStage.allowOfflineSign && (
                <div className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 border border-amber-100 px-2 py-1 rounded">
                  <Lock className="h-3 w-3" /> Online sign required
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {activeStage.checklistItems.map(item => (
              <ChecklistItemRow
                key={item.id}
                item={item}
                onRespond={(itemId, response) => handleRespond(activeStage.id, itemId, response)}
              />
            ))}

            {/* Gates */}
            {activeStage.gates.map(gate => {
              const canSign = allRequiredResponded(activeStage);
              return (
                <div key={gate.id} className={`mt-4 p-4 rounded-lg border-2 ${canSign ? 'border-blue-200 bg-blue-50' : 'border-slate-100 bg-slate-50'}`}>
                  <p className="text-sm font-medium mb-1">{gate.name}</p>
                  {gate.requiresEvidenceTypes.length > 0 && (
                    <p className="text-xs text-muted-foreground mb-2">Required evidence: {gate.requiresEvidenceTypes.join(', ')}</p>
                  )}
                  <Button
                    size="sm"
                    disabled={!canSign || gate.status === 'approved'}
                    onClick={() => router.push(`/line-clearance/${id}/sign?gateId=${gate.id}&stageId=${activeStage.id}`)}
                    className="gap-1"
                  >
                    {gate.status === 'approved' ? '✓ Signed' : canSign ? 'Sign Gate' : 'Complete checklist first'}
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Completed stages (collapsed) */}
      {stages.filter(s => s.status === 'completed').map(s => (
        <Card key={s.id} className="border-green-100 bg-green-50">
          <CardContent className="pt-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium">{s.name}</span>
            </div>
            <Badge className="bg-green-100 text-green-700 text-xs">
              Gate approved · {s.gates[0]?.name ?? ''}
            </Badge>
          </CardContent>
        </Card>
      ))}

      {/* Pending stages */}
      {stages.filter(s => s.status === 'pending').map(s => (
        <Card key={s.id} className="opacity-50">
          <CardContent className="pt-4 flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-400" />
            <span className="text-sm text-muted-foreground">{s.sequenceOrder}. {s.name}</span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
