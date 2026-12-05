import { Router } from "express";
import { authenticateToken, requireRole } from "../../../middlewares/auth.js";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";
import { CourseReviewsController } from "./reviews.controller.js";

const router = Router();

// Public route to view course reviews & rating summaries
router.get("/courses/:courseId/reviews", CourseReviewsController.getPublicReviews);

// Admin Moderation & Analytics Routes Protected by Hybrid RBAC
router.get(
  "/admin/reviews",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.getAdminReviews
);

router.get(
  "/admin/reviews/analytics",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.getAnalytics
);

router.get(
  "/admin/reviews/settings",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.getSettings
);

router.put(
  "/admin/reviews/settings",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.updateSettings
);

router.put(
  "/admin/reviews/:id/status",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.updateModerationStatus
);

router.put(
  "/admin/reviews/:id/featured",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.toggleFeatured
);

router.post(
  "/admin/reviews/:id/response",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.postOfficialResponse
);

router.delete(
  "/admin/reviews/:id/response",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.deleteOfficialResponse
);

router.delete(
  "/admin/reviews/:id",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:reviews:manage", "LMS"),
  CourseReviewsController.deleteReview
);

export default router;
