import prisma from "../../../models/prisma.js";

/**
 * XSS & Script Injection Sanitizer Helper
 */
export function sanitizeText(text: string): string {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
    .replace(/javascript:/gi, "")
    .replace(/on\w+=/gi, "");
}

export class CourseReviewsService {
  /**
   * Helper: Get or initialize global review moderation settings
   */
  public static async getGlobalSettings() {
    let settings = await prisma.courseReviewSettings.findUnique({
      where: { id: "GLOBAL_REVIEW_SETTINGS" },
    });

    if (!settings) {
      settings = await prisma.courseReviewSettings.create({
        data: {
          id: "GLOBAL_REVIEW_SETTINGS",
          autoApproveReviews: true,
          minProgressPercentage: 80,
          profanityKeywords: "احتيال, نصاب, سب, قذف, كلمة_مسيئة",
          allowStudentEdits: true,
          requireWrittenFeedback: false,
        },
      });
    }

    return settings;
  }

  /**
   * Helper: Update global review moderation settings
   */
  public static async updateGlobalSettings(data: {
    autoApproveReviews?: boolean;
    minProgressPercentage?: number;
    profanityKeywords?: string | null;
    allowStudentEdits?: boolean;
    requireWrittenFeedback?: boolean;
  }) {
    const existing = await this.getGlobalSettings();

    return prisma.courseReviewSettings.update({
      where: { id: existing.id },
      data: {
        ...(data.autoApproveReviews !== undefined && { autoApproveReviews: data.autoApproveReviews }),
        ...(data.minProgressPercentage !== undefined && { minProgressPercentage: data.minProgressPercentage }),
        ...(data.profanityKeywords !== undefined && {
          profanityKeywords: data.profanityKeywords ? sanitizeText(data.profanityKeywords) : null,
        }),
        ...(data.allowStudentEdits !== undefined && { allowStudentEdits: data.allowStudentEdits }),
        ...(data.requireWrittenFeedback !== undefined && { requireWrittenFeedback: data.requireWrittenFeedback }),
      },
    });
  }

  /**
   * Helper: Check text against profanity / spam keywords
   */
  public static async checkForSpamOrProfanity(text: string): Promise<{ isSpam: boolean; matchedKeyword?: string }> {
    if (!text || !text.trim()) return { isSpam: false };

    const settings = await this.getGlobalSettings();
    if (!settings.profanityKeywords) return { isSpam: false };

    const keywords = settings.profanityKeywords
      .split(/[,;\n]/)
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length > 0);

