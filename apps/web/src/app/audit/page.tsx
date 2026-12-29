'use client';
import React from 'react';
import type { AuditLog } from '@aiopsxpert/domain';
import { auditClient } from '@/lib/api';
import { ListMessage } from '@/components/ListMessage';
import { readAuditLogs } from '@/lib/api-answer';
import { useApiList } from '@/lib/use-api-list';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

const loadAuditLogs = async () => readAuditLogs<AuditLog>(await auditClient.getLogs({ skip: 0, take: 50 }));

export default function AuditLogPage() {
  const { state, rows: auditLogs } = useApiList(loadAuditLogs);

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Audit Trail</h1>
          <p className="text-muted-foreground mt-2">21 CFR Part 11 compliant system audit logs.</p>
        </div>
        <div className="flex gap-4">
          <Button variant="outline">Export CSV</Button>
          <Button variant="outline">Export PDF</Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>System Activity</CardTitle>
            <div className="flex gap-2">
              <Input placeholder="Search by ID or user..." className="w-64" />
              <Button variant="secondary">Filter</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {auditLogs.length === 0 ? (
            <ListMessage state={state} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>User ID</TableHead>
                  <TableHead>Changes</TableHead>
                  <TableHead>IP Address</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap">{format(new Date(log.timestamp), 'MMM d, yyyy HH:mm:ss')}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase bg-slate-50">
                        {log.action.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium text-blue-600 cursor-pointer">
                        {log.entityType}/{log.entityId}
                      </span>
                    </TableCell>
                    <TableCell>{log.userId}</TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                      {JSON.stringify(log.changes)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{log.ipAddress}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
