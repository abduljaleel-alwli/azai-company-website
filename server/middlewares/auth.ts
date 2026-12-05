import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma from "../models/prisma.js";
import { SECURITY_CONFIG } from "../config/security.config.js";

const JWT_SECRET = SECURITY_CONFIG.JWT_SECRET;

export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: string;
    name?: string;
    email?: string;
    phone?: string;
    isApproved?: boolean;
    isEmailVerified?: boolean;
    accountStatus?: string;
  };
}

import { userSecurityCache } from "../services/security/userSecurityCache.js";
import { contextFirewall } from "./contextRateLimiter.js";

export const authenticateToken = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Unauthorized: No token provided" });
  }

  jwt.verify(token, JWT_SECRET, async (err, decodedUser: any) => {
    if (err) {
      contextFirewall.reportViolation(req, "INVALID_OR_EXPIRED_JWT");
      return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
    }
    
    try {
      // Sub-millisecond user security profile cache lookup (<0.1ms) with instant event-driven eviction
      const liveUser = await userSecurityCache.getOrFetchUser(decodedUser.id);
      
      if (!liveUser) {
         contextFirewall.reportViolation(req, "UNAUTHORIZED_UNKNOWN_USER");
         return res.status(401).json({ error: "Unauthorized: User account not found" });
      }

      if (liveUser.accountStatus === 'BANNED' || liveUser.accountStatus === 'SUSPENDED') {
         contextFirewall.reportViolation(req, "BANNED_USER_ACCESS");
         return res.status(403).json({ 
           error: "لقد تم تعليق أو حظر حسابك. يرجى التواصل مع الدعم الفني.",
           isBanned: true 
         });
      }

      if (liveUser.isApproved === false && liveUser.role !== 'SUPER_ADMIN' && liveUser.role !== 'ADMIN') {
         contextFirewall.reportViolation(req, "UNAPPROVED_USER_ACCESS");
         return res.status(403).json({ 
           error: "تم إلغاء تفعيل حسابك أو بانتظار موافقة الإدارة.",
           isUnapproved: true 
         });
      }
      
      // Override JWT payload with fresh cached DB values to ensure role access and profile are always up to date
      req.user = { 
        id: liveUser.id, 
        role: liveUser.role,
        name: liveUser.name,
        email: liveUser.email,
        phone: liveUser.phone || undefined,
        isApproved: liveUser.isApproved,
        isEmailVerified: Boolean(liveUser.isEmailVerified),
        accountStatus: liveUser.accountStatus
      };
      next();
    } catch (dbErr) {
      console.error("Auth DB Error:", dbErr);
      return res.status(500).json({ error: "Internal Server Error" });
    }
  });
};

export const requireEmailVerified = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const requireVerification = process.env.REQUIRE_EMAIL_VERIFICATION !== 'false';
  if (requireVerification) {
    if (!req.user) {
      contextFirewall.reportViolation(req, "UNAUTHORIZED_VERIFICATION_CHECK");
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!req.user.isEmailVerified && req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        error: "يرجى تأكيد بريدك الإلكتروني أولاً للوصول إلى هذه الخدمة.",
        isEmailUnverified: true,
        code: "EMAIL_NOT_VERIFIED"
      });
    }
  }
  next();
};

export const requireRole = (roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      contextFirewall.reportViolation(req, "UNAUTHORIZED_NO_USER");
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (req.user.role === "SUPER_ADMIN" || roles.includes(req.user.role)) {
      return next();
    }
    contextFirewall.reportViolation(req, `FORBIDDEN_ROLE_MISMATCH_${req.user.role}`);
    return res.status(403).json({ error: "Forbidden: insufficient role" });
  };
};

export const rejectIfAuthenticated = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (token) {
    try {
      const decodedUser: any = jwt.verify(token, JWT_SECRET);
      if (decodedUser && decodedUser.id) {
        const liveUser = await prisma.user.findUnique({
          where: { id: decodedUser.id },
          select: { accountStatus: true }
        });

        if (liveUser && liveUser.accountStatus !== 'BANNED' && liveUser.accountStatus !== 'SUSPENDED') {
          return res.status(403).json({
            error: "أنت مسجل الدخول بالفعل. يرجى تسجيل الخروج قبل محاولة إجراء هذه العملية.",
            code: "ALREADY_AUTHENTICATED"
          });
        }
      }
    } catch (e) {
      // Token is expired or invalid; allow unauthenticated flow to proceed
    }
  }
  next();
};

