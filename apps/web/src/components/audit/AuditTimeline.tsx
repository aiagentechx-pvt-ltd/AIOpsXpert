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
      {(Array.isArray(logs) ? logs : (logs?.data && Array.isArray(logs.data) ? logs.data : [])).map((log, index) => (
        <div key={log.id} className="relative pl-6 pb-4 border-l-2 border-slate-200 last:border-l-0 last:pb-0">
          {/* Timeline Dot */}
          <div className="absolute left-[-9px] top-1 w-4 h-4 rounded-full bg-slate-200 border-2 border-white shadow-sm" />
          
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-1">
            <div>
              <span className="font-semibold text-slate-800 capitalize">
                {log.action.replace(/_/g, ' ')}
              </span>
              <span className="text-sm text-slate-600 ml-2">by {log.userId}</span>
            </div>
            <span className="text-xs text-slate-400 font-mono mt-1 sm:mt-0">
              {format(new Date(log.timestamp), 'MMM d, yyyy HH:mm:ss')}
            </span>
          </div>
          
          {log.changes && Object.keys(log.changes).length > 0 && (
            <div className="mt-2 bg-slate-50 p-3 rounded-md text-xs font-mono text-slate-600 border border-slate-100 overflow-x-auto">
              <pre>{JSON.stringify(log.changes, null, 2)}</pre>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
