import { z } from "zod";

export const UpdateModerationStatusSchema = z.object({
  status: z.enum(["APPROVED", "PENDING_APPROVAL", "REJECTED", "FLAGGED_SPAM", "ARCHIVED"]),
  reason: z.string().optional(),
  adminNotes: z.string().optional(),
});

export const OfficialResponseSchema = z.object({
  response: z.string().min(1, "نص الرد الرسمي مطلوب"),
});

export const ToggleFeaturedSchema = z.object({
  isFeatured: z.boolean(),
});

export const UpdateReviewSettingsSchema = z.object({
  autoApproveReviews: z.boolean().default(true),
  minProgressPercentage: z.number().min(0).max(100).default(80),
  profanityKeywords: z.string().optional().nullable(),
  allowStudentEdits: z.boolean().default(true),
  requireWrittenFeedback: z.boolean().default(false),
});

export const GetAdminReviewsQuerySchema = z.object({
  courseId: z.string().optional(),
  search: z.string().optional(),
  moderationStatus: z.string().optional().default("ALL"),
  rating: z.coerce.number().min(0).max(5).optional().default(0),
  hasOfficialResponse: z.union([z.boolean(), z.string()]).optional(),
  isFeatured: z.union([z.boolean(), z.string()]).optional(),
  page: z.coerce.number().min(1).optional().default(1),
  limit: z.coerce.number().min(1).max(100).optional().default(10),
  sortBy: z.enum(["submittedAt", "rating", "contentQualityRating", "instructorRating"]).optional().default("submittedAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type UpdateModerationStatusInput = z.infer<typeof UpdateModerationStatusSchema>;
export type OfficialResponseInput = z.infer<typeof OfficialResponseSchema>;
export type ToggleFeaturedInput = z.infer<typeof ToggleFeaturedSchema>;
export type UpdateReviewSettingsInput = z.infer<typeof UpdateReviewSettingsSchema>;
export type GetAdminReviewsQueryInput = z.infer<typeof GetAdminReviewsQuerySchema>;
