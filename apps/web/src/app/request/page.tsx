'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { WorkRequestCategory } from '@aiopsxpert/domain';
import type { SiteResponseDto } from '@aiopsxpert/api-contracts';
import { useAuth } from '@/context/AuthContext';
import { siteClient, workRequestClient } from '@/lib/api';
import { readSendFailure, readSites, toWorkRequest, type WorkRequestForm } from '@/lib/work-request-form';
import {
  Send,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  ClipboardList
} from 'lucide-react';

type SitesState = 'loading' | 'ready' | 'loadFailed';

export default function PublicRequestPage() {
  const { user, loading: signInLoading } = useAuth();
  const [sites, setSites] = useState<SiteResponseDto[]>([]);
  const [sitesState, setSitesState] = useState<SitesState>('loading');
  const [sendFailure, setSendFailure] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<WorkRequestForm>({
    title: '',
    description: '',
    requestedBy: '',
    priority: 'medium',
    category: WorkRequestCategory.General,
    siteId: '',
    assetId: '',
  });

  const loadSites = useCallback(async () => {
    setSitesState('loading');
    // A site chosen from an earlier list may not be in the new one.
    setFormData((form) => ({ ...form, siteId: '' }));
    try {
      setSites(readSites(await siteClient.listSites()));
      setSitesState('ready');
    } catch {
      setSitesState('loadFailed');
    }
  }, []);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  // A new token can belong to someone with other sites, so it loads them again.
  useEffect(() => {
    if (!signInLoading) void loadSites();
  }, [signInLoading, user?.token, loadSites]);

  const canChooseSite = sitesState === 'ready' && sites.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSendFailure('');
    try {
      await workRequestClient.createWorkRequest(toWorkRequest(formData));
      setSubmitted(true);
    } catch (error) {
      setSendFailure(readSendFailure(error));
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-800/50 border border-slate-700 p-10 rounded-[40px] text-center shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in duration-500">
          <div className="w-24 h-24 bg-emerald-500 rounded-full flex items-center justify-center mx-auto mb-8 shadow-lg shadow-emerald-500/20">
            <CheckCircle2 className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-4 tracking-tight">Request Submitted!</h1>
          <p className="text-slate-400 text-lg mb-10 leading-relaxed">
            Your maintenance request has been received. Our team will review it and keep you updated.
          </p>
          <button
            onClick={() => {
              setSubmitted(false);
              setFormData({ ...formData, title: '', description: '' });
            }}
            className="w-full bg-white text-slate-900 font-bold py-5 rounded-3xl hover:bg-slate-200 transition-all text-lg shadow-lg"
          >
            Submit Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 font-sans selection:bg-blue-500/30">
      <div className="max-w-2xl mx-auto px-6 py-16">
        <header className="mb-12 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-bold mb-6">
            <ClipboardList className="w-4 h-4" />
            MAINTENANCE HUB
          </div>
          <h1 className="text-5xl font-black text-white mb-4 tracking-tight leading-tight">
            Report an <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">Issue</span>
          </h1>
          <p className="text-slate-400 text-xl max-w-lg leading-relaxed">
            Quickly report machine breakdowns or facility issues to the maintenance team.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-8 animate-in slide-in-from-bottom-10 duration-700">
          <div className="bg-slate-800/40 border border-slate-700/50 p-8 md:p-10 rounded-[40px] shadow-xl backdrop-blur-md space-y-10">
            {/* Requester Info */}
            <div className="space-y-4">
              <label className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <MapPin className="w-4 h-4" /> Your Information
              </label>
              <input
                required
                type="text"
                placeholder="Your Name / Employee ID"
                className="w-full bg-slate-900/50 border border-slate-700 rounded-2xl py-5 px-6 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg placeholder:text-slate-600"
                value={formData.requestedBy}
                onChange={(e) => setFormData({...formData, requestedBy: e.target.value})}
              />
            </div>

            {/* Site */}
            <div className="space-y-4">
              <label htmlFor="request-site" className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <MapPin className="w-4 h-4" /> Site / Location
              </label>
              <select
                id="request-site"
                required
                disabled={!canChooseSite}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-2xl py-5 px-6 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg appearance-none cursor-pointer disabled:cursor-not-allowed"
                value={formData.siteId}
                onChange={(e) => setFormData({...formData, siteId: e.target.value})}
              >
                <option value="">{sitesState === 'loading' ? 'Loading sites…' : 'Select a site'}</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>{site.name}</option>
                ))}
              </select>
              {sitesState === 'loadFailed' && (
                <div role="alert" className="flex flex-wrap items-center gap-4 text-red-300">
                  <p>The sites could not be loaded, so a request cannot be sent.</p>
                  <button type="button" onClick={loadSites} className="min-h-11 px-4 rounded-xl border border-slate-500 text-white font-bold hover:bg-slate-700 transition-all">
                    Try again
                  </button>
                </div>
              )}
              {sitesState === 'ready' && sites.length === 0 && (
                <p role="status" className="text-amber-300">
                  There are no sites yet, so a request cannot be sent. An administrator can add one.
                </p>
              )}
            </div>

            {/* Title */}
            <div className="space-y-4">
              <label className="text-sm font-bold text-slate-500 uppercase tracking-widest">What's wrong?</label>
              <input
                required
                type="text"
                placeholder="Short title of the issue"
                className="w-full bg-slate-900/50 border border-slate-700 rounded-2xl py-5 px-6 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-xl font-semibold placeholder:text-slate-600"
                value={formData.title}
                onChange={(e) => setFormData({...formData, title: e.target.value})}
              />
            </div>

            {/* Category & Priority */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="text-sm font-bold text-slate-500 uppercase tracking-widest">Category</label>
                <select
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-2xl py-5 px-6 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg appearance-none cursor-pointer"
                  value={formData.category}
                  onChange={(e) => setFormData({...formData, category: e.target.value as WorkRequestForm['category']})}
                >
                  <option value="electrical">Electrical</option>
                  <option value="mechanical">Mechanical</option>
                  <option value="plumbing">Plumbing</option>
                  <option value="hvac">HVAC</option>
                  <option value="structural">Structural</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div className="space-y-4">
                <label className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" /> Urgency
                </label>
                <select
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-2xl py-5 px-6 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg appearance-none cursor-pointer"
                  value={formData.priority}
                  onChange={(e) => setFormData({...formData, priority: e.target.value as WorkRequestForm['priority']})}
                >
                  <option value="low">Low - Routine</option>
                  <option value="medium">Medium - Normal</option>
                  <option value="high">High - Critical</option>
                </select>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-4">
              <label className="text-sm font-bold text-slate-500 uppercase tracking-widest">Details</label>
              <textarea
                required
                rows={4}
                placeholder="Describe the issue in detail..."
                className="w-full bg-slate-900/50 border border-slate-700 rounded-2xl py-5 px-6 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg leading-relaxed placeholder:text-slate-600"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
              />
            </div>
          </div>

          {sendFailure && (
            <p role="alert" className="rounded-2xl border border-red-400/40 bg-red-500/10 px-6 py-4 text-red-300">
              {sendFailure}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !canChooseSite}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black py-6 rounded-3xl hover:from-blue-500 hover:to-indigo-500 transition-all text-xl shadow-2xl shadow-blue-500/20 flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed transform hover:-translate-y-1 active:translate-y-0"
          >
            {loading ? (
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-white"></div>
            ) : (
              <>
                <Send className="w-6 h-6" />
                SUBMIT REQUEST
              </>
            )}
          </button>
        </form>

        <footer className="mt-16 text-center text-slate-600 text-sm font-medium tracking-wide">
          POWERED BY <span className="text-slate-400 font-bold">AIOPSXPERT</span> &copy; 2026
        </footer>
      </div>
    </div>
  );
}
