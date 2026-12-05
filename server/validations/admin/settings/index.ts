import { z } from 'zod';
import validator from 'validator';
import { isHexColor } from '../../../../shared/validations';

export const basicInfoSchema = z.object({
  siteName: z.string().min(2, "الاسم قصير جدا").optional().nullable().or(z.literal('')),
  phone: z.string().optional().nullable().or(z.literal('')),
  email: z.string().refine(val => !val || validator.isEmail(val), "البريد الإلكتروني غير صالح").optional().nullable().or(z.literal('')),
  address: z.string().optional().nullable().or(z.literal('')),
}).strict();

export const appearanceSchema = z.object({
  logo: z.string().optional().nullable().or(z.literal('')),
  favicon: z.string().optional().nullable().or(z.literal('')),
  themePrimaryColor: z.string().refine(isHexColor, "لون غير صالح").optional().nullable().or(z.literal('')),
}).strict();

export const controlSchema = z.object({
  maintenanceMode: z.boolean().optional().nullable(),
  maintenanceMessage: z.string().optional().nullable().or(z.literal('')),
  allowNewRegistrations: z.boolean().optional().nullable(),
  pauseOrders: z.boolean().optional().nullable(),
  globalShippingFee: z.coerce.number().min(0).optional().nullable(),
  freeShippingThreshold: z.coerce.number().min(0).optional().nullable(),
  isFreeShippingThresholdEnabled: z.boolean().optional().nullable(),
}).strict();

export const integrationsSchema = z.object({
  metaDescription: z.string().max(160, "تجاوز الحد المسموح").optional().nullable().or(z.literal('')),
  metaKeywords: z.string().optional().nullable().or(z.literal('')),
  googleAnalyticsId: z.string().optional().nullable().or(z.literal('')),
  facebookPixelId: z.string().optional().nullable().or(z.literal('')),
}).strict();

export const socialMediaSchema = z.object({
  socialLinks: z.string().optional().nullable().or(z.literal('')),
}).strict();

export const infrastructureSchema = z.object({
  smtpHost: z.string().refine(val => !val || validator.isFQDN(val) || validator.isIP(val) || validator.isURL(val), { message: "عنوان خادم البريد غير صالح (يجب أن يكون دومين، IP أو رابط صالح)" }).optional().nullable().or(z.literal('')),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional().nullable().or(z.literal('')),
  smtpUser: z.string().optional().nullable().or(z.literal('')),
  smtpPass: z.string().optional().nullable().or(z.literal('')),
  emailFrom: z.string().refine(val => !val || validator.isEmail(val), "البريد الإلكتروني غير صالح").optional().nullable().or(z.literal('')),
  // Storage settings are quarantined for future release
  storageProvider: z.enum(["local", "s3"]).optional().nullable().or(z.literal('')),
  s3Bucket: z.string().optional().nullable().or(z.literal('')),
  s3Region: z.string().optional().nullable().or(z.literal('')),
  s3AccessKey: z.string().optional().nullable().or(z.literal('')),
  s3SecretKey: z.string().optional().nullable().or(z.literal('')),
  // Webhooks settings are quarantined for future release
  webhookUrl: z.string().refine(val => !val || validator.isURL(val, { protocols: ['http', 'https'] }), "رابط الويب هوك غير صالح").optional().nullable().or(z.literal('')),
  webhookSecret: z.string().optional().nullable().or(z.literal('')),
}).strict();
