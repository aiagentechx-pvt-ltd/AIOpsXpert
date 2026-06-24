'use client';

import React, { useState } from 'react';
import { workRequestClient } from '@/lib/api';
import {
  Send,
  Image as ImageIcon,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  ClipboardList
} from 'lucide-react';

export default function PublicRequestPage() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    requestedBy: '',
    priority: 'medium',
    category: 'general',
    siteId: '',
    assetId: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await workRequestClient.createWorkRequest(formData);
      setSubmitted(true);
    } catch (error) {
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

            {/* Site ID */}
            <div className="space-y-4">
              <label className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <MapPin className="w-4 h-4" /> Site / Location
              </label>
              <input
                required
                type="text"
                placeholder="Site ID or location code"
                className="w-full bg-slate-900/50 border border-slate-700 rounded-2xl py-5 px-6 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-lg placeholder:text-slate-600"
                value={formData.siteId}
                onChange={(e) => setFormData({...formData, siteId: e.target.value})}
              />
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
                  onChange={(e) => setFormData({...formData, category: e.target.value as any})}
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
                  onChange={(e) => setFormData({...formData, priority: e.target.value})}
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

            {/* Media Upload (Placeholder UI) */}
            <div className="pt-4">
              <button
                type="button"
                className="w-full flex items-center justify-center gap-3 py-6 px-6 border-2 border-dashed border-slate-700 rounded-3xl text-slate-500 hover:text-blue-400 hover:border-blue-500/50 hover:bg-blue-500/5 transition-all group"
              >
                <ImageIcon className="w-6 h-6 group-hover:scale-110 transition-transform" />
                <span className="font-bold text-lg">Add Photos of the Issue</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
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
