"use client";

import { useState, useEffect } from 'react';
import { tenantClient } from './api';
import { PUBLIC_CONFIG } from './public-config';

const API_BASE_URL = PUBLIC_CONFIG.apiBaseUrl;

let cachedCapabilities: string[] | null = null;
let inflight: Promise<string[]> | null = null;

async function fetchCapabilities(): Promise<string[]> {
  if (cachedCapabilities) return cachedCapabilities;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      // In web app, we rely on setWebAuth having already been called to inject headers.
      // But just in case, we can ensure tenantId from local storage is applied if needed.
      const tenantId = typeof window !== 'undefined' ? localStorage.getItem('tenantId') : null;
      if (tenantId) tenantClient.setTenantId(tenantId);
      
      const list = await tenantClient.getCapabilities();
      cachedCapabilities = list;
      return list;
    } catch {
      return [];
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/**
 * React hook returning the tenant's capability set and a helper to check one.
 * The set is fetched once per page load and cached in module state.
 */
export function useCapabilities() {
  const [capabilities, setCapabilities] = useState<string[] | null>(cachedCapabilities);

  useEffect(() => {
    if (cachedCapabilities) {
      setCapabilities(cachedCapabilities);
      return;
    }
    let cancelled = false;
    fetchCapabilities().then((list) => {
      if (!cancelled) setCapabilities(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return {
    capabilities,
    isLoading: capabilities === null,
    has(cap: string): boolean {
      // Until the fetch resolves, treat everything as enabled — better UX than
      // flicker-hiding the whole menu.
      if (capabilities === null) return true;
      return capabilities.includes(cap);
    },
  };
}

export function resetCapabilityCache() {
  cachedCapabilities = null;
}
