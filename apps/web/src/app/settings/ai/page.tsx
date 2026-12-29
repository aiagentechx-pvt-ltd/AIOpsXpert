'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CredentialsTab } from './CredentialsTab';
import { RoutingTab } from './RoutingTab';
import { UsageTab } from './UsageTab';
import { Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

/**
 * AI Settings — tenant-admin entry point for the multi-provider LLM platform.
 *
 *   - Credentials: add / rotate / test / revoke per-provider API keys.
 *                  Keys are envelope-encrypted at rest; tested with a 1-token call.
 *   - Routing:     priority chain per feature (wo_drafting, summary, etc).
 *                  Drag-style reordering, primary + fallbacks.
 *   - Usage:       month-to-date spend per credential, recent call log,
 *                  rate-limit / cost-cap / error counts.
 *
 * Backed by /settings/ai/* endpoints exposed by apps/api/.../modules/ai.
 */
export default function AiSettingsPage() {
  const t = useTranslations('common');
  const { loading: signInLoading } = useAuth();

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 border border-violet-500/30 text-violet-300">
          <Sparkles size={24} />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-heading">AI Settings</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage LLM provider credentials, feature routing, and usage.</p>
        </div>
      </div>

      {/* The API client has no token until the sign-in is read, so a tab that loaded earlier would be refused. */}
      {signInLoading ? (
        <div role="status" className="flex items-center justify-center py-12 text-muted-foreground">
          <span className="sr-only">{t('loading')}</span>
          <Loader2 className="animate-spin" />
        </div>
      ) : (
        <Tabs defaultValue="credentials" className="space-y-6">
          <TabsList className="bg-background border border-border">
            <TabsTrigger value="credentials">Credentials</TabsTrigger>
            <TabsTrigger value="routing">Feature Routing</TabsTrigger>
            <TabsTrigger value="usage">Usage</TabsTrigger>
          </TabsList>

          <TabsContent value="credentials">
            <CredentialsTab />
          </TabsContent>

          <TabsContent value="routing">
            <RoutingTab />
          </TabsContent>

          <TabsContent value="usage">
            <UsageTab />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
