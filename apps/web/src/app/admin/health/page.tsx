"use client";

import React, { useEffect, useState } from 'react';
import { adminClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ShieldAlert, ShieldCheck, HeartPulse, Activity } from 'lucide-react';
import { MasterViewContainer } from '@/components/MasterViewContainer';

export default function AdminHealthDashboard() {
  const [healthScores, setHealthScores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHealthScores();
  }, []);

  const fetchHealthScores = async () => {
    try {
      const data = await adminClient.getHealthScores();
      setHealthScores(data || []);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'healthy':
        return <Badge className="bg-emerald-500/10 text-emerald-500 border-none"><ShieldCheck size={14} className="mr-1" /> Healthy</Badge>;
      case 'at_risk':
        return <Badge className="bg-amber-500/10 text-amber-500 border-none"><Activity size={14} className="mr-1" /> At Risk</Badge>;
      case 'churned':
        return <Badge className="bg-rose-500/10 text-rose-500 border-none"><ShieldAlert size={14} className="mr-1" /> Churned</Badge>;
      default:
        return <Badge className="bg-slate-500/10 text-muted-foreground border-none">{status}</Badge>;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-500';
    if (score >= 50) return 'text-amber-500';
    return 'text-rose-500';
  };

  return (
    <div className="page-container">
      <MasterViewContainer
        title="Tenant Health Overview"
        onSearch={() => {}}
        hideActions
      >
        {() => (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="glass border-border bg-black/20">
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-lg font-heading text-foreground">System Pulse</CardTitle>
                  <HeartPulse className="text-rose-500" size={24} />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-foreground mb-1">
                    {(Array.isArray(healthScores) ? healthScores : (healthScores?.data && Array.isArray(healthScores.data) ? healthScores.data : [])).filter(h => h.status === 'healthy').length}
                  </div>
                  <p className="text-sm text-muted-foreground">Healthy Tenants</p>
                </CardContent>
              </Card>
            </div>

            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-white/[0.02]">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Tenant ID</TableHead>
                    <TableHead className="text-foreground">DAU / WAU</TableHead>
                    <TableHead className="text-foreground">Assets</TableHead>
                    <TableHead className="text-foreground">PM Compliance</TableHead>
                    <TableHead className="text-foreground">Health Score</TableHead>
                    <TableHead className="text-foreground">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading health data...</TableCell>
                    </TableRow>
                  ) : healthScores.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No tenant data available</TableCell>
                    </TableRow>
                  ) : (
                    (Array.isArray(healthScores) ? healthScores : (healthScores?.data && Array.isArray(healthScores.data) ? healthScores.data : [])).map((h) => (
                      <TableRow key={h.id} className="border-border hover:bg-white/[0.02]">
                        <TableCell className="font-medium text-foreground">{h.tenantId}</TableCell>
                        <TableCell>
                          <div className="flex items-baseline gap-2">
                            <span className="text-foreground font-bold">{h.dau}</span>
                            <span className="text-xs text-muted-foreground">/ {h.wau}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{h.totalAssets}</TableCell>
                        <TableCell>
                          <span className={h.pmCompliance >= 80 ? 'text-emerald-500' : h.pmCompliance >= 50 ? 'text-amber-500' : 'text-rose-500'}>
                            {h.pmCompliance}%
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className={`text-lg font-bold ${getScoreColor(h.healthScore)}`}>
                            {h.healthScore}
                          </span>
                        </TableCell>
                        <TableCell>{getStatusBadge(h.status)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </MasterViewContainer>
    </div>
  );
}
