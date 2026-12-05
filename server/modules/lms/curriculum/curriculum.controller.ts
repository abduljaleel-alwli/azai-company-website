import { Response } from "express";
import { AuthRequest } from "../../../middlewares/auth.js";
import { CurriculumService } from "./curriculum.service.js";
import { clearSeoCache } from "../../../services/seo.service.js";
import { clearSsrCache } from "../../../services/ssr.service.js";
import {
  createCourseDTOSchema,
  updateCourseDTOSchema,
  createModuleDTOSchema,
  updateModuleDTOSchema,
  createLessonDTOSchema,
  updateLessonDTOSchema,
  createTrackDTOSchema,
  addCourseToTrackDTOSchema,
  sanitizeCourseSummaryResource,
  sanitizeCourseDetailResource,
  sanitizeModuleResource,
  sanitizeLessonResource,
} from "./curriculum.dto.js";
import { z } from "zod";

export class CurriculumController {
  public static async getPublicCourses(req: AuthRequest, res: Response) {
    try {
      if (req.user && (req.user.accountStatus === "BANNED" || req.user.accountStatus === "SUSPENDED")) {
        return res.status(403).json({ error: "تم إيقاف أو حظر حسابك. لا يمكن الوصول إلى خدمات الأكاديمية." });
      }

      const search = (req.query.search as string) || "";
      const levelFilter = (req.query.levelFilter as string) || (req.query.level as string) || "ALL";
      const enrollmentFilter = (req.query.enrollmentFilter as string) || (req.query.enrollment as string) || "ALL";
      const certificateOnly =
        req.query.certificateOnly === "true" ||
        req.query.certificateOnly === "1" ||
        req.query.isCertificateEnabled === "true";
      
      const minPriceRaw = req.query.minPrice;
      const maxPriceRaw = req.query.maxPrice;
      const minPrice = minPriceRaw !== undefined && minPriceRaw !== "" ? Number(minPriceRaw) : undefined;
      const maxPrice = maxPriceRaw !== undefined && maxPriceRaw !== "" ? Number(maxPriceRaw) : undefined;

      const isFeatured =
        req.query.isFeatured === "true" || req.query.isFeatured === "1" || req.query.featured === "true"
          ? true
          : req.query.isFeatured === "false" || req.query.isFeatured === "0"
          ? false
          : undefined;

      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.max(1, Math.min(100, Number(req.query.limit) || Number(req.query.pageSize) || 9));
      const sortBy = (req.query.sortBy as string) || "createdAt";
      const sortOrder = (req.query.sortOrder as string) === "asc" ? "asc" : "desc";

      const result = await CurriculumService.getPublicCourses({
        search,
        levelFilter,
        enrollmentFilter,
        certificateOnly,
        minPrice,
        maxPrice,
        isFeatured,
        page,
        limit,
        sortBy,
        sortOrder,
        userId: req.user?.id,
      });

      return res.json({
        courses: result.courses.map(sanitizeCourseSummaryResource),
        pagination: result.pagination,
      });
    } catch (err: any) {
      console.error("CurriculumController.getPublicCourses error:", err);
      return res.status(500).json({ error: "فشل في تحميل الدورات التدريبية" });
    }
  }

  public static async getCourses(req: AuthRequest, res: Response) {
    try {
      if (req.user && (req.user.accountStatus === "BANNED" || req.user.accountStatus === "SUSPENDED")) {
        return res.status(403).json({ error: "تم إيقاف أو حظر حسابك. لا يمكن الوصول إلى خدمات الأكاديمية." });
      }

      const isUserAdmin = req.user?.role === "SUPER_ADMIN" || req.user?.role === "ADMIN";
      const search = (req.query.search as string) || "";
      const statusFilter = (req.query.statusFilter as string) || (req.query.status as string) || "ALL";
      const levelFilter = (req.query.levelFilter as string) || (req.query.level as string) || "ALL";
      const enrollmentFilter = (req.query.enrollmentFilter as string) || (req.query.enrollment as string) || "ALL";
      const certificateOnly =
        req.query.certificateOnly === "true" ||
        req.query.certificateOnly === "1" ||
        req.query.isCertificateEnabled === "true";

      const isFeatured =
        req.query.isFeatured === "true" || req.query.isFeatured === "1" || req.query.featured === "true"
          ? true
          : req.query.isFeatured === "false" || req.query.isFeatured === "0"
          ? false
          : undefined;

      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.max(1, Math.min(100, Number(req.query.limit) || Number(req.query.pageSize) || 10));
      const sortBy = (req.query.sortBy as string) || "createdAt";
      const sortOrder = (req.query.sortOrder as string) === "asc" ? "asc" : "desc";

      const result = await CurriculumService.getCourses({
        isUserAdmin,
        userId: req.user?.id,
        search,
        statusFilter,
        levelFilter,
        enrollmentFilter,
        certificateOnly,
        isFeatured,
        page,
        limit,
        sortBy,
        sortOrder,
      });

      return res.json({
        courses: result.courses.map(sanitizeCourseSummaryResource),
        pagination: result.pagination,
        stats: result.stats,
      });
    } catch (err: any) {
      console.error("CurriculumController.getCourses error:", err);
      return res.status(500).json({ error: "فشل في تحميل الدورات التدريبية" });
    }
  }

