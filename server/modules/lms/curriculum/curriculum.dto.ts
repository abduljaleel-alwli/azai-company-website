import { z } from "zod";
import sanitizeHtml from "sanitize-html";

function sanitizeInputString(val?: string | null): string {
  if (!val) return "";
  return sanitizeHtml(val, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
}

// Base Course schema fields (without default values)
const baseCourseFields = {
  title: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(2, "عنوان الدورة يجب أن يتكون من حرفين على الأقل")
       .max(200, "عنوان الدورة طويل جداً (الحد الأقصى 200 حرف)")
    ),
  slug: z
    .string()
    .trim()
    .transform(s => {
      const formatted = s.toLowerCase().replace(/[^\w\u0621-\u064A\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
      return formatted.length >= 2 ? formatted : `course-${Date.now().toString(36)}`;
    })
    .optional()
    .nullable(),
  description: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .optional()
    .nullable(),
  thumbnail: z.string().trim().optional().nullable(),
  price: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseFloat(v) || 0 : v))
    .pipe(z.number().min(0, "السعر لا يمكن أن يكون سالباً")),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isCertificateEnabled: z.boolean().optional(),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  accessDurationType: z.enum(["MONTH_1", "MONTH_6", "YEAR_1", "LIFETIME", "CUSTOM"]).optional(),
  accessDurationDays: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || null : v))
    .nullable()
    .optional(),
  certificateTemplateId: z.string().optional().nullable(),
};

const baseCourseSchema = z.object(baseCourseFields);

export const createCourseDTOSchema = baseCourseSchema.extend({
  isPublished: baseCourseSchema.shape.isPublished.default(false),
  isFeatured: baseCourseSchema.shape.isFeatured.default(false),
  isCertificateEnabled: baseCourseSchema.shape.isCertificateEnabled.default(false),
  level: baseCourseSchema.shape.level.default("BEGINNER"),
  accessDurationType: baseCourseSchema.shape.accessDurationType.default("LIFETIME"),
});

export const updateCourseDTOSchema = baseCourseSchema.partial();

// Base Module schema fields
const baseModuleFields = {
  courseId: z.string().min(1, "معرف الدورة مطلوب"),
  title: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(2, "عنوان الوحدة يجب أن يتكون من حرفين على الأقل")
       .max(200, "عنوان الوحدة طويل جداً")
    ),
  description: z
    .string()
    .trim()
    .max(2000, "وصف الوحدة طويل جداً")
    .optional()
    .nullable()
    .transform(val => (val ? sanitizeInputString(val) : null)),
  sortOrder: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v)),
};

const baseModuleSchema = z.object(baseModuleFields);

export const createModuleDTOSchema = baseModuleSchema.extend({
  sortOrder: baseModuleSchema.shape.sortOrder.default(0),
});

export const updateModuleDTOSchema = baseModuleSchema.partial();

// Base Lesson schema fields
const baseLessonFields = {
  moduleId: z.string().min(1, "معرف الوحدة مطلوب"),
  title: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(2, "عنوان الدرس يجب أن يتكون من حرفين على الأقل")
       .max(200, "عنوان الدرس طويل جداً")
    ),
  description: z
    .string()
    .trim()
    .max(5000, "وصف الدرس طويل جداً")
    .optional()
    .nullable()
    .transform(val => (val ? sanitizeInputString(val) : null)),
  durationSeconds: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v)),
  sortOrder: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v)),
  isPreview: z.boolean(),
  videoProvider: z.enum(["BUNNY_STREAM", "YOUTUBE", "VIMEO", "DIRECT_URL", "LOCAL_MEDIA", "LOCAL"]),
  videoLibraryId: z.string().trim().optional().nullable(),
  videoId: z.string().trim().min(1, "معرف الفيديو مطلوب"),
};

const baseLessonSchema = z.object(baseLessonFields);

export const createLessonDTOSchema = baseLessonSchema.extend({
  durationSeconds: baseLessonSchema.shape.durationSeconds.default(0),
  sortOrder: baseLessonSchema.shape.sortOrder.default(0),
  isPreview: baseLessonSchema.shape.isPreview.default(false),
  videoProvider: baseLessonSchema.shape.videoProvider.default("BUNNY_STREAM"),
});

export const updateLessonDTOSchema = baseLessonSchema.partial();

export const createTrackDTOSchema = z.object({
  title: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(2, "اسم المسار يجب أن يتكون من حرفين على الأقل")
       .max(200, "اسم المسار طويل جداً")
    ),
  slug: z
    .string()
    .trim()
    .min(2, "الرابط المختصر يجب أن يتكون من حرفين على الأقل")
    .max(100, "الرابط المختصر طويل جداً")
    .transform(s => {
      const formatted = s.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
      return formatted.length >= 2 ? formatted : `track-${Date.now().toString(36)}`;
    }),
  description: z
    .string()
    .trim()
    .max(3000, "وصف المسار طويل جداً")
    .optional()
    .nullable()
    .transform(val => (val ? sanitizeInputString(val) : null)),
  estimatedHours: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 40 : v))
    .default(40),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).default("INTERMEDIATE"),
  isPublished: z.boolean().default(false),
});

export const addCourseToTrackDTOSchema = z.object({
  courseId: z.string().min(1, "معرف الكورس مطلوب"),
  sortOrder: z.number().optional().default(0),
});

