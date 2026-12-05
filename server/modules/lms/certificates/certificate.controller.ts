import { Response } from "express";
import { AuthRequest } from "../../../middlewares/auth.js";
import { CertificateService } from "./certificate.service.js";
import {
  createCertificateTemplateDTOSchema,
  updateCertificateTemplateDTOSchema,
  issueCertificateDTOSchema,
  revokeCertificateDTOSchema,
} from "./certificate.dto.js";
import { z } from "zod";

export class CertificateController {
  // --- TEMPLATE CONTROLLERS ---

  public static async getTemplates(req: AuthRequest, res: Response) {
    try {
      if (!req.user || (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN")) {
        return res.status(403).json({
          error: "عفواً، يتطلب هذا الإجراء صلاحيات الإدارة",
          code: "FORBIDDEN_SCOPE",
        });
      }

      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
      const search = (req.query.search as string) || "";
      const isDefaultParam = req.query.isDefault;
      const isDefault = isDefaultParam !== undefined ? isDefaultParam === "true" : undefined;
      const sortBy = (req.query.sortBy as string) || "createdAt";
      const sortOrder = (req.query.sortOrder as string) === "asc" ? "asc" : "desc";

      const result = await CertificateService.getTemplates({
        page: isNaN(page) ? 1 : page,
        limit: isNaN(limit) ? 10 : limit,
        search,
        isDefault,
        sortBy,
        sortOrder,
      });
      return res.json(result);
    } catch (err: any) {
      console.error("CertificateController.getTemplates error:", err);
      return res.status(500).json({ error: "فشل في تحميل قوالب الشهادات" });
    }
  }

  public static async getTemplateById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const template = await CertificateService.getTemplateById(id);
      if (!template) {
        return res.status(404).json({ error: "قالب الشهادة غير موجود" });
      }
      return res.json({ template });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في تحميل تفاصيل القالب" });
    }
  }

  public static async createTemplate(req: AuthRequest, res: Response) {
    try {
      const parsed = createCertificateTemplateDTOSchema.parse(req.body);
      const template = await CertificateService.createTemplate(parsed);
      return res.status(201).json({ message: "تم إنشاء قالب الشهادة بنجاح", template });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: "فشل في إنشاء قالب الشهادة" });
    }
  }

  public static async updateTemplate(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = updateCertificateTemplateDTOSchema.parse(req.body);
      const template = await CertificateService.updateTemplate(id, parsed);
      return res.json({ message: "تم تحديث قالب الشهادة بنجاح", template });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: err.message || "فشل في تحديث قالب الشهادة" });
    }
  }

  public static async deleteTemplate(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const targetTemplateId = req.body?.targetTemplateId || (req.query?.targetTemplateId as string);
      await CertificateService.deleteTemplate(id, targetTemplateId);
      return res.json({ message: "تم حذف قالب الشهادة ونقل الشهادات المتربطة بنجاح" });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || "فشل في حذف قالب الشهادة" });
    }
  }

  // --- ISSUANCE & REVOCATION CONTROLLERS ---

  public static async issueCertificate(req: AuthRequest, res: Response) {
    try {
      const parsed = issueCertificateDTOSchema.parse(req.body);
      const origin = req.get("origin") || `${req.protocol}://${req.get("host")}`;
      const issued = await CertificateService.issueCertificate(parsed, origin);
      return res.status(201).json({ message: "تم إصدار الشهادة وتوثيقها بنجاح", certificate: issued });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(400).json({ error: err.message || "فشل في إصدار الشهادة" });
    }
  }

  public static async revokeCertificate(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = revokeCertificateDTOSchema.parse(req.body);
      const revoked = await CertificateService.revokeCertificate(id, parsed);
      return res.json({ message: "تم إلغاء اعتماد الشهادة بنجاح", certificate: revoked });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(400).json({ error: err.message || "فشل في إلغاء اعتماد الشهادة" });
    }
  }

  public static async getIssuedCertificates(req: AuthRequest, res: Response) {
    try {
      if (!req.user || (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN")) {
        return res.status(403).json({
          error: "عفواً، يتطلب هذا الإجراء صلاحيات الإدارة",
          code: "FORBIDDEN_SCOPE",
        });
      }

      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
      const search = (req.query.search as string) || "";
      const status = (req.query.status as string) || "ALL";
      const issuedBy = (req.query.issuedBy as string) || "ALL";
      const userId = req.query.userId ? String(req.query.userId) : undefined;
      const courseId = req.query.courseId ? String(req.query.courseId) : undefined;
      const templateId = req.query.templateId ? String(req.query.templateId) : undefined;
      const sortBy = (req.query.sortBy as string) || "createdAt";
      const sortOrder = (req.query.sortOrder as string) === "asc" ? "asc" : "desc";

      const result = await CertificateService.getIssuedCertificates({
        page: isNaN(page) ? 1 : page,
        limit: isNaN(limit) ? 10 : limit,
        search,
        status,
        issuedBy,
        userId,
        courseId,
        templateId,
        sortBy,
        sortOrder,
      });
      return res.json(result);
    } catch (err: any) {
      console.error("CertificateController.getIssuedCertificates error:", err);
      return res.status(500).json({ error: "فشل في تحميل الشهادات الصادرة" });
    }
  }

  // --- STUDENT CONTROLLER ---

  public static async getStudentCertificates(req: AuthRequest, res: Response) {
    try {
      const userId = req.user!.id;
      const certificates = await CertificateService.getStudentCertificates(userId);
      return res.json({ certificates });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في تحميل شهادات الطالب" });
    }
  }

  // --- PUBLIC ZERO-TRUST VERIFICATION CONTROLLER ---

  public static async verifyCertificate(req: AuthRequest, res: Response) {
    try {
      const { identifier } = req.params;
      if (!identifier) {
        return res.status(400).json({ isAuthentic: false, error: "كود المراجعة مطلوب" });
      }
      const result = await CertificateService.verifyCertificate(identifier);
      return res.json(result);
    } catch (err: any) {
      console.error("CertificateController.verifyCertificate error:", err);
      return res.status(500).json({
        isAuthentic: false,
        status: "ERROR",
        message: "حدث خطأ غير متوقع أثناء التحقق من صحة الشهادة",
      });
    }
  }
}
