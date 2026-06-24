"use client";

import React, { useState } from 'react';
import { assetClient } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react';

const DECISION_TYPES = [
  { value: 'scrap', label: 'Scrap / Write-off', desc: 'Asset is beyond economic repair' },
  { value: 'refurbish', label: 'Refurbish', desc: 'Major overhaul planned before return to service' },
  { value: 'sell', label: 'Sell', desc: 'Dispose via sale to recover value' },
  { value: 'donate', label: 'Donate', desc: 'Transfer to another entity at no cost' },
  { value: 'decommission', label: 'Decommission', desc: 'Permanently retire from service' },
] as const;

interface Props {
  isOpen: boolean;
  assetId: string;
  assetName: string;
  onClose: () => void;
  onSaved: () => void;
}

export function PostmortemModal({ isOpen, assetId, assetName, onClose, onSaved }: Props) {
  const [decisionType, setDecisionType] = useState('scrap');
  const [rootCause, setRootCause] = useState('');
  const [failureMode, setFailureMode] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [salvageValue, setSalvageValue] = useState('');
  const [decommission, setDecommission] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!rootCause.trim()) {
      setError('Root cause analysis is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await assetClient.initiateDecision(assetId, {
        decisionType,
        rootCauseAnalysis: rootCause.trim(),
        failureMode: failureMode.trim() || undefined,
        recommendations: recommendations.trim() || undefined,
        salvageValue: salvageValue ? parseFloat(salvageValue) : undefined,
        createdBy: 'current-user',
        decommission,
      });
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message ?? 'Failed to save decision');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-end">
      <div className="w-full max-w-lg h-full bg-white dark:bg-[#0f172a] border-l border-slate-200 dark:border-border overflow-y-auto flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-border">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Asset Decision / Postmortem</h2>
            <p className="text-xs text-muted-foreground mt-1 truncate max-w-[300px]">{assetName}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 p-6 space-y-6">
          {/* Decision type */}
          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 block">Decision Type</label>
            <div className="space-y-2">
              {DECISION_TYPES.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setDecisionType(opt.value)}
                  className={`w-full text-left px-4 py-3 rounded-lg border transition-all ${
                    decisionType === opt.value
                      ? 'border-indigo-500/60 bg-indigo-500/10 text-indigo-700 dark:text-white'
                      : 'border-slate-300 dark:border-border bg-slate-50 dark:bg-white/[0.02] text-slate-500 dark:text-muted-foreground hover:border-slate-400 dark:hover:border-white/20 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="font-semibold text-sm">{opt.label}</div>
                  <div className="text-xs mt-0.5 opacity-60">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Root cause */}
          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
              Root Cause Analysis <span className="text-rose-400">*</span>
            </label>
            <textarea
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-border rounded-lg p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm dark:shadow-none"
              rows={3}
              placeholder="Describe the root cause of the failure or reason for this decision…"
              value={rootCause}
              onChange={e => setRootCause(e.target.value)}
            />
          </div>

          {/* Failure mode */}
          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Failure Mode</label>
            <input
              type="text"
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-border rounded-lg p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm dark:shadow-none"
              placeholder="e.g. Bearing fatigue, corrosion, overload…"
              value={failureMode}
              onChange={e => setFailureMode(e.target.value)}
            />
          </div>

          {/* Recommendations */}
          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Recommendations</label>
            <textarea
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-border rounded-lg p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm dark:shadow-none"
              rows={2}
              placeholder="Preventive actions, replacement notes, future risk mitigations…"
              value={recommendations}
              onChange={e => setRecommendations(e.target.value)}
            />
          </div>

          {/* Salvage value */}
          <div>
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">Salvage Value (₹)</label>
            <input
              type="number"
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-border rounded-lg p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm dark:shadow-none"
              placeholder="0.00"
              value={salvageValue}
              onChange={e => setSalvageValue(e.target.value)}
            />
          </div>

          {/* Decommission toggle */}
          <div className="flex items-start gap-3 bg-rose-50 dark:bg-rose-500/5 border border-rose-200 dark:border-rose-500/20 rounded-lg p-4">
            <input
              id="decommission"
              type="checkbox"
              className="mt-0.5 accent-rose-500"
              checked={decommission}
              onChange={e => setDecommission(e.target.checked)}
            />
            <label htmlFor="decommission" className="text-sm cursor-pointer">
              <span className="text-slate-900 dark:text-white font-semibold">Mark asset as Decommissioned</span>
              <p className="text-xs text-muted-foreground mt-0.5">Updates asset status immediately. Cannot be undone without manual admin action.</p>
            </label>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3">
              <AlertTriangle size={14} className="text-rose-400 shrink-0" />
              <p className="text-xs text-rose-400">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-200 dark:border-border flex gap-3">
          <Button variant="outline" className="flex-1 bg-white dark:bg-card border-slate-300 dark:border-border text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-background shadow-sm dark:shadow-none" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="flex-2 bg-indigo-600 hover:bg-indigo-500 text-white"
            onClick={handleSubmit}
            disabled={saving}
          >
            {saving ? 'Saving…' : (
              <><CheckCircle2 size={14} className="mr-1.5" /> Save Decision</>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
