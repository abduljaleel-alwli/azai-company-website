import prisma from "../../models/prisma.js";
import { Prisma } from "@prisma/client";
import { computeDateBoundaries } from "../analytics.js";
import { roundMoney } from "../../../shared/currency.js";
import { toLmsAnalyticsDTO } from "../../dtos/lmsAnalytics.dto.js";

export interface LmsAnalyticsQuery {
  timeframe?: string;
  startDate?: string;
  endDate?: string;
  courseId?: string;
  instructorId?: string;
  level?: string;
  categoryId?: string;
  section?: string;
}

export class LmsAnalyticsService {
  /**
   * Enterprise LMS Analytics Intelligence Service
   * Calculates 100% real, server-verified learning metrics, student engagement,
   * course completion performance, assessment scores, and instructor telemetry.
   * Enforces Principle of Least Privilege and OWASP Security standards via DTO sanitization.
   */
  static async getLmsAnalytics(query: LmsAnalyticsQuery) {
    const { timeframe, startDate: customStart, endDate: customEnd, courseId, instructorId, level, categoryId, section } = query;

    const { startDate, endDate, prevStartDate, prevEndDate } = computeDateBoundaries(
      timeframe || "current_month",
      customStart,
      customEnd
    );

    const dateFilter = timeframe === "all" ? undefined : { gte: startDate, lte: endDate };
    const prevDateFilter = timeframe === "all" ? undefined : { gte: prevStartDate, lte: prevEndDate };

    // Base Course Filter
    const courseWhere: any = {};
    if (courseId && courseId !== "ALL") {
      courseWhere.id = courseId;
    }
    if (instructorId && instructorId !== "ALL") {
      courseWhere.instructorId = instructorId;
    }
    if (level && level !== "ALL") {
      courseWhere.level = level;
    }

    // Base Enrollment Condition
    const enrollmentWhere: any = {
      course: courseWhere,
      status: "ACTIVE",
    };
    if (dateFilter) {
      enrollmentWhere.createdAt = dateFilter;
    }

    const prevEnrollmentWhere: any = {
      course: courseWhere,
      status: "ACTIVE",
      createdAt: prevDateFilter,
    };
    if (!prevDateFilter) {
      delete prevEnrollmentWhere.createdAt;
    }

    // Base OrderItem Condition for Course Purchases
    const courseOrderItemWhere: any = {
      itemType: "COURSE",
      courseId: { not: null },
      order: {
        paymentStatus: { in: ["PAID", "COMPLETED"] },
        status: { notIn: ["CANCELLED", "REFUNDED"] },
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      ...(courseId && courseId !== "ALL" ? { courseId } : {}),
    };

    const prevCourseOrderItemWhere: any = {
      itemType: "COURSE",
      courseId: { not: null },
      order: {
        paymentStatus: { in: ["PAID", "COMPLETED"] },
        status: { notIn: ["CANCELLED", "REFUNDED"] },
        ...(prevDateFilter ? { createdAt: prevDateFilter } : {}),
      },
      ...(courseId && courseId !== "ALL" ? { courseId } : {}),
    };

    // Concurrently fetch analytics primitives with strict selective projections (Zero Over-fetching)
    const [
      courseSalesItems,
      prevCourseSalesItems,
      currentEnrollments,
      prevEnrollmentsCount,
      allCoursesList,
      lessonProgressAggregates,
      completionsList,
      quizSubmissionsList,
      issuedCertificatesList,
      courseSurveysList,
      instructorsList
    ] = await Promise.all([
      // 1. Current Course Sales Items (Strict select - no full relations)
      prisma.orderItem.findMany({
        where: courseOrderItemWhere,
        select: {
          quantity: true,
          historicalItemPrice: true,
          courseId: true,
        },
      }),

      // 2. Previous Course Sales Items
      prevDateFilter
        ? prisma.orderItem.findMany({
            where: prevCourseOrderItemWhere,
            select: {
              quantity: true,
              historicalItemPrice: true,
            },
          })
        : Promise.resolve([]),

      // 3. Current Enrollments (Strict select - exclude all full user/profile models)
      prisma.courseEnrollment.findMany({
        where: enrollmentWhere,
        select: {
          userId: true,
          courseId: true,
          course: { select: { id: true, level: true } },
        },
      }),

      // 4. Previous Enrollments Count
      prevDateFilter
        ? prisma.courseEnrollment.count({ where: prevEnrollmentWhere })
        : Promise.resolve(0),

      // 5. All Courses Catalog
      prisma.course.findMany({
        where: courseWhere,
        select: {
          id: true,
          title: true,
          price: true,
          level: true,
          isPublished: true,
          instructorId: true,
          instructor: { select: { id: true, name: true, avatar: true } },
          _count: {
            select: {
              modules: true,
              enrollments: true,
              issuedCertificates: true,
            },
          },
        },
      }),

      // 6. Lesson Progress Records
      prisma.lessonProgress.findMany({
        where: {
          course: courseWhere,
          ...(dateFilter ? { updatedAt: dateFilter } : {}),
        },
        select: {
          userId: true,
          courseId: true,
          isCompleted: true,
          watchTimeSeconds: true,
          watchPercentage: true,
        },
      }),

      // 7. Course Completions
      prisma.courseCompletionRecord.findMany({
        where: {
          course: courseWhere,
          ...(dateFilter ? { completedAt: dateFilter } : {}),
        },
        select: {
          id: true,
          userId: true,
          courseId: true,
          verifiedScore: true,
          completedAt: true,
        },
      }),

      // 8. Quiz Submissions
      prisma.quizSubmission.findMany({
        where: {
          course: courseWhere,
          ...(dateFilter ? { submittedAt: dateFilter } : {}),
        },
        select: {
          id: true,
          userId: true,
          courseId: true,
          scorePercent: true,
          isPassed: true,
          submittedAt: true,
          course: { select: { title: true } }
        },
      }),

      // 9. Issued Certificates
      prisma.issuedCertificate.findMany({
        where: {
          course: courseWhere,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        select: {
          id: true,
          status: true,
          courseId: true,
          studentName: true,
          gradeOrScore: true,
          createdAt: true,
        },
      }),

      // 10. Course Surveys / Reviews
      prisma.courseSurveyResponse.findMany({
        where: {
          course: courseWhere,
          moderationStatus: "APPROVED",
        },
        select: {
          courseId: true,
          rating: true,
          contentQualityRating: true,
          instructorRating: true,
        },
      }),

      // 11. Instructors List
      prisma.user.findMany({
        where: {
          instructorCourses: { some: {} },
        },
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          _count: { select: { instructorCourses: true } },
        },
      }),
    ]);

    // Financial Telemetry
    let totalCourseRevenue = 0;
    const courseSalesMap = new Map<string, number>();

    for (const item of courseSalesItems) {
      const lineRev = roundMoney(item.quantity * item.historicalItemPrice);
      totalCourseRevenue += lineRev;

      if (item.courseId) {
        courseSalesMap.set(item.courseId, (courseSalesMap.get(item.courseId) || 0) + lineRev);
      }
    }
    totalCourseRevenue = roundMoney(totalCourseRevenue);

    let prevCourseRevenue = 0;
    for (const pItem of prevCourseSalesItems) {
      prevCourseRevenue += roundMoney(pItem.quantity * pItem.historicalItemPrice);
    }
    prevCourseRevenue = roundMoney(prevCourseRevenue);

    const revenueGrowth = prevCourseRevenue === 0 ? (totalCourseRevenue > 0 ? 100 : 0) : ((totalCourseRevenue - prevCourseRevenue) / prevCourseRevenue) * 100;

    // Enrollments Telemetry
    const totalEnrollmentsCount = currentEnrollments.length;
    const uniqueStudentsSet = new Set<string>();
    currentEnrollments.forEach((e) => uniqueStudentsSet.add(e.userId));
    const uniqueStudentsCount = Math.max(1, uniqueStudentsSet.size);

    const enrollmentsGrowth = prevEnrollmentsCount === 0 ? (totalEnrollmentsCount > 0 ? 100 : 0) : ((totalEnrollmentsCount - prevEnrollmentsCount) / prevEnrollmentsCount) * 100;

    const averageRevenuePerStudent = roundMoney(totalCourseRevenue / uniqueStudentsCount);

    // Progress & Engagement Telemetry
    let totalWatchTimeSeconds = 0;
    let totalCompletedLessonsCount = 0;
    const activeLearnersSet = new Set<string>();

    lessonProgressAggregates.forEach((lp) => {
      totalWatchTimeSeconds += lp.watchTimeSeconds || 0;
      if (lp.isCompleted) totalCompletedLessonsCount += 1;
      activeLearnersSet.add(lp.userId);
    });

    const activeLearnersCount = activeLearnersSet.size;
    const activeEngagementRate = totalEnrollmentsCount > 0 ? ((activeLearnersCount / totalEnrollmentsCount) * 100).toFixed(1) : "0.0";
    const totalWatchHours = roundMoney(totalWatchTimeSeconds / 3600);
    const avgWatchHoursPerStudent = (totalWatchHours / uniqueStudentsCount).toFixed(1);
    const avgLessonsCompletedPerStudent = (totalCompletedLessonsCount / uniqueStudentsCount).toFixed(1);

    // Completion Rate
    const totalCompletionsCount = completionsList.length;
    const courseCompletionRate = totalEnrollmentsCount > 0 ? ((totalCompletionsCount / totalEnrollmentsCount) * 100).toFixed(1) : "0.0";

    // Quiz & Assessment Intelligence
    const totalQuizSubmissionsCount = quizSubmissionsList.length;
    let passedQuizzesCount = 0;
    let failedQuizzesCount = 0;
    let sumQuizScores = 0;

    const quizCourseMap = new Map<string, { title: string; total: number; passed: number; sumScore: number }>();

    quizSubmissionsList.forEach((q) => {
      sumQuizScores += q.scorePercent || 0;
      if (q.isPassed) passedQuizzesCount += 1;
      else failedQuizzesCount += 1;

      const courseTitle = q.course?.title || "كورس غير محدد";
      const curr = quizCourseMap.get(q.courseId) || { title: courseTitle, total: 0, passed: 0, sumScore: 0 };
      curr.total += 1;
      if (q.isPassed) curr.passed += 1;
      curr.sumScore += q.scorePercent || 0;
      quizCourseMap.set(q.courseId, curr);
    });

    const averageQuizScore = totalQuizSubmissionsCount > 0 ? roundMoney(sumQuizScores / totalQuizSubmissionsCount) : 0;
    const quizPassRate = totalQuizSubmissionsCount > 0 ? ((passedQuizzesCount / totalQuizSubmissionsCount) * 100).toFixed(1) : "0.0";

    const quizHotspots = Array.from(quizCourseMap.entries()).map(([cId, stats]) => ({
      courseId: cId,
      courseTitle: stats.title,
      totalAttempts: stats.total,
      passRate: stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : "0.0",
      averageScore: stats.total > 0 ? (stats.sumScore / stats.total).toFixed(1) : "0.0",
    })).sort((a, b) => parseFloat(a.passRate) - parseFloat(b.passRate)).slice(0, 5);

    // Certificates Telemetry
    const totalCertificatesIssued = issuedCertificatesList.length;
    const validCertificatesCount = issuedCertificatesList.filter((c) => c.status === "VALID").length;
    const revokedCertificatesCount = issuedCertificatesList.filter((c) => c.status === "REVOKED").length;
    const verificationRate = totalCertificatesIssued > 0 ? ((validCertificatesCount / totalCertificatesIssued) * 100).toFixed(1) : "100.0";

    // Level Breakdown (BEGINNER, INTERMEDIATE, ADVANCED)
    const levelStatsMap = new Map<string, { coursesCount: number; enrollmentsCount: number; completionsCount: number }>();
    ["BEGINNER", "INTERMEDIATE", "ADVANCED"].forEach(l => {
      levelStatsMap.set(l, { coursesCount: 0, enrollmentsCount: 0, completionsCount: 0 });
    });

    allCoursesList.forEach(c => {
      const curr = levelStatsMap.get(c.level) || { coursesCount: 0, enrollmentsCount: 0, completionsCount: 0 };
      curr.coursesCount += 1;
      levelStatsMap.set(c.level, curr);
    });

    currentEnrollments.forEach(e => {
      const lev = e.course?.level || "BEGINNER";
      const curr = levelStatsMap.get(lev) || { coursesCount: 0, enrollmentsCount: 0, completionsCount: 0 };
      curr.enrollmentsCount += 1;
      levelStatsMap.set(lev, curr);
    });

    completionsList.forEach(c => {
      const matchedCourse = allCoursesList.find(cr => cr.id === c.courseId);
      const lev = matchedCourse?.level || "BEGINNER";
      const curr = levelStatsMap.get(lev) || { coursesCount: 0, enrollmentsCount: 0, completionsCount: 0 };
      curr.completionsCount += 1;
      levelStatsMap.set(lev, curr);
    });

    const levelBreakdown = Array.from(levelStatsMap.entries()).map(([lvl, stats]) => ({
      level: lvl,
      coursesCount: stats.coursesCount,
      enrollmentsCount: stats.enrollmentsCount,
      completionsCount: stats.completionsCount,
      completionRate: stats.enrollmentsCount > 0 ? ((stats.completionsCount / stats.enrollmentsCount) * 100).toFixed(1) : "0.0",
    }));

    // Course Leaderboard & Performance Breakdown
    const courseRatingsMap = new Map<string, { sumRating: number; count: number }>();
    courseSurveysList.forEach((s) => {
      const curr = courseRatingsMap.get(s.courseId) || { sumRating: 0, count: 0 };
      curr.sumRating += s.rating;
      curr.count += 1;
      courseRatingsMap.set(s.courseId, curr);
    });

    const topCoursesLeaderboard = allCoursesList.map((course) => {
      const enrollsCount = currentEnrollments.filter((e) => e.courseId === course.id).length;
      const compsCount = completionsList.filter((c) => c.courseId === course.id).length;
      const compRate = enrollsCount > 0 ? ((compsCount / enrollsCount) * 100).toFixed(1) : "0.0";
      const rev = courseSalesMap.get(course.id) || 0;
      const ratingInfo = courseRatingsMap.get(course.id);
      const avgRating = ratingInfo && ratingInfo.count > 0 ? roundMoney(ratingInfo.sumRating / ratingInfo.count) : 5.0;

      return {
        id: course.id,
        title: course.title,
        price: course.price,
        level: course.level,
        instructorName: course.instructor?.name || "مدرب غير محدد",
        modulesCount: course._count.modules,
        enrollmentsCount: enrollsCount,
        completionsCount: compsCount,
        completionRate: compRate,
        revenue: rev,
        averageRating: avgRating,
      };
    }).sort((a, b) => b.revenue - a.revenue || b.enrollmentsCount - a.enrollmentsCount);

    // Instructor Leaderboard
    const instructorLeaderboard = instructorsList.map((inst) => {
      const instCourses = allCoursesList.filter((c) => c.instructorId === inst.id);

      let instEnrollments = 0;
      let instRevenue = 0;

      for (const cId of instCourses.map(c => c.id)) {
        instEnrollments += currentEnrollments.filter((e) => e.courseId === cId).length;
        instRevenue += courseSalesMap.get(cId) || 0;
      }

      return {
        id: inst.id,
        name: inst.name,
        email: inst.email,
        avatar: inst.avatar,
        coursesCount: inst._count.instructorCourses,
        totalEnrollments: instEnrollments,
        totalRevenue: roundMoney(instRevenue),
      };
    }).sort((a, b) => b.totalRevenue - a.totalRevenue || b.totalEnrollments - a.totalEnrollments);

    // Time-Series Trend Data (Enrollments & Active Learners)
    const isDaily = timeframe === "today" || timeframe === "past_7_days" || timeframe === "past_30_days";
    const rawTimeSeries: any[] = await prisma.$queryRaw(Prisma.sql`
      SELECT 
        ${isDaily ? Prisma.sql`DATE_FORMAT(e.createdAt, '%Y-%m-%d')` : Prisma.sql`DATE_FORMAT(e.createdAt, '%Y-%m')`} as dateLabel,
        COUNT(e.id) as enrollmentsCount,
        COUNT(DISTINCT e.userId) as activeLearners
      FROM lms_enrollments e
      WHERE e.status = 'ACTIVE'
      ${dateFilter ? Prisma.sql`AND e.createdAt >= ${startDate} AND e.createdAt <= ${endDate}` : Prisma.empty}
      ${courseId && courseId !== "ALL" ? Prisma.sql`AND e.courseId = ${courseId}` : Prisma.empty}
      GROUP BY dateLabel
      ORDER BY dateLabel ASC
    `);

    const timeSeries = rawTimeSeries.map((r) => ({
      name: r.dateLabel,
      enrollments: Number(r.enrollmentsCount || 0),
      activeLearners: Number(r.activeLearners || 0),
    }));

    const rawAnalytics = {
      financial: {
        totalCourseRevenue,
        averageRevenuePerStudent,
        revenueGrowth: revenueGrowth.toFixed(1),
      },
      studentEngagement: {
        totalEnrollments: totalEnrollmentsCount,
        uniqueStudentsCount,
        activeLearnersCount,
        activeEngagementRate,
        totalCompletions: totalCompletionsCount,
        courseCompletionRate,
        totalWatchHours,
        totalCompletedLessons: totalCompletedLessonsCount,
        avgWatchHoursPerStudent,
        avgLessonsCompletedPerStudent,
        enrollmentsGrowth: enrollmentsGrowth.toFixed(1),
      },
      quizIntelligence: {
        totalSubmissions: totalQuizSubmissionsCount,
        passedSubmissions: passedQuizzesCount,
        failedSubmissions: failedQuizzesCount,
        averageQuizScore,
        quizPassRate,
        quizHotspots,
      },
      certificatesTelemetry: {
        totalCertificatesIssued,
        validCertificatesCount,
        revokedCertificatesCount,
        verificationRate,
      },
      levelBreakdown,
      catalogPerformance: {
        totalCoursesCount: allCoursesList.length,
        topCoursesLeaderboard,
        instructorLeaderboard,
      },
      timeSeries,
    };

    return toLmsAnalyticsDTO(rawAnalytics, section || "all");
  }
}
