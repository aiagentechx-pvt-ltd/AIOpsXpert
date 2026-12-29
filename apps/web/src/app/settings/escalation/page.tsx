'use client';

import React from 'react';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import type { EscalationRule } from '@aiopsxpert/domain';
import { escalationClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readList } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Plus, Settings2, Bell, RefreshCw } from 'lucide-react';

const loadRules = async () => readList<EscalationRule>(await escalationClient.getRules());

export default function EscalationMatrixPage() {
  const { state, rows: rules } = useApiList(loadRules);

  const formatCondition = (condition: string) => {
    return condition.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  return (
    <div className="page-container">
      <MasterViewContainer
        title="Escalation Matrix"
        onSearch={() => {}}
        onAdd={() => {}}
        customActions={
          <Button className="btn-premium">
            <Plus size={16} className="mr-2" /> New Rule
          </Button>
        }
      >
        {() =>
          rules.length === 0 ? (
            <ListMessage state={state} />
          ) : (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-white/[0.02]">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Rule Name</TableHead>
                    <TableHead className="text-foreground">Condition</TableHead>
                    <TableHead className="text-foreground">Delay</TableHead>
                    <TableHead className="text-foreground">Action</TableHead>
                    <TableHead className="text-foreground">Status</TableHead>
                    <TableHead className="text-right text-foreground">Manage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rules.map((r) => (
                    <TableRow key={r.id} className="border-border hover:bg-white/[0.02]">
                      <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-amber-400 border-amber-400/20 bg-amber-400/5">
                          {formatCondition(r.triggerCondition)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{r.delayMinutes} mins</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {r.escalationAction.includes('notify') ? (
                            <Bell size={14} className="text-blue-400" />
                          ) : (
                            <RefreshCw size={14} className="text-emerald-400" />
                          )}
                          <span className="text-sm text-foreground">{formatCondition(r.escalationAction)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {r.isActive ? (
                          <Badge className="bg-emerald-500/10 text-emerald-500 border-none">Active</Badge>
                        ) : (
                          <Badge className="bg-slate-500/10 text-slate-500 border-none">Disabled</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-white">
                          <Settings2 size={16} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )
        }
      </MasterViewContainer>
    </div>
  );
}
