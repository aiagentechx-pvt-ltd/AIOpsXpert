'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { templateClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, LayoutList, Clock, AlertCircle } from 'lucide-react';

interface ChecklistTemplate {
  id: string;
  name: string;
  description?: string;
  operationType?: string;
  taskCount?: number;
  estimatedDuration?: number;
  createdAt?: string;
  version?: number;
}

export default function TemplatesMasterPage() {
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await templateClient.listChecklistTemplates();
      setTemplates(items as ChecklistTemplate[]);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load templates');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const getStatusBadge = (type?: string) => {
    switch (type) {
      case 'maintenance':
      case 'preventive':
        return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Preventive</Badge>;
      case 'breakdown':
        return <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20">Breakdown</Badge>;
      case 'patrol':
      case 'inspection':
        return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Patrol/Audit</Badge>;
      case 'calibration':
        return <Badge className="bg-violet-500/10 text-violet-500 border-violet-500/20">Calibration</Badge>;
      default:
        return <Badge variant="outline">{type ?? 'general'}</Badge>;
    }
  };

  return (
    <div className="page-container">
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <MasterViewContainer
        title="Checklist Templates"
        onSearch={() => {}}
        onExport={() => {}}
        onAdd={() => router.push('/templates/new')}
      >
        {(viewMode) => (
          viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-white/[0.02]">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-white">Template Name</TableHead>
                    <TableHead className="text-white">Type</TableHead>
                    <TableHead className="text-white">Tasks</TableHead>
                    <TableHead className="text-white">Est. Duration</TableHead>
                    <TableHead className="text-white">Version</TableHead>
                    <TableHead className="text-white">Created</TableHead>
                    <TableHead className="text-right text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && (
                    <TableRow><TableCell colSpan={7} className="text-center py-12 text-slate-400">Loading templates…</TableCell></TableRow>
                  )}
                  {!loading && templates.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center py-12 text-slate-400">
                      No checklist templates yet. Click <strong>Add</strong> to build one.
                    </TableCell></TableRow>
                  )}
                  {(Array.isArray(templates) ? templates : (templates?.data && Array.isArray(templates.data) ? templates.data : [])).map((t) => (
                    <TableRow key={t.id} className="border-border table-row-hover">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center border border-border">
                            <FileText size={16} className="text-primary" />
                          </div>
                          <span className="text-white font-medium">{t.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(t.operationType)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <LayoutList size={14} className="text-muted-foreground" />
                          <span>{t.taskCount ?? 0} steps</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-muted-foreground" />
                          <span>{t.estimatedDuration ?? '—'} min</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">v{t.version ?? 1}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {t.createdAt ? new Date(t.createdAt).toLocaleDateString() : '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => router.push(`/templates/${t.id}`)}>
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(Array.isArray(templates) ? templates : (templates?.data && Array.isArray(templates.data) ? templates.data : [])).map((t) => (
                <Card key={t.id} className="glass border-border hover:border-primary/50 transition-all group">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-lg font-bold text-white font-heading">{t.name}</CardTitle>
                    {getStatusBadge(t.operationType)}
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <LayoutList size={14} className="text-primary" />
                        <span>{t.taskCount ?? 0} Tasks</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock size={14} className="text-primary" />
                        <span>{t.estimatedDuration ?? '—'} min</span>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-4 border-t border-border flex justify-between items-center">
                    <span className="text-xs text-muted-foreground italic">v{t.version ?? 1}</span>
                    <Button size="sm" className="h-8 px-3 text-xs" onClick={() => router.push(`/templates/${t.id}`)}>Edit Builder</Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )
        )}
      </MasterViewContainer>
    </div>
  );
}
