import { Router } from "express";
import { EntitlementsController } from "./entitlements.controller.js";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";

export const entitlementsSubRouter = Router();

// Student / Client routes
entitlementsSubRouter.get("/my-courses", EntitlementsController.getUserEnrollments);
entitlementsSubRouter.post("/enroll", EntitlementsController.enrollUser);
entitlementsSubRouter.post("/stream-token", EntitlementsController.requestStreamToken);

// Admin / Entitlement management routes
entitlementsSubRouter.get("/all", requirePermission("lms:entitlements:manage", "LMS"), EntitlementsController.getAllEnrollments);
entitlementsSubRouter.post("/grant", requirePermission("lms:entitlements:manage", "LMS"), EntitlementsController.manualGrant);
entitlementsSubRouter.post("/update-status", requirePermission("lms:entitlements:manage", "LMS"), EntitlementsController.updateStatus);
entitlementsSubRouter.post("/extend", requirePermission("lms:entitlements:manage", "LMS"), EntitlementsController.extendSubscription);
entitlementsSubRouter.post("/revoke", requirePermission("lms:entitlements:manage", "LMS"), EntitlementsController.revoke);
entitlementsSubRouter.post("/sync-expired", requirePermission("lms:entitlements:manage", "LMS"), EntitlementsController.syncExpiredEntitlements);
entitlementsSubRouter.get("/audit-logs", requirePermission("lms:entitlements:manage", "LMS"), EntitlementsController.getAuditHistory);

