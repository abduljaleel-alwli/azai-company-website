import { Router } from 'express';
import { verifyEmailToken, resendVerificationLink } from '../../controllers/auth/verification.controller.js';
import { validateRequest } from '../../middlewares/validate.js';
import { verifyEmailSchema, resendVerificationSchema } from '../../validations/verification.schema.js';
import rateLimit from 'express-rate-limit';

const router = Router();

// Aggressive Rate Limiting against brute-force token scanning attacks
const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: { error: 'تم تجاوز عدد محاولات التفعيل المسموح بها. يرجى المحاولة لاحقاً بعد 15 دقيقة.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Aggressive Rate Limiting against email bombing & SMTP exhaustion
const resendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 3,
  message: { error: 'تم تجاوز الحد المسموح به لطلب إعادة إرسال رابط التفعيل. يرجى المحاولة لاحقاً بعد 15 دقيقة.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post(
  '/verify',
  verifyLimiter,
  validateRequest(verifyEmailSchema),
  verifyEmailToken
);

router.get(
  '/verify',
  verifyLimiter,
  verifyEmailToken
);

router.post(
  '/resend',
  resendLimiter,
  validateRequest(resendVerificationSchema),
  resendVerificationLink
);

export default router;
