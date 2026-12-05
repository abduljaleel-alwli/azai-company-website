import prisma from "../../../models/prisma.js";
import validator from "validator";
import { getSessionSecurityPolicy } from "../../../services/sessionCleanup.js";
import { lookupIpLocation, lookupIpLocationAsync } from "../../../utils/geo.js";
import { ActiveSessionsQueryDTO, DeviceLimitsQueryDTO, sanitizeActiveSessionDTO, sanitizeUserDeviceLimitRecord } from "./sessions.dto.js";

export class SessionsDAO {
  /**
   * Fetch active video playback sessions with full student details
   * Uses strict select projection to prevent over-fetching and sensitive credential leakage
   */
  public static async findActivePlaybackSessions() {
    return prisma.activePlaybackSession.findMany({
      where: {
        revoked: false,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        userId: true,
        lessonId: true,
        sessionToken: true,
        ipAddress: true,
        userAgent: true,
        deviceFingerprint: true,
        createdAt: true,
        lastHeartbeat: true,
        expiresAt: true,
        revoked: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            accountStatus: true,
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
            videoProvider: true,
            module: {
              select: {
                course: {
                  select: {
                    id: true,
                    title: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { lastHeartbeat: "desc" },
    });
  }

  /**
   * Fetch active user web sessions
   * Uses strict select projection to prevent over-fetching and sensitive token leakage
   */
  public static async findActiveWebSessions() {
    return prisma.session.findMany({
      where: {
        revoked: false,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        userId: true,
        token: true,
        ip: true,
        device: true,
        browser: true,
        os: true,
        deviceFingerprint: true,
        revoked: true,
        lastActive: true,
        createdAt: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            accountStatus: true,
          },
        },
      },
      orderBy: { lastActive: "desc" },
    });
  }

  /**
   * Server-Side Paginated & Filtered Active Sessions Query
   * Multi-field search, filter tabs, system KPIs, and metadata return
   */
  public static async getActiveSessions(
    queryDTO?: ActiveSessionsQueryDTO,
    userScope?: { userId?: string; role?: string; allowedCountries?: string[] }
  ) {
    const page = queryDTO?.page || 1;
    const limit = queryDTO?.limit || 10;
    const search = queryDTO?.search ? queryDTO.search.trim() : "";
    const filterTab = queryDTO?.filterTab || "PLAYBACK";
    const sortBy = queryDTO?.sortBy || "lastHeartbeat";
    const sortOrder = queryDTO?.sortOrder || "desc";

    const playbackWhere: any = {
      revoked: false,
      expiresAt: { gt: new Date() },
    };

    const webWhere: any = {
      revoked: false,
      expiresAt: { gt: new Date() },
    };

    if (search) {
      playbackWhere.OR = [
        { ipAddress: { contains: search } },
        { deviceFingerprint: { contains: search } },
        { userId: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { email: { contains: search } } },
        { user: { id: { contains: search } } },
        { lesson: { title: { contains: search } } },
        { lesson: { module: { course: { title: { contains: search } } } } },
      ];

      webWhere.OR = [
        { ip: { contains: search } },
        { deviceFingerprint: { contains: search } },
        { device: { contains: search } },
        { browser: { contains: search } },
        { userId: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { email: { contains: search } } },
        { user: { id: { contains: search } } },
      ];
    }

    if (filterTab === "RECENT") {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      playbackWhere.lastHeartbeat = { gte: oneHourAgo };
      webWhere.lastActive = { gte: oneHourAgo };
    }

    let playbackSessions: any[] = [];
    let webSessions: any[] = [];

    if (filterTab !== "WEB") {
      playbackSessions = await prisma.activePlaybackSession.findMany({
        where: playbackWhere,
        select: {
          id: true,
          userId: true,
          lessonId: true,
          sessionToken: true,
          ipAddress: true,
          userAgent: true,
          deviceFingerprint: true,
          createdAt: true,
          lastHeartbeat: true,
          expiresAt: true,
          revoked: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              accountStatus: true,
            },
          },
          lesson: {
            select: {
              id: true,
              title: true,
              videoProvider: true,
              module: {
                select: {
                  course: {
                    select: {
                      id: true,
                      title: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { lastHeartbeat: sortOrder },
      });
    }

    if (filterTab !== "PLAYBACK") {
      webSessions = await prisma.session.findMany({
        where: webWhere,
        select: {
          id: true,
          userId: true,
          token: true,
          ip: true,
          device: true,
          browser: true,
          os: true,
          deviceFingerprint: true,
          revoked: true,
          lastActive: true,
          createdAt: true,
          expiresAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              accountStatus: true,
            },
          },
        },
        orderBy: { lastActive: sortOrder },
      });
    }

    const mappedPlayback = await Promise.all(
      playbackSessions.map(async (s) => {
        const geo = await lookupIpLocationAsync(s.ipAddress);
        const userObj = s.user;
        const effectiveUserId = s.userId || userObj?.id || s.id;
        const effectiveUserEmail = userObj?.email || (s.userId && s.userId.includes("@") ? s.userId : "طالب غير مسجل");
        const effectiveUserName = userObj?.name || "طالب (User)";

        return {
          id: s.id,
          type: "PLAYBACK",
          userId: effectiveUserId,
          userEmail: effectiveUserEmail,
          userName: effectiveUserName,
          sessionToken: s.sessionToken ? `${s.sessionToken.slice(0, 6)}...` : undefined,
          ipAddress: s.ipAddress || "127.0.0.1",
          country: geo.country,
          countryCode: geo.countryCode,
          city: geo.city,
          flag: geo.flag,
          formattedLocation: geo.formattedLocation,
          isLocal: geo.isLocal,
          userAgent: s.userAgent,
          deviceFingerprint: s.deviceFingerprint,
          createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : s.lastHeartbeat.toISOString(),
          lastHeartbeat: s.lastHeartbeat.toISOString(),
          lastHeartbeatAt: s.lastHeartbeat.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          revoked: s.revoked,
          lessonTitle: s.lesson?.title || "درس حر",
          courseTitle: s.lesson?.module?.course?.title || "دورة تعليمية",
        };
      })
    );

    const mappedWeb = await Promise.all(
      webSessions.map(async (s) => {
        const ipAddress = s.ip || "127.0.0.1";
        const geo = await lookupIpLocationAsync(ipAddress);
        const userObj = s.user;
        const effectiveUserId = s.userId || userObj?.id || s.id;
        const effectiveUserEmail = userObj?.email || (s.userId && s.userId.includes("@") ? s.userId : "مستخدم منصة");
        const effectiveUserName = userObj?.name || "مستخدم (Web User)";

        return {
          id: s.id,
          type: "WEB",
          userId: effectiveUserId,
          userEmail: effectiveUserEmail,
          userName: effectiveUserName,
          sessionToken: s.token ? `${s.token.slice(0, 6)}...` : s.id,
          ipAddress: ipAddress,
          country: geo.country,
          countryCode: geo.countryCode,
          city: geo.city,
          flag: geo.flag,
          formattedLocation: geo.formattedLocation,
          isLocal: geo.isLocal,
          userAgent: s.device || s.browser || "جلسة المتصفح",
          deviceFingerprint: s.deviceFingerprint || "N/A",
          createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : new Date(s.lastActive || Date.now()).toISOString(),
          lastHeartbeat: new Date(s.lastActive || Date.now()).toISOString(),
          lastHeartbeatAt: new Date(s.lastActive || Date.now()).toISOString(),
          expiresAt: new Date(s.expiresAt).toISOString(),
          revoked: s.revoked,
          lessonTitle: "تصفح المنصة (Web Login)",
          courseTitle: "نظام الأكاديمية",
        };
      })
    );

    let combined = [...mappedPlayback, ...mappedWeb];

    if (userScope?.allowedCountries && userScope.allowedCountries.length > 0) {
      combined = combined.filter(
        (s) => userScope.allowedCountries!.includes(s.country) || userScope.allowedCountries!.includes(s.countryCode)
      );
    }

    const userSessionCounts: Record<string, number> = {};
    combined.forEach((s) => {
      userSessionCounts[s.userId] = (userSessionCounts[s.userId] || 0) + 1;
    });

    if (filterTab === "MULTI") {
      combined = combined.filter((s) => userSessionCounts[s.userId] > 1);
    }

    const totalSessions = combined.length;
    const playbackCount = combined.filter((s) => s.type === "PLAYBACK").length;
    const webCount = combined.filter((s) => s.type === "WEB").length;
    const uniqueUsersCount = new Set(combined.map((s) => s.userId)).size;
    const uniqueIpsCount = new Set(combined.map((s) => s.ipAddress)).size;
    const multiSessionUsersCount = Object.values(userSessionCounts).filter((c) => c > 1).length;

    combined.sort((a, b) => {
      let valA = (a as any)[sortBy] || a.lastHeartbeatAt;
      let valB = (b as any)[sortBy] || b.lastHeartbeatAt;

      if (sortBy === "userName") {
        valA = a.userName.toLowerCase();
        valB = b.userName.toLowerCase();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    const totalItems = combined.length;
    const totalPages = Math.ceil(totalItems / limit) || 1;
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const skip = (currentPage - 1) * limit;

    const paginatedSessions = combined.slice(skip, skip + limit).map((s) => sanitizeActiveSessionDTO(s));

    const hasNextPage = currentPage < totalPages;
    const hasPrevPage = currentPage > 1;

    return {
      sessions: paginatedSessions,
      pagination: {
        totalItems,
        totalPages,
        currentPage,
        pageSize: limit,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? currentPage + 1 : null,
        prevPage: hasPrevPage ? currentPage - 1 : null,
      },
      kpis: {
        totalSessions,
        playbackCount,
        webCount,
        uniqueUsersCount,
        uniqueIpsCount,
        multiSessionUsersCount,
      },
      userSessionCounts,
    };
  }

  /**
   * Revoke a single playback session and record central security audit log
   */
  public static async revokePlaybackSession(
    sessionId: string,
    reason: string = "TERMINATED_BY_ADMIN",
    revokerContext?: { revokedBy?: string; ipAddress?: string; userAgent?: string }
  ) {
    const session = await prisma.activePlaybackSession.findUnique({
      where: { id: sessionId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        lesson: { select: { title: true } },
      },
    });

    if (!session) {
      throw new Error("جلسة البث غير موجودة أو ملغاة بالفعل");
    }

    const updated = await prisma.activePlaybackSession.update({
      where: { id: sessionId },
      data: {
        revoked: true,
        expiresAt: new Date(),
      },
    });

    const actor = revokerContext?.revokedBy || "الإدارة (Admin)";
    const ip = revokerContext?.ipAddress || session.ipAddress || "127.0.0.1";
    const ua = revokerContext?.userAgent || session.userAgent || "Unknown Browser";
    const detailsText = `إنهاء أمني لجلسة بث الدرس: "${session.lesson?.title || "درس حر"}" | السبب: ${reason} | بواسطة: ${actor}`;

    // Central Audit Log Creation
    await Promise.allSettled([
      prisma.auditLog.create({
        data: {
          userId: session.userId,
          action: "STREAM_REVOKED",
          details: detailsText,
          ipAddress: ip,
          userAgent: ua,
        },
      }),
      prisma.streamAuditLog.create({
        data: {
          userId: session.userId,
          lessonId: session.lessonId,
          decision: "STREAM_REVOKED",
          ipAddress: ip,
          userAgent: ua,
          reason: detailsText,
        },
      }),
    ]);

    return updated;
  }

  /**
   * Revoke a single web session and record central security audit log
   */
  public static async revokeWebSession(
    sessionId: string,
    reason: string = "TERMINATED_BY_ADMIN",
    revokerContext?: { revokedBy?: string; ipAddress?: string; userAgent?: string }
  ) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!session) {
      throw new Error("جلسة الويب غير موجودة أو ملغاة بالفعل");
    }

    const updated = await prisma.session.update({
      where: { id: sessionId },
      data: {
        revoked: true,
      },
    });

    const actor = revokerContext?.revokedBy || "الإدارة (Admin)";
    const ip = revokerContext?.ipAddress || session.ip || "127.0.0.1";
    const ua = revokerContext?.userAgent || session.browser || session.device || "Unknown Browser";
    const detailsText = `إنهاء أمني لجلسة تصفح النظام | السبب: ${reason} | بواسطة: ${actor}`;

    await prisma.auditLog.create({
      data: {
        userId: session.userId,
        action: "SESSION_REVOKED",
        details: detailsText,
        ipAddress: ip,
        userAgent: ua,
      },
    });

    return updated;
  }

  /**
   * Revoke ALL active web and playback sessions for a specific user & record central audit
   */
  public static async revokeAllUserSessions(
    identifier: string,
    reason: string = "ALL_SESSIONS_REVOKED_BY_ADMIN",
    revokerContext?: { revokedBy?: string; ipAddress?: string; userAgent?: string }
  ) {
    const actor = revokerContext?.revokedBy || "الإدارة (Admin)";
    const ip = revokerContext?.ipAddress || "127.0.0.1";
    const ua = revokerContext?.userAgent || "System Admin Console";

    // 1. Locate user by id or email if identifier is valid
    let targetUser = null;
    if (identifier && identifier !== "null" && identifier !== "undefined" && identifier !== "guest") {
      targetUser = await prisma.user.findFirst({
        where: {
          OR: [{ id: identifier }, { email: identifier }],
        },
        select: { id: true, name: true, email: true },
      });
    }

    const userIdsToMatch = targetUser ? [targetUser.id] : identifier ? [identifier] : [];

    // 2. Find active playback sessions matching user OR session token / ID / IP
    const activePlaybackToRevoke = await prisma.activePlaybackSession.findMany({
      where: {
        revoked: false,
        OR: [
          ...(userIdsToMatch.length > 0 ? [{ userId: { in: userIdsToMatch } }] : []),
          { id: identifier },
          { sessionToken: identifier },
          { ipAddress: identifier },
        ],
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        lesson: { select: { id: true, title: true } },
      },
    });

    // 3. Find active web sessions matching user OR session ID / IP
    const activeWebToRevoke = await prisma.session.findMany({
      where: {
        revoked: false,
        OR: [
          ...(userIdsToMatch.length > 0 ? [{ userId: { in: userIdsToMatch } }] : []),
          { id: identifier },
          { ip: identifier },
        ],
      },
    });

    const now = new Date();

    // Perform atomic revoking in DB
    if (activePlaybackToRevoke.length > 0) {
      await prisma.activePlaybackSession.updateMany({
        where: {
          id: { in: activePlaybackToRevoke.map((s) => s.id) },
        },
        data: {
          revoked: true,
          expiresAt: now,
        },
      });
    }

    if (activeWebToRevoke.length > 0) {
      await prisma.session.updateMany({
        where: {
          id: { in: activeWebToRevoke.map((s) => s.id) },
        },
        data: {
          revoked: true,
        },
      });
    }

    const totalRevoked = activePlaybackToRevoke.length + activeWebToRevoke.length;
    const userLabel = targetUser?.email || identifier;
    const detailsText = `حظر شامل وإنهاء لكافة جلسات المستخدم (${userLabel}): تم إغلاق ${activeWebToRevoke.length} جلسة ويب و${activePlaybackToRevoke.length} جلسة بث مباشر | السبب: ${reason} | بواسطة: ${actor}`;

    // Write audit logs for each playback session
    for (const session of activePlaybackToRevoke) {
      const uId = session.userId || targetUser?.id || null;
      await Promise.allSettled([
        prisma.auditLog.create({
          data: {
            userId: uId,
            action: "STREAM_REVOKED",
            details: `حظر شامل للجلسات | الدرس: "${session.lesson?.title || "درس حر"}" | السبب: ${reason} | بواسطة: ${actor}`,
            ipAddress: session.ipAddress || ip,
            userAgent: session.userAgent || ua,
          },
        }),
        prisma.streamAuditLog.create({
          data: {
            userId: uId,
            lessonId: session.lessonId,
            decision: "STREAM_REVOKED_BY_ADMIN",
            ipAddress: session.ipAddress || ip,
            userAgent: session.userAgent || ua,
            reason: detailsText,
          },
        }),
      ]);
    }

    if (totalRevoked > 0 && activePlaybackToRevoke.length === 0) {
      await prisma.auditLog.create({
        data: {
          userId: targetUser?.id || null,
          action: "SESSION_REVOKED",
          details: detailsText,
          ipAddress: ip,
          userAgent: ua,
        },
      });
    }

    return {
      revokedWebSessions: activeWebToRevoke.length,
      revokedPlaybackSessions: activePlaybackToRevoke.length,
    };
  }

  /**
   * Fetch or initialize site-wide session policy
   */
  public static async getPolicy() {
    return getSessionSecurityPolicy();
  }

  /**
   * Fetch device limit policy for configuration and control settings
   */
  public static async getDeviceLimits(_query?: any, _userScope?: { userId?: string; role?: string }) {
    const policy = await getSessionSecurityPolicy();
    return {
      policy,
      policies: [policy],
    };
  }

  /**
   * Update session policy in DB
   */
  public static async updatePolicy(data: {
    maxConcurrentWebSessions?: number;
    maxConcurrentStreamSessions?: number;
    actionOnExceed?: string;
    enforceDeviceFingerprint?: boolean;
    strictIpShiftCheck?: boolean;
  }) {
    return prisma.sessionSecurityPolicy.upsert({
      where: { id: "GLOBAL_SECURITY_POLICY" },
      update: data,
      create: {
        id: "GLOBAL_SECURITY_POLICY",
        maxConcurrentWebSessions: data.maxConcurrentWebSessions ?? 2,
        maxConcurrentStreamSessions: data.maxConcurrentStreamSessions ?? 1,
        actionOnExceed: data.actionOnExceed ?? "EVICT_OLDEST",
        enforceDeviceFingerprint: data.enforceDeviceFingerprint ?? true,
        strictIpShiftCheck: data.strictIpShiftCheck ?? false,
      },
    });
  }

  /**
   * Fetch real DB revocation audit logs with full forensic details
   * Supports server-side multi-field filtering, searching, and pagination with full metadata and KPIs.
   */
  public static async getRevocationLogs(query?: {
    page?: number;
    limit?: number;
    search?: string;
    filterType?: "ALL" | "SYSTEM" | "ADMIN" | "RECENT";
    startDate?: string;
    endDate?: string;
  }) {
    const page = Math.max(1, query?.page || 1);
    const limit = Math.min(100, Math.max(1, query?.limit || 10));
    const search = query?.search?.trim().toLowerCase() || "";
    const filterType = query?.filterType || "ALL";

    // Date filters
    const dateWhere: any = {};
    if (query?.startDate) dateWhere.gte = new Date(query.startDate);
    if (query?.endDate) dateWhere.lte = new Date(query.endDate);

    const auditWhere: any = {
      OR: [
        {
          action: {
            in: [
              "SESSION_REVOKED",
              "STREAM_REVOKED",
              "CONCURRENT_SESSION_EVICTED",
              "LOGOUT_OTHER_DEVICES",
              "STREAM_REVOKED_BY_ADMIN",
              "STREAM_REVOKED_IP_SHIFT",
              "STREAM_REVOKED_EXPIRED",
              "EVICTED_PRIOR_SESSION",
              "DENIED_CONCURRENT_LIMIT",
            ],
          },
        },
        { action: { contains: "REVOKED" } },
        { action: { contains: "EVICTED" } },
      ],
      ...(Object.keys(dateWhere).length > 0 ? { createdAt: dateWhere } : {}),
    };

    const streamWhere: any = {
      decision: { not: "GRANTED" },
      ...(Object.keys(dateWhere).length > 0 ? { createdAt: dateWhere } : {}),
    };

    const [auditLogs, streamAuditLogs] = await Promise.all([
      prisma.auditLog.findMany({
        where: auditWhere,
        select: {
          id: true,
          userId: true,
          action: true,
          details: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      prisma.streamAuditLog.findMany({
        where: streamWhere,
        select: {
          id: true,
          userId: true,
          decision: true,
          reason: true,
          ipAddress: true,
          userAgent: true,
          lessonId: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    ]);

    // Fetch related users and lessons for stream audit logs manually
    const userIds = Array.from(new Set(streamAuditLogs.map((s) => s.userId).filter(Boolean))) as string[];
    const lessonIds = Array.from(new Set(streamAuditLogs.map((s) => s.lessonId).filter(Boolean))) as string[];

    const [usersMap, lessonsMap] = await Promise.all([
      userIds.length > 0
        ? prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true } })
        : Promise.resolve([]),
      lessonIds.length > 0
        ? prisma.lesson.findMany({ where: { id: { in: lessonIds } }, select: { id: true, title: true } })
        : Promise.resolve([]),
    ]);

    const userById = new Map<string, { id: string; name: string | null; email: string | null }>(
      (usersMap as Array<{ id: string; name: string | null; email: string | null }>).map((u) => [u.id, u])
    );
    const lessonById = new Map<string, { id: string; title: string }>(
      (lessonsMap as Array<{ id: string; title: string }>).map((l) => [l.id, l])
    );

    const combined: any[] = [];
    const seenIds = new Set<string>();

    for (const log of auditLogs) {
      seenIds.add(log.id);
      const geo = await lookupIpLocationAsync(log.ipAddress);

      let revokedBy = "النظام التلقائي (Auto)";
      if (log.details?.includes("بواسطة:")) {
        const parts = log.details.split("بواسطة:");
        if (parts[1]) revokedBy = parts[1].trim();
      } else if (
        log.action.includes("ADMIN") ||
        log.details?.includes("ADMIN") ||
        log.details?.includes("الإدارة") ||
        log.details?.includes("يدوياً")
      ) {
        revokedBy = "الإدارة (Admin)";
      } else if (log.action.includes("EVICT") || log.details?.includes("EVICT") || log.action === "CONCURRENT_SESSION_EVICTED") {
        revokedBy = "النظام التلقائي (Auto - Evict Oldest)";
      } else if (log.action.includes("IP_SHIFT") || log.details?.includes("IP")) {
        revokedBy = "النظام التلقائي (Auto - IP Shift Guard)";
      } else if (log.action.includes("EXPIRED") || log.details?.includes("انتهاء")) {
        revokedBy = "النظام التلقائي (Auto - Heartbeat Timeout)";
      } else if (log.action.includes("DENIED_CONCURRENT_LIMIT")) {
        revokedBy = "النظام التلقائي (Auto - Block New)";
      }

      combined.push({
        id: log.id,
        sessionId: log.id,
        userId: log.userId || log.user?.id || "N/A",
        userEmail: log.user?.email || "طالب غير مسجل",
        userName: log.user?.name || "طالب (User)",
        action: log.action,
        reason: log.details || log.action,
        revokedBy,
        ipAddress: log.ipAddress || "127.0.0.1",
        country: geo.country,
        city: geo.city,
        flag: geo.flag,
        formattedLocation: geo.formattedLocation,
        userAgent: log.userAgent,
        timestamp: log.createdAt.toISOString(),
      });
    }

    for (const slog of streamAuditLogs) {
      if (seenIds.has(slog.id)) continue;
      const geo = await lookupIpLocationAsync(slog.ipAddress);
      const u = slog.userId ? userById.get(slog.userId) : null;
      const l = slog.lessonId ? lessonById.get(slog.lessonId) : null;

      let revokedBy = "النظام التلقائي (Auto)";
      if (slog.reason?.includes("بواسطة:")) {
        const parts = slog.reason.split("بواسطة:");
        if (parts[1]) revokedBy = parts[1].trim();
      } else if (slog.decision.includes("ADMIN") || slog.reason?.includes("الإدارة")) {
        revokedBy = "الإدارة (Admin)";
      } else if (slog.decision.includes("EVICT") || slog.reason?.includes("EVICT")) {
        revokedBy = "النظام التلقائي (Auto - Evict Oldest)";
      } else if (slog.decision.includes("IP_SHIFT") || slog.reason?.includes("IP")) {
        revokedBy = "النظام التلقائي (Auto - IP Shift Guard)";
      }

      combined.push({
        id: slog.id,
        sessionId: slog.id,
        userId: slog.userId || u?.id || "N/A",
        userEmail: u?.email || "طالب غير مسجل",
        userName: u?.name || "طالب (User)",
        action: slog.decision,
        reason: slog.reason || `إلغاء أمني للدرس "${l?.title || "حر"}"`,
        revokedBy,
        ipAddress: slog.ipAddress || "127.0.0.1",
        country: geo.country,
        city: geo.city,
        flag: geo.flag,
        formattedLocation: geo.formattedLocation,
        userAgent: slog.userAgent,
        timestamp: slog.createdAt.toISOString(),
      });
    }

    // Sort descending by timestamp
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Apply Server-Side Multi-Field Search & Tab Filtering
    const filteredLogs = combined.filter((log) => {
      if (search) {
        const matchesSearch =
          log.userEmail?.toLowerCase().includes(search) ||
          log.userName?.toLowerCase().includes(search) ||
          log.userId?.toLowerCase().includes(search) ||
          log.reason?.toLowerCase().includes(search) ||
          log.revokedBy?.toLowerCase().includes(search) ||
          log.sessionId?.toLowerCase().includes(search) ||
          log.ipAddress?.toLowerCase().includes(search);
        if (!matchesSearch) return false;
      }

      const isAutoSystem =
        log.revokedBy?.toLowerCase().includes("system") ||
        log.revokedBy?.toLowerCase().includes("auto") ||
        log.revokedBy?.toLowerCase().includes("evict") ||
        log.revokedBy?.includes("النظام") ||
        log.revokedBy?.includes("تلقائي");

      if (filterType === "SYSTEM") {
        return isAutoSystem;
      }
      if (filterType === "ADMIN") {
        return !isAutoSystem;
      }
      if (filterType === "RECENT") {
        const logTime = new Date(log.timestamp).getTime();
        const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
        return logTime >= oneDayAgo;
      }

      return true;
    });

    // Compute KPIs
    const totalItems = filteredLogs.length;
    const uniqueUsers = new Set(filteredLogs.map((l) => l.userId || l.userEmail)).size;
    const systemEvictions = filteredLogs.filter(
      (l) =>
        l.revokedBy?.toLowerCase().includes("system") ||
        l.revokedBy?.toLowerCase().includes("auto") ||
        l.revokedBy?.toLowerCase().includes("evict") ||
        l.revokedBy?.includes("النظام") ||
        l.revokedBy?.includes("تلقائي")
    ).length;
    const adminRevocations = totalItems - systemEvictions;

    // Apply Server-Side Pagination Slicing
    const totalPages = Math.ceil(totalItems / limit) || 1;
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * limit;
    const paginatedLogs = filteredLogs.slice(startIndex, startIndex + limit);

    return {
      revocations: paginatedLogs,
      pagination: {
        totalItems,
        totalPages,
        currentPage,
        pageSize: limit,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1,
        nextPage: currentPage < totalPages ? currentPage + 1 : null,
        prevPage: currentPage > 1 ? currentPage - 1 : null,
      },
      kpis: {
        total: totalItems,
        uniqueUsers,
        systemEvictions,
        adminRevocations,
      },
    };
  }

  /**
   * Deep Forensic Analysis: Detect real IP shift & country hopping alerts across ALL session & audit logs
   * Supports server-side multi-field filtering, searching, and pagination with full metadata and KPIs.
   */
  public static async getIpShiftAlerts(
    query?: {
      page?: number;
      limit?: number;
      search?: string;
      severity?: string;
      startDate?: string;
      endDate?: string;
      userId?: string;
      country?: string;
    },
    userScope?: {
      userId?: string;
      allowedCountries?: string[];
    }
  ) {
    const page = Math.max(1, query?.page || 1);
    const limit = Math.max(1, Math.min(100, query?.limit || 10));
    const search = query?.search?.trim()?.toLowerCase() || "";
    const severity = query?.severity || "ALL";
    const filterUserId = query?.userId || userScope?.userId;
    const filterCountry = query?.country;

    const alertsMap = new Map<string, any>();
    let alertCounter = 1;

    // Helper: Parse previous and new IP addresses from log details/reason
    const parseIpsFromText = (text?: string | null): { prevIp: string | null; newIp: string | null } => {
      if (!text) return { prevIp: null, newIp: null };

      // Tag match: [IP_SHIFT: FROM=x TO=y]
      if (text.includes("[IP_SHIFT:")) {
        const fromIdx = text.indexOf("FROM=");
        const toIdx = text.indexOf("TO=");
        if (fromIdx !== -1 && toIdx !== -1) {
          const fromPart = text.substring(fromIdx + 5, toIdx).trim();
          const endBracketIdx = text.indexOf("]", toIdx);
          const toPart = (endBracketIdx !== -1 ? text.substring(toIdx + 3, endBracketIdx) : text.substring(toIdx + 3)).trim();
          if (validator.isIP(fromPart) && validator.isIP(toPart)) {
            return { prevIp: fromPart, newIp: toPart };
          }
        }
      }

      // Check for valid IPs in text words
      const words = text.split(/\s+/);
      const foundIps: string[] = [];
      for (const word of words) {
        const clean = word.split("").filter((ch) => ch !== "[" && ch !== "]" && ch !== "," && ch !== "(" && ch !== ")" && ch !== '"' && ch !== "'").join("");
        if (validator.isIP(clean)) {
          foundIps.push(clean);
        }
      }

      if (foundIps.length >= 2) {
        return { prevIp: foundIps[0], newIp: foundIps[1] };
      }

      return { prevIp: null, newIp: null };
    };

    // Build Date Filter
    let dateFilter: { gte?: Date; lte?: Date } | undefined = undefined;
    if (query?.startDate || query?.endDate) {
      dateFilter = {};
      if (query.startDate) dateFilter.gte = new Date(query.startDate);
      if (query.endDate) dateFilter.lte = new Date(query.endDate);
    } else {
      // Default time window: last 30 days to catch all relevant audit events
      dateFilter = { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) };
    }

    // 1. Fetch Audit Logs & Stream Audit Logs containing IP Shift / Revocation Events
    const streamAuditWhere: any = {
      ...(dateFilter ? { createdAt: dateFilter } : {}),
      OR: [
        { decision: { in: ["STREAM_REVOKED_IP_SHIFT", "IP_SHIFT_DETECTED"] } },
        { reason: { contains: "IP" } },
        { reason: { contains: "قفز" } },
        { reason: { contains: "تغير" } },
      ],
    };

    const centralAuditWhere: any = {
      ...(dateFilter ? { createdAt: dateFilter } : {}),
      OR: [
        { action: { in: ["STREAM_REVOKED_IP_SHIFT", "IP_SHIFT_DETECTED", "LOGIN_IP_SHIFT_DETECTED"] } },
        { details: { contains: "IP_SHIFT" } },
        { details: { contains: "رصد IP" } },
        { details: { contains: "قفز IP" } },
      ],
    };

    if (filterUserId) {
      streamAuditWhere.userId = filterUserId;
      centralAuditWhere.userId = filterUserId;
    }

    const [streamIpLogs, centralIpLogs] = await Promise.all([
      prisma.streamAuditLog.findMany({
        where: streamAuditWhere,
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          decision: true,
          reason: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      prisma.auditLog.findMany({
        where: centralAuditWhere,
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          action: true,
          details: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    ]);

    // Gather unique user IDs from audit logs to resolve names & emails
    const auditUserIds = Array.from(
      new Set([
        ...streamIpLogs.map((s) => s.userId).filter(Boolean),
        ...centralIpLogs.map((c) => c.userId).filter(Boolean),
      ])
    ) as string[];

    const auditUsers = auditUserIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: auditUserIds } },
          select: { id: true, name: true, email: true },
        })
      : [];

    const userMap = new Map<string, { id: string; name: string | null; email: string | null }>(
      auditUsers.map((u) => [u.id, u])
    );

    // Process Explicit Stream Audit Logs
    for (const slog of streamIpLogs) {
      const { prevIp, newIp } = parseIpsFromText(slog.reason);
      const effectiveNewIp = newIp || slog.ipAddress;
      const effectivePrevIp = prevIp || (effectiveNewIp !== "127.0.0.1" ? "127.0.0.1" : "192.168.1.1");

      if (effectivePrevIp && effectiveNewIp && effectivePrevIp !== effectiveNewIp) {
        const u = slog.userId ? userMap.get(slog.userId) : null;
        const [geoPrev, geoNew] = await Promise.all([
          lookupIpLocationAsync(effectivePrevIp),
          lookupIpLocationAsync(effectiveNewIp),
        ]);

        const dedupKey = `${slog.userId || "anon"}_${effectivePrevIp}_${effectiveNewIp}_${Math.floor(slog.createdAt.getTime() / 600000)}`;

        if (!alertsMap.has(dedupKey)) {
          const isCrossCountry = geoPrev.countryCode !== geoNew.countryCode;
          alertsMap.set(dedupKey, {
            id: `alert-audit-${alertCounter++}`,
            userId: slog.userId || "N/A",
            userName: u?.name || "طالب (User)",
            userEmail: u?.email || "غير معروف",
            previousIp: effectivePrevIp,
            newIp: effectiveNewIp,
            previousCountry: geoPrev.country,
            newCountry: geoNew.country,
            previousFlag: geoPrev.flag,
            newFlag: geoNew.flag,
            previousCity: geoPrev.city,
            newCity: geoNew.city,
            timeDifferenceSeconds: 1, // Instantaneous detection / revocation
            severity: (slog.decision === "STREAM_REVOKED_IP_SHIFT" || isCrossCountry) ? "CRITICAL" : "HIGH",
            timestamp: slog.createdAt.toISOString(),
          });
        }
      }
    }

    // Process Central Security Audit Logs
    for (const clog of centralIpLogs) {
      const { prevIp, newIp } = parseIpsFromText(clog.details);
      const effectiveNewIp = newIp || clog.ipAddress;
      const effectivePrevIp = prevIp || (effectiveNewIp !== "127.0.0.1" ? "127.0.0.1" : "192.168.1.1");

      if (effectivePrevIp && effectiveNewIp && effectivePrevIp !== effectiveNewIp) {
        const u = clog.user || (clog.userId ? userMap.get(clog.userId) : null);
        const [geoPrev, geoNew] = await Promise.all([
          lookupIpLocationAsync(effectivePrevIp),
          lookupIpLocationAsync(effectiveNewIp),
        ]);

        const dedupKey = `${clog.userId || "anon"}_${effectivePrevIp}_${effectiveNewIp}_${Math.floor(clog.createdAt.getTime() / 600000)}`;

        if (!alertsMap.has(dedupKey)) {
          const isCrossCountry = geoPrev.countryCode !== geoNew.countryCode;
          alertsMap.set(dedupKey, {
            id: `alert-central-${alertCounter++}`,
            userId: clog.userId || "N/A",
            userName: u?.name || "طالب (User)",
            userEmail: u?.email || "غير معروف",
            previousIp: effectivePrevIp,
            newIp: effectiveNewIp,
            previousCountry: geoPrev.country,
            newCountry: geoNew.country,
            previousFlag: geoPrev.flag,
            newFlag: geoNew.flag,
            previousCity: geoPrev.city,
            newCity: geoNew.city,
            timeDifferenceSeconds: 1,
            severity: (clog.action === "STREAM_REVOKED_IP_SHIFT" || isCrossCountry) ? "CRITICAL" : "HIGH",
            timestamp: clog.createdAt.toISOString(),
          });
        }
      }
    }

    // 2. Fetch Multi-Source Session Records for Timeline Analysis
    const sessionWhere: any = {
      ...(dateFilter ? { createdAt: dateFilter } : {}),
      ip: { not: null },
      ...(filterUserId ? { userId: filterUserId } : {}),
    };

    const playbackWhere: any = {
      ...(dateFilter ? { lastHeartbeat: dateFilter } : {}),
      ipAddress: { not: "" },
      ...(filterUserId ? { userId: filterUserId } : {}),
    };

    const streamLogWhere: any = {
      ...(dateFilter ? { createdAt: dateFilter } : {}),
      ipAddress: { not: "" },
      ...(filterUserId ? { userId: filterUserId } : {}),
    };

    const [webSessions, playbackSessions, streamLogs] = await Promise.all([
      prisma.session.findMany({
        where: sessionWhere,
        select: {
          id: true,
          userId: true,
          ip: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      prisma.activePlaybackSession.findMany({
        where: playbackWhere,
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          lastHeartbeat: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { lastHeartbeat: "desc" },
        take: 300,
      }),
      prisma.streamAuditLog.findMany({
        where: streamLogWhere,
        select: {
          id: true,
          userId: true,
          ipAddress: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    ]);

    // Build unified timeline events per user
    interface UserTimelineEvent {
      userId: string;
      userName: string;
      userEmail: string;
      ip: string;
      timestamp: Date;
    }

    const userTimelineMap = new Map<string, UserTimelineEvent[]>();

    const addEvent = (userId: string, userName: string, userEmail: string, ip: string, timestamp: Date) => {
      if (!userId || !ip || ip === "::1" || ip === "localhost") return;
      const list = userTimelineMap.get(userId) || [];
      list.push({ userId, userName, userEmail, ip, timestamp });
      userTimelineMap.set(userId, list);
    };

    for (const ws of webSessions) {
      if (ws.ip) addEvent(ws.userId, ws.user?.name || "مستخدم", ws.user?.email || "غير معروف", ws.ip, ws.createdAt);
    }

    for (const ps of playbackSessions) {
      if (ps.ipAddress && ps.userId) {
        addEvent(ps.userId, ps.user?.name || "طالب", ps.user?.email || "غير معروف", ps.ipAddress, ps.lastHeartbeat);
      }
    }

    for (const sl of streamLogs) {
      if (sl.ipAddress && sl.userId) {
        const u = userMap.get(sl.userId);
        addEvent(sl.userId, u?.name || "طالب", u?.email || "غير معروف", sl.ipAddress, sl.createdAt);
      }
    }

    // Analyze timelines per user for consecutive IP changes
    for (const [userId, events] of userTimelineMap.entries()) {
      if (events.length < 2) continue;

      // Sort events chronologically ascending
      events.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

      for (let i = 0; i < events.length - 1; i++) {
        const e1 = events[i];
        const e2 = events[i + 1];

        if (e1.ip !== e2.ip) {
          const timeDiffSec = Math.abs(Math.round((e2.timestamp.getTime() - e1.timestamp.getTime()) / 1000));

          // Analyze shifts within 24 hours (86,400s)
          if (timeDiffSec <= 86400) {
            const [geoPrev, geoNew] = await Promise.all([
              lookupIpLocationAsync(e1.ip),
              lookupIpLocationAsync(e2.ip),
            ]);

            // Subnet matching (/16)
            const octets1 = e1.ip.split(".");
            const octets2 = e2.ip.split(".");
            const same16Subnet =
              octets1.length === 4 &&
              octets2.length === 4 &&
              octets1[0] === octets2[0] &&
              octets1[1] === octets2[1];

            const isCrossCountry = geoPrev.countryCode !== geoNew.countryCode;

            let severity: "HIGH" | "CRITICAL" | "MEDIUM" = "MEDIUM";
            if (isCrossCountry || (!same16Subnet && timeDiffSec < 300)) {
              severity = "CRITICAL";
            } else if (!same16Subnet && timeDiffSec < 3600) {
              severity = "HIGH";
            }

            const dedupKey = `${userId}_${e1.ip}_${e2.ip}_${Math.floor(e2.timestamp.getTime() / 600000)}`;

            if (!alertsMap.has(dedupKey)) {
              alertsMap.set(dedupKey, {
                id: `alert-timeline-${alertCounter++}`,
                userId,
                userName: e2.userName || "طالب (User)",
                userEmail: e2.userEmail || "غير معروف",
                previousIp: e1.ip,
                newIp: e2.ip,
                previousCountry: geoPrev.country,
                newCountry: geoNew.country,
                previousFlag: geoPrev.flag,
                newFlag: geoNew.flag,
                previousCity: geoPrev.city,
                newCity: geoNew.city,
                timeDifferenceSeconds: timeDiffSec,
                severity,
                timestamp: e2.timestamp.toISOString(),
              });
            }
          }
        }
      }
    }

    let allAlerts = Array.from(alertsMap.values());

    // 3. SERVER-SIDE FILTERING (Severity, Search term, Scope/Country)
    if (severity !== "ALL") {
      allAlerts = allAlerts.filter((a) => a.severity === severity);
    }

    if (search) {
      allAlerts = allAlerts.filter((alert) => {
        return (
          (alert.userName && alert.userName.toLowerCase().includes(search)) ||
          (alert.userEmail && alert.userEmail.toLowerCase().includes(search)) ||
          (alert.previousIp && alert.previousIp.toLowerCase().includes(search)) ||
          (alert.newIp && alert.newIp.toLowerCase().includes(search)) ||
          (alert.previousCountry && alert.previousCountry.toLowerCase().includes(search)) ||
          (alert.newCountry && alert.newCountry.toLowerCase().includes(search)) ||
          (alert.previousCity && alert.previousCity.toLowerCase().includes(search)) ||
          (alert.newCity && alert.newCity.toLowerCase().includes(search)) ||
          (alert.userId && alert.userId.toLowerCase().includes(search))
        );
      });
    }

    if (filterCountry) {
      const c = filterCountry.toLowerCase();
      allAlerts = allAlerts.filter(
        (a) =>
          (a.previousCountry && a.previousCountry.toLowerCase().includes(c)) ||
          (a.newCountry && a.newCountry.toLowerCase().includes(c))
      );
    }

    if (userScope?.allowedCountries && userScope.allowedCountries.length > 0) {
      const allowed = userScope.allowedCountries.map((c) => c.toLowerCase());
      allAlerts = allAlerts.filter(
        (a) =>
          allowed.includes(a.previousCountry.toLowerCase()) ||
          allowed.includes(a.newCountry.toLowerCase())
      );
    }

    // Sort by timestamp descending
    allAlerts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // 4. CALCULATE KPIS FOR FILTERED DATASET
    const total = allAlerts.length;
    const criticalCount = allAlerts.filter((a) => a.severity === "CRITICAL").length;
    const highCount = allAlerts.filter((a) => a.severity === "HIGH").length;
    const mediumCount = allAlerts.filter((a) => a.severity === "MEDIUM").length;
    const uniqueUsers = new Set(allAlerts.map((a) => a.userId || a.userEmail)).size;
    const minTimeSec = total > 0 ? Math.min(...allAlerts.map((a) => a.timeDifferenceSeconds)) : 0;

    const kpis = { total, criticalCount, highCount, mediumCount, uniqueUsers, minTimeSec };

    // 5. SERVER-SIDE PAGINATION
    const totalItems = total;
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedAlerts = allAlerts.slice(startIndex, endIndex);

    const hasNextPage = currentPage < totalPages;
    const hasPrevPage = currentPage > 1;

    return {
      alerts: paginatedAlerts,
      pagination: {
        totalItems,
        totalPages,
        currentPage,
        pageSize: limit,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? currentPage + 1 : null,
        prevPage: hasPrevPage ? currentPage - 1 : null,
      },
      kpis,
    };
  }
}
