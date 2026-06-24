'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Patch Leaflet's default-icon URLs for Webpack/Next bundling.
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export interface DispatchSnapshot {
  sites: Array<{ id: string; name: string; lat: number; lng: number; geofenceRadiusMeters: number }>;
  openWorkOrders: Array<{
    id: string;
    title: string;
    siteId?: string;
    siteName?: string;
    lat?: number;
    lng?: number;
    priority: string;
    status: string;
    type: string;
    assignedUserIds: string[];
  }>;
  technicians: Array<{
    userId: string;
    name: string;
    role: string;
    status: 'Available' | 'Assigned' | 'On Break' | 'Offline';
    lat?: number;
    lng?: number;
    accuracyMeters?: number;
    accuracyBand: 'high' | 'medium' | 'low' | 'poor' | 'unknown';
    lastSeenAt?: string;
    currentTaskId?: string | null;
    currentWorkOrderId?: string | null;
  }>;
}

interface Props {
  snapshot: DispatchSnapshot;
  onAssign: (workOrderId: string, technicianId: string) => Promise<void>;
}

function FitToBounds({ snapshot }: { snapshot: DispatchSnapshot }) {
  const map = useMap();
  useEffect(() => {
    const points: [number, number][] = [];
    snapshot.sites.forEach((s) => points.push([s.lat, s.lng]));
    snapshot.technicians.forEach((t) => t.lat !== undefined && t.lng !== undefined && points.push([t.lat, t.lng]));
    if (points.length > 1) {
      map.fitBounds(points, { padding: [40, 40] });
    } else if (points.length === 1) {
      map.setView(points[0], 13);
    }
  }, [snapshot, map]);
  return null;
}

const statusColor: Record<DispatchSnapshot['technicians'][number]['status'], string> = {
  Available: '#10b981',
  Assigned: '#3b82f6',
  'On Break': '#f59e0b',
  Offline: '#94a3b8',
};

const priorityColor: Record<string, string> = {
  critical: '#dc2626',
  high: '#f97316',
  medium: '#3b82f6',
  low: '#6b7280',
};

function techIcon(status: DispatchSnapshot['technicians'][number]['status'], initials: string): L.DivIcon {
  const color = statusColor[status];
  return L.divIcon({
    className: 'mms-tech-pin',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    html: `
      <div style="
        width: 36px; height: 36px; border-radius: 50%;
        background: ${color}; color: #fff;
        display: flex; align-items: center; justify-content: center;
        font: 600 12px sans-serif; box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        border: 2px solid #fff;
      ">${initials}</div>
    `,
  });
}

function woIcon(priority: string): L.DivIcon {
  const color = priorityColor[priority] ?? priorityColor.medium;
  return L.divIcon({
    className: 'mms-wo-pin',
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    html: `
      <div style="position:relative; width:28px; height:36px;">
        <div style="
          width: 28px; height: 28px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
          background: ${color}; border: 2px solid #fff;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        "></div>
        <div style="
          position:absolute; top:6px; left:6px; width:16px; height:16px;
          background:#fff; border-radius:50%;
          display:flex; align-items:center; justify-content:center;
          font:700 10px sans-serif; color:${color};
        ">!</div>
      </div>
    `,
  });
}

