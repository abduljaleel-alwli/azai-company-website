import { z } from "zod";

export const revokeSessionSchema = z.object({
  sessionId: z.string().min(1, "معرف الجلسة مطلوب"),
  reason: z.string().optional().default("TERMINATED_BY_ADMIN"),
});

export const heartbeatSchema = z.object({
  sessionToken: z.string().min(1, "توكن الجلسة مطلوب"),
});

export const ipAlertsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional().default(""),
  severity: z.enum(["ALL", "CRITICAL", "HIGH", "MEDIUM"]).optional().default("ALL"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  userId: z.string().optional(),
  country: z.string().optional(),
});

export const revocationHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional().default(""),
  filterType: z.enum(["ALL", "SYSTEM", "ADMIN", "RECENT"]).optional().default("ALL"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const deviceLimitsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional().default(""),
  deviceFilter: z.enum(["ALL", "EXCEEDED", "MULTI_DEVICE", "SINGLE_DEVICE", "OFFLINE"]).optional().default("ALL"),
  actionOnExceed: z.enum(["ALL", "EVICT_OLDEST", "BLOCK_NEW"]).optional().default("ALL"),
  role: z.enum(["ALL", "CLIENT", "INSTRUCTOR", "ADMIN", "SUPER_ADMIN"]).optional().default("ALL"),
  sortBy: z.enum(["createdAt", "name", "email", "activeSessionsCount"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export const activeSessionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional().default(""),
  filterTab: z.enum(["ALL", "PLAYBACK", "WEB", "MULTI", "RECENT"]).optional().default("PLAYBACK"),
  sortBy: z.enum(["createdAt", "lastHeartbeat", "userName", "ipAddress"]).optional().default("lastHeartbeat"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export type RevokeSessionDTO = z.infer<typeof revokeSessionSchema>;
export type HeartbeatDTO = z.infer<typeof heartbeatSchema>;
export type IpAlertsQueryDTO = z.infer<typeof ipAlertsQuerySchema>;
export type RevocationHistoryQueryDTO = z.infer<typeof revocationHistoryQuerySchema>;
export type DeviceLimitsQueryDTO = z.infer<typeof deviceLimitsQuerySchema>;
export type ActiveSessionsQueryDTO = z.infer<typeof activeSessionsQuerySchema>;

/**
 * API Resource Transformer (DTO) for User Device Limits
 * Sanitizes and formats user session limit state for front-end rendering without leaking sensitive credentials.
 */
export function sanitizeUserDeviceLimitRecord(userRecord: any, policy: any) {
  const activeWeb = Array.isArray(userRecord.sessions) ? userRecord.sessions.length : Number(userRecord._count?.sessions || 0);
  const activeStream = Array.isArray(userRecord.activePlaybackSessions) ? userRecord.activePlaybackSessions.length : Number(userRecord._count?.activePlaybackSessions || 0);
  const totalActive = activeWeb + activeStream;
  const maxWeb = Number(policy?.maxConcurrentWebSessions ?? 2);
  const maxStream = Number(policy?.maxConcurrentStreamSessions ?? 1);
  const isExceeded = activeWeb > maxWeb || activeStream > maxStream;

  return {
    id: String(userRecord.id),
    userId: String(userRecord.id),
    name: String(userRecord.name || "مستخدم"),
    email: String(userRecord.email || ""),
    role: String(userRecord.role || "CLIENT"),
    accountStatus: String(userRecord.accountStatus || "ACTIVE"),
    activeWebSessionsCount: activeWeb,
    activeStreamSessionsCount: activeStream,
    totalActiveSessions: totalActive,
    maxConcurrentWebSessions: maxWeb,
    maxConcurrentStreamSessions: maxStream,
    actionOnExceed: String(policy?.actionOnExceed || "EVICT_OLDEST"),
    isExceeded,
    lastActiveSessionAt: userRecord.sessions?.[0]?.lastActive || userRecord.activePlaybackSessions?.[0]?.lastHeartbeat || null,
    createdAt: String(userRecord.createdAt || new Date().toISOString()),
  };
}

/**
 * API Resource Transformer (DTO)
 * Enforces the Principle of Least Privilege by sanitizing all outgoing alert data.
 * Prevents over-fetching and sensitive data leakage (OWASP API3:2023 - Broken Object Property Level Authorization).
 */
export function sanitizeIpShiftAlert(alert: any) {
  return {
    id: String(alert.id || ""),
    userId: String(alert.userId || "N/A"),
    userName: String(alert.userName || "طالب (User)"),
    userEmail: String(alert.userEmail || "غير معروف"),
    previousIp: String(alert.previousIp || ""),
    newIp: String(alert.newIp || ""),
    previousCountry: String(alert.previousCountry || "UNKNOWN"),
    newCountry: String(alert.newCountry || "UNKNOWN"),
    previousFlag: String(alert.previousFlag || "🌐"),
    newFlag: String(alert.newFlag || "🌐"),
    previousCity: String(alert.previousCity || "غير متاح"),
    newCity: String(alert.newCity || "غير متاح"),
    timeDifferenceSeconds: Number(alert.timeDifferenceSeconds || 0),
    severity: (["CRITICAL", "HIGH", "MEDIUM"].includes(alert.severity) ? alert.severity : "MEDIUM") as "CRITICAL" | "HIGH" | "MEDIUM",
    timestamp: String(alert.timestamp || new Date().toISOString()),
  };
}

/**
 * API Resource Transformer (DTO) for Session Revocation Logs
 * Sanitizes and strips sensitive internal credentials/user properties before sending to client.
 */
export function sanitizeSessionRevocationLog(log: any) {
  return {
    id: String(log.id || ""),
    sessionId: String(log.sessionId || log.id || ""),
    userId: String(log.userId || "N/A"),
    userEmail: String(log.userEmail || "غير معروف"),
    userName: String(log.userName || "طالب (User)"),
    action: String(log.action || "SESSION_REVOKED"),
    reason: String(log.reason || "إلغاء جلسة أمني"),
    revokedBy: String(log.revokedBy || "النظام التلقائي (Auto)"),
    ipAddress: String(log.ipAddress || "127.0.0.1"),
    country: String(log.country || "UNKNOWN"),
    city: String(log.city || "غير متاح"),
    flag: String(log.flag || "🌐"),
    formattedLocation: String(log.formattedLocation || "غير متاح"),
    userAgent: String(log.userAgent || "Unknown Browser"),
    timestamp: String(log.timestamp || new Date().toISOString()),
  };
}

/**
 * API Resource Transformer (DTO) for Active Playback & Web Sessions
 * Sanitizes session tokens, filters user fields according to Least Privilege Principle,
 * and strips any sensitive internal attributes (passwords, tokens, database secrets).
 */
export function sanitizeActiveSessionDTO(rawSession: any) {
  const tokenRaw = rawSession.sessionToken || rawSession.token || "";
  const maskedToken = tokenRaw ? `${tokenRaw.slice(0, 8)}...` : undefined;

  return {
    id: String(rawSession.id),
    type: (rawSession.type === "WEB" ? "WEB" : "PLAYBACK") as "PLAYBACK" | "WEB",
    userId: String(rawSession.userId || "N/A"),
    userEmail: String(rawSession.userEmail || "طالب غير مسجل"),
    userName: String(rawSession.userName || "طالب (User)"),
    sessionToken: maskedToken,
    ipAddress: String(rawSession.ipAddress || "127.0.0.1"),
    country: String(rawSession.country || "فلسطين"),
    countryCode: String(rawSession.countryCode || "PS"),
    city: String(rawSession.city || "القدس"),
    flag: String(rawSession.flag || "🇵🇸"),
    formattedLocation: String(rawSession.formattedLocation || "القدس، فلسطين"),
    isLocal: Boolean(rawSession.isLocal),
    userAgent: String(rawSession.userAgent || "جلسة الاتصال"),
    deviceFingerprint: String(rawSession.deviceFingerprint || "N/A"),
    createdAt: String(rawSession.createdAt || new Date().toISOString()),
    lastHeartbeat: String(rawSession.lastHeartbeat || rawSession.lastHeartbeatAt || new Date().toISOString()),
    lastHeartbeatAt: String(rawSession.lastHeartbeatAt || rawSession.lastHeartbeat || new Date().toISOString()),
    expiresAt: String(rawSession.expiresAt || new Date().toISOString()),
    revoked: Boolean(rawSession.revoked),
    lessonTitle: String(rawSession.lessonTitle || "درس حر"),
    courseTitle: String(rawSession.courseTitle || "دورة تعليمية"),
  };
}


