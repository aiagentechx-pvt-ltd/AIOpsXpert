"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { 
  ArrowLeft, 
  Save, 
  Activity, 
  Zap, 
  Filter, 
  Play,
  Plus
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';

import { automationClient } from '@/lib/api';
import { AutomationTriggerEvent, AutomationActionType } from '@aiopsxpert/domain';



export default function AutomationRuleBuilder() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [ruleName, setRuleName] = useState('');
  const [trigger, setTrigger] = useState<AutomationTriggerEvent>(AutomationTriggerEvent.WoCreated);
  const [conditions, setConditions] = useState<any[]>([]);
  const [actions, setActions] = useState<any[]>([{ type: AutomationActionType.Notify, config: { message: 'New Work Order Created' } }]);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!ruleName) return alert('Please enter a rule name');
    
    setSaving(true);
    try {
      await automationClient.createRule({
        name: ruleName,
        triggerEvent: trigger,
        conditions: conditions,
        actions: actions,
        createdBy: user?.userId ?? '',
      });
      router.push('/automations');
    } catch (error) {
      alert('Error saving rule');
    } finally {
      setSaving(false);
    }
  };
  
  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/automations')} className="rounded-full">
            <ArrowLeft size={20} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold font-heading">Create Automation Rule</h1>
            <p className="text-muted-foreground text-sm">Define triggers, conditions, and actions</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="glass" onClick={() => router.back()} disabled={saving}>Cancel</Button>
          <Button className="btn-premium" onClick={handleSave} disabled={saving}>
            <Save size={16} className="mr-2" /> {saving ? 'Saving...' : 'Save Rule'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Main Builder Area */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Rule Name */}
          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-lg">Rule Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label htmlFor="name">Rule Name</Label>
                <Input 
                  id="name" 
                  placeholder="e.g., Critical Breakdown Auto-Escalation" 
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  className="bg-input border-border focus-visible:ring-primary"
                />
              </div>
            </CardContent>
          </Card>

          {/* Trigger */}
          <Card className="glass border-border border-l-4 border-l-primary relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
               <Zap size={100} />
            </div>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                  <Zap size={16} />
                </div>
                <div>
                  <CardTitle className="text-lg">1. Trigger</CardTitle>
                  <CardDescription>When should this rule run?</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
               <Button variant="outline" className="w-full justify-start border-dashed border-2 py-8 text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors">
                 <Plus size={16} className="mr-2" /> Select Trigger Event
               </Button>
            </CardContent>
          </Card>

          {/* Conditions */}
          <Card className="glass border-border border-l-4 border-l-amber-500 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
               <Filter size={100} />
            </div>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-500">
                  <Filter size={16} />
                </div>
                <div>
                  <CardTitle className="text-lg">2. Conditions</CardTitle>
                  <CardDescription>Only run if these conditions are met</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
               <Button variant="outline" className="w-full justify-start border-dashed border-2 py-8 text-muted-foreground hover:text-foreground hover:border-amber-500/50 transition-colors">
                 <Plus size={16} className="mr-2" /> Add Condition
               </Button>
            </CardContent>
          </Card>

          {/* Actions */}
          <Card className="glass border-border border-l-4 border-l-emerald-500 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
               <Play size={100} />
            </div>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                  <Play size={16} />
                </div>
                <div>
                  <CardTitle className="text-lg">3. Actions</CardTitle>
                  <CardDescription>What should happen?</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
               <Button variant="outline" className="w-full justify-start border-dashed border-2 py-8 text-muted-foreground hover:text-foreground hover:border-emerald-500/50 transition-colors">
                 <Plus size={16} className="mr-2" /> Add Action
               </Button>
            </CardContent>
          </Card>

        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <Card className="glass border-border bg-primary/5">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Activity size={16} className="text-primary" />
                Automation Engine
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground mb-4">
                Automations help reduce manual work by automatically executing actions when specific events occur in the system.
              </p>
              <ul className="text-xs space-y-2 text-muted-foreground">
                <li className="flex gap-2"><span className="text-primary">•</span> Rules are evaluated sequentially.</li>
                <li className="flex gap-2"><span className="text-primary">•</span> Ensure no circular dependencies are created.</li>
                <li className="flex gap-2"><span className="text-primary">•</span> Actions are logged in the audit trail.</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
