"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Home, ArrowRight } from 'lucide-react';

export default function SubmissionConfirmationPage() {
  const router = useRouter();
  
  return (
    <div className="min-h-screen bg-[#0a0a0b] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-500/10 rounded-full blur-[120px]" />
      
      <div className="w-full max-w-md relative z-10">
        <Card className="glass border-emerald-500/20 overflow-hidden animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="h-2 bg-emerald-500" />
          <CardContent className="pt-12 pb-12 flex flex-col items-center text-center px-8">
            <div className="w-24 h-24 rounded-full bg-emerald-500/10 flex items-center justify-center mb-8 border border-emerald-500/20">
              <CheckCircle2 className="text-emerald-500" size={56} />
            </div>
            
            <h1 className="text-3xl font-bold text-white mb-4 font-heading tracking-tight">Thank You!</h1>
            <p className="text-muted-foreground leading-relaxed mb-8">
              Your maintenance request has been successfully received. 
              Our site supervisor has been notified and will triage your request shortly.
            </p>

            <div className="w-full p-4 rounded-lg bg-white/[0.03] border border-border mb-8">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Tracking Status</span>
                <span className="text-[10px] uppercase font-bold text-emerald-500 tracking-widest">Received</span>
              </div>
              <div className="w-full h-1 bg-background rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full" style={{ width: '25%' }} />
              </div>
              <p className="text-[10px] text-muted-foreground mt-3 italic text-left">
                Keep this window open if you wish to submit another request.
              </p>
            </div>

            <div className="flex flex-col w-full gap-3">
              <Button 
                onClick={() => window.history.back()}
                className="w-full h-12 bg-background hover:bg-white/10 text-white border border-border gap-2"
              >
                Submit Another Request <ArrowRight size={16} />
              </Button>
              <Button 
                variant="ghost"
                onClick={() => router.push('/')}
                className="text-muted-foreground hover:text-white gap-2"
              >
                <Home size={16} /> Exit Portal
              </Button>
            </div>
          </CardContent>
        </Card>
        
        <p className="text-center text-[10px] text-muted-foreground mt-8 uppercase tracking-widest">
          AIOpsXpert &bull; Maintenance Management Systems
        </p>
      </div>
    </div>
  );
}
