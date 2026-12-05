import rateLimit from "express-rate-limit";
import { Request, Response, NextFunction } from "express";

/**
 * Strict Rate Limiter for Stream Token Request Endpoints
 * Prevents token harvesting and API scrapers
 */
export const lmsStreamRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 20, // max 20 stream token requests per 5 min per IP/User
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "تم تجاوز الحد المسموح به لطلبات البث. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.",
  },
});

/**
 * Strict Rate Limiter for Webhook Endpoints
 */
export const lmsWebhookRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many webhook requests" },
});
