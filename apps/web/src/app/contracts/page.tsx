'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MoreHorizontal,
  FileText,
  Calendar,
  DollarSign,
  UserCheck,
  ShieldCheck,
  AlertTriangle,
  Clock,
  RefreshCw,
  ChevronRight,
  X,
} from 'lucide-react';
import { procurementClient, contractCreditClient } from '@/lib/api';
import { ContractModal } from '@/components/contracts/ContractModal';

function getDaysUntilExpiry(endDate: string | Date): number {
  const end = new Date(endDate);
  const now = new Date();
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function computeContractStatus(contract: any): string {
  if (!contract.isActive) return 'inactive';
  const daysLeft = getDaysUntilExpiry(contract.endDate);
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= 30) return 'expiring_soon';
  return 'active';
}

function formatContractType(type: string): string {
  const map: Record<string, string> = {
    warranty: 'Warranty',
    amc: 'AMC',
    extended_warranty: 'Extended Warranty',
    insurance: 'Insurance',
    rental_service: 'Rental Service',
  };
  return map[type] || type;
}

function formatCoverage(coverage: string): string {
  const map: Record<string, string> = {
    full: 'Full Coverage',
    parts_only: 'Parts Only',
    labor_only: 'Labor Only',
    parts_and_labor: 'Parts & Labor',
  };
  return map[coverage] || coverage;
}

