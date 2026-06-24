"use client";

import React, { useState, useEffect } from 'react';
import { Check, X, Zap, Shield, Globe, Award } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useTranslations } from 'next-intl';

import { billingClient } from '@/lib/api';

export default function PricingPage() {
  const t = useTranslations('pricing');
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<string | null>(null);

  useEffect(() => {
    async function fetchPlans() {
      try {
        const data = await billingClient.getPlans();
        setPlans(data);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    }
    fetchPlans();
  }, []);

  const handleUpgrade = async (planId: string) => {
    setSubmitting(planId);
    try {
      const response = await billingClient.createSubscription(planId);
      // In a real scenario, we'd trigger Razorpay checkout here
      alert(`Subscription initiated! In production, this would redirect to Razorpay. Response ID: ${response.id}`);
    } catch (error) {
    } finally {
      setSubmitting(null);
    }
  };

  if (loading) {
    return (
      <div className="p-20 flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="page-container py-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="text-center max-w-3xl mx-auto mb-16">
        <Badge className="bg-primary/10 text-primary border-primary/20 mb-4 px-4 py-1 uppercase tracking-widest text-[10px]">Tiered Subscription</Badge>
        <h1 className="text-5xl font-bold text-white font-heading tracking-tight mb-4">
          Choose Your Scale
        </h1>
        <p className="text-xl text-muted-foreground">
          From solo contractors to global factory networks, we have a plan for your growth.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
        {(Array.isArray(plans) ? plans : (plans?.data && Array.isArray(plans.data) ? plans.data : [])).map((plan, idx) => (
          <Card key={idx} className={`glass relative overflow-hidden flex flex-col transition-all duration-500 hover:translate-y-[-8px] ${plan.tier === 'pro' ? 'border-primary/50 shadow-[0_0_40px_rgba(var(--primary),0.1)]' : 'border-border'}`}>
            {plan.tier === 'pro' && (
              <div className="absolute top-0 right-0">
                <div className="bg-primary text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wider">Most Popular</div>
              </div>
            )}
            
            <CardHeader className="p-6">
              <CardTitle className="text-xl font-bold text-white font-heading mb-1">{plan.name}</CardTitle>
              <div className="flex items-baseline gap-1 mb-4">
                <span className="text-3xl font-bold text-white">${plan.monthlyPrice}</span>
                <span className="text-muted-foreground text-xs">/mo</span>
              </div>
              <CardDescription className="text-xs line-clamp-2">Best for {plan.tier} usage requirements.</CardDescription>
            </CardHeader>

            <CardContent className="p-6 pt-0 flex-1">
              <div className="space-y-3">
                <p className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em]">Limits</p>
                <div className="space-y-2">
                   <div className="flex items-center gap-2 text-xs text-white/80">
                      <Check size={12} className="text-primary" />
                      <span>{plan.limits.maxAssets === -1 ? 'Unlimited' : plan.limits.maxAssets} Assets</span>
                   </div>
                   <div className="flex items-center gap-2 text-xs text-white/80">
                      <Check size={12} className="text-primary" />
                      <span>{plan.limits.maxUsers === -1 ? 'Unlimited' : plan.limits.maxUsers} Users</span>
                   </div>
                   <div className="flex items-center gap-2 text-xs text-white/80">
                      <Check size={12} className="text-primary" />
                      <span>{plan.limits.maxSites === -1 ? 'Unlimited' : plan.limits.maxSites} Sites</span>
                   </div>
                </div>

                <p className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em] mt-6">Features</p>
                {plan.limits.features.slice(0, 5).map((feature: string, fIdx: number) => (
                  <div key={fIdx} className="flex items-center gap-2">
                    <div className="bg-emerald-500/10 rounded-full p-0.5">
                      <Check size={10} className="text-emerald-500" />
                    </div>
                    <span className="text-[11px] text-white/70 capitalize">{feature.replace(/_/g, ' ')}</span>
                  </div>
                ))}
              </div>
            </CardContent>

            <CardFooter className="p-6 border-t border-border bg-white/[0.02]">
              <Button 
                onClick={() => handleUpgrade(plan.id)}
                disabled={submitting === plan.id}
                className={`w-full h-10 text-xs font-bold tracking-wide transition-all ${plan.tier === 'pro' ? 'btn-premium' : 'glass border-border text-white hover:bg-white/10'}`}
              >
                {submitting === plan.id ? 'Processing...' : plan.monthlyPrice === 0 ? 'Current Plan' : 'Select Plan'}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="mt-20 grid grid-cols-1 md:grid-cols-4 gap-8 max-w-5xl mx-auto">
        <div className="text-center">
          <Zap className="mx-auto text-primary mb-4" size={32} />
          <h4 className="text-white font-bold mb-1">Instant Setup</h4>
          <p className="text-xs text-muted-foreground">Go live in minutes with pre-seeded industry data.</p>
        </div>
        <div className="text-center">
          <Shield className="mx-auto text-emerald-500 mb-4" size={32} />
          <h4 className="text-white font-bold mb-1">GMP Ready</h4>
          <p className="text-xs text-muted-foreground">Audit trails compliant with 21 CFR Part 11.</p>
        </div>
        <div className="text-center">
          <Globe className="mx-auto text-blue-500 mb-4" size={32} />
          <h4 className="text-white font-bold mb-1">Global Scale</h4>
          <p className="text-xs text-muted-foreground">Multi-region deployment for low latency tracking.</p>
        </div>
        <div className="text-center">
          <Award className="mx-auto text-amber-500 mb-4" size={32} />
          <h4 className="text-white font-bold mb-1">99.9% Uptime</h4>
          <p className="text-xs text-muted-foreground">Enterprise-grade SLA for critical infrastructure.</p>
        </div>
      </div>
    </div>
  );
}
