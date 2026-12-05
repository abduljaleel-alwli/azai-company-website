import { Response } from "express";
import { z } from "zod";
import { AuthRequest } from "../../../middlewares/auth.js";
import { SessionsService } from "./sessions.service.js";
import {
  activeSessionsQuerySchema,
  deviceLimitsQuerySchema,
  ipAlertsQuerySchema,
  revocationHistoryQuerySchema,
  sanitizeIpShiftAlert,
  sanitizeSessionRevocationLog,
} from "./sessions.dto.js";

export class SessionsController {
  public static async getActiveSessions(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: "غير مصرح: يرجى تسجيل الدخول للوصول إلى نظام إدارة الجلسات",
          code: "UNAUTHORIZED_NO_USER",
        });
      }

      if (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") {
        return res.status(403).json({
          error: "عفواً، لا تملك الصلاحيات المتقدمة لعرض وإدارة جلسات الاتصال والبث النشطة",
          code: "FORBIDDEN_SESSIONS_ACCESS",
        });
      }

      const parseResult = activeSessionsQuerySchema.safeParse(req.query);
      if (!parseResult.success) {
        return res.status(400).json({
          error: "معاملات البحث والتجزئة المرسلة غير صالحة",
          details: parseResult.error.format(),
        });
      }

      const queryDTO = parseResult.data;
      const userScope = {
        userId: req.user.id,
        role: req.user.role,
      };

      const result = await SessionsService.getActiveSessions(queryDTO, userScope);
      return res.json(result);
    } catch (err: any) {
      console.error("SessionsController.getActiveSessions error:", err);
      return res.status(500).json({ error: "فشل في تحميل جلسات البث والمستخدمين النشطة" });
    }
  }

  public static async revokeSession(req: AuthRequest, res: Response) {
    try {
      const { sessionId } = req.params;
      const adminName = (req.user as any)?.name || (req.user as any)?.email || "المشرف (Admin)";
      const clientIp = ((req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Admin Console";

      await SessionsService.revokeSession(sessionId, req.body?.reason || "إنهاء يدوياً من لوحة الإدارة", {
        revokedBy: `الإدارة: ${adminName}`,
        ipAddress: clientIp,
        userAgent,
      });

      return res.json({ message: "تم إنهاء الجلسة وإلغاء التصريح بنجاح وتوثيق العملية أمنياً!" });
    } catch (err: any) {
      console.error("SessionsController.revokeSession error:", err);
      return res.status(500).json({ error: err.message || "فشل في إنهاء الجلسة" });
    }
  }

  public static async revokeAllUserSessions(req: AuthRequest, res: Response) {
    try {
      const { userId } = req.params;
      const adminName = (req.user as any)?.name || (req.user as any)?.email || "المشرف (Admin)";
      const clientIp = ((req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Admin Console";

      const result = await SessionsService.revokeAllUserSessions(userId, req.body?.reason || "حظر شامل وإنهاء لكافة الجلسات", {
        revokedBy: `الإدارة: ${adminName}`,
        ipAddress: clientIp,
        userAgent,
      });

      return res.json({
        message: "تم إنهاء كافة جلسات الاتصال والبث النشطة للمستخدم بنجاح وتوثيق العملية في سجل التدقيق الجنائي!",
        ...result,
      });
    } catch (err: any) {
      console.error("SessionsController.revokeAllUserSessions error:", err);
      return res.status(500).json({ error: err.message || "فشل في إنهاء جلسات المستخدم" });
    }
  }

  public static async getDeviceLimits(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "غير مصرح: يرجى تسجيل الدخول للوصول إلى هذا النظام" });
      }

      // Hybrid RBAC Security check
      if (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") {
        return res.status(403).json({
          error: "عفواً، لا تملك الصلاحيات المتقدمة لإدارة وسياسات حدود الأجهزة المتزامنة",
          code: "FORBIDDEN_DEVICE_LIMITS_ACCESS",
        });
      }

      // Role & Scope Context
      const userScope = {
        userId: req.user.id,
        role: req.user.role,
      };

      const result = await SessionsService.getDeviceLimits({}, userScope);
      return res.json(result);
    } catch (err: any) {
      console.error("SessionsController.getDeviceLimits error:", err);
      return res.status(500).json({ error: "فشل في تحميل سياسات وحدود الأجهزة المتزامنة" });
    }
  }

  public static async updateDeviceLimits(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "غير مصرح: يرجى تسجيل الدخول للوصول إلى هذا النظام" });
      }

      // Hybrid RBAC Security check
      if (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") {
        return res.status(403).json({
          error: "عفواً، لا تملك الصلاحيات المتقدمة لتعديل سياسات وحدود الأجهزة",
          code: "FORBIDDEN_DEVICE_LIMITS_WRITE",
        });
      }

      const policySchema = z.object({
        maxConcurrentWebSessions: z.coerce.number().int().min(1).max(20).optional(),
        maxConcurrentStreamSessions: z.coerce.number().int().min(1).max(10).optional(),
        actionOnExceed: z.enum(["EVICT_OLDEST", "BLOCK_NEW"]).optional(),
        enforceDeviceFingerprint: z.boolean().optional(),
        strictIpShiftCheck: z.boolean().optional(),
      });

      const parsedPolicy = policySchema.safeParse(req.body);
      if (!parsedPolicy.success) {
        return res.status(400).json({
          error: "معاملات سياسة الأجهزة غير صالحة",
          details: parsedPolicy.error.format(),
        });
      }

      const updated = await SessionsService.updateDeviceLimits(parsedPolicy.data);
      return res.json({ message: "تم تحديث سياسة حدود الأجهزة بنجاح", policy: updated });
    } catch (err: any) {
      console.error("SessionsController.updateDeviceLimits error:", err);
      return res.status(500).json({ error: "فشل في تحديث سياسة الأجهزة" });
    }
  }

  public static async getRevocationHistory(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "غير مصرح: يرجى تسجيل الدخول للوصول إلى هذا النظام" });
      }

      if (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") {
        return res.status(403).json({
          error: "عفواً، لا تملك الصلاحيات الكافية للوصول إلى سجل إلغاء الجلسات الجنائي",
          code: "FORBIDDEN_REVOCATION_LOGS_ACCESS",
        });
      }

      const parseResult = revocationHistoryQuerySchema.safeParse(req.query);
      if (!parseResult.success) {
        return res.status(400).json({
          error: "المعاملات المرسلة غير صالحة",
          details: parseResult.error.format(),
        });
      }

      const queryDTO = parseResult.data;
      const result = await SessionsService.getRevocationHistory(queryDTO);
      const sanitizedLogs = (result.revocations || []).map(sanitizeSessionRevocationLog);

      return res.json({
        revocations: sanitizedLogs,
        pagination: result.pagination,
        kpis: result.kpis,
      });
    } catch (err: any) {
      console.error("SessionsController.getRevocationHistory error:", err);
      return res.status(500).json({ error: "فشل في تحميل وتنفيذ فلترة سجل إلغاء الجلسات" });
    }
  }

  public static async getIpShiftAlerts(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "غير مصرح: يرجى تسجيل الدخول للوصول إلى هذا النظام" });
      }

      if (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") {
        return res.status(403).json({
          error: "عفواً، لا تملك الصلاحيات الكافية للوصول إلى تنبيهات IP الجغرافية",
          code: "FORBIDDEN_IP_ALERTS_ACCESS",
        });
      }

      const parseResult = ipAlertsQuerySchema.safeParse(req.query);
      if (!parseResult.success) {
        return res.status(400).json({
          error: "المعاملات المرسلة غير صالحة",
          details: parseResult.error.format(),
        });
      }

      const queryDTO = parseResult.data;
      const userScope = {
        userId: (req.user as any).scopeUserId,
        allowedCountries: (req.user as any).allowedCountries,
      };

      const result = await SessionsService.getIpShiftAlerts(queryDTO, userScope);
      const sanitizedAlerts = (result.alerts || []).map(sanitizeIpShiftAlert);

      return res.json({
        alerts: sanitizedAlerts,
        pagination: result.pagination,
        kpis: result.kpis,
      });
    } catch (err: any) {
      console.error("SessionsController.getIpShiftAlerts error:", err);
      return res.status(500).json({ error: "فشل في تحميل وتنفيذ فلترة تنبيهات IP الجغرافية" });
    }
  }

  public static async heartbeat(req: AuthRequest, res: Response) {
    try {
      const { sessionToken } = req.body;
      const clientIp = ((req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      const result = await SessionsService.processHeartbeat(sessionToken, clientIp, userAgent);

      if (!result.valid) {
        return res.status(401).json({
          error: result.reason || "جلسة غير صالحة",
          sessionRevoked: true,
        });
      }

      return res.json({ status: "OK", timestamp: new Date().toISOString() });
    } catch (err: any) {
      return res.status(500).json({ error: "Heartbeat failed" });
    }
  }
}
