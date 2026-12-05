import { z } from 'zod';
import validator from 'validator';
import { UserRole, OrderStatus, PaymentGateway, PaymentStatus } from './types';
import { parsePhoneNumberFromString, isValidPhoneNumber } from 'libphonenumber-js/max';

export const hasUppercase = (str: string): boolean => {
  return typeof str === 'string' && validator.isStrongPassword(str, {
    minLength: 0,
    minLowercase: 0,
    minUppercase: 1,
    minNumbers: 0,
    minSymbols: 0,
  });
};

export const hasLowercase = (str: string): boolean => {
  return typeof str === 'string' && validator.isStrongPassword(str, {
    minLength: 0,
    minLowercase: 1,
    minUppercase: 0,
    minNumbers: 0,
    minSymbols: 0,
  });
};

export const hasNumber = (str: string): boolean => {
  return typeof str === 'string' && validator.isStrongPassword(str, {
    minLength: 0,
    minLowercase: 0,
    minUppercase: 0,
    minNumbers: 1,
    minSymbols: 0,
  });
};

export const hasSpecialChar = (str: string): boolean => {
  return typeof str === 'string' && validator.isStrongPassword(str, {
    minLength: 0,
    minLowercase: 0,
    minUppercase: 0,
    minNumbers: 0,
    minSymbols: 1,
  });
};

export const isNumericString = (str: string): boolean => {
  return typeof str === 'string' && validator.isNumeric(str, { no_symbols: true });
};

export const isHexColor = (str: string): boolean => {
  return typeof str === 'string' && validator.isHexColor(str);
};

export const isValidEmail = (email: string): boolean => {
  return typeof email === 'string' && validator.isEmail(email.trim(), { allow_utf8_local_part: true, require_tld: true });
};

export const isValidUrl = (url: string, protocols: string[] = ['http', 'https']): boolean => {
  return typeof url === 'string' && validator.isURL(url.trim(), { protocols, require_protocol: true });
};

export const isValidPhone = (val: string): boolean => {
  if (!val || typeof val !== 'string') return false;
  try {
    const phone = parsePhoneNumberFromString(val, 'PS') || parsePhoneNumberFromString(val, 'IL') || parsePhoneNumberFromString(val, 'SA') || parsePhoneNumberFromString(val);
    return phone ? phone.isValid() : false;
  } catch {
    return false;
  }
};

export const phoneValidation = z.any()
  .transform(v => v || '')
  .pipe(
    z.string()
    .trim()
    .max(25, 'رقم الهاتف طويل جداً')
    .min(1, 'رقم الهاتف مطلوب')
    .refine(val => isValidPhone(val), { message: 'رقم الجوال غير صالح' })
    .transform(val => {
       const phone = parsePhoneNumberFromString(val, 'PS') || parsePhoneNumberFromString(val, 'IL') || parsePhoneNumberFromString(val, 'SA') || parsePhoneNumberFromString(val);
       return phone ? phone.format('E.164') : val;
    })
  );

export const optionalPhoneValidation = z.any()
  .transform(v => v || '')
  .pipe(
    z.string()
    .trim()
    .max(25, 'رقم الهاتف طويل جداً')
    .refine(val => {
       if (!val) return true;
       return isValidPhone(val);
    }, { message: 'رقم الهاتف غير صالح' })
    .transform(val => {
       if (!val) return val;
       const phone = parsePhoneNumberFromString(val, 'PS') || parsePhoneNumberFromString(val, 'IL') || parsePhoneNumberFromString(val, 'SA') || parsePhoneNumberFromString(val);
       return phone ? phone.format('E.164') : val;
    })
  );


// Generic responses can be typed using z.object

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'البريد الإلكتروني أو اسم المستخدم مطلوب')
    .refine(
      val => isValidEmail(val) || /^[\p{L}\p{N}\s_.@-]{2,100}$/u.test(val),
      { message: 'يرجى إدخال بريد إلكتروني أو اسم مستخدم صحيح' }
    ),
  password: z
    .string()
    .trim()
    .min(1, 'كلمة المرور مطلوبة'),
  totpCode: z.string().trim().optional(),
}).strict();
export type LoginInput = z.infer<typeof loginSchema>;

