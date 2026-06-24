"use client";

import React, { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useLayout } from './LayoutProvider';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Wrench,
  Package,
  Building2,
  Users,
  CalendarDays,
  FileText,
  Workflow,
  BarChart3,
  DollarSign,
  Settings,
  ChevronRight,
  Stethoscope,
  ShieldCheck,
  ClipboardCheck,
  Warehouse,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';

const allMenuItems = [
  { name: 'Dashboard', path: ROUTES.HOME, icon: LayoutDashboard },
  { name: 'Work Orders', path: ROUTES.WORK_ORDERS, icon: Wrench },
  { name: 'Calibration', path: ROUTES.CALIBRATION, icon: Stethoscope },
  { name: 'Assets', path: ROUTES.ASSETS, icon: Package },
  { name: 'Sites', path: '/sites', icon: Building2 }, // Keep /sites as is if not in ROUTES
  { name: 'Workforce', path: '/workforce', icon: Users }, // Keep /workforce as is if not in ROUTES
  { name: 'Calendar', path: '/calendar', icon: CalendarDays }, // Keep /calendar as is if not in ROUTES
  { name: 'Contracts', path: '/contracts', icon: FileText }, // Keep /contracts as is if not in ROUTES
  { name: 'Procedures', path: ROUTES.PROCEDURES, icon: Workflow },
  { name: 'OEE', path: ROUTES.OEE, icon: BarChart3 },
  { name: 'Warehouse', path: ROUTES.WAREHOUSE, icon: Warehouse },
  { name: 'EHS', path: '/ehs', icon: ShieldCheck },
  { name: 'Line Clearance', path: '/line-clearance', icon: ClipboardCheck },
  { name: 'Pricing', path: '/pricing', icon: DollarSign }, // Keep /pricing as is if not in ROUTES
  { name: 'Settings', path: '/settings', icon: Settings }, // Keep /settings as is if not in ROUTES
];

export const Sidebar = () => {
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen } = useLayout();
  const { user } = useAuth();

  // Filter menus dynamically based on the IAM JWT menuPermissions array
  const authorizedMenus = useMemo(() => {
    const perms = user?.menuPermissions || [];
    return (Array.isArray(allMenuItems) ? allMenuItems : (allMenuItems?.data && Array.isArray(allMenuItems.data) ? allMenuItems.data : [])).filter(item => perms.includes(item.path));
  }, [user]);

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/50 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar container */}
      <aside className={cn(
        "fixed top-0 left-0 z-50 h-screen w-64 bg-white dark:bg-[#111c44] text-slate-900 dark:text-white transition-transform duration-300 ease-in-out border-r border-slate-200 dark:border-border flex flex-col shadow-2xl",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {/* Brand header */}
        <div className="flex items-center h-16 px-6 bg-slate-50 dark:bg-black/20 border-b border-slate-200 dark:border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center font-bold text-lg shadow-lg shadow-blue-500/30">
              A
            </div>
            <span className="font-bold text-xl tracking-wide bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-white/70 bg-clip-text text-transparent">
              Acme MMS
            </span>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
          {(Array.isArray(authorizedMenus) ? authorizedMenus : (authorizedMenus?.data && Array.isArray(authorizedMenus.data) ? authorizedMenus.data : [])).map((item) => {
            const isActive = pathname === item.path || (item.path !== '/' && pathname.startsWith(item.path));
            const Icon = item.icon;
            
            return (
              <Link
                key={item.path}
                href={item.path}
                className={cn(
                  "group flex items-center justify-between px-3 py-2.5 rounded-xl transition-all duration-200 relative",
                  isActive 
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 font-medium" 
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-white/60 dark:hover:bg-background dark:hover:text-white"
                )}
                onClick={() => {
                  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                    setSidebarOpen(false);
                  }
                }}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-blue-500 rounded-r-full" />
                )}
                
                <div className="flex items-center gap-3">
                  <Icon className={cn(
                    "w-5 h-5 transition-colors duration-200",
                    isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 group-hover:text-slate-700 dark:text-white/50 dark:group-hover:text-white/80"
                  )} />
                  <span className="tracking-wide text-sm">{item.name}</span>
                </div>
                
                {!isActive && (
                  <ChevronRight className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-slate-300 dark:text-white/30" />
                )}
              </Link>
            );
          })}
        </nav>
        
        {/* User profile brief */}
        <div className="p-4 m-4 rounded-xl bg-slate-50 dark:bg-background border border-slate-200 dark:border-border flex items-center gap-3">
           <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 font-bold border border-blue-500/30">
             {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
           </div>
           <div className="flex-1 min-w-0">
             <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{user?.fullName || 'Guest'}</p>
             <p className="text-xs text-slate-500 dark:text-white/50 truncate">{user?.roles?.[0] || 'User'}</p>
           </div>
        </div>
      </aside>
    </>
  );
};
