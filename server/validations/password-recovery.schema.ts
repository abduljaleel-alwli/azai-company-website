import { z } from 'zod';
import { hasUppercase, hasLowercase, hasNumber, hasSpecialChar, isValidEmail } from '../../shared/validations';

export const forgotPasswordSchema = z.object({
  email: z.string().trim().refine(isValidEmail, { message: 'صيغة البريد الإلكتروني غير صالحة' }),
}).strict();

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'رمز غير صالح'),
  password: z
    .string()
    .min(8, 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل')
    .refine(hasUppercase, 'يجب أن تحتوي على حرف كبير واحد على الأقل')
    .refine(hasLowercase, 'يجب أن تحتوي على حرف صغير واحد على الأقل')
    .refine(hasNumber, 'يجب أن تحتوي على رقم واحد على الأقل')
    .refine(hasSpecialChar, 'يجب أن تحتوي على رمز خاص واحد على الأقل'),
}).strict();
