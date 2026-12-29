'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  MapPin, Building2, Factory, Navigation, Plus, Trash2, Pencil, X, AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { siteClient } from '@/lib/api';
import type { SiteResponseDto, CreateSiteDto } from '@aiopsxpert/api-contracts';
import { toast } from 'sonner';

type SiteForm = {
  name: string;
  address: string;
  latitude: string;
  longitude: string;
  siteType: string;
  geofenceRadiusMeters: string;
  contactName: string;
  contactPhone: string;
};

const emptyForm: SiteForm = {
  name: '', address: '', latitude: '', longitude: '',
  siteType: 'factory', geofenceRadiusMeters: '100',
  contactName: '', contactPhone: '',
};

function toDto(form: SiteForm): CreateSiteDto {
  return {
    name: form.name.trim(),
    address: form.address.trim() || undefined,
    latitude: form.latitude ? Number(form.latitude) : undefined,
    longitude: form.longitude ? Number(form.longitude) : undefined,
    siteType: form.siteType as any,
    geofenceRadiusMeters: form.geofenceRadiusMeters ? Number(form.geofenceRadiusMeters) : undefined,
    contactName: form.contactName.trim() || undefined,
    contactPhone: form.contactPhone.trim() || undefined,
  } as CreateSiteDto;
}

function fromSite(site: SiteResponseDto): SiteForm {
  return {
    name: site.name ?? '',
    address: site.address ?? '',
    latitude: site.latitude?.toString() ?? '',
    longitude: site.longitude?.toString() ?? '',
    siteType: (site.siteType as string) ?? 'factory',
    geofenceRadiusMeters: site.geofenceRadiusMeters?.toString() ?? '100',
    contactName: site.contactName ?? '',
    contactPhone: site.contactPhone ?? '',
  };
}

type LoadState = 'loading' | 'ready' | 'loadFailed';

