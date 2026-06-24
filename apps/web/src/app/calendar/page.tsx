"use client";

import React, { useEffect, useState } from 'react';
import { calendarClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Clock, 
  Calendar as CalendarIcon, 
  Globe, 
  Zap,
  MoreHorizontal,
  Plus,
  Coffee,
  Moon,
  Sun
} from 'lucide-react';

export default function CalendarMasterPage() {
  const [calendars, setCalendars] = useState<any[]>([]);

  useEffect(() => {
    calendarClient.listCalendars()
      .then(data => setCalendars(Array.isArray(data) ? data : (data as any)?.data ?? []))
      .catch(() => setCalendars([]));
  }, []);

  const getDayName = (day: number) => {
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day];
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <MasterViewContainer
        title="Business Calendars & Shifts"
        onSearch={() => {}}
        onExport={() => {}}
        onAdd={() => {}}
      >
        {(viewMode) => (
          viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Calendar Name</TableHead>
                    <TableHead className="text-foreground">Timezone</TableHead>
                    <TableHead className="text-foreground">Work Hours</TableHead>
                    <TableHead className="text-foreground">Working Days</TableHead>
                    <TableHead className="text-foreground">Status</TableHead>
                    <TableHead className="text-right text-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(Array.isArray(calendars) ? calendars : (calendars?.data && Array.isArray(calendars.data) ? calendars.data : [])).map((cal) => (
                    <TableRow key={cal.id} className="border-border hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <CalendarIcon className="text-primary" size={18} />
                          </div>
                          <span className="font-medium text-foreground">{cal.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Globe size={12} /> {cal.timezone}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                          <Clock size={12} /> {cal.workStartTime} - {cal.workEndTime}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {[0, 1, 2, 3, 4, 5, 6].map(day => (
                            <div 
                              key={day}
                              className={`w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold ${
                                cal.workDays.includes(day) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {getDayName(day)[0]}
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        {cal.is24x7 ? (
                          <Badge className="bg-amber-500/10 text-amber-500 border-none">24/7 Active</Badge>
                        ) : (
                          <Badge className="bg-blue-500/10 text-blue-500 border-none">Standard</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" className="hover:bg-muted">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {(Array.isArray(calendars) ? calendars : (calendars?.data && Array.isArray(calendars.data) ? calendars.data : [])).map((cal) => (
                <Card key={cal.id} className="glass border-border hover:border-primary/50 transition-all group overflow-hidden">
                  <CardHeader className="border-b border-border/50 bg-muted/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                          <Zap size={20} />
                        </div>
                        <div>
                          <CardTitle className="text-lg font-bold text-foreground font-heading">{cal.name}</CardTitle>
                          <CardDescription className="text-xs">{cal.timezone}</CardDescription>
                        </div>
                      </div>
                      <Badge variant="outline" className="border-border">SHIFT MASTER</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6 space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3 rounded-lg bg-muted/50 border border-border">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Shift Starts</div>
                        <div className="flex items-center gap-2 text-foreground font-bold">
                          <Sun size={14} className="text-amber-500" /> {cal.workStartTime}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-muted/50 border border-border">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Shift Ends</div>
                        <div className="flex items-center gap-2 text-foreground font-bold">
                          <Moon size={14} className="text-indigo-400" /> {cal.workEndTime}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-3">Operating Days</div>
                      <div className="flex justify-between">
                        {[0, 1, 2, 3, 4, 5, 6].map(day => (
                          <div key={day} className="flex flex-col items-center gap-1">
                            <div 
                              className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${
                                cal.workDays.includes(day) 
                                  ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-110' 
                                  : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {getDayName(day)[0]}
                            </div>
                            <span className="text-[9px] text-muted-foreground">{getDayName(day)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="bg-muted/20 border-t border-border p-4 flex justify-between">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Coffee size={14} /> Breaks Configured
                    </div>
                    <Button variant="ghost" className="text-primary text-xs font-bold hover:bg-primary/10">Configure Holidays</Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )
        )}
      </MasterViewContainer>

      {/* Holiday Tracker Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-12">
        <div className="lg:col-span-1">
          <h2 className="text-2xl font-bold text-foreground font-heading">Upcoming Holidays</h2>
          <p className="text-sm text-muted-foreground mt-2">Annual holiday calendar for all production sites.</p>
          <Button className="btn-premium mt-6 w-full">
            <Plus size={18} className="mr-2" /> Sync with Global Registry
          </Button>
        </div>
        
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { date: 'May 1, 2026', name: 'Labor Day', status: 'observed' },
            { date: 'May 25, 2026', name: 'Memorial Day', status: 'half-day' }
          ].map((holiday, idx) => (
            <Card key={idx} className="glass border-border hover:bg-muted/20 transition-colors">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-accent/10 flex flex-col items-center justify-center text-accent">
                    <span className="text-[10px] font-bold uppercase">{holiday.date.split(' ')[0]}</span>
                    <span className="text-lg font-bold">{holiday.date.split(' ')[1].replace(',', '')}</span>
                  </div>
                  <div>
                    <div className="font-bold text-foreground">{holiday.name}</div>
                    <div className="text-xs text-muted-foreground">{holiday.status}</div>
                  </div>
                </div>
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
                  <MoreHorizontal size={18} />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
