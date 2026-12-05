import { Router } from "express";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";
import { router as usersRouter } from "../users.routes.js";
import { settingsRouter } from "../settings/index.js";
import { router as activityRouter } from "../activity/activity.routes.js";
import { router as messagesRouter } from "../messages.routes.js";
import { router as portfolioRouter } from "../portfolio.routes.js";
import { router as profileRouter } from "../profile.routes.js";
import { router as uploadRouter } from "../upload.routes.js";
import { sudoRouter } from "../sudo/sudo.routes.js";

export const systemDomainRouter = Router();

// Domain 3: Core Platform & Global System Routes
systemDomainRouter.use("/users", requirePermission("system:users:manage", "SYSTEM"), usersRouter);
systemDomainRouter.use("/settings", requirePermission("system:config:write", "SYSTEM"), settingsRouter);
systemDomainRouter.use("/activity", requirePermission("system:logs:read", "SYSTEM"), activityRouter);
systemDomainRouter.use("/messages", requirePermission("system:users:manage", "SYSTEM"), messagesRouter);
systemDomainRouter.use("/portfolio", requirePermission("system:config:write", "SYSTEM"), portfolioRouter);
systemDomainRouter.use("/profile", requirePermission("system:users:manage", "SYSTEM"), profileRouter);
systemDomainRouter.use("/upload", requirePermission("system:infra:manage", "SYSTEM"), uploadRouter);
systemDomainRouter.use("/sudo", requirePermission("system:rbac:manage", "SYSTEM"), sudoRouter);

// Domain 3 System Health Endpoint
systemDomainRouter.get("/health", requirePermission("system:logs:read", "SYSTEM"), (req, res) => {
  res.json({
    status: "OPTIMAL",
    domain: "Global Platform Settings & Core System",
    uptimeSeconds: Math.floor(process.uptime()),
    memoryUsageMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    timestamp: new Date().toISOString(),
  });
});
