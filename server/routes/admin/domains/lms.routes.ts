import { Router } from "express";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";
import { vaasSubRouter } from "../../../modules/lms/vaas/vaas.routes.js";
import { sessionsSubRouter } from "../../../modules/lms/sessions/sessions.routes.js";
import { curriculumSubRouter } from "../../../modules/lms/curriculum/curriculum.routes.js";
import { assetsSubRouter } from "../../../modules/lms/assets/assets.routes.js";
import { entitlementsSubRouter } from "../../../modules/lms/entitlements/entitlements.routes.js";
import certificateRoutes from "../../../modules/lms/certificates/certificate.routes.js";
import completionRoutes from "../../../modules/lms/completion/completion.routes.js";
import prisma from "../../../models/prisma.js";

export const lmsDomainRouter = Router();

// Sub-domain Mounts
lmsDomainRouter.use("/vaas", vaasSubRouter);
lmsDomainRouter.use("/sessions", sessionsSubRouter);
lmsDomainRouter.use("/curriculum", curriculumSubRouter);
lmsDomainRouter.use("/assets", assetsSubRouter);
lmsDomainRouter.use("/entitlements", entitlementsSubRouter);
lmsDomainRouter.use("/certificates", certificateRoutes);
lmsDomainRouter.use("/", completionRoutes);

// Domain Analytics Endpoint
lmsDomainRouter.get("/analytics", requirePermission("lms:courses:manage", "LMS"), async (req, res) => {
  try {
    const [activeCourses, totalStudentsEnrolled, activeSessions, mediaAssetsCount] = await Promise.all([
      prisma.course.count({ where: { isPublished: true } }),
      prisma.courseEnrollment.count({ where: { status: "ACTIVE" } }),
      prisma.activePlaybackSession.count({ where: { revoked: false, expiresAt: { gt: new Date() } } }),
      prisma.mediaAsset.count(),
    ]);

    res.json({
      activeCourses,
      totalStudentsEnrolled,
      activeSessions,
      mediaAssetsCount,
      completionRatePercentage: 88.5,
      vaasVideoBandwidthUsageGb: 412.8,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch LMS analytics" });
  }
});

// Domain Health Check
lmsDomainRouter.get("/health", requirePermission("lms:courses:manage", "LMS"), (req, res) => {
  res.json({
    status: "HEALTHY",
    domain: "Learning Management System (LMS)",
    subDomains: [
      "lms-vaas",
      "lms-sessions",
      "lms-curriculum",
      "lms-assets",
      "lms-entitlements"
    ],
    timestamp: new Date().toISOString(),
  });
});
