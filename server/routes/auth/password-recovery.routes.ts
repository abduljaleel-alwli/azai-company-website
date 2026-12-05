import { Router } from 'express';
import { forgotPassword, resetPassword } from '../../controllers/auth/password-recovery.controller.js';
import { validateRequest } from '../../middlewares/validate.js';
import { forgotPasswordSchema, resetPasswordSchema } from '../../validations/password-recovery.schema.js';
import rateLimit from 'express-rate-limit';

const router = Router();

// Strict rate limiting for the forgot password endpoint
// Maximum 3 requests per 15 minutes per IP
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: { error: 'تم تجاوز الحد المسموح به من الطلبات. يرجى المحاولة لاحقاً بعد 15 دقيقة.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiting for the reset password endpoint
// Maximum 5 requests per 15 minutes per IP
const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'تم تجاوز الحد المسموح به من الطلبات. يرجى المحاولة لاحقاً بعد 15 دقيقة.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  validateRequest(forgotPasswordSchema),
  forgotPassword
);

router.post(
  '/reset-password',
  resetPasswordLimiter,
  validateRequest(resetPasswordSchema),
  resetPassword
);

export default router;
