import crypto from "crypto";
import prisma from "../../models/prisma.js";
import { VaasProviderFactory, PlaybackTokenResult } from "./vaasProvider.js";
import { getSessionSecurityPolicy } from "../sessionCleanup.js";

export interface StreamAccessRequest {
  userId: string;
  userEmail: string;
  userRole: string;
  lessonId: string;
  clientIp: string;
  userAgent: string;
  referrer?: string;
  deviceFingerprint?: string;
  isGuest?: boolean;
}

export interface StreamAccessResponse {
  allowed: boolean;
  reason?: string;
  sessionToken?: string;
  playbackInfo?: PlaybackTokenResult;
  lesson?: {
    id: string;
    title: string;
    durationSeconds: number;
    isPreview: boolean;
    courseId: string;
  };
}

export class EntitlementService {
  private static MAX_CONCURRENT_STREAMS = 1; // Single active video stream per account
  private static HEARTBEAT_TTL_SECONDS = 90; // Session expires if heartbeat missed for 90s

  /**
   * Evaluates user authorization and grants short-lived stream token
   */
  public static async requestStreamToken(req: StreamAccessRequest): Promise<StreamAccessResponse> {
    const fingerprint = req.deviceFingerprint || crypto.createHash("md5").update(`${req.clientIp}-${req.userAgent}`).digest("hex");

    // 1. Fetch Lesson & Course structure
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.lessonId },
      include: {
        module: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson || !lesson.module || !lesson.module.course) {
      await this.logAudit(req.userId, req.lessonId, "DENIED_BOLA", req.clientIp, req.userAgent, "Lesson or course not found");
      return { allowed: false, reason: "الدرس المطلوب غير موجود أو غير مرتبط بدورة صالحة." };
    }

    const course = lesson.module.course;

    // 2. Fetch VaaS Provider DB Configuration
    const { provider: vaasProvider, dbConfig } = await VaasProviderFactory.getProviderWithDbConfig(lesson.videoProvider);

    // Check if Provider is disabled in DB
    if (dbConfig && !dbConfig.isActive) {
      await this.logAudit(req.userId, req.lessonId, "DENIED_PROVIDER_INACTIVE", req.clientIp, req.userAgent, "VaaS provider disabled");
      return { allowed: false, reason: "مزود خدمة البث المباشر لهذا الدرس معطل حالياً من قِبل الإدارة." };
    }

    // Domain / Referrer Security Enforcement
    if (dbConfig?.allowedDomains && req.referrer) {
      const allowedList = dbConfig.allowedDomains.split(",").map((d: string) => d.trim().toLowerCase());
      const referrerHost = new URL(req.referrer).hostname.toLowerCase();
      const isDomainAllowed = allowedList.some((domain: string) => referrerHost.endsWith(domain));
      if (!isDomainAllowed) {
        await this.logAudit(req.userId, req.lessonId, "DENIED_REFERRER", req.clientIp, req.userAgent, `Referrer ${referrerHost} not in whitelist`);
        return { allowed: false, reason: "عذراً، تشغيل الفيديو غير مسموح به من هذا النطاق." };
      }
    }

    // 3. Check Course Publish status
    if (!course.isPublished && req.userRole !== "SUPER_ADMIN" && course.instructorId !== req.userId) {
      await this.logAudit(req.userId, req.lessonId, "DENIED_UNAUTHORIZED", req.clientIp, req.userAgent, "Course is unpublished");
      return { allowed: false, reason: "هذه الدورة قيد التطوير ولم تُنشر بعد." };
    }

    // 4. Authorization Engine (RBAC & ABAC & Subscription Status Rules)
    let isAuthorized = false;
    let authReason = "";

    const isGuestUser = (req as any).isGuest || req.userRole === "GUEST" || req.userId?.startsWith("GUEST_");

