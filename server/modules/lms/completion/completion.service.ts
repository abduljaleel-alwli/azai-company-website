import prisma from "../../../models/prisma.js";
import { CertificateService } from "../certificates/certificate.service.js";
import sanitizeHtml from "sanitize-html";

export interface CompletionCriteria {
  require100PercentLessons: boolean;
  requireSurveyCompletion: boolean;
  minWatchTimePercent: number; // e.g. 80
}

export const DEFAULT_COMPLETION_CRITERIA: CompletionCriteria = {
  require100PercentLessons: true,
  requireSurveyCompletion: false,
  minWatchTimePercent: 80,
};

function sanitizeString(val?: string | null): string {
  if (!val) return "";
  return sanitizeHtml(val, { allowedTags: [], allowedAttributes: {} }).trim();
}

export class CompletionService {
  /**
   * Parse completion criteria from JSON string with safety fallbacks
   */
  public static parseCriteria(criteriaJson?: string | null): CompletionCriteria {
    if (!criteriaJson) return DEFAULT_COMPLETION_CRITERIA;
    try {
      const parsed = JSON.parse(criteriaJson);
      return {
        require100PercentLessons: parsed.require100PercentLessons ?? true,
        requireSurveyCompletion: Boolean(parsed.requireSurveyCompletion),
        minWatchTimePercent: typeof parsed.minWatchTimePercent === "number" ? parsed.minWatchTimePercent : 80,
      };
    } catch {
      return DEFAULT_COMPLETION_CRITERIA;
    }
  }

  /**
   * Update Course Certificate & Accreditation Settings and Completion Criteria
   */
  public static async updateCourseCertificateSettings(
    courseId: string,
    settings: {
      isCertificateEnabled?: boolean;
      certificateTemplateId?: string | null;
      accreditationBadgeEnabled?: boolean;
      accreditationLogoUrl?: string | null;
      accreditationTitle?: string | null;
      completionCriteria?: Partial<CompletionCriteria>;
    }
  ) {
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw new Error("الدورة التدريبية غير موجودة");
    }

    const currentCriteria = this.parseCriteria(course.completionCriteriaJson);
    const updatedCriteria: CompletionCriteria = {
      ...currentCriteria,
      ...(settings.completionCriteria || {}),
    };

    const updatedCourse = await prisma.course.update({
      where: { id: courseId },
      data: {
        isCertificateEnabled: settings.isCertificateEnabled !== undefined ? settings.isCertificateEnabled : course.isCertificateEnabled,
        certificateTemplateId: settings.certificateTemplateId !== undefined ? settings.certificateTemplateId : course.certificateTemplateId,
        accreditationBadgeEnabled: settings.accreditationBadgeEnabled !== undefined ? settings.accreditationBadgeEnabled : course.accreditationBadgeEnabled,
        accreditationLogoUrl: settings.accreditationLogoUrl !== undefined ? sanitizeString(settings.accreditationLogoUrl) : course.accreditationLogoUrl,
        accreditationTitle: settings.accreditationTitle !== undefined ? sanitizeString(settings.accreditationTitle) : course.accreditationTitle,
        completionCriteriaJson: JSON.stringify(updatedCriteria),
      },
      include: {
        certificateTemplate: true,
      },
    });

