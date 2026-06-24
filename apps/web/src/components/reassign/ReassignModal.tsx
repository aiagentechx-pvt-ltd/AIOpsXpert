"use client";

import React, { useState, useEffect } from 'react';
import { UserPlus, X, Search, AlertTriangle, CheckCircle2, Shield } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { workforceClient, woClient } from '@/lib/api';

interface ReassignModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskId: string;
  taskName: string;
  currentVersion: number;
  assignedRole: string;
  onReassigned: () => void;
}

export const ReassignModal = ({
  isOpen,
  onClose,
  taskId,
  taskName,
  currentVersion,
  assignedRole,
  onReassigned
}: ReassignModalProps) => {
  const [workers, setWorkers] = useState<any[]>([]);
  const [filteredWorkers, setFilteredWorkers] = useState<any[]>([]);
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchWorkers();
    }
  }, [isOpen]);

  useEffect(() => {
    if (searchQuery) {
      setFilteredWorkers(
        (Array.isArray(workers) ? workers : (workers?.data && Array.isArray(workers.data) ? workers.data : [])).filter(w => 
          w.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          w.skills?.some((s: string) => s.toLowerCase().includes(searchQuery.toLowerCase()))
        )
      );
    } else {
      setFilteredWorkers(workers);
    }
  }, [searchQuery, workers]);

  const fetchWorkers = async () => {
    setLoading(true);
    try {
      const res = await workforceClient.listUsers();
      const data = (res as any)?.data ?? res;
      // Filter by assigned role if possible
      const eligible = Array.isArray(data) ? (Array.isArray(data) ? data : (data?.data && Array.isArray(data.data) ? data.data : [])).filter((w: any) => 
        w.role === assignedRole || !assignedRole
      ) : [];
      setWorkers(eligible);
      setFilteredWorkers(eligible);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  const handleReassign = async () => {
    if (!selectedWorker || !reason.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await woClient.reassignTask(taskId, {
        targetUserId: selectedWorker,
        expectedVersion: currentVersion,
        reason: reason.trim(),
        cause: 'supervisor_reassignment',
        supervisorTriggered: true
      });
      onReassigned();
      onClose();
    } catch (e: any) {
      setError(e?.message || 'Failed to reassign task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-slate-900 border border-border rounded-2xl w-full max-w-lg mx-4 max-h-[85vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
              <UserPlus size={18} className="text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Reassign Task</h2>
              <p className="text-xs text-muted-foreground mt-0.5">{taskName}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-muted-foreground hover:text-white">
            <X size={18} />
          </Button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Reason */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 block">
              Reason for Reassignment *
            </label>
            <Input
              placeholder="e.g. Worker unavailable, skill mismatch..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="bg-background border-border"
            />
          </div>

          {/* Worker Search */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 block">
              Select Target Worker *
            </label>
            <div className="relative mb-3">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name or skill..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-background border-border pl-9"
              />
            </div>

            {/* Worker List */}
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {loading ? (
                <div className="py-8 text-center text-muted-foreground text-sm">Loading workers...</div>
              ) : filteredWorkers.length === 0 ? (
                <div className="py-8 text-center">
                  <AlertTriangle size={24} className="mx-auto text-amber-500 mb-2" />
                  <p className="text-sm text-muted-foreground">No eligible workers found</p>
                </div>
              ) : (
                (Array.isArray(filteredWorkers) ? filteredWorkers : (filteredWorkers?.data && Array.isArray(filteredWorkers.data) ? filteredWorkers.data : [])).map((worker) => (
                  <button
                    key={worker.id}
                    onClick={() => setSelectedWorker(worker.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between group ${
                      selectedWorker === worker.id
                        ? 'bg-primary/10 border-primary/30 ring-1 ring-primary/20'
                        : 'bg-white/[0.02] border-border hover:bg-background hover:border-border'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${
                        selectedWorker === worker.id ? 'bg-primary/20 text-primary' : 'bg-muted text-foreground'
                      }`}>
                        {worker.name?.charAt(0)?.toUpperCase() || '?'}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{worker.name}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <Badge variant="outline" className="text-[9px] uppercase h-4 px-1.5">
                            {worker.role}
                          </Badge>
                          {worker.skills?.slice(0, 2).map((skill: string) => (
                            <Badge key={skill} className="text-[9px] bg-background text-muted-foreground border-border h-4 px-1.5">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                    {selectedWorker === worker.id && (
                      <CheckCircle2 size={18} className="text-primary" />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex items-center gap-2">
              <AlertTriangle size={16} /> {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-border flex gap-3">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={handleReassign}
            disabled={!selectedWorker || !reason.trim() || submitting}
            className="flex-1 gap-2 bg-primary hover:bg-primary/90"
          >
            {submitting ? 'Reassigning...' : (
              <>
                <Shield size={16} /> Confirm Reassignment
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