  public static async getFeaturedCourses(req: AuthRequest, res: Response) {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 10;
      const search = (req.query.search as string) || "";

      const result = await CurriculumService.getCourses({
        isUserAdmin: false,
        userId: req.user?.id,
        search,
        statusFilter: "PUBLISHED",
        isFeatured: true,
        page,
        limit,
        sortBy: "createdAt",
        sortOrder: "desc",
      });

      return res.json({
        courses: result.courses.map(sanitizeCourseSummaryResource),
        pagination: result.pagination,
      });
    } catch (err: any) {
      console.error("CurriculumController.getFeaturedCourses error:", err);
      return res.status(500).json({ error: "فشل في تحميل الدورات المميزة" });
    }
  }

  public static async getCourseDetails(req: AuthRequest, res: Response) {
    try {
      const { slugOrId } = req.params;
      const isAdmin = req.user?.role === "SUPER_ADMIN" || req.user?.role === "ADMIN";
      const result = await CurriculumService.getCourseDetails(slugOrId, req.user?.id, req.user?.role);
      if (!result || !result.course) {
        return res.status(404).json({ error: "الدورة التدريبية غير موجودة" });
      }
      const sanitized = sanitizeCourseDetailResource(result.course, isAdmin);
      return res.json({ course: sanitized, ...sanitized });
    } catch (err: any) {
      console.error("CurriculumController.getCourseDetails error:", err);
      return res.status(500).json({ error: "فشل في تحميل تفاصيل الدورة" });
    }
  }

  public static async createCourse(req: AuthRequest, res: Response) {
    try {
      const parsed = createCourseDTOSchema.parse(req.body);
      const course = await CurriculumService.createCourse(req.user!.id, parsed);
      clearSeoCache();
      clearSsrCache();
      return res.status(201).json({ message: "تم إنشاء الدورة بنجاح", course: sanitizeCourseSummaryResource(course) });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(400).json({ error: err.message || "فشل في إنشاء الدورة" });
    }
  }

  public static async updateCourse(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = updateCourseDTOSchema.parse(req.body);
      const course = await CurriculumService.updateCourse(id, parsed);
      clearSeoCache();
      clearSsrCache();
      return res.json({ message: "تم تحديث الدورة بنجاح", course: sanitizeCourseSummaryResource(course) });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(400).json({ error: err.message || "فشل في تحديث الدورة" });
    }
  }

  public static async deleteCourse(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      await CurriculumService.deleteCourse(id);
      clearSeoCache();
      clearSsrCache();
      return res.json({ message: "تم حذف الدورة بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في حذف الدورة" });
    }
  }

  public static async createModule(req: AuthRequest, res: Response) {
    try {
      const parsed = createModuleDTOSchema.parse(req.body);
      const moduleItem = await CurriculumService.createModule(parsed);
      clearSeoCache();
      clearSsrCache();
      return res.status(201).json({ message: "تم إضافة الوحدة بنجاح", module: sanitizeModuleResource(moduleItem) });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(400).json({ error: "بيانات الوحدة غير صالحة" });
    }
  }

  public static async updateModule(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = updateModuleDTOSchema.parse(req.body);
      const moduleItem = await CurriculumService.updateModule(id, parsed);
      clearSeoCache();
      clearSsrCache();
      return res.json({ message: "تم تحديث الوحدة بنجاح", module: sanitizeModuleResource(moduleItem) });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: "فشل في تحديث الوحدة" });
    }
  }

  public static async deleteModule(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      await CurriculumService.deleteModule(id);
      clearSeoCache();
      clearSsrCache();
      return res.json({ message: "تم حذف الوحدة بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في حذف الوحدة" });
    }
  }

  public static async createLesson(req: AuthRequest, res: Response) {
    try {
      const parsed = createLessonDTOSchema.parse(req.body);
      const lesson = await CurriculumService.createLesson(parsed);
      clearSeoCache();
      clearSsrCache();
      return res.status(201).json({ message: "تم إضافة الدرس بنجاح", lesson: sanitizeLessonResource(lesson) });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(400).json({ error: "بيانات الدرس غير صالحة" });
    }
  }

  public static async updateLesson(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = updateLessonDTOSchema.parse(req.body);
      const lesson = await CurriculumService.updateLesson(id, parsed);
      clearSeoCache();
      clearSsrCache();
      return res.json({ message: "تم تحديث الدرس بنجاح", lesson: sanitizeLessonResource(lesson) });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: "فشل في تحديث الدرس" });
    }
  }

  public static async deleteLesson(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      await CurriculumService.deleteLesson(id);
      clearSeoCache();
      clearSsrCache();
      return res.json({ message: "تم حذف الدرس بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في حذف الدرس" });
    }
  }

  public static async duplicateCourse(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const course = await CurriculumService.duplicateCourse(id, req.user!.id);
      clearSeoCache();
      clearSsrCache();
      return res.status(201).json({ message: "تم نسخ الدورة بنجاح", course: sanitizeCourseSummaryResource(course) });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "فشل في تكرار الدورة" });
    }
  }

  public static async duplicateModule(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const moduleItem = await CurriculumService.duplicateModule(id);
      return res.status(201).json({ message: "تم نسخ الوحدة بنجاح", module: sanitizeModuleResource(moduleItem) });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "فشل في تكرار الوحدة" });
    }
  }

  public static async duplicateLesson(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const lesson = await CurriculumService.duplicateLesson(id);
      return res.status(201).json({ message: "تم نسخ الدرس بنجاح", lesson: sanitizeLessonResource(lesson) });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "فشل في تكرار الدرس" });
    }
  }

  // --- TRACK CONTROLLERS ---
  public static async getTracks(req: AuthRequest, res: Response) {
    try {
      const tracks = await CurriculumService.getTracks();
      return res.json({ tracks });
    } catch (err: any) {
      console.error("CurriculumController.getTracks error:", err);
      return res.status(500).json({ error: "فشل في تحميل المسارات التعليمية" });
    }
  }

  public static async createTrack(req: AuthRequest, res: Response) {
    try {
      const parsed = createTrackDTOSchema.parse(req.body);
      const track = await CurriculumService.createTrack(parsed);
      return res.status(201).json({ message: "تم إنشاء المسار بنجاح", track });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: "فشل في إنشاء المسار" });
    }
  }

  public static async updateTrack(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = createTrackDTOSchema.partial().parse(req.body);
      const track = await CurriculumService.updateTrack(id, parsed);
      return res.json({ message: "تم تحديث المسار بنجاح", track });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: "فشل في تحديث المسار" });
    }
  }

  public static async deleteTrack(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      await CurriculumService.deleteTrack(id);
      return res.json({ message: "تم حذف المسار بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في حذف المسار" });
    }
  }

  public static async addCourseToTrack(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = addCourseToTrackDTOSchema.parse(req.body);
      const relation = await CurriculumService.addCourseToTrack(id, parsed.courseId, parsed.sortOrder);
      return res.status(201).json({ message: "تم ربط الكورس بالمسار بنجاح", relation });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: err.message || "فشل في إدراج الكورس بالمسار" });
    }
  }

  public static async removeCourseFromTrack(req: AuthRequest, res: Response) {
    try {
      const { id, courseId } = req.params;
      await CurriculumService.removeCourseFromTrack(id, courseId);
      return res.json({ message: "تم إزالة الكورس من المسار بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في إزالة الكورس من المسار" });
    }
  }
}
