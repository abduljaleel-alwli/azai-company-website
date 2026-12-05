import { Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { AuthRequest } from "./auth.js";
import { SECURITY_CONFIG } from "../config/security.config.js";

const SUDO_JWT_SECRET = SECURITY_CONFIG.SUDO_JWT_SECRET;

export function canonicalJsonStringify(val: any): string {
  if (val === null || val === undefined) return "null";
  if (typeof val !== "object") return JSON.stringify(val);
  if (Array.isArray(val)) {
    return "[" + val.map((item) => (item === undefined ? "null" : canonicalJsonStringify(item))).join(",") + "]";
  }
  const keys = Object.keys(val).sort();
  const entries: string[] = [];
  for (const k of keys) {
    if (val[k] !== undefined) {
      entries.push(JSON.stringify(k) + ":" + canonicalJsonStringify(val[k]));
    }
  }
  return "{" + entries.join(",") + "}";
}

export const generateSudoToken = (userId: string, payloadString: string) => {
  let canonicalPayload = payloadString;
  try {
    const parsed = JSON.parse(payloadString);
    canonicalPayload = canonicalJsonStringify(parsed);
  } catch {
    // Fallback to raw payloadString if non-JSON
  }
  const payloadHash = crypto.createHash('sha256').update(canonicalPayload).digest('hex');
  return jwt.sign({ userId, payloadHash }, SUDO_JWT_SECRET, { expiresIn: '5m' });
}

export const requireSudoMode = (req: AuthRequest, res: Response, next: NextFunction) => {
  const sudoToken = req.headers["x-sudo-token"] as string;
  
  if (!sudoToken) {
    return res.status(403).json({ error: "مصادقة المشرف (Sudo) مطلوبة", requireSudo: true });
  }

  jwt.verify(sudoToken, SUDO_JWT_SECRET, (err: any, decoded: any) => {
    if (err) {
      return res.status(403).json({ error: "انتهت صلاحية جلسة المشرف، يرجى إعادة المصادقة", requireSudo: true });
    }
    
    if (decoded.userId !== req.user?.id) {
       return res.status(403).json({ error: "رمز المصادقة غير صالح", requireSudo: true });
    }
    
    const currentPayloadString = canonicalJsonStringify(req.body || {});
    const currentHash = crypto.createHash('sha256').update(currentPayloadString).digest('hex');
    
    if (currentHash !== decoded.payloadHash) {
       return res.status(403).json({ error: "Sudo payload integrity check failed: Payload has been modified", requireSudo: true });
    }
    
    next();
  });
};