export type CreateCourseDTO = z.infer<typeof createCourseDTOSchema>;
export type CreateModuleDTO = z.infer<typeof createModuleDTOSchema>;
export type CreateLessonDTO = z.infer<typeof createLessonDTOSchema>;
export type CreateTrackDTO = z.infer<typeof createTrackDTOSchema>;

// --- API RESPONSE RESOURCE DTOs (Data Minimization & Security Filtering) ---

export function sanitizeInstructorResource(instructor: any) {
  if (!instructor) return null;
  return {
    id: String(instructor.id),
    name: instructor.name || "محاضر",
    avatar: instructor.avatar || null,
  };
}

export function sanitizeCertificateTemplateResource(template: any) {
  if (!template) return null;
  return {
    id: String(template.id),
    name: template.name || "",
    title: template.title || "",
  };
}

export function sanitizeLessonResource(lesson: any) {
  if (!lesson) return null;
  const isAccessible = Boolean(lesson.isAccessible || lesson.isPreview);
  return {
    id: String(lesson.id),
    moduleId: String(lesson.moduleId),
    title: lesson.title,
    description: lesson.description || null,
    durationSeconds: Number(lesson.durationSeconds) || 0,
    sortOrder: Number(lesson.sortOrder) || 0,
    isPreview: Boolean(lesson.isPreview),
    videoProvider: lesson.videoProvider || "BUNNY_STREAM",
    videoLibraryId: isAccessible ? (lesson.videoLibraryId || null) : null,
    videoId: isAccessible ? (lesson.videoId || null) : null,
  };
}

export function sanitizeModuleResource(module: any) {
  if (!module) return null;
  return {
    id: String(module.id),
    courseId: String(module.courseId),
    title: module.title,
    description: module.description || null,
    sortOrder: Number(module.sortOrder) || 0,
    lessons: Array.isArray(module.lessons)
      ? module.lessons.map(sanitizeLessonResource).filter(Boolean)
      : [],
  };
}

export function sanitizeCourseSummaryResource(course: any) {
  if (!course) return null;
  return {
    id: String(course.id),
    title: course.title,
    slug: course.slug,
    description: course.description || "",
    thumbnail: course.thumbnail || null,
    price: Number(course.price) || 0,
    isPublished: Boolean(course.isPublished),
    isFeatured: Boolean(course.isFeatured),
    level: course.level || "BEGINNER",
    accessDurationType: course.accessDurationType || "LIFETIME",
    accessDurationDays: course.accessDurationDays ? Number(course.accessDurationDays) : null,
    instructor: sanitizeInstructorResource(course.instructor),
    isCertificateEnabled: Boolean(course.isCertificateEnabled),
    certificateTemplateId: course.certificateTemplateId || null,
    certificateTemplate: sanitizeCertificateTemplateResource(course.certificateTemplate),
    accreditationBadgeEnabled: Boolean(course.accreditationBadgeEnabled),
    accreditationLogoUrl: course.accreditationLogoUrl || null,
    accreditationTitle: course.accreditationTitle || null,
    completionCriteria: course.completionCriteria || null,
    studentsCount: Number(course.studentsCount) || 0,
    totalModulesCount: Number(course.totalModulesCount) || 0,
    totalLessonsCount: Number(course.totalLessonsCount) || 0,
    isEnrolled: Boolean(course.isEnrolled),
    rating: Number(course.rating) || 0,
    reviewsCount: Number(course.reviewsCount) || 0,
    createdAt: course.createdAt,
  };
}

export function sanitizeEnrollmentResource(enrollment: any) {
  if (!enrollment) return null;
  return {
    id: String(enrollment.id),
    userId: String(enrollment.userId),
    courseId: enrollment.courseId ? String(enrollment.courseId) : undefined,
    status: enrollment.status || "ACTIVE",
    accessStartsAt: enrollment.accessStartsAt,
    expiresAt: enrollment.expiresAt || null,
    isLifetime: Boolean(enrollment.isLifetime),
    createdAt: enrollment.createdAt,
    student: enrollment.user || enrollment.student ? {
      id: String((enrollment.user || enrollment.student).id),
      name: (enrollment.user || enrollment.student).name || "طالب الأكاديمية",
      avatar: (enrollment.user || enrollment.student).avatar || null,
    } : null,
  };
}

export function sanitizePublicCourseDetailResource(course: any) {
  if (!course) return null;
  const summary = sanitizeCourseSummaryResource(course);
  return {
    ...summary,
    modules: Array.isArray(course.modules)
      ? course.modules.map(sanitizeModuleResource).filter(Boolean)
      : [],
    isEnrolled: Boolean(course.isEnrolled),
    enrollmentDetails: course.enrollmentDetails || null,
  };
}

export function sanitizeAdminCourseDetailResource(course: any) {
  if (!course) return null;
  const summary = sanitizeCourseSummaryResource(course);
  return {
    ...summary,
    modules: Array.isArray(course.modules)
      ? course.modules.map(sanitizeModuleResource).filter(Boolean)
      : [],
    enrollments: Array.isArray(course.enrollments)
      ? course.enrollments.map(sanitizeEnrollmentResource).filter(Boolean)
      : [],
    updatedAt: course.updatedAt,
  };
}

export function sanitizeCourseDetailResource(course: any, isAdmin = false) {
  return isAdmin
    ? sanitizeAdminCourseDetailResource(course)
    : sanitizePublicCourseDetailResource(course);
}

