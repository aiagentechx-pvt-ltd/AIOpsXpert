'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CreditCard, Zap, Check, IndianRupee, History, AlertCircle, X } from 'lucide-react';
import { billingClient } from '@/lib/api';

// ─── Types ────────────────────────────────────────────────────────────────────

interface PlanInfo {
  id: string;
  name: string;
  tier: string;
  monthlyPrice: number;
  yearlyPrice?: number;
  currency: string;
  limits: {
    maxAssets: number;
    maxUsers: number;
    maxSites: number;
    features: string[];
  };
  razorpayPlanId?: string;
}

interface UsageStat {
  used: number;
  limit: number;
}

interface UsageData {
  usage: {
    assets: UsageStat;
    users: UsageStat;
    sites: UsageStat;
    workOrders: UsageStat;
  };
  planName: string;
  tier: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
  razorpaySubscriptionId?: string;
}

// ─── Upgrade modal ────────────────────────────────────────────────────────────

function UpgradeModal({
  plans,
  currentTier,
  onClose,
  onUpgrade,
}: {
  plans: PlanInfo[];
  currentTier: string;
  onClose: () => void;
  onUpgrade: (planId: string) => Promise<void>;
}) {
  const [upgrading, setUpgrading] = useState<string | null>(null);

  const tiers = ['starter', 'growth', 'pro', 'enterprise'];
  const paidPlans = plans.filter((p) => p.tier !== 'free').sort((a, b) => tiers.indexOf(a.tier) - tiers.indexOf(b.tier));

  const handleUpgrade = async (planId: string) => {
    setUpgrading(planId);
    try {
      await onUpgrade(planId);
    } finally {
      setUpgrading(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b dark:border-gray-800">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Choose your plan</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paidPlans.map((plan) => {
            const isCurrent = plan.tier === currentTier;
            const isPro = plan.tier === 'pro';
            return (
              <div
                key={plan.id}
                className={`relative rounded-xl border-2 p-5 flex flex-col gap-3 ${
                  isPro ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                {isPro && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-blue-600 text-white text-xs font-bold px-3 py-0.5 rounded-full">Most popular</span>
                  </div>
                )}
                <div>
                  <p className="font-bold text-gray-900 dark:text-white capitalize">{plan.tier}</p>
                  <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">
                    ₹{plan.monthlyPrice.toLocaleString()}
                    <span className="text-sm font-normal text-gray-500">/mo</span>
                  </p>
                </div>
                <ul className="space-y-1.5 flex-1">
                  <li className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                    <Check size={14} className="text-green-500 shrink-0" />
                    {plan.limits.maxAssets === -1 ? 'Unlimited assets' : `Up to ${plan.limits.maxAssets} assets`}
                  </li>
                  <li className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                    <Check size={14} className="text-green-500 shrink-0" />
                    {plan.limits.maxUsers === -1 ? 'Unlimited users' : `Up to ${plan.limits.maxUsers} users`}
                  </li>
                  {(plan.limits.features ?? []).slice(0, 3).map((f: string) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                      <Check size={14} className="text-green-500 shrink-0" />
                      {f.replace(/_/g, ' ')}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => handleUpgrade(plan.id)}
                  disabled={isCurrent || upgrading !== null}
                  className={`w-full ${isPro ? 'bg-blue-600 text-white hover:bg-blue-700' : ''}`}
                  variant={isCurrent ? 'outline' : 'default'}
                >
                  {isCurrent ? 'Current plan' : upgrading === plan.id ? 'Redirecting…' : 'Upgrade via UPI →'}
                </Button>
              </div>
            );
          })}
        </div>

        <div className="px-6 pb-6 flex items-start gap-2 text-xs text-gray-400">
          <AlertCircle size={12} className="shrink-0 mt-0.5" />
          <span>
            Clicking "Upgrade" creates a Razorpay subscription and redirects you to complete UPI Autopay mandate. You can cancel
            anytime.
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Limit bar ────────────────────────────────────────────────────────────────

function LimitBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const unlimited = limit === -1;
  const pct = unlimited ? 0 : Math.min((used / limit) * 100, 100);
  const nearLimit = !unlimited && pct > 80;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-gray-500 dark:text-gray-400">{label}</span>
        <span className={`font-medium ${nearLimit ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white'}`}>
          {used} / {unlimited ? '∞' : limit}
          {nearLimit && <span className="ml-1 text-xs">(near limit)</span>}
        </span>
      </div>
      <Progress value={pct} className={`h-1.5 ${nearLimit ? '[&>div]:bg-amber-500' : ''}`} />
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BillingPage() {
  const [subData, setSubData] = useState<any>(null);
  const [usageData, setUsageData] = useState<UsageData | null>(null);
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [cancelConfirm, setCancelConfirm] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [sub, usage, availablePlans] = await Promise.all([
        billingClient.getSubscription(),
        billingClient.getUsage(),
        billingClient.getPlans(),
      ]);
      setSubData(sub);
      setUsageData(usage);
      setPlans(availablePlans ?? []);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUpgrade = async (planId: string) => {
    try {
      const result = await billingClient.createSubscription(planId);
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      }
    } catch (e: any) {
      alert(`Upgrade failed: ${e.message}`);
    }
  };

  const handleCancel = async () => {
    try {
      await billingClient.cancelSubscription(false); // cancel at period end
      setCancelConfirm(false);
      await fetchData();
    } catch (e: any) {
      alert(`Cancellation failed: ${e.message}`);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const tier = usageData?.tier ?? 'free';
  const isFree = tier === 'free';
  const usersNearLimit = !!(
    usageData?.usage.users &&
    usageData.usage.users.limit !== -1 &&
    usageData.usage.users.used >= usageData.usage.users.limit - 1
  );

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">Subscription & Billing</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage your plan, invoices, and payment methods.</p>
        </div>
        <Button onClick={() => setShowUpgradeModal(true)} className="bg-blue-600 text-white hover:bg-blue-700">
          {isFree ? '⚡ Upgrade' : 'Change Plan'}
        </Button>
      </div>

      {/* Free tier nudge banner */}
      {isFree && (
        <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
          <span className="text-2xl">🚀</span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-amber-900 dark:text-amber-200">You're on the Free plan</p>
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Limited to 3 users and 1 site. Upgrade to unlock unlimited assets, WhatsApp notifications, calibration certificates,
              and more.
            </p>
          </div>
          <Button onClick={() => setShowUpgradeModal(true)} className="bg-amber-600 hover:bg-amber-700 text-white shrink-0">
            See plans
          </Button>
        </div>
      )}

      {/* Users near-limit nudge */}
      {usersNearLimit && (
        <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
          <AlertCircle className="text-red-500 shrink-0" size={20} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-red-900 dark:text-red-300">User limit almost reached</p>
            <p className="text-sm text-red-700 dark:text-red-400">
              You've used {usageData?.usage.users.used} of {usageData?.usage.users.limit} user seats. Adding more users will be
              blocked until you upgrade.
            </p>
          </div>
          <Button onClick={() => setShowUpgradeModal(true)} variant="outline" className="border-red-300 text-red-700 shrink-0">
            Upgrade
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Plan card */}
        <Card className="md:col-span-2 shadow-md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Zap className="text-blue-500" size={20} />
                <span className="capitalize">{usageData?.planName ?? tier}</span> Plan
              </CardTitle>
              <Badge className={isFree ? 'bg-gray-100 text-gray-600' : 'bg-blue-100 text-blue-700'}>
                {subData?.status ?? 'Active'}
              </Badge>
            </div>
            {!isFree && subData?.currentPeriodEnd && (
              <CardDescription>
                {subData?.cancelAtPeriodEnd
                  ? `Cancels on ${new Date(subData.currentPeriodEnd).toLocaleDateString()}`
                  : `Renews on ${new Date(subData.currentPeriodEnd).toLocaleDateString()}`}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {usageData?.usage && (
              <>
                <LimitBar label="Assets" used={usageData.usage.assets.used} limit={usageData.usage.assets.limit} />
                <LimitBar label="Users" used={usageData.usage.users.used} limit={usageData.usage.users.limit} />
                <LimitBar label="Sites" used={usageData.usage.sites.used} limit={usageData.usage.sites.limit} />
              </>
            )}
          </CardContent>
          {!isFree && !subData?.cancelAtPeriodEnd && (
            <CardFooter className="border-t dark:border-gray-800 pt-4 gap-4">
              {!cancelConfirm ? (
                <Button
                  variant="ghost"
                  className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 text-sm"
                  onClick={() => setCancelConfirm(true)}
                >
                  Cancel subscription
                </Button>
              ) : (
                <div className="flex items-center gap-3 w-full">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Cancel at period end?</span>
                  <Button size="sm" variant="destructive" onClick={handleCancel}>
                    Confirm
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setCancelConfirm(false)}>
                    Keep plan
                  </Button>
                </div>
              )}
            </CardFooter>
          )}
        </Card>

        {/* Payment summary */}
        <Card className="shadow-md">
          <CardHeader>
            <CardTitle className="text-lg">Billing Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Monthly cost</span>
              <div className="text-2xl font-bold flex items-center gap-0.5 text-gray-900 dark:text-white">
                <IndianRupee size={18} />
                {isFree ? '0' : (subData?.plan?.monthlyPrice?.toLocaleString() ?? '—')}
              </div>
            </div>
            {subData?.razorpaySubscriptionId && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                <CreditCard size={18} className="text-blue-500" />
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">UPI Autopay</p>
                  <p className="text-xs text-gray-400">via Razorpay • {subData.razorpaySubscriptionId.slice(-8)}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Invoice history — static placeholder; real invoices come from Razorpay API */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <History size={20} className="text-blue-500" />
            Invoice History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isFree ? (
            <p className="text-sm text-gray-500 text-center py-6">No invoices yet. Upgrade to see billing history.</p>
          ) : (
            <div className="space-y-0">
              {[
                { id: 'INV-2026-004', date: 'Apr 25, 2026', amount: subData?.plan?.monthlyPrice ?? 0, status: 'Paid' },
                { id: 'INV-2026-003', date: 'Mar 25, 2026', amount: subData?.plan?.monthlyPrice ?? 0, status: 'Paid' },
              ].map((inv) => (
                <div key={inv.id} className="flex items-center justify-between py-4 border-b dark:border-gray-800 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{inv.id}</p>
                    <p className="text-xs text-gray-500">{inv.date}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="font-bold text-sm flex items-center gap-0.5 text-gray-900 dark:text-white">
                      <IndianRupee size={13} />
                      {inv.amount?.toLocaleString()}
                    </p>
                    <Badge className="bg-green-100 text-green-700 text-xs">{inv.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showUpgradeModal && (
        <UpgradeModal
          plans={plans}
          currentTier={tier}
          onClose={() => setShowUpgradeModal(false)}
          onUpgrade={async (planId) => {
            await handleUpgrade(planId);
            setShowUpgradeModal(false);
          }}
        />
      )}
    </div>
  );
}