export default function SiteMasterPage() {
  const { user, loading: signInLoading } = useAuth();
  const [sites, setSites] = useState<SiteResponseDto[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SiteForm>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadState('loading');
    try {
      const data = await siteClient.listSites();
      setSites(Array.isArray(data) ? data : ((data as any)?.data ?? []));
      setLoadState('ready');
    } catch {
      setLoadState('loadFailed');
    }
  }, []);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  // A new token can belong to someone with other access, so it loads the page again.
  useEffect(() => {
    if (!signInLoading) void load();
  }, [signInLoading, user?.token, load]);

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const startEdit = (site: SiteResponseDto) => {
    setEditingId(site.id);
    setForm(fromSite(site));
    setShowForm(true);
  };

  const cancelForm = () => {
    setShowForm(false);
    setError(null);
    setEditingId(null);
    setForm(emptyForm);
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Site name is required');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const dto = toDto(form);
      if (editingId) {
        await siteClient.updateSite(editingId, dto);
        toast.success('Site updated');
      } else {
        await siteClient.createSite(dto);
        toast.success('Site created');
      }
      await load();
      cancelForm();
    } catch (err: any) {
      setError(err?.message ?? 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const deleteSite = async (site: SiteResponseDto) => {
    if (!window.confirm(`Delete site "${site.name}"? Existing assets and WOs remain but are unlinked.`)) {
      return;
    }
    try {
      await siteClient.deleteSite(site.id);
      toast.success('Site deleted');
      await load();
    } catch (err: any) {
      toast.error(err?.message ?? 'Delete failed');
    }
  };

  const getSiteTypeIcon = (type?: string) => {
    switch (type) {
      case 'factory':
        return <Factory className="text-amber-400" size={20} />;
      case 'depot':
        return <Building2 className="text-blue-400" size={20} />;
      case 'office':
        return <Navigation className="text-purple-400" size={20} />;
      default:
        return <MapPin className="text-primary" size={20} />;
    }
  };

  return (
    <div className="page-container">
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {showForm && (
        <Card className="bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass mb-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 py-3">
            <CardTitle className="text-base">{editingId ? 'Edit site' : 'New site'}</CardTitle>
            <Button variant="ghost" size="icon" onClick={cancelForm}>
              <X size={16} />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitForm} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Name *</Label>
                <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <Label htmlFor="siteType">Type</Label>
                <select
                  id="siteType"
                  className="block w-full rounded-md border border-slate-300 dark:border-border bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3 py-2 text-sm"
                  value={form.siteType}
                  onChange={(e) => setForm({ ...form, siteType: e.target.value })}
                >
                  <option value="factory">Factory</option>
                  <option value="depot">Depot</option>
                  <option value="office">Office</option>
                  <option value="warehouse">Warehouse</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="address">Address</Label>
                <Input id="address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="latitude">Latitude</Label>
                <Input id="latitude" type="number" step="0.0000001" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="longitude">Longitude</Label>
                <Input id="longitude" type="number" step="0.0000001" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="geofence">Geofence radius (m)</Label>
                <Input id="geofence" type="number" min="0" value={form.geofenceRadiusMeters} onChange={(e) => setForm({ ...form, geofenceRadiusMeters: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="contactName">Contact name</Label>
                <Input id="contactName" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="contactPhone">Contact phone</Label>
                <Input id="contactPhone" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button variant="ghost" type="button" onClick={cancelForm}>Cancel</Button>
                <Button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create site'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <MasterViewContainer
        title="Site Master"
        onSearch={() => {}}
        onExport={() => {}}
        onAdd={startCreate}
      >
        {(viewMode) => {
          if (loadState === 'loading') {
            return <p role="status" className="py-12 text-center text-sm text-foreground">Loading sites…</p>;
          }
          if (loadState === 'loadFailed') {
            return (
              <div role="alert" className="space-y-4 py-12 text-center text-sm text-foreground">
                <p>The sites could not be loaded.</p>
                <Button variant="outline" className="min-h-11 text-foreground" onClick={load}>Try again</Button>
              </div>
            );
          }
          if (sites.length === 0) {
            return (
              <p role="status" className="py-12 text-center text-sm text-foreground">
                No sites yet. Click <strong>Add New</strong> to create your first site.
              </p>
            );
          }
          return viewMode === 'table' ? (
            <div className="table-wrapper bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass overflow-hidden">
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-white/[0.02]">
                  <TableRow className="border-slate-200 dark:border-border hover:bg-transparent">
                    <TableHead className="text-slate-900 dark:text-white">Site Name</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">Type</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">Address</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">Contact</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">Geofence</TableHead>
                    <TableHead className="text-right text-slate-900 dark:text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sites.map((site) => (
                    <TableRow key={site.id} className="border-slate-200 dark:border-border hover:bg-slate-50 dark:hover:bg-background transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-background flex items-center justify-center border border-slate-200 dark:border-border">
                            {getSiteTypeIcon(site.siteType as string)}
                          </div>
                          <span className="text-slate-900 dark:text-white font-medium">{site.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize border-slate-300 dark:border-border text-slate-600 dark:text-muted-foreground">{site.siteType}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate text-xs">{site.address}</TableCell>
                      <TableCell>
                        <div className="text-xs">
                          <div className="text-slate-900 dark:text-white">{site.contactName ?? '—'}</div>
                          <div className="text-muted-foreground">{site.contactPhone ?? '—'}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-primary/10 text-primary border-primary/20">{site.geofenceRadiusMeters ?? 100}m</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" title="Edit" onClick={() => startEdit(site)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Delete" onClick={() => deleteSite(site)}>
                            <Trash2 className="h-4 w-4 text-rose-400" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4 duration-500">
              {sites.map((site) => (
                <Card key={site.id} className="bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass hover:border-primary/50 transition-all group overflow-hidden">
                  <div className="h-24 bg-gradient-to-br from-primary/20 to-secondary/20 relative">
                    <div className="absolute -bottom-5 left-6 w-12 h-12 rounded-xl bg-background border border-slate-200 dark:border-border flex items-center justify-center shadow-lg">
                      {getSiteTypeIcon(site.siteType as string)}
                    </div>
                  </div>
                  <CardHeader className="pt-8">
                    <CardTitle className="text-xl font-bold text-slate-900 dark:text-white font-heading">{site.name}</CardTitle>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin size={12} /> {site.address ?? 'No address'}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Contact</span>
                      <span className="text-slate-900 dark:text-white font-medium">{site.contactName ?? '—'}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Geofence</span>
                      <Badge className="bg-primary/10 text-primary border-none">{site.geofenceRadiusMeters ?? 100} m</Badge>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-4 border-t border-slate-200 dark:border-border flex justify-between">
                    <Button variant="ghost" size="sm" onClick={() => startEdit(site)} className="h-8 px-3 text-xs">
                      <Pencil size={12} className="mr-1" /> Edit
                    </Button>
                    <Link href={`/sites/${site.id}`}>
                      <Button variant="ghost" className="text-primary hover:bg-primary/10 h-8 px-3 text-xs">Manage Layout</Button>
                    </Link>
                  </CardFooter>
                </Card>
              ))}
            </div>
          );
        }}
      </MasterViewContainer>
    </div>
  );
}
