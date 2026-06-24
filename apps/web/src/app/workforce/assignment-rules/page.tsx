"use client";

import { useState, useEffect } from 'react';
import { workforceClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Settings, 
  GripVertical, 
  Trash2, 
  Play, 
  Pause, 
  Edit,
  CheckCircle2,
  AlertCircle,
  Plus
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export default function AssignmentRulesPage() {
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [currentRule, setCurrentRule] = useState<any>(null);

  useEffect(() => {
    fetchRules();
  }, []);

  const fetchRules = async () => {
    try {
      setLoading(true);
      const data = await workforceClient.listAssignmentRules();
      setRules(data || []);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (id: string, currentStatus: boolean) => {
    try {
      await workforceClient.toggleAssignmentRule(id, !currentStatus);
      fetchRules();
    } catch (error) {
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this rule?')) return;
    try {
      await workforceClient.deleteAssignmentRule(id);
      fetchRules();
    } catch (error) {
    }
  };

  const handleSave = async () => {
    try {
      if (currentRule.id) {
        await workforceClient.updateAssignmentRule(currentRule.id, currentRule);
      } else {
        await workforceClient.createAssignmentRule(currentRule);
      }
      setIsEditing(false);
      fetchRules();
    } catch (error) {
    }
  };

  const renderStrategyBadge = (type: string) => {
    switch (type) {
      case 'SkillMatch': return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Skill Match</Badge>;
      case 'RoundRobin': return <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/20">Round Robin</Badge>;
      case 'LeastLoaded': return <Badge className="bg-orange-500/10 text-orange-500 border-orange-500/20">Least Loaded</Badge>;
      case 'Fifo': return <Badge className="bg-slate-500/10 text-muted-foreground border-slate-500/20">FIFO</Badge>;
      default: return <Badge variant="outline">{type}</Badge>;
    }
  };

  return (
    <div className="page-container space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-heading">Assignment Rules</h1>
          <p className="text-muted-foreground text-sm mt-1">Configure automated workforce orchestration strategies.</p>
        </div>
        <Button className="btn-premium flex items-center gap-2" onClick={() => {
          setCurrentRule({
            name: '',
            priority: rules.length + 1,
            isActive: true,
            conditions: {},
            strategy: { type: 'LeastLoaded', requireAllMandatorySkills: true }
          });
          setIsEditing(true);
        }}>
          <Plus size={18} /> Add Rule
        </Button>
      </div>

      <div className="space-y-4">
        <div className="table-wrapper bg-card border-border overflow-hidden">
          <Table>
            <TableHeader className="bg-white/[0.02]">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-[50px]"></TableHead>
                <TableHead className="text-foreground">Rule Name</TableHead>
                <TableHead className="text-foreground">Priority</TableHead>
                <TableHead className="text-foreground">Strategy</TableHead>
                <TableHead className="text-foreground">Conditions</TableHead>
                <TableHead className="text-foreground">Status</TableHead>
                <TableHead className="text-right text-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array(3).fill(0).map((_, i) => (
                  <TableRow key={i} className="border-border">
                    <TableCell colSpan={7} className="text-center py-8 animate-pulse text-muted-foreground">Loading rules...</TableCell>
                  </TableRow>
                ))
              ) : rules.length === 0 ? (
                <TableRow className="border-border">
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">No assignment rules defined.</TableCell>
                </TableRow>
              ) : rules.sort((a, b) => a.priority - b.priority).map((rule) => (
                <TableRow key={rule.id} className="border-border table-row-hover">
                  <TableCell>
                    <GripVertical size={16} className="text-muted-foreground cursor-grab active:cursor-grabbing" />
                  </TableCell>
                  <TableCell>
                    <div className="text-foreground font-medium">{rule.name}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="bg-background text-foreground">#{rule.priority}</Badge>
                  </TableCell>
                  <TableCell>{renderStrategyBadge(rule.strategy.type)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {rule.conditions?.workOrderPriorities?.map((p: string) => (
                        <Badge key={p} variant="outline" className="text-[10px] h-5 border-border">{p}</Badge>
                      ))}
                      {rule.conditions?.workOrderTypes?.map((t: string) => (
                        <Badge key={t} variant="outline" className="text-[10px] h-5 border-border">{t}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    {rule.isActive ? (
                      <div className="flex items-center gap-1.5 text-emerald-500">
                        <CheckCircle2 size={14} />
                        <span className="text-xs font-medium">Active</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <AlertCircle size={14} />
                        <span className="text-xs font-medium">Inactive</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 hover:bg-white/10 text-muted-foreground"
                        onClick={() => handleToggle(rule.id, rule.isActive)}
                      >
                        {rule.isActive ? <Pause size={14} /> : <Play size={14} />}
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 hover:bg-white/10 text-muted-foreground"
                        onClick={() => {
                          setCurrentRule(rule);
                          setIsEditing(true);
                        }}
                      >
                        <Edit size={14} />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 hover:bg-white/10 text-destructive/70 hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(rule.id)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <Card className="bg-card border-border bg-primary/5">
          <CardContent className="py-4 flex items-start gap-4">
            <div className="bg-primary/20 p-2 rounded-lg text-primary">
              <Settings size={20} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-foreground">Rule Evaluation Flow</h4>
              <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
                Rules are evaluated sequentially starting from Priority #1. The first rule that matches the work order conditions will be used to assign the task. If no rules match, the system falls back to the <strong>Default FIFO (Least Loaded)</strong> strategy.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isEditing} onOpenChange={setIsEditing}>
        <DialogContent className="glass border-border sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="text-foreground">{currentRule?.id ? 'Edit Assignment Rule' : 'New Assignment Rule'}</DialogTitle>
          </DialogHeader>
          
          {currentRule && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-foreground">Rule Name</Label>
                <Input 
                  value={currentRule.name}
                  onChange={e => setCurrentRule({...currentRule, name: e.target.value})}
                  placeholder="e.g. Critical Breakdown Rule"
                  className="bg-background border-border text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-foreground">Priority</Label>
                  <Input 
                    type="number"
                    value={currentRule.priority}
                    onChange={e => setCurrentRule({...currentRule, priority: parseInt(e.target.value)})}
                    className="bg-background border-border text-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-foreground">Strategy</Label>
                  <select 
                    className="w-full h-10 px-3 rounded-md bg-background border border-border text-foreground text-sm"
                    value={currentRule.strategy.type}
                    onChange={e => setCurrentRule({...currentRule, strategy: {...currentRule.strategy, type: e.target.value}})}
                  >
                    <option value="LeastLoaded">Least Loaded</option>
                    <option value="RoundRobin">Round Robin</option>
                    <option value="SkillMatch">Skill Match</option>
                    <option value="Fifo">FIFO</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 bg-background p-4 rounded-xl border border-border">
                <Label className="text-foreground text-xs font-bold uppercase tracking-wider">Conditions (OR Logic)</Label>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" className="rounded bg-background border-border" />
                    <span className="text-xs text-muted-foreground">Match specific Work Order Types</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" className="rounded bg-background border-border" />
                    <span className="text-xs text-muted-foreground">Match specific Priorities</span>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
            <Button className="btn-premium" onClick={handleSave}>Save Rule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