    if (req.userRole === "SUPER_ADMIN" || course.instructorId === req.userId) {
      isAuthorized = true;
      authReason = "SUPER_ADMIN_OR_COURSE_OWNER";
    } else if (lesson.isPreview) {
      isAuthorized = true;
      authReason = isGuestUser ? "GUEST_FREE_PREVIEW" : "FREE_PREVIEW_LESSON";
    } else if (isGuestUser) {
      await this.logAudit(req.userId, req.lessonId, "DENIED_UNAUTHENTICATED", req.clientIp, req.userAgent, "Guest requested locked lesson");
      return {
        allowed: false,
        reason: "هذا المحتوى محمي ومخصص للمشتركين. يرجى تسجيل الدخول أو شراء الدورة لمشاهدة الفيديو.",
      };
    } else {
      // Check active enrollment entitlement & status
      const enrollment = await prisma.courseEnrollment.findFirst({
        where: {
          userId: req.userId,
          courseId: course.id,
        },
      });

      if (!enrollment) {
        await this.logAudit(req.userId, req.lessonId, "DENIED_UNAUTHORIZED", req.clientIp, req.userAgent, "No enrollment record found");
        return {
          allowed: false,
          reason: "عذراً، يتطلب مشاهدة هذا الدرس الاشتراك في الدورة أولاً.",
        };
      }

      const now = new Date();

      if (enrollment.status === "ACTIVE" || enrollment.status === "GRACE_PERIOD") {
        if (!enrollment.isLifetime && enrollment.expiresAt && enrollment.expiresAt <= now) {
          // Auto-expire overdue enrollment
          await prisma.courseEnrollment.update({
            where: { id: enrollment.id },
            data: { status: "EXPIRED" },
          });
          await this.logAudit(req.userId, req.lessonId, "DENIED_EXPIRED", req.clientIp, req.userAgent, "Enrollment period has expired");
          return {
            allowed: false,
            reason: "انتهت صلاحية اشتراكك في هذه الدورة التدريبية. يرجى تجديد الاشتراك لمتابعة المشاهدة.",
          };
        }
        isAuthorized = true;
        authReason = enrollment.status;
      } else if (enrollment.status === "EXPIRED") {
        await this.logAudit(req.userId, req.lessonId, "DENIED_EXPIRED", req.clientIp, req.userAgent, "Enrollment status is EXPIRED");
        return {
          allowed: false,
          reason: "انتهت صلاحية اشتراكك في هذه الدورة التدريبية. يرجى تجديد الاشتراك لمتابعة المشاهدة.",
        };
      } else if (enrollment.status === "SUSPENDED") {
        await this.logAudit(req.userId, req.lessonId, "DENIED_SUSPENDED", req.clientIp, req.userAgent, "Enrollment status is SUSPENDED");
        return {
          allowed: false,
          reason: "تم إيقاف اشتراكك في هذه الدورة مؤقتاً من قِبل الإدارة لأسباب إدارية أو أمنية. يرجى التواصل مع الدعم الفني.",
        };
      } else if (enrollment.status === "CANCELLED") {
        await this.logAudit(req.userId, req.lessonId, "DENIED_CANCELLED", req.clientIp, req.userAgent, "Enrollment status is CANCELLED");
        return {
          allowed: false,
          reason: "تم إلغاء وسحب صلاحية اشتراكك في هذه الدورة التدريبية.",
        };
      } else if (enrollment.status === "PENDING_PAYMENT") {
        await this.logAudit(req.userId, req.lessonId, "DENIED_PENDING_PAYMENT", req.clientIp, req.userAgent, "Enrollment status is PENDING_PAYMENT");
        return {
          allowed: false,
          reason: "اشتراكك في هذه الدورة بانتظار تأكيد وتوثيق عملية الدفع.",
        };
      } else {
        await this.logAudit(req.userId, req.lessonId, "DENIED_UNAUTHORIZED", req.clientIp, req.userAgent, `Unsupported enrollment status: ${enrollment.status}`);
        return {
          allowed: false,
          reason: "حالة اشتراكك الحالية لا تتيح لك الوصول لدروس هذه الدورة.",
        };
      }
    }

