"use client";

import React, { useEffect, useState } from 'react';
import { workforceClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, Clock, CheckCircle2, AlertCircle, Circle, Search, UserCheck } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

export const WorkerAvailabilityPanel = () => {
  const [allWorkers, setAllWorkers] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [skillFilter, setSkillFilter] = useState('');
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);

  useEffect(() => {
    fetchAvailability();
    const interval = setInterval(fetchAvailability, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    applyFilters();
  }, [allWorkers, statusFilter, skillFilter]);

  const fetchAvailability = async () => {
    try {
      const response = await workforceClient.getAvailability();
      setAllWorkers(response || []);
    } catch (error) {
      setAllWorkers([]);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let result = [...allWorkers];
    if (statusFilter !== 'all') {
      result = (Array.isArray(result) ? result : (result?.data && Array.isArray(result.data) ? result.data : [])).filter(w => w.status.toLowerCase() === statusFilter.toLowerCase());
    }
    if (skillFilter.trim()) {
      result = (Array.isArray(result) ? result : (result?.data && Array.isArray(result.data) ? result.data : [])).filter(w =>
        (w.skills as string[]).some(s => s.toLowerCase().includes(skillFilter.toLowerCase()))
      );
    }
    setFiltered(result);
  };

  const handleAssign = async (userId: string) => {
    const woTaskId = window.prompt('Enter Work Order Task ID to assign:');
    if (!woTaskId) return;
    setAssigningUserId(userId);
    try {
      await workforceClient.manualAssign(userId, woTaskId);
      await fetchAvailability();
    } catch (e: any) {
      alert(e?.message ?? 'Assignment failed');
    } finally {
      setAssigningUserId(null);
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'Available':
        return { color: 'text-emerald-500', bg: 'bg-emerald-500/10', icon: <CheckCircle2 size={14} className="mr-1" /> };
      case 'Assigned':
        return { color: 'text-blue-500', bg: 'bg-blue-500/10', icon: <Clock size={14} className="mr-1" /> };
      case 'On Break':
        return { color: 'text-amber-500', bg: 'bg-amber-500/10', icon: <AlertCircle size={14} className="mr-1" /> };
      default:
        return { color: 'text-slate-500', bg: 'bg-slate-500/10', icon: <Circle size={14} className="mr-1" /> };
    }
  };

  const counts = {
    total: allWorkers.length,
    available: (Array.isArray(allWorkers) ? allWorkers : (allWorkers?.data && Array.isArray(allWorkers.data) ? allWorkers.data : [])).filter(a => a.status === 'Available').length,
    assigned: (Array.isArray(allWorkers) ? allWorkers : (allWorkers?.data && Array.isArray(allWorkers.data) ? allWorkers.data : [])).filter(a => a.status === 'Assigned').length,
  };

  return (
    <Card className="bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass dark:bg-black/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-heading text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="text-primary" size={20} />
            Real-Time Availability
          </CardTitle>
          <div className="flex gap-2 text-xs">
            <Badge className="bg-emerald-500/20 text-emerald-400 border-none">{counts.available} Available</Badge>
            <Badge className="bg-blue-500/20 text-blue-400 border-none">{counts.assigned} Assigned</Badge>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-2 mt-3">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Filter by skill..."
              className="pl-7 h-8 text-xs bg-white dark:bg-slate-900 border-slate-300 dark:border-border text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-primary focus:ring-1 focus:ring-primary shadow-sm dark:shadow-none"
              value={skillFilter}
              onChange={e => setSkillFilter(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-[110px] text-xs bg-white dark:bg-slate-900 border-slate-300 dark:border-border text-slate-900 dark:text-white focus:border-primary focus:ring-1 focus:ring-primary shadow-sm dark:shadow-none">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-border shadow-md">
              <SelectItem value="all" className="focus:bg-slate-100 dark:focus:bg-white/10">All</SelectItem>
              <SelectItem value="available" className="focus:bg-slate-100 dark:focus:bg-white/10">Available</SelectItem>
              <SelectItem value="assigned" className="focus:bg-slate-100 dark:focus:bg-white/10">Assigned</SelectItem>
              <SelectItem value="on break" className="focus:bg-slate-100 dark:focus:bg-white/10">On Break</SelectItem>
              <SelectItem value="offline" className="focus:bg-slate-100 dark:focus:bg-white/10">Offline</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent>
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-3">
            {(Array.isArray(filtered) ? filtered : (filtered?.data && Array.isArray(filtered.data) ? filtered.data : [])).map((worker) => {
              const config = getStatusConfig(worker.status);
              return (
                <div key={worker.userId} className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-border bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/50 to-secondary/50 flex items-center justify-center text-white font-bold">
                      {worker.name.split(' ').map((n: string) => n[0]).join('')}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{worker.name}</div>
                      <div className="text-xs text-muted-foreground">{worker.role}</div>
                      {worker.skills?.length > 0 && (
                        <div className="flex gap-1 mt-0.5 flex-wrap">
                          {(worker.skills as string[]).slice(0, 2).map((s: string) => (
                            <span key={s} className="text-[9px] px-1 py-0.5 rounded bg-slate-200 dark:bg-background text-slate-700 dark:text-muted-foreground">{s}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Badge className={`${config.bg} ${config.color} border-none text-xs`}>
                      {config.icon} {worker.status}
                    </Badge>
                    {worker.status === 'Available' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 text-[10px] px-2 border-border hover:bg-primary/10 hover:text-primary"
                        disabled={assigningUserId === worker.userId}
                        onClick={() => handleAssign(worker.userId)}
                      >
                        <UserCheck size={10} className="mr-1" />
                        Assign
                      </Button>
                    )}
                    {worker.currentTaskId && (
                      <span className="text-[10px] text-muted-foreground hover:text-white cursor-pointer transition-colors">
                        View Task
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && !loading && (
              <p className="text-xs text-muted-foreground text-center py-8">No workers match the current filters.</p>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
