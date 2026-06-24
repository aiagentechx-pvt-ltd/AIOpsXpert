'use client';

import { useState, useEffect } from 'react';
import { woClient, workforceClient } from '@/lib/api';
import { AlertTriangle, Loader2, ArrowRight } from 'lucide-react';

export default function BulkReassignPage() {
  
  const [tasks, setTasks] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [targetUserId, setTargetUserId] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoadingTasks(true);
    try {
      // Fetch tasks marked as unable_to_fix or needing reassignment
      const [fetchedTasks, fetchedWorkers] = await Promise.all([
        woClient.getUnableToFixTasks(),
        workforceClient.listUsers()
      ]);
      setTasks(fetchedTasks || []);
      setWorkers((fetchedWorkers || []).filter(w => w.status === 'Active'));
    } catch (e: any) {
      window.alert('Error loading data: ' + (e.message || 'Could not fetch tasks or workers.'));
    } finally {
      setLoadingTasks(false);
    }
  };

  const toggleTaskSelection = (taskId: string) => {
    const next = new Set(selectedTaskIds);
    if (next.has(taskId)) {
      next.delete(taskId);
    } else {
      next.add(taskId);
    }
    setSelectedTaskIds(next);
  };

  const toggleAll = () => {
    if (selectedTaskIds.size === tasks.length && tasks.length > 0) {
      setSelectedTaskIds(new Set());
    } else {
      setSelectedTaskIds(new Set((Array.isArray(tasks) ? tasks : (tasks?.data && Array.isArray(tasks.data) ? tasks.data : [])).map(t => t.id)));
    }
  };

  const handleBulkReassign = async () => {
    if (selectedTaskIds.size === 0) {
      window.alert('No tasks selected');
      return;
    }
    if (!targetUserId) {
      window.alert('Please select a target worker');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        taskIds: Array.from(selectedTaskIds),
        targetUserId,
        reason
      };

      await woClient.bulkReassignTasks(payload);
      
      window.alert(`Reassignment Successful: Successfully reassigned ${selectedTaskIds.size} tasks.`);

      // Clear selections and reload
      setSelectedTaskIds(new Set());
      setTargetUserId('');
      setReason('');
      await loadData();
      
    } catch (e: any) {
      window.alert('Reassignment Failed: ' + (e.message || 'Could not complete bulk reassignment.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingTasks) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Bulk Reassignment</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Reassign tasks that were marked as unable to fix by field workers, or tasks at SLA risk.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Task List */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 shadow rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center space-x-2">
              <input 
                type="checkbox"
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                checked={tasks.length > 0 && selectedTaskIds.size === tasks.length}
                onChange={toggleAll}
              />
              <span className="text-sm font-medium">Select All ({selectedTaskIds.size}/{tasks.length})</span>
            </div>
            <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-amber-50 text-amber-700 border-amber-200">
              <AlertTriangle className="w-3 h-3 mr-1" />
              Action Required
            </span>
          </div>
          
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
            {tasks.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                No tasks currently require reassignment.
              </div>
            ) : (
              (Array.isArray(tasks) ? tasks : (tasks?.data && Array.isArray(tasks.data) ? tasks.data : [])).map(task => (
                <div key={task.id} className="flex items-start p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <div className="pt-1">
                    <input 
                      type="checkbox"
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                      checked={selectedTaskIds.has(task.id)}
                      onChange={() => toggleTaskSelection(task.id)}
                    />
                  </div>
                  <div className="ml-4 flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {task.name}
                      </h4>
                      <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                        {task.status.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-slate-500 line-clamp-2">
                      {task.description || 'No description provided.'}
                    </div>
                    <div className="mt-2 flex items-center text-xs text-slate-400 space-x-4">
                      <span>Ref: {task.id.slice(0, 8)}</span>
                      {task.pauseReason && (
                        <span className="flex items-center text-amber-600">
                          <AlertTriangle className="w-3 h-3 mr-1" />
                          {task.pauseReason}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column - Reassignment Action */}
        <div className="bg-slate-50 dark:bg-slate-900 shadow rounded-xl border border-slate-200 dark:border-slate-800 p-6 h-fit sticky top-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Reassign Selected</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Target Worker</label>
              <select 
                value={targetUserId} 
                onChange={(e) => setTargetUserId(e.target.value)}
                className="flex w-full rounded-md border border-slate-200 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-950 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:placeholder:text-slate-400 dark:focus-visible:ring-slate-300"
              >
                <option value="" disabled>Select a worker</option>
                {(Array.isArray(workers) ? workers : (workers?.data && Array.isArray(workers.data) ? workers.data : [])).map(w => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Reason / Instructions (Optional)</label>
              <textarea 
                placeholder="e.g. Previous worker could not fix, please investigate."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="flex w-full rounded-md border border-slate-200 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-950 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:placeholder:text-slate-400 dark:focus-visible:ring-slate-300 resize-none"
                rows={3}
              />
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
              <button 
                onClick={handleBulkReassign} 
                disabled={selectedTaskIds.size === 0 || !targetUserId || submitting}
                className="w-full inline-flex items-center justify-center rounded-md text-sm font-medium h-10 px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 disabled:pointer-events-none transition-colors"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4 mr-2" />
                )}
                Reassign {selectedTaskIds.size} Task{selectedTaskIds.size !== 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
