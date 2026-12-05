import bcrypt from "bcryptjs";
import prisma from "../../server/models/prisma.js";
import { SECURITY_CONFIG } from "../../server/config/security.config.js";

export { prisma };

export const ARABIC_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export const ARABIC_DAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

/**
 * Hashes a password with the exact bcrypt cost factor configured in server/config/security.config.ts.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, SECURITY_CONFIG.BCRYPT_ROUNDS);
}

/**
 * Returns a deterministic Date shifted by `daysOffset` from today's date at 12:00 UTC
 * to prevent timezone day-shift issues in MySQL DateTime columns.
 */
export function daysOffsetDate(daysOffset: number): Date {
  const now = new Date();
  const utcMidday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset, 12, 0, 0)
  );
  return utcMidday;
}

/**
 * Formats a Date as YYYY-MM-DD in UTC.
 */
export function toDateString(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const PLACEHOLDER_RE = /\b(lorem\s+ipsum|dolor\s+sit|dummy|asdf|qwerty|placeholder)\b/i;

/**
 * Ensures seeded user-facing text is authentic Arabic without placeholder remnants.
 */
export function assertArabicQuality(value: string, fieldLabel: string): void {
  const trimmed = (value || "").trim();
  if (!trimmed) {
    throw new Error(`Seed quality failure: "${fieldLabel}" cannot be empty.`);
  }
  if (!/[\u0600-\u06FF]/.test(trimmed)) {
    throw new Error(`Seed quality failure: "${fieldLabel}" must contain natural Arabic text. Got: "${trimmed}"`);
  }
  if (PLACEHOLDER_RE.test(trimmed)) {
    throw new Error(`Seed quality failure: "${fieldLabel}" contains forbidden placeholder text.`);
  }
}
