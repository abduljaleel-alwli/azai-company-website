import { Response } from "express";
import { AuthRequest } from "../../../middlewares/auth.js";
import { CompletionService } from "./completion.service.js";

export class CompletionController {
  public static async recordProgress(req: AuthRequest, res: Response) {
    try {
      const { courseId, lessonId, watchTimeSeconds, isCompleted } = req.body;
      if (!courseId || !lessonId) {
        return res.status(400).json({ error: "معرف الدورة والدرس مطلوبين" });
      }

      const result = await CompletionService.recordLessonProgress(
        req.user!.id,
        courseId,
        lessonId,
        Number(watchTimeSeconds) || 0,
        Boolean(isCompleted)
      );

      return res.json(result);
    } catch (err: any) {
      console.error("CompletionController.recordProgress error:", err);
      return res.status(500).json({ error: err.message || "فشل في تسجيل تقدم الدرس" });
    }
  }

  public static async submitQuiz(req: AuthRequest, res: Response) {
    try {
      const { courseId, quizId, scorePercent, answersJson } = req.body;
      if (!courseId || !quizId) {
        return res.status(400).json({ error: "معرف الدورة والاختبار مطلوبين" });
      }

      const result = await CompletionService.submitQuizResult(
        req.user!.id,
        courseId,
        quizId,
        Number(scorePercent) || 0,
        answersJson
      );

      return res.json(result);
    } catch (err: any) {
      console.error("CompletionController.submitQuiz error:", err);
      return res.status(500).json({ error: err.message || "فشل في حفظ نتيجة الاختبار" });
    }
  }

  public static async submitSurvey(req: AuthRequest, res: Response) {
    try {
      const { courseId, rating, feedback, contentQualityRating, instructorRating } = req.body;
      if (!courseId) {
        return res.status(400).json({ error: "معرف الدورة مطلوب" });
      }

      const result = await CompletionService.submitSurvey(
        req.user!.id,
        courseId,
        Number(rating) || 5,
        feedback,
        contentQualityRating ? Number(contentQualityRating) : undefined,
        instructorRating ? Number(instructorRating) : undefined
      );

      return res.json(result);
    } catch (err: any) {
      console.error("CompletionController.submitSurvey error:", err);
      return res.status(400).json({ error: err.message || "فشل في تسجيل التقييم والاستبيان" });
    }
  }

  public static async getStatus(req: AuthRequest, res: Response) {
    try {
      const { courseId } = req.params;
      const result = await CompletionService.getCourseCompletionStatus(req.user!.id, courseId);
      return res.json(result);
    } catch (err: any) {
      console.error("CompletionController.getStatus error:", err);
      return res.status(500).json({ error: err.message || "فشل في جلب حالة الإكمال والشهادة" });
    }
  }

  public static async updateCertificateSettings(req: AuthRequest, res: Response) {
    try {
      const { courseId } = req.params;
      const {
        isCertificateEnabled,
        certificateTemplateId,
        accreditationBadgeEnabled,
        accreditationLogoUrl,
        accreditationTitle,
        completionCriteria,
      } = req.body;

      const course = await CompletionService.updateCourseCertificateSettings(courseId, {
        isCertificateEnabled: isCertificateEnabled !== undefined ? Boolean(isCertificateEnabled) : undefined,
        certificateTemplateId,
        accreditationBadgeEnabled,
        accreditationLogoUrl,
        accreditationTitle,
        completionCriteria,
      });

      return res.json({ message: "تم تحديث إعدادات الاعتماد والشهادة بنجاح", course });
    } catch (err: any) {
      console.error("CompletionController.updateCertificateSettings error:", err);
      return res.status(500).json({ error: err.message || "فشل في حفظ إعدادات الشهادة والاعتماد" });
    }
  }
}
