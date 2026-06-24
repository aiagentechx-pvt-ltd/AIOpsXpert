"use client";

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { siteClient } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, Navigation, Map as MapIcon } from 'lucide-react';

export default function SiteDetailPage() {
  const params = useParams();
  const siteId = params.id as string;
  
  const [site, setSite] = useState<any>(null);

  useEffect(() => {
    siteClient.getSite(siteId)
      .then(data => setSite(data))
      .catch(() => setSite(null));
  }, [siteId]);

  if (!site) return <div className="p-8 text-muted-foreground text-sm">Loading site...</div>;

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white font-heading">{site.name}</h1>
        <p className="text-muted-foreground flex items-center gap-1 mt-2">
          <MapPin size={16} /> {site.address}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="glass border-border lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <MapIcon className="text-primary" /> Geofence Configuration
            </CardTitle>
            <CardDescription>
              Workers must be within the geofence radius to check-in to this site.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative w-full h-[400px] bg-slate-900 rounded-lg overflow-hidden border border-border flex items-center justify-center">
              {/* Fake Map Background */}
              <div className="absolute inset-0 opacity-20" style={{
                backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.15) 1px, transparent 0)',
                backgroundSize: '24px 24px'
              }}></div>
              
              {/* Geofence Radius Visual */}
              <div className="relative flex items-center justify-center">
                {/* The geofence circle */}
                <div className="absolute w-64 h-64 rounded-full bg-primary/20 border-2 border-primary/50 animate-pulse"></div>
                
                {/* Center marker */}
                <div className="relative z-10 w-4 h-4 rounded-full bg-white shadow-[0_0_15px_rgba(255,255,255,0.8)] border-4 border-primary"></div>
                
                {/* Label */}
                <div className="absolute top-36 bg-black/80 backdrop-blur-sm text-xs text-primary px-3 py-1 rounded-full border border-primary/30">
                  {site.geofenceRadiusMeters}m Radius
                </div>
              </div>

              <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-md p-3 rounded-lg border border-border text-xs">
                <div className="text-slate-400 mb-1">Coordinates</div>
                <div className="text-white font-mono">{site.latitude}, {site.longitude}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="glass border-border">
          <CardHeader>
            <CardTitle className="text-white">Site Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="text-xs text-slate-400 mb-1">Type</div>
              <Badge variant="outline" className="capitalize text-white border-white/20">
                {site.siteType}
              </Badge>
            </div>
            <div>
              <div className="text-xs text-slate-400 mb-1">Manager</div>
              <div className="text-sm text-white font-medium">{site.contactName}</div>
              <div className="text-xs text-slate-500">{site.contactPhone}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400 mb-1">Geofence Status</div>
              <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Active</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
