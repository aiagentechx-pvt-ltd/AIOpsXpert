"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Download, 
  Eye, 
  ArrowLeft,
  Calendar,
  User,
  ShieldCheck
} from 'lucide-react';
import { calibrationClient } from '@/lib/api';
import { CalibrationCertificate } from '@aiopsxpert/domain';
import { toast } from 'sonner';

export default function CertificatesLibraryPage() {
  const [certificates, setCertificates] = useState<CalibrationCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function fetchCertificates() {
      try {
        const data = await calibrationClient.listCertificates();
        setCertificates(data);
      } catch (err) {
        // Fallback for demo
        setCertificates([
          {
            id: 'cert-1',
            tenantId: 'demo',
            calibrationRecordId: 'rec-1',
            certificateNumber: 'CAL-2026-00001',
            issuedBy: 'Internal Quality Lab',
            issuedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            validUntil: new Date(Date.now() + 335 * 24 * 60 * 60 * 1000)
          } as any
        ]);
      } finally {
        setLoading(false);
      }
    }
    fetchCertificates();
  }, []);

  return (
    <div className="page-container">
      <div className="mb-8 flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => router.push('/calibration')}
          className="rounded-full hover:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5 text-white" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-white font-heading mb-2">Certificate Library</h1>
          <p className="text-muted-foreground">Digital repository for all ISO 17025 compliance certificates.</p>
        </div>
      </div>

      <MasterViewContainer
        title="Compliance Certificates"
        onSearch={() => {}}
        onExport={() => {}}
      >
        {(viewMode) => (
          <div className="table-wrapper glass border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-white/[0.02]">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-white">Certificate No.</TableHead>
                  <TableHead className="text-white">Issued By</TableHead>
                  <TableHead className="text-white">Issued Date</TableHead>
                  <TableHead className="text-white">Valid Until</TableHead>
                  <TableHead className="text-white">Status</TableHead>
                  <TableHead className="text-right text-white">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {certificates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      No certificates found.
                    </TableCell>
                  </TableRow>
                ) : (
                  (Array.isArray(certificates) ? certificates : (certificates?.data && Array.isArray(certificates.data) ? certificates.data : [])).map((cert) => {
                    const isValid = new Date(cert.validUntil) > new Date();
                    return (
                      <TableRow key={cert.id} className="border-border table-row-hover">
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <FileText size={16} className="text-primary" />
                            <span className="text-white font-medium">{cert.certificateNumber}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-sm">
                            <User size={14} className="text-muted-foreground" />
                            {cert.issuedBy}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {new Date(cert.issuedAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-sm">
                          {new Date(cert.validUntil).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {isValid ? (
                            <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 gap-1">
                              <ShieldCheck size={12} /> Valid
                            </Badge>
                          ) : (
                            <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20 gap-1">
                              <Calendar size={12} /> Expired
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="hover:bg-primary/20 hover:text-primary text-muted-foreground"
                              title="View Certificate"
                              onClick={() => window.open(`/api/calibration/certificates/${cert.id}/pdf`, '_blank', 'noopener')}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="hover:bg-white/10 text-muted-foreground"
                              title="Download PDF"
                              onClick={async () => {
                                try {
                                  const blob = await calibrationClient.downloadCertificatePdf(cert.id);
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = `${cert.certificateNumber}.pdf`;
                                  a.click();
                                  URL.revokeObjectURL(url);
                                } catch (e: any) {
                                  toast.error(e?.message ?? 'Could not download certificate');
                                }
                              }}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </MasterViewContainer>
    </div>
  );
}
