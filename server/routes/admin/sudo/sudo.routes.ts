import { Router } from "express";
import { verifySudoSession } from "../../../controllers/admin/sudo/sudo.controller.js";
import { authenticateToken, requireRole } from "../../../middlewares/auth.js";
import rateLimit from "express-rate-limit";

export const sudoRouter = Router();

// Protect the verify route with per-user rate limiting
const sudoRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  message: { error: "لقد تجاوزت الحد المسموح به للمحاولات. يرجى المحاولة لاحقاً." },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req: any) => (req.user?.id ? `sudo_${req.user.id}` : (req.ip || "127.0.0.1")),
});

sudoRouter.post(
  "/verify",
  authenticateToken,
  requireRole(['SUPER_ADMIN', 'ADMIN']),
  sudoRateLimiter,
  verifySudoSession
);
