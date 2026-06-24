'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileUp, Database, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { MappingEditor } from './_components/MappingEditor';

export default function MigrationPage() {
  const [step, setStep] = useState(1);
  const [selectedSource, setSelectedSource] = useState<string | null>(null);

  const sources = [
    { id: 'maintainx', name: 'MaintainX', logo: 'MX', color: 'bg-blue-100 text-blue-600' },
    { id: 'upkeep', name: 'UpKeep', logo: 'UK', color: 'bg-red-100 text-red-600' },
    { id: 'csv', name: 'Custom CSV', logo: 'CSV', color: 'bg-slate-100 text-slate-600' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center">
          <Database className="mr-3 h-8 w-8 text-blue-500" />
          Data Migration Wizard
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Import assets, work orders, and parts from other platforms</p>
      </div>

      {/* Progress Stepper */}
      <div className="flex items-center justify-between max-w-2xl mx-auto mb-12">
        {[1, 2, 3, 4].map((s) => (
          <div key={s} className="flex items-center">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border-2 ${
              step >= s ? 'bg-blue-500 border-blue-500 text-white' : 'border-slate-200 text-slate-400'
            }`}>
              {step > s ? <CheckCircle2 className="h-6 w-6" /> : s}
            </div>
            {s < 4 && <div className={`w-16 h-1 ${step > s ? 'bg-blue-500' : 'bg-slate-200'}`} />}
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(Array.isArray(sources) ? sources : (sources?.data && Array.isArray(sources.data) ? sources.data : [])).map((src) => (
            <Card 
              key={src.id} 
              className={`cursor-pointer transition-all hover:ring-2 hover:ring-blue-500 ${selectedSource === src.id ? 'ring-2 ring-blue-500 bg-blue-50/50' : ''}`}
              onClick={() => setSelectedSource(src.id)}
            >
              <CardContent className="p-8 text-center flex flex-col items-center">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold mb-4 ${src.color}`}>
                  {src.logo}
                </div>
                <h3 className="text-xl font-bold">{src.name}</h3>
                <p className="text-sm text-slate-500 mt-2">Auto-map fields from {src.name} exports</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {step === 2 && (
        <Card className="max-w-3xl mx-auto">
          <CardHeader>
            <CardTitle>Upload Data Export</CardTitle>
            <CardDescription>Upload the CSV or Excel file you exported from {selectedSource}</CardDescription>
          </CardHeader>
          <CardContent className="p-12">
            <div className="border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center flex flex-col items-center bg-slate-50/50">
              <div className="p-4 bg-white rounded-full shadow-sm mb-4">
                <FileUp className="h-8 w-8 text-blue-500" />
              </div>
              <h4 className="font-bold text-lg">Click to upload or drag and drop</h4>
              <p className="text-sm text-slate-500 mt-1">CSV, XLSX or JSON (max 50MB)</p>
              <Button className="mt-6">Select File</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <div className="space-y-6">
          <MappingEditor source={selectedSource || 'MaintainX'} />
        </div>
      )}

      <div className="flex justify-between items-center mt-12 border-t pt-6">
        <Button variant="outline" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1}>
          Back
        </Button>
        <Button onClick={() => setStep(Math.min(4, step + 1))} disabled={step === 1 && !selectedSource}>
          {step === 4 ? 'Start Migration' : 'Continue'}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