export const registerApiSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'الاسم يجب أن يكون حرفين على الأقل')
    .max(50, 'الاسم طويل جداً'),
  email: z
    .string()
    .trim()
    .min(1, 'البريد الإلكتروني مطلوب')
    .refine(isValidEmail, { message: 'يرجى إدخال بريد إلكتروني صحيح' }),
  password: z
    .string()
    .min(8, 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل')
    .refine(hasUppercase, 'يجب أن تحتوي على حرف كبير واحد على الأقل')
    .refine(hasLowercase, 'يجب أن تحتوي على حرف صغير واحد على الأقل')
    .refine(hasNumber, 'يجب أن تحتوي على رقم واحد على الأقل')
    .refine(hasSpecialChar, 'يجب أن تحتوي على رمز خاص واحد على الأقل'),
  role: z.nativeEnum(UserRole).optional(),
}).strict();
export type RegisterApiInput = z.infer<typeof registerApiSchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'الاسم يجب أن يكون حرفين على الأقل').max(50, 'الاسم طويل جداً'),
  email: z.string().trim().max(100).optional().refine(val => !val || val === '' || isValidEmail(val), { message: 'يرجى إدخال بريد إلكتروني صحيح' }),
  phone: optionalPhoneValidation,
  city: z.string().trim().min(2, 'اسم المدينة قصير جداً').max(50, 'اسم المدينة طويل جداً').optional().nullable().or(z.literal('')),
  address: z.string().trim().min(5, 'العنوان قصير جداً').max(250, 'العنوان طويل جداً').optional().nullable().or(z.literal('')),
}).strict();
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateAvatarSchema = z.object({
  avatar: z.string().nullable().optional().refine(val => {
    if (!val) return true;
    if (validator.isDataURI(val) || validator.isURL(val, { protocols: ['http', 'https'] })) {
      if (val.length > 7 * 1024 * 1024) return false;
      return true;
    }
    return false;
  }, { message: "الصورة غير صالحة، يرجى رفع صورة بصيغة (JPEG, PNG, WEBP, GIF) بحجم لا يتجاوز 5 ميجابايت" })
}).strict();
export type UpdateAvatarInput = z.infer<typeof updateAvatarSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'كلمة المرور الحالية مطلوبة'),
  newPassword: z.string()
    .min(8, 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل')
    .refine(hasUppercase, 'يجب أن تحتوي على حرف كبير واحد على الأقل')
    .refine(hasLowercase, 'يجب أن تحتوي على حرف صغير واحد على الأقل')
    .refine(hasNumber, 'يجب أن تحتوي على رقم واحد على الأقل'),
}).strict();
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const registerFormSchema = registerApiSchema.extend({
  confirmPassword: z.string().min(1, 'تأكيد كلمة المرور مطلوب'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'كلمتا المرور غير متطابقتين',
  path: ['confirmPassword'],
});
export type RegisterFormInput = z.infer<typeof registerFormSchema>;

// Example of a complex nested Order/Financial Transaction schema
export const cartItemSchema = z.object({
  productId: z.string().trim().optional().nullable(),
  courseId: z.string().trim().optional().nullable(),
  itemType: z.enum(['PRODUCT', 'COURSE']).default('PRODUCT'),
  quantity: z.number().int().positive('يجب أن تكون الكمية أكبر من صفر'),
}).refine(data => Boolean(data.productId || data.courseId), {
  message: 'يجب تحديد منتج أو دورة تدريبية',
});

export interface CodEligibilityResult {
  isEligible: boolean;
  reason?: string;
  hasDigitalItems: boolean;
  hasPhysicalItems: boolean;
  isGlobalEnabled: boolean;
}

export function evaluateCodEligibility(
  items: Array<{ itemType?: string; courseId?: string | null; productId?: string | null }>,
  isGlobalCodEnabled: boolean = true
): CodEligibilityResult {
  if (!isGlobalCodEnabled) {
    return {
      isEligible: false,
      reason: "طريقة الدفع عند الاستلام غير مفعّلة حالياً من قبل الإدارة.",
      hasDigitalItems: false,
      hasPhysicalItems: false,
      isGlobalEnabled: false
    };
  }

  if (!items || items.length === 0) {
    return {
      isEligible: false,
      reason: "سلة المشتريات فارغة.",
      hasDigitalItems: false,
      hasPhysicalItems: false,
      isGlobalEnabled: true
    };
  }

  const hasDigitalItems = items.some(item => item.itemType === 'COURSE' || Boolean(item.courseId));
  const hasPhysicalItems = items.some(item => (item.itemType === 'PRODUCT' || Boolean(item.productId)) && !item.courseId && item.itemType !== 'COURSE');

  if (hasDigitalItems) {
    return {
      isEligible: false,
      reason: "الدفع عند الاستلام متاح حصرياً للطلبات التي تحتوي على منتجات مادية بنسبة 100%. عند وجود دورات تدريبية أو منتجات رقمية، يرجى اختيار وسيلة دفع إلكترونية.",
      hasDigitalItems: true,
      hasPhysicalItems,
      isGlobalEnabled: true
    };
  }

  if (!hasPhysicalItems) {
    return {
      isEligible: false,
      reason: "الدفع عند الاستلام يتطلب وجود منتجات مادية في الطلب.",
      hasDigitalItems: false,
      hasPhysicalItems: false,
      isGlobalEnabled: true
    };
  }

  return {
    isEligible: true,
    hasDigitalItems: false,
    hasPhysicalItems: true,
    isGlobalEnabled: true
  };
}

const customerSchema = z.object({
  name: z.string().trim().min(2, 'الاسم يجب أن يكون حرفين على الأقل').max(100, 'الاسم طويل جداً'),
  email: z.string().trim().min(1, 'البريد الإلكتروني مطلوب').refine(isValidEmail, { message: 'يرجى إدخال بريد إلكتروني صحيح' }).max(150, 'البريد الإلكتروني طويل جداً'),
  phone: optionalPhoneValidation.or(z.literal('')).optional().nullable(),
  city: z.string().trim().max(50, 'اسم المدينة طويل جداً').optional().nullable().or(z.literal('')),
  address: z.string().trim().max(250, 'العنوان طويل جداً').optional().nullable().or(z.literal('')),
  notes: z.string().trim().max(1000, 'الملاحظات طويلة جداً').optional().nullable().or(z.literal('')),
});

export const guestCheckoutSchema = z.object({
  items: z.array(cartItemSchema).min(1, 'يجب أن يحتوي الطلب على عنصر واحد على الأقل'),
  paymentGateway: z.nativeEnum(PaymentGateway),
  customer: customerSchema,
  couponCode: z.string().trim().optional().nullable(),
});
export type GuestCheckoutInput = z.infer<typeof guestCheckoutSchema>;

export const authCheckoutSchema = z.object({
  items: z.array(cartItemSchema).min(1, 'يجب أن يحتوي الطلب على عنصر واحد على الأقل'),
  paymentGateway: z.nativeEnum(PaymentGateway),
  customer: z.object({
    name: z.string().trim().max(100, 'الاسم طويل جداً').optional().nullable().or(z.literal('')),
    fullName: z.string().trim().max(100, 'الاسم طويل جداً').optional().nullable().or(z.literal('')),
    email: z.string().trim().max(150, 'البريد الإلكتروني طويل جداً').optional().nullable().refine(val => !val || isValidEmail(val), { message: 'يرجى إدخال بريد إلكتروني صحيح' }).or(z.literal('')),
    phone: optionalPhoneValidation.or(z.literal('')).optional().nullable(),
    city: z.string().trim().max(50, 'اسم المدينة طويل جداً').optional().nullable().or(z.literal('')),
    address: z.string().trim().max(250, 'العنوان طويل جداً').optional().nullable().or(z.literal('')),
    notes: z.string().trim().max(1000, 'الملاحظات طويلة جداً').optional().nullable().or(z.literal('')),
  }).passthrough().optional().nullable(),
  couponCode: z.string().trim().optional().nullable(),
});
export type AuthCheckoutInput = z.infer<typeof authCheckoutSchema>;

// Password recovery
export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'البريد الإلكتروني مطلوب')
    .refine(isValidEmail, { message: 'يرجى إدخال بريد إلكتروني صحيح لاستعادة كلمة المرور' }),
}).strict();
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, 'الاسم يجب أن يكون حرفين على الأقل').max(100).transform(v => validator.escape(v)),
  email: z.string().trim().min(1, 'البريد الإلكتروني مطلوب').refine(isValidEmail, { message: 'يرجى إدخال بريد إلكتروني صحيح' }).max(150),
  subject: z.string().trim().min(2, 'الموضوع قصير جداً').max(200).transform(v => validator.escape(v)),
  content: z.string().trim().min(10, 'الرسالة يجب أن تتكون من 10 أحرف على الأقل').max(5000).transform(v => validator.escape(v)),
  bot_catch: z.string().optional(),
}).strict();
export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

