import { Router } from "express";
import { AdminVaasController } from "../../controllers/admin/vaas.controller.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";

const router = Router();

// VaaS Provider Settings & Security Policies Protected by Hybrid RBAC
router.get("/configs", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.getVaasConfigs);
router.post("/configs", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.updateVaasConfig);
router.post("/test-connection", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.testConnection);
router.post("/library-name", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.fetchLibraryName);
router.post("/sync-libraries", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.syncLibraries);

// Bunny Secure Media Browser Proxy Endpoints
router.get("/bunny/libraries", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.getBunnyLibraries);
router.get("/bunny/libraries/:libraryId/videos", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.getBunnyVideos);
router.get("/bunny/libraries/:libraryId/stats", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.getBunnyLibraryStats);
router.get("/bunny/thumbnail/:libraryId/:videoId", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.proxyBunnyThumbnail);
router.post("/validate-source", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.validateVideoSource);

// Upload Delegation
router.post("/upload-token", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.requestUploadDelegationToken);

// Media Assets Library
router.get("/assets", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.getMediaAssets);
router.post("/assets", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.createMediaAsset);

// Active Streaming Sessions Management
router.get("/sessions", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.getActiveSessions);
router.post("/sessions/:sessionId/revoke", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.revokeSession);

// Webhook Audit Logs
router.get("/webhooks", requirePermission("lms:vaas:manage", "LMS"), AdminVaasController.getWebhookLogs);

export { router as vaasRouter };

