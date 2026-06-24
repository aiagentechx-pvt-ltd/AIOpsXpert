"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertCircle,
  CheckCircle2,
  Key,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react';
import { aiSettingsClient } from '@/lib/api';
import type {
  AiCredentialSummary,
  AiProviderName,
  CreateAiCredentialInput,
  ModelMasterEntry,
  ProviderMasterEntry,
  TestCredentialResult,
} from '@aiopsxpert/api-client';

export function CredentialsTab() {
  const [credentials, setCredentials] = useState<AiCredentialSummary[]>([]);
  const [providers, setProviders] = useState<ProviderMasterEntry[]>([]);
  const [modelsByProvider, setModelsByProvider] = useState<Map<AiProviderName, ModelMasterEntry[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [rotating, setRotating] = useState<AiCredentialSummary | null>(null);
  const [testResults, setTestResults] = useState<Record<string, TestCredentialResult & { testing?: boolean }>>({});

  const providerLabel = useCallback(
    (id: AiProviderName) => providers.find((p) => p.id === id)?.displayName ?? id,
    [providers],
  );

  const defaultTestModel = useCallback(
    (id: AiProviderName) => {
      // First chat model from the catalog for this provider, lowest sortOrder wins.
      const models = modelsByProvider.get(id) ?? [];
      const chat = (Array.isArray(models) ? models : (models?.data && Array.isArray(models.data) ? models.data : [])).filter((m) => m.modality === 'chat');
      return chat[0]?.id ?? '';
    },
    [modelsByProvider],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [creds, provs, allModels] = await Promise.all([
        aiSettingsClient.listCredentials(),
        aiSettingsClient.listProviders(),
        aiSettingsClient.listAllModels(),
      ]);
      setCredentials(creds);
      setProviders(provs);
      const grouped = new Map<AiProviderName, ModelMasterEntry[]>();
      for (const m of allModels) {
        const arr = grouped.get(m.providerId) ?? [];
        arr.push(m);
        grouped.set(m.providerId, arr);
      }
      setModelsByProvider(grouped);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load credentials');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = async (id: string) => {
    if (!confirm('Revoke this credential? Any routing chains using it will break until reassigned.')) return;
    await aiSettingsClient.deleteCredential(id);
    await load();
  };

  const handleTest = async (cred: AiCredentialSummary) => {
    const model = defaultTestModel(cred.provider);
    if (!model) {
      alert('This provider needs a model name. Use the Routing tab to test against a specific model.');
      return;
    }
    setTestResults((prev) => ({ ...prev, [cred.id]: { ok: false, testing: true } }));
    const result = await aiSettingsClient.testCredential(cred.id, model);
    setTestResults((prev) => ({ ...prev, [cred.id]: result }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Provider Credentials</h2>
          <p className="text-xs text-muted-foreground">
            Keys are envelope-encrypted at rest. Plaintext is never returned by the API.
          </p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="btn-premium">
          <Plus size={16} className="mr-1" /> Add credential
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="animate-spin" />
        </div>
      ) : credentials.length === 0 ? (
        <Card className="glass border-border">
          <CardContent className="py-12 text-center">
            <Key className="mx-auto text-muted-foreground mb-3" size={36} />
            <p className="text-sm text-muted-foreground">No credentials yet. Add one to start using AI features.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {(Array.isArray(credentials) ? credentials : (credentials?.data && Array.isArray(credentials.data) ? credentials.data : [])).map((c) => {
            const test = testResults[c.id];
            return (
              <Card key={c.id} className="glass border-border">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-background border border-border">
                      <Key size={18} className="text-violet-300" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-white">{providerLabel(c.provider)}</h3>
                        {c.accountLabel && (
                          <span className="text-xs text-muted-foreground">· {c.accountLabel}</span>
                        )}
                        {c.isByok && (
                          <Badge variant="secondary" className="text-[10px]">BYOK</Badge>
                        )}
                        {!c.isActive && (
                          <Badge variant="destructive" className="text-[10px]">Disabled</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground font-mono mt-1">{c.keyMasked}</div>
                      {c.endpointUrl && (
                        <div className="text-xs text-muted-foreground mt-0.5 truncate">
                          Endpoint: {c.endpointUrl}
                        </div>
                      )}
                      {c.costCapMonthly != null && (
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Cap: ${c.costCapMonthly}/mo
                        </div>
                      )}
                    </div>

                    {/* Test result indicator */}
                    {test?.testing && <Loader2 size={16} className="animate-spin text-muted-foreground" />}
                    {test && !test.testing && test.ok && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-300">
                        <CheckCircle2 size={14} />
                        {test.latencyMs}ms
                      </div>
                    )}
                    {test && !test.testing && !test.ok && (
                      <div className="flex items-center gap-1.5 text-xs text-rose-300 max-w-[200px] truncate" title={test.error}>
                        <AlertCircle size={14} />
                        {test.error}
                      </div>
                    )}

                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => handleTest(c)} title="Test (1 token)">
                        <Zap size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRotating(c)} title="Rotate key">
                        <RefreshCw size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(c.id)} title="Revoke">
                        <Trash2 size={14} className="text-rose-400" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {showAdd && (
        <AddCredentialDialog
          providers={providers}
          onClose={() => setShowAdd(false)}
          onSaved={async () => {
            setShowAdd(false);
            await load();
          }}
        />
      )}

      {rotating && (
        <RotateCredentialDialog
          credential={rotating}
          providerLabel={providerLabel(rotating.provider)}
          onClose={() => setRotating(null)}
          onSaved={async () => {
            setRotating(null);
            await load();
          }}
        />
      )}
    </div>
  );
}

// ─── Add credential dialog ───────────────────────────────────────────────────

function AddCredentialDialog({
  providers,
  onClose,
  onSaved,
}: {
  providers: ProviderMasterEntry[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const initialProvider = providers[0]?.id ?? 'claude';
  const [form, setForm] = useState<CreateAiCredentialInput>({
    provider: initialProvider,
    apiKey: '',
    isByok: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // requires_endpoint is now data-driven via provider_master, not a hardcoded list.
  const currentProvider = providers.find((p) => p.id === form.provider);
  const needsEndpoint = currentProvider?.requiresEndpoint ?? false;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      if (!form.apiKey.trim()) {
        throw new Error('API key is required');
      }
      if (needsEndpoint && !form.endpointUrl?.trim()) {
        throw new Error(`${form.provider} requires an endpoint URL`);
      }
      await aiSettingsClient.createCredential(form);
      await onSaved();
    } catch (e: any) {
      setError(e?.message ?? 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add credential</DialogTitle>
          <DialogDescription>
            The plaintext key is sent once to the server, encrypted with your tenant&apos;s data key, and discarded.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Provider</Label>
            <Select
              value={form.provider}
              onValueChange={(v) => setForm((f) => ({ ...f, provider: v as AiProviderName }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Array.isArray(providers) ? providers : (providers?.data && Array.isArray(providers.data) ? providers.data : [])).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {currentProvider?.docUrl && (
              <a
                href={currentProvider.docUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-violet-300 hover:underline"
              >
                {currentProvider.displayName} API docs ↗
              </a>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Account label (optional)</Label>
            <Input
              placeholder="e.g. Anthropic - prod"
              value={form.accountLabel ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, accountLabel: e.target.value || undefined }))}
            />
            <p className="text-xs text-muted-foreground">
              Lets you keep multiple accounts for the same provider.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>API key</Label>
            <Input
              type="password"
              placeholder="sk-..."
              value={form.apiKey}
              onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
              autoComplete="off"
            />
          </div>

          {needsEndpoint && (
            <div className="space-y-1.5">
              <Label>Endpoint URL</Label>
              <Input
                placeholder={
                  form.provider === 'azure-openai'
                    ? 'https://<resource>.openai.azure.com'
                    : 'http://localhost:11434/v1'
                }
                value={form.endpointUrl ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, endpointUrl: e.target.value || undefined }))}
              />
            </div>
          )}

          {form.provider === 'openai' && (
            <div className="space-y-1.5">
              <Label>Organization ID (optional)</Label>
              <Input
                placeholder="org-..."
                value={form.organizationId ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, organizationId: e.target.value || undefined }))}
              />
            </div>
          )}

          <div className="flex items-center justify-between bg-background border border-border rounded-lg px-3 py-2">
            <div>
              <Label className="cursor-pointer">BYOK — tenant pays provider</Label>
              <p className="text-xs text-muted-foreground">
                When off, charges accrue against the platform&apos;s billing account.
              </p>
            </div>
            <Switch
              checked={form.isByok ?? false}
              onCheckedChange={(v) => setForm((f) => ({ ...f, isByok: v }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Monthly cost cap, USD (optional)</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              placeholder="e.g. 250"
              value={form.costCapMonthly ?? ''}
              onChange={(e) =>
                setForm((f) => ({ ...f, costCapMonthly: e.target.value === '' ? undefined : Number(e.target.value) }))
              }
            />
            <p className="text-xs text-muted-foreground">
              Hard stop. When reached, the router skips this credential and falls back to the next one in the chain.
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              <AlertCircle size={16} /> {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving} className="btn-premium">
            {saving ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Rotate credential dialog ────────────────────────────────────────────────

function RotateCredentialDialog({
  credential,
  providerLabel,
  onClose,
  onSaved,
}: {
  credential: AiCredentialSummary;
  providerLabel: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      if (!apiKey.trim()) throw new Error('New API key is required');
      await aiSettingsClient.rotateCredential(credential.id, apiKey);
      await onSaved();
    } catch (e: any) {
      setError(e?.message ?? 'Failed to rotate');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rotate API key</DialogTitle>
          <DialogDescription>
            {providerLabel}
            {credential.accountLabel ? ` · ${credential.accountLabel}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="py-2 space-y-3">
          <div className="space-y-1.5">
            <Label>New API key</Label>
            <Input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} autoComplete="off" />
          </div>
          {error && (
            <div className="flex items-center gap-2 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              <AlertCircle size={16} /> {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving} className="btn-premium">
            {saving ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
            Rotate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