// Admin Schemas
export const replyMessageSchema = z.object({
  content: z.string().trim().min(1, 'الرد لا يمكن أن يكون فارغاً').max(5000),
}).strict();

export const updateSettingsSchema = z.object({
  phone: optionalPhoneValidation.or(z.literal('')),
  email: z.string().trim().max(100).optional().refine(val => !val || val === '' || isValidEmail(val), { message: 'يرجى إدخال بريد إلكتروني صحيح' }),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  siteName: z.string().trim().max(100).optional().or(z.literal('')),
  socialLinks: z.string().max(10000).optional().or(z.literal('')).refine(val => {
    if (!val) return true;
    try {
      const parsed = JSON.parse(val);
      if (!Array.isArray(parsed)) return false;
      for (const item of parsed) {
        if (!item || typeof item !== 'object') return false;
        if (item.url && typeof item.url === 'string') {
          const isHttps = validator.isURL(item.url, { protocols: ['https'], require_protocol: true });
          const isMailto = item.url.startsWith('mailto:') && isValidEmail(item.url.slice(7));
          const isTel = item.url.startsWith('tel:') && isValidPhone(item.url.slice(4));
          if (!isHttps && !isMailto && !isTel) return false;
        }
      }
      return true;
    } catch {
      return false;
    }
  }, { message: "Invalid socialLinks data or unsafe URL detected. Only https://, mailto:, and tel: protocols are allowed." }),
  visitorsCount: z.union([z.number().int().nonnegative(), z.string().refine(val => isNumericString(val), {message: 'Must be numeric'}).transform(val => val === '' ? 0 : Number(val))]).optional(),
  socialClicks: z.union([z.number().int().nonnegative(), z.string().refine(val => isNumericString(val), {message: 'Must be numeric'}).transform(val => val === '' ? 0 : Number(val))]).optional(),
  logo: z.string().trim().max(500, "المسار طويل جداً").optional().nullable().or(z.literal('')),
  favicon: z.string().trim().max(500, "المسار طويل جداً").optional().nullable().or(z.literal('')),
  metaDescription: z.string().trim().max(300).optional().nullable().or(z.literal('')),
  metaKeywords: z.string().trim().max(300).optional().nullable().or(z.literal('')),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().max(500).optional().nullable().or(z.literal('')),
  allowNewRegistrations: z.boolean().optional(),
  pauseOrders: z.boolean().optional(),
  enableCod: z.boolean().optional(),
  enablePaypal: z.boolean().optional(),
  googleAnalyticsId: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  facebookPixelId: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  themePrimaryColor: z.string().trim().max(20).optional().nullable().or(z.literal('')),
  globalShippingFee: z.number().min(0, "Shipping fee cannot be negative").optional(),
  freeShippingThreshold: z.number().min(0, "Threshold cannot be negative").optional(),
  isFreeShippingThresholdEnabled: z.boolean().optional(),
  
  // SMTP Settings
  smtpHost: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  smtpPort: z.union([z.number().int().nonnegative(), z.string().refine(val => isNumericString(val), {message: 'Must be numeric'}).transform(val => val === '' ? null : Number(val))]).optional().nullable(),
  smtpUser: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  smtpPass: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  emailFrom: z.string().trim().max(100).optional().nullable().or(z.literal('')),

  // Storage Settings
  storageProvider: z.enum(['local', 's3']).optional(),
  s3Bucket: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  s3Region: z.string().trim().max(50).optional().nullable().or(z.literal('')),
  s3AccessKey: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  s3SecretKey: z.string().trim().max(100).optional().nullable().or(z.literal('')),

  // Webhooks
  webhookUrl: z.string().trim().max(300).optional().nullable().or(z.literal('')),
  webhookSecret: z.string().trim().max(100).optional().nullable().or(z.literal('')),

  // Sudo mode
  sudoPassword: z.string().trim().min(1, 'كلمة المرور مطلوبة لتأكيد التعديلات').optional(),
}).strict();

