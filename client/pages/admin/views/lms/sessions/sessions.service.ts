import useSWR, { mutate } from "swr";
import {
  ActivePlaybackSession,
  DeviceLimitPolicy,
  SessionRevocationLog,
  IpShiftAlert,
} from "./sessions.types";
import { fetchApi } from "@client/services/api";

const BASE_URL = "/api/admin/domain/lms/sessions";
const API_BASE = "/admin/domain/lms/sessions";

// Unified SWR Fetcher via fetchApi
const fetcher = async (url: string) => {
  const endpoint = url.startsWith("/api") ? url.replace(/^\/api/, "") : url;
  return fetchApi(endpoint, { _skipCache: true });
};

/* ============================================================================
 * SWR Custom Hooks (Automatic Deduplication, Caching & Stale-While-Revalidate)
 * ============================================================================ */

export interface ActiveSessionsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  filterTab?: "ALL" | "PLAYBACK" | "WEB" | "MULTI" | "RECENT";
  sortBy?: "createdAt" | "lastHeartbeat" | "userName" | "ipAddress";
  sortOrder?: "asc" | "desc";
}

export interface ActiveSessionsResponse {
  sessions: ActivePlaybackSession[];
  pagination: {
    totalItems: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    nextPage: number | null;
    prevPage: number | null;
  };
  kpis: {
    totalSessions: number;
    playbackCount: number;
    webCount: number;
    uniqueUsersCount: number;
    uniqueIpsCount: number;
    multiSessionUsersCount: number;
  };
  userSessionCounts: Record<string, number>;
}

/**
 * Hook for fetching active streaming & web sessions
 */
