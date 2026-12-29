'use client';

import React, { useEffect, useState } from 'react';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CreditCard, Banknote, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { useSearchParams } from 'next/navigation';
import { paymentClient } from '@/lib/api';

export default function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const searchParams = useSearchParams()!;
  const invoiceId = searchParams.get('invoiceId');

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    try {
      const data = await paymentClient.listPayments();
      setPayments(data);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  const processPayment = async (invId: string, amount: number, currency: string) => {
    try {
      // Hardcoding razorpay based on Indian UPI logic request
      const method = currency === 'INR' ? 'razorpay' : 'stripe';

      await paymentClient.processPayment({
        invoiceId: invId,
        amount,
        currency,
        paymentMethod: method as any,
      });
      fetchPayments();
    } catch (e) {}
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <Badge variant="outline" className="bg-slate-100 text-slate-700">
            Pending
          </Badge>
        );
      case 'processing':
        return (
          <Badge variant="outline" className="bg-blue-100 text-blue-700">
            Processing
          </Badge>
        );
      case 'completed':
        return (
          <Badge variant="outline" className="bg-emerald-100 text-emerald-700">
            Completed
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="outline" className="bg-rose-100 text-rose-700">
            Failed
          </Badge>
        );
      case 'refunded':
        return (
          <Badge variant="outline" className="bg-purple-100 text-purple-700">
            Refunded
          </Badge>
        );
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <MasterViewContainer title="Payments" onSearch={() => {}}>
        {(viewMode) =>
          viewMode === 'table' ? (
            <div className="table-wrapper glass border-border overflow-hidden">
              {invoiceId && (
                <div className="p-4 bg-muted/50 border-b border-border flex justify-between items-center">
                  <div className="text-sm">
                    Pending payment for Invoice <span className="font-mono font-bold">{invoiceId.substring(0, 8)}</span>
                  </div>
                  <Button size="sm" onClick={() => processPayment(invoiceId, 100, 'USD')}>
                    <CreditCard className="mr-2 h-4 w-4" /> Simulate Payment (100 USD)
                  </Button>
                </div>
              )}
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border">
                    <TableHead className="text-foreground">Payment ID</TableHead>
                    <TableHead className="text-foreground">Invoice ID</TableHead>
                    <TableHead className="text-foreground">Method</TableHead>
                    <TableHead className="text-foreground">Status</TableHead>
                    <TableHead className="text-foreground">Amount</TableHead>
                    <TableHead className="text-foreground">Reference</TableHead>
                    <TableHead className="text-foreground">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center">
                        Loading...
                      </TableCell>
                    </TableRow>
                  ) : payments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        No payments found
                      </TableCell>
                    </TableRow>
                  ) : (
                    payments.map((pay) => (
                      <TableRow key={pay.id} className="border-border hover:bg-muted/30 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                              <Banknote className="text-primary" size={18} />
                            </div>
                            <div className="font-bold text-foreground font-mono">{pay.id.substring(0, 8)}...</div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{pay.invoiceId.substring(0, 8)}...</TableCell>
                        <TableCell className="uppercase text-xs font-bold">{pay.paymentMethod}</TableCell>
                        <TableCell>{getStatusBadge(pay.status)}</TableCell>
                        <TableCell className="font-bold text-foreground">
                          {pay.currency} {pay.amount.toFixed(2)}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{pay.referenceNumber || '-'}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{format(new Date(pay.createdAt), 'PP p')}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <p className="text-muted-foreground p-4">Card view available.</p>
            </div>
          )
        }
      </MasterViewContainer>
    </div>
  );
}
