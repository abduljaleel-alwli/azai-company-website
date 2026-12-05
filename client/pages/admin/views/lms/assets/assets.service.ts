import useSWR, { mutate } from "swr";
import { fetchApi } from "@client/services/api";
import { MediaAsset, MediaAssetStats, BunnyLibraryItem, BunnyVideoItem } from "./assets.types";

const BASE_URL = "/api/admin/domain/lms/assets";
const API_BASE = "/admin/domain/lms/assets";
const VAAS_BASE_URL = "/api/admin/vaas";
const VAAS_API_BASE = "/admin/vaas";

/**
 * Custom SWR Hook for Media Assets with Server-Side Filtering, Pagination & Deduplication
 */
export function useMediaAssets(params: {
  search?: string;
  fileType?: string;
  folder?: string;
  providerKey?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
}) {
  const query = new URLSearchParams();
  if (params.search && params.search.trim() !== "") query.append("search", params.search.trim());
  if (params.fileType && params.fileType !== "ALL") query.append("fileType", params.fileType);
  if (params.folder && params.folder !== "ALL") query.append("folder", params.folder);
  if (params.providerKey && params.providerKey !== "ALL") query.append("providerKey", params.providerKey);
  if (params.sortBy) query.append("sortBy", params.sortBy);
  if (params.page) query.append("page", String(params.page));
  if (params.limit) query.append("limit", String(params.limit));

  const url = `${BASE_URL}?${query.toString()}`;

  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR(
    url,
    (endpoint: string) => fetchApi(endpoint.replace(/^\/api/, ""), { _skipCache: true }),
    {
      dedupingInterval: 3000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    }
  );

  return {
    assets: (data?.assets || []) as MediaAsset[],
    pagination: data?.pagination || {
      totalItems: 0,
      totalPages: 1,
      page: params.page || 1,
      limit: params.limit || 24,
      hasNextPage: false,
      hasPrevPage: false,
    },
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

export async function fetchMediaAssets(params: {
  search?: string;
  fileType?: string;
  folder?: string;
  providerKey?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{
  assets: MediaAsset[];
  pagination: {
    totalItems: number;
    totalPages: number;
    page: number;
    limit: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}> {
  const query = new URLSearchParams();
  if (params.search) query.append("search", params.search);
  if (params.fileType && params.fileType !== "ALL") query.append("fileType", params.fileType);
  if (params.folder && params.folder !== "ALL") query.append("folder", params.folder);
  if (params.providerKey && params.providerKey !== "ALL") query.append("providerKey", params.providerKey);
  if (params.sortBy) query.append("sortBy", params.sortBy);
  if (params.page) query.append("page", String(params.page));
  if (params.limit) query.append("limit", String(params.limit));

  const data = await fetchApi(`${API_BASE}?${query.toString()}`, { _skipCache: true });
  return data || {
    assets: [],
    pagination: { totalItems: 0, totalPages: 1, page: 1, limit: 24, hasNextPage: false, hasPrevPage: false },
  };
}

export async function fetchMediaStats(): Promise<MediaAssetStats> {
  const data = await fetchApi(`${API_BASE}/stats`, { _skipCache: true });
  return data?.stats || { totalAssets: 0, videoCount: 0, documentCount: 0, imageCount: 0, totalSizeMb: 0 };
}

export async function uploadMediaFiles(formData: FormData): Promise<{ message: string; assets: MediaAsset[] }> {
  return fetchApi(`${API_BASE}/upload`, {
    method: "POST",
    body: formData,
  });
}

export async function createMediaAsset(payload: Partial<MediaAsset>): Promise<MediaAsset> {
  const data = await fetchApi(`${API_BASE}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.asset;
}

export interface EntityReferenceItem {
  entityType:
    | "MediaAsset"
    | "Course"
    | "Lesson"
    | "Product"
    | "Category"
    | "Portfolio"
    | "SiteSettings"
    | "CertificateTemplate"
    | "User";
  id: string;
  field: string;
  title?: string;
}

export interface AssetReferenceInfo {
  hasReferences: boolean;
  referenceCount: number;
  lessonsCount: number;
  totalReferences: number;
  references: EntityReferenceItem[];
  isSafeToDelete: boolean;
}

export async function fetchAssetReferences(id: string): Promise<AssetReferenceInfo> {
  return fetchApi(`${API_BASE}/${id}/references`, { _skipCache: true });
}

export async function updateMediaAsset(id: string, payload: Partial<MediaAsset>): Promise<MediaAsset> {
  const data = await fetchApi(`${API_BASE}/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return data.asset;
}

export async function deleteMediaAsset(id: string, options: { force?: boolean } = {}): Promise<void> {
  const url = options.force ? `${API_BASE}/${id}?force=true` : `${API_BASE}/${id}`;
  await fetchApi(url, { method: "DELETE" });
}

export async function bulkDeleteMediaAssets(ids: string[], options: { force?: boolean; skipReferenced?: boolean } = {}): Promise<{ message: string; count: number; countSkipped?: number }> {
  return fetchApi(`${API_BASE}/bulk-delete`, {
    method: "POST",
    body: JSON.stringify({ ids, force: options.force, skipReferenced: options.skipReferenced !== false }),
  });
}

/**
 * Resumable Chunked Upload for Large Media Assets (up to 1GB+)
 * Slices large files into 5MB chunks and uploads sequentially with automatic retries and progress calculation.
 */
export async function uploadMediaFileResumable(
  file: File,
  metadata: { title?: string; tags?: string; description?: string; altText?: string; folder?: string },
  onProgress?: (percent: number, speedMbps: string, statusText: string) => void
): Promise<MediaAsset> {
  const chunkSize = 5 * 1024 * 1024; // 5 MB per chunk
  const totalChunks = Math.ceil(file.size / chunkSize);
  const fileId = `up_${Date.now()}_${Math.random().toString(36).substring(2, 10)}_${Math.random().toString(36).substring(2, 10)}`;
  const startTime = Date.now();
  let uploadedBytes = 0;

  for (let index = 0; index < totalChunks; index++) {
    const start = index * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const blob = file.slice(start, end);

    let attempts = 0;
    let success = false;
    let lastError = null;

    while (attempts < 3 && !success) {
      attempts++;
      try {
        const formData = new FormData();
        formData.append("chunk", blob, file.name);
        formData.append("fileId", fileId);
        formData.append("chunkIndex", String(index));
        formData.append("totalChunks", String(totalChunks));
        formData.append("filename", file.name);
        formData.append("title", metadata.title || file.name);
        formData.append("folder", metadata.folder || "general");
        formData.append("tags", metadata.tags || "");
        formData.append("description", metadata.description || "");
        formData.append("altText", metadata.altText || "");

        const data = await fetchApi(`${API_BASE}/upload-chunk`, {
          method: "POST",
          body: formData,
        });

        success = true;
        uploadedBytes += blob.size;

        if (onProgress) {
          const percent = Math.min(Math.round((uploadedBytes / file.size) * 100), 100);
          const elapsedSec = (Date.now() - startTime) / 1000 || 1;
          const speedMbps = ((uploadedBytes / 1024 / 1024) / elapsedSec).toFixed(2);
          const statusText = index === totalChunks - 1 ? "جاري تجميع الملف وفحصه أمنياً..." : `تم رفع الجزء ${index + 1} من ${totalChunks}`;
          onProgress(percent, `${speedMbps} MB/s`, statusText);
        }

        if (data.completed && data.asset) {
          return data.asset;
        }
      } catch (err: any) {
        lastError = err;
        if (attempts >= 3) {
          throw new Error(err.message || `فشل رفع الجزء رقم ${index + 1} بعد 3 محاولات.`);
        }
        await new Promise((r) => setTimeout(r, 1000 * attempts));
      }
    }
  }

  throw new Error("لم يتم إتمام معالجة الملف على الخادم.");
}

export async function syncBunnyVideoToLibrary(payload: {
  title: string;
  guid: string;
  libraryId: number | string;
  durationSeconds?: number;
  resolution?: string;
  thumbnailUrl?: string;
  playbackUrl?: string;
}): Promise<MediaAsset> {
  const data = await fetchApi(`${API_BASE}/sync-bunny`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.asset;
}

/**
 * Custom SWR Hook for Bunny Libraries (Deduplicated & Cached)
 */
export function useBunnyLibraries() {
  const url = `${VAAS_BASE_URL}/bunny/libraries`;
  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR(
    url,
    async (endpoint: string) => {
      const json = await fetchApi(endpoint.replace(/^\/api/, ""), { _skipCache: true });
      return json?.libraries || (Array.isArray(json) ? json : []);
    },
    {
      dedupingInterval: 3000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    }
  );

  return {
    libraries: (data || []) as BunnyLibraryItem[],
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

/**
 * Custom SWR Hook for Bunny Stream Videos (Server-Side Filtering, Pagination & Deduplication)
 */
export function useBunnyVideos(
  libraryId?: string | number | null,
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    orderBy?: string;
  } = {}
) {
  const query = new URLSearchParams();
  if (params.page) query.append("page", String(params.page));
  if (params.perPage) query.append("perPage", String(params.perPage));
  if (params.search && params.search.trim() !== "") query.append("search", params.search.trim());
  if (params.orderBy) query.append("orderBy", params.orderBy);

  const url = libraryId ? `${VAAS_BASE_URL}/bunny/libraries/${libraryId}/videos?${query.toString()}` : null;

  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR(
    url,
    (endpoint: string) => fetchApi(endpoint.replace(/^\/api/, ""), { _skipCache: true }),
    {
      dedupingInterval: 3000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    }
  );

  const totalItems = data?.totalItems || 0;
  const itemsPerPage = data?.itemsPerPage || params.perPage || 12;
  const currentPage = data?.currentPage || params.page || 1;
  const totalPages = data?.totalPages || Math.ceil(totalItems / itemsPerPage) || 1;

  return {
    videos: (data?.videos || []) as BunnyVideoItem[],
    pagination: {
      totalItems,
      totalPages,
      currentPage,
      itemsPerPage,
      hasNextPage: data?.hasNextPage ?? currentPage < totalPages,
      hasPrevPage: data?.hasPrevPage ?? currentPage > 1,
    },
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

export async function fetchBunnyLibraries(): Promise<{ libraries: BunnyLibraryItem[]; error?: string }> {
  try {
    const data = await fetchApi(`${VAAS_API_BASE}/bunny/libraries`, { _skipCache: true });
    const libs = data?.libraries || (Array.isArray(data) ? data : []);
    return { libraries: libs, error: undefined };
  } catch (err: any) {
    return { libraries: [], error: err.message || "حدث خطأ في الاتصال بالسيرفر أثناء جلب المكتبات" };
  }
}

export async function fetchBunnyVideos(
  libraryId: string | number,
  params: { page?: number; perPage?: number; search?: string; orderBy?: string } = {}
): Promise<{
  videos: BunnyVideoItem[];
  pagination?: {
    totalItems: number;
    totalPages: number;
    currentPage: number;
    itemsPerPage: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  error?: string;
}> {
  try {
    const query = new URLSearchParams();
    if (params.page) query.append("page", String(params.page));
    if (params.perPage) query.append("perPage", String(params.perPage));
    if (params.search) query.append("search", params.search);
    if (params.orderBy) query.append("orderBy", params.orderBy);

    const data = await fetchApi(`${VAAS_API_BASE}/bunny/libraries/${libraryId}/videos?${query.toString()}`, { _skipCache: true });
    const vids = data?.videos || data?.items || (Array.isArray(data) ? data : []);
    return {
      videos: vids,
      pagination: {
        totalItems: data?.totalItems || vids.length,
        totalPages: data?.totalPages || 1,
        currentPage: data?.currentPage || 1,
        itemsPerPage: data?.itemsPerPage || 12,
        hasNextPage: Boolean(data?.hasNextPage),
        hasPrevPage: Boolean(data?.hasPrevPage),
      },
      error: undefined,
    };
  } catch (err: any) {
    return { videos: [], error: err.message || "حدث خطأ في الاتصال بالسيرفر أثناء جلب الفيديوهات" };
  }
}

export async function fetchBunnyLibraryStats(libraryId: string | number): Promise<{ stats: any | null; error?: string }> {
  try {
    const data = await fetchApi(`${VAAS_API_BASE}/bunny/libraries/${libraryId}/stats`, { _skipCache: true });
    return { stats: data, error: undefined };
  } catch (err: any) {
    return { stats: null, error: err.message || "حدث خطأ في الاتصال بالسيرفر أثناء جلب إحصائيات المكتبة" };
  }
}

