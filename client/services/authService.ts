import { fetchApi } from './api';

let inFlightProfilePromise: Promise<any> | null = null;
let inFlightScope: 'minimal' | 'full' | null = null;
let cachedProfile: { data: any; scope: 'minimal' | 'full'; timestamp: number } | null = null;
const PROFILE_CACHE_TTL = 30000; // 30 seconds memory cache

export const authService = {
  login: async (data: any) => {
    authService.clearProfileCache();
    return fetchApi('/auth/login', { method: 'POST', body: JSON.stringify(data) });
  },
  verify2FA: async (data: any) => {
    authService.clearProfileCache();
    return fetchApi('/auth/login/verify-2fa', { method: 'POST', body: JSON.stringify(data) });
  },
  register: async (data: any) => {
    authService.clearProfileCache();
    return fetchApi('/auth/register', { method: 'POST', body: JSON.stringify(data) });
  },
  verifyEmail: (token: string) => fetchApi('/auth/verification/verify', { method: 'POST', body: JSON.stringify({ token }) }),
  resendVerification: (email: string) => fetchApi('/auth/verification/resend', { method: 'POST', body: JSON.stringify({ email }) }),
  changePassword: (data: any) => fetchApi('/auth/password', { method: 'PUT', body: JSON.stringify(data) }),
  
  getProfile: async (scope: 'minimal' | 'full' = 'full', forceRefresh = false) => {
    const now = Date.now();
    
    // 1. Return cached profile if valid and matching/exceeding required scope, unless forcing refresh
    if (!forceRefresh && cachedProfile && (now - cachedProfile.timestamp < PROFILE_CACHE_TTL)) {
      if (cachedProfile.scope === 'full' || cachedProfile.scope === scope) {
        return cachedProfile.data;
      }
    }

    // 2. Prevent Double Fetching via In-Flight Promise Reuse IF scope matches or is sufficient
    if (inFlightProfilePromise && !forceRefresh) {
      if (inFlightScope === 'full' || inFlightScope === scope) {
        return inFlightProfilePromise;
      }
    }

    const endpoint = scope === 'full' ? '/auth/me?scope=full' : '/auth/me?scope=minimal';

    inFlightScope = scope;
    inFlightProfilePromise = fetchApi(endpoint)
      .then((data) => {
        cachedProfile = { data, scope, timestamp: Date.now() };
        inFlightProfilePromise = null;
        inFlightScope = null;
        return data;
      })
      .catch((err) => {
        inFlightProfilePromise = null;
        inFlightScope = null;
        throw err;
      });

    return inFlightProfilePromise;
  },

  setCachedProfile: (user: any, scope: 'minimal' | 'full' = 'full') => {
    if (user) {
      cachedProfile = { data: user, scope, timestamp: Date.now() };
    } else {
      cachedProfile = null;
    }
  },

  clearProfileCache: () => {
    cachedProfile = null;
    inFlightProfilePromise = null;
    inFlightScope = null;
  },

  logout: async (capturedRefreshToken?: string) => {
    authService.clearProfileCache();
    const refreshToken = capturedRefreshToken ?? localStorage.getItem('refreshToken');
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    if (refreshToken) {
      try {
        await fetchApi('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) });
      } catch (e) {}
    }
  },
  getSessions: () => fetchApi('/auth/sessions'),
  revokeSession: (id: string) => fetchApi(`/auth/sessions/${id}`, { method: 'DELETE' })
};
