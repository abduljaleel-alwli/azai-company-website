import useSWR, { mutate } from "swr";
import { VaasProviderConfig, WatermarkRule } from "./vaas.types";
import { fetchApi } from "@client/services/api";

const BASE_URL = "/api/admin/domain/lms/vaas";
const API_BASE = "/admin/domain/lms/vaas";

const fetcher = async (url: string) => {
  const endpoint = url.startsWith("/api") ? url.replace(/^\/api/, "") : url;
  const data = await fetchApi(endpoint, { _skipCache: true });
  return data?.configs || [];
};

/**
 * Custom SWR Hook for VaaS Provider Configs (Automatic Deduplication & Caching)
 */
export function useVaasConfigs() {
  const { data, error, isLoading, isValidating, mutate: revalidate } = useSWR<VaasProviderConfig[]>(
    `${BASE_URL}/configs`,
    fetcher,
    {
      dedupingInterval: 3000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    }
  );

  return {
    configs: data || [],
    isLoading,
    isValidating,
    error,
    mutate: revalidate,
  };
}

export async function fetchVaasConfigs(): Promise<VaasProviderConfig[]> {
  return fetcher(`${BASE_URL}/configs`);
}

export async function saveVaasConfig(config: VaasProviderConfig): Promise<VaasProviderConfig> {
  const data = await fetchApi(`${API_BASE}/configs`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(config),
  });

  // Revalidate SWR cache
  mutate(`${BASE_URL}/configs`);
  return data.config;
}

export async function fetchVaasLibraryName(providerKey: string, libraryId: string): Promise<{ name: string }> {
  return fetchApi(`${API_BASE}/library-name`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify({ providerKey, libraryId }),
  });
}

export async function testVaasConnection(providerKey: string, apiKey?: string, libraryId?: string): Promise<{ connected: boolean; message?: string; error?: string }> {
  try {
    return await fetchApi(`${API_BASE}/test-connection`, {
      method: "POST",
      _skipCache: true,
      body: JSON.stringify({ providerKey, apiKey, libraryId }),
    });
  } catch (err: any) {
    if (err?.response?.data && (err.response.data.error || err.response.data.connected === false)) {
      return err.response.data;
    }
    throw new Error(err?.message || "فشل اختبار الاتصال بالمزود");
  }
}

export async function syncVaasLibraries(providerKey: string, apiKey?: string, libraryId?: string): Promise<{ success: boolean; libraries: any[]; message: string; config?: VaasProviderConfig }> {
  return fetchApi(`${API_BASE}/sync-libraries`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify({ providerKey, apiKey, libraryId }),
  });
}

// [AUDIT_FLAG: UNUSED_CODE] - Mock watermark rules fallback purged.
export async function fetchWatermarkRules(): Promise<WatermarkRule[]> {
  try {
    const data = await fetchApi(`${API_BASE}/watermark-rules`, { _skipCache: true });
    return data?.rules || [];
  } catch {
    return [];
  }
}

export async function saveWatermarkRules(rules: WatermarkRule[]): Promise<void> {
  await fetchApi(`${API_BASE}/watermark-rules`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify({ rules }),
  });
}
