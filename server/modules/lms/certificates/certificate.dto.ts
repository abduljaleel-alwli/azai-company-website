import { z } from "zod";

export const createCertificateTemplateDTOSchema = z.object({
  name: z.string().trim().min(2, "اسم القالب يجب أن يتكون من حرفين على الأقل").max(100, "اسم القالب طويل جداً"),
  description: z.string().optional().nullable(),
  bgImageUrl: z.string().optional().nullable(),
  accentColor: z.string().default("#10b981"),
  secondaryColor: z.string().default("#0f172a"),
  fontFamily: z.string().default("Tajawal"),
  signatureName: z.string().trim().min(2, "اسم الموقّع مطلوب").default("أ.د. عبدالله الشهري"),
  signatureTitle: z.string().trim().min(2, "المسمى الوظيفي للموقّع مطلوب").default("مدير اعتماد المنصة"),
  signatureImageUrl: z.string().optional().nullable(),
  accreditationLogoUrl: z.string().optional().nullable(),
  accreditationTitle: z.string().optional().nullable().default("شهادة اعتماد رسمية صادرة من المنصة"),
  isDefault: z.boolean().default(false),
  layoutConfigJson: z.string().optional().nullable(),
});

export const updateCertificateTemplateDTOSchema = createCertificateTemplateDTOSchema.partial();

export const issueCertificateDTOSchema = z.object({
  userId: z.string().min(1, "معرف الطالب مطلوب"),
  courseId: z.string().min(1, "معرف الدورة مطلوب"),
  templateId: z.string().optional().nullable(),
  gradeOrScore: z.number().min(0).max(100).optional().nullable(),
  studentName: z.string().optional().nullable(),
  completionDate: z.string().optional().nullable(),
  issuedBy: z.enum(["SYSTEM_AUTO", "ADMIN_MANUAL"]).default("ADMIN_MANUAL"),
});

export const revokeCertificateDTOSchema = z.object({
  reason: z.string().trim().min(2, "سبب إلغاء اعتماد الشهادة مطلوب"),
});

export type CreateCertificateTemplateDTO = z.infer<typeof createCertificateTemplateDTOSchema>;
export type UpdateCertificateTemplateDTO = z.infer<typeof updateCertificateTemplateDTOSchema>;
export type IssueCertificateDTO = z.infer<typeof issueCertificateDTOSchema>;
export type RevokeCertificateDTO = z.infer<typeof revokeCertificateDTOSchema>;
