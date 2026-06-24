"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { 
  Form, 
  FormControl, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage 
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { assetClient, calibrationClient } from '@/lib/api';
import { CalibrationIntervalType } from '@aiopsxpert/domain';
import { ArrowLeft, ShieldCheck, ChevronRight } from 'lucide-react';

const scheduleSchema = z.object({
  assetId: z.string().min(1, 'Asset is required'),
  componentId: z.string().optional(),
  intervalType: z.nativeEnum(CalibrationIntervalType),
  intervalValue: z.number().min(1, 'Interval must be at least 1'),
  standardReference: z.string().min(2, 'Standard reference is required'),
  responsibleRole: z.string().min(2, 'Responsible role is required'),
  tolerance: z.string().optional(),
  autoCreateWorkOrder: z.boolean()
});

type ScheduleFormValues = z.infer<typeof scheduleSchema>;

export default function NewCalibrationSchedulePage() {
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingAssets, setFetchingAssets] = useState(true);
  const router = useRouter();

  const form = useForm<ScheduleFormValues>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      intervalType: CalibrationIntervalType.Days,
      intervalValue: 365,
      autoCreateWorkOrder: true,
      standardReference: 'ISO 17025'
    }
  });

  useEffect(() => {
    async function fetchAssets() {
      try {
        const data = await assetClient.listAssets();
        // Only show assets that require calibration
        setAssets((Array.isArray(data) ? data : (data?.data && Array.isArray(data.data) ? data.data : [])).filter((a: any) => a.requiresCalibration));
      } catch (err) {
        toast.error('Failed to load assets');
      } finally {
        setFetchingAssets(false);
      }
    }
    fetchAssets();
  }, []);

  async function onSubmit(values: ScheduleFormValues) {
    setLoading(true);
    try {
      await calibrationClient.createSchedule(values);
      toast.success('Calibration schedule created successfully');
      router.push('/calibration');
    } catch (err) {
      toast.error('Failed to create calibration schedule');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-container max-w-3xl mx-auto py-8">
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
            <h1 className="text-3xl font-bold text-white font-heading">New Calibration Schedule</h1>
            <p className="text-muted-foreground">Define compliance tracking for precision instruments.</p>
          </div>
        </div>
      </div>

      <div className="glass border-border rounded-2xl p-8">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <div className="space-y-6">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="text-primary h-5 w-5" /> Asset Selection
              </h3>
              
              <FormField
                control={form.control}
                name="assetId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white">Select Asset *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="glass border-border text-white">
                          <SelectValue placeholder={fetchingAssets ? "Loading assets..." : "Select an instrument"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="glass border-border">
                        {(Array.isArray(assets) ? assets : (assets?.data && Array.isArray(assets.data) ? assets.data : [])).map((asset) => (
                          <SelectItem key={asset.id} value={asset.id}>
                            {asset.name} ({asset.serialNumber})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="componentId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white">Component (Optional)</FormLabel>
                    <FormControl>
                      <Input {...field} className="glass border-border text-white" placeholder="Specific part or probe" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="space-y-6 pt-4 border-t border-border">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <ChevronRight className="text-primary h-5 w-5" /> Schedule Configuration
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="intervalType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-white">Interval Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="glass border-border text-white">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="glass border-border">
                          <SelectItem value={CalibrationIntervalType.Days}>Days</SelectItem>
                          <SelectItem value={CalibrationIntervalType.UsageHours}>Usage Hours</SelectItem>
                          <SelectItem value={CalibrationIntervalType.CycleCount}>Cycles</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="intervalValue"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-white">Interval Value</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} className="glass border-border text-white" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="standardReference"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-white">Standard Reference *</FormLabel>
                      <FormControl>
                        <Input {...field} className="glass border-border text-white" placeholder="e.g. ISO 17025" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tolerance"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-white">Tolerance (Optional)</FormLabel>
                      <FormControl>
                        <Input {...field} className="glass border-border text-white" placeholder="e.g. ±0.01mm" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="responsibleRole"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white">Responsible Role *</FormLabel>
                    <FormControl>
                      <Input {...field} className="glass border-border text-white" placeholder="e.g. Quality Manager" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="autoCreateWorkOrder"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border border-border p-4 glass">
                    <div className="space-y-0.5">
                      <FormLabel className="text-white text-base">Auto-Create Work Order</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Automatically generate a work order when calibration is due.
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-4 pt-6">
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => router.back()}
                className="text-muted-foreground"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="bg-primary hover:bg-primary/90 text-white px-12 h-12 rounded-xl text-lg font-semibold shadow-lg shadow-primary/20"
                disabled={loading}
              >
                {loading ? "Creating..." : "Create Schedule"}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