export function DispatchMap({ snapshot, onAssign }: Props) {
  const [dragTechId, setDragTechId] = useState<string | null>(null);
  const [assigningWoId, setAssigningWoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const center = useMemo<[number, number]>(() => {
    if (snapshot.sites.length > 0) return [snapshot.sites[0].lat, snapshot.sites[0].lng];
    if (snapshot.technicians.find((t) => t.lat !== undefined)) {
      const t = snapshot.technicians.find((x) => x.lat !== undefined)!;
      return [t.lat!, t.lng!];
    }
    return [17.6868, 83.2185]; // Vizag default
  }, [snapshot]);

  const woAssignmentLines = useMemo(() => {
    const lines: Array<{ from: [number, number]; to: [number, number]; key: string }> = [];
    for (const wo of snapshot.openWorkOrders) {
      if (wo.lat === undefined || wo.lng === undefined) continue;
      for (const userId of wo.assignedUserIds) {
        const tech = snapshot.technicians.find((t) => t.userId === userId);
        if (tech?.lat !== undefined && tech?.lng !== undefined) {
          lines.push({ from: [tech.lat, tech.lng], to: [wo.lat, wo.lng], key: `${wo.id}-${userId}` });
        }
      }
    }
    return lines;
  }, [snapshot]);

  return (
    <div className="relative">
      {feedback && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] rounded-md bg-emerald-500/90 px-3 py-1.5 text-xs text-white shadow-md">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 h-[640px]">
        {/* Tech list — drag source */}
        <div className="md:col-span-1 overflow-y-auto rounded-lg border border-border p-2 bg-white/[0.02]">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-2 px-1">Technicians ({snapshot.technicians.length})</p>
          {snapshot.technicians.length === 0 && (
            <p className="text-xs text-slate-500 px-1">No technicians on duty yet. Workers appear here once they start a shift.</p>
          )}
          <ul className="space-y-1.5">
            {(Array.isArray(snapshot.technicians) ? snapshot.technicians : (snapshot.technicians?.data && Array.isArray(snapshot.technicians.data) ? snapshot.technicians.data : [])).map((t) => (
              <li
                key={t.userId}
                draggable
                onDragStart={(e) => {
                  setDragTechId(t.userId);
                  e.dataTransfer.setData('text/plain', t.userId);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onDragEnd={() => setDragTechId(null)}
                className={`flex items-center gap-2 p-2 rounded-md border border-border bg-white/[0.04] cursor-grab active:cursor-grabbing ${
                  dragTechId === t.userId ? 'opacity-60 scale-95' : ''
                }`}
              >
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ background: statusColor[t.status] }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate text-white">{t.name}</p>
                  <p className="text-[10px] text-slate-400">{t.role} · {t.status}</p>
                </div>
                <span className="text-[10px] text-slate-500">{t.accuracyBand}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Map */}
        <div className="md:col-span-3 rounded-lg overflow-hidden border border-border">
          <MapContainer center={center} zoom={12} style={{ width: '100%', height: '100%' }}>
            <TileLayer
              attribution='&copy; OpenStreetMap'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitToBounds snapshot={snapshot} />

            {(Array.isArray(snapshot.sites) ? snapshot.sites : (snapshot.sites?.data && Array.isArray(snapshot.sites.data) ? snapshot.sites.data : [])).map((s) => (
              <Circle
                key={s.id}
                center={[s.lat, s.lng]}
                radius={s.geofenceRadiusMeters}
                pathOptions={{ color: '#0ea5e9', fillOpacity: 0.06, weight: 1 }}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-slate-500">geofence {s.geofenceRadiusMeters}m</p>
                  </div>
                </Popup>
              </Circle>
            ))}

            {(Array.isArray(woAssignmentLines) ? woAssignmentLines : (woAssignmentLines?.data && Array.isArray(woAssignmentLines.data) ? woAssignmentLines.data : [])).map((line) => (
              <Polyline
                key={line.key}
                positions={[line.from, line.to]}
                pathOptions={{ color: '#94a3b8', weight: 1, dashArray: '4,4' }}
              />
            ))}

            {snapshot.openWorkOrders
              .filter((wo) => wo.lat !== undefined && wo.lng !== undefined)
              .map((wo) => (
                <Marker
                  key={wo.id}
                  position={[wo.lat!, wo.lng!]}
                  icon={woIcon(wo.priority)}
                  eventHandlers={{
                    add: (e) => {
                      // Attach native drop handler — react-leaflet doesn't expose dragover by default.
                      const el = (e.target as L.Marker).getElement() as HTMLElement | null;
                      if (!el) return;
                      el.addEventListener('dragover', (ev) => ev.preventDefault());
                      el.addEventListener('drop', async (ev) => {
                        ev.preventDefault();
                        const techId = ev.dataTransfer?.getData('text/plain') ?? dragTechId;
                        if (!techId) return;
                        setAssigningWoId(wo.id);
                        try {
                          await onAssign(wo.id, techId);
                          setFeedback(`Assigned ${techId} to "${wo.title}"`);
                          setTimeout(() => setFeedback(null), 3000);
                        } catch (err: any) {
                          setFeedback(`Assignment failed: ${err?.message ?? err}`);
                          setTimeout(() => setFeedback(null), 4000);
                        } finally {
                          setAssigningWoId(null);
                        }
                      });
                    },
                  }}
                >
                  <Popup>
                    <div className="text-xs space-y-0.5">
                      <p className="font-semibold">{wo.title}</p>
                      <p className="text-slate-500">{wo.type} · {wo.priority}</p>
                      <p className="text-slate-500">Status: {wo.status}</p>
                      <p className="text-slate-500">Site: {wo.siteName ?? '—'}</p>
                      <p className="text-slate-400 text-[10px] italic mt-1">Drag a technician onto this pin to assign.</p>
                      {assigningWoId === wo.id && <p className="text-emerald-600">Assigning…</p>}
                    </div>
                  </Popup>
                </Marker>
              ))}

            {snapshot.technicians
              .filter((t) => t.lat !== undefined && t.lng !== undefined)
              .map((t) => (
                <Marker
                  key={t.userId}
                  position={[t.lat!, t.lng!]}
                  icon={techIcon(
                    t.status,
                    t.name
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join(''),
                  )}
                >
                  <Popup>
                    <div className="text-xs space-y-0.5">
                      <p className="font-semibold">{t.name}</p>
                      <p className="text-slate-500">{t.role} · {t.status}</p>
                      <p className="text-slate-500">Accuracy {t.accuracyMeters ?? '—'}m ({t.accuracyBand})</p>
                      {t.lastSeenAt && <p className="text-slate-400 text-[10px]">Last seen {new Date(t.lastSeenAt).toLocaleTimeString()}</p>}
                    </div>
                  </Popup>
                </Marker>
              ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
