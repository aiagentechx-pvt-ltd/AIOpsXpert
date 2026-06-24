"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { templateClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ChevronLeft, 
  Save, 
  Plus, 
  Trash2, 
  GripVertical,
  Clock,
  User,
  AlertCircle,
  FileText
} from 'lucide-react';
import { UserRole, WorkOrderType } from '@aiopsxpert/domain';

interface TaskStep {
  id: string;
  name: string;
  description: string;
  slaMinutes: number;
  assignedRole: UserRole;
  isMandatory: boolean;
}

export default function TemplateBuilderPage() {
  const router = useRouter();
  const [templateName, setTemplateName] = useState('');
  const [operationType, setOperationType] = useState<WorkOrderType>(WorkOrderType.Maintenance);
  const [steps, setSteps] = useState<TaskStep[]>([]);
  const [loading, setLoading] = useState(false);

  const addStep = () => {
    const newStep: TaskStep = {
      id: Math.random().toString(36).substr(2, 9),
      name: '',
      description: '',
      slaMinutes: 15,
      assignedRole: UserRole.Mechanic,
      isMandatory: true
    };
    setSteps([...steps, newStep]);
  };

  const removeStep = (id: string) => {
    setSteps((Array.isArray(steps) ? steps : (steps?.data && Array.isArray(steps.data) ? steps.data : [])).filter(s => s.id !== id));
  };

  const updateStep = (id: string, updates: Partial<TaskStep>) => {
    setSteps((Array.isArray(steps) ? steps : (steps?.data && Array.isArray(steps.data) ? steps.data : [])).map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const handleSubmit = async () => {
    if (!templateName) return alert('Please enter a template name');
    if (steps.length === 0) return alert('Please add at least one step');
    
    setLoading(true);
    try {
      await templateClient.createTaskTemplate({ name: templateName, operationType, steps });
      router.push('/templates');
    } catch {
      alert('Failed to save template. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container max-w-6xl mx-auto py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="hover:bg-white/10">
            <ChevronLeft size={20} />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white font-heading">Template Builder</h1>
            <p className="text-muted-foreground text-sm">Design interactive workflows for your technicians</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading} className="gap-2 shadow-lg shadow-primary/20">
            <Save size={16} /> {loading ? 'Saving...' : 'Publish Template'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase tracking-widest text-primary">Template Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-muted-foreground uppercase">Template Name</label>
                <input
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 text-white text-sm focus:border-primary/50"
                  placeholder="e.g. Weekly Pump Service"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-muted-foreground uppercase">Target Work Type</label>
                <select
                  value={operationType}
                  onChange={(e) => setOperationType(e.target.value as any)}
                  className="w-full bg-slate-900 border border-border rounded-lg px-3 py-2 text-white text-sm"
                >
                  {Object.values(WorkOrderType).map(type => (
                    <option key={type} value={type}>{type.toUpperCase()}</option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>

          <Card className="glass border-border bg-primary/5">
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase tracking-widest text-white">Execution Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Total Steps:</span>
                <span className="text-white font-bold">{steps.length}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Total Est. Time:</span>
                <span className="text-white font-bold">{steps.reduce((acc, s) => acc + s.slaMinutes, 0)} min</span>
              </div>
              <div className="pt-4 border-t border-border flex items-start gap-2 text-[10px] text-muted-foreground italic">
                <AlertCircle size={12} className="text-amber-500 mt-0.5" />
                Technicians must complete mandatory steps to close the work order.
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <FileText className="text-primary" size={20} /> Steps Configuration
            </h2>
            <Button onClick={addStep} size="sm" className="gap-2">
              <Plus size={16} /> Add Step
            </Button>
          </div>

          <div className="space-y-4">
            {steps.length === 0 ? (
              <div className="py-20 text-center border-2 border-dashed border-border rounded-3xl">
                <p className="text-muted-foreground mb-4">No steps added yet. Start by adding your first maintenance task.</p>
                <Button onClick={addStep} variant="outline" className="glass">Add First Step</Button>
              </div>
            ) : (
              (Array.isArray(steps) ? steps : (steps?.data && Array.isArray(steps.data) ? steps.data : [])).map((step, index) => (
                <Card key={step.id} className="glass border-border overflow-hidden group">
                  <div className="flex">
                    <div className="w-12 bg-white/[0.02] border-r border-border flex flex-col items-center py-4 gap-2">
                      <GripVertical size={16} className="text-muted-foreground cursor-grab active:cursor-grabbing" />
                      <span className="text-xs font-bold text-primary">{index + 1}</span>
                    </div>
                    <div className="flex-1 p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase">Step Name</label>
                          <input
                            value={step.name}
                            onChange={(e) => updateStep(step.id, { name: e.target.value })}
                            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-white text-sm"
                            placeholder="e.g. Visual inspection of main seal"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                           <div className="space-y-2">
                             <label className="text-[10px] font-bold text-muted-foreground uppercase">Est. Duration (min)</label>
                             <div className="flex items-center gap-2 bg-background border border-border rounded-lg px-3 py-1.5">
                               <Clock size={14} className="text-primary" />
                               <input
                                 type="number"
                                 value={step.slaMinutes}
                                 onChange={(e) => updateStep(step.id, { slaMinutes: parseInt(e.target.value) })}
                                 className="w-full bg-transparent text-white text-sm outline-none"
                               />
                             </div>
                           </div>
                           <div className="space-y-2">
                             <label className="text-[10px] font-bold text-muted-foreground uppercase">Role Required</label>
                             <div className="flex items-center gap-2 bg-background border border-border rounded-lg px-3 py-1.5">
                               <User size={14} className="text-primary" />
                               <select
                                 value={step.assignedRole}
                                 onChange={(e) => updateStep(step.id, { assignedRole: e.target.value as any })}
                                 className="w-full bg-transparent text-white text-sm outline-none"
                               >
                                 {Object.values(UserRole).map(role => (
                                   <option key={role} value={role}>{role.toUpperCase()}</option>
                                 ))}
                               </select>
                             </div>
                           </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                         <label className="text-[10px] font-bold text-muted-foreground uppercase">Detailed Instructions</label>
                         <textarea
                           value={step.description}
                           onChange={(e) => updateStep(step.id, { description: e.target.value })}
                           className="w-full bg-background border border-border rounded-lg px-3 py-2 text-white text-sm min-h-[80px]"
                           placeholder="Describe the specific actions or safety checks needed for this step..."
                         />
                      </div>
                      <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
                        <div className="flex items-center gap-3">
                           <input 
                             type="checkbox" 
                             id={`mandatory-${step.id}`}
                             checked={step.isMandatory}
                             onChange={(e) => updateStep(step.id, { isMandatory: e.target.checked })}
                             className="rounded bg-background border-border text-primary"
                           />
                           <label htmlFor={`mandatory-${step.id}`} className="text-xs text-muted-foreground">Mandatory Step</label>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => removeStep(step.id)}
                          className="text-rose-500 hover:bg-rose-500/10 hover:text-rose-400 gap-2"
                        >
                          <Trash2 size={14} /> Remove Step
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
