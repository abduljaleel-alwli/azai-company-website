import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // Standard 96-bit IV for AES-GCM
const PREFIX = "enc:v1:";

function getMasterKey(): Buffer {
  const envKey = process.env.PRISMA_FIELD_ENCRYPTION_KEY || process.env.ENCRYPTION_KEY || process.env.JWT_SECRET || "default_super_secure_enterprise_master_key_32_bytes!!";
  // Create 32-byte hash of master key
  return crypto.createHash("sha256").update(envKey).digest();
}

/**
 * Enterprise Field-Level Encryption Service (AES-256-GCM)
 * Provides authenticated encryption with integrity verification.
 */
export class FieldEncryptionService {
  /**
   * Encrypts plaintext string into an authenticated ciphertext string:
   * Format: enc:v1:<iv_hex>:<auth_tag_hex>:<ciphertext_hex>
   */
  public static encrypt(plainText: string | number | null | undefined): string | null {
    if (plainText === null || plainText === undefined || plainText === "") {
      return null;
    }

    try {
      const textToEncrypt = String(plainText);
      // Already encrypted?
      if (textToEncrypt.startsWith(PREFIX)) {
        return textToEncrypt;
      }

      const key = getMasterKey();
      const iv = crypto.randomBytes(IV_LENGTH);
      const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

      let encrypted = cipher.update(textToEncrypt, "utf8", "hex");
      encrypted += cipher.final("hex");

      const authTag = cipher.getAuthTag().toString("hex");

      return `${PREFIX}${iv.toString("hex")}:${authTag}:${encrypted}`;
    } catch (err) {
      console.error("[FieldEncryptionService] Encryption failure:", err);
      return String(plainText); // Safe fallback
    }
  }

  /**
   * Decrypts ciphertext back to plaintext. If not encrypted with prefix, returns original string.
   */
  public static decrypt(cipherString: string | null | undefined): string | null {
    if (!cipherString) return null;
    if (!cipherString.startsWith(PREFIX)) {
      return cipherString; // Legacy or plaintext value
    }

    try {
      const content = cipherString.slice(PREFIX.length);
      const [ivHex, tagHex, encryptedHex] = content.split(":");

      if (!ivHex || !tagHex || !encryptedHex) {
        return cipherString;
      }

      const key = getMasterKey();
      const iv = Buffer.from(ivHex, "hex");
      const authTag = Buffer.from(tagHex, "hex");

      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encryptedHex, "hex", "utf8");
      decrypted += decipher.final("utf8");

      return decrypted;
    } catch (err) {
      console.error("[FieldEncryptionService] Decryption/Authentication tag mismatch:", err);
      return "[DECRYPTION_FAILED_INTEGRITY_TAMPERED]";
    }
  }

  /**
   * Masks a sensitive string for safe UI presentation (e.g., phone: "+966 50 *** 1234")
   */
  public static mask(plainText: string | null | undefined): string {
    if (!plainText) return "";
    const str = this.decrypt(plainText) || "";
    if (str.length <= 4) return "****";
    const start = str.slice(0, 3);
    const end = str.slice(-2);
    return `${start}***${end}`;
  }
}
