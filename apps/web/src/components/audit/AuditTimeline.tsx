import React from 'react';
import { format } from 'date-fns';

export interface AuditLogDto {
  id: string;
  action: string;
  userId: string;
  changes: any;
  timestamp: string;
}

interface AuditTimelineProps {
  logs: AuditLogDto[];
}

export function AuditTimeline({ logs }: AuditTimelineProps) {
  if (!logs || logs.length === 0) {
    return <div className="text-sm text-muted-foreground p-4 text-center">No audit records found.</div>;
  }

  return (
    <div className="space-y-4">
      {logs.map((log, index) => (
        <div key={log.id} className="relative pl-6 pb-4 border-l-2 border-border last:border-l-0 last:pb-0">
          {/* Timeline Dot */}
          <div className="absolute left-[-9px] top-1 w-4 h-4 rounded-full bg-muted-foreground border-2 border-background shadow-sm" />

          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-1">
            <div>
              <span className="font-semibold text-foreground capitalize">{log.action.replace(/_/g, ' ')}</span>
              <span className="text-sm text-muted-foreground [overflow-wrap:anywhere] ml-2">by {log.userId}</span>
            </div>
            <span className="text-xs text-muted-foreground font-mono mt-1 sm:mt-0">
              {format(new Date(log.timestamp), 'MMM d, yyyy HH:mm:ss')}
            </span>
          </div>

          {log.changes && Object.keys(log.changes).length > 0 && (
            <div className="mt-2 bg-background p-3 rounded-md text-xs font-mono text-foreground border border-border overflow-x-auto">
              <pre>{JSON.stringify(log.changes, null, 2)}</pre>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
