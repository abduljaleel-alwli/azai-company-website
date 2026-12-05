import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { User, UserRole } from '@shared/types';
import { authService } from '../services/authService';
import { clearApiCache } from '../services/api';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string, totpCode?: string) => Promise<any>;
  verify2FA: (preAuthToken: string, totpCode: string) => Promise<any>;
  register: (name: string, email: string, password: string, role: UserRole) => Promise<any>;
  logout: () => Promise<void> | void;
  setUser: (user: User | null) => void;
  isLoading: boolean;
  guestPasswordFlash: string | null;
  setGuestPasswordFlash: (password: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [guestPasswordFlash, setGuestPasswordFlash] = useState<string | null>(null);
  const { cache, mutate: globalMutate } = useSWRConfig();
  const lastSeenTokenRef = useRef<string | null>(
    typeof window !== 'undefined' ? localStorage.getItem('token') : null
  );

  const clearCrossUserCaches = async (preserveAuthKey = false) => {
    clearApiCache();
    authService.clearProfileCache();
    try {
      if (cache && typeof (cache as any).keys === 'function') {
        const keys = Array.from((cache as any).keys());
        for (const k of keys) {
          if (preserveAuthKey && k === 'authUser') continue;
          (cache as any).delete(k);
        }
      }
      await globalMutate(
        (key) => !(preserveAuthKey && key === 'authUser'),
        undefined,
        { revalidate: false }
      );
    } catch {
      // ignore cache purge errors
    }
  };

  const fetcher = async () => {
    const token = localStorage.getItem('token');
    lastSeenTokenRef.current = token;
    if (!token) return null;
    
    try {
      const freshUser = await authService.getProfile('full');
      localStorage.setItem('rasees_user', JSON.stringify(freshUser));
      return freshUser;
    } catch (err: any) {
      const status = err?.response?.status;
      const isAuthError = status === 401 ||
                          status === 403 ||
                          err.message?.includes('401') || 
                          err.message?.includes('403') || 
                          err.message?.includes('User not found') ||
                          err.message?.includes('status 404') ||
                          err.message?.includes('Unauthorized');
      
      if (isAuthError) {
        console.warn("Session expired or user not found, logging out...");
        authService.clearProfileCache();
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('rasees_user');
        lastSeenTokenRef.current = null;
        clearApiCache();
      }
      return null;
    }
  };

  const { data: user, mutate, isLoading, isValidating } = useSWR(
    'authUser',
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 15000,
      keepPreviousData: false,
    }
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const triggerResync = () => {
      authService.clearProfileCache();
      void clearCrossUserCaches(true).then(() => mutate());
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'token' || e.key === 'rasees_user' || e.key === null) {
        const nextToken = localStorage.getItem('token');
        if (nextToken !== lastSeenTokenRef.current || e.key === 'rasees_user' || e.key === null) {
          lastSeenTokenRef.current = nextToken;
          triggerResync();
        }
      }
    };

    const checkTokenDrift = () => {
      const nextToken = localStorage.getItem('token');
      if (nextToken !== lastSeenTokenRef.current) {
        lastSeenTokenRef.current = nextToken;
        triggerResync();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkTokenDrift();
      }
    };

    const handleAuthResync = () => {
      lastSeenTokenRef.current = localStorage.getItem('token');
      triggerResync();
    };

    const handleTokenUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      lastSeenTokenRef.current = detail?.token ?? localStorage.getItem('token');
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', checkTokenDrift);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('rasees:auth-resync', handleAuthResync);
    window.addEventListener('rasees:token-updated', handleTokenUpdated);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', checkTokenDrift);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('rasees:auth-resync', handleAuthResync);
      window.removeEventListener('rasees:token-updated', handleTokenUpdated);
    };
  }, [mutate]);

  const setUser = (u: User | null) => {
    mutate(u, false);
    authService.setCachedProfile(u);
  };

  const login = async (email: string, password: string, totpCode?: string) => {
    try {
      const res = await authService.login({ email, password, totpCode });
      
      if (res.requires2FA) {
         return { requires2FA: true, preAuthToken: res.preAuthToken };
      }
      
      // Clear any stale caches from any previous logged-in user before fetching the new profile
      await clearCrossUserCaches(false);

      const { token, refreshToken } = res;
      lastSeenTokenRef.current = token;
      localStorage.setItem('token', token);
      if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
      
      const loggedInUser = await fetcher();
      if (loggedInUser) {
        setUser(loggedInUser);
        return { user: loggedInUser, token };
      }
      return { user: null, token };
    } catch (err: any) {
      if (err.data?.error === 'REQUIRES_2FA' || err.message === 'REQUIRES_2FA') {
          const error2fa: any = new Error('REQUIRES_2FA');
          error2fa.is2FA = true;
          throw error2fa;
      }
      throw err;
    }
  };

  const verify2FA = async (preAuthToken: string, totpCode: string) => {
      const { token, refreshToken } = await authService.verify2FA({ preAuthToken, totpCode });
      await clearCrossUserCaches(false);
      lastSeenTokenRef.current = token;
      localStorage.setItem('token', token);
      if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
      
      const verifiedUser = await fetcher();
      if (verifiedUser) {
        setUser(verifiedUser);
      }
      return { user: verifiedUser || null, token };
  };

  const register = async (name: string, email: string, password: string, role: UserRole) => {
    try {
      const response = await authService.register({ name, email, password, role });
      if (response.token) {
        await clearCrossUserCaches(false);
        lastSeenTokenRef.current = response.token;
        localStorage.setItem('token', response.token);
        if (response.refreshToken) localStorage.setItem('refreshToken', response.refreshToken);
        const registeredUser = await fetcher();
        if (registeredUser) setUser(registeredUser);
      }
      return response;
    } catch (err: any) {
      throw new Error(err.message || 'فشل التسجيل');
    }
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    lastSeenTokenRef.current = null;
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('rasees_user');
    localStorage.removeItem('rasees_products');
    localStorage.removeItem('rasees_cart');
    authService.clearProfileCache();
    await mutate(null, { revalidate: false });
    void clearCrossUserCaches(true);
    void authService.logout(refreshToken || undefined);
  };

  return (
    <AuthContext.Provider value={{ 
      user: user || null, 
      login, 
      verify2FA, 
      register, 
      logout, 
      setUser, 
      isLoading: isLoading && isValidating, 
      guestPasswordFlash, 
      setGuestPasswordFlash 
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
