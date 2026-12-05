import { Response } from "express";
import { AuthRequest } from "../../../middlewares/auth.js";
import { CourseReviewsService } from "./reviews.service.js";
import prisma from "../../../models/prisma.js";
import {
  UpdateModerationStatusSchema,
  OfficialResponseSchema,
  ToggleFeaturedSchema,
  UpdateReviewSettingsSchema,
  GetAdminReviewsQuerySchema,
} from "./reviews.dto.js";

export class CourseReviewsController {
  /**
   * Public: Get approved reviews and rating stats for a course
   */
  public static async getPublicReviews(req: AuthRequest, res: Response) {
    try {
      const { courseId } = req.params;
      if (!courseId) {
        return res.status(400).json({ error: "معرف الدورة التدريبية مطلوب" });
      }

      const data = await CourseReviewsService.getPublicCourseReviews(courseId);
      return res.json(data);
    } catch (err: any) {
      console.error("CourseReviewsController.getPublicReviews error:", err);
      return res.status(500).json({ error: err.message || "فشل في جلب تقييمات الدورة" });
    }
  }

  /**
   * Admin: List all course reviews with matrix filters, RBAC scope isolation & server pagination
   */
  public static async getAdminReviews(req: AuthRequest, res: Response) {
    try {
      const validation = GetAdminReviewsQuerySchema.safeParse(req.query);
      if (!validation.success) {
        return res.status(400).json({ error: validation.error.issues[0]?.message || "معاملات الاستعلام غير صالحة" });
      }

      const q = validation.data;

      // Evaluate boolean query flags safely
      let hasResp: boolean | undefined = undefined;
      if (q.hasOfficialResponse !== undefined) {
        if (typeof q.hasOfficialResponse === "boolean") hasResp = q.hasOfficialResponse;
        else if (q.hasOfficialResponse === "true" || q.hasOfficialResponse === "YES") hasResp = true;
        else if (q.hasOfficialResponse === "false" || q.hasOfficialResponse === "NO") hasResp = false;
      }

      let isFeat: boolean | undefined = undefined;
      if (q.isFeatured !== undefined) {
        if (typeof q.isFeatured === "boolean") isFeat = q.isFeatured;
        else if (q.isFeatured === "true") isFeat = true;
        else if (q.isFeatured === "false") isFeat = false;
      }

      const userScope = req.user ? { id: req.user.id, role: req.user.role } : undefined;

      const data = await CourseReviewsService.getAllReviewsForAdmin(
        {
          courseId: q.courseId,
          search: q.search,
          moderationStatus: q.moderationStatus,
          rating: q.rating,
          hasOfficialResponse: hasResp,
          isFeatured: isFeat,
          page: q.page,
          limit: q.limit,
          sortBy: q.sortBy,
          sortOrder: q.sortOrder,
          startDate: q.startDate,
          endDate: q.endDate,
        },
        userScope
      );

      return res.json(data);
    } catch (err: any) {
      console.error("CourseReviewsController.getAdminReviews error:", err);
      return res.status(500).json({ error: err.message || "فشل في جلب لوحة تقييمات الإدارة" });
    }
  }

  /**
   * Admin: Real-Time Analytics & KPI Summary
   */
  public static async getAnalytics(req: AuthRequest, res: Response) {
    try {
      const { courseId } = req.query;
      const userScope = req.user ? { id: req.user.id, role: req.user.role } : undefined;
      const data = await CourseReviewsService.getAnalyticsAndKPIs(
        courseId ? String(courseId) : undefined,
        userScope
      );
      return res.json(data);
    } catch (err: any) {
      console.error("CourseReviewsController.getAnalytics error:", err);
      return res.status(500).json({ error: err.message || "فشل في جلب التحليلات الإحصائية للتقييمات" });
    }
  }

