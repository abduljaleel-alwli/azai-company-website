import { z } from "zod";

export const enrollUserDTOSchema = z.object({
  courseId: z.string().min(1, "معرف الدورة مطلوب"),
  idempotencyKey: z.string().optional(),
});

export const manualGrantDTOSchema = z.object({
  userId: z.string().min(1, "معرف أو بريد المستخدم مطلوب"),
  courseId: z.string().min(1, "معرف الدورة مطلوب"),
  durationType: z.enum(["MONTH_1", "MONTH_6", "YEAR_1", "LIFETIME", "CUSTOM"]).default("LIFETIME"),
  expiresAt: z.string().optional(),
  reason: z.string().min(3, "سبب المنح مطلوب للتوثيق والأمان"),
});

export const updateStatusDTOSchema = z.object({
  userId: z.string().min(1, "معرف المستخدم مطلوب"),
  courseId: z.string().min(1, "معرف الدورة مطلوب"),
  status: z.enum(["ACTIVE", "PENDING_PAYMENT", "GRACE_PERIOD", "EXPIRED", "CANCELLED", "SUSPENDED"]),
  reason: z.string().min(3, "سبب تعديل حالة الاشتراك مطلوب لتقارير التدقيق"),
});

export const extendSubscriptionDTOSchema = z.object({
  userId: z.string().min(1, "معرف المستخدم مطلوب"),
  courseId: z.string().min(1, "معرف الدورة مطلوب"),
  days: z.number().int().positive("عدد الأيام يجب أن يكون رقماً موجباً"),
  reason: z.string().min(3, "سبب التمديد مطلوب لتقارير التدقيق"),
});

export const requestStreamTokenDTOSchema = z.object({
  lessonId: z.string().min(1, "معرف الدرس مطلوب"),
  deviceFingerprint: z.string().optional(),
});

export type EnrollUserDTO = z.infer<typeof enrollUserDTOSchema>;
export type ManualGrantDTO = z.infer<typeof manualGrantDTOSchema>;
export type UpdateStatusDTO = z.infer<typeof updateStatusDTOSchema>;
export type ExtendSubscriptionDTO = z.infer<typeof extendSubscriptionDTOSchema>;
export type RequestStreamTokenDTO = z.infer<typeof requestStreamTokenDTOSchema>;

/**
 * Output DTO Resource Mappers (Security & Data Leak Prevention)
 * Ensures only explicitly allowed, non-sensitive fields are sent over the wire.
 */

export interface SafeUserResource {
  id: string;
  name: string | null;
  email: string | null;
  avatar: string | null;
}

export interface SafeCourseResource {
  id: string;
  title: string;
  price: number;
  accessDurationType: string;
}

export interface SafeEnrollmentResource {
  id: string;
  userId: string;
  courseId: string;
  status: string;
  enrolledAt: string;
  accessStartsAt: string;
  expiresAt: string | null;
  isLifetime: boolean;
  daysRemaining: number | null;
  user: SafeUserResource | null;
  course: SafeCourseResource | null;
}

export interface SafeAuditLogResource {
  id: string;
  userId: string;
  action: string;
  details: any;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user: SafeUserResource | null;
}

export function sanitizeUserResource(user: any): SafeUserResource | null {
  if (!user) return null;
  return {
    id: String(user.id || ""),
    name: user.name ? String(user.name) : null,
    email: user.email ? String(user.email) : null,
    avatar: user.avatar ? String(user.avatar) : null,
  };
}

export function sanitizeCourseResource(course: any): SafeCourseResource | null {
  if (!course) return null;
  return {
    id: String(course.id || ""),
    title: String(course.title || ""),
    price: Number(course.price || 0),
    accessDurationType: String(course.accessDurationType || "LIFETIME"),
  };
}

export function sanitizeAuditLogResource(log: any): SafeAuditLogResource {
  let parsedDetails = log.details;
  if (typeof log.details === "string") {
    try {
      parsedDetails = JSON.parse(log.details);
    } catch {
      parsedDetails = log.details;
    }
  }

  return {
    id: String(log.id || ""),
    userId: String(log.userId || ""),
    action: String(log.action || ""),
    details: parsedDetails,
    ipAddress: log.ipAddress ? String(log.ipAddress) : null,
    userAgent: log.userAgent ? String(log.userAgent) : null,
    createdAt: log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt || ""),
    user: sanitizeUserResource(log.user),
  };
}

