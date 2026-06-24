"use client";

import React, { useState, useCallback } from 'react';
import { workRequestClient } from '@/lib/api';

// ─── ROI maths ────────────────────────────────────────────────────────────────

interface RoiInputs {
  assets: number;
  technicians: number;
  avgBreakdownsPerMonth: number;
  avgBreakdownHours: number;
  productionLossPerHour: number;
  avgPlannedMaintenanceMins: number;
  currentPmCompliancePct: number;
  avgTechnicianCostPerHour: number;
}

interface RoiResult {
  currentDowntimeCostMonthly: number;
  projectedDowntimeCostMonthly: number;
  downtimeSavingsMonthly: number;
  labourSavingsMonthly: number;
  totalMonthlySavings: number;
  annualSavings: number;
  paybackMonths: number;
  roiPct: number;
  pmComplianceLift: number;
}

const MMS_MONTHLY_COST = 12000; // ₹/month starter plan (₹2K/user × 6 avg users)
const PM_COMPLIANCE_LIFT_PCT = 28; // MMS lifts PM compliance by ~28 pp on average
const BREAKDOWN_REDUCTION_PCT = 35; // 35% fewer breakdowns with good PM
const LABOUR_EFFICIENCY_GAIN_PCT = 20; // 20% fewer wasted trips / admin time

function calculateRoi(inputs: RoiInputs): RoiResult {
  const {
    avgBreakdownsPerMonth,
    avgBreakdownHours,
    productionLossPerHour,
    avgPlannedMaintenanceMins,
    currentPmCompliancePct,
    avgTechnicianCostPerHour,
    technicians,
  } = inputs;

  const currentDowntimeCostMonthly = avgBreakdownsPerMonth * avgBreakdownHours * productionLossPerHour;
  const projectedBreakdowns = avgBreakdownsPerMonth * (1 - BREAKDOWN_REDUCTION_PCT / 100);
  const projectedDowntimeCostMonthly = projectedBreakdowns * avgBreakdownHours * productionLossPerHour;
  const downtimeSavingsMonthly = currentDowntimeCostMonthly - projectedDowntimeCostMonthly;

  const monthlyLabourHours = technicians * (avgPlannedMaintenanceMins / 60) * 20; // ~20 days/month
  const labourSavingsMonthly = monthlyLabourHours * avgTechnicianCostPerHour * (LABOUR_EFFICIENCY_GAIN_PCT / 100);

  const totalMonthlySavings = downtimeSavingsMonthly + labourSavingsMonthly;
  const annualSavings = totalMonthlySavings * 12;
  const annualCost = MMS_MONTHLY_COST * 12;
  const paybackMonths = totalMonthlySavings > 0 ? MMS_MONTHLY_COST / totalMonthlySavings : 999;
  const roiPct = annualCost > 0 ? ((annualSavings - annualCost) / annualCost) * 100 : 0;
  const pmComplianceLift = Math.min(currentPmCompliancePct + PM_COMPLIANCE_LIFT_PCT, 98);

  return {
    currentDowntimeCostMonthly,
    projectedDowntimeCostMonthly,
    downtimeSavingsMonthly,
    labourSavingsMonthly,
    totalMonthlySavings,
    annualSavings,
    paybackMonths,
    roiPct,
    pmComplianceLift,
  };
}

function fmt(n: number) {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${n.toFixed(0)}`;
}

// ─── Lead capture ─────────────────────────────────────────────────────────────

async function submitLead(email: string, phone: string, result: RoiResult) {
  try {
    await workRequestClient.createWorkRequest({
      title: 'ROI Calculator Lead',
      description: `Annual savings estimate: ${fmt(result.annualSavings)}. ROI: ${result.roiPct.toFixed(0)}%`,
      requestedBy: email,
      priority: 'medium',
      category: 'other',
      tags: ['lead', 'roi-calculator'],
      metadata: { phone, ...result },
    });
  } catch {
    // non-fatal
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

const DEFAULT_INPUTS: RoiInputs = {
  assets: 50,
  technicians: 8,
  avgBreakdownsPerMonth: 12,
  avgBreakdownHours: 4,
  productionLossPerHour: 15000,
  avgPlannedMaintenanceMins: 45,
  currentPmCompliancePct: 62,
  avgTechnicianCostPerHour: 350,
};

function Slider({
  label, value, min, max, step, unit, onChange,
}: {
  label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-gray-700 dark:text-gray-300">{label}</span>
        <span className="font-semibold text-gray-900 dark:text-white">
          {unit === '₹' ? `₹${value.toLocaleString()}` : `${value}${unit ?? ''}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-blue-600"
      />
      <div className="flex justify-between text-xs text-gray-400">
        <span>{unit === '₹' ? `₹${min.toLocaleString()}` : `${min}${unit ?? ''}`}</span>
        <span>{unit === '₹' ? `₹${max.toLocaleString()}` : `${max}${unit ?? ''}`}</span>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-4 ${highlight ? 'bg-blue-600 text-white' : 'bg-gray-50 dark:bg-gray-800'}`}>
      <p className={`text-xs font-medium uppercase tracking-wide ${highlight ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'}`}>{label}</p>
      <p className={`text-3xl font-bold mt-1 ${highlight ? 'text-white' : 'text-gray-900 dark:text-white'}`}>{value}</p>
      {sub && <p className={`text-xs mt-0.5 ${highlight ? 'text-blue-200' : 'text-gray-500 dark:text-gray-400'}`}>{sub}</p>}
    </div>
  );
}

