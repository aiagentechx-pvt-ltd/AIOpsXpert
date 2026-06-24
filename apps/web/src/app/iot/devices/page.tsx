'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Wifi, WifiOff, Settings } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function IoTDevicesPage() {
  const devices = [
    { id: 'dev-1234', asset: 'CNC Machine 01', type: 'Vibration Monitor', protocol: 'MQTT (Sparkplug B)', status: 'Active', lastSeen: '2 mins ago' },
    { id: 'dev-1235', asset: 'HVAC Chiller A', type: 'Temp & Pressure', protocol: 'MQTT', status: 'Offline', lastSeen: '4 hours ago' },
    { id: 'dev-1236', asset: 'Conveyor Motor B', type: 'Current Sensor', protocol: 'HTTP Webhook', status: 'Active', lastSeen: '1 min ago' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Provisioned Devices</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Manage physical sensor gateways and Edge devices</p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Provision Device
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Device Inventory</CardTitle>
          <CardDescription>All provisioned devices and their connection status</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead>Device ID</TableHead>
                <TableHead>Linked Asset</TableHead>
                <TableHead>Sensor Type</TableHead>
                <TableHead>Protocol</TableHead>
                <TableHead>Last Heartbeat</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(Array.isArray(devices) ? devices : (devices?.data && Array.isArray(devices.data) ? devices.data : [])).map((device) => (
                <TableRow key={device.id}>
                  <TableCell>
                    {device.status === 'Active' ? (
                      <Badge variant="default" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-none">
                        <Wifi className="w-3 h-3 mr-1" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="bg-red-100 text-red-800 hover:bg-red-100 border-none">
                        <WifiOff className="w-3 h-3 mr-1" /> Offline
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{device.id}</TableCell>
                  <TableCell className="font-medium">{device.asset}</TableCell>
                  <TableCell>{device.type}</TableCell>
                  <TableCell>{device.protocol}</TableCell>
                  <TableCell className="text-slate-500">{device.lastSeen}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm">
                      <Settings className="h-4 w-4" />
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
