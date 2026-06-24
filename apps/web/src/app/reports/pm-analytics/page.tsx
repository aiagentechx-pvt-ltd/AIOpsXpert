"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line,
  Legend
} from 'recharts';
import { 
  ChevronLeft, 
  Download, 
  Filter, 
  TrendingUp, 
  Activity, 
  Clock, 
  CheckCircle2 
} from 'lucide-react';

const complianceData = [
  { month: 'Jan', compliance: 85 },
  { month: 'Feb', compliance: 88 },
  { month: 'Mar', compliance: 92 },
  { month: 'Apr', compliance: 90 },
  { month: 'May', compliance: 95 },
];

const downtimeData = [
  { name: 'Mechanical', value: 40, color: '#6366f1' },
  { name: 'Electrical', value: 25, color: '#10b981' },
  { name: 'Hydraulic', value: 20, color: '#f59e0b' },
  { name: 'Sensor/Software', value: 15, color: '#ef4444' },
];

const maintenanceSpend = [
  { week: 'W1', spareParts: 1200, labor: 800 },
  { week: 'W2', spareParts: 900, labor: 750 },
  { week: 'W3', spareParts: 1500, labor: 950 },
  { week: 'W4', spareParts: 1100, labor: 850 },
];

export default function PmAnalyticsPage() {
  const router = useRouter();

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="hover:bg-white/10">
            <ChevronLeft size={20} />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white font-heading">PM Insights</h1>
            <p className="text-muted-foreground text-sm">Deep dive into your maintenance performance metrics.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="glass gap-2"><Filter size={16} /> Date Range</Button>
          <Button variant="outline" className="glass gap-2"><Download size={16} /> Export PDF</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="glass border-border bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-2">
              <CheckCircle2 className="text-emerald-400" size={20} />
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Compliance Rate</span>
            </div>
            <div className="text-3xl font-bold text-white">94.2%</div>
            <p className="text-[10px] text-emerald-400 mt-1">+3.1% from last month</p>
          </CardContent>
        </Card>
        <Card className="glass border-border bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-2">
              <Activity className="text-primary" size={20} />
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">MTBF</span>
            </div>
            <div className="text-3xl font-bold text-white">452h</div>
            <p className="text-[10px] text-emerald-400 mt-1">+12% improvement</p>
          </CardContent>
        </Card>
        <Card className="glass border-border bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-2">
              <Clock className="text-rose-400" size={20} />
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">MTTR</span>
            </div>
            <div className="text-3xl font-bold text-white">1.8h</div>
            <p className="text-[10px] text-rose-400 mt-1">+0.2h slower</p>
          </CardContent>
        </Card>
        <Card className="glass border-border bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-2">
              <TrendingUp className="text-amber-400" size={20} />
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Savings (MTD)</span>
            </div>
            <div className="text-3xl font-bold text-white">$4,500</div>
            <p className="text-[10px] text-muted-foreground mt-1 italic">Prevented breakdown costs</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="glass border-border">
          <CardHeader>
            <CardTitle className="text-lg text-white">PM Compliance Trend</CardTitle>
            <CardDescription>Target: 90% across all asset categories</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={complianceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #ffffff10', borderRadius: '8px' }}
                  itemStyle={{ color: '#6366f1' }}
                />
                <Bar dataKey="compliance" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="glass border-border">
          <CardHeader>
            <CardTitle className="text-lg text-white">Downtime by Cause</CardTitle>
            <CardDescription>Total Downtime: 154 hours this month</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={downtimeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {(Array.isArray(downtimeData) ? downtimeData : (downtimeData?.data && Array.isArray(downtimeData.data) ? downtimeData.data : [])).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #ffffff10', borderRadius: '8px' }}
                />
                <Legend iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="glass border-border lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg text-white">Maintenance Expenditure</CardTitle>
            <CardDescription>Weekly breakdown of Spare Parts vs Labor costs</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={maintenanceSpend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis dataKey="week" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #ffffff10', borderRadius: '8px' }}
                />
                <Legend />
                <Line type="monotone" dataKey="spareParts" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, fill: '#6366f1' }} />
                <Line type="monotone" dataKey="labor" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
