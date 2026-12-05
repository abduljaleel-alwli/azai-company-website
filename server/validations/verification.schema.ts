import { z } from 'zod';
import { isValidEmail } from '../../shared/validations';

export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, 'رمز التفعيل مطلوب')
    .max(256, 'رمز التفعيل غير صالح'),
}).strict();

export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'البريد الإلكتروني مطلوب')
    .refine(isValidEmail, { message: 'يرجى إدخال بريد إلكتروني صحيح' }),
}).strict();

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
