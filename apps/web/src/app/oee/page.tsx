'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BarChart2, ChevronRight, TrendingDown, TrendingUp, AlertTriangle } from 'lucide-react';

import { useEffect } from 'react';
import { oeeClient } from '@/lib/api';
import { OeeTrendChart } from '@/components/oee/OeeTrendChart';
import { OeeBenchmarkWidget } from '@/components/oee/OeeBenchmarkWidget';

export default function OEEPage() {
  const router = useRouter();
  const [oeeRecords, setOeeRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOee = async () => {
      try {
        const data = await oeeClient.getOeeSummary();
        setOeeRecords(data);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };

    fetchOee();
  }, []);

  const formatDate = (date: any) => {
    if (!date) return 'N/A';
    return new Date(date).toISOString().split('T')[0];
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <OeeTrendChart assetId="asset-1" />

      <OeeBenchmarkWidget />

      <MasterViewContainer
        title="OEE Tracking"
        onSearch={() => {}}
        hideActions={true}
        customActions={
          <Button onClick={() => router.push('/oee/downtime')} className="btn-premium">
            <AlertTriangle className="mr-2 h-4 w-4" /> Log Downtime
          </Button>
        }
      >
        {(viewMode) =>
          viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Asset Name</TableHead>
                    <TableHead className="text-foreground">Date</TableHead>
                    <TableHead className="text-foreground">Availability</TableHead>
                    <TableHead className="text-foreground">Performance</TableHead>
                    <TableHead className="text-foreground">Quality</TableHead>
                    <TableHead className="text-foreground text-right font-bold">OEE Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {oeeRecords.map((record) => (
                    <TableRow
                      key={record.id}
                      className="border-border hover:bg-muted/30 transition-colors cursor-pointer group"
                      onClick={() => router.push(`/oee/${record.id}`)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                              record.oee < 60 ? 'bg-rose-500/10 text-rose-500' : 'bg-primary/10 text-primary'
                            }`}
                          >
                            <BarChart2 size={18} />
                          </div>
                          <div className="font-bold text-foreground">{record.assetId}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-medium">{formatDate(record.date)}</TableCell>
                      <TableCell className="text-xs font-mono">{record.availability}%</TableCell>
                      <TableCell className="text-xs font-mono">{record.performance}%</TableCell>
                      <TableCell className="text-xs font-mono">{record.quality}%</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <TrendingUp size={14} className="text-emerald-500" />
                          <span
                            className={`font-bold ${record.oee < 60 ? 'text-rose-500' : record.oee > 80 ? 'text-emerald-500' : 'text-amber-500'}`}
                          >
                            {record.oee}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {oeeRecords.map((record) => (
                <Card
                  key={record.id}
                  className={`glass border-border transition-all group overflow-hidden ${record.status === 'critical' ? 'hover:border-rose-500/50 border-rose-500/20' : 'hover:border-primary/50'}`}
                >
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${record.oee < 60 ? 'bg-rose-500/10 text-rose-500' : 'bg-muted text-foreground group-hover:bg-primary group-hover:text-primary-foreground'}`}
                      >
                        <BarChart2 size={20} />
                      </div>
                      <div className="flex items-center gap-2">
                        <TrendingUp size={16} className="text-emerald-500" />
                        <span
                          className={`text-2xl font-bold font-heading ${record.oee < 60 ? 'text-rose-500' : record.oee > 80 ? 'text-emerald-500' : 'text-amber-500'}`}
                        >
                          {record.oee}%
                        </span>
                      </div>
                    </div>
                    <div className="mt-4">
                      <CardTitle className="text-lg font-bold font-heading line-clamp-1">{record.assetId}</CardTitle>
                      <CardDescription className="text-[10px] uppercase tracking-tighter mt-1">
                        Date: {formatDate(record.date)}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 py-3 border-y border-border/50 text-center">
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Avail</p>
                        <p className="text-xs font-bold font-mono">{record.availability}%</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Perf</p>
                        <p className="text-xs font-bold font-mono">{record.performance}%</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground mb-1">Qual</p>
                        <p className="text-xs font-bold font-mono">{record.quality}%</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-8 text-[10px] uppercase font-bold ${record.status === 'critical' ? 'text-rose-500 hover:text-rose-500 hover:bg-rose-500/10' : 'text-primary hover:text-primary hover:bg-primary/10'}`}
                        onClick={() => router.push(`/oee/${record.id}`)}
                      >
                        View Details <ChevronRight size={14} className="ml-1" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        }
      </MasterViewContainer>
    </div>
  );
}
