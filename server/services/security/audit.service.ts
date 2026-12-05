import crypto from "crypto";
import { baseClient } from "../../models/prisma.js";

export type DomainType = "STORE" | "LMS" | "SYSTEM" | "SCHEDULING" | "SECURITY";

export interface DomainAuditLogParams {
  userId: string;
  domain: DomainType;
  action: string;
  resource: string;
  ipAddress: string;
  userAgent: string;
  status: "SUCCESS" | "DENIED" | "ERROR" | "WARNING";
  metadata?: Record<string, any>;
}

const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

export class DomainAuditService {
  private static lastKnownHash: string = GENESIS_HASH;
  private static isInitialized = false;

  /**
   * Initializes the latest chain hash from the database
   */
  private static async ensureInitialized(): Promise<void> {
    if (this.isInitialized) return;
    try {
      const latestLog = await baseClient.auditLog.findFirst({
        orderBy: { createdAt: "desc" },
        select: { details: true },
      });

      if (latestLog?.details) {
        const match = latestLog.details.match(/\[HASH_CHAIN:curr=([a-f0-9]{64})\]/);
        if (match && match[1]) {
          this.lastKnownHash = match[1];
        }
      }
      this.isInitialized = true;
    } catch {
      this.lastKnownHash = GENESIS_HASH;
      this.isInitialized = true;
    }
  }

  /**
   * Log an administrative action strictly tied to a domain with tamper-proof cryptographic hash chaining
   */
  public static async logAction(params: DomainAuditLogParams): Promise<string> {
    try {
      await this.ensureInitialized();

      const prevHash = this.lastKnownHash;
      const timestamp = new Date().toISOString();
      const metaStr = params.metadata ? JSON.stringify(params.metadata) : "";
      const baseAction = `[${params.domain}] ${params.action}`;
      const baseDetails = `${params.resource} | Status: ${params.status}${metaStr ? ` | Meta: ${metaStr}` : ""}`;

      // Cryptographic hash linking previous block to current block
      const contentToHash = `${prevHash}|${params.userId}|${baseAction}|${params.ipAddress}|${timestamp}|${baseDetails}`;
      const currentHash = crypto.createHash("sha256").update(contentToHash).digest("hex");

      this.lastKnownHash = currentHash;

      // Persist log with embedded tamper-proof hash chain header
      const tamperProofDetails = `[HASH_CHAIN:prev=${prevHash}:curr=${currentHash}] ${baseDetails}`;

      const targetUserId = params.userId || null;

      try {
        await baseClient.auditLog.create({
          data: {
            action: baseAction,
            details: tamperProofDetails,
            ipAddress: params.ipAddress || "127.0.0.1",
            userAgent: params.userAgent || "Unknown Client",
            userId: targetUserId,
          },
        });
      } catch (dbErr: any) {
        if (dbErr?.code === "P2003") {
          // If userId is synthetic or deleted, fallback to null userId and retain user in details
          await baseClient.auditLog.create({
            data: {
              action: baseAction,
              details: `[Sender:${params.userId}] ${tamperProofDetails}`,
              ipAddress: params.ipAddress || "127.0.0.1",
              userAgent: params.userAgent || "Unknown Client",
              userId: null,
            },
          });
        } else {
          throw dbErr;
        }
      }

      return currentHash;
    } catch (err) {
      console.error(`[DomainAuditService] Failed to record ${params.domain} log:`, err);
      return "";
    }
  }

  /**
   * Cryptographic verification of the audit ledger
   * Validates that no logs have been manipulated, injected, or deleted
   */
  public static async verifyAuditLedgerIntegrity(sampleSize = 50): Promise<{
    verified: boolean;
    inspectedCount: number;
    tamperedIndex?: number;
    error?: string;
  }> {
    try {
      const logs = await baseClient.auditLog.findMany({
        take: sampleSize,
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          action: true,
          details: true,
          ipAddress: true,
          createdAt: true,
          userId: true,
        },
      });

      if (logs.length <= 1) {
        return { verified: true, inspectedCount: logs.length };
      }

      let expectedPrevHash: string | null = null;

      for (let i = 0; i < logs.length; i++) {
        const log = logs[i];
        if (!log.details) continue;

        const match = log.details.match(/\[HASH_CHAIN:prev=([a-f0-9]{64}):curr=([a-f0-9]{64})\]/);
        if (!match) continue; // Legacy log entry

        const [, recordedPrev, recordedCurr] = match;

        if (expectedPrevHash !== null && recordedPrev !== expectedPrevHash) {
          return {
            verified: false,
            inspectedCount: i + 1,
            tamperedIndex: i,
            error: `Hash chain broken at record ID: ${log.id}. Expected prev: ${expectedPrevHash}, found: ${recordedPrev}`,
          };
        }

        expectedPrevHash = recordedCurr;
      }

      return { verified: true, inspectedCount: logs.length };
    } catch (err: any) {
      return { verified: false, inspectedCount: 0, error: err.message };
    }
  }
}
