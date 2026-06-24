"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { 
  ArrowLeft, 
  Save, 
  BookOpen, 
  Layers, 
  Clock, 
  Plus,
  GripVertical,
  Trash2,
  Camera,
  Wrench
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';

import { procedureClient } from '@/lib/api';
import { ProcedureCategory } from '@aiopsxpert/domain';
import { Badge } from '@/components/ui/badge';



export default function ProcedureEditor() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [procedureTitle, setProcedureTitle] = useState('');
  const [category, setCategory] = useState<ProcedureCategory>(ProcedureCategory.Maintenance);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  
  const [steps, setSteps] = useState([
    { id: 1, title: 'Power Down Machine', description: 'Engage lockout/tagout (LOTO) procedure.', requiresPhoto: false, estimatedTime: 5 },
    { id: 2, title: 'Remove Safety Guard', description: 'Use 10mm wrench to remove the front panel.', requiresPhoto: true, estimatedTime: 10 }
  ]);

  const handleSave = async () => {
    if (!procedureTitle) return alert('Please enter a procedure title');
    
    setSaving(true);
    try {
      await procedureClient.createProcedure({
        title: procedureTitle,
        description: description || procedureTitle, // Use title as description if empty
        category: category,
        steps: (Array.isArray(steps) ? steps : (steps?.data && Array.isArray(steps.data) ? steps.data : [])).map((s, idx) => ({
          title: s.title,
          instruction: s.description,
          sequenceOrder: idx + 1,
          estimatedMinutes: s.estimatedTime,
          requiresPhoto: s.requiresPhoto
        })),
        createdBy: user?.userId ?? '',
      });
      router.push('/procedures');
    } catch (error) {
      alert('Error saving procedure');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/procedures')} className="rounded-full">
            <ArrowLeft size={20} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold font-heading">Create Procedure</h1>
            <p className="text-muted-foreground text-sm flex items-center gap-2">
              <Badge variant="outline" className="text-[10px]">DRAFT</Badge>
              Standard Operating Procedure (SOP)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="glass" onClick={() => router.back()} disabled={saving}>Cancel</Button>
          <Button className="btn-premium" onClick={handleSave} disabled={saving}>
            <Save size={16} className="mr-2" /> {saving ? 'Saving...' : 'Save & Publish'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Main Editor Area */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Procedure Meta */}
          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2"><BookOpen size={18} className="text-primary"/> Basic Info</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="title">Procedure Title</Label>
                <Input 
                  id="title" 
                  placeholder="e.g., Weekly Conveyor Belt Inspection" 
                  value={procedureTitle}
                  onChange={(e) => setProcedureTitle(e.target.value)}
                  className="bg-input border-border focus-visible:ring-primary font-bold text-lg"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Input 
                  id="description" 
                  placeholder="Describe the purpose of this procedure..." 
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-input border-border"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input 
                  id="category" 
                  placeholder="Preventive Maintenance" 
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProcedureCategory)}
                  className="bg-input border-border" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="assetType">Applies To (Asset Category)</Label>
                <Input id="assetType" placeholder="Rotating Equipment" className="bg-input border-border" />
              </div>
            </CardContent>
          </Card>

          {/* Steps */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold font-heading flex items-center gap-2">
                <Layers size={18} className="text-primary" /> 
                Procedure Steps
              </h2>
              <span className="text-sm text-muted-foreground">{steps.length} Steps Total</span>
            </div>

            {(Array.isArray(steps) ? steps : (steps?.data && Array.isArray(steps.data) ? steps.data : [])).map((step, index) => (
              <Card key={step.id} className="glass border-border hover:border-primary/30 transition-colors relative group">
                <div className="absolute left-0 top-0 bottom-0 w-8 flex flex-col items-center justify-center border-r border-border/50 cursor-grab opacity-50 group-hover:opacity-100 hover:bg-muted/50 rounded-l-xl">
                  <GripVertical size={16} />
                </div>
                <CardContent className="p-4 pl-12 flex gap-4">
                  <div className="flex-1 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                        {index + 1}
                      </div>
                      <Input value={step.title} readOnly className="bg-transparent border-none font-bold p-0 h-auto focus-visible:ring-0 text-base" />
                    </div>
                    <div className="pl-9">
                      <Input value={step.description} readOnly className="bg-input border-border text-sm" />
                      
                      <div className="flex items-center gap-4 mt-4">
                        <Badge variant="outline" className={`gap-1 ${step.requiresPhoto ? 'border-emerald-500/50 text-emerald-500' : 'text-muted-foreground'}`}>
                          <Camera size={12} /> {step.requiresPhoto ? 'Photo Required' : 'No Photo Needed'}
                        </Badge>
                        <Badge variant="outline" className="gap-1 text-muted-foreground">
                          <Clock size={12} /> {step.estimatedTime} min
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}

            <Button variant="outline" className="w-full border-dashed border-2 py-8 text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors bg-primary/5">
               <Plus size={16} className="mr-2" /> Add Step
            </Button>
          </div>

        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Wrench size={16} className="text-muted-foreground" />
                Required Tools
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button variant="ghost" size="sm" className="w-full justify-start text-xs text-muted-foreground border border-dashed">
                <Plus size={14} className="mr-2" /> Add Tool/Part
              </Button>
            </CardContent>
          </Card>
          
          <Card className="glass border-border bg-amber-500/5 border-amber-500/20">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-amber-500">
                Safety & LOTO
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2 text-xs">
                <input type="checkbox" id="loto" className="rounded border-border text-primary focus:ring-primary bg-input" />
                <label htmlFor="loto" className="text-foreground">Requires Lockout/Tagout</label>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <input type="checkbox" id="ppe" className="rounded border-border text-primary focus:ring-primary bg-input" />
                <label htmlFor="ppe" className="text-foreground">Requires Specific PPE</label>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