export const updateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  version: z.number().int().nonnegative(),
  reason: z.string().trim().max(500).optional()
}).strict();

export const updateUserRoleSchema = z.object({
  role: z.nativeEnum(UserRole).optional(),
  isApproved: z.boolean().optional(),
  isEmailVerified: z.boolean().optional(),
  accountStatus: z.enum(['ACTIVE', 'SUSPENDED', 'BANNED']).optional()
}).strict();

const numOrNull = z.preprocess(
  (val) => (val === '' || val === null ? null : val === undefined ? undefined : typeof val === 'string' ? parseFloat(val) : val),
  z.number().nonnegative().nullable().optional()
);

const numReq = z.preprocess(
  (val) => (typeof val === 'string' ? parseFloat(val) : val),
  z.number().nonnegative()
);

const numIntDefaultZero = z.preprocess(
  (val) => (val === '' || val === null ? 0 : val === undefined ? undefined : typeof val === 'string' ? parseInt(val, 10) : val),
  z.number().int().nonnegative().optional().default(0)
);

const numDefaultZero = z.preprocess(
  (val) => (val === '' || val === null ? 0 : val === undefined ? undefined : typeof val === 'string' ? parseFloat(val) : val),
  z.number().nonnegative().optional().default(0)
);

export const productSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  image: z.string().trim().optional().nullable(),
  categoryId: z.string().trim().min(1, 'القسم مطلوب'),
  sku: z.string().trim().optional().nullable(),
  stock: numIntDefaultZero,
  cost: numDefaultZero,
  price: numReq,
  isFeatured: z.boolean().optional(),
  isOffer: z.boolean().optional(),
  isFeaturedOffer: z.boolean().optional(),
  offerPrice: numOrNull,
  isArchived: z.boolean().optional(),
});
export const updateProductSchema = productSchema.partial();

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  image: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  parentId: z.string().trim().optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const portfolioSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(10000),
  image: z.string().trim(),
  images: z.string().optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  category: z.string().trim().max(100).optional().nullable(),
  clientName: z.string().trim().max(100).optional().nullable(),
  completionDate: z.string().trim().max(100).optional().nullable(),
  projectDuration: z.string().trim().max(100).optional().nullable(),
  displayOrder: z.number().int().optional(),
});
export const updatePortfolioSchema = portfolioSchema.partial();

