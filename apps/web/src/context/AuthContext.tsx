'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { AuthenticationsClient } from '@/lib/iam-client';
import { clearWebAuth, setWebAuth } from '@/lib/api';
import { readUserId } from '@/lib/token-user';

const TOKEN_KEY = 'mms_token';
const REFRESH_KEY = 'mms_refresh_token';
const TENANT_KEY = 'mms_tenant_id';
const AUTH_COOKIE = 'mms_authenticated';
const MENUS_COOKIE = 'mms_menus_v1';

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  tenantId: string;
  roles: string[];
  menuPermissions: any[];
  token: string;
  refreshToken?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string, appId?: string) => Promise<void>;
  sendOtp: (username: string) => Promise<void>;
  verifyOtp: (username: string, otp: string, appId?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function decodeJwt(token: string): Record<string, unknown> {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return {};
  }
}

function userFromToken(accessToken: string, refreshToken?: string): AuthUser {
  const c = decodeJwt(accessToken);
  return {
    userId: readUserId(c),
    email: String(c['email'] ?? ''),
    fullName: String(c['fullName'] ?? c['full_name'] ?? c['name'] ?? ''),
    tenantId: String(c['tenant_id'] ?? c['unitId'] ?? c['unit'] ?? ''),
    roles: (c['roles'] as string[]) ?? (c['role_types'] as string[]) ?? [],
    menuPermissions: [], // fetched dynamically now
    token: accessToken,
    refreshToken,
  };
}

function setCookie(name: string, value: string, maxAge: number) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function hasCookie(name: string): boolean {
  return document.cookie.split('; ').some((cookie) => cookie.startsWith(`${name}=`));
}

/** False when nobody is signed in. A sign-out deletes this cookie before it calls the sign-in service. */
export function hasSignInCookie(): boolean {
  return hasCookie(AUTH_COOKIE);
}

function deleteCookie(name: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0`;
}

function persistSession(user: AuthUser) {
  // We no longer persist token in localStorage due to OWASP compliance
  setCookie(AUTH_COOKIE, 'true', 7 * 24 * 3600); // Simple flag for middleware
}

function clearSession() {
  deleteCookie(AUTH_COOKIE);
  deleteCookie(MENUS_COOKIE);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  // Goes up with every sign-in and sign-out. An answer to a request from before that belongs to an earlier sign-in and is
  // ignored, because it could bring that sign-in back.
  const sessionChangeCount = useRef(0);

  useEffect(() => {
    // Without this cookie the user signed out, also when the proxy could not delete its own cookies.
    if (!hasSignInCookie()) {
      setLoading(false);
      return;
    }

    const countAtStart = sessionChangeCount.current;
    const isOutdated = () => sessionChangeCount.current !== countAtStart;
    // Re-hydrate session from Next.js proxy
    fetch('/api/proxy/iam/session')
      .then((res) => res.json())
      .then((data) => {
        if (isOutdated()) return;
        if (data.authenticated && data.user) {
          const u: AuthUser = {
            userId: String(data.user.userId || ''),
            email: String(data.user.email || ''),
            fullName: String(data.user.name || ''),
            tenantId: String(data.user.tenantId || ''),
            roles: data.user.roles || [],
            menuPermissions: data.user.permissions || [],
            token: data.user.token, // held in memory only
          };

          let savedMenus = [];
          try {
            const match = document.cookie.match(new RegExp('(^| )' + MENUS_COOKIE + '=([^;]+)'));
            if (match) savedMenus = JSON.parse(decodeURIComponent(match[2]));
          } catch (e) {}

          u.menuPermissions = savedMenus.length ? savedMenus : u.menuPermissions;

          setUser(u);
          // Set in api clients in memory
          setWebAuth(u.tenantId, u.token);

          // Background refresh menus
          AuthenticationsClient.getMyMenus(u.token)
            .then((menuRes) => {
              if (isOutdated()) return;
              if (menuRes.status && (menuRes.data as any)?.menuPermissions) {
                const freshMenus = (menuRes.data as any).menuPermissions;
                setUser((prev) => (prev ? { ...prev, menuPermissions: freshMenus } : null));
                setCookie(MENUS_COOKIE, JSON.stringify(freshMenus), 7 * 24 * 3600);
              }
            })
            .catch(() => {
              /* silent fail on bg refresh */
            });
        }
      })
      .finally(() => {
        // A sign-out ends the loading itself.
        if (!isOutdated()) setLoading(false);
      });
  }, []);

  const handleSuccess = useCallback(async (accessToken: string, refreshToken?: string) => {
    sessionChangeCount.current += 1;
    const u = userFromToken(accessToken, refreshToken);

    // Fetch fresh menus after login
    try {
      const menuRes = await AuthenticationsClient.getMyMenus(accessToken);
      if (menuRes.status && (menuRes.data as any)?.menuPermissions) {
        u.menuPermissions = (menuRes.data as any).menuPermissions;
        setCookie(MENUS_COOKIE, JSON.stringify(u.menuPermissions), 7 * 24 * 3600);
      }
    } catch (e) {
      // Fallback empty array; app will handle UI gracefully
      setCookie(MENUS_COOKIE, JSON.stringify([]), 7 * 24 * 3600);
    }

    persistSession(u);
    setWebAuth(u.tenantId, u.token);
    setUser(u);
  }, []);

  const login = useCallback(
    async (username: string, password: string, appId = 'mms') => {
      const res = await AuthenticationsClient.login(username, password, appId);
      if (!res.status || !res.data?.accessToken) {
        throw new Error(res.message || 'Login failed');
      }
      await handleSuccess(res.data.accessToken, res.data.refreshToken);
    },
    [handleSuccess],
  );

  const sendOtp = useCallback(async (username: string) => {
    const res = await AuthenticationsClient.sendOtp(username);
    if (!res.status) throw new Error(res.message || 'Failed to send OTP');
  }, []);

  const verifyOtp = useCallback(
    async (username: string, otp: string, appId?: string) => {
      const res = await AuthenticationsClient.verifyOtp(username, otp, appId);
      if (!res.status || !res.data?.accessToken) {
        throw new Error(res.message || 'OTP verification failed');
      }
      await handleSuccess(res.data.accessToken, res.data.refreshToken);
    },
    [handleSuccess],
  );

  const logout = useCallback(async () => {
    sessionChangeCount.current += 1;
    clearWebAuth();
    clearSession();
    // The answer deletes the session cookies. The login form stays hidden until then, so that it cannot delete those of the
    // next user.
    setLoading(true);
    await AuthenticationsClient.logout(user?.token);
    setUser(null);
    setLoading(false);
    router.replace('/login');
  }, [user, router]);

  return <AuthContext.Provider value={{ user, loading, login, sendOtp, verifyOtp, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
