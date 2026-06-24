"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertCircle, CheckCircle2, Clock, Loader2, RefreshCw, XCircle, Zap } from 'lucide-react';
import { aiSettingsClient } from '@/lib/api';
import type {
  AiCredentialSummary,
  AiUsageEntry,
  AiUsageStatus,
} from '@aiopsxpert/api-client';

/**
 * Month-to-date spend + recent call log.
 *
 * Two views in one tab:
 *   - Summary cards: total spend MTD, total calls MTD, success rate.
 *   - Per-credential roll-up: spend, % of cap consumed, top model.
 *   - Recent calls table: last N entries with status badges.
 *
 * Numbers come from the immutable tenant_ai_usage_log via /settings/ai/usage. No
 * write paths — this tab is read-only. The data is cached for 30s server-side per the
 * Sprint 5 caching layer.
 */
export function UsageTab() {
  const [entries, setEntries] = useState<AiUsageEntry[]>([]);
  const [credentials, setCredentials] = useState<AiCredentialSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usage, creds] = await Promise.all([
        aiSettingsClient.listUsage(200),
        aiSettingsClient.listCredentials(),
      ]);
      setEntries(usage.entries);
      setCredentials(creds);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load usage');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // ── Aggregations ────────────────────────────────────────────────────────
  const summary = useMemo(() => {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const mtd = (Array.isArray(entries) ? entries : (entries?.data && Array.isArray(entries.data) ? entries.data : [])).filter((e) => new Date(e.createdAt) >= startOfMonth);

    let totalCost = 0;
    let totalCalls = mtd.length;
    let successCalls = 0;
    for (const e of mtd) {
      totalCost += Number(e.costUsd ?? 0);
      if (e.status === 'success') successCalls += 1;
    }

    return {
      totalCost,
      totalCalls,
      successRate: totalCalls === 0 ? 0 : successCalls / totalCalls,
    };
  }, [entries]);

  const perCredential = useMemo(() => {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const rollup = new Map<string, { spend: number; calls: number; topModel: string; modelCounts: Map<string, number> }>();
    for (const e of entries) {
      if (new Date(e.createdAt) < startOfMonth) continue;
      const existing = rollup.get(e.credentialId) ?? {
        spend: 0,
        calls: 0,
        topModel: '',
        modelCounts: new Map<string, number>(),
      };
      existing.spend += Number(e.costUsd ?? 0);
      existing.calls += 1;
      existing.modelCounts.set(e.modelId, (existing.modelCounts.get(e.modelId) ?? 0) + 1);
      rollup.set(e.credentialId, existing);
    }
    for (const v of rollup.values()) {
      let topCount = 0;
      for (const [model, count] of v.modelCounts) {
        if (count > topCount) {
          v.topModel = model;
          topCount = count;
        }
      }
    }
    return rollup;
  }, [entries]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* ── summary cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SummaryCard
          icon={<Zap className="text-violet-300" />}
          label="Total spend (MTD)"
          value={`$${summary.totalCost.toFixed(4)}`}
        />
        <SummaryCard
          icon={<Clock className="text-blue-300" />}
          label="Calls (MTD)"
          value={summary.totalCalls.toLocaleString()}
        />
        <SummaryCard
          icon={<CheckCircle2 className="text-emerald-300" />}
          label="Success rate"
          value={`${(summary.successRate * 100).toFixed(1)}%`}
        />
      </div>

      {/* ── per-credential rollup ─────────────────────────────────────── */}
      <Card className="glass border-border">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base text-white">Spend by credential (this month)</CardTitle>
            <CardDescription className="text-xs">
              Hard caps are enforced server-side; the router skips a credential once it hits its monthly limit.
            </CardDescription>
          </div>
          <Button size="sm" variant="ghost" onClick={() => void load()}>
            <RefreshCw size={14} className="mr-1" /> Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {perCredential.size === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No usage this month.</p>
          ) : (
            <div className="space-y-2">
              {[...perCredential.entries()].map(([credId, stats]) => {
                const cred = credentials.find((c) => c.id === credId);
                const cap = cred?.costCapMonthly;
                const pct = cap ? Math.min(100, (stats.spend / cap) * 100) : null;
                const barColor =
                  pct == null
                    ? 'bg-violet-400'
                    : pct >= 90
                      ? 'bg-rose-400'
                      : pct >= 75
                        ? 'bg-amber-400'
                        : 'bg-emerald-400';

                return (
                  <div key={credId} className="bg-background border border-border rounded-lg p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm text-white truncate">
                          {cred ? `${cred.provider}${cred.accountLabel ? ` · ${cred.accountLabel}` : ''}` : '(deleted credential)'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {stats.calls} calls · top model: <span className="font-mono">{stats.topModel}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-white">${stats.spend.toFixed(4)}</div>
                        {cap != null && (
                          <div className="text-xs text-muted-foreground">of ${cap.toFixed(2)} cap</div>
                        )}
                      </div>
                    </div>
                    {cap != null && (
                      <div className="h-1.5 bg-background rounded-full overflow-hidden">
                        <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── recent calls ──────────────────────────────────────────────── */}
      <Card className="glass border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base text-white">Recent calls</CardTitle>
          <CardDescription className="text-xs">Latest 200 entries across all features.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No calls logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Time</th>
                    <th className="text-left px-3 py-2 font-medium">Feature</th>
                    <th className="text-left px-3 py-2 font-medium">Model</th>
                    <th className="text-right px-3 py-2 font-medium">Tokens in/out</th>
                    <th className="text-right px-3 py-2 font-medium">Cost</th>
                    <th className="text-right px-3 py-2 font-medium">Latency</th>
                    <th className="text-left px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(Array.isArray(entries) ? entries : (entries?.data && Array.isArray(entries.data) ? entries.data : [])).map((e) => (
                    <tr key={e.id} className="hover:bg-background">
                      <td className="px-3 py-2 text-muted-foreground">{formatTime(e.createdAt)}</td>
                      <td className="px-3 py-2 font-mono">{e.featureKey}</td>
                      <td className="px-3 py-2 font-mono">{e.modelId}</td>
                      <td className="px-3 py-2 text-right">
                        {e.promptTokens ?? 0} / {e.completionTokens ?? 0}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {e.costUsd != null ? `$${Number(e.costUsd).toFixed(6)}` : '—'}
                      </td>
                      <td className="px-3 py-2 text-right">{e.latencyMs != null ? `${e.latencyMs}ms` : '—'}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={e.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── helpers ─────────────────────────────────────────────────────────────────

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <Card className="glass border-border">
      <CardContent className="p-4 flex items-center gap-4">
        <div className="p-2.5 rounded-xl bg-background border border-border">{icon}</div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: AiUsageStatus }) {
  switch (status) {
    case 'success':
      return (
        <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px]">
          <CheckCircle2 size={10} className="mr-0.5" /> success
        </Badge>
      );
    case 'rate_limited':
      return (
        <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px]">
          <Clock size={10} className="mr-0.5" /> rate limited
        </Badge>
      );
    case 'cost_capped':
      return (
        <Badge className="bg-violet-500/20 text-violet-300 border border-violet-500/30 text-[10px]">
          cost capped
        </Badge>
      );
    case 'error':
      return (
        <Badge className="bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px]">
          <XCircle size={10} className="mr-0.5" /> error
        </Badge>
      );
  }
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffMin < 1440) return `${Math.floor(diffMin / 60)}h ago`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
