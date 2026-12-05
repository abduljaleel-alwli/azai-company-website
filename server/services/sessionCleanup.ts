import prisma from "../models/prisma.js";

/**
 * Native DB-Backed Housekeeping Routine
 * Cleans up expired user sessions, expired playback sessions, and aged audit logs
 */
export async function runSessionCleanup(): Promise<{ prunedUserSessions: number; prunedPlaybackSessions: number }> {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // 1. Mark expired active playback sessions as REVOKED and write audit log
    const expiredActiveSessions = await prisma.activePlaybackSession.findMany({
      where: {
        revoked: false,
        expiresAt: { lt: now },
      },
      select: {
        id: true,
        userId: true,
        lessonId: true,
        ipAddress: true,
        userAgent: true,
      },
    });

    if (expiredActiveSessions.length > 0) {
      await prisma.activePlaybackSession.updateMany({
        where: { id: { in: expiredActiveSessions.map((s) => s.id) } },
        data: { revoked: true },
      });

      for (const sess of expiredActiveSessions) {
        await Promise.allSettled([
          prisma.auditLog.create({
            data: {
              userId: sess.userId,
              action: "STREAM_REVOKED_EXPIRED",
              details: "[طرد تلقائي - انتهاء الصلاحية] انتهت صلاحية نبض الجلسة تلقائياً لعدم وجود اتصالات نشطة (Heartbeat Timeout) | بواسطة: النظام التلقائي (Auto)",
              ipAddress: sess.ipAddress || "127.0.0.1",
              userAgent: sess.userAgent || "Unknown Browser",
            },
          }),
          prisma.streamAuditLog.create({
            data: {
              userId: sess.userId,
              lessonId: sess.lessonId,
              decision: "EXPIRED_HEARTBEAT_TIMEOUT",
              ipAddress: sess.ipAddress || "127.0.0.1",
              userAgent: sess.userAgent || "Unknown Browser",
              reason: "[طرد تلقائي - انتهاء الصلاحية] انتهت صلاحية نبض الجلسة تلقائياً لعدم وجود اتصالات نشطة (Heartbeat Timeout) | بواسطة: النظام التلقائي (Auto)",
            },
          }),
        ]);
      }
    }

    // 2. Delete expired user web sessions OR revoked sessions older than 7 days
    const deletedUserSessions = await prisma.session.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revoked: true, lastActive: { lt: sevenDaysAgo } }
        ]
      }
    });

    // 3. Delete revoked playback sessions older than 7 days
    const deletedPlaybackSessions = await prisma.activePlaybackSession.deleteMany({
      where: {
        revoked: true,
        lastHeartbeat: { lt: sevenDaysAgo },
      }
    });

    // 3. Delete old stream audit logs older than 30 days
    await prisma.streamAuditLog.deleteMany({
      where: {
        createdAt: { lt: thirtyDaysAgo }
      }
    });

    return {
      prunedUserSessions: deletedUserSessions.count,
      prunedPlaybackSessions: deletedPlaybackSessions.count,
    };
  } catch (error) {
    console.error("[SESSION_CLEANUP_ERROR]", error);
    return { prunedUserSessions: 0, prunedPlaybackSessions: 0 };
  }
}

/**
 * Fetch or initialize site-wide session security policy from database
 */
export async function getSessionSecurityPolicy() {
  try {
    const policy = await prisma.sessionSecurityPolicy.upsert({
      where: { id: "GLOBAL_SECURITY_POLICY" },
      update: {},
      create: {
        id: "GLOBAL_SECURITY_POLICY",
        maxConcurrentWebSessions: 2,
        maxConcurrentStreamSessions: 1,
        actionOnExceed: "EVICT_OLDEST",
        enforceDeviceFingerprint: true,
        strictIpShiftCheck: false,
      }
    });

    return policy;
  } catch (error) {
    console.error("[GET_SESSION_POLICY_ERROR]", error);
    return {
      id: "GLOBAL_SECURITY_POLICY",
      maxConcurrentWebSessions: 2,
      maxConcurrentStreamSessions: 1,
      actionOnExceed: "EVICT_OLDEST",
      enforceDeviceFingerprint: true,
      strictIpShiftCheck: false,
    };
  }
}
