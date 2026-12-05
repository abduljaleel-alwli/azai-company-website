import { Router, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { authenticateToken, requireRole, AuthRequest } from "../middlewares/auth.js";
import { lmsStreamRateLimiter, lmsWebhookRateLimiter } from "../middlewares/lmsSecurity.js";
import { CurriculumController } from "../modules/lms/curriculum/curriculum.controller.js";
import { EntitlementsController } from "../modules/lms/entitlements/entitlements.controller.js";
import { SessionsController } from "../modules/lms/sessions/sessions.controller.js";
import { LmsController } from "../controllers/lms/lms.controller.js";
import certificateRoutes from "../modules/lms/certificates/certificate.routes.js";
import completionRoutes from "../modules/lms/completion/completion.routes.js";
import reviewRoutes from "../modules/lms/reviews/reviews.routes.js";
import { CertificateController } from "../modules/lms/certificates/certificate.controller.js";
import prisma from "../models/prisma.js";
import { SECURITY_CONFIG } from "../config/security.config.js";
import { userSecurityCache } from "../services/security/userSecurityCache.js";

const JWT_SECRET = SECURITY_CONFIG.JWT_SECRET;
const router = Router();

// Middleware to attach user if JWT token present (optional auth)
const optionalAuth = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return next();
  }

  jwt.verify(token, JWT_SECRET, async (err, decodedUser: any) => {
    if (!err && decodedUser?.id) {
      try {
        const liveUser = await userSecurityCache.getOrFetchUser(decodedUser.id);

        if (liveUser && liveUser.accountStatus !== "BANNED" && liveUser.accountStatus !== "SUSPENDED") {
          req.user = {
            id: decodedUser.id,
            role: liveUser.role,
            isApproved: liveUser.isApproved,
            email: liveUser.email,
          };
        }
      } catch (e) {
        // Ignore error for optional auth
      }
    }
    next();
  });
};

// ================= PUBLIC / CLIENT LMS ROUTES =================
router.get("/courses", optionalAuth, CurriculumController.getPublicCourses);
router.get("/courses/featured", optionalAuth, CurriculumController.getFeaturedCourses);
router.get("/courses/public", optionalAuth, CurriculumController.getPublicCourses);
router.get("/my-courses", authenticateToken, EntitlementsController.getUserEnrollments);
router.get("/courses/:slugOrId", optionalAuth, CurriculumController.getCourseDetails);
router.post("/enroll", authenticateToken, EntitlementsController.enrollUser);

// Security hardened video streaming token issuance & heartbeat sync
router.post("/stream/token", optionalAuth, lmsStreamRateLimiter, EntitlementsController.requestStreamToken);
router.post("/stream/heartbeat", optionalAuth, SessionsController.heartbeat);

// VaaS Webhooks
router.post("/webhooks/:provider", lmsWebhookRateLimiter, LmsController.handleWebhook);

// ================= ADMIN LMS ROUTES (DELEGATED TO SUB-MODULES) =================
router.post("/admin/courses", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.createCourse);
router.put("/admin/courses/:id", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.updateCourse);
router.delete("/admin/courses/:id", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.deleteCourse);

router.post("/admin/modules", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.createModule);
router.put("/admin/modules/:id", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.updateModule);
router.delete("/admin/modules/:id", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.deleteModule);

router.post("/admin/lessons", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.createLesson);
router.put("/admin/lessons/:id", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.updateLesson);
router.delete("/admin/lessons/:id", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CurriculumController.deleteLesson);

// Certificate & Accreditation Module Routes
router.use("/certificates", certificateRoutes);
router.use("/", completionRoutes);
router.use("/", reviewRoutes);

// Direct top-level shortcuts for legacy frontend service calls
router.get("/admin/certificates", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CertificateController.getTemplates);
router.post("/admin/certificates", authenticateToken, requireRole(["SUPER_ADMIN", "ADMIN"]), CertificateController.createTemplate);
router.get("/verify-certificate/:identifier", CertificateController.verifyCertificate);

export default router;