export default function RoiCalculatorPage() {
  const [inputs, setInputs] = useState<RoiInputs>(DEFAULT_INPUTS);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const result = calculateRoi(inputs);

  const set = useCallback((key: keyof RoiInputs) => (v: number) => {
    setInputs((p) => ({ ...p, [key]: v }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitLead(email, phone, result);
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-gray-950 dark:to-gray-900 py-12 px-4">
      <div className="max-w-5xl mx-auto">

        {/* Hero */}
        <div className="text-center mb-10">
          <span className="inline-block px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-semibold rounded-full mb-4 uppercase tracking-wide">
            Free tool
          </span>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white">
            How much is downtime<br />
            <span className="text-blue-600">costing your factory?</span>
          </h1>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Move the sliders to match your plant. See your personalised savings in real time — no sign-up required.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          {/* Left — inputs */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-6 space-y-6">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Your plant parameters</h2>

            <Slider label="Number of assets" value={inputs.assets} min={10} max={500} step={10} onChange={set('assets')} />
            <Slider label="Technicians / mechanics" value={inputs.technicians} min={2} max={100} step={1} onChange={set('technicians')} />
            <Slider label="Unplanned breakdowns / month" value={inputs.avgBreakdownsPerMonth} min={1} max={60} step={1} onChange={set('avgBreakdownsPerMonth')} />
            <Slider label="Average breakdown duration" value={inputs.avgBreakdownHours} min={0.5} max={24} step={0.5} unit=" hrs" onChange={set('avgBreakdownHours')} />
            <Slider label="Production loss per downtime hour" value={inputs.productionLossPerHour} min={2000} max={500000} step={2000} unit="₹" onChange={set('productionLossPerHour')} />
            <Slider label="Technician cost / hour" value={inputs.avgTechnicianCostPerHour} min={100} max={2000} step={50} unit="₹" onChange={set('avgTechnicianCostPerHour')} />
            <Slider label="Current PM compliance" value={inputs.currentPmCompliancePct} min={10} max={95} step={5} unit="%" onChange={set('currentPmCompliancePct')} />
          </div>

          {/* Right — results */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <KpiCard
                label="Annual savings"
                value={fmt(result.annualSavings)}
                sub="vs. current state"
                highlight
              />
              <KpiCard
                label="ROI"
                value={`${result.roiPct.toFixed(0)}%`}
                sub="12-month return"
                highlight
              />
              <KpiCard
                label="Payback period"
                value={result.paybackMonths < 1 ? '<1 mo' : `${result.paybackMonths.toFixed(1)} mo`}
                sub="to recoup subscription"
              />
              <KpiCard
                label="PM compliance (target)"
                value={`${result.pmComplianceLift}%`}
                sub={`from ${inputs.currentPmCompliancePct}% today`}
              />
              <KpiCard
                label="Downtime savings / mo"
                value={fmt(result.downtimeSavingsMonthly)}
                sub="35% fewer breakdowns"
              />
              <KpiCard
                label="Labour savings / mo"
                value={fmt(result.labourSavingsMonthly)}
                sub="20% efficiency gain"
              />
            </div>

            {/* Breakdown bar */}
            <div className="bg-white dark:bg-gray-900 rounded-xl p-4 shadow">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">Monthly downtime cost comparison</p>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-red-600 font-medium">Without MMS</span>
                    <span className="font-bold text-gray-900 dark:text-white">{fmt(result.currentDowntimeCostMonthly)}</span>
                  </div>
                  <div className="h-3 bg-red-100 dark:bg-red-900/30 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: '100%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-green-600 font-medium">With AIAgentX MMS</span>
                    <span className="font-bold text-gray-900 dark:text-white">{fmt(result.projectedDowntimeCostMonthly)}</span>
                  </div>
                  <div className="h-3 bg-green-100 dark:bg-green-900/30 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all duration-500"
                      style={{ width: `${(result.projectedDowntimeCostMonthly / Math.max(result.currentDowntimeCostMonthly, 1)) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Lead capture */}
            {submitted ? (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-6 text-center">
                <p className="text-2xl mb-2">✅</p>
                <p className="font-bold text-green-800 dark:text-green-300">Report sent! Our team will reach out within 24 hours.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-900 rounded-xl p-5 shadow space-y-3">
                <p className="font-semibold text-gray-900 dark:text-white">
                  Get your personalised savings report
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  We'll email you a PDF with these numbers, a 90-day implementation roadmap, and a demo invite.
                </p>
                <input
                  type="email"
                  required
                  placeholder="Work email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="tel"
                  placeholder="WhatsApp / phone (optional)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition-colors"
                >
                  Send me the report →
                </button>
                <p className="text-xs text-gray-400 text-center">No spam. Unsubscribe anytime.</p>
              </form>
            )}
          </div>
        </div>

        {/* Assumptions footnote */}
        <p className="mt-8 text-center text-xs text-gray-400">
          Estimates based on industry benchmarks: 35% breakdown reduction with preventive maintenance, 20% labour efficiency gain, 28 pp PM compliance improvement.
          Actual results vary. MMS plan cost used: ₹12,000/month (Starter, 6 users).
        </p>
      </div>
    </div>
  );
}
