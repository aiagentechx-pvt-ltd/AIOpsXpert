"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { reportClient } from '@/lib/api';
import { 
  Plus, 
  Save, 
  Trash2, 
  Move, 
  Layout, 
  BarChart3, 
  PieChart, 
  TrendingUp, 
  Layers,
  ChevronLeft,
  Activity,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function DashboardBuilderPage() {
  const router = useRouter();
  const [name, setName] = useState('New Custom Dashboard');
  const [widgets, setWidgets] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const widgetTemplates = [
    { type: 'metric', metric: 'MTTR', name: 'Mean Time To Repair', icon: TrendingUp, color: 'text-rose-400' },
    { type: 'metric', metric: 'MTBF', name: 'Mean Time Between Failures', icon: BarChart3, color: 'text-blue-400' },
    { type: 'metric', metric: 'PM_COMPLIANCE', name: 'PM Compliance %', icon: PieChart, color: 'text-emerald-400' },
    { type: 'chart', metric: 'WO_TREND', name: 'Work Order Trend', icon: Activity, color: 'text-amber-400' },
  ];

  const addWidget = (template: any) => {
    setWidgets([...widgets, { 
      id: Math.random().toString(36).substr(2, 9),
      ...template,
      x: 0, y: 0, w: 1, h: 1 
    }]);
  };

  const removeWidget = (id: string) => {
    setWidgets((Array.isArray(widgets) ? widgets : (widgets?.data && Array.isArray(widgets.data) ? widgets.data : [])).filter(w => w.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await reportClient.createDefinition({
        name,
        type: 'custom',
        config: { widgets },
        isShared: true,
      });
      router.push('/reports');
    } catch (error) {
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-[calc(100vh-100px)] flex flex-col gap-6 animate-in fade-in duration-500">
      {/* Builder Header */}
      <div className="flex items-center justify-between glass p-4 rounded-2xl border-border shadow-2xl">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="text-muted-foreground hover:text-white">
            <ChevronLeft size={20} />
          </Button>
          <div className="h-6 w-[1px] bg-white/10"></div>
          <Input 
            value={name} 
            onChange={(e) => setName(e.target.value)}
            className="bg-transparent border-none text-xl font-bold text-white focus-visible:ring-0 w-80 p-0"
            placeholder="Dashboard Name"
          />
        </div>
        <div className="flex items-center gap-3">
          <Button variant="ghost" className="text-muted-foreground hover:text-white font-bold text-xs uppercase tracking-widest">Preview</Button>
          <Button 
            className="btn-premium px-8 h-12 shadow-lg shadow-primary/20 rounded-xl" 
            onClick={handleSave}
            disabled={saving || widgets.length === 0}
          >
            <Save className="mr-2 h-5 w-5" /> {saving ? 'Saving...' : 'Save Dashboard'}
          </Button>
        </div>
      </div>

      <div className="flex-1 flex gap-6 overflow-hidden">
        {/* Widget Sidebar */}
        <div className="w-80 glass border-border rounded-[2rem] p-8 flex flex-col gap-8 overflow-y-auto">
          <div>
            <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] mb-8 flex items-center gap-2">
              <Layers size={14} className="text-primary" /> Widget Palette
            </h3>
            <div className="space-y-6">
              {(Array.isArray(widgetTemplates) ? widgetTemplates : (widgetTemplates?.data && Array.isArray(widgetTemplates.data) ? widgetTemplates.data : [])).map((template, idx) => (
                <div 
                  key={idx}
                  onClick={() => addWidget(template)}
                  className="group glass border-border hover:border-primary/50 p-5 rounded-2xl cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] relative overflow-hidden"
                >
                  <div className="absolute -right-4 -top-4 w-16 h-16 bg-background rounded-full blur-xl group-hover:bg-primary/10 transition-all"></div>
                  <div className="flex items-center gap-4 relative z-10">
                    <div className={`p-3 rounded-xl bg-background border border-border ${template.color} group-hover:bg-primary/10 group-hover:text-primary transition-colors`}>
                      <template.icon size={24} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">{template.name}</h4>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">{template.type}</p>
                    </div>
                    <div className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity">
                       <Plus size={18} className="text-primary" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-auto space-y-4">
             <div className="p-6 rounded-2xl bg-primary/5 border border-primary/10 text-center relative overflow-hidden">
                <div className="absolute top-0 right-0 p-2 opacity-20">
                  <Layout size={40} />
                </div>
                <h5 className="text-[10px] font-bold text-primary uppercase tracking-widest mb-2 relative z-10">Smart Layout</h5>
                <p className="text-[11px] text-primary/80 font-medium leading-relaxed relative z-10">
                  Click widgets to populate your workspace. Use the viewer to analyze deep trends and export insights.
                </p>
             </div>
          </div>
        </div>

        {/* Canvas Area */}
        <div className="flex-1 glass border-border rounded-[2rem] p-10 overflow-y-auto relative bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px]">
          {widgets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-32 h-32 rounded-[2.5rem] border-2 border-dashed border-border flex items-center justify-center text-white/5 mb-8 animate-pulse">
                <Layout size={64} />
              </div>
              <h3 className="text-3xl font-bold text-white/20 font-heading">Designer Workspace</h3>
              <p className="text-muted-foreground text-base max-w-sm mt-4 leading-relaxed">
                Your canvas is awaiting inspiration. Select metrics from the left to build a powerful decision cockpit.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
              {(Array.isArray(widgets) ? widgets : (widgets?.data && Array.isArray(widgets.data) ? widgets.data : [])).map((widget) => (
                <Card key={widget.id} className="glass border-border relative group animate-in zoom-in duration-500 shadow-xl">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => removeWidget(widget.id)}
                    className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-rose-400 hover:bg-rose-400/10 h-8 w-8 rounded-full"
                  >
                    <Trash2 size={16} />
                  </Button>
                  <CardHeader className="p-6">
                    <div className="flex items-center gap-4">
                      <div className={`p-3 rounded-xl bg-background border border-border ${widget.color} group-hover:bg-white/10 transition-colors`}>
                        <widget.icon size={20} />
                      </div>
                      <CardTitle className="text-base font-bold text-white truncate font-heading">{widget.name}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="px-6 pb-8 pt-2">
                    <div className="h-40 rounded-2xl bg-black/40 border border-border flex flex-col items-center justify-center gap-4 group-hover:bg-black/60 transition-all relative overflow-hidden">
                      <div className="flex gap-1 items-end h-12">
                        {[40, 70, 45, 90, 65, 80, 50].map((h, i) => (
                          <div key={i} className="w-2 bg-primary/20 rounded-t-sm" style={{ height: `${h}%` }}></div>
                        ))}
                      </div>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold flex items-center gap-2 relative z-10">
                        <Activity size={14} className="text-primary animate-pulse" /> Dynamic Analytics Staging
                      </span>
                      <div className="absolute inset-0 bg-gradient-to-t from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
