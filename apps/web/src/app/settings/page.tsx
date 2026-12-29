'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Settings,
  User,
  Bell,
  Shield,
  Palette,
  Globe,
  Database,
  Landmark,
  ChevronRight,
  CreditCard,
  Sparkles,
  Timer,
  ListChecks,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

export default function SettingsPage() {
  const tBreakdownSla = useTranslations('breakdownSla');
  const tBreakdownReasons = useTranslations('breakdownReasons');
  const tPayoutAccount = useTranslations('payoutAccount');
  const settingSections = [
    {
      title: 'Profile Settings',
      description: 'Manage your account details and preferences.',
      icon: User,
      color: 'text-blue-400',
    },
    {
      title: 'Notifications',
      description: 'Configure how you receive alerts and reports.',
      icon: Bell,
      color: 'text-rose-400',
    },
    {
      title: 'Security & Access',
      description: 'Password management and 2FA settings.',
      icon: Shield,
      color: 'text-emerald-400',
    },
    {
      title: 'Appearance',
      description: 'Customize theme and interface elements.',
      icon: Palette,
      color: 'text-purple-400',
    },
    {
      title: 'System & Region',
      description: 'Language, timezone, and unit preferences.',
      icon: Globe,
      color: 'text-amber-400',
      href: '/settings/system',
    },
    {
      title: 'Data Management',
      description: 'Export and backup your system data.',
      icon: Database,
      color: 'text-slate-400',
      href: '/settings/data',
    },
    {
      title: 'Escalation Matrix',
      description: 'Configure automated SLA breach rules.',
      icon: Bell,
      color: 'text-amber-500',
      href: '/settings/escalation',
    },
    {
      title: 'Subscription & Billing',
      description: 'Manage your plan, invoices, and payments.',
      icon: CreditCard,
      color: 'text-emerald-500',
      href: '/settings/billing',
    },
    {
      title: 'Designations',
      description: 'Configure job titles and default role types.',
      icon: Shield,
      color: 'text-blue-500',
      href: '/settings/designations',
    },
    {
      title: 'Skills & Proficiency',
      description: 'Manage skill catalog and competency matrix.',
      icon: Database,
      color: 'text-indigo-500',
      href: '/settings/skills',
    },
    {
      title: 'AI & LLM Providers',
      description: 'Configure Claude / GPT / Gemini / Qwen credentials, feature routing, usage.',
      icon: Sparkles,
      color: 'text-violet-400',
      href: '/settings/ai',
    },
  ];

  const router = useRouter();

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white font-heading">System Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Configure your workspace and personal preferences.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {settingSections.map((section) => (
          <Card
            key={section.title}
            className="glass border-border hover:border-primary/50 transition-all group cursor-pointer"
            onClick={() => section.href && router.push(section.href)}
          >
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-xl bg-background border border-border ${section.color}`}>
                  <section.icon size={24} />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-white font-heading">{section.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{section.description}</p>
                </div>
                <ChevronRight className="text-muted-foreground group-hover:text-primary transition-colors" size={20} />
              </div>
            </CardContent>
          </Card>
        ))}
        <SettingsLinkCard
          href="/settings/breakdown-sla"
          icon={<Timer size={24} />}
          title={tBreakdownSla('title')}
          description={tBreakdownSla('description')}
        />
        <SettingsLinkCard
          href="/settings/breakdown-reasons"
          icon={<ListChecks size={24} />}
          title={tBreakdownReasons('title')}
          description={tBreakdownReasons('description')}
        />
        <SettingsLinkCard
          href="/settings/payouts"
          icon={<Landmark size={24} />}
          title={tPayoutAccount('title')}
          description={tPayoutAccount('description')}
        />
      </div>

      <div className="pt-6 flex justify-end gap-3">
        <Button variant="ghost" className="text-muted-foreground hover:text-white">
          Discard Changes
        </Button>
        <Button className="btn-premium px-8">Save Preferences</Button>
      </div>
    </div>
  );
}

interface SettingsLinkCardProps {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}

/** A real link, so that the keyboard can reach it; the other cards on this page only react to a click. */
function SettingsLinkCard({ href, icon, title, description }: SettingsLinkCardProps) {
  return (
    <Link href={href} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="glass border-border hover:border-primary/50 transition-all group">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-background border border-border text-amber-600 dark:text-amber-400">{icon}</div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-foreground font-heading">{title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
            </div>
            <ChevronRight className="text-muted-foreground group-hover:text-primary transition-colors" size={20} />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
