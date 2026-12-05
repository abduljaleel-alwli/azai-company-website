import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth.js";
import { DomainAuditService, DomainType } from "../services/security/audit.service.js";

// Explicit Permission Keys across the 3 Domains
export type AdminPermission =
  // Store Domain Permissions
  | "store:orders:manage"
  | "store:products:manage"
  | "store:categories:manage"
  | "store:offers:manage"
  | "store:coupons:manage"
  | "store:finance:read"
  // LMS Domain Permissions
  | "lms:courses:manage"
  | "lms:reviews:manage"
  | "lms:enrollments:manage"
  | "lms:vaas:manage"
  | "lms:sessions:revoke"
  | "lms:logs:read"
  | "lms:assets:manage"
  | "lms:entitlements:manage"
  | "lms:certificates:manage"
  | "lms:analytics:read"
  // Global System Domain Permissions
  | "system:users:manage"
  | "system:rbac:manage"
  | "system:config:write"
  | "system:infra:manage"
  | "system:logs:read";

const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  "store:orders:manage",
  "store:products:manage",
  "store:categories:manage",
  "store:offers:manage",
  "store:coupons:manage",
  "store:finance:read",
  "lms:courses:manage",
  "lms:reviews:manage",
  "lms:enrollments:manage",
  "lms:vaas:manage",
  "lms:sessions:revoke",
  "lms:logs:read",
  "lms:assets:manage",
  "lms:entitlements:manage",
  "lms:certificates:manage",
  "lms:analytics:read",
  "system:users:manage",
  "system:rbac:manage",
  "system:config:write",
  "system:infra:manage",
  "system:logs:read",
];

// Role-to-Permission Mapping Matrix
const ROLE_PERMISSIONS_MAP: Record<string, AdminPermission[]> = {
  SUPER_ADMIN: ALL_ADMIN_PERMISSIONS,
  ADMIN: ALL_ADMIN_PERMISSIONS,
  CLIENT: [],
};

/**
 * Middleware factory to enforce strict Domain Permission & RBAC/ABAC boundary
 */
export const requirePermission = (permission: AdminPermission, domain: DomainType) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const user = req.user;
    const ipAddress = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "0.0.0.0";
    const userAgent = req.headers["user-agent"] || "Unknown";

    if (!user) {
      return res.status(401).json({
        error: "غير مصرح: يرجى تسجيل الدخول للوصول إلى هذا النطاق",
        code: "UNAUTHORIZED_NO_USER",
      });
    }

    const userRole = user.role || "USER";
    const userPermissions = ROLE_PERMISSIONS_MAP[userRole] || [];

    const hasPermission = userRole === "SUPER_ADMIN" || userPermissions.includes(permission);

    if (!hasPermission) {
      // Audit log the authorization failure
      await DomainAuditService.logAction({
        userId: user.id,
        domain,
        action: `ACCESS_DENIED_${permission.toUpperCase().replace(/[:.]/g, "_")}`,
        resource: req.originalUrl,
        ipAddress,
        userAgent,
        status: "DENIED",
        metadata: { role: userRole, requiredPermission: permission },
      });

      return res.status(403).json({
        error: `عفواً، لا تملك الصلاحيات الكافية [${permission}] لإجراء هذه العملية في نطاق [${domain}]`,
        code: "FORBIDDEN_DOMAIN_ACCESS",
        requiredPermission: permission,
        domain,
      });
    }

    // Successfully authorized - log audit trace for sensitive operations
    if (req.method !== "GET") {
      await DomainAuditService.logAction({
        userId: user.id,
        domain,
        action: `${req.method}_${permission.toUpperCase().replace(/[:.]/g, "_")}`,
        resource: req.originalUrl,
        ipAddress,
        userAgent,
        status: "SUCCESS",
      });
    }

    next();
  };
};
