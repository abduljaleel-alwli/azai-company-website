import { fetchApi } from "./api";

export interface BunnyLibraryItem {
  id: string;
  name: string;
  videoCount: number;
  storageUsage?: number;
  dateCreated?: string;
  isDefault?: boolean;
}

export interface BunnyVideoItem {
  guid: string;
  title: string;
  durationSeconds: number;
  dateUploaded: string;
  views: number;
  status: number;
  statusName: string;
  thumbnailUrl: string;
  videoLibraryId: string;
  availableResolutions?: string;
  framerate?: number;
  width?: number;
  height?: number;
  storageSize?: number;
}

export interface CourseSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnail: string;
  thumbnailUrl?: string;
  price: number;
  isPublished: boolean;
  isFeatured?: boolean;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  accessDurationType?: "MONTH_1" | "MONTH_6" | "YEAR_1" | "LIFETIME" | "CUSTOM";
  accessDurationDays?: number | null;
  instructor: { id: string; name: string; avatar?: string };
  studentsCount: number;
  totalModulesCount: number;
  totalLessonsCount: number;
  totalDurationSeconds?: number;
  isCertificateEnabled?: boolean;
  accreditationBadgeEnabled?: boolean;
  accreditationLogoUrl?: string;
  accreditationTitle?: string;
  isEnrolled: boolean;
  rating?: number;
  reviewsCount?: number;
  enrollmentDetails?: {
    status: "ACTIVE" | "EXPIRED" | "SUSPENDED" | "REVOKED";
    accessStartsAt?: string;
    expiresAt?: string | null;
    isLifetime?: boolean;
    daysRemaining?: number | null;
  } | null;
  enrollment?: {
    status: "ACTIVE" | "EXPIRED" | "SUSPENDED" | "REVOKED";
    accessStartsAt?: string;
    expiresAt?: string | null;
    isLifetime?: boolean;
    daysRemaining?: number | null;
  } | null;
  createdAt: string;
}

export interface LessonItem {
  id: string;
  title: string;
  description?: string;
  durationSeconds: number;
  sortOrder: number;
  isPreview: boolean;
  isLocked: boolean;
  videoProvider?: string | null;
  videoId?: string | null;
}

export interface ModuleItem {
  id: string;
  title: string;
  description?: string;
  sortOrder: number;
  lessons: LessonItem[];
}

export interface CourseDetail extends CourseSummary {
  modules: ModuleItem[];
}

export interface PlaybackTokenResponse {
  allowed: boolean;
  reason?: string;
  sessionToken?: string;
  playbackInfo?: {
    provider: string;
    videoId: string;
    playbackUrl?: string;
    token: string;
    expiresAt: string;
    watermark: {
      text: string;
      secondaryText: string;
      opacity: number;
      fontSize: number;
      color: string;
      positionIntervalMs: number;
    };
  };
  lesson?: {
    id: string;
    title: string;
    durationSeconds: number;
    isPreview: boolean;
    courseId: string;
  };
}

export interface VaasConfigItem {
  id: string;
  providerKey: "BUNNY_STREAM" | "YOUTUBE" | "VIMEO" | "DIRECT_URL";
  displayName: string;
  isActive: boolean;
  priority: number;
  apiKey?: string | null;
  signingSecret?: string | null;
  libraryId?: string | null;
  cdnHost?: string | null;
  defaultTtlSeconds: number;
  enableWatermark: boolean;
  watermarkOpacity: number;
  watermarkFontSize: number;
  watermarkColor: string;
  watermarkIntervalMs: number;
  allowedDomains?: string | null;
  allowedCountries?: string | null;
  drmMode: string;
  createdAt: string;
  updatedAt: string;
}

