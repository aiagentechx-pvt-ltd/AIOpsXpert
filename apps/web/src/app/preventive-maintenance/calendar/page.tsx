'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { pmClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, Plus, Wrench, Truck, Activity, Filter } from 'lucide-react';

export default function PmCalendarPage() {
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<any[]>([]);

  useEffect(() => {
    pmClient
      .getCalendarData(currentDate.getFullYear(), currentDate.getMonth() + 1)
      .then((data) => setEvents(Array.isArray(data) ? data : ((data as any)?.data ?? [])))
      .catch(() => setEvents([]));
  }, [currentDate]);

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const monthName = currentDate.toLocaleString('default', { month: 'long' });
  const year = currentDate.getFullYear();

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const renderDays = () => {
    const days = [];
    // Padding for first day
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`empty-${i}`} className="h-32 border-border bg-white/[0.01]" />);
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const dayEvents = events.filter((e) => e.day === i);
      days.push(
        <div key={i} className="h-32 border-border border p-2 hover:bg-white/[0.02] transition-colors relative group">
          <span className="text-xs font-bold text-muted-foreground group-hover:text-white transition-colors">{i}</span>
          <div className="mt-1 space-y-1">
            {dayEvents.map((event) => (
              <div
                key={event.id}
                className={`text-[10px] p-1 rounded border truncate flex items-center gap-1 cursor-pointer transition-all hover:scale-105 ${
                  event.priority === 'high'
                    ? 'bg-rose-500/20 border-rose-500/30 text-rose-300'
                    : event.priority === 'medium'
                      ? 'bg-amber-500/20 border-amber-500/30 text-amber-300'
                      : 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {event.asset.toLowerCase().includes('machine') ? (
                  <Wrench size={8} />
                ) : event.asset.toLowerCase().includes('truck') ? (
                  <Truck size={8} />
                ) : (
                  <Activity size={8} />
                )}
                {event.asset}
              </div>
            ))}
          </div>
          {i === new Date().getDate() && currentDate.getMonth() === new Date().getMonth() && (
            <div
              className="absolute top-1 right-1 w-1.5 h-1.5 bg-primary rounded-full shadow-[0_0_8px_var(--primary)]"
              title="Today"
            />
          )}
        </div>,
      );
    }
    return days;
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/preventive-maintenance')}
            className="hover:bg-white/10"
          >
            <ChevronLeft size={20} />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white font-heading">PM Calendar</h1>
            <p className="text-muted-foreground text-sm">Visualize and manage upcoming maintenance tasks.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex glass rounded-lg overflow-hidden border-border">
            <Button variant="ghost" size="icon" onClick={prevMonth} className="rounded-none hover:bg-white/10">
              <ChevronLeft size={16} />
            </Button>
            <div className="px-4 flex items-center justify-center min-w-[140px] text-sm font-bold text-white border-x border-border">
              {monthName} {year}
            </div>
            <Button variant="ghost" size="icon" onClick={nextMonth} className="rounded-none hover:bg-white/10">
              <ChevronRight size={16} />
            </Button>
          </div>
          <Button variant="outline" className="glass gap-2">
            <Filter size={16} /> Filters
          </Button>
          <Button onClick={() => router.push('/preventive-maintenance/new')} className="gap-2">
            <Plus size={16} /> Add Event
          </Button>
        </div>
      </div>

      <Card className="glass border-border overflow-hidden">
        <CardHeader className="bg-white/[0.02] border-b border-border py-4">
          <div className="grid grid-cols-7 gap-0 text-center">
            {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((day) => (
              <div key={day} className="text-[10px] font-bold tracking-widest text-muted-foreground">
                {day}
              </div>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-7 gap-0 border-t border-border">{renderDays()}</div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="glass border-border">
          <CardHeader>
            <CardTitle className="text-sm font-bold uppercase tracking-widest text-primary">Monthly Stats</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Total PMs</span>
              <span className="text-lg font-bold text-white">12</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Completed</span>
              <span className="text-lg font-bold text-emerald-400">8</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Pending</span>
              <span className="text-lg font-bold text-amber-400">4</span>
            </div>
          </CardContent>
        </Card>

        <Card className="glass border-border md:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-bold uppercase tracking-widest text-white">Legend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-rose-500/20 border border-rose-500/30" />
                <span className="text-xs text-muted-foreground italic">High Priority</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-amber-500/20 border border-amber-500/30" />
                <span className="text-xs text-muted-foreground italic">Medium Priority</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-emerald-500/20 border border-emerald-500/30" />
                <span className="text-xs text-muted-foreground italic">Low Priority</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
