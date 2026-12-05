import { Router, Response } from "express";
import { AuthRequest, requireRole } from "../../middlewares/auth.js";
import { purgeAllSystemCaches } from "../../services/cacheManager.js";
import { DomainAuditService } from "../../services/security/audit.service.js";

export const cacheRouter = Router();

// Admins can purge all system caches
cacheRouter.post("/clear-all", requireRole(["SUPER_ADMIN", "ADMIN"]), async (req: AuthRequest, res: Response) => {
  try {
    const ipAddress = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "0.0.0.0";
    const userAgent = req.headers["user-agent"] || "Unknown";
    const userId = req.user?.id || "unknown";

    const result = await purgeAllSystemCaches();

    await DomainAuditService.logAction({
      userId,
      domain: "SYSTEM",
      action: "PURGE_ALL_GLOBAL_CACHES",
      resource: "/api/admin/cache/clear-all",
      ipAddress,
      userAgent,
      status: "SUCCESS",
      metadata: {
        clearedCaches: result.cleared,
        timestamp: result.timestamp
      }
    });

    return res.json({
      success: true,
      message: "تم تفريغ وحذف التخزين المؤقت (Caching) بالكامل للنظام بنجاح",
      clearedCaches: result.cleared,
      timestamp: result.timestamp
    });
  } catch (error: any) {
    console.error("Error clearing all caches:", error);
    return res.status(500).json({
      error: "فشل في مسح التخزين المؤقت بالكامل",
      details: error.message
    });
  }
});
