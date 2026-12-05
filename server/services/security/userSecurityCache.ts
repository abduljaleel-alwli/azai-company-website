import prisma from "../../models/prisma.js";

export interface CachedUserSecurityProfile {
  id: string;
  role: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string | null;
  city?: string | null;
  address?: string | null;
  is2FAEnabled: boolean;
  createdAt: Date;
  accountStatus: string;
  isApproved: boolean;
  isEmailVerified: boolean;
  cachedAt: number;
}

class UserSecurityCache {
  private cache = new Map<string, CachedUserSecurityProfile>();
  private readonly TTL_MS = 60 * 1000; // 60 seconds TTL with instant event-driven invalidation
  private readonly MAX_ENTRIES = 50000; // LRU cap

  /**
   * Fast path: Retrieve cached user profile in sub-millisecond time.
   * If not cached or stale, loads from database with primary key index.
   */
  public async getOrFetchUser(userId: string): Promise<CachedUserSecurityProfile | null> {
    const now = Date.now();
    const existing = this.cache.get(userId);

    if (existing && now - existing.cachedAt < this.TTL_MS) {
      return existing;
    }

    // Cache miss or expired: fetch from DB
    const liveUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatar: true,
        city: true,
        address: true,
        is2FAEnabled: true,
        createdAt: true,
        accountStatus: true,
        role: true,
        isApproved: true,
        isEmailVerified: true,
      },
    });

    if (!liveUser) {
      this.cache.delete(userId);
      return null;
    }

    const profile: CachedUserSecurityProfile = {
      id: liveUser.id,
      role: liveUser.role,
      name: liveUser.name,
      email: liveUser.email,
      phone: liveUser.phone || undefined,
      avatar: liveUser.avatar || null,
      city: liveUser.city || null,
      address: liveUser.address || null,
      is2FAEnabled: Boolean(liveUser.is2FAEnabled),
      createdAt: liveUser.createdAt,
      accountStatus: liveUser.accountStatus,
      isApproved: Boolean(liveUser.isApproved),
      isEmailVerified: Boolean(liveUser.isEmailVerified),
      cachedAt: now,
    };

    // Prevent memory bloat
    if (this.cache.size >= this.MAX_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }

    this.cache.set(userId, profile);
    return profile;
  }

  /**
   * Instantly invalidate cached profile for a specific user.
   * Call whenever an admin changes role, bans, suspends, or deletes user.
   */
  public invalidate(userId: string): void {
    this.cache.delete(userId);
  }

  /**
   * Invalidate multiple users
   */
  public invalidateMany(userIds: string[]): void {
    for (const id of userIds) {
      this.cache.delete(id);
    }
  }

  /**
   * Clear entire user security cache (e.g. during system reboot or global config change)
   */
  public invalidateAll(): void {
    this.cache.clear();
  }

  /**
   * Diagnostics / Stats
   */
  public getStats() {
    return {
      size: this.cache.size,
      ttlMs: this.TTL_MS,
    };
  }
}

export const userSecurityCache = new UserSecurityCache();
