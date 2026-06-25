"use client";

import React, { useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { publicClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { AlertCircle, CheckCircle2, ShieldAlert, Loader2, Camera, MapPin } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function PublicWorkRequestPage() {
  const { tenantId } = useParams()!;
  const searchParams = useSearchParams()!;
  const router = useRouter();
  
  // The token is passed via query param or expected to be managed by the tenant slug logic
  // For now, we'll try to get it from query param or a hardcoded one for testing
  const token = searchParams.get('token');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    requestedBy: '',
    priority: 'medium',
    category: 'general',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("Unauthorized access. Public access token is missing.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await publicClient.submitWorkRequest(formData as any, token);
      setSuccess(true);
      setTimeout(() => {
        router.push('/public/request/confirmation');
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to submit work request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center p-4">
        <Card className="max-w-md w-full glass border-emerald-500/20 animate-in zoom-in duration-300">
          <CardContent className="pt-12 pb-12 flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center mb-6">
              <CheckCircle2 className="text-emerald-500" size={48} />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Request Submitted!</h2>
            <p className="text-muted-foreground">Your issue has been recorded. Our team will review it shortly.</p>
            <p className="text-xs text-primary mt-4 font-mono">Redirecting to confirmation...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0b] flex flex-col items-center justify-center p-4 py-12 relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 rounded-full blur-[120px]" />

      <div className="w-full max-w-xl relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] uppercase font-bold tracking-widest mb-4">
            <ShieldAlert size={12} /> Public Access Portal
          </div>
          <h1 className="text-4xl font-bold text-white font-heading tracking-tight mb-2">Report an Issue</h1>
          <p className="text-muted-foreground">Help us keep the facility running smoothly. Submit your maintenance request below.</p>
        </div>

        <Card className="glass border-border overflow-hidden">
          <CardHeader className="bg-white/[0.02] border-b border-border px-8 py-6">
            <CardTitle className="text-xl text-white">Request Details</CardTitle>
            <CardDescription>All fields are required to process your request efficiently.</CardDescription>
          </CardHeader>
          <CardContent className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-500">
                  <AlertCircle size={18} />
                  <AlertTitle>Submission Error</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="title" className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Issue Summary</Label>
                <Input 
                  id="title"
                  placeholder="e.g., Water leakage in Room 204" 
                  className="bg-white/[0.02] border-border text-white"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="category" className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Category</Label>
                  <Select 
                    value={formData.category} 
                    onValueChange={(v) => setFormData({...formData, category: v})}
                  >
                    <SelectTrigger className="bg-white/[0.02] border-border text-white">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent className="glass border-border">
                      <SelectItem value="electrical">Electrical</SelectItem>
                      <SelectItem value="plumbing">Plumbing</SelectItem>
                      <SelectItem value="hvac">HVAC / Cooling</SelectItem>
                      <SelectItem value="mechanical">Mechanical</SelectItem>
                      <SelectItem value="structural">Structural / Building</SelectItem>
                      <SelectItem value="general">General Maintenance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="priority" className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Urgency</Label>
                  <Select 
                    value={formData.priority} 
                    onValueChange={(v) => setFormData({...formData, priority: v})}
                  >
                    <SelectTrigger className="bg-white/[0.02] border-border text-white">
                      <SelectValue placeholder="Select urgency" />
                    </SelectTrigger>
                    <SelectContent className="glass border-border">
                      <SelectItem value="low">Low - Routine</SelectItem>
                      <SelectItem value="medium">Medium - Standard</SelectItem>
                      <SelectItem value="high">High - Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Detailed Description</Label>
                <Textarea 
                  id="description"
                  placeholder="Please provide as much detail as possible..." 
                  className="bg-white/[0.02] border-border text-white min-h-[120px]"
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="requestedBy" className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Your Contact Info</Label>
                <Input 
                  id="requestedBy"
                  placeholder="Name or Email Address" 
                  className="bg-white/[0.02] border-border text-white"
                  required
                  value={formData.requestedBy}
                  onChange={(e) => setFormData({...formData, requestedBy: e.target.value})}
                />
              </div>

              <div className="flex gap-4 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  className="flex-1 gap-2 border-border bg-white/[0.02] hover:bg-white/[0.05]"
                >
                  <Camera size={18} /> Upload Photo
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  className="flex-1 gap-2 border-border bg-white/[0.02] hover:bg-white/[0.05]"
                >
                  <MapPin size={18} /> Tag Location
                </Button>
              </div>

              <Button 
                type="submit" 
                className="w-full h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-lg"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Submitting...
                  </>
                ) : (
                  'Submit Work Request'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-[10px] text-muted-foreground mt-8 uppercase tracking-widest">
          Powered by AIOpsXpert &bull; Secure Public Submission Portal
        </p>
      </div>
    </div>
  );
}
