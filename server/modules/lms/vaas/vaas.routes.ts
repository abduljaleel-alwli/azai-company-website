import { Router } from "express";
import { VaasController } from "./vaas.controller.js";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";

export const vaasSubRouter = Router();

vaasSubRouter.get("/configs", requirePermission("lms:vaas:manage", "LMS"), VaasController.getVaasConfigs);
vaasSubRouter.post("/configs", requirePermission("lms:vaas:manage", "LMS"), VaasController.updateVaasConfig);
vaasSubRouter.post("/upload-token", requirePermission("lms:vaas:manage", "LMS"), VaasController.requestUploadDelegationToken);
vaasSubRouter.post("/test-connection", requirePermission("lms:vaas:manage", "LMS"), VaasController.testConnection);
vaasSubRouter.post("/library-name", requirePermission("lms:vaas:manage", "LMS"), VaasController.fetchLibraryName);
vaasSubRouter.post("/sync-libraries", requirePermission("lms:vaas:manage", "LMS"), VaasController.syncLibraries);
vaasSubRouter.get("/bunny/libraries", requirePermission("lms:vaas:manage", "LMS"), VaasController.getBunnyLibraries);
vaasSubRouter.get("/bunny/libraries/:libraryId/videos", requirePermission("lms:vaas:manage", "LMS"), VaasController.getBunnyVideos);
vaasSubRouter.get("/bunny/libraries/:libraryId/stats", requirePermission("lms:vaas:manage", "LMS"), VaasController.getBunnyLibraryStats);
vaasSubRouter.post("/validate-source", requirePermission("lms:vaas:manage", "LMS"), VaasController.validateVideoSource);
