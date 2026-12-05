import { Router } from "express";
import { authenticateToken, requireRole } from "../../../middlewares/auth.js";
import { CompletionController } from "./completion.controller.js";

const router = Router();

// Student completion & progress endpoints
router.post("/progress/lesson", authenticateToken, CompletionController.recordProgress);
router.post("/quizzes/submit", authenticateToken, CompletionController.submitQuiz);
router.post("/courses/:courseId/survey", authenticateToken, CompletionController.submitSurvey);
router.get("/courses/:courseId/completion-status", authenticateToken, CompletionController.getStatus);

// Admin course certificate settings endpoint
router.put(
  "/admin/courses/:courseId/certificate-settings",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  CompletionController.updateCertificateSettings
);

export default router;
