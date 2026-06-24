'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertTriangle,
  ShieldCheck,
  ClipboardList,
  FileWarning,
  Plus,
  CheckCircle,
  Clock,
  AlertCircle,
} from 'lucide-react';

const SEVERITY_COLORS: Record<string, string> = {
  minor: 'bg-blue-100 text-blue-700',
  moderate: 'bg-amber-100 text-amber-700',
  major: 'bg-orange-100 text-orange-700',
  critical: 'bg-red-100 text-red-700',
  fatality: 'bg-red-900 text-foreground',
};

const STATUS_COLORS: Record<string, string> = {
  reported: 'bg-slate-100 text-slate-700',
  investigating: 'bg-amber-100 text-amber-700',
  action_taken: 'bg-blue-100 text-blue-700',
  closed: 'bg-green-100 text-green-700',
};

// Sample data — replace with API calls once backend is deployed
const sampleIncidents = [
  { id: '1', title: 'Hydraulic leak near press #3', severity: 'moderate', status: 'investigating', incidentAt: '2026-05-24T09:15:00Z', locationDescription: 'Production Line B' },
  { id: '2', title: 'Worker slip near loading dock', severity: 'minor', status: 'closed', incidentAt: '2026-05-22T14:30:00Z', locationDescription: 'Warehouse A' },
];

const sampleNearMisses = [
  { id: '1', description: 'Forklift passed within 1m of pedestrian zone without alarm', category: 'unsafe_act', incidentAt: '2026-05-25T11:00:00Z', immediateAction: 'Operator reminded of traffic lanes. Temporary barriers placed.' },
  { id: '2', description: 'Pressure relief valve triggered on boiler #2 unexpectedly', category: 'equipment_failure', incidentAt: '2026-05-23T08:45:00Z', immediateAction: 'Boiler shut down for inspection. Maintenance WO raised.' },
  { id: '3', description: 'Chemical drum storage shelving showing fatigue cracks', category: 'hazardous_condition', incidentAt: '2026-05-21T16:00:00Z', immediateAction: 'Drums relocated. Shelving condemned and removed.' },
];

const sampleJsas = [
  { id: '1', title: 'JSA — Compressor overhaul Work Order #WO-1042', status: 'approved', linkedWorkOrderId: 'WO-1042', createdAt: '2026-05-25T07:00:00Z' },
  { id: '2', title: 'JSA — Electrical panel replacement Line C', status: 'draft', linkedWorkOrderId: null, createdAt: '2026-05-24T14:00:00Z' },
];

const sampleChecklists = [
  { id: '1', title: 'Factory Act §21 — Fencing of Machinery (May 2026)', status: 'completed', factoryActSection: '§21', scheduledAt: '2026-05-20T09:00:00Z' },
  { id: '2', title: 'Monthly Fire Extinguisher Inspection', status: 'overdue', factoryActSection: null, scheduledAt: '2026-05-15T09:00:00Z' },
  { id: '3', title: 'PESO Quarterly LPG Storage Inspection', status: 'pending', factoryActSection: 'PESO Q2', scheduledAt: '2026-06-01T09:00:00Z' },
];

