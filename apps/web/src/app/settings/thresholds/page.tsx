'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function IoTThresholdsPage() {
  const thresholds = [
    { id: '1', asset: 'CNC Machine 01', readingType: 'vibration', operator: '>', warning: '10', critical: '15', duration: '5 mins', action: 'Create Work Order' },
    { id: '2', asset: 'HVAC Chiller A', readingType: 'temperature', operator: '>', warning: '80', critical: '95', duration: '15 mins', action: 'Notify Team' },
    { id: '3', asset: 'Conveyor Motor B', readingType: 'current', operator: '>', warning: '20', critical: '30', duration: 'Immediate', action: 'Create Work Order & Notify' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Automation Thresholds</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Configure condition-based rules and actions</p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Threshold
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Condition Rules</CardTitle>
          <CardDescription>Rules evaluated continuously against incoming sensor data</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Sensor</TableHead>
                <TableHead>Condition</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Automated Action</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(Array.isArray(thresholds) ? thresholds : (thresholds?.data && Array.isArray(thresholds.data) ? thresholds.data : [])).map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.asset}</TableCell>
                  <TableCell className="capitalize">{t.readingType}</TableCell>
                  <TableCell>
                    <div className="flex flex-col space-y-1">
                      <span className="text-sm text-slate-500">
                        Warn {t.operator} <strong className="text-amber-500">{t.warning}</strong>
                      </span>
                      <span className="text-sm text-slate-500">
                        Crit {t.operator} <strong className="text-red-500">{t.critical}</strong>
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>{t.duration}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{t.action}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" className="mr-1">
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
