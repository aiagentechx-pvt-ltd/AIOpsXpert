'use client';

import React, { useEffect, useState } from 'react';
import { workforceClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, Users, Shield, Briefcase, Award, Star } from 'lucide-react';
import { WorkerAvailabilityPanel } from '@/components/workforce/WorkerAvailabilityPanel';
import { UtilisationWidget } from '@/components/workforce/UtilisationWidget';

export default function WorkforcePage() {
  const [workers, setWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWorkforce = async () => {
      try {
        const response = await workforceClient.listUsers();

        // Map backend response to UI structure if necessary
        const mappedWorkers =
          (response as any).data?.map((user: any) => ({
            id: user.id,
            name: `${user.firstName} ${user.lastName}`,
            role: user.role || 'Technician',
            department: 'Maintenance',
            status: user.isActive ? 'on_duty' : 'off_duty',
            skills: user.skills || ['General'],
            availability: user.isActive ? 'Available' : 'Unavailable',
            rating: 4.5,
          })) || [];
        setWorkers(mappedWorkers);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };

    fetchWorkforce();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'on_duty':
        return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">On Duty</Badge>;
      case 'off_duty':
        return <Badge className="bg-slate-500/10 text-slate-500 border-slate-500/20">Off Duty</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="page-container space-y-6">
      <UtilisationWidget />

      <MasterViewContainer title="Workforce Management" onSearch={() => {}} onExport={() => {}} onAdd={() => {}}>
        {(viewMode) => (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-3">
              {viewMode === 'table' ? (
                <div className="table-wrapper bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass overflow-hidden">
                  <Table>
                    <TableHeader className="bg-slate-50 dark:bg-white/[0.02]">
                      <TableRow className="border-slate-200 dark:border-border hover:bg-transparent">
                        <TableHead className="text-slate-900 dark:text-white">Employee</TableHead>
                        <TableHead className="text-slate-900 dark:text-white">Role</TableHead>
                        <TableHead className="text-slate-900 dark:text-white">Status</TableHead>
                        <TableHead className="text-slate-900 dark:text-white">Skills</TableHead>
                        <TableHead className="text-slate-900 dark:text-white">Rating</TableHead>
                        <TableHead className="text-right text-slate-900 dark:text-white">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {workers.map((worker) => (
                        <TableRow
                          key={worker.id}
                          className="border-slate-200 dark:border-border hover:bg-slate-50 dark:hover:bg-background transition-colors"
                        >
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-xs font-bold text-white">
                                {worker.name
                                  .split(' ')
                                  .map((n: string) => n[0])
                                  .join('')}
                              </div>
                              <div>
                                <div className="text-slate-900 dark:text-white font-medium">{worker.name}</div>
                                <div className="text-xs text-muted-foreground">{worker.department}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Briefcase size={14} className="text-muted-foreground" />
                              <span className="text-sm">{worker.role}</span>
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(worker.status)}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {worker.skills.slice(0, 2).map((skill: string) => (
                                <Badge
                                  key={skill}
                                  variant="secondary"
                                  className="text-[10px] py-0 px-1.5 h-5 bg-background text-foreground border-border"
                                >
                                  {skill}
                                </Badge>
                              ))}
                              {worker.skills.length > 2 && (
                                <span className="text-[10px] text-muted-foreground">+{worker.skills.length - 2}</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-amber-400">
                              <Star size={14} fill="currentColor" />
                              <span className="text-sm font-bold">{worker.rating}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon" className="hover:bg-white/10 text-muted-foreground">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4 duration-500">
                  {workers.map((worker) => (
                    <Card
                      key={worker.id}
                      className="bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass hover:border-primary/50 transition-all group overflow-hidden"
                    >
                      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-background border border-border flex items-center justify-center overflow-hidden">
                            <div className="w-full h-full bg-gradient-to-tr from-primary/30 to-secondary/30 flex items-center justify-center text-white font-bold">
                              {worker.name
                                .split(' ')
                                .map((n: string) => n[0])
                                .join('')}
                            </div>
                          </div>
                          <div>
                            <CardTitle className="text-lg font-bold text-slate-900 dark:text-white font-heading">
                              {worker.name}
                            </CardTitle>
                            <p className="text-xs text-muted-foreground">{worker.role}</p>
                          </div>
                        </div>
                        {getStatusBadge(worker.status)}
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {worker.skills.map((skill: string) => (
                            <Badge key={skill} className="bg-primary/5 text-primary border-primary/10 text-[10px]">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                        <div className="pt-2 flex items-center justify-between border-t border-slate-200 dark:border-border">
                          <div className="flex flex-col">
                            <span className="text-[10px] text-muted-foreground uppercase">Availability</span>
                            <span className="text-xs font-semibold text-slate-900 dark:text-white">{worker.availability}</span>
                          </div>
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] text-muted-foreground uppercase">Compliance</span>
                            <span className="text-xs font-semibold text-emerald-400">100%</span>
                          </div>
                        </div>
                      </CardContent>
                      <CardFooter className="pt-4 border-t border-slate-200 dark:border-border flex justify-between">
                        <Button variant="ghost" className="text-muted-foreground hover:text-white h-8 px-3 text-xs">
                          View Schedule
                        </Button>
                        <Button className="btn-premium h-8 px-4 text-xs">Assign Task</Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </div>
            <div className="lg:col-span-1">
              <WorkerAvailabilityPanel />
            </div>
          </div>
        )}
      </MasterViewContainer>
    </div>
  );
}
