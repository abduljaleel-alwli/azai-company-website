import { Course, Module, Lesson, LearningTrack, Quiz, CertificateTemplate, IssuedCertificate } from "./curriculum.types";
import { fetchApi } from "@client/services/api";

const API_BASE = "/admin/domain/lms/curriculum";

export interface UserOption {
  id: string;
  name: string;
  email: string;
  role?: string;
  avatar?: string;
}

export async function fetchUsersForSelection(search: string = ""): Promise<UserOption[]> {
  const query = new URLSearchParams();
  query.append("limit", "50");
  if (search) query.append("search", search);

  try {
    const data = await fetchApi(`/admin/users?${query.toString()}`, { _skipCache: true });
    const rawList = data?.data || data?.users || (Array.isArray(data) ? data : []);
    return rawList.map((u: any) => ({
      id: u.id,
      name: u.name || u.email || "مستخدم بدون اسم",
      email: u.email || "",
      role: u.role || "",
      avatar: u.avatar || "",
    }));
  } catch {
    return [];
  }
}

export interface FetchCoursesParams {
  page?: number;
  limit?: number;
  search?: string;
  statusFilter?: string;
  levelFilter?: string;
  isFeatured?: boolean;
  sortBy?: string;
  sortOrder?: string;
}

export interface PaginatedCoursesResponse {
  courses: Course[];
  pagination: PaginationMeta;
  stats?: {
    totalCoursesCount: number;
    publishedCoursesCount: number;
    draftCoursesCount: number;
  };
}

// Request Cache & In-Flight Request Map to eliminate duplicate/double fetching
const inFlightRequests = new Map<string, Promise<any>>();
const responseCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL_MS = 10000; // 10s short cache window for identical queries

export function clearCurriculumCache() {
  inFlightRequests.clear();
  responseCache.clear();
}