export const lmsService = {
  async getCourses(params?: Record<string, any>): Promise<{ 
    courses: CourseSummary[];
    pagination?: {
      totalItems: number;
      totalPages: number;
      currentPage: number;
      limit: number;
      pageSize?: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
      nextPage: number | null;
      prevPage: number | null;
    };
    stats?: any;
  }> {
    const query = new URLSearchParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
          query.append(key, String(params[key]));
        }
      });
    }
    const queryString = query.toString() ? `?${query.toString()}` : '';
    return fetchApi(`/lms/courses${queryString}`);
  },

  async getFeaturedCourses(params?: Record<string, any>): Promise<{ 
    courses: CourseSummary[];
    pagination?: {
      totalItems: number;
      totalPages: number;
      currentPage: number;
      limit: number;
      pageSize?: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
      nextPage: number | null;
      prevPage: number | null;
    };
  }> {
    const query = new URLSearchParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
          query.append(key, String(params[key]));
        }
      });
    }
    const queryString = query.toString() ? `?${query.toString()}` : '';
    return fetchApi(`/lms/courses/featured${queryString}`);
  },

  async getMyCourses(): Promise<{ enrollments: any[] }> {
    return fetchApi("/lms/my-courses");
  },

  async getCourseDetails(slugOrId: string): Promise<{ course: CourseDetail }> {
    return fetchApi(`/lms/courses/${slugOrId}`);
  },

  async enrollCourse(courseId: string, idempotencyKey?: string): Promise<{ message: string; enrollmentId: string }> {
    return fetchApi("/lms/enroll", {
      method: "POST",
      body: JSON.stringify({ courseId, idempotencyKey }),
    });
  },

  async requestStreamToken(lessonId: string, deviceFingerprint?: string): Promise<PlaybackTokenResponse> {
    return fetchApi("/lms/stream/token", {
      method: "POST",
      body: JSON.stringify({ lessonId, deviceFingerprint }),
      _skipRedirectOn401: true,
    } as any);
  },

  async sendHeartbeat(sessionToken: string): Promise<{ status?: string; sessionRevoked?: boolean; error?: string }> {
    return fetchApi("/lms/stream/heartbeat", {
      method: "POST",
      body: JSON.stringify({ sessionToken }),
      _skipRedirectOn401: true,
    } as any);
  },

  // Student Course Progress & Completion API calls
  async getCompletionStatus(courseId: string): Promise<any> {
    return fetchApi(`/lms/courses/${courseId}/completion-status`, {
      _skipRedirectOn401: true,
    } as any);
  },

  async recordLessonProgress(data: { courseId: string; lessonId: string; watchTimeSeconds: number; isCompleted: boolean }): Promise<any> {
    return fetchApi("/lms/progress/lesson", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async submitQuiz(data: { courseId: string; quizId: string; scorePercent: number; answersJson?: string }): Promise<any> {
    return fetchApi("/lms/quizzes/submit", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async submitSurvey(data: {
    courseId: string;
    rating: number;
    feedback?: string;
    contentQualityRating?: number;
    instructorRating?: number;
  }): Promise<any> {
    return fetchApi(`/lms/courses/${data.courseId}/survey`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getPublicReviews(courseId: string): Promise<any> {
    return fetchApi(`/lms/courses/${courseId}/reviews`);
  },

  // Admin LMS functions
  async adminCreateCourse(data: any): Promise<any> {
    return fetchApi("/lms/admin/courses", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async adminUpdateCourse(id: string, data: any): Promise<any> {
    return fetchApi(`/lms/admin/courses/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async adminDeleteCourse(id: string): Promise<any> {
    return fetchApi(`/lms/admin/courses/${id}`, {
      method: "DELETE",
    });
  },

  async adminCreateModule(data: any): Promise<any> {
    return fetchApi("/lms/admin/modules", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async adminUpdateModule(id: string, data: any): Promise<any> {
    return fetchApi(`/lms/admin/modules/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async adminDeleteModule(id: string): Promise<any> {
    return fetchApi(`/lms/admin/modules/${id}`, {
      method: "DELETE",
    });
  },

  async adminCreateLesson(data: any): Promise<any> {
    return fetchApi("/lms/admin/lessons", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async adminUpdateLesson(id: string, data: any): Promise<any> {
    return fetchApi(`/lms/admin/lessons/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  async adminDeleteLesson(id: string): Promise<any> {
    return fetchApi(`/lms/admin/lessons/${id}`, {
      method: "DELETE",
    });
  },

  async adminGetLogs(): Promise<{ logs: any[] }> {
    return fetchApi("/lms/admin/logs");
  },

  // Admin VaaS Orchestration functions
  async getVaasConfigs(): Promise<{ configs: VaasConfigItem[] }> {
    return fetchApi("/admin/vaas/configs");
  },

  async updateVaasConfig(data: Partial<VaasConfigItem>): Promise<any> {
    return fetchApi("/admin/vaas/configs", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getMediaAssets(): Promise<{ assets: any[] }> {
    return fetchApi("/admin/vaas/assets");
  },

  async createMediaAsset(data: any): Promise<any> {
    return fetchApi("/admin/vaas/assets", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async requestUploadToken(providerKey: string, title?: string, libraryId?: string): Promise<any> {
    return fetchApi("/admin/vaas/upload-token", {
      method: "POST",
      body: JSON.stringify({ providerKey, title, libraryId }),
    });
  },

  async getActiveSessions(): Promise<{ sessions: any[] }> {
    return fetchApi("/admin/vaas/sessions");
  },

  async revokeSession(sessionId: string): Promise<any> {
    return fetchApi(`/admin/vaas/sessions/${sessionId}/revoke`, {
      method: "POST",
    });
  },

  async getWebhookLogs(): Promise<{ logs: any[] }> {
    return fetchApi("/admin/vaas/webhooks");
  },

  async checkCourseEligibility(courseIds: string[], email?: string): Promise<{
    eligible: boolean;
    blockedCourses: Array<{
      courseId: string;
      courseTitle: string;
      reason: string;
      code: string;
      expiresAt?: string | null;
      orderNumber?: string | null;
    }>;
    message?: string;
  }> {
    return fetchApi("/store/courses/check-eligibility", {
      method: "POST",
      body: JSON.stringify({ courseIds, email }),
    });
  },

  async getBunnyLibraries(): Promise<{ libraries: BunnyLibraryItem[] }> {
    return fetchApi("/admin/vaas/bunny/libraries");
  },

  async getBunnyVideos(
    libraryId: string,
    page: number = 1,
    perPage: number = 12,
    search: string = "",
    orderBy: string = "dateUploaded"
  ): Promise<{
    totalItems: number;
    currentPage: number;
    itemsPerPage: number;
    videos: BunnyVideoItem[];
  }> {
    const query = new URLSearchParams({
      page: String(page),
      perPage: String(perPage),
      search,
      orderBy,
    }).toString();
    return fetchApi(`/admin/vaas/bunny/libraries/${libraryId}/videos?${query}`);
  },

  async validateVideoSource(providerKey: string, urlOrId: string): Promise<{
    isValid: boolean;
    providerKey: string;
    extractedId: string;
    embedPreviewUrl?: string;
    error?: string;
  }> {
    return fetchApi("/admin/vaas/validate-source", {
      method: "POST",
      body: JSON.stringify({ providerKey, urlOrId }),
    });
  },
};
