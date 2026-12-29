'use client';

import React, { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { pmClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readPmDates } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, Plus, Wrench, Filter } from 'lucide-react';

/** One day on which the maintenance of a schedule is due. */
interface PmDate {
  date: string;
  scheduleId: string;
  name: string;
}

export default function PmCalendarPage() {
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState(new Date());
  const year = currentDate.getFullYear();
  const monthIndex = currentDate.getMonth();
  // The API counts the months from 0, as `Date` does.
  const loadPmDates = useCallback(
    async () => readPmDates<PmDate>(await pmClient.getCalendarData(year, monthIndex)),
    [year, monthIndex],
  );
  const { state, rows: pmDates } = useApiList(loadPmDates);

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const renderDays = () => {
    const days = [];
    // Padding for first day
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`empty-${i}`} className="h-32 border-border bg-white/[0.01]" />);
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const dateText = new Date(year, monthIndex, i).toDateString();
      const dayPmDates = pmDates.filter(({ date }) => new Date(date).toDateString() === dateText);
      days.push(
        <div key={i} className="h-32 border-border border p-2 hover:bg-white/[0.02] transition-colors relative group">
          <span className="text-xs font-bold text-muted-foreground group-hover:text-white transition-colors">{i}</span>
          <div className="mt-1 space-y-1">
            {dayPmDates.map(({ scheduleId, date, name }) => (
              <div
                key={`${scheduleId}-${date}`}
                className="text-[10px] p-1 rounded border truncate flex items-center gap-1 bg-emerald-500/20 border-emerald-500/30 text-foreground"
              >
                <Wrench size={8} />
                {name}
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
            <h1 className="text-3xl font-bold text-foreground font-heading">PM Calendar</h1>
            <p className="text-muted-foreground text-sm">Visualize and manage upcoming maintenance tasks.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex glass rounded-lg overflow-hidden border-border">
            <Button variant="ghost" size="icon" onClick={prevMonth} className="rounded-none hover:bg-white/10">
              <ChevronLeft size={16} />
            </Button>
            <div className="px-4 flex items-center justify-center min-w-[140px] text-sm font-bold text-foreground border-x border-border">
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

      {pmDates.length === 0 && <ListMessage state={state} />}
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
    </div>
  );
}
