'use client';

import React, { useEffect, useState } from 'react';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { escalationClient } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Plus, Settings2, Bell, RefreshCw } from 'lucide-react';

export default function EscalationMatrixPage() {
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRules();
  }, []);

  const fetchRules = async () => {
    try {
      const data = await escalationClient.getRules();
      setRules(data || []);
    } catch (e) {
      // Fallback
      setRules([
        {
          id: '1',
          name: 'High Priority SLA Breach',
          triggerCondition: 'sla_breach',
          delayMinutes: 15,
          escalationAction: 'notify_plant_manager',
          isActive: true,
        },
        {
          id: '2',
          name: 'Unassigned Emergency',
          triggerCondition: 'task_not_started',
          delayMinutes: 10,
          escalationAction: 'reassign',
          isActive: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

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
        {() => (
          <div className="table-wrapper glass border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-white/[0.02]">
                <TableRow className="border-border">
                  <TableHead className="text-white">Rule Name</TableHead>
                  <TableHead className="text-white">Condition</TableHead>
                  <TableHead className="text-white">Delay</TableHead>
                  <TableHead className="text-white">Action</TableHead>
                  <TableHead className="text-white">Status</TableHead>
                  <TableHead className="text-right text-white">Manage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Loading escalation rules...
                    </TableCell>
                  </TableRow>
                ) : rules.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No escalation rules configured
                    </TableCell>
                  </TableRow>
                ) : (
                  rules.map((r) => (
                    <TableRow key={r.id} className="border-border hover:bg-white/[0.02]">
                      <TableCell className="font-medium text-white">{r.name}</TableCell>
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
                          <span className="text-sm text-white">{formatCondition(r.escalationAction)}</span>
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
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </MasterViewContainer>
    </div>
  );
}
