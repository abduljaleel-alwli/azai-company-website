import { EntitlementsDAO } from "./entitlements.dao.js";
import { EntitlementService } from "../../../services/lms/entitlementService.js";
import prisma from "../../../models/prisma.js";
import { CompletionService } from "../completion/completion.service.js";
import {
  sanitizeUserResource,
  sanitizeCourseResource,
  sanitizeAuditLogResource,
} from "./entitlements.dto.js";

export class EntitlementsService {
  public static async getAllEnrollments(filters?: {
    search?: string;
    status?: string;
    courseId?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
  }) {
    const result = await EntitlementsDAO.findAllEnrollmentsPaginated(filters || {});
    const now = new Date();

    const mappedEnrollments = result.items.map((e) => {
      let currentStatus = e.status;
      // Auto-expire check calculation
      if (currentStatus === "ACTIVE" && !e.isLifetime && e.expiresAt && new Date(e.expiresAt) <= now) {
        currentStatus = "EXPIRED";
      }

      const daysRemaining = e.isLifetime
        ? null
        : e.expiresAt
        ? Math.max(0, Math.ceil((new Date(e.expiresAt).getTime() - now.getTime()) / (1000 * 3600 * 24)))
        : null;

      return {
        id: e.id,
        userId: e.userId,
        courseId: e.courseId,
        status: currentStatus,
        enrolledAt: e.createdAt.toISOString(),
        accessStartsAt: e.accessStartsAt ? e.accessStartsAt.toISOString() : e.createdAt.toISOString(),
        expiresAt: e.expiresAt ? e.expiresAt.toISOString() : null,
        isLifetime: e.isLifetime,
        daysRemaining,
        user: sanitizeUserResource(e.user),
        course: sanitizeCourseResource(e.course),
      };
    });

    return {
      enrollments: mappedEnrollments,
      pagination: {
        total: result.total,
        totalPages: result.totalPages,
        page: result.page,
        limit: result.limit,
        hasNextPage: result.hasNextPage,
        hasPrevPage: result.hasPrevPage,
      },
      stats: result.stats,
    };
  }

  public static async getUserEnrollments(userId: string) {
    if (!userId) return [];
    const enrollments = await EntitlementsDAO.findUserEnrollments(userId);
    const now = new Date();

    const courseIds = (enrollments || [])
      .map(e => e?.courseId)
      .filter((id): id is string => Boolean(id));

    // Fetch user progress, certificates, and survey responses across all enrolled courses
    const [lessonProgresses, completionRecords, issuedCertificates, surveyResponses] = await Promise.all([
      courseIds.length > 0 ? prisma.lessonProgress.findMany({
        where: { userId, courseId: { in: courseIds }, isCompleted: true },
        select: { courseId: true, lessonId: true },
      }) : [],
      courseIds.length > 0 ? prisma.courseCompletionRecord.findMany({
        where: { userId, courseId: { in: courseIds } },
      }) : [],
      courseIds.length > 0 ? prisma.issuedCertificate.findMany({
        where: { userId, courseId: { in: courseIds }, status: "VALID" },
        select: { id: true, courseId: true, serialNumber: true, completionDate: true },
      }) : [],
      courseIds.length > 0 ? prisma.courseSurveyResponse.findMany({
        where: { userId, courseId: { in: courseIds } },
        select: { courseId: true },
      }) : [],
    ]);

    const result = [];
    for (const e of (enrollments || [])) {
      if (!e) continue;
      const course = e.course;
      if (!course) continue;

      const modules = course.modules || [];
      const totalLessons = modules.reduce((sum: number, m: any) => sum + (m?.lessons?.length || 0), 0);

      const completedCount = lessonProgresses.filter(lp => lp.courseId === course.id).length;
      const progressPercentage = totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 100;

      const criteria = CompletionService.parseCriteria(course.completionCriteriaJson);
      const lessonsOk = !criteria.require100PercentLessons || (totalLessons > 0 && completedCount >= totalLessons);
      const hasSurvey = surveyResponses.some(sr => sr.courseId === course.id);
      const surveyOk = !criteria.requireSurveyCompletion || hasSurvey;

      const completionRecord = completionRecords.find(cr => cr.courseId === course.id);
      const isCompleted = completionRecord
        ? Boolean(completionRecord.isCompleted) && surveyOk && lessonsOk
        : (lessonsOk && surveyOk);

      const cert = issuedCertificates.find(c => c.courseId === course.id);

      let status = e.status || "ACTIVE";
      // Auto-expire check
      if (status === "ACTIVE" && !e.isLifetime && e.expiresAt && new Date(e.expiresAt) <= now) {
        try {
          await EntitlementsDAO.updateStatus(e.userId, e.courseId, "EXPIRED");
        } catch (err) {
          console.warn("Could not update expired status in DB:", err);
        }
        status = "EXPIRED";
      }

      const daysRemaining = e.isLifetime
        ? null
        : e.expiresAt
        ? Math.max(0, Math.ceil((new Date(e.expiresAt).getTime() - now.getTime()) / (1000 * 3600 * 24)))
        : null;

      result.push({
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description || "",
        thumbnail: course.thumbnail || "",
        price: course.price,
        level: course.level,
        instructor: course.instructor || null,
        totalModulesCount: modules.length,
        totalLessonsCount: totalLessons,
        completedLessonsCount: completedCount,
        progressPercentage,
        isCompleted,
        certificate: cert ? {
          id: cert.id,
          serialNumber: cert.serialNumber,
          completionDate: cert.completionDate ? new Date(cert.completionDate).toISOString() : null,
        } : null,
        accreditationBadgeEnabled: Boolean(course.accreditationBadgeEnabled),
        accreditationTitle: course.accreditationTitle || "",
        accreditationLogoUrl: course.accreditationLogoUrl || null,
        status,
        enrolledAt: e.createdAt ? new Date(e.createdAt).toISOString() : new Date().toISOString(),
        accessStartsAt: (e.accessStartsAt ? new Date(e.accessStartsAt) : (e.createdAt ? new Date(e.createdAt) : new Date())).toISOString(),
        expiresAt: e.expiresAt ? new Date(e.expiresAt).toISOString() : null,
        isLifetime: e.isLifetime ?? !e.expiresAt,
        daysRemaining,
        accessDurationType: course.accessDurationType,
      });
    }

    return result;
  }

