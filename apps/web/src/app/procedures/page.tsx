'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookOpen, ChevronRight, Clock, Layers } from 'lucide-react';

import type { Procedure } from '@aiopsxpert/domain';
import { procedureClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readList } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';

const loadProcedures = async () => readList<Procedure>(await procedureClient.listProcedures());

/** The API's list has no number of steps. */
const UNKNOWN_STEP_COUNT = '—';

/** The API saves 0 when no time was given. */
function formatDuration(minutes?: number): string {
  return minutes ? `${minutes} min` : '—';
}

export default function ProceduresPage() {
  const router = useRouter();
  const { state, rows: procedures } = useApiList(loadProcedures);

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <MasterViewContainer title="Procedure Hub" onSearch={() => {}} onAdd={() => router.push('/procedures/new')}>
        {(viewMode) => {
          if (procedures.length === 0) return <ListMessage state={state} />;
          return viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Procedure</TableHead>
                    <TableHead className="text-foreground">Category</TableHead>
                    <TableHead className="text-foreground">Steps</TableHead>
                    <TableHead className="text-foreground">Est. Time</TableHead>
                    <TableHead className="text-foreground">Status</TableHead>
                    <TableHead className="text-right text-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {procedures.map((proc) => (
                    <TableRow
                      key={proc.id}
                      className="border-border hover:bg-muted/30 transition-colors cursor-pointer group"
                      onClick={() => router.push(`/procedures/${proc.id}`)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                            <BookOpen size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-foreground">{proc.title}</div>
                            <div className="text-[10px] text-muted-foreground font-mono">Version: {proc.version}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-medium">{proc.category}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Layers size={12} />
                          {UNKNOWN_STEP_COUNT}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock size={12} />
                          {formatDuration(proc.estimatedDurationMinutes)}
                        </div>
                      </TableCell>
                      <TableCell>
                        {proc.status === 'published' ? (
                          <Badge className="bg-emerald-500/20 text-emerald-500 border-none text-[10px] uppercase">
                            Published
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            {proc.status}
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
              {procedures.map((proc) => (
                <Card key={proc.id} className="glass border-border hover:border-primary/50 transition-all group overflow-hidden">
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start">
                      <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                        <BookOpen size={20} />
                      </div>
                      <div>
                        {proc.status === 'published' ? (
                          <Badge className="bg-emerald-500/20 text-emerald-500 border-none text-[10px] uppercase">
                            Published
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            {proc.status}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="mt-4">
                      <CardTitle className="text-lg font-bold font-heading line-clamp-1">{proc.title}</CardTitle>
                      <CardDescription className="text-[10px] font-mono tracking-tighter mt-1">
                        {proc.category} • v{proc.version}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 py-3 border-y border-border/50">
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Steps</p>
                        <p className="text-xs font-bold flex items-center gap-1">
                          <Layers size={12} /> {UNKNOWN_STEP_COUNT}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Est. Time</p>
                        <p className="text-xs font-bold flex items-center gap-1">
                          <Clock size={12} /> {formatDuration(proc.estimatedDurationMinutes)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-[10px] uppercase font-bold text-primary hover:text-primary hover:bg-primary/10"
                        onClick={() => router.push(`/procedures/${proc.id}`)}
                      >
                        View Details <ChevronRight size={14} className="ml-1" />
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
