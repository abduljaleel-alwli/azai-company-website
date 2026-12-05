import {
  CourseEnrollment,
  EntitlementAuditLog,
  ManualGrantPayload,
  UpdateStatusPayload,
  ExtendSubscriptionPayload,
  FetchEnrollmentsFilters,
  EnrollmentsResponse,
} from "./entitlements.types";
import { fetchApi } from "@client/services/api";

const BASE_URL = "/admin/domain/lms/entitlements";

// Request Deduplication & In-Memory Response Caching
const inFlightRequests = new Map<string, Promise<any>>();
const responseCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL_MS = 10000; // 10 seconds TTL

export function clearEntitlementsCache(): void {
  responseCache.clear();
  inFlightRequests.clear();
}

export async function fetchAllEnrollments(
  filters?: FetchEnrollmentsFilters,
  forceRefresh: boolean = false
): Promise<EnrollmentsResponse> {
  const token = localStorage.getItem("token");
  const query = new URLSearchParams({
    search: filters?.search || "",
    status: filters?.status || "ALL",
    courseId: filters?.courseId || "ALL",
    page: String(filters?.page || 1),
    limit: String(filters?.limit || 12),
    sortBy: filters?.sortBy || "createdAt",
    sortOrder: filters?.sortOrder || "desc",
  }).toString();

  const cacheKey = `enrollments:${query}`;

  if (!forceRefresh) {
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    if (inFlightRequests.has(cacheKey)) {
      return inFlightRequests.get(cacheKey)!;
    }
  }

  const fetchPromise = (async () => {
    try {
      const data = await fetchApi(`${BASE_URL}/all?${query}`, { _skipCache: true });
      const formatted: EnrollmentsResponse = {
        enrollments: data.enrollments || [],
        pagination: data.pagination || {
          total: data.enrollments?.length || 0,
          totalPages: 1,
          page: 1,
          limit: filters?.limit || 12,
          hasNextPage: false,
          hasPrevPage: false,
        },
        stats: data.stats || {
          total: 0,
          active: 0,
          grace: 0,
          pending: 0,
          expired: 0,
          suspended: 0,
          cancelled: 0,
        },
      };

      responseCache.set(cacheKey, { data: formatted, timestamp: Date.now() });
      return formatted;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, fetchPromise);
  return fetchPromise;
}

export async function grantAccessManually(payload: ManualGrantPayload): Promise<CourseEnrollment> {
  clearEntitlementsCache();
  const data = await fetchApi(`${BASE_URL}/grant`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.enrollment;
}

export async function updateSubscriptionStatus(payload: UpdateStatusPayload): Promise<CourseEnrollment> {
  clearEntitlementsCache();
  const data = await fetchApi(`${BASE_URL}/update-status`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.enrollment;
}

export async function extendSubscription(payload: ExtendSubscriptionPayload): Promise<CourseEnrollment> {
  clearEntitlementsCache();
  const data = await fetchApi(`${BASE_URL}/extend`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.enrollment;
}

export async function revokeAccessManually(userId: string, courseId: string, reason?: string): Promise<void> {
  clearEntitlementsCache();
  await fetchApi(`${BASE_URL}/revoke`, {
    method: "POST",
    body: JSON.stringify({ userId, courseId, reason }),
  });
}

export async function syncExpiredSubscriptions(): Promise<{ processedAt: string; expiredCount: number }> {
  clearEntitlementsCache();
  return fetchApi(`${BASE_URL}/sync-expired`, {
    method: "POST",
  });
}

export async function fetchEntitlementAuditLogs(): Promise<EntitlementAuditLog[]> {
  const cacheKey = "audit-logs";
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)!;
  }

  const promise = (async () => {
    try {
      const data = await fetchApi(`${BASE_URL}/audit-logs`, { _skipCache: true });
      return data?.logs || [];
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

