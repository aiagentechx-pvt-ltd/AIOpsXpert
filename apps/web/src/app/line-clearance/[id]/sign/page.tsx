'use client';

import { useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, ChevronRight, Lock, AlertTriangle } from 'lucide-react';

type SignatureMethod = '2fa_totp' | '2fa_sms' | 'password';

const METHOD_LABELS: Record<SignatureMethod, string> = {
  '2fa_totp': 'Authenticator App (TOTP)',
  '2fa_sms': 'SMS One-Time Password',
  'password': 'Password',
};

export default function GateSignPage() {
  const { id } = useParams<{ id: string }>()!;
  const router = useRouter();
  const searchParams = useSearchParams()!;
  const gateId = searchParams.get('gateId') ?? '';
  const stageId = searchParams.get('stageId') ?? '';

  const [method, setMethod] = useState<SignatureMethod>('2fa_totp');
  const [credential, setCredential] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function handleSign() {
    if (!credential.trim()) {
      setError('Please enter your credential to sign.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      // In production: POST /api/v1/line-clearance/:id/gate/sign
      // with stageDefinitionId, gateDefinitionId, challengeEventId, signatureMethod, remarks
      await new Promise(r => setTimeout(r, 800)); // simulated delay
      setSubmitted(true);
    } catch (e) {
      setError('Signature failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="p-6 max-w-lg mx-auto">
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-8 pb-8 flex flex-col items-center gap-4 text-center">
            <ShieldCheck className="h-12 w-12 text-green-600" />
            <h2 className="text-lg font-semibold text-green-800">Gate Signed Successfully</h2>
            <p className="text-sm text-green-700">
              Your e-signature has been recorded in the regulated audit ledger.
              The audit chain is immutable and tamper-evident.
            </p>
            <Button
              variant="outline"
              onClick={() => router.push(`/line-clearance/${id}`)}
              className="mt-2"
            >
              Back to Workflow
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-lg mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="cursor-pointer hover:underline" onClick={() => router.push('/line-clearance')}>Line Clearance</span>
        <ChevronRight className="h-4 w-4" />
        <span className="cursor-pointer hover:underline" onClick={() => router.push(`/line-clearance/${id}`)}>Instance {id}</span>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground font-medium">Sign Gate</span>
      </div>

      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-blue-600" />
        <h1 className="text-xl font-bold">Electronic Signature</h1>
      </div>

      {/* Compliance notice */}
      <div className="flex gap-2 p-3 rounded-lg bg-amber-50 border border-amber-100 text-sm text-amber-800">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
        <p>
          This e-signature is a <strong>regulated record</strong> under Schedule M (Draft Rules 2023).
          It is recorded in an append-only, tamper-evident audit ledger with SHA-256 chain integrity.
          Signing constitutes your legal attestation that all observations are accurate.
        </p>
      </div>

      {/* Gate info */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Gate to Sign</CardTitle>
            <Badge className="bg-blue-100 text-blue-700 text-xs">Pending</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p><span className="text-muted-foreground">Gate ID:</span> {gateId}</p>
          <p><span className="text-muted-foreground">Stage:</span> {stageId}</p>
          <p><span className="text-muted-foreground">Instance:</span> {id}</p>
        </CardContent>
      </Card>

      {/* Signature method */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identity Verification</CardTitle>
          <CardDescription>
            Choose your verification method. Your identity is verified separately from the gate approval
            to maintain a complete audit chain (ADR-0001 Decision 6).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Verification Method</label>
            <div className="grid grid-cols-1 gap-2">
              {(Object.entries(METHOD_LABELS) as [SignatureMethod, string][]).map(([m, label]) => (
                <label
                  key={m}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    method === m ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="method"
                    value={m}
                    checked={method === m}
                    onChange={() => setMethod(m)}
                    className="sr-only"
                  />
                  <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                    method === m ? 'border-blue-500' : 'border-slate-300'
                  }`}>
                    {method === m && <div className="h-2 w-2 rounded-full bg-blue-500" />}
                  </div>
                  <span className="text-sm">{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">
              {method === 'password' ? 'Password' : method === '2fa_sms' ? 'SMS OTP' : 'TOTP Code'}
            </label>
            <input
              type="password"
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder={method === 'password' ? 'Enter your password' : 'Enter 6-digit code'}
              value={credential}
              onChange={(e) => setCredential(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSign()}
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Remarks (optional)</label>
            <textarea
              className="w-full border rounded px-3 py-2 text-sm resize-none"
              rows={2}
              placeholder="Any observations or notes for this approval..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 flex items-center gap-1">
              <AlertTriangle className="h-4 w-4" /> {error}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <Button
              className="flex-1 gap-2"
              onClick={handleSign}
              disabled={submitting}
            >
              <Lock className="h-4 w-4" />
              {submitting ? 'Signing…' : 'Sign & Approve Gate'}
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push(`/line-clearance/${id}`)}
              disabled={submitting}
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