export default function EhsPage() {
  const [activeTab, setActiveTab] = useState('incidents');

  const openIncidents = sampleIncidents.filter(i => i.status !== 'closed').length;
  const overdueChecklists = sampleChecklists.filter(c => c.status === 'overdue').length;
  const pendingJsaApprovals = sampleJsas.filter(j => j.status === 'draft').length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground dark:text-slate-100 flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-green-600" />
            Environment, Health & Safety
          </h1>
          <p className="text-muted-foreground dark:text-muted-foreground mt-1">
            Incident reporting, near-miss tracking, Job Safety Analysis, and Factory Act compliance
          </p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700 text-foreground gap-2">
          <Plus className="h-4 w-4" />
          Report Incident
        </Button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Open Incidents</p>
                <p className="text-3xl font-bold text-red-600">{openIncidents}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-400" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Near-Misses (MTD)</p>
                <p className="text-3xl font-bold text-amber-600">{sampleNearMisses.length}</p>
              </div>
              <FileWarning className="h-8 w-8 text-amber-400" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">JSAs Pending Approval</p>
                <p className="text-3xl font-bold text-blue-600">{pendingJsaApprovals}</p>
              </div>
              <ClipboardList className="h-8 w-8 text-blue-400" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-orange-500">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Overdue Checklists</p>
                <p className="text-3xl font-bold text-orange-600">{overdueChecklists}</p>
              </div>
              <Clock className="h-8 w-8 text-orange-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid grid-cols-4 w-full max-w-2xl">
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="near-misses">Near Misses</TabsTrigger>
          <TabsTrigger value="jsa">JSA</TabsTrigger>
          <TabsTrigger value="checklists">Checklists</TabsTrigger>
        </TabsList>

        {/* Incidents Tab */}
        <TabsContent value="incidents" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Incident Reports</CardTitle>
                <CardDescription>All workplace safety incidents requiring investigation</CardDescription>
              </div>
              <Button variant="outline" size="sm" className="gap-1">
                <Plus className="h-4 w-4" /> Report
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {sampleIncidents.map(incident => (
                  <div key={incident.id} className="flex items-start justify-between p-4 border rounded-xl bg-slate-50 dark:bg-background/50">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-foreground dark:text-slate-100">{incident.title}</p>
                        <p className="text-sm text-muted-foreground">{incident.locationDescription} · {new Date(incident.incidentAt).toLocaleDateString('en-IN')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${SEVERITY_COLORS[incident.severity]}`}>
                        {incident.severity}
                      </span>
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_COLORS[incident.status]}`}>
                        {incident.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Near Misses Tab */}
        <TabsContent value="near-misses" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Near-Miss Reports</CardTitle>
                <CardDescription>Hazardous events that did not result in injury — early warning signals</CardDescription>
              </div>
              <Button variant="outline" size="sm" className="gap-1">
                <Plus className="h-4 w-4" /> Report Near-Miss
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {sampleNearMisses.map(nm => (
                  <div key={nm.id} className="p-4 border rounded-xl bg-slate-50 dark:bg-background/50 space-y-2">
                    <div className="flex items-start justify-between">
                      <p className="font-semibold text-foreground dark:text-slate-100 text-sm">{nm.description}</p>
                      <Badge variant="outline" className="text-xs flex-shrink-0 ml-2">
                        {nm.category.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium">Immediate action:</span> {nm.immediateAction}
                    </p>
                    <p className="text-xs text-muted-foreground">{new Date(nm.incidentAt).toLocaleString('en-IN')}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* JSA Tab */}
        <TabsContent value="jsa" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Job Safety Analyses</CardTitle>
                <CardDescription>Pre-task risk assessments for high-risk maintenance work. Auto-created for critical WOs.</CardDescription>
              </div>
              <Button variant="outline" size="sm" className="gap-1">
                <Plus className="h-4 w-4" /> New JSA
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {sampleJsas.map(jsa => (
                  <div key={jsa.id} className="flex items-center justify-between p-4 border rounded-xl bg-slate-50 dark:bg-background/50">
                    <div>
                      <p className="font-semibold text-foreground dark:text-slate-100 text-sm">{jsa.title}</p>
                      {jsa.linkedWorkOrderId && (
                        <p className="text-xs text-muted-foreground">Linked WO: {jsa.linkedWorkOrderId}</p>
                      )}
                      <p className="text-xs text-muted-foreground">{new Date(jsa.createdAt).toLocaleDateString('en-IN')}</p>
                    </div>
                    <Badge variant={jsa.status === 'approved' ? 'default' : 'secondary'} className={jsa.status === 'approved' ? 'bg-green-600' : ''}>
                      {jsa.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Checklists Tab */}
        <TabsContent value="checklists" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Safety Checklists</CardTitle>
                <CardDescription>Factory Act, PESO, and CPCB scheduled inspections</CardDescription>
              </div>
              <Button variant="outline" size="sm" className="gap-1">
                <Plus className="h-4 w-4" /> New Checklist
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {sampleChecklists.map(cl => (
                  <div key={cl.id} className="flex items-center justify-between p-4 border rounded-xl bg-slate-50 dark:bg-background/50">
                    <div className="flex items-center gap-3">
                      {cl.status === 'completed' ? (
                        <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                      ) : cl.status === 'overdue' ? (
                        <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
                      ) : (
                        <Clock className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold text-foreground dark:text-slate-100 text-sm">{cl.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {cl.factoryActSection && <span className="mr-2 font-medium text-blue-600">{cl.factoryActSection}</span>}
                          Scheduled: {cl.scheduledAt ? new Date(cl.scheduledAt).toLocaleDateString('en-IN') : '—'}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={cl.status === 'completed' ? 'default' : 'secondary'}
                      className={
                        cl.status === 'completed' ? 'bg-green-600' :
                        cl.status === 'overdue' ? 'bg-red-600 text-foreground' : ''
                      }
                    >
                      {cl.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
