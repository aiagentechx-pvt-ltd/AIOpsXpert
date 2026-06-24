"use client";

import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { MapPin, Navigation, Clock, User } from 'lucide-react';

interface TravelLogEntry {
  id: string;
  userName: string;
  workOrderCode: string;
  startLocation: string;
  endLocation: string;
  distanceKm: number;
  durationMinutes: number;
  timestamp: string;
  geofenceStatus: 'verified' | 'violation' | 'skipped';
}

interface TravelLogTableProps {
  logs?: TravelLogEntry[];
}

export const TravelLogTable = ({ logs = [] }: TravelLogTableProps) => {
  return (
    <div className="table-wrapper bg-card border-border overflow-hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="border-border">
            <TableHead className="text-foreground">User</TableHead>
            <TableHead className="text-foreground">Work Order</TableHead>
            <TableHead className="text-foreground">Journey</TableHead>
            <TableHead className="text-foreground">Distance</TableHead>
            <TableHead className="text-foreground">Duration</TableHead>
            <TableHead className="text-foreground">Geofence</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.length === 0 && (
            <TableRow>
              <td colSpan={6} className="py-12 text-center text-muted-foreground text-sm">
                No travel logs recorded yet.
              </td>
            </TableRow>
          )}
          {logs.map((log) => (
            <TableRow key={log.id} className="border-border hover:bg-muted/30 transition-colors">
              <TableCell>
                <div className="flex items-center gap-2">
                  <User size={14} className="text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">{log.userName}</span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant="outline" className="font-mono text-[10px] border-border">{log.workOrderCode}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2 text-xs">
                  <MapPin size={12} className="text-muted-foreground" />
                  <span className="text-muted-foreground">{log.startLocation}</span>
                  <Navigation size={12} className="text-primary mx-1" />
                  <span className="text-foreground font-medium">{log.endLocation}</span>
                </div>
              </TableCell>
              <TableCell className="text-sm text-foreground">{log.distanceKm} km</TableCell>
              <TableCell>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock size={12} /> {log.durationMinutes} mins
                </div>
              </TableCell>
              <TableCell>
                <Badge className={
                  log.geofenceStatus === 'verified' ? 'bg-emerald-500/10 text-emerald-500 border-none' :
                  log.geofenceStatus === 'violation' ? 'bg-rose-500/10 text-rose-500 border-none' :
                  'bg-zinc-500/10 text-zinc-500 border-none'
                }>
                  {log.geofenceStatus.toUpperCase()}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
