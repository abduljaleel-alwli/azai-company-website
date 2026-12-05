/**
 * LMS Analytics DTO (Data Transfer Object) / API Resource Layer
 * Implements Security-First filtering (OWASP API Security Top 10) & Principle of Least Privilege.
 * Prevents Data Leakage (PII) and Over-fetching.
 */

/** Mask PII email for telemetry display (e.g., "instructor@example.com" -> "i***r@example.com") */
export function maskEmail(email?: string): string {
  if (!email || !email.includes('@')) {
    return 'مستخدم غير معروف';
  }
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export interface LmsFinancialMetricsDTO {
  totalCourseRevenue: number;
  averageRevenuePerStudent: number;
  revenueGrowth: string;
}

export interface LmsStudentEngagementDTO {
  totalEnrollments: number;
  uniqueStudentsCount: number;
  activeLearnersCount: number;
  activeEngagementRate: string;
  totalCompletions: number;
  courseCompletionRate: string;
  totalWatchHours: number;
  totalCompletedLessons: number;
  avgWatchHoursPerStudent: string;
  avgLessonsCompletedPerStudent: string;
  enrollmentsGrowth: string;
}

export interface QuizHotspotDTO {
  courseId: string;
  courseTitle: string;
  totalAttempts: number;
  passRate: string;
  averageScore: string;
}

export interface LmsQuizIntelligenceDTO {
  totalSubmissions: number;
  passedSubmissions: number;
  failedSubmissions: number;
  averageQuizScore: number;
  quizPassRate: string;
  quizHotspots: QuizHotspotDTO[];
}

export interface LmsCertificatesTelemetryDTO {
  totalCertificatesIssued: number;
  validCertificatesCount: number;
  revokedCertificatesCount: number;
  verificationRate: string;
}

export interface LmsLevelBreakdownDTO {
  level: string;
  coursesCount: number;
  enrollmentsCount: number;
  completionsCount: number;
  completionRate: string;
}

export interface TopCourseLeaderboardItemDTO {
  id: string;
  title: string;
  price: number;
  level: string;
  instructorName: string;
  modulesCount: number;
  enrollmentsCount: number;
  completionsCount: number;
  completionRate: string;
  revenue: number;
  averageRating: number;
}

export interface InstructorLeaderboardItemDTO {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  coursesCount: number;
  totalEnrollments: number;
  totalRevenue: number;
}

export interface LmsCatalogPerformanceDTO {
  totalCoursesCount: number;
  topCoursesLeaderboard: TopCourseLeaderboardItemDTO[];
  instructorLeaderboard: InstructorLeaderboardItemDTO[];
}

export interface LmsTimeSeriesPointDTO {
  name: string;
  enrollments: number;
  activeLearners: number;
}

export interface LmsAnalyticsResponseDTO {
  financial?: LmsFinancialMetricsDTO;
  studentEngagement?: LmsStudentEngagementDTO;
  quizIntelligence?: LmsQuizIntelligenceDTO;
  certificatesTelemetry?: LmsCertificatesTelemetryDTO;
  levelBreakdown?: LmsLevelBreakdownDTO[];
  catalogPerformance?: LmsCatalogPerformanceDTO;
  timeSeries?: LmsTimeSeriesPointDTO[];
}

/**
 * Transforms raw service LMS analytics data into a secure, sanitized DTO response.
 * Strictly filters out all internal model fields and masks PII credentials.
 */
export function toLmsAnalyticsDTO(raw: any, section: string = 'all'): LmsAnalyticsResponseDTO {
  const result: LmsAnalyticsResponseDTO = {};

  if (section === 'all' || section === 'financial') {
    result.financial = {
      totalCourseRevenue: Number(raw.financial?.totalCourseRevenue || 0),
      averageRevenuePerStudent: Number(raw.financial?.averageRevenuePerStudent || 0),
      revenueGrowth: String(raw.financial?.revenueGrowth || '0.0'),
    };
  }

  if (section === 'all' || section === 'studentEngagement') {
    result.studentEngagement = {
      totalEnrollments: Number(raw.studentEngagement?.totalEnrollments || 0),
      uniqueStudentsCount: Number(raw.studentEngagement?.uniqueStudentsCount || 0),
      activeLearnersCount: Number(raw.studentEngagement?.activeLearnersCount || 0),
      activeEngagementRate: String(raw.studentEngagement?.activeEngagementRate || '0.0'),
      totalCompletions: Number(raw.studentEngagement?.totalCompletions || 0),
      courseCompletionRate: String(raw.studentEngagement?.courseCompletionRate || '0.0'),
      totalWatchHours: Number(raw.studentEngagement?.totalWatchHours || 0),
      totalCompletedLessons: Number(raw.studentEngagement?.totalCompletedLessons || 0),
      avgWatchHoursPerStudent: String(raw.studentEngagement?.avgWatchHoursPerStudent || '0.0'),
      avgLessonsCompletedPerStudent: String(raw.studentEngagement?.avgLessonsCompletedPerStudent || '0.0'),
      enrollmentsGrowth: String(raw.studentEngagement?.enrollmentsGrowth || '0.0'),
    };
  }

  if (section === 'all' || section === 'quizIntelligence') {
    result.quizIntelligence = {
      totalSubmissions: Number(raw.quizIntelligence?.totalSubmissions || 0),
      passedSubmissions: Number(raw.quizIntelligence?.passedSubmissions || 0),
      failedSubmissions: Number(raw.quizIntelligence?.failedSubmissions || 0),
      averageQuizScore: Number(raw.quizIntelligence?.averageQuizScore || 0),
      quizPassRate: String(raw.quizIntelligence?.quizPassRate || '0.0'),
      quizHotspots: (raw.quizIntelligence?.quizHotspots || []).map((h: any) => ({
        courseId: String(h.courseId || ''),
        courseTitle: String(h.courseTitle || ''),
        totalAttempts: Number(h.totalAttempts || 0),
        passRate: String(h.passRate || '0.0'),
        averageScore: String(h.averageScore || '0.0'),
      })),
    };
  }

  if (section === 'all' || section === 'certificatesTelemetry') {
    result.certificatesTelemetry = {
      totalCertificatesIssued: Number(raw.certificatesTelemetry?.totalCertificatesIssued || 0),
      validCertificatesCount: Number(raw.certificatesTelemetry?.validCertificatesCount || 0),
      revokedCertificatesCount: Number(raw.certificatesTelemetry?.revokedCertificatesCount || 0),
      verificationRate: String(raw.certificatesTelemetry?.verificationRate || '100.0'),
    };
  }

  if (section === 'all' || section === 'levelBreakdown') {
    result.levelBreakdown = (raw.levelBreakdown || []).map((lb: any) => ({
      level: String(lb.level || 'BEGINNER'),
      coursesCount: Number(lb.coursesCount || 0),
      enrollmentsCount: Number(lb.enrollmentsCount || 0),
      completionsCount: Number(lb.completionsCount || 0),
      completionRate: String(lb.completionRate || '0.0'),
    }));
  }

  if (section === 'all' || section === 'catalogPerformance') {
    result.catalogPerformance = {
      totalCoursesCount: Number(raw.catalogPerformance?.totalCoursesCount || 0),
      topCoursesLeaderboard: (raw.catalogPerformance?.topCoursesLeaderboard || []).map((c: any) => ({
        id: String(c.id || ''),
        title: String(c.title || ''),
        price: Number(c.price || 0),
        level: String(c.level || 'BEGINNER'),
        instructorName: String(c.instructorName || 'مدرب غير محدد'),
        modulesCount: Number(c.modulesCount || 0),
        enrollmentsCount: Number(c.enrollmentsCount || 0),
        completionsCount: Number(c.completionsCount || 0),
        completionRate: String(c.completionRate || '0.0'),
        revenue: Number(c.revenue || 0),
        averageRating: Number(c.averageRating || 5.0),
      })),
      instructorLeaderboard: (raw.catalogPerformance?.instructorLeaderboard || []).map((inst: any) => ({
        id: String(inst.id || ''),
        name: String(inst.name || 'مدرب'),
        email: maskEmail(inst.email),
        avatar: inst.avatar ? String(inst.avatar) : undefined,
        coursesCount: Number(inst.coursesCount || 0),
        totalEnrollments: Number(inst.totalEnrollments || 0),
        totalRevenue: Number(inst.totalRevenue || 0),
      })),
    };
  }

  if (section === 'all' || section === 'timeSeries') {
    result.timeSeries = (raw.timeSeries || []).map((t: any) => ({
      name: String(t.name || ''),
      enrollments: Number(t.enrollments || 0),
      activeLearners: Number(t.activeLearners || 0),
    }));
  }

  return result;
}