export async function fetchCourses(
  params?: string | FetchCoursesParams,
  forceRefresh: boolean = false
): Promise<PaginatedCoursesResponse> {
  const query = new URLSearchParams();

  if (typeof params === "string") {
    if (params) query.append("search", params);
  } else if (params) {
    if (params.page) query.append("page", String(params.page));
    if (params.limit) query.append("limit", String(params.limit));
    if (params.search) query.append("search", params.search);
    if (params.statusFilter && params.statusFilter !== "ALL") query.append("statusFilter", params.statusFilter);
    if (params.levelFilter && params.levelFilter !== "ALL") query.append("levelFilter", params.levelFilter);
    if (params.isFeatured !== undefined) query.append("isFeatured", String(params.isFeatured));
    if (params.sortBy) query.append("sortBy", params.sortBy);
    if (params.sortOrder) query.append("sortOrder", params.sortOrder);
  }

  const cacheKey = `courses:${query.toString()}`;

  if (!forceRefresh) {
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    if (inFlightRequests.has(cacheKey)) {
      return inFlightRequests.get(cacheKey)!;
    }
  }

  const fetchPromise = (async () => {
    try {
      const data = await fetchApi(`${API_BASE}/courses?${query.toString()}`, { _skipCache: true });
      const rawCourses: Course[] = Array.isArray(data) ? data : data?.courses || [];

      const pagination: PaginationMeta = data?.pagination || {
        totalItems: rawCourses.length,
        totalPages: 1,
        currentPage: 1,
        limit: rawCourses.length || 10,
        hasNextPage: false,
        hasPrevPage: false,
        nextPage: null,
        prevPage: null,
      };

      const result: PaginatedCoursesResponse = {
        courses: rawCourses,
        pagination,
        stats: data?.stats,
      };

      responseCache.set(cacheKey, { data: result, timestamp: Date.now() });
      return result;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, fetchPromise);
  return fetchPromise;
}

export async function fetchCourseDetails(idOrSlug: string, forceRefresh: boolean = false): Promise<Course> {
  const cacheKey = `course:${idOrSlug}`;

  if (!forceRefresh) {
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    if (inFlightRequests.has(cacheKey)) {
      return inFlightRequests.get(cacheKey)!;
    }
  }

  const fetchPromise = (async () => {
    try {
      const data = await fetchApi(`${API_BASE}/courses/${idOrSlug}`, { _skipCache: true });
      const course = data?.course || data;
      responseCache.set(cacheKey, { data: course, timestamp: Date.now() });
      return course;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, fetchPromise);
  return fetchPromise;
}

export async function createCourse(payload: Partial<Course>): Promise<Course> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/courses`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data?.course || data;
}

export async function updateCourse(id: string, payload: Partial<Course>): Promise<Course> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/courses/${id}`, {
    method: "PUT",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data?.course || data;
}

export async function updateCourseCertificateSettings(courseId: string, payload: {
  isCertificateEnabled?: boolean;
  certificateTemplateId?: string | null;
  accreditationBadgeEnabled?: boolean;
  accreditationLogoUrl?: string | null;
  accreditationTitle?: string | null;
  completionCriteria?: {
    require100PercentLessons?: boolean;
    requireSurveyCompletion?: boolean;
    minWatchTimePercent?: number;
  };
}): Promise<Course> {
  clearCurriculumCache();
  try {
    const data = await fetchApi(`${API_BASE}/courses/${courseId}`, {
      method: "PUT",
      _skipCache: true,
      body: JSON.stringify(payload),
    });
    if (data && (data.course || data.id)) return data.course || data;
  } catch (e) {
    console.warn("Direct course update for cert settings failed, trying fallback route:", e);
  }

  const fallbackData = await fetchApi(`/lms/admin/courses/${courseId}/certificate-settings`, {
    method: "PUT",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return fallbackData?.course || fallbackData;
}

export async function deleteCourse(id: string): Promise<void> {
  clearCurriculumCache();
  await fetchApi(`${API_BASE}/courses/${id}`, {
    method: "DELETE",
    _skipCache: true,
  });
}

export async function duplicateCourse(id: string): Promise<Course> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/courses/${id}/duplicate`, {
    method: "POST",
    _skipCache: true,
  });
  return data?.course || data;
}

export async function createModule(payload: { courseId: string; title: string; description?: string; sortOrder?: number }): Promise<Module> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/modules`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data?.module || data;
}

export async function updateModule(id: string, payload: { title?: string; description?: string; sortOrder?: number }): Promise<Module> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/modules/${id}`, {
    method: "PUT",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data?.module || data;
}

export async function deleteModule(id: string): Promise<void> {
  clearCurriculumCache();
  await fetchApi(`${API_BASE}/modules/${id}`, {
    method: "DELETE",
    _skipCache: true,
  });
}

export async function duplicateModule(id: string): Promise<Module> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/modules/${id}/duplicate`, {
    method: "POST",
    _skipCache: true,
  });
  return data?.module || data;
}

export async function createLesson(payload: {
  moduleId: string;
  title: string;
  description?: string;
  videoId: string;
  videoProvider: string;
  videoLibraryId?: string;
  durationSeconds?: number;
  sortOrder?: number;
  isPreview?: boolean;
}): Promise<Lesson> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/lessons`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.lesson;
}

export async function updateLesson(id: string, payload: Partial<{
  title: string;
  description: string;
  videoId: string;
  videoProvider: string;
  videoLibraryId: string;
  durationSeconds: number;
  sortOrder: number;
  isPreview: boolean;
}>): Promise<Lesson> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/lessons/${id}`, {
    method: "PUT",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.lesson;
}

export async function deleteLesson(id: string): Promise<void> {
  clearCurriculumCache();
  await fetchApi(`${API_BASE}/lessons/${id}`, {
    method: "DELETE",
    _skipCache: true,
  });
}

export async function duplicateLesson(id: string): Promise<Lesson> {
  clearCurriculumCache();
  const data = await fetchApi(`${API_BASE}/lessons/${id}/duplicate`, {
    method: "POST",
    _skipCache: true,
  });
  return data.lesson;
}

// --- LEARNING TRACKS ---
export async function fetchTracks(): Promise<LearningTrack[]> {
  try {
    const data = await fetchApi(`${API_BASE}/tracks`, { _skipCache: true });
    return data?.tracks || [];
  } catch {
    return [];
  }
}

export async function createTrack(payload: Partial<LearningTrack>): Promise<LearningTrack> {
  const data = await fetchApi(`${API_BASE}/tracks`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.track;
}

export async function updateTrack(id: string, payload: Partial<LearningTrack>): Promise<LearningTrack> {
  const data = await fetchApi(`${API_BASE}/tracks/${id}`, {
    method: "PUT",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.track;
}

export async function deleteTrack(id: string): Promise<void> {
  await fetchApi(`${API_BASE}/tracks/${id}`, {
    method: "DELETE",
    _skipCache: true,
  });
}

export async function addCourseToTrack(
  trackId: string,
  payload: { courseId: string; sortOrder?: number } | string,
  sortOrderParam: number = 0
): Promise<void> {
  const body = typeof payload === "string"
    ? { courseId: payload, sortOrder: sortOrderParam }
    : payload;

  await fetchApi(`${API_BASE}/tracks/${trackId}/courses`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(body),
  });
}

export async function reorderTrackCourse(trackId: string, courseId: string, sortOrder: number): Promise<void> {
  return addCourseToTrack(trackId, { courseId, sortOrder });
}

export async function removeCourseFromTrack(trackId: string, courseId: string): Promise<void> {
  await fetchApi(`${API_BASE}/tracks/${trackId}/courses/${courseId}`, {
    method: "DELETE",
    _skipCache: true,
  });
}

// [AUDIT_FLAG: UNUSED_CODE] - Mock Quizzes fallback purged.
export async function fetchQuizzes(): Promise<Quiz[]> {
  try {
    const data = await fetchApi(`${API_BASE}/quizzes`, { _skipCache: true });
    return data?.quizzes || [];
  } catch {
    return [];
  }
}

// [AUDIT_FLAG: UNUSED_CODE] - Mock Quiz generator purged.
export async function createQuiz(payload: Partial<Quiz>): Promise<Quiz> {
  const data = await fetchApi(`${API_BASE}/quizzes`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.quiz;
}

// ================= CERTIFICATES & ACCREDITATION ENGINE SERVICES =================

export interface PaginationMeta {
  totalItems: number;
  totalPages: number;
  currentPage: number;
  limit: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  prevPage: number | null;
}

export interface PaginatedTemplatesResponse {
  templates: CertificateTemplate[];
  pagination: PaginationMeta;
  stats?: {
    totalCount: number;
    defaultTemplateId?: string | null;
  };
}

export interface PaginatedIssuedCertificatesResponse {
  certificates: IssuedCertificate[];
  pagination: PaginationMeta;
  stats?: {
    totalItems: number;
    validCount: number;
    revokedCount: number;
    autoCount: number;
    manualCount: number;
  };
}

export function invalidateCertificatesCache() {
  responseCache.clear();
  inFlightRequests.clear();
}

async function deduplicatedFetch<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const cached = responseCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key) as Promise<T>;
  }

  const promise = fetcher()
    .then((result) => {
      responseCache.set(key, { data: result, timestamp: Date.now() });
      inFlightRequests.delete(key);
      return result;
    })
    .catch((error) => {
      inFlightRequests.delete(key);
      throw error;
    });

  inFlightRequests.set(key, promise);
  return promise;
}

export async function fetchCertificates(params?: {
  page?: number;
  limit?: number;
  search?: string;
  isDefault?: boolean;
  sortBy?: string;
  sortOrder?: string;
}): Promise<PaginatedTemplatesResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.search) query.set("search", params.search);
  if (params?.isDefault !== undefined) query.set("isDefault", String(params.isDefault));
  if (params?.sortBy) query.set("sortBy", params.sortBy);
  if (params?.sortOrder) query.set("sortOrder", params.sortOrder);

  const cacheKey = `tpl:${query.toString()}`;

  return deduplicatedFetch(cacheKey, async () => {
    try {
      const data = await fetchApi(`${API_BASE}/certificates/admin/templates?${query.toString()}`, { _skipCache: true });
      if (Array.isArray(data)) {
        return {
          templates: data,
          pagination: {
            totalItems: data.length,
            totalPages: 1,
            currentPage: 1,
            limit: data.length || 10,
            hasNextPage: false,
            hasPrevPage: false,
            nextPage: null,
            prevPage: null,
          },
        };
      }
      return {
        templates: data?.templates || [],
        pagination: data?.pagination || {
          totalItems: (data?.templates || []).length,
          totalPages: 1,
          currentPage: 1,
          limit: 10,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
        stats: data?.stats,
      };
    } catch {
      return {
        templates: [],
        pagination: {
          totalItems: 0,
          totalPages: 1,
          currentPage: 1,
          limit: 10,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
      };
    }
  });
}

export async function createCertificate(payload: Partial<CertificateTemplate>): Promise<CertificateTemplate> {
  invalidateCertificatesCache();
  const data = await fetchApi(`${API_BASE}/certificates/admin/templates`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.template;
}

export async function updateCertificate(id: string, payload: Partial<CertificateTemplate>): Promise<CertificateTemplate> {
  invalidateCertificatesCache();
  const data = await fetchApi(`${API_BASE}/certificates/admin/templates/${id}`, {
    method: "PUT",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.template;
}

export async function deleteCertificate(id: string, targetTemplateId?: string): Promise<void> {
  invalidateCertificatesCache();
  await fetchApi(`${API_BASE}/certificates/admin/templates/${id}`, {
    method: "DELETE",
    _skipCache: true,
    body: JSON.stringify({ targetTemplateId }),
  });
}

export async function fetchIssuedCertificates(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  issuedBy?: string;
  userId?: string;
  courseId?: string;
  templateId?: string;
  sortBy?: string;
  sortOrder?: string;
}): Promise<PaginatedIssuedCertificatesResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.search) query.set("search", params.search);
  if (params?.status) query.set("status", params.status);
  if (params?.issuedBy) query.set("issuedBy", params.issuedBy);
  if (params?.userId) query.set("userId", params.userId);
  if (params?.courseId) query.set("courseId", params.courseId);
  if (params?.templateId) query.set("templateId", params.templateId);
  if (params?.sortBy) query.set("sortBy", params.sortBy);
  if (params?.sortOrder) query.set("sortOrder", params.sortOrder);

  const cacheKey = `issued:${query.toString()}`;

  return deduplicatedFetch(cacheKey, async () => {
    try {
      const data = await fetchApi(`${API_BASE}/certificates/admin/issued?${query.toString()}`, { _skipCache: true });
      if (Array.isArray(data)) {
        return {
          certificates: data,
          pagination: {
            totalItems: data.length,
            totalPages: 1,
            currentPage: 1,
            limit: data.length || 10,
            hasNextPage: false,
            hasPrevPage: false,
            nextPage: null,
            prevPage: null,
          },
        };
      }
      return {
        certificates: data?.certificates || [],
        pagination: data?.pagination || {
          totalItems: (data?.certificates || []).length,
          totalPages: 1,
          currentPage: 1,
          limit: 10,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
        stats: data?.stats,
      };
    } catch {
      return {
        certificates: [],
        pagination: {
          totalItems: 0,
          totalPages: 1,
          currentPage: 1,
          limit: 10,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null,
        },
      };
    }
  });
}

export async function issueCertificateAdmin(payload: {
  userId: string;
  courseId: string;
  templateId?: string;
  gradeOrScore?: number;
  studentName?: string;
  completionDate?: string;
}): Promise<IssuedCertificate> {
  invalidateCertificatesCache();
  const data = await fetchApi(`${API_BASE}/certificates/admin/issue`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify(payload),
  });
  return data.certificate;
}

export async function revokeCertificateAdmin(id: string, reason: string): Promise<IssuedCertificate> {
  invalidateCertificatesCache();
  const data = await fetchApi(`${API_BASE}/certificates/admin/issued/${id}/revoke`, {
    method: "POST",
    _skipCache: true,
    body: JSON.stringify({ reason }),
  });
  return data.certificate;
}
