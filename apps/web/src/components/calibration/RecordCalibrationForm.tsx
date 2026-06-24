import React from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { CalibrationResult } from '@aiopsxpert/domain';
import { ShieldCheck, Thermometer, Droplets, Gauge } from 'lucide-react';

const calibrationSchema = z.object({
  calibratedBy: z.string().min(2, 'Technician name is required'),
  calibratedAt: z.string(),
  result: z.nativeEnum(CalibrationResult),
  referenceStandard: z.string().min(2, 'Reference standard is required'),
  measuredValue: z.number().optional(),
  expectedValue: z.number().optional(),
  tolerance: z.number().optional(),
  uncertainty: z.number().optional(),
  temperature: z.number().optional(),
  humidity: z.number().optional(),
  pressure: z.number().optional(),
  notes: z.string().optional()
});

type CalibrationFormValues = z.infer<typeof calibrationSchema>;

interface RecordCalibrationFormProps {
  assetId: string;
  scheduleId?: string;
  workOrderId?: string;
  onSubmit: (values: CalibrationFormValues) => void;
  loading?: boolean;
}

export function RecordCalibrationForm({ assetId, scheduleId, workOrderId, onSubmit, loading }: RecordCalibrationFormProps) {
  const form = useForm<CalibrationFormValues>({
    resolver: zodResolver(calibrationSchema),
    defaultValues: {
      calibratedAt: new Date().toISOString().split('T')[0],
      result: CalibrationResult.Pass,
      notes: ''
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="calibratedBy"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-white">Technician Name</FormLabel>
                <FormControl>
                  <Input {...field} className="glass border-border text-white" placeholder="Enter name" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="result"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-white">Result</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger className="glass border-border text-white">
                      <SelectValue placeholder="Select result" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="glass border-border">
                    <SelectItem value={CalibrationResult.Pass}>Pass</SelectItem>
                    <SelectItem value={CalibrationResult.Fail}>Fail</SelectItem>
                    <SelectItem value={CalibrationResult.Adjusted}>Adjusted</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="p-4 rounded-xl bg-background border border-border space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Gauge size={16} className="text-primary" /> Measurement Data
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="expectedValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Expected Value</FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      step="any" 
                      {...field} 
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      className="glass border-border text-white h-9" 
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="measuredValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Measured Value</FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      step="any" 
                      {...field} 
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      className="glass border-border text-white h-9" 
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="tolerance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Tolerance (±)</FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      step="any" 
                      {...field} 
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      className="glass border-border text-white h-9" 
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-background border border-border space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Thermometer size={16} className="text-blue-400" /> Environmental Conditions
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="temperature"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground flex items-center gap-1">
                    Temp (°C)
                  </FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      {...field} 
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      className="glass border-border text-white h-9" 
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="humidity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground flex items-center gap-1">
                    Humidity (%)
                  </FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      {...field} 
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      className="glass border-border text-white h-9" 
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="referenceStandard"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs text-muted-foreground">Reference Standard</FormLabel>
                  <FormControl>
                    <Input {...field} className="glass border-border text-white h-9" placeholder="e.g. NIST-45" />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </div>

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-white">Observations / Notes</FormLabel>
              <FormControl>
                <Textarea {...field} className="glass border-border text-white" rows={3} />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="ghost" className="text-muted-foreground">Cancel</Button>
          <Button type="submit" className="bg-primary hover:bg-primary/90 text-white px-8" disabled={loading}>
            {loading ? 'Saving...' : 'Submit Calibration Record'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
