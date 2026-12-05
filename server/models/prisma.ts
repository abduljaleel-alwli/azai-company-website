import "dotenv/config";
import { Prisma, PrismaClient } from '@prisma/client';
import { fieldEncryptionExtension } from 'prisma-field-encryption';
import { findKeyForMessage, getMessageKeyFingerprint, makeKeychainSync, parseCloakedString } from '@47ng/cloak';

if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = "mysql://avnadmin:AVNS_GEui9Pr9cl4nyMBCTp5@mysql-2e5cec9d-rasees-academy-rasees-academy-website.l.aivencloud.com:16753/defaultdb?ssl-mode=REQUIRED";
}

if (!process.env.PRISMA_FIELD_ENCRYPTION_KEY) {
    process.env.PRISMA_FIELD_ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "k1.aesgcm256.jLzJb-DIohP7EJD3wGAI0ihfSttYkWuRJCg-ZxTVdlk";
}

const extraDecryptionKeys = (process.env.PRISMA_FIELD_DECRYPTION_KEYS || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

const allKeys = Array.from(new Set([process.env.PRISMA_FIELD_ENCRYPTION_KEY, ...extraDecryptionKeys]));
const activeKeychain = makeKeychainSync(allKeys);
const warnedMissingFingerprints = new Set<string>();

function sanitizeUnavailableCiphertext(node: unknown, seen = new WeakSet<object>()): void {
    if (!node || typeof node !== "object") return;
    if (node instanceof Date || Buffer.isBuffer(node)) return;
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
            const item = node[i];
            if (typeof item === "string" && parseCloakedString(item)) {
                try {
                    findKeyForMessage(item, activeKeychain);
                } catch {
                    node[i] = null;
                }
            } else {
                sanitizeUnavailableCiphertext(item, seen);
            }
        }
        return;
    }

    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
        const val = record[key];
        if (typeof val === "string") {
            if (parseCloakedString(val)) {
                try {
                    findKeyForMessage(val, activeKeychain);
                } catch {
                    const fp = getMessageKeyFingerprint(val) || "unknown";
                    const warnKey = `${key}:${fp}`;
                    if (!warnedMissingFingerprints.has(warnKey)) {
                        warnedMissingFingerprints.add(warnKey);
                        console.warn(
                            `[prisma-field-encryption] Field "${key}" contains ciphertext encrypted with key fingerprint "${fp}" which is not in the active environment keychain. Returning null safely without altering DB.`
                        );
                    }
                    record[key] = null;
                }
            }
        } else {
            sanitizeUnavailableCiphertext(val, seen);
        }
    }
}

export const baseClient = new PrismaClient({
    datasources: {
        db: {
            url: process.env.DATABASE_URL
        }
    }
});

// Note on Prisma $extends layering:
// The inner-most query wrapper receives raw DB results first.
// Placing unavailableCiphertextGuard after fieldEncryptionExtension ensures
// unreadable historical ciphertext is sanitized to null before decryptOnRead logs errors
// or exposes raw ciphertext strings as secrets, while keeping DB records intact.
const unavailableCiphertextGuard = Prisma.defineExtension({
    name: 'unavailable-ciphertext-guard',
    query: {
        $allModels: {
            async $allOperations({ args, query }) {
                const result = await query(args);
                sanitizeUnavailableCiphertext(result);
                return result;
            }
        }
    }
});

const prisma = baseClient
    .$extends(
        fieldEncryptionExtension({
            encryptionKey: process.env.PRISMA_FIELD_ENCRYPTION_KEY,
            decryptionKeys: allKeys,
        })
    )
    .$extends(unavailableCiphertextGuard);

export default prisma as any;