  /**
   * Admin: Update moderation status (Approve, Reject, Flag Spam, Archive)
   */
  public static async updateModerationStatus(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const validation = UpdateModerationStatusSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: validation.error.issues[0]?.message || "بيانات غير صالحة" });
      }

      const { status, reason, adminNotes } = validation.data;
      let adminName = "إدارة الأكاديمية";
      if (req.user?.id) {
        const u = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true } });
        if (u?.name) adminName = u.name;
      }

      const adminUser = req.user ? { id: req.user.id, name: adminName } : undefined;

      const updated = await CourseReviewsService.updateModerationStatus(
        id,
        status,
        reason,
        adminNotes,
        adminUser
      );

      return res.json({
        message: "تم تحديث حالة مراجعة التقييم بنجاح",
        review: updated,
      });
    } catch (err: any) {
      console.error("CourseReviewsController.updateModerationStatus error:", err);
      return res.status(500).json({ error: err.message || "فشل في تغيير حالة الاعتماد" });
    }
  }

  /**
   * Admin: Toggle Featured status
   */
  public static async toggleFeatured(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const validation = ToggleFeaturedSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: validation.error.issues[0]?.message || "بيانات غير صالحة" });
      }

      const updated = await CourseReviewsService.toggleFeatured(id, validation.data.isFeatured);
      return res.json({
        message: validation.data.isFeatured
          ? "تم تثبيت التقييم كـ تقييم مميز"
          : "تم إلغاء تثبيت التقييم المميز",
        review: updated,
      });
    } catch (err: any) {
      console.error("CourseReviewsController.toggleFeatured error:", err);
      return res.status(500).json({ error: err.message || "فشل في تغيير حالة التثبيت المميز" });
    }
  }

  /**
   * Admin / Instructor: Add or edit official response
   */
  public static async postOfficialResponse(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const validation = OfficialResponseSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: validation.error.issues[0]?.message || "بيانات غير صالحة" });
      }

      let adminName = "إدارة الأكاديمية";
      if (req.user?.id) {
        const u = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true } });
        if (u?.name) adminName = u.name;
      }

      const responderUser = {
        name: adminName,
        role: req.user?.role || "SUPER_ADMIN",
      };

      const updated = await CourseReviewsService.addOfficialResponse(
        id,
        validation.data.response,
        responderUser
      );

      return res.json({
        message: "تم نشر الرد الرسمي بنجاح",
        review: updated,
      });
    } catch (err: any) {
      console.error("CourseReviewsController.postOfficialResponse error:", err);
      return res.status(500).json({ error: err.message || "فشل في إضافة الرد الرسمي" });
    }
  }

  /**
   * Admin / Instructor: Delete official response
   */
  public static async deleteOfficialResponse(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const updated = await CourseReviewsService.deleteOfficialResponse(id);
      return res.json({
        message: "تم حذف الرد الرسمي بنجاح",
        review: updated,
      });
    } catch (err: any) {
      console.error("CourseReviewsController.deleteOfficialResponse error:", err);
      return res.status(500).json({ error: err.message || "فشل في حذف الرد الرسمي" });
    }
  }

  /**
   * Admin: Delete a review entry
   */
  public static async deleteReview(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const adminUser = req.user ? { id: req.user.id } : undefined;
      await CourseReviewsService.deleteReview(id, adminUser);
      return res.json({ message: "تم حذف التقييم نهائياً بنجاح" });
    } catch (err: any) {
      console.error("CourseReviewsController.deleteReview error:", err);
      return res.status(500).json({ error: err.message || "فشل في حذف التقييم" });
    }
  }

  /**
   * Admin: Get global review settings
   */
  public static async getSettings(req: AuthRequest, res: Response) {
    try {
      const settings = await CourseReviewsService.getGlobalSettings();
      return res.json(settings);
    } catch (err: any) {
      console.error("CourseReviewsController.getSettings error:", err);
      return res.status(500).json({ error: err.message || "فشل في جلب إعدادات التقييمات" });
    }
  }

  /**
   * Admin: Update global review settings
   */
  public static async updateSettings(req: AuthRequest, res: Response) {
    try {
      const validation = UpdateReviewSettingsSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: validation.error.issues[0]?.message || "بيانات غير صالحة" });
      }

      const settings = await CourseReviewsService.updateGlobalSettings(validation.data);
      return res.json({
        message: "تم حفظ وتطبيق قواعد وإعدادات التقييمات بنجاح",
        settings,
      });
    } catch (err: any) {
      console.error("CourseReviewsController.updateSettings error:", err);
      return res.status(500).json({ error: err.message || "فشل في تحديث إعدادات التقييمات" });
    }
  }
}
