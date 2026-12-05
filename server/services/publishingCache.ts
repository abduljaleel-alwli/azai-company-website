/**
 * High-Throughput Publishing & Scheduling Response Cache
 * Caches calendar and matrix query results in memory with sub-millisecond retrieval
 * and instant tag/prefix-based invalidation upon any content mutation.
 */

interface CacheEntry<T> {
  data: T;
  cachedAt: number;
  expiresAt: number;
}

class PublishingCacheManager {
  private cache = new Map<string, CacheEntry<any>>();
  private readonly DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes TTL
  private readonly MAX_CACHE_ENTRIES = 2000;

  /**
   * Generates a deterministic cache key based on query parameters and user context
   */
  public makeKey(prefix: string, params: Record<string, any>): string {
    const sortedKeys = Object.keys(params).sort();
    const serialized = sortedKeys.map((k) => `${k}=${params[k] ?? ""}`).join("&");
    return `${prefix}:${serialized}`;
  }

  /**
   * Retrieves cached data if available and fresh
   */
  public get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data as T;
  }

  /**
   * Stores data in cache
   */
  public set<T>(key: string, data: T, ttlMs = this.DEFAULT_TTL_MS): void {
    if (this.cache.size >= this.MAX_CACHE_ENTRIES) {
      // Evict oldest entry
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }

    this.cache.set(key, {
      data,
      cachedAt: Date.now(),
      expiresAt: Date.now() + ttlMs,
    });
  }

  /**
   * Invalidates all publishing-related caches (monthly matrix, weekly matrix, calendar)
   * Call whenever any content item is created, modified, deleted, or rescheduled.
   */
  public invalidateAll(): void {
    this.cache.clear();
  }

  /**
   * Invalidate by specific prefix (e.g., 'calendar', 'monthly-matrix', 'weekly-matrix')
   */
  public invalidatePrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  public getStats() {
    return {
      entries: this.cache.size,
      ttlSeconds: this.DEFAULT_TTL_MS / 1000,
    };
  }
}

export const publishingCache = new PublishingCacheManager();
