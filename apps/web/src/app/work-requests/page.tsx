'use client';

import React, { useState, useEffect } from 'react';
import { workRequestClient } from '@/lib/api';
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  ArrowRight,
  Filter,
  Search,
  MoreVertical,
  Clock,
  User,
  MapPin,
  Tag
} from 'lucide-react';

export default function WorkRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      const data = await workRequestClient.listWorkRequests();
      setRequests(Array.isArray(data) ? data : []);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (id: string, status: string, rejectedReason?: string) => {
    try {
      await workRequestClient.updateStatus(id, { status, rejectedReason });
      fetchRequests();
    } catch (error) {
    }
  };

  const handleConvert = async (id: string) => {
    try {
      await workRequestClient.convertToWorkOrder(id);
      fetchRequests();
    } catch (error) {
    }
  };

  const filteredRequests = (Array.isArray(requests) ? requests : (requests?.data && Array.isArray(requests.data) ? requests.data : [])).filter(req => {
    const matchesSearch = req.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          req.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'all' || req.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'submitted': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'acknowledged': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'converted': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'rejected': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      default: return 'bg-slate-500/10 text-muted-foreground border-slate-500/20';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-rose-500';
      case 'medium': return 'text-amber-500';
      case 'low': return 'text-emerald-500';
      default: return 'text-muted-foreground';
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center justify-between mb-12 gap-6">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent mb-2">
              Work Request Triage
            </h1>
            <p className="text-muted-foreground text-lg">Manage and convert incoming maintenance requests</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-full border border-emerald-500/20 text-sm font-medium">
              {(Array.isArray(requests) ? requests : (requests?.data && Array.isArray(requests.data) ? requests.data : [])).filter(r => r.status === 'submitted').length} New Requests
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="md:col-span-2 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
            <input
              type="text"
              placeholder="Search requests..."
              className="w-full bg-muted/50 border border-border rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="relative">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
            <select
              className="w-full bg-muted/50 border border-border rounded-2xl py-4 pl-12 pr-4 appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="submitted">Submitted</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="converted">Converted</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <button className="bg-blue-600 hover:bg-blue-500 text-white rounded-2xl py-4 px-6 font-semibold transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2">
            <ArrowRight className="w-5 h-5" />
            Bulk Actions
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {(Array.isArray(filteredRequests) ? filteredRequests : (filteredRequests?.data && Array.isArray(filteredRequests.data) ? filteredRequests.data : [])).map((req) => (
              <div
                key={req.id}
                className="bg-card border border-border rounded-3xl p-6 hover:bg-card/80 transition-all group relative overflow-hidden"
              >
                <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 opacity-0 group-hover:opacity-100 transition-all"></div>

                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wider ${getStatusColor(req.status)}`}>
                        {req.status}
                      </span>
                      <span className={`flex items-center gap-1 text-sm font-semibold ${getPriorityColor(req.priority)}`}>
                        <AlertCircle className="w-4 h-4" />
                        {req.priority.toUpperCase()}
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold text-foreground mb-2 group-hover:text-blue-400 transition-all">
                      {req.title}
                    </h3>
                    <p className="text-muted-foreground mb-6 line-clamp-2 text-lg">
                      {req.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground font-medium">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        {req.requestedBy}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-muted-foreground" />
                        {new Date(req.requestedAt).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-muted-foreground" />
                        Site ID: {req.siteId.slice(0, 8)}...
                      </div>
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-muted-foreground" />
                        {req.category}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end lg:self-start">
                    {req.status === 'submitted' && (
                      <button
                        onClick={() => handleStatusUpdate(req.id, 'acknowledged')}
                        className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-white border border-amber-500/20 transition-all"
                        title="Acknowledge"
                      >
                        <Clock className="w-6 h-6" />
                      </button>
                    )}

                    {(req.status === 'submitted' || req.status === 'acknowledged') && (
                      <>
                        <button
                          onClick={() => handleConvert(req.id)}
                          className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white border border-emerald-500/20 transition-all"
                          title="Convert to Work Order"
                        >
                          <ArrowRight className="w-6 h-6" />
                        </button>
                        <button
                          onClick={() => {
                            const reason = prompt('Enter rejection reason:');
                            if (reason) handleStatusUpdate(req.id, 'rejected', reason);
                          }}
                          className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white border border-rose-500/20 transition-all"
                          title="Reject"
                        >
                          <XCircle className="w-6 h-6" />
                        </button>
                      </>
                    )}

                    <button className="p-3 rounded-2xl bg-muted/50 text-muted-foreground hover:bg-muted transition-all">
                      <MoreVertical className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {filteredRequests.length === 0 && (
              <div className="text-center py-20 bg-muted/20 rounded-3xl border border-border border-dashed">
                <div className="bg-muted/50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <AlertCircle className="w-10 h-10 text-muted-foreground" />
                </div>
                <h3 className="text-2xl font-bold text-foreground mb-2">No requests found</h3>
                <p className="text-muted-foreground">Try adjusting your filters or search terms</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
