"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { tenantClient } from '../lib/api';

interface OnboardingSteps {
  siteCreated: boolean;
  assetCreated: boolean;
  workOrderCreated: boolean;
  workOrderAssigned: boolean;
  workOrderCompleted: boolean;
}

interface OnboardingProgress {
  id: string;
  steps: OnboardingSteps;
  completedAt?: string;
  skippedAt?: string;
}

const STEPS = [
  {
    key: 'siteCreated' as keyof OnboardingSteps,
    title: 'Create your first site',
    description: 'A site is a physical location — factory, plant, or facility — where assets are installed.',
    icon: '🏭',
    cta: 'Create a Site',
    href: '/sites',
    apiAction: '/api/v1/sites',
  },
  {
    key: 'assetCreated' as keyof OnboardingSteps,
    title: 'Add an asset',
    description: 'Assets are the machines and equipment you want to track and maintain.',
    icon: '⚙️',
    cta: 'Add an Asset',
    href: '/assets',
    apiAction: '/api/v1/assets',
  },
  {
    key: 'workOrderCreated' as keyof OnboardingSteps,
    title: 'Create a work order',
    description: 'A work order is any maintenance task — inspection, repair, or servicing.',
    icon: '📋',
    cta: 'Create Work Order',
    href: '/work-orders',
    apiAction: '/api/v1/work-orders',
  },
  {
    key: 'workOrderAssigned' as keyof OnboardingSteps,
    title: 'Assign to a technician',
    description: 'MMS intelligently assigns work based on skills, availability, and location.',
    icon: '👷',
    cta: 'Open Work Orders',
    href: '/work-orders',
    apiAction: null,
  },
  {
    key: 'workOrderCompleted' as keyof OnboardingSteps,
    title: 'Complete the work order',
    description: 'Close the loop — technicians update status, attach photos, and log time.',
    icon: '✅',
    cta: 'View Work Orders',
    href: '/work-orders',
    apiAction: null,
  },
] as const;

async function fetchProgress(): Promise<OnboardingProgress | null> {
    try {
      const data = await tenantClient.getOnboardingProgress();
      if (!data || data.isComplete) return null;
      return data as OnboardingProgress;
    } catch {
      return null;
    }
}

async function markStep(stepId: keyof OnboardingSteps): Promise<void> {
    try {
      await tenantClient.markOnboardingStep(stepId);
    } catch {
      // non-fatal
    }
}

async function skipOnboarding(): Promise<void> {
    try {
      await tenantClient.skipOnboarding();
    } catch {
      // non-fatal
    }
}

async function seedSampleData(): Promise<void> {
  await tenantClient.seedSampleData('GENERAL');
}

export function OnboardingWizard() {
  const [progress, setProgress] = useState<OnboardingProgress | null>(null);
  const [visible, setVisible] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [seeding, setSeeding] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const skipped = typeof window !== 'undefined' && localStorage.getItem('onboarding_skipped');
    if (skipped) return;

    fetchProgress().then((p) => {
      if (!p) return;
      if (p.completedAt || p.skippedAt) return;

      setProgress(p);

      // Jump to the first incomplete step
      const firstIncomplete = STEPS.findIndex((s) => !p.steps[s.key]);
      setActiveStep(firstIncomplete === -1 ? STEPS.length - 1 : firstIncomplete);
      setVisible(true);
    });
  }, [mounted]);

  const handleSkip = useCallback(async () => {
    await skipOnboarding();
    if (typeof window !== 'undefined') localStorage.setItem('onboarding_skipped', '1');
    setVisible(false);
  }, []);

  const handleStepAction = useCallback(async (stepIndex: number) => {
    const step = STEPS[stepIndex];
    await markStep(step.key);

    // Refresh progress
    const updated = await fetchProgress();
    if (updated) {
      setProgress(updated);
      if (updated.completedAt) {
        setTimeout(() => setVisible(false), 1500);
        return;
      }
    }

    // Advance to next incomplete step
    const nextIncomplete = STEPS.findIndex((s, i) => i > stepIndex && !((updated ?? progress)?.steps[s.key]));
    if (nextIncomplete !== -1) {
      setActiveStep(nextIncomplete);
    } else {
      setActiveStep(STEPS.length);
    }

    // Navigate to the step's route
    if (typeof window !== 'undefined' && step.href) {
      window.location.href = step.href;
    }
  }, [progress]);

  const handleSeedData = useCallback(async () => {
    setSeeding(true);
    try {
      await seedSampleData();
      // Mark all steps complete locally for demo UX
      const updated = await fetchProgress();
      if (updated) setProgress(updated);
      setTimeout(() => setVisible(false), 1200);
    } finally {
      setSeeding(false);
    }
  }, []);

  if (!visible || !progress) return null;

  const completedCount = STEPS.filter((s) => progress.steps[s.key]).length;
  const pct = Math.round((completedCount / STEPS.length) * 100);
  const allDone = completedCount === STEPS.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl mx-4 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Welcome to AIAgentX MMS</h2>
              <p className="text-blue-100 mt-1">Get your first work order closed in under 10 minutes.</p>
            </div>
            <button
              onClick={handleSkip}
              className="text-blue-200 hover:text-white text-sm underline transition-colors"
            >
              Skip tour
            </button>
          </div>

          {/* Progress bar */}
          <div className="mt-4">
            <div className="flex justify-between text-xs text-blue-200 mb-1">
              <span>{completedCount} of {STEPS.length} steps done</span>
              <span>{pct}%</span>
            </div>
            <div className="h-2 bg-blue-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Step list */}
        <div className="p-6">
          {allDone ? (
            <div className="text-center py-8">
              <div className="text-5xl mb-3">🎉</div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">You're all set!</h3>
              <p className="text-gray-500 mt-2">Your first work order has been completed. The team is set up and ready.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {STEPS.map((step, i) => {
                const done = progress.steps[step.key];
                const isActive = i === activeStep;
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl border-2 transition-all ${
                      done
                        ? 'border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800'
                        : isActive
                        ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-600 shadow-md'
                        : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 opacity-60'
                    }`}
                  >
                    <button
                      className="w-full text-left p-4"
                      onClick={() => setActiveStep(i)}
                      disabled={done}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl leading-none mt-0.5">{done ? '✅' : step.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className={`font-semibold ${done ? 'text-green-700 dark:text-green-400 line-through' : 'text-gray-900 dark:text-white'}`}>
                            {step.title}
                          </p>
                          {isActive && !done && (
                            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{step.description}</p>
                          )}
                        </div>
                        {isActive && !done && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                            Current
                          </span>
                        )}
                      </div>
                      {isActive && !done && (
                        <div className="mt-3 ml-9">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleStepAction(i); }}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                          >
                            {step.cta} →
                          </button>
                        </div>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer — sample data CTA */}
        {!allDone && (
          <div className="px-6 pb-6">
            <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
              <span className="text-2xl">⚡</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-amber-900 dark:text-amber-200">Want to explore first?</p>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Load demo data — 1 site, 5 assets, and 3 work orders — so you can click around immediately.
                </p>
              </div>
              <button
                onClick={handleSeedData}
                disabled={seeding}
                className="shrink-0 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg disabled:opacity-60 transition-colors"
              >
                {seeding ? 'Loading…' : 'Load demo data'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