export const couponSchema = z.object({
  code: z.string().trim().min(1, 'كود الخصم مطلوب').max(50, 'كود الخصم طويل جداً'),
  type: z.enum(['PERCENTAGE', 'FIXED']),
  value: z.number().positive('قيمة الخصم يجب أن تكون أكبر من صفر'),
  scope: z.enum(['GLOBAL', 'COURSE_ONLY', 'PRODUCT_ONLY']).default('GLOBAL'),
  minOrderValue: numOrNull,
  maxDiscount: numOrNull,
  usageLimit: numOrNull,
  perUserLimit: numOrNull,
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
  targetCourseIds: z.array(z.string()).optional().default([]),
  targetProductIds: z.array(z.string()).optional().default([]),
  targetCategoryIds: z.array(z.string()).optional().default([]),
}).refine(data => {
  if (data.type === 'PERCENTAGE' && data.value > 100) {
    return false;
  }
  return true;
}, {
  message: 'نسبة الخصم المئوية لا يمكن أن تتجاوز 100%',
  path: ['value'],
}).refine(data => {
  if (data.startDate && data.endDate) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start > end) {
      return false;
    }
  }
  return true;
}, {
  message: 'تاريخ بداية الصلاحية لا يمكن أن يكون بعد تاريخ الانتهاء',
  path: ['endDate'],
});

// LMS Validation Schemas (Shared Zero-Trust Architecture)
export const lmsModuleSchema = z.object({
  courseId: z.string().trim().min(1, "معرف الدورة مطلوب"),
  title: z
    .string()
    .trim()
    .min(2, "عنوان الوحدة يجب أن يتكون من حرفين على الأقل")
    .max(200, "عنوان الوحدة طويل جداً (الحد الأقصى 200 حرف)"),
  description: z
    .string()
    .trim()
    .max(2000, "وصف الوحدة طويل جداً (الحد الأقصى 2000 حرف)")
    .optional()
    .nullable(),
  sortOrder: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v))
    .default(0),
});
export type LmsModuleInput = z.infer<typeof lmsModuleSchema>;

export const updateLmsModuleSchema = lmsModuleSchema.partial().omit({ courseId: true });
export type UpdateLmsModuleInput = z.infer<typeof updateLmsModuleSchema>;

export const lmsLessonSchema = z.object({
  moduleId: z.string().trim().min(1, "معرف الوحدة التعليمية مطلوب"),
  title: z
    .string()
    .trim()
    .min(2, "عنوان الدرس يجب أن يتكون من حرفين على الأقل")
    .max(200, "عنوان الدرس طويل جداً (الحد الأقصى 200 حرف)"),
  description: z
    .string()
    .trim()
    .max(5000, "وصف الدرس طويل جداً (الحد الأقصى 5000 حرف)")
    .optional()
    .nullable(),
  durationSeconds: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v))
    .default(0),
  sortOrder: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v))
    .default(0),
  isPreview: z.boolean().default(false),
  videoProvider: z
    .enum(["BUNNY_STREAM", "YOUTUBE", "VIMEO", "DIRECT_URL"])
    .default("BUNNY_STREAM"),
  videoLibraryId: z.string().trim().optional().nullable(),
  videoId: z.string().trim().min(1, "معرف الفيديو (Video ID) مطلوب"),
});
export type LmsLessonInput = z.infer<typeof lmsLessonSchema>;

export const updateLmsLessonSchema = lmsLessonSchema.partial().omit({ moduleId: true });
export type UpdateLmsLessonInput = z.infer<typeof updateLmsLessonSchema>;

