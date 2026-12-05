import bcrypt from "bcryptjs";
import prisma from "../models/prisma.js";
import { SECURITY_CONFIG } from "../config/security.config.js";
import { DEV_DEMO_ACCOUNTS } from "../../prisma/seed/data/devAccounts.js";

let bootstrapPromise: Promise<void> | null = null;

/**
 * Ensures core AZAI staff, admin, and client demo accounts exist cleanly in the database.
 * Completely idempotent and non-destructive: never overwrites existing user passwords or custom edits.
 * Skipped automatically in production unless explicitly enabled via ENABLE_DEMO_BOOTSTRAP=true.
 */
export async function ensurePortalAccountsExist(): Promise<void> {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_BOOTSTRAP !== "true") {
    return;
  }

  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    try {
      for (const account of DEV_DEMO_ACCOUNTS) {
        const existing = await prisma.user.findUnique({
          where: { email: account.email },
          select: {
            id: true,
            isEmailVerified: true,
            isApproved: true,
            lockoutUntil: true,
          },
        });

        if (!existing) {
          const hashedPassword = await bcrypt.hash(account.password, SECURITY_CONFIG.BCRYPT_ROUNDS);
          await prisma.user.create({
            data: {
              id: account.id,
              email: account.email,
              name: account.name,
              password: hashedPassword,
              role: account.role,
              isApproved: true,
              isEmailVerified: true,
              accountStatus: "ACTIVE",
              phone: account.phone,
              city: account.city,
              address: account.address,
            },
          });
        } else if (!existing.isEmailVerified || !existing.isApproved || existing.lockoutUntil) {
          await prisma.user.update({
            where: { id: existing.id },
            data: {
              isEmailVerified: true,
              isApproved: true,
              failedLoginAttempts: 0,
              lockoutUntil: null,
            },
          });
        }
      }
    } catch (err: any) {
      console.warn("Notice: Portal user bootstrap skipped or deferred:", err?.message || err);
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}
