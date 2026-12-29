'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Settings, ChevronRight, Activity } from 'lucide-react';

import type { AutomationRule } from '@aiopsxpert/domain';
import { automationClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readList } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';

const loadAutomations = async () => readList<AutomationRule>(await automationClient.listRules());

export default function AutomationsPage() {
  const router = useRouter();
  const { state, rows: automations } = useApiList(loadAutomations);

  const formatTrigger = (trigger: string) => {
    return trigger.replace(/([A-Z])/g, ' $1').trim();
  };

  const formatAction = (actions: any[]) => {
    if (!actions || actions.length === 0) return 'No Action';
    const action = actions[0];
    return action.type.replace(/_/g, ' ').replace(/\b\w/g, (l: any) => l.toUpperCase());
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <MasterViewContainer title="Automations" onSearch={() => {}} onAdd={() => router.push('/automations/new')}>
        {(viewMode) => {
          if (automations.length === 0) return <ListMessage state={state} />;
          return viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Name</TableHead>
                    <TableHead className="text-foreground">Trigger</TableHead>
                    <TableHead className="text-foreground">Condition</TableHead>
                    <TableHead className="text-foreground">Action</TableHead>
                    <TableHead className="text-foreground">Status</TableHead>
                    <TableHead className="text-right text-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {automations.map((rule) => (
                    <TableRow
                      key={rule.id}
                      className="border-border hover:bg-muted/30 transition-colors cursor-pointer group"
                      onClick={() => router.push(`/automations/${rule.id}`)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                            <Settings size={18} />
                          </div>
                          <div className="font-bold text-foreground">{rule.name}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-medium">{formatTrigger(rule.triggerEvent)}</TableCell>
                      <TableCell className="text-xs font-mono">{JSON.stringify(rule.conditions)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatAction(rule.actions)}</TableCell>
                      <TableCell>
                        {rule.isActive ? (
                          <Badge className="bg-emerald-500/20 text-emerald-500 border-none text-[10px] uppercase">Active</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {automations.map((rule) => (
                <Card key={rule.id} className="glass border-border hover:border-primary/50 transition-all group overflow-hidden">
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start">
                      <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                        <Activity size={20} />
                      </div>
                      <div>
                        {rule.isActive ? (
                          <Badge className="bg-emerald-500/20 text-emerald-500 border-none text-[10px] uppercase">Active</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            Inactive
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="mt-4">
                      <CardTitle className="text-lg font-bold font-heading line-clamp-1">{rule.name}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 py-3 border-y border-border/50">
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Trigger</p>
                        <p className="text-xs font-bold">{formatTrigger(rule.triggerEvent)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Action</p>
                        <p className="text-xs font-bold truncate">{formatAction(rule.actions)}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-[10px] uppercase font-bold text-primary hover:text-primary hover:bg-primary/10"
                        onClick={() => router.push(`/automations/${rule.id}`)}
                      >
                        Edit Rule <ChevronRight size={14} className="ml-1" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          );
        }}
      </MasterViewContainer>
    </div>
  );
}
