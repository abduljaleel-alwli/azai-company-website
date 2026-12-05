import { Router } from "express";
import { authenticateToken, requireRole } from "../../../middlewares/auth.js";
import { requirePermission } from "../../../middlewares/rbac.middleware.js";
import { CertificateController } from "./certificate.controller.js";

const router = Router();

// ================= PUBLIC VERIFICATION ROUTE (Zero-Trust) =================
router.get("/verify/:identifier", CertificateController.verifyCertificate);

// ================= STUDENT / MY CERTIFICATES =================
router.get("/my-certificates", authenticateToken, CertificateController.getStudentCertificates);

// ================= ADMIN CERTIFICATE MANAGEMENT =================
router.get(
  "/admin/templates",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.getTemplates
);

router.get(
  "/admin/templates/:id",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.getTemplateById
);

router.post(
  "/admin/templates",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.createTemplate
);

router.put(
  "/admin/templates/:id",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.updateTemplate
);

router.delete(
  "/admin/templates/:id",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.deleteTemplate
);

router.get(
  "/admin/issued",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.getIssuedCertificates
);

router.post(
  "/admin/issue",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.issueCertificate
);

router.post(
  "/admin/issued/:id/revoke",
  authenticateToken,
  requireRole(["SUPER_ADMIN", "ADMIN"]),
  requirePermission("lms:certificates:manage", "LMS"),
  CertificateController.revokeCertificate
);

export default router;