export function useActiveSessions(params?: ActiveSessionsQueryParams, refreshInterval: number = 0) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", String(params.page));
  if (params?.limit) queryParams.set("limit", String(params.limit));
  if (params?.search) queryParams.set("search", params.search);
  if (params?.filterTab) queryParams.set("filterTab", params.filterTab);
  if (params?.sortBy) queryParams.set("sortBy", params.sortBy);
  if (params?.sortOrder) queryParams.set("sortOrder", params.sortOrder);

  const queryString = queryParams.toString();
  const url = `${BASE_URL}/active${queryString ? `?${queryString}` : ""}`;

  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR(
    url,
    async (endpoint: string) => {
      const json = await fetcher(endpoint);
      return {
        sessions: (json.sessions || []) as ActivePlaybackSession[],
        pagination: json.pagination || {
          totalItems: 0,
          totalPages: 1,
          currentPage: 1,
          pageSize: params?.limit || 10,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
        kpis: json.kpis || {
          totalSessions: 0,
          playbackCount: 0,
          webCount: 0,
          uniqueUsersCount: 0,
          uniqueIpsCount: 0,
          multiSessionUsersCount: 0,
        },
        userSessionCounts: json.userSessionCounts || {},
      } as ActiveSessionsResponse;
    },
    {
      refreshInterval,
      dedupingInterval: 3000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    }
  );

  return {
    data,
    sessions: data?.sessions || [],
    pagination: data?.pagination || {
      totalItems: 0,
      totalPages: 1,
      currentPage: 1,
      pageSize: params?.limit || 10,
      hasNextPage: false,
      hasPrevPage: false,
      nextPage: null,
      prevPage: null,
    },
    kpis: data?.kpis || {
      totalSessions: 0,
      playbackCount: 0,
      webCount: 0,
      uniqueUsersCount: 0,
      uniqueIpsCount: 0,
      multiSessionUsersCount: 0,
    },
    userSessionCounts: data?.userSessionCounts || {},
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

export interface DeviceLimitsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  deviceFilter?: "ALL" | "EXCEEDED" | "MULTI_DEVICE" | "SINGLE_DEVICE" | "OFFLINE";
  actionOnExceed?: "ALL" | "EVICT_OLDEST" | "BLOCK_NEW";
  role?: "ALL" | "CLIENT" | "INSTRUCTOR" | "ADMIN" | "SUPER_ADMIN";
  sortBy?: "createdAt" | "name" | "email" | "activeSessionsCount";
  sortOrder?: "asc" | "desc";
}

export interface UserDeviceLimitRecord {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  accountStatus: string;
  activeWebSessionsCount: number;
  activeStreamSessionsCount: number;
  totalActiveSessions: number;
  maxConcurrentWebSessions: number;
  maxConcurrentStreamSessions: number;
  actionOnExceed: string;
  isExceeded: boolean;
  lastActiveSessionAt: string | null;
  createdAt: string;
}

export interface DeviceLimitsResponse {
  policy: DeviceLimitPolicy;
  policies: DeviceLimitPolicy[];
  users: UserDeviceLimitRecord[];
  pagination: {
    totalItems: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    nextPage: number | null;
    prevPage: number | null;
  };
  kpis: {
    totalUsers: number;
    totalActiveWebSessions: number;
    totalActiveStreamSessions: number;
    totalActiveSessions: number;
    maxWebPolicy: number;
    maxStreamPolicy: number;
    actionOnExceed: string;
    enforceFingerprint: boolean;
    strictIpShift: boolean;
  };
}

/**
 * Hook for fetching device security policy controls
 */
export function useDeviceLimits(_params?: DeviceLimitsQueryParams) {
  const url = `${BASE_URL}/device-limits`;

  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR(
    ["device-limits", url],
    async ([, endpoint]: [string, string]) => {
      const json = await fetcher(endpoint);
      return {
        policy: json.policy || (json.policies && json.policies[0]) || {},
        policies: (json.policies || []) as DeviceLimitPolicy[],
      } as DeviceLimitsResponse;
    },
    {
      dedupingInterval: 3000,
      keepPreviousData: true,
    }
  );

  return {
    data,
    policy: data?.policy,
    policies: data?.policies || [],
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

export interface RevocationHistoryQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  filterType?: "ALL" | "SYSTEM" | "ADMIN" | "RECENT";
  startDate?: string;
  endDate?: string;
}

export interface RevocationHistoryResponse {
  revocations: SessionRevocationLog[];
  pagination: {
    totalItems: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    nextPage: number | null;
    prevPage: number | null;
  };
  kpis: {
    total: number;
    uniqueUsers: number;
    systemEvictions: number;
    adminRevocations: number;
  };
}

/**
 * Hook for fetching forensic revocation history logs
 */
export function useRevocationHistory(params?: RevocationHistoryQueryParams) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", String(params.page));
  if (params?.limit) queryParams.set("limit", String(params.limit));
  if (params?.search) queryParams.set("search", params.search);
  if (params?.filterType) queryParams.set("filterType", params.filterType);
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);

  const queryString = queryParams.toString();
  const url = `${BASE_URL}/revocations${queryString ? `?${queryString}` : ""}`;

  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR(
    ["revocations", url],
    async ([, endpoint]: [string, string]) => {
      const json = await fetcher(endpoint);
      return {
        revocations: (json.revocations || []) as SessionRevocationLog[],
        pagination: json.pagination || {
          totalItems: 0,
          totalPages: 1,
          currentPage: 1,
          pageSize: params?.limit || 10,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
        kpis: json.kpis || {
          total: 0,
          uniqueUsers: 0,
          systemEvictions: 0,
          adminRevocations: 0,
        },
      } as RevocationHistoryResponse;
    },
    {
      dedupingInterval: 3000,
      keepPreviousData: true,
    }
  );

  return {
    data,
    revocations: data?.revocations || [],
    pagination: data?.pagination || {
      totalItems: 0,
      totalPages: 1,
      currentPage: 1,
      pageSize: params?.limit || 10,
      hasNextPage: false,
      hasPrevPage: false,
      nextPage: null,
      prevPage: null,
    },
    kpis: data?.kpis || {
      total: 0,
      uniqueUsers: 0,
      systemEvictions: 0,
      adminRevocations: 0,
    },
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

export interface IpAlertsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  severity?: string;
  startDate?: string;
  endDate?: string;
}

export interface IpAlertsResponse {
  alerts: IpShiftAlert[];
  pagination: {
    totalItems: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    nextPage: number | null;
    prevPage: number | null;
  };
  kpis: {
    total: number;
    criticalCount: number;
    highCount: number;
    mediumCount: number;
    uniqueUsers: number;
    minTimeSec: number;
  };
}

/**
 * Hook for fetching IP shift alerts
 */
export function useIpShiftAlerts(params?: IpAlertsQueryParams, refreshInterval: number = 0) {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", String(params.page));
  if (params?.limit) queryParams.set("limit", String(params.limit));
  if (params?.search) queryParams.set("search", params.search);
  if (params?.severity && params.severity !== "ALL") queryParams.set("severity", params.severity);
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);

  const queryString = queryParams.toString();
  const url = `${BASE_URL}/ip-alerts${queryString ? `?${queryString}` : ""}`;

  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR(
    ["ip-alerts", url],
    async ([, endpoint]: [string, string]) => {
      const json = await fetcher(endpoint);
      return {
        alerts: (json.alerts || []) as IpShiftAlert[],
        pagination: json.pagination || {
          totalItems: 0,
          totalPages: 1,
          currentPage: 1,
          pageSize: params?.limit || 10,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
        kpis: json.kpis || {
          total: 0,
          criticalCount: 0,
          highCount: 0,
          mediumCount: 0,
          uniqueUsers: 0,
          minTimeSec: 0,
        },
      } as IpAlertsResponse;
    },
    {
      refreshInterval,
      dedupingInterval: 3000,
      keepPreviousData: true,
    }
  );

  return {
    data,
    alerts: data?.alerts || [],
    pagination: data?.pagination || {
      totalItems: 0,
      totalPages: 1,
      currentPage: 1,
      pageSize: params?.limit || 10,
      hasNextPage: false,
      hasPrevPage: false,
      nextPage: null,
      prevPage: null,
    },
    kpis: data?.kpis || {
      total: 0,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 0,
      uniqueUsers: 0,
      minTimeSec: 0,
    },
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

/* ============================================================================
 * Imperative Mutation Methods & Backward-Compatible Async Helpers
 * ============================================================================ */

export async function fetchActiveSessions(): Promise<ActivePlaybackSession[]> {
  const data = await fetcher(`${BASE_URL}/active`);
  return data.sessions || [];
}

export async function revokeSession(sessionId: string, reason?: string): Promise<void> {
  await fetchApi(`${API_BASE}/${sessionId}/revoke`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify({ reason: reason || "Revoked manually by Admin" }),
  });

  // Trigger global SWR cache invalidation for active sessions and revocations
  mutate((key) => typeof key === "string" && (key.startsWith(`${BASE_URL}/active`) || key.includes("revocations")));
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await fetchApi(`${API_BASE}/user/${userId}/revoke-all`, {
    method: "POST",
    _skipCache: true,
  });

  // Trigger global SWR cache invalidation
  mutate((key) => typeof key === "string" && (key.startsWith(`${BASE_URL}/active`) || key.includes("revocations")));
}

export async function fetchDeviceLimits(): Promise<DeviceLimitPolicy[]> {
  const data = await fetcher(`${BASE_URL}/device-limits`);
  return data.policies || [];
}

export async function updateDeviceLimits(data: Partial<DeviceLimitPolicy>): Promise<void> {
  await fetchApi(`${API_BASE}/device-limits`, {
    method: "PUT",
    _skipCache: true,
    body: JSON.stringify(data),
  });

  // Invalidate device limits policy SWR cache
  mutate((key) => (Array.isArray(key) && key[0] === "device-limits") || key === `${BASE_URL}/device-limits`);
}

export async function fetchRevocationHistory(params?: RevocationHistoryQueryParams): Promise<RevocationHistoryResponse> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", String(params.page));
  if (params?.limit) queryParams.set("limit", String(params.limit));
  if (params?.search) queryParams.set("search", params.search);
  if (params?.filterType) queryParams.set("filterType", params.filterType);
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);

  const queryString = queryParams.toString();
  const url = `${BASE_URL}/revocations${queryString ? `?${queryString}` : ""}`;
  const data = await fetcher(url);

  return {
    revocations: data.revocations || [],
    pagination: data.pagination || {
      totalItems: 0,
      totalPages: 1,
      currentPage: 1,
      pageSize: params?.limit || 10,
      hasNextPage: false,
      hasPrevPage: false,
      nextPage: null,
      prevPage: null,
    },
    kpis: data.kpis || {
      total: 0,
      uniqueUsers: 0,
      systemEvictions: 0,
      adminRevocations: 0,
    },
  };
}

export async function fetchIpShiftAlerts(params?: IpAlertsQueryParams): Promise<IpAlertsResponse> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set("page", String(params.page));
  if (params?.limit) queryParams.set("limit", String(params.limit));
  if (params?.search) queryParams.set("search", params.search);
  if (params?.severity && params.severity !== "ALL") queryParams.set("severity", params.severity);
  if (params?.startDate) queryParams.set("startDate", params.startDate);
  if (params?.endDate) queryParams.set("endDate", params.endDate);

  const queryString = queryParams.toString();
  const url = `${BASE_URL}/ip-alerts${queryString ? `?${queryString}` : ""}`;
  const data = await fetcher(url);

  return {
    alerts: data.alerts || [],
    pagination: data.pagination || {
      totalItems: 0,
      totalPages: 1,
      currentPage: 1,
      pageSize: params?.limit || 10,
      hasNextPage: false,
      hasPrevPage: false,
      nextPage: null,
      prevPage: null,
    },
    kpis: data.kpis || {
      total: 0,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 0,
      uniqueUsers: 0,
      minTimeSec: 0,
    },
  };
}
