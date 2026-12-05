import { Router } from "express";
import prisma from "../../models/prisma.js";
import bcrypt from "bcryptjs";
import { generateSecret, verify, generateURI } from "otplib";
import qrcode from "qrcode";
import jwt from "jsonwebtoken";
import { UAParser } from "ua-parser-js";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { SECURITY_CONFIG } from "../../config/security.config.js";
import { userSecurityCache } from "../../services/security/userSecurityCache.js";

export const router = Router();

// Spam Protection for profile saving (1 request per second max)
const profileSaveLimiter = rateLimit({
  windowMs: 1000, // 1 second
  max: 1, // 1 request per IP per second
  message: { error: "يرجى الانتظار، تم رصد عدة طلبات في وقت قصير." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Get Admin Profile Info
router.get("/", async (req, res, next) => {
  try {
    const userId = (req as any).user.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatar: true,
        is2FAEnabled: true,
        createdAt: true,
      }
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

// Update Profile
router.put("/", profileSaveLimiter, async (req, res, next) => {
  try {
    const userId = (req as any).user.id;
    const { name, email, phone, avatar, password, newPassword } = req.body;

    const currentUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!currentUser) return res.status(404).json({ error: "User not found" });

    const isEmailChanged = email !== undefined && email !== currentUser.email;

    // Important: Zero-Trust Check
    // If Admin wants to change email or password, they MUST provide current password
    if (isEmailChanged || newPassword) {
      if (!password) {
        return res.status(400).json({ error: "يجب إدخال كلمة المرور الحالية لتعديل البيانات الحساسة." });
      }
      const isMatch = await bcrypt.compare(password, currentUser.password);
      if (!isMatch) {
         // Audit log failed attempt
         await prisma.auditLog.create({
            data: {
               userId,
               action: "FAILEd_SENSITIVE_UPDATE",
               details: JSON.stringify({ field: isEmailChanged ? "email" : "password" }),
               ipAddress: req.ip || req.socket?.remoteAddress || "UNKNOWN",
               userAgent: req.headers["user-agent"] || "UNKNOWN"
            }
         });
         return res.status(400).json({ error: "كلمة المرور الحالية غير صحيحة." });
      }
    }

    const updateData: any = { name, phone, avatar };
    let actionLog = "PROFILE_UPDATED";

    if (isEmailChanged) {
      updateData.email = email;
      actionLog = "EMAIL_UPDATED";
    }
    if (newPassword) {
      const salt = await bcrypt.genSalt(12);
      updateData.password = await bcrypt.hash(newPassword, salt);
      actionLog = "PASSWORD_UPDATED";
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: { id: true, name: true, email: true, phone: true, avatar: true }
    });
    userSecurityCache.invalidate(userId);

    await prisma.auditLog.create({
       data: {
          userId,
          action: actionLog,
          ipAddress: req.ip || req.socket?.remoteAddress || "UNKNOWN",
          userAgent: req.headers["user-agent"] || "UNKNOWN"
       }
    });

    res.json(updatedUser);
  } catch (error: any) {
    console.error("Profile update error:", error);
    if (error.code === 'P2002') return res.status(400).json({ error: "البريد الإلكتروني مستخدم بالفعل." });
    res.status(500).json({ error: "Server error" });
  }
});

// Setup 2FA
router.post("/2fa/setup", async (req, res, next) => {
   try {
      const userId = (req as any).user.id;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return res.status(404).json({ error: "User not found" });

      if (user.is2FAEnabled) {
         return res.status(400).json({ error: "2FA is already enabled." });
      }

      const secret = generateSecret();
      const otpauth = generateURI({ issuer: 'AZAI Company Admin', label: user.email, secret });
      const qrCodeUrl = await qrcode.toDataURL(otpauth);

      // We temporarily store the secret. We will only save is2FAEnabled=true when they verify
      await prisma.user.update({
         where: { id: userId },
         data: { totpSecret: secret }
      });

      res.json({ qrCodeUrl, secret });
   } catch(error) {
      res.status(500).json({ error: "Server error" });
   }
});

// Verify & Enable 2FA
router.post("/2fa/enable", async (req, res, next) => {
   try {
      const userId = (req as any).user.id;
      const { token } = req.body;
      const user = await prisma.user.findUnique({ where: { id: userId } });

      if (!user || !user.totpSecret) return res.status(400).json({ error: "2FA setup not initiated." });

      const result: any = await verify({ token: String(token).trim(), secret: user.totpSecret });
      if (!(result === true || (result && result.valid === true))) return res.status(400).json({ error: "الرمز غير صحيح." });

      // Generate 10 Backup Codes
      const plainBackupCodes = Array.from({ length: 10 }, () => crypto.randomBytes(4).toString("hex"));
      const salt = await bcrypt.genSalt(10);
      const hashedBackupCodes = await Promise.all(plainBackupCodes.map(c => bcrypt.hash(c, salt)));

      await prisma.user.update({
         where: { id: userId },
         data: {
            is2FAEnabled: true,
            backupCodes: JSON.stringify(hashedBackupCodes)
         }
      });
      userSecurityCache.invalidate(userId);

      await prisma.auditLog.create({
         data: { userId, action: "2FA_ENABLED", ipAddress: req.ip || req.socket.remoteAddress, userAgent: req.headers["user-agent"] }
      });

      const tokenPayload = { id: user.id, role: user.role, isApproved: user.isApproved };
      const tokenObj = jwt.sign(tokenPayload, SECURITY_CONFIG.JWT_SECRET, { expiresIn: SECURITY_CONFIG.JWT_EXPIRES_IN as any });

      res.json({ message: "2FA enabled successfully", backupCodes: plainBackupCodes, token: tokenObj });
   } catch (error) {
      res.status(500).json({ error: "Server error" });
   }
});

// Disable 2FA
router.post("/2fa/disable", async (req, res, next) => {
   try {
      const userId = (req as any).user.id;
      const { password } = req.body;
      const user = await prisma.user.findUnique({ where: { id: userId } });

      if (!user) return res.status(404).json({ error: "User not found" });

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) return res.status(400).json({ error: "كلمة المرور غير صحيحة." });

      await prisma.user.update({
         where: { id: userId },
         data: { is2FAEnabled: false, totpSecret: null, backupCodes: null }
      });
      userSecurityCache.invalidate(userId);

      await prisma.auditLog.create({
         data: { userId, action: "2FA_DISABLED", ipAddress: req.ip || req.socket.remoteAddress, userAgent: req.headers["user-agent"] }
      });

      const tokenPayload = { id: user.id, role: user.role, isApproved: user.isApproved };
      const tokenObj = jwt.sign(tokenPayload, SECURITY_CONFIG.JWT_SECRET, { expiresIn: SECURITY_CONFIG.JWT_EXPIRES_IN as any });

      res.json({ message: "2FA disabled successfully", token: tokenObj });
   } catch(error) {
      res.status(500).json({ error: "Server error" });
   }
});

// Active Sessions
router.get("/sessions", async (req, res, next) => {
   try {
      const userId = (req as any).user.id;
      const sessions = await prisma.session.findMany({
         where: { userId, revoked: false },
         orderBy: { lastActive: "desc" }
      });
      res.json(sessions);
   } catch(error) {
      res.status(500).json({ error: "Server error" });
   }
});

// Revoke Session
router.post("/sessions/:id/revoke", async (req, res, next) => {
   try {
      const userId = (req as any).user.id;
      const { id } = req.params;
      
      const session = await prisma.session.findUnique({ where: { id } });
      if (!session || session.userId !== userId) {
         return res.status(404).json({ error: "Session not found" });
      }

      await prisma.session.update({
         where: { id },
         data: { revoked: true }
      });

      await prisma.auditLog.create({
         data: { userId, action: "SESSION_REVOKED", details: JSON.stringify({ sessionId: id, ip: session.ip }), ipAddress: req.ip || req.socket.remoteAddress, userAgent: req.headers["user-agent"] }
      });

      res.json({ message: "Session revoked" });
   } catch(error) {
      res.status(500).json({ error: "Server error" });
   }
});

// Audit Logs
router.get("/audit-logs", async (req, res, next) => {
   try {
      const userId = (req as any).user.id;
      const logs = await prisma.auditLog.findMany({
         where: { userId },
         orderBy: { createdAt: "desc" },
         take: 100
      });
      res.json(logs);
   } catch(error) {
      res.status(500).json({ error: "Server error" });
   }
});