    if (!isAuthorized) {
      await this.logAudit(req.userId, req.lessonId, "DENIED_EXPIRED", req.clientIp, req.userAgent, "No active authorization granted");
      return {
        allowed: false,
        reason: "عذراً، غير مصرح لك بمشاهدة هذا الدرس.",
      };
    }

    // 5. Anti-Account-Sharing & Dynamic Device Limit Safeguard
    const policy = await getSessionSecurityPolicy();
    const maxAllowedStreams = policy.maxConcurrentStreamSessions ?? 1;
    const actionOnExceed = policy.actionOnExceed || "EVICT_OLDEST";

    let dbUserId: string | null = null;
    if (req.userId && !req.userId.startsWith("GUEST_") && req.userId !== "guest") {
      const u = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true },
      });
      if (u) dbUserId = u.id;
    }

    const now = new Date();

    // Session lookup condition for active concurrent playback check
    const concurrentStreamWhere: any = {
      revoked: false,
      expiresAt: { gt: now },
    };

    if (dbUserId) {
      concurrentStreamWhere.userId = dbUserId;
    } else {
      // For guest/anonymous preview sessions, match by deviceFingerprint or clientIp
      const guestOrFingerprintConditions: any[] = [];
      if (fingerprint && fingerprint.length > 5) {
        guestOrFingerprintConditions.push({ deviceFingerprint: fingerprint });
      }
      if (req.clientIp && req.clientIp !== "127.0.0.1" && req.clientIp !== "::1") {
        guestOrFingerprintConditions.push({ ipAddress: req.clientIp });
      }

      if (guestOrFingerprintConditions.length > 0) {
        concurrentStreamWhere.OR = guestOrFingerprintConditions;
      } else {
        // Fallback if no IP or fingerprint available
        concurrentStreamWhere.id = "NONE";
      }
    }

    const activeStreams = await prisma.activePlaybackSession.findMany({
      where: concurrentStreamWhere,
      orderBy: { lastHeartbeat: "asc" },
    });

    if (activeStreams.length >= maxAllowedStreams) {
      if (actionOnExceed === "BLOCK_NEW") {
        await this.logAudit(
          dbUserId || req.userId || "GUEST",
          req.lessonId,
          "DENIED_CONCURRENT_LIMIT",
          req.clientIp,
          req.userAgent,
          `[حظر أمني] تم حظر محاولة فتح شاشة جديدة بسبب تجاوَز حد الشاشات المسموح بها (${maxAllowedStreams}) وفق سياسة Block New`
        );

        return {
          allowed: false,
          reason: `عذراً، لقد تجاوزت الحد الأقصى المسموح به لعدد الشاشات المتزامنة (${maxAllowedStreams} شاشة). يرجى إغلاق الفيديوهات المفتوحة على الأجهزة الأخرى أولاً لمتابعة المشاهدة.`,
        };
      } else {
        // EVICT_OLDEST Strategy
        const numToEvict = activeStreams.length - maxAllowedStreams + 1;
        const streamsToEvict = activeStreams.slice(0, numToEvict);

        for (const stream of streamsToEvict) {
          await prisma.activePlaybackSession.update({
            where: { id: stream.id },
            data: { revoked: true, expiresAt: now },
          });

          await this.logAudit(
            dbUserId || req.userId || "GUEST",
            req.lessonId,
            "CONCURRENT_SESSION_EVICTED",
            req.clientIp,
            req.userAgent,
            `[طرد تلقائي] تم إنهاء جلسة البث القديمة تلقائياً لتطبيِق حد الأجهزة المتزامنة (${maxAllowedStreams} شاشة) وفق سياسة Evict Oldest | بواسطة: النظام التلقائي (Auto)`
          );
        }
      }
    }

    // Check for IP Shift on Stream Token Request
    const ipShiftWhere: any = {
      ipAddress: { not: req.clientIp },
      expiresAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    };
    if (dbUserId) {
      ipShiftWhere.userId = dbUserId;
    } else if (fingerprint && fingerprint.length > 5) {
      ipShiftWhere.deviceFingerprint = fingerprint;
    } else {
      ipShiftWhere.id = "NONE";
    }

    if (req.clientIp) {
      const priorPlaybackSession = await prisma.activePlaybackSession.findFirst({
        where: ipShiftWhere,
        orderBy: { lastHeartbeat: "desc" },
      });

      if (priorPlaybackSession && priorPlaybackSession.ipAddress) {
        if (policy.strictIpShiftCheck) {
          const revokeWhere: any = {
            revoked: false,
            ipAddress: priorPlaybackSession.ipAddress,
          };
          if (dbUserId) revokeWhere.userId = dbUserId;
          else if (fingerprint) revokeWhere.deviceFingerprint = fingerprint;

          await prisma.activePlaybackSession.updateMany({
            where: revokeWhere,
            data: { revoked: true, expiresAt: now },
          });

          await this.logAudit(
            dbUserId || req.userId || "GUEST",
            req.lessonId,
            "STREAM_REVOKED_IP_SHIFT",
            req.clientIp,
            req.userAgent,
            `[طرد تلقائي - رصد IP] [IP_SHIFT: FROM=${priorPlaybackSession.ipAddress} TO=${req.clientIp}] تم طلب بث جديد من عنوان IP مختلف (من ${priorPlaybackSession.ipAddress} إلى ${req.clientIp}) وفق خيار Strict IP Shift | بواسطة: النظام التلقائي (Auto)`
          );
        } else {
          await this.logAudit(
            dbUserId || req.userId || "GUEST",
            req.lessonId,
            "IP_SHIFT_DETECTED",
            req.clientIp,
            req.userAgent,
            `[رصد تغير IP] [IP_SHIFT: FROM=${priorPlaybackSession.ipAddress} TO=${req.clientIp}] تم طلب بث جديد من IP مختلف (من ${priorPlaybackSession.ipAddress} إلى ${req.clientIp})`
          );
        }
      }
    }

    // 6. Generate unique session token & register active session
    const sessionToken = crypto.randomBytes(32).toString("hex");
    const sessionExpiresAt = new Date(Date.now() + this.HEARTBEAT_TTL_SECONDS * 1000);

    await prisma.activePlaybackSession.create({
      data: {
        userId: dbUserId,
        lessonId: req.lessonId,
        sessionToken,
        ipAddress: req.clientIp,
        userAgent: req.userAgent,
        deviceFingerprint: fingerprint,
        lastHeartbeat: now,
        expiresAt: sessionExpiresAt,
        revoked: false,
      },
    });

    // 7. Generate VaaS playback token via provider strategy
    const isGuestPreview =
      authReason === "GUEST_FREE_PREVIEW" ||
      (req as any).isGuest ||
      !req.userId ||
      req.userId === "guest" ||
      req.userRole === "GUEST";

    const playbackInfo = await vaasProvider.generatePlaybackToken(
      {
        userId: req.userId,
        userEmail: req.userEmail,
        userRole: req.userRole,
        lessonId: lesson.id,
        videoId: lesson.videoId,
        videoLibraryId: lesson.videoLibraryId,
        videoProvider: lesson.videoProvider,
        clientIp: req.clientIp,
        userAgent: req.userAgent,
        expiresInSeconds: isGuestPreview ? 600 : (dbConfig?.defaultTtlSeconds || 3600),
        disableWatermark: isGuestPreview,
        isGuestPreview,
      },
      dbConfig
    );

    // 8. Audit success
    await this.logAudit(req.userId, req.lessonId, "GRANTED", req.clientIp, req.userAgent, `Granted via ${authReason}`);

    return {
      allowed: true,
      sessionToken,
      playbackInfo,
      lesson: {
        id: lesson.id,
        title: lesson.title,
        durationSeconds: lesson.durationSeconds,
        isPreview: lesson.isPreview,
        courseId: course.id,
      },
    };
  }

  /**
   * Heartbeat Pinger: Keeps streaming session alive & checks for concurrent session eviction
   */
  public static async processHeartbeat(sessionToken: string, clientIp: string, userAgent: string): Promise<{ valid: boolean; reason?: string }> {
    if (!sessionToken) {
      return { valid: false, reason: "رمز الجلسة مفقود" };
    }

    const session = await prisma.activePlaybackSession.findUnique({
      where: { sessionToken },
      include: {
        lesson: {
          include: {
            module: {
              include: {
                course: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      return { valid: false, reason: "جلسة البث غير موجودة" };
    }

    if (session.revoked) {
      return {
        valid: false,
        reason: "تم إنهاء جلسة البث الخاصة بك بسبب فتح البث من جهاز آخر أو سحب صلاحية الاشتراك.",
      };
    }

    if (session.expiresAt < new Date()) {
      return { valid: false, reason: "انتهت صلاحية جلسة البث الحالية" };
    }

    // Real-Time Entitlement Validation during active video stream
    const lesson = session.lesson;
    const course = lesson?.module?.course;

    if (course && lesson) {
      // Check user role if session belongs to a registered user
      const user = (session.userId && session.userId !== "guest")
        ? await prisma.user.findUnique({
            where: { id: session.userId },
            select: { role: true, accountStatus: true },
          })
        : null;

      if (user?.accountStatus === "BANNED" || user?.accountStatus === "SUSPENDED") {
        await prisma.activePlaybackSession.update({
          where: { id: session.id },
          data: { revoked: true },
        });
        await this.logAudit(session.userId, session.lessonId, "STREAM_REVOKED_USER_SUSPENDED", clientIp, userAgent, "User account suspended during streaming");
        return { valid: false, reason: "تم إيقاف حسابك الإجمالي. تم إلغاء جلسة البث." };
      }

      const isExempt = user?.role === "SUPER_ADMIN" || (session.userId && course.instructorId === session.userId) || lesson.isPreview;

      if (!isExempt) {
        if (!session.userId || session.userId === "guest") {
          await prisma.activePlaybackSession.update({
            where: { id: session.id },
            data: { revoked: true },
          });
          await this.logAudit(session.userId, session.lessonId, "STREAM_REVOKED_NO_ENROLLMENT", clientIp, userAgent, "Guest requested non-preview lesson heartbeat");
          return { valid: false, reason: "عذراً، يتطلب مشاهدة هذا الدرس التسجيل والاشتراك في الدورة أولاً." };
        }

        const enrollment = await prisma.courseEnrollment.findUnique({
          where: {
            userId_courseId: {
              userId: session.userId,
              courseId: course.id,
            },
          },
        });

        const now = new Date();

        if (!enrollment) {
          await prisma.activePlaybackSession.update({
            where: { id: session.id },
            data: { revoked: true },
          });
          await this.logAudit(session.userId, session.lessonId, "STREAM_REVOKED_NO_ENROLLMENT", clientIp, userAgent, "No enrollment found during heartbeat check");
          return { valid: false, reason: "تم سحب صلاحية الاشتراك في هذه الدورة. تم إيقاف المشاهدة." };
        }

        if (enrollment.status === "SUSPENDED") {
          await prisma.activePlaybackSession.update({
            where: { id: session.id },
            data: { revoked: true },
          });
          await this.logAudit(session.userId, session.lessonId, "STREAM_REVOKED_SUSPENDED", clientIp, userAgent, "Subscription suspended during heartbeat");
          return { valid: false, reason: "تم إيقاف اشتراكك في هذه الدورة مؤقتاً من قِبل الإدارة. تم إلغاء البث." };
        }

        if (enrollment.status === "CANCELLED") {
          await prisma.activePlaybackSession.update({
            where: { id: session.id },
            data: { revoked: true },
          });
          await this.logAudit(session.userId, session.lessonId, "STREAM_REVOKED_CANCELLED", clientIp, userAgent, "Subscription cancelled during heartbeat");
          return { valid: false, reason: "تم إلغاء وسحب اشتراكك في هذه الدورة التدريبية." };
        }

        if (enrollment.status === "PENDING_PAYMENT") {
          await prisma.activePlaybackSession.update({
            where: { id: session.id },
            data: { revoked: true },
          });
          await this.logAudit(session.userId, session.lessonId, "STREAM_REVOKED_PENDING_PAYMENT", clientIp, userAgent, "Subscription pending payment during heartbeat");
          return { valid: false, reason: "اشتراكك في هذه الدورة بانتظار تأكيد وتوثيق عملية الدفع." };
        }

        if (enrollment.status === "EXPIRED" || (enrollment.status === "ACTIVE" && !enrollment.isLifetime && enrollment.expiresAt && enrollment.expiresAt <= now)) {
          if (enrollment.status === "ACTIVE") {
            await prisma.courseEnrollment.update({
              where: { id: enrollment.id },
              data: { status: "EXPIRED" },
            });
          }
          await prisma.activePlaybackSession.update({
            where: { id: session.id },
            data: { revoked: true },
          });
          await this.logAudit(session.userId, session.lessonId, "STREAM_REVOKED_EXPIRED", clientIp, userAgent, "Subscription expired during active streaming session");
          return { valid: false, reason: "انتهت صلاحية اشتراكك في هذه الدورة أثناء البث. يرجى تجديد الاشتراك لمتابعة المشاهدة." };
        }
      }
    }

    // Anti-session hijacking & Strict IP Shift Safeguard
    const policy = await getSessionSecurityPolicy();
    if (session.ipAddress && session.ipAddress !== clientIp) {
      if (policy.strictIpShiftCheck) {
        await prisma.activePlaybackSession.update({
          where: { id: session.id },
          data: { revoked: true, expiresAt: new Date() },
        });

        await this.logAudit(
          session.userId,
          session.lessonId,
          "STREAM_REVOKED_IP_SHIFT",
          clientIp,
          userAgent,
          `[طرد تلقائي - رصد IP] [IP_SHIFT: FROM=${session.ipAddress} TO=${clientIp}] تم رصد تغير مفاجئ في عنوان IP الخاص بالجلسة (من ${session.ipAddress} إلى ${clientIp}) وفق خيار Strict IP Shift | بواسطة: النظام التلقائي (Auto)`
        );

        return {
          valid: false,
          reason: "تم رصد تغيير مفاجئ في عنوان IP الخاص بمتصفحك أثناء البث الحي. تم إيقاف المشاهدة أمنياً لحماية حسابك.",
        };
      } else {
        await this.logAudit(
          session.userId,
          session.lessonId,
          "IP_SHIFT_DETECTED",
          clientIp,
          userAgent,
          `[رصد تغير IP] [IP_SHIFT: FROM=${session.ipAddress} TO=${clientIp}] تم رصد تغير في عنوان IP الخاص بالجلسة (من ${session.ipAddress} إلى ${clientIp})`
        );

        await prisma.activePlaybackSession.update({
          where: { id: session.id },
          data: { ipAddress: clientIp },
        });
      }
    }

    // Refresh heartbeat
    const newExpiresAt = new Date(Date.now() + this.HEARTBEAT_TTL_SECONDS * 1000);
    await prisma.activePlaybackSession.update({
      where: { id: session.id },
      data: {
        lastHeartbeat: new Date(),
        expiresAt: newExpiresAt,
      },
    });

    return { valid: true };
  }

  /**
   * Admin Force Session Revocation
   */
  public static async revokeSession(sessionId: string, reason?: string) {
    const session = await prisma.activePlaybackSession.update({
      where: { id: sessionId },
      data: { revoked: true },
    });
    return session;
  }

  /**
   * Revoke all active playback sessions for a specific user and course
   */
  public static async revokeUserCourseSessions(userId: string, courseId: string) {
    try {
      const lessons = await prisma.lesson.findMany({
        where: { module: { courseId } },
        select: { id: true },
      });
      const lessonIds = lessons.map((l) => l.id);
      if (lessonIds.length > 0) {
        await prisma.activePlaybackSession.updateMany({
          where: {
            userId,
            lessonId: { in: lessonIds },
            revoked: false,
          },
          data: { revoked: true },
        });
      }
    } catch (err) {
      console.error("Failed to revoke active user playback sessions for course:", err);
    }
  }

  /**
   * Course Enrollment Grant (with Idempotency & Duration Calculation)
   */
  public static async enrollUser(userId: string, courseId: string, idempotencyKey?: string): Promise<{ success: boolean; enrollmentId: string }> {
    if (idempotencyKey) {
      const existing = await prisma.courseEnrollment.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        return { success: true, enrollmentId: existing.id };
      }
    }

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new Error("الدورة التدريبية غير موجودة");
    }

    // Determine access duration in days
    let durationDays: number | null = null;
    let isLifetime = false;

    switch (course.accessDurationType) {
      case "MONTH_1":
        durationDays = 30;
        break;
      case "MONTH_6":
        durationDays = 180;
        break;
      case "YEAR_1":
        durationDays = 365;
        break;
      case "CUSTOM":
        durationDays = course.accessDurationDays || 30;
        break;
      case "LIFETIME":
      default:
        isLifetime = true;
        durationDays = null;
        break;
    }

    const now = new Date();
    const existingEnrollment = await prisma.courseEnrollment.findUnique({
      where: {
        userId_courseId: { userId, courseId },
      },
    });

    let accessStartsAt = now;
    let expiresAt: Date | null = null;

    if (isLifetime) {
      expiresAt = null;
    } else if (durationDays) {
      // If user already had an active enrollment that hasn't expired yet, stack/extend from current expiresAt
      if (existingEnrollment && existingEnrollment.expiresAt && existingEnrollment.expiresAt > now) {
        accessStartsAt = existingEnrollment.accessStartsAt || now;
        expiresAt = new Date(existingEnrollment.expiresAt.getTime() + durationDays * 24 * 60 * 60 * 1000);
      } else {
        accessStartsAt = now;
        expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      }
    }

    const enrollment = await prisma.courseEnrollment.upsert({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
      update: {
        status: "ACTIVE",
        accessStartsAt,
        expiresAt,
        isLifetime,
        idempotencyKey: idempotencyKey || null,
      },
      create: {
        userId,
        courseId,
        status: "ACTIVE",
        accessStartsAt,
        expiresAt,
        isLifetime,
        idempotencyKey: idempotencyKey || null,
      },
    });

    return { success: true, enrollmentId: enrollment.id };
  }

  private static async logAudit(userId: string | null, lessonId: string, decision: string, ipAddress: string, userAgent: string, reason?: string) {
    try {
      let dbUserId: string | null = null;
      if (userId && !userId.startsWith("GUEST_") && userId !== "guest") {
        const u = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true },
        });
        if (u) dbUserId = u.id;
      }

      const safeLessonId = lessonId || "UNKNOWN_LESSON";
      const safeDecision = decision || "UNKNOWN";
      const safeIp = ipAddress || "127.0.0.1";
      const safeUa = userAgent || "Unknown Browser";

      await prisma.streamAuditLog.create({
        data: {
          userId: dbUserId,
          lessonId: safeLessonId,
          decision: safeDecision,
          ipAddress: safeIp,
          userAgent: safeUa,
          reason: reason || null,
        },
      });

      // Synchronize with Central Audit Log if it's a revocation or eviction
      if (decision && (decision.includes("REVOKED") || decision.includes("EVICTED") || decision.includes("DENIED"))) {
        const actionType = decision.includes("EVICTED") ? "CONCURRENT_SESSION_EVICTED" : "STREAM_REVOKED";
        await prisma.auditLog.create({
          data: {
            userId: dbUserId,
            action: actionType,
            details: `[نظام الأمان اللحظي] القرار: ${safeDecision} | السبب: ${reason || "انتهكت السياسة الأمنية للبث"} | بواسطة: النظام التلقائي (Auto)`,
            ipAddress: safeIp,
            userAgent: safeUa,
          },
        });
      }
    } catch (err) {
      console.error("Stream Audit Log Failed:", err);
    }
  }
}
