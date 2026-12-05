import useSWR from 'swr';
import { fetchApi } from './api';

export interface LmsAnalyticsQueryParams {
  timeframe?: string;
  startDate?: string;
  endDate?: string;
  courseId?: string;
  instructorId?: string;
  level?: string;
  section?: string;
}

export interface LmsAnalyticsData {
  financial: {
    totalCourseRevenue: number;
    averageRevenuePerStudent: number;
    revenueGrowth: string;
  };
  studentEngagement: {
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
  };
  quizIntelligence: {
    totalSubmissions: number;
    passedSubmissions: number;
    failedSubmissions: number;
    averageQuizScore: number;
    quizPassRate: string;
    quizHotspots?: Array<{
      courseId: string;
      courseTitle: string;
      totalAttempts: number;
      passRate: string;
      averageScore: string;
    }>;
  };
  certificatesTelemetry: {
    totalCertificatesIssued: number;
    validCertificatesCount: number;
    revokedCertificatesCount: number;
    verificationRate: string;
  };
  levelBreakdown?: Array<{
    level: string;
    coursesCount: number;
    enrollmentsCount: number;
    completionsCount: number;
    completionRate: string;
  }>;
  catalogPerformance: {
    totalCoursesCount: number;
    topCoursesLeaderboard: Array<{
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
    }>;
    instructorLeaderboard: Array<{
      id: string;
      name: string;
      email: string;
      avatar?: string;
      coursesCount: number;
      totalEnrollments: number;
      totalRevenue: number;
    }>;
  };
  timeSeries: Array<{
    name: string;
    enrollments: number;
    activeLearners: number;
  }>;
}

/**
 * Custom SWR Hook for LMS Analytics Data
 * Features automatic request deduplication (5s interval), SWR caching, and smooth previous-data retention.
 */
export function useLmsAnalytics(params: LmsAnalyticsQueryParams) {
  const { timeframe = 'current_month', startDate, endDate, courseId = 'ALL', instructorId = 'ALL', level = 'ALL', section = 'all' } = params;

  const urlParams = new URLSearchParams();
  urlParams.append('timeframe', timeframe);
  if (timeframe === 'custom') {
    if (startDate) urlParams.append('startDate', startDate);
    if (endDate) urlParams.append('endDate', endDate);
  }
  if (courseId !== 'ALL') urlParams.append('courseId', courseId);
  if (instructorId !== 'ALL') urlParams.append('instructorId', instructorId);
  if (level !== 'ALL') urlParams.append('level', level);
  if (section !== 'all') urlParams.append('section', section);

  const endpoint = `/admin/lms-analytics?${urlParams.toString()}`;

  const { data, error, isLoading, isValidating, mutate } = useSWR<LmsAnalyticsData>(
    endpoint,
    (url: string) => fetchApi(url),
    {
      dedupingInterval: 5000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    }
  );

  return {
    data,
    isLoading,
    isValidating,
    error: error ? (error.message || 'تعذر تحميل تحليلات المنصة التعليمية.') : null,
    mutate,
  };
}

/**
 * Custom SWR Hook for Course Filter Selector
 */
export function useLmsCoursesList() {
  const { data, error } = useSWR<Array<{ id: string; title: string }>>(
    '/lms/courses',
    async (url: string) => {
      const res = await fetchApi(url);
      if (Array.isArray(res)) return res;
      if (res && Array.isArray(res.courses)) return res.courses;
      return [];
    },
    {
      dedupingInterval: 60000, // 1 minute deduplication for catalog dropdown
      revalidateOnFocus: false,
    }
  );

  return {
    coursesList: data || [],
    error,
  };
}
