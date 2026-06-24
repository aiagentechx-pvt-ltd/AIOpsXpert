"use client";

import React, { useEffect, useState } from 'react';
import { financialClient } from '@/lib/api';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Coins, 
  ArrowUpRight, 
  ArrowDownLeft, 
  RefreshCw,
  MoreHorizontal,
  DollarSign,
  Euro,
  CircleDollarSign
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';
import { paymentClient } from '@/lib/api';

export default function FinancialMasterPage() {
  const [currencies, setCurrencies] = useState<any[]>([]);
  const [summary, setSummary] = useState({ totalSpend: 0, pendingAmount: 0, currency: 'USD', totalPayments: 0 });
  const [loading, setLoading] = useState(true);
  const t = useTranslations();

  useEffect(() => {
    financialClient.listCurrencies()
      .then(data => setCurrencies(Array.isArray(data) ? data : (data as any)?.data ?? []))
      .catch(() => setCurrencies([]));

    fetchSummary();
  }, []);

  const fetchSummary = async () => {
    try {
      const data = await paymentClient.getSummary();
      setSummary(data);
    } catch(e) {
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <ArrowUpRight className="text-emerald-500" size={14} />;
      case 'down': return <ArrowDownLeft className="text-rose-500" size={14} />;
      default: return <RefreshCw className="text-muted-foreground" size={12} />;
    }
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <MasterViewContainer
        title={t('menu.contracts')} // Reusing for financial context if needed or add new key
        onSearch={() => {}}
        onExport={() => {}}
        onAdd={() => {}}
      >
        {(viewMode) => (
          viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Currency</TableHead>
                    <TableHead className="text-foreground">Symbol</TableHead>
                    <TableHead className="text-foreground">Exchange Rate (Base USD)</TableHead>
                    <TableHead className="text-foreground">Trend</TableHead>
                    <TableHead className="text-right text-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(Array.isArray(currencies) ? currencies : (currencies?.data && Array.isArray(currencies.data) ? currencies.data : [])).map((cur) => (
                    <TableRow key={cur.code} className="border-border hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Coins className="text-primary" size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-foreground">{cur.code}</div>
                            <div className="text-[10px] text-muted-foreground">{cur.name}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-foreground font-bold">{cur.symbol}</TableCell>
                      <TableCell className="font-mono text-foreground">{cur.rate.toFixed(2)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-xs">
                          {getTrendIcon(cur.trend)}
                          <span className="capitalize">{cur.trend}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {(Array.isArray(currencies) ? currencies : (currencies?.data && Array.isArray(currencies.data) ? currencies.data : [])).map((cur) => (
                <Card key={cur.code} className="glass border-border hover:border-primary/50 transition-all group relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-2">
                     {getTrendIcon(cur.trend)}
                  </div>
                  <CardHeader className="pb-2">
                    <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                       <CircleDollarSign size={24} />
                    </div>
                    <CardTitle className="text-2xl font-bold font-heading">{cur.code}</CardTitle>
                    <CardDescription className="text-xs uppercase tracking-tighter">{cur.name}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-mono font-bold text-foreground">
                      {cur.symbol} {cur.rate.toFixed(2)}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-2">Last synced: Just now</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        )}
      </MasterViewContainer>
    </div>
  );
}