    const lowerText = text.toLowerCase();
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        return { isSpam: true, matchedKeyword: keyword };
      }
    }

    return { isSpam: false };
  }

  /**
   * Get public approved reviews and aggregate ratings for a course
   */
  public static async getPublicCourseReviews(courseId: string) {
    const reviews = await prisma.courseSurveyResponse.findMany({
      where: {
        courseId,
        isApproved: true,
        moderationStatus: "APPROVED",
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: [
        { isFeatured: "desc" },
        { submittedAt: "desc" },
      ],
    });

    const totalCount = reviews.length;
    let avgRating = 5;
    let avgContentQuality = 5;
    let avgInstructor = 5;

    const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    if (totalCount > 0) {
      const sumOverall = reviews.reduce((acc, r) => acc + (r.rating || 5), 0);
      const sumContent = reviews.reduce((acc, r) => acc + (r.contentQualityRating || r.rating || 5), 0);
      const sumInstructor = reviews.reduce((acc, r) => acc + (r.instructorRating || r.rating || 5), 0);

      avgRating = Number((sumOverall / totalCount).toFixed(1));
      avgContentQuality = Number((sumContent / totalCount).toFixed(1));
      avgInstructor = Number((sumInstructor / totalCount).toFixed(1));

      reviews.forEach((r) => {
        const score = Math.max(1, Math.min(5, r.rating || 5));
        ratingDistribution[score] = (ratingDistribution[score] || 0) + 1;
      });
    }

    return {
      reviews,
      summary: {
        totalCount,
        avgRating,
        avgContentQuality,
        avgInstructor,
        ratingDistribution,
      },
    };
  }

  /**
   * Admin: List all course reviews with comprehensive server-side filtering, sorting, RBAC scope isolation & pagination
   */
  public static async getAllReviewsForAdmin(
    params: {
      courseId?: string;
      search?: string;
      moderationStatus?: string;
      rating?: number;
      hasOfficialResponse?: boolean;
      isFeatured?: boolean;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
      startDate?: string;
      endDate?: string;
    },
    userScope?: { id: string; role: string }
  ) {
    const where: any = {};

    // 1. Role & Scope Isolation: If non-admin (e.g., INSTRUCTOR), restrict to instructor's courses
    if (userScope && userScope.role !== "SUPER_ADMIN" && userScope.role !== "ADMIN") {
      where.course = { instructorId: userScope.id };
    }

    if (params.courseId && params.courseId !== "ALL") {
      where.courseId = params.courseId;
    }

    if (params.moderationStatus && params.moderationStatus !== "ALL") {
      where.moderationStatus = params.moderationStatus;
    }

    if (params.rating && params.rating >= 1 && params.rating <= 5) {
      where.rating = params.rating;
    }

    if (params.hasOfficialResponse !== undefined) {
      if (params.hasOfficialResponse) {
        where.officialResponse = { not: null };
      } else {
        where.officialResponse = null;
      }
    }

    if (params.isFeatured !== undefined) {
      where.isFeatured = params.isFeatured;
    }

    if (params.search && params.search.trim()) {
      const search = params.search.trim();
      where.OR = [
        { feedback: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { email: { contains: search } } },
        { course: { title: { contains: search } } },
      ];
    }

    if (params.startDate || params.endDate) {
      where.submittedAt = {};
      if (params.startDate) {
        where.submittedAt.gte = new Date(params.startDate);
      }
      if (params.endDate) {
        where.submittedAt.lte = new Date(params.endDate);
      }
    }

    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, Math.min(100, params.limit || 10));
    const skip = (page - 1) * limit;

    const validSortFields = ["submittedAt", "rating", "contentQualityRating", "instructorRating"];
    const sortBy = validSortFields.includes(params.sortBy || "") ? params.sortBy! : "submittedAt";
    const sortOrder = params.sortOrder === "asc" ? "asc" : "desc";

    const [total, rawReviews] = await Promise.all([
      prisma.courseSurveyResponse.count({ where }),
      prisma.courseSurveyResponse.findMany({
        where,
        select: {
          id: true,
          userId: true,
          courseId: true,
          rating: true,
          contentQualityRating: true,
          instructorRating: true,
          feedback: true,
          isApproved: true,
          moderationStatus: true,
          isFeatured: true,
          rejectionReason: true,
          flagReason: true,
          adminNotes: true,
          officialResponse: true,
          officialRespondedAt: true,
          officialResponderName: true,
          officialResponderRole: true,
          submittedAt: true,
          updatedAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
            },
          },
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
            },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    // DTO / API Resource Transformation: Principle of Least Privilege
    const reviews = rawReviews.map((r) => ({
      id: r.id,
      userId: r.userId,
      courseId: r.courseId,
      rating: r.rating ?? 5,
      contentQualityRating: r.contentQualityRating ?? 5,
      instructorRating: r.instructorRating ?? 5,
      feedback: r.feedback ?? "",
      isApproved: r.isApproved ?? true,
      moderationStatus: r.moderationStatus,
      isFeatured: r.isFeatured ?? false,
      rejectionReason: r.rejectionReason || null,
      flagReason: r.flagReason || null,
      adminNotes: r.adminNotes || null,
      officialResponse: r.officialResponse || null,
      officialRespondedAt: r.officialRespondedAt || null,
      officialResponderName: r.officialResponderName || null,
      officialResponderRole: r.officialResponderRole || null,
      submittedAt: r.submittedAt,
      updatedAt: r.updatedAt,
      user: r.user
        ? {
            id: r.user.id,
            name: r.user.name || "مستخدم غير معرف",
            email: r.user.email || "",
            avatar: r.user.avatar || null,
          }
        : null,
      course: r.course
        ? {
            id: r.course.id,
            title: r.course.title || "دورة غير معروفة",
            slug: r.course.slug || "",
          }
        : null,
    }));

    const totalPages = Math.ceil(total / limit) || 1;
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    const pagination = {
      total,
      page,
      limit,
      totalPages,
      hasNextPage,
      hasPrevPage,
      nextPage: hasNextPage ? page + 1 : null,
      prevPage: hasPrevPage ? page - 1 : null,
    };

    return {
      total,
      page,
      limit,
      totalPages,
      hasNextPage,
      hasPrevPage,
      nextPage: pagination.nextPage,
      prevPage: pagination.prevPage,
      reviews,
      pagination,
    };
  }

  /**
   * Admin: Real-Time Analytics & KPI Metrics
   */
  public static async getAnalyticsAndKPIs(courseId?: string, userScope?: { id: string; role: string }) {
    const where: any = {};
    if (userScope && userScope.role !== "SUPER_ADMIN" && userScope.role !== "ADMIN") {
      where.course = { instructorId: userScope.id };
    }
    if (courseId && courseId !== "ALL") {
      where.courseId = courseId;
    }

    const allReviews = await prisma.courseSurveyResponse.findMany({
      where,
      select: {
        id: true,
        rating: true,
        contentQualityRating: true,
        instructorRating: true,
        isApproved: true,
        moderationStatus: true,
        isFeatured: true,
        officialResponse: true,
      },
    });

    const totalCount = allReviews.length;

    let pendingCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    let flaggedSpamCount = 0;
    let archivedCount = 0;
    let featuredCount = 0;
    let respondedCount = 0;

    let sumOverall = 0;
    let sumContent = 0;
    let sumInstructor = 0;

    const starCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    allReviews.forEach((r) => {
      const status = r.moderationStatus || (r.isApproved ? "APPROVED" : "PENDING_APPROVAL");
      if (status === "APPROVED") approvedCount++;
      else if (status === "PENDING_APPROVAL") pendingCount++;
      else if (status === "REJECTED") rejectedCount++;
      else if (status === "FLAGGED_SPAM") flaggedSpamCount++;
      else if (status === "ARCHIVED") archivedCount++;

      if (r.isFeatured) featuredCount++;
      if (r.officialResponse) respondedCount++;

      const score = Math.max(1, Math.min(5, r.rating || 5));
      starCounts[score] = (starCounts[score] || 0) + 1;

      sumOverall += score;
      sumContent += Math.max(1, Math.min(5, r.contentQualityRating || score));
      sumInstructor += Math.max(1, Math.min(5, r.instructorRating || score));
    });

    const avgPlatformRating = totalCount > 0 ? Number((sumOverall / totalCount).toFixed(1)) : 5.0;
    const avgContentQuality = totalCount > 0 ? Number((sumContent / totalCount).toFixed(1)) : 5.0;
    const avgInstructorRating = totalCount > 0 ? Number((sumInstructor / totalCount).toFixed(1)) : 5.0;
    const officialResponseRatePercent =
      totalCount > 0 ? Number(((respondedCount / totalCount) * 100).toFixed(1)) : 0;

    const starBreakdownPercentages: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (totalCount > 0) {
      for (let star = 1; star <= 5; star++) {
        starBreakdownPercentages[star] = Number(((starCounts[star] / totalCount) * 100).toFixed(1));
      }
    }

    // Courses with reviews summary
    const coursesSummary = await prisma.course.findMany({
      where: {
        surveyResponses: { some: {} },
      },
      select: {
        id: true,
        title: true,
        slug: true,
        _count: {
          select: { surveyResponses: true },
        },
      },
      take: 10,
    });

    return {
      kpis: {
        totalReviews: totalCount,
        avgPlatformRating,
        avgContentQuality,
        avgInstructorRating,
        pendingCount,
        approvedCount,
        rejectedCount,
        flaggedSpamCount,
        archivedCount,
        featuredCount,
        respondedCount,
        officialResponseRatePercent,
      },
      starCounts,
      starBreakdownPercentages,
      coursesSummary,
    };
  }

  /**
   * Admin: Update moderation status of a review
   */
  public static async updateModerationStatus(
    reviewId: string,
    status: "APPROVED" | "PENDING_APPROVAL" | "REJECTED" | "FLAGGED_SPAM" | "ARCHIVED",
    reason?: string,
    adminNotes?: string,
    adminUser?: { id: string; name: string }
  ) {
    const existing = await prisma.courseSurveyResponse.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new Error("التقييم المطلوب غير موجود");
    }

    const isApproved = status === "APPROVED";
    const sanitizedReason = reason ? sanitizeText(reason) : null;
    const sanitizedAdminNotes = adminNotes ? sanitizeText(adminNotes) : null;

    const updated = await prisma.courseSurveyResponse.update({
      where: { id: reviewId },
      data: {
        moderationStatus: status,
        isApproved,
        ...(status === "REJECTED" && { rejectionReason: sanitizedReason }),
        ...(status === "FLAGGED_SPAM" && { flagReason: sanitizedReason }),
        ...(sanitizedAdminNotes && { adminNotes: sanitizedAdminNotes }),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });

    if (adminUser) {
      try {
        await prisma.auditLog.create({
          data: {
            userId: adminUser.id,
            action: `MODERATE_REVIEW_${status}`,
            details: `تحديث حالة التقييم (${reviewId}) إلى ${status}. السبب: ${sanitizedReason || "لا يوجد"}`,
          },
        });
      } catch (e) {
        // Ignore audit failure
      }
    }

    return updated;
  }

  /**
   * Admin: Toggle Featured status
   */
  public static async toggleFeatured(reviewId: string, isFeatured: boolean) {
    const existing = await prisma.courseSurveyResponse.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new Error("التقييم المطلوب غير موجود");
    }

    return prisma.courseSurveyResponse.update({
      where: { id: reviewId },
      data: { isFeatured },
    });
  }

  /**
   * Admin / Instructor: Add or Edit Official Response
   */
  public static async addOfficialResponse(
    reviewId: string,
    responseText: string,
    responderUser: { name: string; role: string }
  ) {
    const existing = await prisma.courseSurveyResponse.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new Error("التقييم المطلوب غير موجود");
    }

    const sanitizedResponse = sanitizeText(responseText);

    return prisma.courseSurveyResponse.update({
      where: { id: reviewId },
      data: {
        officialResponse: sanitizedResponse,
        officialRespondedAt: new Date(),
        officialResponderName: responderUser.name || "إدارة المنصة",
        officialResponderRole: (responderUser.role === "SUPER_ADMIN" || responderUser.role === "ADMIN") ? "إدارة الأكاديمية الرسمية" : "المدرب المعتمد",
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
  }

  /**
   * Admin / Instructor: Remove Official Response
   */
  public static async deleteOfficialResponse(reviewId: string) {
    const existing = await prisma.courseSurveyResponse.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new Error("التقييم المطلوب غير موجود");
    }

    return prisma.courseSurveyResponse.update({
      where: { id: reviewId },
      data: {
        officialResponse: null,
        officialRespondedAt: null,
        officialResponderName: null,
        officialResponderRole: null,
      },
    });
  }

  /**
   * Admin: Delete a review entry
   */
  public static async deleteReview(reviewId: string, adminUser?: { id: string }) {
    const existing = await prisma.courseSurveyResponse.findUnique({ where: { id: reviewId } });
    if (!existing) {
      throw new Error("التقييم غير موجود");
    }

    const deleted = await prisma.courseSurveyResponse.delete({ where: { id: reviewId } });

    if (adminUser) {
      try {
        await prisma.auditLog.create({
          data: {
            userId: adminUser.id,
            action: "DELETE_COURSE_REVIEW",
            details: `حذف تقييم الطالب ID: ${reviewId}`,
          },
        });
      } catch (e) {
        // Ignore audit log error
      }
    }

    return deleted;
  }
}