  public static async enrollUserInCourse(userId: string, courseId: string, idempotencyKey?: string) {
    try {
      const existing = await EntitlementsDAO.findEnrollment(userId, courseId);
      if (existing) {
        if (existing.status !== "ACTIVE") {
          const updated = await EntitlementsDAO.updateStatus(userId, courseId, "ACTIVE");
          return { enrollment: updated, alreadyEnrolled: true };
        }
        return { enrollment: existing, alreadyEnrolled: true };
      }
      const created = await EntitlementsDAO.createEnrollment({
        userId,
        courseId,
        status: "ACTIVE",
        isLifetime: true,
        idempotencyKey: idempotencyKey || null,
      });
      return { enrollment: created, alreadyEnrolled: false };
    } catch (err) {
      console.error("[EntitlementsService.enrollUserInCourse] Error:", err);
      throw err;
    }
  }

  public static async manualGrantAccess(
    adminId: string,
    payload: {
      userId: string;
      courseId: string;
      durationType?: "MONTH_1" | "MONTH_6" | "YEAR_1" | "LIFETIME" | "CUSTOM";
      expiresAt?: string;
      reason: string;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    // Resolve user by ID or Email
    const targetUser = await EntitlementsDAO.findUserByIdOrEmail(payload.userId);
    if (!targetUser) {
      throw new Error(`لم يتم العثور على طالب بالمعرف أو البريد الإلكتروني: ${payload.userId}`);
    }

    const course = await prisma.course.findUnique({ where: { id: payload.courseId } });
    if (!course) {
      throw new Error("الدورة التدريبية غير موجودة");
    }

    const durationType = payload.durationType || "LIFETIME";
    let expiresAtDate: Date | null = null;
    let isLifetime = false;
    const now = new Date();

    if (durationType === "LIFETIME") {
      isLifetime = true;
      expiresAtDate = null;
    } else if (durationType === "CUSTOM" && payload.expiresAt) {
      expiresAtDate = new Date(payload.expiresAt);
      isLifetime = false;
    } else {
      let addDays = 365;
      if (durationType === "MONTH_1") addDays = 30;
      if (durationType === "MONTH_6") addDays = 180;
      expiresAtDate = new Date(now.getTime() + addDays * 24 * 60 * 60 * 1000);
      isLifetime = false;
    }

    const existing = await EntitlementsDAO.findEnrollment(targetUser.id, course.id);
    let enrollment;

    if (existing) {
      enrollment = await EntitlementsDAO.updateExpiry(targetUser.id, course.id, expiresAtDate, isLifetime, "ACTIVE");
    } else {
      enrollment = await EntitlementsDAO.createEnrollment({
        userId: targetUser.id,
        courseId: course.id,
        status: "ACTIVE",
        accessStartsAt: now,
        expiresAt: expiresAtDate,
        isLifetime,
      });
    }

    // Audit Log Entry
    await EntitlementsDAO.recordAuditLog(
      adminId,
      "LMS_ENTITLEMENT_MANUAL_GRANT",
      {
        targetUserId: targetUser.id,
        targetUserEmail: targetUser.email,
        courseId: course.id,
        courseTitle: course.title,
        durationType,
        expiresAt: expiresAtDate,
        isLifetime,
        reason: payload.reason,
      },
      ipAddress,
      userAgent
    );

    return enrollment;
  }

  public static async updateSubscriptionStatus(
    adminId: string,
    payload: { userId: string; courseId: string; status: string; reason: string },
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await EntitlementsDAO.findEnrollment(payload.userId, payload.courseId);
    if (!existing) {
      throw new Error("اشتراك الطالب في هذه الدورة غير موجود");
    }

    const now = new Date();
    let newExpiresAt = existing.expiresAt;
    let newIsLifetime = existing.isLifetime;

    if (payload.status === "ACTIVE") {
      if (!existing.isLifetime && (!existing.expiresAt || existing.expiresAt <= now)) {
        // Auto-extend to 30 days if activating an expired/non-expiry-set subscription
        newExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      }
    } else if (payload.status === "EXPIRED") {
      newIsLifetime = false;
      if (!existing.expiresAt || existing.expiresAt > now) {
        newExpiresAt = now;
      }
    } else if (payload.status === "GRACE_PERIOD") {
      newIsLifetime = false;
      if (!existing.expiresAt || existing.expiresAt > now) {
        newExpiresAt = now;
      }
    }

    const updated = await prisma.courseEnrollment.update({
      where: {
        userId_courseId: { userId: payload.userId, courseId: payload.courseId },
      },
      data: {
        status: payload.status,
        expiresAt: newExpiresAt,
        isLifetime: newIsLifetime,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });

    // If new status is not ACTIVE or GRACE_PERIOD, immediately revoke active video streaming sessions
    if (payload.status !== "ACTIVE" && payload.status !== "GRACE_PERIOD") {
      await EntitlementService.revokeUserCourseSessions(payload.userId, payload.courseId);
    }

    await EntitlementsDAO.recordAuditLog(
      adminId,
      "LMS_ENTITLEMENT_STATUS_UPDATE",
      {
        targetUserId: payload.userId,
        courseId: payload.courseId,
        oldStatus: existing.status,
        newStatus: payload.status,
        reason: payload.reason,
        expiresAt: newExpiresAt,
      },
      ipAddress,
      userAgent
    );

    return updated;
  }

  public static async extendSubscription(
    adminId: string,
    payload: { userId: string; courseId: string; days: number; reason: string },
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await EntitlementsDAO.findEnrollment(payload.userId, payload.courseId);
    if (!existing) {
      throw new Error("اشتراك الطالب في هذه الدورة غير موجود");
    }

    const now = new Date();
    const currentExpiry = existing.expiresAt && existing.expiresAt > now ? existing.expiresAt : now;
    const newExpiry = new Date(currentExpiry.getTime() + payload.days * 24 * 60 * 60 * 1000);

    let targetStatus = existing.status;
    if (newExpiry > now && (existing.status === "EXPIRED" || existing.status === "PENDING_PAYMENT" || existing.status === "GRACE_PERIOD")) {
      targetStatus = "ACTIVE";
    }

    const updated = await EntitlementsDAO.updateExpiry(payload.userId, payload.courseId, newExpiry, false, targetStatus);

    await EntitlementsDAO.recordAuditLog(
      adminId,
      "LMS_ENTITLEMENT_EXTENSION",
      {
        targetUserId: payload.userId,
        courseId: payload.courseId,
        extensionDays: payload.days,
        previousExpiresAt: existing.expiresAt,
        newExpiresAt: newExpiry,
        newStatus: targetStatus,
        reason: payload.reason,
      },
      ipAddress,
      userAgent
    );

    return updated;
  }

  public static async revokeAccess(adminId: string, userId: string, courseId: string, reason?: string, ipAddress?: string, userAgent?: string) {
    const updated = await EntitlementsDAO.updateStatus(userId, courseId, "CANCELLED");

    // Revoke all live video streaming sessions for this user & course immediately
    await EntitlementService.revokeUserCourseSessions(userId, courseId);

    await EntitlementsDAO.recordAuditLog(
      adminId,
      "LMS_ENTITLEMENT_REVOCATION",
      {
        targetUserId: userId,
        courseId,
        reason: reason || "سحب الصلاحية بواسطة الإدارة",
      },
      ipAddress,
      userAgent
    );

    return updated;
  }

  public static async syncExpiredEntitlements() {
    const now = new Date();
    const expiredCount = await prisma.courseEnrollment.updateMany({
      where: {
        status: "ACTIVE",
        isLifetime: false,
        expiresAt: {
          lte: now,
        },
      },
      data: {
        status: "EXPIRED",
      },
    });

    return { processedAt: now.toISOString(), expiredCount: expiredCount.count };
  }

  public static async getAuditHistory() {
    const rawLogs = await EntitlementsDAO.getEntitlementAuditLogs(50);
    return rawLogs.map(sanitizeAuditLogResource);
  }

  public static async generateSecureStreamToken(
    userId: string | null,
    lessonId: string,
    ipAddress: string,
    userAgent: string,
    deviceFingerprint?: string,
    userEmail?: string | null,
    userRole?: string
  ) {
    return EntitlementService.requestStreamToken({
      userId: userId || `GUEST_${deviceFingerprint || ipAddress}`,
      userEmail: userEmail || userId || "guest@preview",
      userRole: userRole || (userId ? "CLIENT" : "GUEST"),
      lessonId,
      clientIp: ipAddress,
      userAgent,
      deviceFingerprint,
      isGuest: !userId,
    });
  }
}

