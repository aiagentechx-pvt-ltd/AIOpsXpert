"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GripVertical,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { aiSettingsClient } from '@/lib/api';
import type {
  AiCredentialSummary,
  AiFeatureKey,
  AiProviderName,
  AiRoutingStep,
  ModelMasterEntry,
  ProviderMasterEntry,
} from '@aiopsxpert/api-client';

const FEATURES: Array<{ key: AiFeatureKey; label: string; description: string }> = [
  { key: 'wo_drafting', label: 'Work-order drafting', description: 'Voice / free-text → structured WO' },
  { key: 'parts_recommendation', label: 'Parts recommendation', description: 'Suggested spares per WO' },
  { key: 'summary', label: 'Smart summaries', description: 'WO root cause + key events' },
  { key: 'anomaly_explanation', label: 'Anomaly explanation', description: 'Plain-English IoT spike narrative' },
  { key: 'embedding', label: 'Embeddings', description: 'For RAG over manuals' },
];

interface ChainStep extends AiRoutingStep {
  /** Local-only id for React keys when steps are being edited in-memory. */
  _key: string;
}

export function RoutingTab() {
  const [credentials, setCredentials] = useState<AiCredentialSummary[]>([]);
  const [routing, setRouting] = useState<AiRoutingStep[]>([]);
  const [providers, setProviders] = useState<ProviderMasterEntry[]>([]);
  const [modelsByProvider, setModelsByProvider] = useState<Map<AiProviderName, ModelMasterEntry[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingFeature, setSavingFeature] = useState<AiFeatureKey | null>(null);
  const [savedFeature, setSavedFeature] = useState<AiFeatureKey | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [creds, routes, provs, allModels] = await Promise.all([
        aiSettingsClient.listCredentials(),
        aiSettingsClient.listRouting(),
        aiSettingsClient.listProviders(),
        aiSettingsClient.listAllModels(),
      ]);
      setCredentials((Array.isArray(creds) ? creds : (creds?.data && Array.isArray(creds.data) ? creds.data : [])).filter((c) => c.isActive));
      setRouting(routes);
      setProviders(provs);
      const grouped = new Map<AiProviderName, ModelMasterEntry[]>();
      for (const m of allModels) {
        const arr = grouped.get(m.providerId) ?? [];
        arr.push(m);
        grouped.set(m.providerId, arr);
      }
      setModelsByProvider(grouped);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveChain = async (featureKey: AiFeatureKey, chain: ChainStep[]) => {
    setSavingFeature(featureKey);
    try {
      // Re-number priorities to be 1..N in current order before saving.
      const normalised = (Array.isArray(chain) ? chain : (chain?.data && Array.isArray(chain.data) ? chain.data : [])).map((s, idx) => ({
        priority: idx + 1,
        credentialId: s.credentialId,
        modelId: s.modelId,
        maxTokens: s.maxTokens,
        temperature: s.temperature,
      }));
      await aiSettingsClient.replaceRouting(featureKey, normalised);
      setSavedFeature(featureKey);
      setTimeout(() => setSavedFeature(null), 2000);
      await load();
    } catch (e: any) {
      setError(e?.message ?? 'Save failed');
    } finally {
      setSavingFeature(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (credentials.length === 0) {
    return (
      <Card className="glass border-border">
        <CardContent className="py-12 text-center">
          <AlertCircle className="mx-auto text-amber-300 mb-3" size={36} />
          <p className="text-sm text-muted-foreground">
            Add at least one credential before configuring routing.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="space-y-4">
        {FEATURES.map((f) => (
          <FeatureChainEditor
            key={f.key}
            feature={f}
            credentials={credentials}
            modelsByProvider={modelsByProvider}
            initialChain={(Array.isArray(routing) ? routing : (routing?.data && Array.isArray(routing.data) ? routing.data : [])).filter((r) => r.featureKey === f.key).sort((a, b) => a.priority - b.priority)}
            saving={savingFeature === f.key}
            saved={savedFeature === f.key}
            onSave={(chain) => handleSaveChain(f.key, chain)}
          />
        ))}
      </div>
    </div>
  );
}

// ─── per-feature editor ──────────────────────────────────────────────────────

function FeatureChainEditor({
  feature,
  credentials,
  modelsByProvider,
  initialChain,
  saving,
  saved,
  onSave,
}: {
  feature: { key: AiFeatureKey; label: string; description: string };
  credentials: AiCredentialSummary[];
  modelsByProvider: Map<AiProviderName, ModelMasterEntry[]>;
  initialChain: AiRoutingStep[];
  saving: boolean;
  saved: boolean;
  onSave: (chain: ChainStep[]) => Promise<void>;
}) {
  const [chain, setChain] = useState<ChainStep[]>(() =>
    (Array.isArray(initialChain) ? initialChain : (initialChain?.data && Array.isArray(initialChain.data) ? initialChain.data : [])).map((s, i) => ({ ...s, _key: `init-${s.featureKey}-${s.priority}-${i}` })),
  );
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setChain((Array.isArray(initialChain) ? initialChain : (initialChain?.data && Array.isArray(initialChain.data) ? initialChain.data : [])).map((s, i) => ({ ...s, _key: `init-${s.featureKey}-${s.priority}-${i}` })));
    setDirty(false);
  }, [initialChain]);

  const credLabel = useCallback(
    (id: string) => {
      const c = credentials.find((cc) => cc.id === id);
      if (!c) return '(missing credential)';
      return `${c.provider}${c.accountLabel ? ` · ${c.accountLabel}` : ''}`;
    },
    [credentials],
  );

  // Pick a sensible default model when adding a step: prefer one the catalog flags
  // as recommended for this feature, fall back to the first chat model.
  const pickDefaultModel = useCallback(
    (provider: AiProviderName): string => {
      const models = modelsByProvider.get(provider) ?? [];
      const chatModels = (Array.isArray(models) ? models : (models?.data && Array.isArray(models.data) ? models.data : [])).filter((m) => m.modality === (feature.key === 'embedding' ? 'embedding' : 'chat'));
      const recommended = chatModels.find((m) => m.recommendedFeatures.includes(feature.key));
      return (recommended ?? chatModels[0])?.id ?? '';
    },
    [modelsByProvider, feature.key],
  );

  const handleAddStep = () => {
    const first = credentials[0];
    if (!first) return;
    setChain((c) => [
      ...c,
      {
        _key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        tenantId: '',
        featureKey: feature.key,
        priority: c.length + 1,
        credentialId: first.id,
        modelId: pickDefaultModel(first.provider),
      },
    ]);
    setDirty(true);
  };

  const handleRemove = (idx: number) => {
    setChain((c) => (Array.isArray(c) ? c : (c?.data && Array.isArray(c.data) ? c.data : [])).filter((_, i) => i !== idx));
    setDirty(true);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    setChain((c) => {
      const next = [...c];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return next;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setDirty(true);
  };

  const handleStepChange = (idx: number, patch: Partial<ChainStep>) => {
    setChain((c) => (Array.isArray(c) ? c : (c?.data && Array.isArray(c.data) ? c.data : [])).map((s, i) => (i === idx ? { ...s, ...patch } : s)));
    setDirty(true);
  };

  return (
    <Card className="glass border-border">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base text-white">{feature.label}</CardTitle>
            <CardDescription className="text-xs">{feature.description}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {saved && (
              <div className="flex items-center gap-1 text-xs text-emerald-300">
                <CheckCircle2 size={14} /> Saved
              </div>
            )}
            <Button
              size="sm"
              className="btn-premium"
              disabled={!dirty || saving}
              onClick={() => onSave(chain)}
            >
              {saving ? <Loader2 size={14} className="animate-spin mr-1" /> : <Save size={14} className="mr-1" />}
              Save
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {chain.length === 0 && (
          <div className="text-xs text-muted-foreground py-4 text-center border border-dashed border-border rounded-lg">
            No routing configured. Add a primary credential below.
          </div>
        )}

        {(Array.isArray(chain) ? chain : (chain?.data && Array.isArray(chain.data) ? chain.data : [])).map((step, idx) => {
          const cred = credentials.find((c) => c.id === step.credentialId);
          const allModels = cred ? modelsByProvider.get(cred.provider) ?? [] : [];
          // Filter by modality: embedding feature picks embedding models, everything else picks chat.
          const expectedModality = feature.key === 'embedding' ? 'embedding' : 'chat';
          const modelChoices = (Array.isArray(allModels) ? allModels : (allModels?.data && Array.isArray(allModels.data) ? allModels.data : [])).filter((m) => m.modality === expectedModality);
          return (
            <div
              key={step._key}
              className="flex items-center gap-2 bg-background border border-border rounded-lg p-2"
            >
              <div className="flex flex-col items-center text-muted-foreground">
                <GripVertical size={14} />
                <div className="text-[10px] font-mono mt-0.5">{idx + 1}</div>
              </div>

              <Badge
                variant={idx === 0 ? 'default' : 'secondary'}
                className="text-[10px]"
              >
                {idx === 0 ? 'Primary' : `Fallback ${idx}`}
              </Badge>

              {/* Credential */}
              <div className="flex-1 min-w-0">
                <Select
                  value={step.credentialId}
                  onValueChange={(v) => {
                    const newCred = credentials.find((c) => c.id === v);
                    // Reset model to a sensible default for the new provider; keep
                    // existing model_id otherwise so an edit to label/cap doesn't reset it.
                    const newModel = newCred && newCred.provider !== cred?.provider
                      ? pickDefaultModel(newCred.provider)
                      : step.modelId;
                    handleStepChange(idx, { credentialId: v, modelId: newModel });
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Pick credential">{credLabel(step.credentialId)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(Array.isArray(credentials) ? credentials : (credentials?.data && Array.isArray(credentials.data) ? credentials.data : [])).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {credLabel(c.id)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Model */}
              <div className="w-56">
                {modelChoices.length > 0 ? (
                  <Select value={step.modelId} onValueChange={(v) => handleStepChange(idx, { modelId: v })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Pick model">
                        {modelChoices.find((m) => m.id === step.modelId)?.displayName ?? step.modelId}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Array.isArray(modelChoices) ? modelChoices : (modelChoices?.data && Array.isArray(modelChoices.data) ? modelChoices.data : [])).map((m) => {
                        const isRecommended = m.recommendedFeatures.includes(feature.key);
                        return (
                          <SelectItem key={m.id} value={m.id}>
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5">
                                <span>{m.displayName}</span>
                                {isRecommended && (
                                  <span className="text-[9px] uppercase tracking-wide text-emerald-400">
                                    rec.
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-muted-foreground">
                                ${m.inputPer1mUsd}/M in · ${m.outputPer1mUsd}/M out
                              </span>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    className="h-8 text-xs font-mono"
                    placeholder="model / deployment id"
                    value={step.modelId}
                    onChange={(e) => handleStepChange(idx, { modelId: e.target.value })}
                  />
                )}
              </div>

              {/* Re-order + delete */}
              <div className="flex items-center">
                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, -1)} disabled={idx === 0} className="h-7 w-7 p-0">
                  <ArrowUp size={12} />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, 1)} disabled={idx === chain.length - 1} className="h-7 w-7 p-0">
                  <ArrowDown size={12} />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleRemove(idx)} className="h-7 w-7 p-0">
                  <Trash2 size={12} className="text-rose-400" />
                </Button>
              </div>
            </div>
          );
        })}

        <Button size="sm" variant="ghost" onClick={handleAddStep} className="w-full text-xs">
          <Plus size={12} className="mr-1" /> Add step
        </Button>
      </CardContent>
    </Card>
  );
}
