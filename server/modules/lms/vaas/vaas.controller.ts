import { Response } from "express";
import { AuthRequest } from "../../../middlewares/auth.js";
import { vaasConfigSchema, uploadDelegationSchema } from "./vaas.dto.js";
import { VaasService } from "./vaas.service.js";
import { AdminVaasController } from "../../../controllers/admin/vaas.controller.js";
import { z } from "zod";

export class VaasController {
  public static async getVaasConfigs(req: AuthRequest, res: Response) {
    try {
      const configs = await VaasService.getAllProviderConfigs();
      return res.json({ configs });
    } catch (err: any) {
      console.error("VaasController.getVaasConfigs error:", err);
      return res.status(500).json({ error: "فشل في تحميل إعدادات مزودي البث VaaS" });
    }
  }

  public static async updateVaasConfig(req: AuthRequest, res: Response) {
    try {
      const parsed = vaasConfigSchema.parse(req.body);
      const updated = await VaasService.updateProviderConfig(parsed);
      return res.json({
        message: `تم تحديث إعدادات المزود ${parsed.displayName} بنجاح!`,
        config: updated,
      });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      console.error("VaasController.updateVaasConfig error:", err);
      return res.status(500).json({ error: "فشل في تحديث إعدادات مزود البث" });
    }
  }

  public static async requestUploadDelegationToken(req: AuthRequest, res: Response) {
    try {
      const parsed = uploadDelegationSchema.parse(req.body);
      const delegation = await VaasService.generateUploadDelegationToken(req.user!.id, parsed);
      return res.json({ delegation });
    } catch (err: any) {
      console.error("VaasController.requestUploadDelegationToken error:", err);
      return res.status(500).json({ error: "فشل في إصدار توكن الرفع المباشر" });
    }
  }

  public static async testConnection(req: AuthRequest, res: Response) {
    return AdminVaasController.testConnection(req, res);
  }

  public static async fetchLibraryName(req: AuthRequest, res: Response) {
    return AdminVaasController.fetchLibraryName(req, res);
  }

  public static async syncLibraries(req: AuthRequest, res: Response) {
    return AdminVaasController.syncLibraries(req, res);
  }

  public static async getBunnyLibraries(req: AuthRequest, res: Response) {
    return AdminVaasController.getBunnyLibraries(req, res);
  }

  public static async getBunnyVideos(req: AuthRequest, res: Response) {
    return AdminVaasController.getBunnyVideos(req, res);
  }

  public static async getBunnyLibraryStats(req: AuthRequest, res: Response) {
    return AdminVaasController.getBunnyLibraryStats(req, res);
  }

  public static async validateVideoSource(req: AuthRequest, res: Response) {
    return AdminVaasController.validateVideoSource(req, res);
  }
}
