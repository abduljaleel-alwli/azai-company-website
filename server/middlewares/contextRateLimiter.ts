import { Request, Response, NextFunction } from "express";

interface IpViolationRecord {
  violations: number;
  firstViolationAt: number;
  jailedUntil: number | null;
  lastReason?: string;
}

class ContextSecurityFirewall {
  private ipStore = new Map<string, IpViolationRecord>();
  private readonly WINDOW_MS = 3 * 60 * 1000; // 3 minutes violation window
  private readonly MAX_VIOLATIONS = 8; // Max violations before quarantine
  private readonly JAIL_DURATION_MS = 15 * 60 * 1000; // 15 minutes quarantine

  private getClientIp(req: Request): string {
    return (req.ip || req.socket.remoteAddress || "127.0.0.1").replace("::ffff:", "");
  }

  /**
   * Reports an unauthenticated, forbidden (403), or IDOR attempt
   */
  public reportViolation(req: Request, reason: string): void {
    const ip = this.getClientIp(req);
    // Never jail loopback during development
    if (ip === "127.0.0.1" || ip === "localhost") return;

    const now = Date.now();
    const record = this.ipStore.get(ip) || {
      violations: 0,
      firstViolationAt: now,
      jailedUntil: null,
    };

    // Reset window if expired
    if (now - record.firstViolationAt > this.WINDOW_MS && !record.jailedUntil) {
      record.violations = 0;
      record.firstViolationAt = now;
    }

    record.violations += 1;
    record.lastReason = reason;

    if (record.violations >= this.MAX_VIOLATIONS && !record.jailedUntil) {
      record.jailedUntil = now + this.JAIL_DURATION_MS;
      console.warn(`[WAF Security Firewall] IP ${ip} quarantined for 15 minutes due to repeated security violations (${reason}).`);
    }

    this.ipStore.set(ip, record);
  }

  /**
   * Express middleware: Fast pre-check to reject quarantined abusive IPs instantly
   */
  public middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = this.getClientIp(req);
      const record = this.ipStore.get(ip);

      if (record && record.jailedUntil) {
        const now = Date.now();
        if (now < record.jailedUntil) {
          const remainingSec = Math.ceil((record.jailedUntil - now) / 1000);
          return res.status(429).json({
            error: "تم حظر عنوان الـ IP مؤقتاً لمحاولات متكررة غير مصرح بها (Security Quarantine).",
            code: "IP_QUARANTINED",
            retryAfterSeconds: remainingSec,
          });
        } else {
          // Jail expired
          this.ipStore.delete(ip);
        }
      }

      next();
    };
  }

  public getQuarantinedStats() {
    const now = Date.now();
    let jailedCount = 0;
    this.ipStore.forEach((record) => {
      if (record.jailedUntil && record.jailedUntil > now) jailedCount++;
    });
    return {
      trackedIps: this.ipStore.size,
      jailedIps: jailedCount,
    };
  }
}

export const contextFirewall = new ContextSecurityFirewall();
export const contextSecurityMiddleware = contextFirewall.middleware();