    return {
      ...updatedCourse,
      completionCriteria: updatedCriteria,
    };
  }

  /**
   * Record or update student progress on a single lesson
   */
  public static async recordLessonProgress(
    userId: string,
    courseId: string,
    lessonId: string,
    watchTimeSeconds: number,
    isCompleted: boolean
  ) {
    // Verify enrollment
    const enrollment = await prisma.courseEnrollment.findFirst({
      where: { userId, courseId, status: "ACTIVE" },
    });

    if (!enrollment) {
      throw new Error("ليس لديك اشتراك نشط بهذه الدورة");
    }

    // Verify lesson exists
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true },
    });

    if (!lesson || lesson.module.courseId !== courseId) {
      throw new Error("الدرس غير تابع لهذه الدورة التدريبية");
    }

    const durationSeconds = lesson.durationSeconds || 600;
    const watchPercentage = Math.min(100, Math.round((watchTimeSeconds / Math.max(1, durationSeconds)) * 100));

    // Upsert lesson progress
    const progress = await prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: { userId, lessonId },
      },
      create: {
        userId,
        courseId,
        lessonId,
        watchTimeSeconds,
        watchPercentage,
        isCompleted: isCompleted || watchPercentage >= 90,
        completedAt: isCompleted || watchPercentage >= 90 ? new Date() : null,
      },
      update: {
        watchTimeSeconds: Math.max(watchTimeSeconds, watchTimeSeconds),
        watchPercentage: Math.max(watchPercentage, watchPercentage),
        isCompleted: isCompleted || watchPercentage >= 90,
        completedAt: isCompleted || watchPercentage >= 90 ? new Date() : undefined,
      },
    });

    // Evaluate course completion asynchronously
    const completionResult = await this.evaluateAndTriggerCompletion(userId, courseId);

    return {
      progress,
      completionResult,
    };
  }

  /**
   * Submit quiz score for student
   */
  public static async submitQuizResult(
    userId: string,
    courseId: string,
    quizId: string,
    scorePercent: number,
    answersJson?: string
  ) {
    const isPassed = scorePercent >= 70;
    const submission = await prisma.quizSubmission.create({
      data: {
        userId,
        courseId,
        quizId,
        scorePercent,
        isPassed,
        answersJson: answersJson ? sanitizeString(answersJson) : null,
      },
    });

    const completionResult = await this.evaluateAndTriggerCompletion(userId, courseId);

    return {
      submission,
      completionResult,
    };
  }

  /**
   * Submit course survey & evaluation response with Zero-Trust completion validation
   */
  public static async submitSurvey(
    userId: string,
    courseId: string,
    rating: number,
    feedback?: string,
    contentQualityRating?: number,
    instructorRating?: number
  ) {
    // 1. Fetch Global Review Moderation Settings
    const reviewSettings = await prisma.courseReviewSettings.findUnique({
      where: { id: "GLOBAL_REVIEW_SETTINGS" },
    });
    const minProgressThreshold = reviewSettings?.minProgressPercentage ?? 80;
    const autoApprove = reviewSettings?.autoApproveReviews ?? true;
    const requireWritten = reviewSettings?.requireWrittenFeedback ?? false;

    if (requireWritten && (!feedback || !feedback.trim())) {
      throw new Error("إعدادات المنصة تتطلب كتابة تعليق نصي مع التقييم");
    }

    // 2. Verify Active Enrollment
    const enrollment = await prisma.courseEnrollment.findFirst({
      where: { userId, courseId, status: "ACTIVE" },
    });

    if (!enrollment) {
      throw new Error("يجب تسجيل الاشتراك في الدورة التدريبية أولاً قبل إمكانية تقييمها");
    }

    // 3. Verify Minimum Completion Threshold based on global settings
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: { modules: { include: { lessons: true } } },
    });

    if (!course) {
      throw new Error("الدورة التدريبية غير موجودة");
    }

    const allLessons = course.modules.flatMap((m) => m.lessons);
    const totalLessonsCount = allLessons.length;

    if (totalLessonsCount > 0) {
      const lessonProgresses = await prisma.lessonProgress.findMany({
        where: { userId, courseId, isCompleted: true },
      });
      const completedCount = lessonProgresses.length;
      const progressPercent = Math.round((completedCount / totalLessonsCount) * 100);

      if (progressPercent < minProgressThreshold) {
        throw new Error(
          `غير مسموح بتقديم تقييم الدورة إلا بعد إكمال ${minProgressThreshold}% على الأقل من الدروس. نسبة تقدمك الحالية: ${progressPercent}%`
        );
      }
    }

    // 4. Check for spam/profanity in feedback text
    const sanitizedFeedback = feedback ? sanitizeString(feedback) : null;
    let moderationStatus = autoApprove ? "APPROVED" : "PENDING_APPROVAL";
    let isApproved = autoApprove;
    let flagReason: string | null = null;

    if (sanitizedFeedback && reviewSettings?.profanityKeywords) {
      const keywords = reviewSettings.profanityKeywords
        .split(/[,;\n]/)
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length > 0);

      const lowerFb = sanitizedFeedback.toLowerCase();
      const matched = keywords.find((k) => lowerFb.includes(k));
      if (matched) {
        moderationStatus = "FLAGGED_SPAM";
        isApproved = false;
        flagReason = `تم اكتشاف كلمات حظر تلقائية: "${matched}"`;
      }
    }

    // 5. Upsert Survey & Review Entry
    const survey = await prisma.courseSurveyResponse.upsert({
      where: {
        userId_courseId: { userId, courseId },
      },
      create: {
        userId,
        courseId,
        rating: Math.max(1, Math.min(5, rating)),
        contentQualityRating: Math.max(1, Math.min(5, contentQualityRating || rating)),
        instructorRating: Math.max(1, Math.min(5, instructorRating || rating)),
        feedback: sanitizedFeedback,
        isApproved,
        moderationStatus,
        flagReason,
      },
      update: {
        rating: Math.max(1, Math.min(5, rating)),
        contentQualityRating: Math.max(1, Math.min(5, contentQualityRating || rating)),
        instructorRating: Math.max(1, Math.min(5, instructorRating || rating)),
        feedback: sanitizedFeedback,
        isApproved,
        moderationStatus,
        flagReason,
      },
    });

    const completionResult = await this.evaluateAndTriggerCompletion(userId, courseId);

    return {
      survey,
      completionResult,
    };
  }

  /**
   * Core Zero-Trust Completion Evaluator & Event Trigger
   */
  public static async evaluateAndTriggerCompletion(userId: string, courseId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          include: { lessons: true },
        },
        certificateTemplate: true,
      },
    });

    if (!course) {
      throw new Error("الدورة التدريبية غير موجودة");
    }

    const allLessons = course.modules.flatMap((m) => m.lessons);
    const totalLessonsCount = allLessons.length;

    // Fetch user progress
    const lessonProgresses = await prisma.lessonProgress.findMany({
      where: { userId, courseId },
    });

    const completedLessonIds = lessonProgresses.filter((p) => p.isCompleted).map((p) => p.lessonId);
    const completedLessonsCount = completedLessonIds.length;
    const progressPercentage = totalLessonsCount > 0 ? Math.round((completedLessonsCount / totalLessonsCount) * 100) : 100;

    // Fetch user quiz submissions
    const quizSubmissions = await prisma.quizSubmission.findMany({
      where: { userId, courseId },
    });
    const highestQuizScore = quizSubmissions.length > 0 ? Math.max(...quizSubmissions.map((q) => q.scorePercent)) : null;

    // Fetch survey response
    const surveyResponse = await prisma.courseSurveyResponse.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });

    const criteria = this.parseCriteria(course.completionCriteriaJson);

    // Evaluate Criteria
    const lessonsOk = !criteria.require100PercentLessons || completedLessonsCount >= totalLessonsCount;
    const surveyOk = !criteria.requireSurveyCompletion || Boolean(surveyResponse);

    const isFullyCompleted = lessonsOk && surveyOk;

    const criteriaChecklist = [
      {
        key: "lessons",
        title: "إكمال كافة الدروس والفيديوهات (100%)",
        required: criteria.require100PercentLessons,
        current: `${completedLessonsCount}/${totalLessonsCount} (${progressPercentage}%)`,
        satisfied: lessonsOk,
      },
    ];

    if (criteria.requireSurveyCompletion) {
      criteriaChecklist.push({
        key: "survey",
        title: "تعبئة استبيان تقييم الدورة التدريبية",
        required: criteria.requireSurveyCompletion,
        current: surveyResponse ? "تم التعبئة" : "غير مكتمل",
        satisfied: surveyOk,
      });
    }

    let issuedCertificate = null;

    if (isFullyCompleted) {
      // Lock Completion State
      await prisma.courseCompletionRecord.upsert({
        where: { userId_courseId: { userId, courseId } },
        create: {
          userId,
          courseId,
          isCompleted: true,
          completedLessonsCount,
          totalLessonsCount,
          verifiedScore: highestQuizScore,
          verificationDetailsJson: JSON.stringify({ criteriaChecklist, evaluatedAt: new Date() }),
        },
        update: {
          isCompleted: true,
          completedLessonsCount,
          totalLessonsCount,
          verifiedScore: highestQuizScore,
          verificationDetailsJson: JSON.stringify({ criteriaChecklist, evaluatedAt: new Date() }),
        },
      });

      // Issue Certificate via Certificate Engine ONLY IF course certificate is enabled
      if (course.isCertificateEnabled) {
        try {
          issuedCertificate = await CertificateService.issueCertificate({
            userId,
            courseId,
            gradeOrScore: highestQuizScore !== null ? highestQuizScore : undefined,
            issuedBy: "SYSTEM_AUTO",
          });
        } catch (certErr) {
          console.error("Auto certificate issuance failed:", certErr);
        }
      }
    } else {
      // Sync completion record to reflects incomplete state if criteria no longer met
      await prisma.courseCompletionRecord.upsert({
        where: { userId_courseId: { userId, courseId } },
        create: {
          userId,
          courseId,
          isCompleted: false,
          completedLessonsCount,
          totalLessonsCount,
          verifiedScore: highestQuizScore,
          verificationDetailsJson: JSON.stringify({ criteriaChecklist, evaluatedAt: new Date() }),
        },
        update: {
          isCompleted: false,
          completedLessonsCount,
          totalLessonsCount,
          verifiedScore: highestQuizScore,
          verificationDetailsJson: JSON.stringify({ criteriaChecklist, evaluatedAt: new Date() }),
        },
      });
    }

    return {
      isCompleted: isFullyCompleted,
      isCertificateEnabled: Boolean(course.isCertificateEnabled),
      progressPercentage,
      completedLessonsCount,
      totalLessonsCount,
      completedLessonIds,
      criteriaChecklist,
      issuedCertificate: course.isCertificateEnabled ? issuedCertificate : null,
      accreditationInfo: {
        badgeEnabled: Boolean(course.accreditationBadgeEnabled),
        logoUrl: course.accreditationLogoUrl,
        title: course.accreditationTitle,
      },
    };
  }

  /**
   * Get Student Course Completion Status and Checklist
   */
  public static async getCourseCompletionStatus(userId: string, courseId: string) {
    const status = await this.evaluateAndTriggerCompletion(userId, courseId);

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { isCertificateEnabled: true },
    });
    const isCertEnabled = course ? Boolean(course.isCertificateEnabled) : true;

    const existingCert = isCertEnabled
      ? await prisma.issuedCertificate.findFirst({
          where: { userId, courseId, status: "VALID" },
          include: { template: true },
        })
      : null;

    return {
      ...status,
      isCertificateEnabled: isCertEnabled,
      issuedCertificate: isCertEnabled ? (existingCert || status.issuedCertificate) : null,
    };
  }
}