/** The API sends `null` for a contract without a currency. */
function formatCurrency(amount: number | undefined, currency?: string | null): string {
  if (!amount) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function ContractsPage() {
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<any>(null);
  const [selectedContract, setSelectedContract] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [credits, setCredits] = useState<any[]>([]);
  const [creditsLoading, setCreditsLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await procurementClient.listContracts();
      setContracts((res as any)?.data ?? res ?? []);
    } catch (err: any) {
      setError(err.message || 'Failed to load contracts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadCredits = useCallback(async (contractId: string) => {
    setCreditsLoading(true);
    try {
      const res = await contractCreditClient.listByContract(contractId);
      setCredits((res as any)?.data ?? res ?? []);
    } catch {
      setCredits([]);
    } finally {
      setCreditsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedContract?.id) loadCredits(selectedContract.id);
    else setCredits([]);
  }, [selectedContract?.id, loadCredits]);

  const filteredContracts = useMemo(() => {
    if (!searchTerm) return contracts;
    const term = searchTerm.toLowerCase();
    return contracts.filter(
      (c) =>
        c.contractNumber?.toLowerCase().includes(term) ||
        formatContractType(c.contractType)?.toLowerCase().includes(term) ||
        c.vendorId?.toLowerCase().includes(term),
    );
  }, [contracts, searchTerm]);

  // Metrics computed from live data
  const metrics = useMemo(() => {
    const active = contracts.filter((c) => computeContractStatus(c) === 'active').length;
    const expiringSoon = contracts.filter((c) => computeContractStatus(c) === 'expiring_soon').length;
    const expired = contracts.filter((c) => computeContractStatus(c) === 'expired').length;
    const totalValue = contracts.reduce((sum, c) => sum + (c.costPerPeriod || 0), 0);
    return { active, expiringSoon, expired, totalValue, total: contracts.length };
  }, [contracts]);

  const getStatusBadge = (contract: any) => {
    const status = computeContractStatus(contract);
    switch (status) {
      case 'active':
        return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Active</Badge>;
      case 'expiring_soon':
        return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20">Expiring Soon</Badge>;
      case 'expired':
        return <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20">Expired</Badge>;
      case 'inactive':
        return <Badge className="bg-zinc-500/10 text-zinc-400 border-zinc-500/20">Inactive</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getTypeBadge = (type: string) => {
    const colorMap: Record<string, string> = {
      warranty: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      amc: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
      extended_warranty: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
      insurance: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      rental_service: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    };
    return (
      <Badge className={colorMap[type] || 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'}>{formatContractType(type)}</Badge>
    );
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="bg-card border-border animate-pulse">
              <CardHeader className="pb-2">
                <div className="h-3 w-24 bg-white/10 rounded" />
              </CardHeader>
              <CardContent>
                <div className="h-7 w-20 bg-white/10 rounded mt-2" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="bg-card border-border rounded-lg p-8">
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex gap-4 animate-pulse">
                <div className="h-10 w-10 rounded bg-background" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 bg-background rounded" />
                  <div className="h-3 w-32 bg-background rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="bg-card border-border bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
              Total Contracts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{metrics.total}</div>
            <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
              <FileText size={12} /> All service agreements
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
              Active Contracts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-500">{metrics.active}</div>
            <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
              <ShieldCheck size={12} /> Coverage in effect
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Expiring Soon</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${metrics.expiringSoon > 0 ? 'text-amber-500' : 'text-zinc-500'}`}>
              {metrics.expiringSoon}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
              <AlertTriangle size={12} /> Within 30 days
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
              Total Annual Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-white">{formatCurrency(metrics.totalValue)}</div>
            <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
              <DollarSign size={12} /> Per-period costs
            </p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="bg-rose-500/10 text-rose-500 p-4 rounded-lg text-sm mb-6 border border-rose-500/20 flex items-center gap-2">
          <AlertTriangle size={16} />
          {error}
          <Button variant="ghost" size="sm" onClick={loadData} className="ml-auto text-rose-400 hover:text-rose-300">
            <RefreshCw size={14} className="mr-1" /> Retry
          </Button>
        </div>
      )}

      <MasterViewContainer
        title="Contract Management"
        onSearch={(term) => setSearchTerm(term)}
        onExport={() => {}}
        onAdd={() => {
          setEditingContract(null);
          setIsModalOpen(true);
        }}
      >
        {(viewMode) =>
          filteredContracts.length === 0 && !loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 rounded-2xl bg-background flex items-center justify-center mb-4 border border-border">
                <FileText size={28} className="text-muted-foreground" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2 font-heading">No Contracts Found</h3>
              <p className="text-sm text-muted-foreground max-w-md mb-6">
                {searchTerm ? 'No contracts match your search criteria.' : 'Get started by creating your first service contract.'}
              </p>
              {!searchTerm && (
                <Button
                  onClick={() => {
                    setEditingContract(null);
                    setIsModalOpen(true);
                  }}
                  className="btn-premium"
                >
                  Create First Contract
                </Button>
              )}
            </div>
          ) : viewMode === 'table' ? (
            <div className="table-wrapper bg-card border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-white/[0.02]">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-white">Contract</TableHead>
                    <TableHead className="text-white">Type</TableHead>
                    <TableHead className="text-white">Coverage</TableHead>
                    <TableHead className="text-white">Value</TableHead>
                    <TableHead className="text-white">Status</TableHead>
                    <TableHead className="text-white">Expiry</TableHead>
                    <TableHead className="text-right text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredContracts.map((contract) => {
                    const daysLeft = getDaysUntilExpiry(contract.endDate);
                    return (
                      <TableRow
                        key={contract.id}
                        className="border-border table-row-hover cursor-pointer"
                        onClick={() => setSelectedContract(contract)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded bg-primary/10 text-primary">
                              <FileText size={18} />
                            </div>
                            <div>
                              <div className="text-white font-medium">{contract.contractNumber}</div>
                              <div className="text-[10px] text-muted-foreground uppercase tracking-widest">
                                {contract.vendorId ? `Vendor: ${contract.vendorId.substring(0, 8)}…` : 'No vendor'}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{getTypeBadge(contract.contractType)}</TableCell>
                        <TableCell className="text-sm">{formatCoverage(contract.coverageType)}</TableCell>
                        <TableCell className="text-sm font-semibold text-white">
                          {formatCurrency(contract.costPerPeriod, contract.currencyCode)}
                          <span className="text-[10px] text-muted-foreground ml-1">/{contract.costPeriod || 'yr'}</span>
                        </TableCell>
                        <TableCell>{getStatusBadge(contract)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-xs">
                            <Calendar size={12} className="text-muted-foreground" />
                            <span
                              className={
                                daysLeft <= 30 && daysLeft >= 0
                                  ? 'text-amber-400 font-medium'
                                  : daysLeft < 0
                                    ? 'text-rose-400'
                                    : 'text-muted-foreground'
                              }
                            >
                              {new Date(contract.endDate).toLocaleDateString()}
                            </span>
                            {daysLeft >= 0 && daysLeft <= 90 && (
                              <span className="text-[10px] text-muted-foreground">({daysLeft}d left)</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="hover:bg-white/10 text-muted-foreground"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingContract(contract);
                              setIsModalOpen(true);
                            }}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4 duration-500">
              {filteredContracts.map((contract) => {
                const daysLeft = getDaysUntilExpiry(contract.endDate);
                const status = computeContractStatus(contract);
                return (
                  <Card
                    key={contract.id}
                    className="bg-card border-border hover:border-primary/50 transition-all group overflow-hidden cursor-pointer"
                    onClick={() => setSelectedContract(contract)}
                  >
                    <CardHeader className="pb-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="p-2 rounded bg-background border border-border group-hover:bg-primary/10 group-hover:border-primary/30 transition-colors">
                          <ShieldCheck className="text-primary" size={24} />
                        </div>
                        {getStatusBadge(contract)}
                      </div>
                      <CardTitle className="text-lg font-bold text-white font-heading">{contract.contractNumber}</CardTitle>
                      <div className="flex items-center gap-2 mt-1">{getTypeBadge(contract.contractType)}</div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-background p-3 rounded-lg border border-border">
                          <p className="text-[10px] text-muted-foreground uppercase mb-1">Contract Value</p>
                          <p className="text-sm font-bold text-white">
                            {formatCurrency(contract.costPerPeriod, contract.currencyCode)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">per {contract.costPeriod || 'period'}</p>
                        </div>
                        <div className="bg-background p-3 rounded-lg border border-border">
                          <p className="text-[10px] text-muted-foreground uppercase mb-1">Expires</p>
                          <p className="text-sm font-bold text-white">{new Date(contract.endDate).toLocaleDateString()}</p>
                          {daysLeft >= 0 ? (
                            <p className={`text-[10px] ${daysLeft <= 30 ? 'text-amber-400' : 'text-muted-foreground'}`}>
                              {daysLeft} days remaining
                            </p>
                          ) : (
                            <p className="text-[10px] text-rose-400">{Math.abs(daysLeft)} days overdue</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <UserCheck size={12} />
                          {formatCoverage(contract.coverageType)}
                        </span>
                        {contract.autoRenew && (
                          <span className="flex items-center gap-1 text-emerald-400">
                            <RefreshCw size={12} />
                            Auto-renew
                          </span>
                        )}
                      </div>
                    </CardContent>
                    <CardFooter className="pt-4 border-t border-border flex gap-2">
                      <Button
                        variant="outline"
                        className="flex-1 bg-card text-white text-xs h-9 hover:border-primary/50"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedContract(contract);
                        }}
                      >
                        View Details
                      </Button>
                      <Button
                        className="flex-1 btn-premium text-xs h-9"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingContract(contract);
                          setIsModalOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )
        }
      </MasterViewContainer>

      {/* Contract Detail Slide-Out Panel */}
      {selectedContract && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedContract(null)} />
          <div className="relative w-full max-w-lg bg-zinc-900/95 border-l border-border shadow-2xl animate-in slide-in-from-right-5 duration-300 overflow-y-auto">
            <div className="p-6 space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white font-heading">{selectedContract.contractNumber}</h2>
                  <div className="flex items-center gap-2 mt-2">
                    {getTypeBadge(selectedContract.contractType)}
                    {getStatusBadge(selectedContract)}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedContract(null)}
                  className="text-muted-foreground hover:text-white"
                >
                  <X size={20} />
                </Button>
              </div>

              {/* Key Details */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-background p-4 rounded-lg border border-border">
                  <p className="text-[10px] text-muted-foreground uppercase mb-1 tracking-widest">Coverage</p>
                  <p className="text-sm font-bold text-white">{formatCoverage(selectedContract.coverageType)}</p>
                </div>
                <div className="bg-background p-4 rounded-lg border border-border">
                  <p className="text-[10px] text-muted-foreground uppercase mb-1 tracking-widest">Cost</p>
                  <p className="text-sm font-bold text-white">
                    {formatCurrency(selectedContract.costPerPeriod, selectedContract.currencyCode)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">per {selectedContract.costPeriod || 'period'}</p>
                </div>
              </div>

              {/* Timeline */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white uppercase tracking-widest">Contract Timeline</h3>
                <div className="bg-background p-4 rounded-lg border border-border space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Start Date</span>
                    <span className="text-sm text-white font-medium">
                      {new Date(selectedContract.startDate).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">End Date</span>
                    <span className="text-sm text-white font-medium">
                      {new Date(selectedContract.endDate).toLocaleDateString()}
                    </span>
                  </div>
                  {(() => {
                    const daysLeft = getDaysUntilExpiry(selectedContract.endDate);
                    const totalDays = Math.ceil(
                      (new Date(selectedContract.endDate).getTime() - new Date(selectedContract.startDate).getTime()) /
                        (1000 * 60 * 60 * 24),
                    );
                    const progress = Math.max(0, Math.min(100, ((totalDays - daysLeft) / totalDays) * 100));
                    return (
                      <>
                        <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${progress > 90 ? 'bg-rose-500' : progress > 70 ? 'bg-amber-500' : 'bg-primary'}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <p className="text-[10px] text-muted-foreground text-right">
                          {daysLeft >= 0 ? `${daysLeft} days remaining` : `${Math.abs(daysLeft)} days past expiry`}
                        </p>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* SLA Terms */}
              {(selectedContract.responseSlaMinutes || selectedContract.resolutionSlaMinutes) && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest">SLA Terms</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-background p-4 rounded-lg border border-border">
                      <div className="flex items-center gap-2 mb-2">
                        <Clock size={14} className="text-primary" />
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Response Time</p>
                      </div>
                      <p className="text-lg font-bold text-white">
                        {selectedContract.responseSlaMinutes
                          ? `${Math.floor(selectedContract.responseSlaMinutes / 60)}h ${selectedContract.responseSlaMinutes % 60}m`
                          : '—'}
                      </p>
                    </div>
                    <div className="bg-background p-4 rounded-lg border border-border">
                      <div className="flex items-center gap-2 mb-2">
                        <Clock size={14} className="text-emerald-400" />
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Resolution Time</p>
                      </div>
                      <p className="text-lg font-bold text-white">
                        {selectedContract.resolutionSlaMinutes
                          ? `${Math.floor(selectedContract.resolutionSlaMinutes / 60)}h`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Settings */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white uppercase tracking-widest">Settings</h3>
                <div className="bg-background p-4 rounded-lg border border-border space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Auto-Renew</span>
                    <Badge
                      className={
                        selectedContract.autoRenew ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-500/10 text-zinc-400'
                      }
                    >
                      {selectedContract.autoRenew ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </div>
                  {selectedContract.renewalReminderDays > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Renewal Reminder</span>
                      <span className="text-sm text-white">{selectedContract.renewalReminderDays} days before</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Currency</span>
                    <span className="text-sm text-white">{selectedContract.currencyCode || 'USD'}</span>
                  </div>
                </div>
              </div>

              {/* SLA Credits Ledger */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest">SLA Credits</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => loadCredits(selectedContract.id)}
                    className="text-muted-foreground hover:text-white h-7 text-xs"
                  >
                    <RefreshCw size={12} className="mr-1" /> Refresh
                  </Button>
                </div>
                {creditsLoading ? (
                  <div className="space-y-2">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="h-12 bg-background rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : credits.length === 0 ? (
                  <div className="bg-background p-4 rounded-lg border border-border text-center">
                    <p className="text-xs text-muted-foreground">No credits earned yet</p>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Credits appear automatically when vendor SLA is breached
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {credits.map((credit: any) => {
                      const statusColor: Record<string, string> = {
                        earned: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
                        claimed: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
                        applied_to_invoice: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
                        disputed: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
                        void: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
                      };
                      return (
                        <div
                          key={credit.id}
                          className="bg-background p-3 rounded-lg border border-border flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white">
                                {credit.currencyCode}{' '}
                                {Number(credit.creditAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </span>
                              <Badge className={`text-[10px] ${statusColor[credit.status] ?? 'bg-zinc-500/10 text-zinc-400'}`}>
                                {credit.status}
                              </Badge>
                            </div>
                            <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                              {credit.breachMinutes}m breach · {new Date(credit.breachStartedAt).toLocaleDateString()}
                            </p>
                          </div>
                          {credit.status === 'earned' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="shrink-0 h-7 text-xs bg-card text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
                              onClick={async () => {
                                try {
                                  await contractCreditClient.claim(credit.id, 'web-user');
                                  loadCredits(selectedContract.id);
                                } catch (e: any) {
                                  alert(e?.message ?? 'Claim failed');
                                }
                              }}
                            >
                              Claim
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button
                  className="flex-1 btn-premium"
                  onClick={() => {
                    setEditingContract(selectedContract);
                    setSelectedContract(null);
                    setIsModalOpen(true);
                  }}
                >
                  Edit Contract
                </Button>
                {selectedContract.termsDocumentUrl && (
                  <Button variant="outline" className="flex-1 bg-card text-white">
                    View Terms PDF
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ContractModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingContract(null);
        }}
        contractToEdit={editingContract}
        onSaved={loadData}
      />
    </div>
  );
}
