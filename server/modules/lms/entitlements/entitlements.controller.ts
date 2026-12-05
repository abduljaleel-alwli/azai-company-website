import { Response } from "express";
import { AuthRequest } from "../../../middlewares/auth.js";
import { EntitlementsService } from "./entitlements.service.js";
import {
  enrollUserDTOSchema,
  manualGrantDTOSchema,
  updateStatusDTOSchema,
  extendSubscriptionDTOSchema,
  requestStreamTokenDTOSchema,
} from "./entitlements.dto.js";
import { z } from "zod";

export class EntitlementsController {
  public static async getAllEnrollments(req: AuthRequest, res: Response) {
    try {
      if (!req.user || (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN")) {
        return res.status(403).json({
          error: "غير مصرح: الوصول مقتصر على المشرفين المعتمدين ذوي صلاحية [lms:entitlements:manage]",
          code: "FORBIDDEN_SCOPE_ACCESS"
        });
      }

      const search = (req.query.search as string) || "";
      const status = (req.query.status as string) || "ALL";
      const courseId = (req.query.courseId as string) || "ALL";
      const page = parseInt((req.query.page as string) || "1", 10);
      const limit = parseInt((req.query.limit as string) || "12", 10);
      const sortBy = (req.query.sortBy as string) || "createdAt";
      const sortOrder = ((req.query.sortOrder as string) || "desc").toLowerCase() === "asc" ? "asc" : "desc";

      const data = await EntitlementsService.getAllEnrollments({
        search,
        status,
        courseId,
        page,
        limit,
        sortBy,
        sortOrder,
      });

      return res.json(data);
    } catch (err: any) {
      console.error("EntitlementsController.getAllEnrollments error:", err);
      return res.status(500).json({ error: "فشل في تحميل قائمة الاشتراكات والاستحقاقات" });
    }
  }

  public static async getUserEnrollments(req: AuthRequest, res: Response) {
    try {
      const enrollments = await EntitlementsService.getUserEnrollments(req.user!.id);
      return res.json({ enrollments });
    } catch (err: any) {
      console.error("EntitlementsController.getUserEnrollments error:", err);
      return res.status(500).json({ error: "فشل في تحميل الدورات المشترك بها" });
    }
  }

  public static async enrollUser(req: AuthRequest, res: Response) {
    return res.status(403).json({
      error: "التسجيل المباشر غير متاح. يرجى إتمام عملية الشراء من المتجر لتفعيل الاشتراك تلقائياً.",
      code: "DIRECT_ENROLLMENT_PURGED"
    });
  }

  public static async manualGrant(req: AuthRequest, res: Response) {
    try {
      const parsed = manualGrantDTOSchema.parse(req.body);
      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      const enrollment = await EntitlementsService.manualGrantAccess(
        req.user!.id,
        parsed,
        clientIp,
        userAgent
      );
      return res.json({ message: "تم منح صلاحية الوصول للدورة بنجاح وتوثيق العملية في سجلات التدقيق", enrollment });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map((i) => i.message).join(" | ") });
      }
      return res.status(400).json({ error: err.message || "فشل في منح صلاحية الوصول" });
    }
  }

  public static async updateStatus(req: AuthRequest, res: Response) {
    try {
      const parsed = updateStatusDTOSchema.parse(req.body);
      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      const updated = await EntitlementsService.updateSubscriptionStatus(
        req.user!.id,
        parsed,
        clientIp,
        userAgent
      );
      return res.json({ message: "تم تحديث حالة الاشتراك وتوثيق الإجراء بنجاح", enrollment: updated });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map((i) => i.message).join(" | ") });
      }
      return res.status(400).json({ error: err.message || "فشل في تعديل حالة الاشتراك" });
    }
  }

  public static async extendSubscription(req: AuthRequest, res: Response) {
    try {
      const parsed = extendSubscriptionDTOSchema.parse(req.body);
      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      const updated = await EntitlementsService.extendSubscription(
        req.user!.id,
        parsed,
        clientIp,
        userAgent
      );
      return res.json({ message: `تم تمديد الاشتراك بنجاح بمقدار ${parsed.days} يوماً!`, enrollment: updated });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map((i) => i.message).join(" | ") });
      }
      return res.status(400).json({ error: err.message || "فشل في تمديد فترة الاشتراك" });
    }
  }

  public static async revoke(req: AuthRequest, res: Response) {
    try {
      const { userId, courseId, reason } = req.body;
      if (!userId || !courseId) {
        return res.status(400).json({ error: "بيانات سحب الصلاحية غير مكتملة" });
      }
      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      await EntitlementsService.revokeAccess(req.user!.id, userId, courseId, reason, clientIp, userAgent);
      return res.json({ message: "تم إلغاء وسحب صلاحية الاشتراك بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في إلغاء الاشتراك" });
    }
  }

  public static async syncExpiredEntitlements(req: AuthRequest, res: Response) {
    try {
      const result = await EntitlementsService.syncExpiredEntitlements();
      return res.json({ message: "تمت مزامنة الاشتراكات وتحديث المنتهية منها بنجاح", ...result });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل إجراء مزامنة الاشتراكات" });
    }
  }

  public static async getAuditHistory(req: AuthRequest, res: Response) {
    try {
      const logs = await EntitlementsService.getAuditHistory();
      return res.json({ logs });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في تحميل سجلات تدقيق الاستحقاقات" });
    }
  }

  public static async requestStreamToken(req: AuthRequest, res: Response) {
    try {
      const parsed = requestStreamTokenDTOSchema.parse(req.body);
      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      const tokenPayload = await EntitlementsService.generateSecureStreamToken(
        req.user?.id || null,
        parsed.lessonId,
        clientIp,
        userAgent,
        parsed.deviceFingerprint,
        req.user?.email || null,
        req.user?.role || "GUEST"
      );

      if (!tokenPayload.allowed) {
        const statusCode = req.user ? 403 : 401;
        return res.status(statusCode).json(tokenPayload);
      }

      return res.json(tokenPayload);
    } catch (err: any) {
      const statusCode = req.user ? 403 : 401;
      return res.status(statusCode).json({ allowed: false, error: err.message || "فشل إصدار توكن المشاهدة" });
    }
  }
}

