'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { readableTextOn } from '@/lib/contrast';

interface LayoutContextType {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  topBarVisible: boolean;
  setTopBarVisible: (visible: boolean) => void;
  isFullScreen: boolean;
  toggleFullScreen: () => void;
  locale: string;
  setLocale: (locale: string) => void;
  tenantConfig: any;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const LayoutProvider = ({ children }: { children: React.ReactNode }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [topBarVisible, setTopBarVisible] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  // Locale defaults to "en" during SSR; we hydrate from localStorage on first client render.
  const [locale, setLocaleState] = useState('en');
  const [tenantConfig, setTenantConfig] = useState({
    primary: '#0ea5e9',
    secondary: '#6366f1',
    accent: '#f43f5e',
  });

  // Hydrate the persisted locale and persist on change. Falls back to the browser's
  // navigator.language when nothing is stored — handy for Vizag-area users whose
  // OS is in te-IN but who land on the public marketing pages first.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem('mms.locale');
    if (stored) {
      setLocaleState(stored);
      return;
    }
    const browser = navigator.language?.split('-')[0];
    const supported = ['en', 'hi', 'te', 'bn', 'si', 'es', 'fr'];
    if (browser && supported.includes(browser)) {
      setLocaleState(browser);
    }
  }, []);

  const setLocale = (next: string) => {
    setLocaleState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mms.locale', next);
      document.documentElement.lang = next;
    }
  };

  // The browser says when full screen starts and ends, because Esc ends it too and a request can be refused.
  useEffect(() => {
    const updateIsFullScreen = () => setIsFullScreen(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', updateIsFullScreen);
    return () => document.removeEventListener('fullscreenchange', updateIsFullScreen);
  }, []);

  // Toggle Full Screen Logic
  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  // Sync Tenant Colors to CSS Variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--primary-dynamic', tenantConfig.primary);
    root.style.setProperty('--primary-foreground-dynamic', readableTextOn(tenantConfig.primary));
    root.style.setProperty('--secondary-dynamic', tenantConfig.secondary);
    root.style.setProperty('--secondary-foreground-dynamic', readableTextOn(tenantConfig.secondary));
    root.style.setProperty('--accent-dynamic', tenantConfig.accent);
    root.style.setProperty('--accent-foreground-dynamic', readableTextOn(tenantConfig.accent));
  }, [tenantConfig]);

  // Handle mobile screen size
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <LayoutContext.Provider
      value={{
        sidebarOpen,
        setSidebarOpen,
        topBarVisible,
        setTopBarVisible,
        isFullScreen,
        toggleFullScreen,
        locale,
        setLocale,
        tenantConfig,
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
};

export const useLayout = () => {
  const context = useContext(LayoutContext);
  if (!context) throw new Error('useLayout must be used within a LayoutProvider');
  return context;
};
