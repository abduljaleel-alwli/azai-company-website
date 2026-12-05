import crypto from "crypto";
import { Request } from "express";

export interface DeviceFingerprintData {
  fingerprint: string;
  ipSubnet: string;
  userAgent: string;
  osFamily: string;
  browserFamily: string;
}

/**
 * Extracts and generates a hardened cryptographic device fingerprint
 * to bind user sessions and prevent session hijacking or token replay attacks.
 */
export class FingerprintService {
  /**
   * Generates a deterministic SHA-256 fingerprint from request environment
   */
  public static generate(req: Request): DeviceFingerprintData {
    const userAgent = req.headers["user-agent"] || "unknown";
    const acceptLanguage = req.headers["accept-language"] || "";
    const secChUa = (req.headers["sec-ch-ua"] as string) || "";
    const secChUaPlatform = (req.headers["sec-ch-ua-platform"] as string) || "";
    
    // Subnet masking (first 3 octets for IPv4 or prefix for IPv6) to allow minor DHCP re-leases
    // while catching cross-ISP or cross-country session hijacking
    const clientIp = (req.ip || req.socket.remoteAddress || "127.0.0.1").replace("::ffff:", "");
    const ipSubnet = this.maskSubnet(clientIp);

    // Simple OS/Browser heuristic
    const osFamily = this.detectOs(userAgent, secChUaPlatform);
    const browserFamily = this.detectBrowser(userAgent, secChUa);

    const entropy = [
      userAgent.trim(),
      acceptLanguage.split(",")[0] || "",
      secChUa.trim(),
      secChUaPlatform.trim(),
      ipSubnet,
    ].join("|#|");

    const fingerprint = crypto.createHash("sha256").update(entropy).digest("hex");

    return {
      fingerprint,
      ipSubnet,
      userAgent,
      osFamily,
      browserFamily,
    };
  }

  /**
   * Validates if a session's recorded fingerprint matches incoming request
   */
  public static verify(storedFingerprint: string | null | undefined, req: Request): boolean {
    if (!storedFingerprint) return true; // Legacy session fallback
    const current = this.generate(req).fingerprint;
    return storedFingerprint === current;
  }

  private static maskSubnet(ip: string): string {
    if (ip.includes(".")) {
      const parts = ip.split(".");
      if (parts.length === 4) {
        return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
      }
    }
    if (ip.includes(":")) {
      const parts = ip.split(":");
      return `${parts.slice(0, 3).join(":")}::/48`;
    }
    return ip;
  }

  private static detectOs(ua: string, platformHint: string): string {
    const combined = `${ua} ${platformHint}`.toLowerCase();
    if (combined.includes("win")) return "Windows";
    if (combined.includes("mac") || combined.includes("ios") || combined.includes("iphone")) return "Apple/macOS/iOS";
    if (combined.includes("android")) return "Android";
    if (combined.includes("linux")) return "Linux";
    return "Other";
  }

  private static detectBrowser(ua: string, secChUa: string): string {
    const combined = `${ua} ${secChUa}`.toLowerCase();
    if (combined.includes("edg/")) return "Edge";
    if (combined.includes("chrome") || combined.includes("chromium")) return "Chrome";
    if (combined.includes("firefox")) return "Firefox";
    if (combined.includes("safari") && !combined.includes("chrome")) return "Safari";
    return "GenericBrowser";
  }
}
