"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { calibrationClient } from '@/lib/api';
import { CalibrationSchedule, CalibrationRecord, CalibrationResult } from '@aiopsxpert/domain';
import { RecordCalibrationForm } from '@/components/calibration/RecordCalibrationForm';
import { 
  ArrowLeft, 
  History, 
  FileText, 
  Plus, 
  ShieldCheck, 
  AlertTriangle,
  Calendar,
  Thermometer,
  Droplets,
  ExternalLink
} from 'lucide-react';

export default function CalibrationDetailPage() {
  const { id } = useParams();
  const [schedule, setSchedule] = useState<CalibrationSchedule | null>(null);
  const [records, setRecords] = useState<CalibrationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [recording, setRecording] = useState(false);
  const router = useRouter();

  useEffect(() => {
    async function fetchData() {
      if (!id) return;
      try {
        const [schedData, recordData] = await Promise.all([
          calibrationClient.getSchedule(id as string),
          calibrationClient.listRecords({ scheduleId: id as string })
        ]);
        setSchedule(schedData);
        setRecords(recordData);
      } catch (err) {
        toast.error('Failed to load calibration details');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [id]);

  const handleRecordSubmit = async (values: any) => {
    setRecording(true);
    try {
      await calibrationClient.recordCalibration({
        ...values,
        scheduleId: id as string,
        assetId: schedule?.assetId
      });
      toast.success('Calibration record saved');
      // Refresh data
      const [schedData, recordData] = await Promise.all([
        calibrationClient.getSchedule(id as string),
        calibrationClient.listRecords({ scheduleId: id as string })
      ]);
      setSchedule(schedData);
      setRecords(recordData);
    } catch (err) {
      toast.error('Failed to save calibration record');
    } finally {
      setRecording(false);
    }
  };

  const getResultBadge = (result: CalibrationResult) => {
    switch (result) {
      case CalibrationResult.Pass:
        return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Pass</Badge>;
      case CalibrationResult.Fail:
        return <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20">Fail</Badge>;
      case CalibrationResult.Adjusted:
        return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Adjusted</Badge>;
      default:
        return <Badge variant="outline">{result}</Badge>;
    }
  };

  if (loading) return <div className="page-container flex items-center justify-center h-64 text-white">Loading details...</div>;
  if (!schedule) return <div className="page-container text-white">Schedule not found</div>;

  return (
    <div className="page-container max-w-6xl mx-auto py-8">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => router.back()}
            className="rounded-full hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5 text-white" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white font-heading">Calibration History</h1>
            <p className="text-muted-foreground">Asset: {schedule.assetId} | Standard: {schedule.standardReference}</p>
          </div>
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 text-white gap-2 px-6">
              <Plus size={18} /> Record Calibration
            </Button>
          </DialogTrigger>
          <DialogContent className="glass border-border text-white max-w-4xl">
            <DialogHeader>
              <DialogTitle>New Calibration Record</DialogTitle>
            </DialogHeader>
            <RecordCalibrationForm 
              assetId={schedule.assetId} 
              scheduleId={schedule.id}
              onSubmit={handleRecordSubmit}
              loading={recording}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="glass border-border rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-semibold text-white">Schedule Overview</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Status</span>
                <Badge className={schedule.isActive ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"}>
                  {schedule.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Interval</span>
                <span className="text-white font-medium">{schedule.intervalValue} {schedule.intervalType}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Standard</span>
                <span className="text-white font-medium">{schedule.standardReference}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Tolerance</span>
                <span className="text-white font-medium">{schedule.tolerance || 'N/A'}</span>
              </div>
              <div className="pt-4 border-t border-border">
                <div className="flex justify-between items-center text-sm mb-2">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Calendar size={14} /> Next Due Date
                  </span>
                  <span className="text-primary font-bold">{new Date(schedule.nextDueDate).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="glass border-border rounded-2xl overflow-hidden">
            <div className="p-6 border-b border-border flex items-center justify-between bg-white/[0.02]">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <History className="text-primary h-5 w-5" /> Recent Records
              </h3>
            </div>
            
            <Table>
              <TableHeader className="bg-white/[0.01]">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-white">Date</TableHead>
                  <TableHead className="text-white">Result</TableHead>
                  <TableHead className="text-white">Technician</TableHead>
                  <TableHead className="text-white">Environment</TableHead>
                  <TableHead className="text-right text-white">Certificate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                      No calibration records found for this schedule.
                    </TableCell>
                  </TableRow>
                ) : (
                  (Array.isArray(records) ? records : (records?.data && Array.isArray(records.data) ? records.data : [])).map((record) => (
                    <TableRow key={record.id} className="border-border">
                      <TableCell className="text-sm">
                        {new Date(record.calibratedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>{getResultBadge(record.result)}</TableCell>
                      <TableCell className="text-sm text-white">
                        {record.calibratedBy}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-3 text-xs text-muted-foreground">
                          {record.environmentalConditions?.temperature && (
                            <span className="flex items-center gap-1">
                              <Thermometer size={10} /> {record.environmentalConditions.temperature}°C
                            </span>
                          )}
                          {record.environmentalConditions?.humidity && (
                            <span className="flex items-center gap-1">
                              <Droplets size={10} /> {record.environmentalConditions.humidity}%
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {record.certificateId ? (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-primary hover:text-primary hover:bg-primary/10"
                            onClick={() => router.push(`/calibration/certificates/${record.certificateId}`)}
                          >
                            <FileText size={14} className="mr-1" /> View
                          </Button>
                        ) : (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-muted-foreground"
                            disabled
                          >
                            N/A
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
