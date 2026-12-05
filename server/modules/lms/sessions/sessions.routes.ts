import { Router } from "express";
import { SessionsController } from "./sessions.controller.js";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";

export const sessionsSubRouter = Router();

sessionsSubRouter.get("/active", requirePermission("lms:sessions:revoke", "LMS"), SessionsController.getActiveSessions);
sessionsSubRouter.post("/:sessionId/revoke", requirePermission("lms:sessions:revoke", "LMS"), SessionsController.revokeSession);
sessionsSubRouter.post("/user/:userId/revoke-all", requirePermission("lms:sessions:revoke", "LMS"), SessionsController.revokeAllUserSessions);

sessionsSubRouter.get("/device-limits", requirePermission("lms:sessions:revoke", "LMS"), SessionsController.getDeviceLimits);
sessionsSubRouter.put("/device-limits", requirePermission("lms:sessions:revoke", "LMS"), SessionsController.updateDeviceLimits);

sessionsSubRouter.get("/revocations", requirePermission("lms:sessions:revoke", "LMS"), SessionsController.getRevocationHistory);
sessionsSubRouter.get("/ip-alerts", requirePermission("lms:sessions:revoke", "LMS"), SessionsController.getIpShiftAlerts);

sessionsSubRouter.post("/heartbeat", SessionsController.heartbeat);
