import fs from "fs";
import path from "path";
import prisma from "../models/prisma.js";

const UPLOAD_ROOT_DIR = path.resolve(process.cwd(), "uploads");
const TMP_CHUNKS_DIR = path.resolve(UPLOAD_ROOT_DIR, ".tmp_chunks");
const AVATARS_DIR = path.resolve(UPLOAD_ROOT_DIR, "avatars");

export interface EntityReference {
  entityType:
    | "MediaAsset"
    | "Course"
    | "Lesson"
    | "Product"
    | "Category"
    | "Portfolio"
    | "SiteSettings"
    | "CertificateTemplate"
    | "User";
  id: string;
  field: string;
  title?: string;
}

export interface FileReferenceCheckResult {
  hasReferences: boolean;
  referenceCount: number;
  references: EntityReference[];
  isSafeToDelete: boolean;
}

export class FileSafetyService {
  /**
   * Ensure uploads root, avatars, and temporary chunk directories exist safely
   */
  public static ensureBaseDirectories(): void {
    if (!fs.existsSync(UPLOAD_ROOT_DIR)) {
      fs.mkdirSync(UPLOAD_ROOT_DIR, { recursive: true });
    }
    if (!fs.existsSync(TMP_CHUNKS_DIR)) {
      fs.mkdirSync(TMP_CHUNKS_DIR, { recursive: true });
    }
    if (!fs.existsSync(AVATARS_DIR)) {
      fs.mkdirSync(AVATARS_DIR, { recursive: true });
    }
  }

  /**
   * Validate that a target path is strictly within the allowed uploads directory.
   * Prevents directory traversal attacks, root deletions, and arbitrary file unlinking.
   */
  public static isSafeUploadPath(targetPath: string): boolean {
    if (!targetPath || typeof targetPath !== "string") return false;

    // Disallow null bytes
    if (targetPath.includes("\0")) return false;

    const resolved = path.resolve(
      targetPath.startsWith(UPLOAD_ROOT_DIR) ? targetPath : path.join(process.cwd(), targetPath)
    );

    // Must be strictly inside UPLOAD_ROOT_DIR and not the root directory itself
    const relative = path.relative(UPLOAD_ROOT_DIR, resolved);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
      return false;
    }

    // Must not be the protected base root or chunk root directories
    if (resolved === UPLOAD_ROOT_DIR || resolved === TMP_CHUNKS_DIR) {
      return false;
    }

    return true;
  }

  /**
   * Checks whether the asset path is a default system placeholder, remote URL, or protected path
   */
  public static isDefaultOrProtectedAsset(urlOrPath: string): boolean {
    if (!urlOrPath || typeof urlOrPath !== "string") return true;
    const clean = urlOrPath.trim().toLowerCase();

    // Remote URLs or data URLs are not local physical files
    if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:") || clean.startsWith("blob:")) {
      return true;
    }

    // System placeholders & defaults
    if (
      clean.includes("default-avatar") ||
      clean.includes("placeholder") ||
      clean.includes("default_logo") ||
      clean.includes("system-asset") ||
      clean === "/logo.png" ||
      clean === "/favicon.ico"
    ) {
      return true;
    }

    return false;
  }

  /**
   * Normalize an asset URL or filesystem path to standard database relative format (e.g. /uploads/filename.ext)
   */
  public static normalizeUrl(urlOrPath: string): string {
    if (!urlOrPath) return "";
    const clean = urlOrPath.trim().replace(/\\/g, "/");
    if (clean.startsWith("/uploads/")) return clean;
    if (clean.startsWith("uploads/")) return `/${clean}`;
    const filename = path.basename(clean);
    return `/uploads/${filename}`;
  }

  /**
   * Check if a file is managed by the Central Platform Assets System (MediaAsset)
   */
  public static async isManagedMediaAsset(urlOrFilename: string, ignoreAssetId?: string): Promise<boolean> {
    const normUrl = this.normalizeUrl(urlOrFilename);
    const filename = path.basename(normUrl);

    const asset = await prisma.mediaAsset.findFirst({
      where: {
        AND: [
          ignoreAssetId ? { id: { not: ignoreAssetId } } : {},
          {
            OR: [
              { url: normUrl },
              { filename: filename },
              { thumbnailUrl: normUrl },
            ],
          },
        ],
      },
      select: { id: true },
    });

    return !!asset;
  }

  /**
   * Comprehensively scan across all platform entities (MediaAsset, Course, Lesson, Product, Category, Portfolio, SiteSettings, CertificateTemplate, User)
   * to determine if any active database record is referencing this file.
   */
  public static async checkFileReferences(
    urlOrFilename: string,
    options: {
      ignoreMediaAssetId?: string;
      ignoreEntityType?: string;
      ignoreEntityId?: string;
    } = {}
  ): Promise<FileReferenceCheckResult> {
    const normUrl = this.normalizeUrl(urlOrFilename);
    const filename = path.basename(normUrl);
    const references: EntityReference[] = [];

    if (!filename || filename === "." || filename === "..") {
      return { hasReferences: false, referenceCount: 0, references: [], isSafeToDelete: false };
    }

    // 1. Check other MediaAsset records
    const otherAssets = await prisma.mediaAsset.findMany({
      where: {
        AND: [
          options.ignoreMediaAssetId ? { id: { not: options.ignoreMediaAssetId } } : {},
          {
            OR: [
              { url: normUrl },
              { filename: filename },
              { thumbnailUrl: normUrl },
            ],
          },
        ],
      },
      select: { id: true, title: true },
    });

    for (const a of otherAssets) {
      if (options.ignoreEntityType === "MediaAsset" && options.ignoreEntityId === a.id) continue;
      references.push({
        entityType: "MediaAsset",
        id: a.id,
        field: "url/filename",
        title: a.title,
      });
    }

    // 2. Check Courses (thumbnail, accreditationLogoUrl)
    const courses = await prisma.course.findMany({
      where: {
        OR: [
          { thumbnail: { contains: filename } },
          { accreditationLogoUrl: { contains: filename } },
        ],
      },
      select: { id: true, title: true, thumbnail: true, accreditationLogoUrl: true },
    });
    for (const c of courses) {
      if (options.ignoreEntityType === "Course" && options.ignoreEntityId === c.id) continue;
      const field = (c.thumbnail && c.thumbnail.includes(filename)) ? "thumbnail" : "accreditationLogoUrl";
      references.push({
        entityType: "Course",
        id: c.id,
        field,
        title: c.title,
      });
    }

    // 3. Check Lessons (mediaAssetId matching asset or videoId containing filename)
    const lessonConditions: any[] = [{ videoId: { contains: filename } }];
    if (options.ignoreMediaAssetId) {
      lessonConditions.push({ mediaAssetId: options.ignoreMediaAssetId });
    }
    const lessons = await prisma.lesson.findMany({
      where: {
        OR: lessonConditions,
      },
      select: { id: true, title: true, videoId: true },
    });
    for (const l of lessons) {
      if (options.ignoreEntityType === "Lesson" && options.ignoreEntityId === l.id) continue;
      references.push({
        entityType: "Lesson",
        id: l.id,
        field: "video/mediaAssetId",
        title: l.title,
      });
    }

    // 4. Check Products (image)
    const products = await prisma.product.findMany({
      where: {
        image: { contains: filename },
      },
      select: { id: true, name: true },
    });
    for (const p of products) {
      if (options.ignoreEntityType === "Product" && options.ignoreEntityId === p.id) continue;
      references.push({
        entityType: "Product",
        id: p.id,
        field: "image",
        title: p.name,
      });
    }

    // 5. Check Categories (image)
    const categories = await prisma.category.findMany({
      where: {
        image: { contains: filename },
      },
      select: { id: true, name: true },
    });
    for (const cat of categories) {
      if (options.ignoreEntityType === "Category" && options.ignoreEntityId === cat.id) continue;
      references.push({
        entityType: "Category",
        id: cat.id,
        field: "image",
        title: cat.name,
      });
    }

    // 6. Check Portfolios (image / images)
    const portfolios = await prisma.portfolio.findMany({
      where: {
        OR: [
          { image: { contains: filename } },
          { images: { contains: filename } },
        ],
      },
      select: { id: true, title: true },
    });
    for (const port of portfolios) {
      if (options.ignoreEntityType === "Portfolio" && options.ignoreEntityId === port.id) continue;
      references.push({
        entityType: "Portfolio",
        id: port.id,
        field: "image/images",
        title: port.title,
      });
    }

    // 7. Check Site Settings (logo, favicon)
    const settings = await prisma.siteSettings.findFirst({
      where: {
        OR: [
          { logo: { contains: filename } },
          { favicon: { contains: filename } },
        ],
      },
      select: { id: true, siteName: true, logo: true, favicon: true },
    });
    if (settings) {
      if (settings.logo && settings.logo.includes(filename)) {
        references.push({
          entityType: "SiteSettings",
          id: settings.id,
          field: "logo",
          title: settings.siteName,
        });
      }
      if (settings.favicon && settings.favicon.includes(filename)) {
        references.push({
          entityType: "SiteSettings",
          id: settings.id,
          field: "favicon",
          title: settings.siteName,
        });
      }
    }

    // 8. Check Certificate Templates (bgImageUrl, signatureImageUrl, accreditationLogoUrl)
    const certTemplates = await prisma.certificateTemplate.findMany({
      where: {
        OR: [
          { bgImageUrl: { contains: filename } },
          { signatureImageUrl: { contains: filename } },
          { accreditationLogoUrl: { contains: filename } },
        ],
      },
      select: { id: true, name: true },
    });
    for (const t of certTemplates) {
      if (options.ignoreEntityType === "CertificateTemplate" && options.ignoreEntityId === t.id) continue;
      references.push({
        entityType: "CertificateTemplate",
        id: t.id,
        field: "bgImageUrl/signature/accreditation",
        title: t.name,
      });
    }

    // 9. Check Users (avatar)
    const users = await prisma.user.findMany({
      where: {
        avatar: { contains: filename },
      },
      select: { id: true, name: true, email: true },
    });
    for (const u of users) {
      if (options.ignoreEntityType === "User" && options.ignoreEntityId === u.id) continue;
      references.push({
        entityType: "User",
        id: u.id,
        field: "avatar",
        title: `${u.name} (${u.email})`,
      });
    }

    return {
      hasReferences: references.length > 0,
      referenceCount: references.length,
      references,
      isSafeToDelete: references.length === 0,
    };
  }

  /**
   * Safe Unlinking: Only unlinks physical disk files when total active platform references are exactly zero,
   * or when force: true is explicitly requested by an authorized administrator.
   * Protects system placeholders, non-local paths, and isolated roots.
   */
  public static async safeUnlinkFile(
    urlOrPath: string,
    options: {
      ignoreMediaAssetId?: string;
      isCentralAssetDeletion?: boolean;
      force?: boolean;
    } = {}
  ): Promise<{ deleted: boolean; skipped: boolean; reason?: string; references?: EntityReference[] }> {
    if (!urlOrPath) {
      return { deleted: false, skipped: true, reason: "EMPTY_PATH" };
    }

    // Check if protected default placeholder or external URL
    if (this.isDefaultOrProtectedAsset(urlOrPath)) {
      return { deleted: false, skipped: true, reason: "PROTECTED_OR_REMOTE_ASSET" };
    }

    const normUrl = this.normalizeUrl(urlOrPath);
    const filename = path.basename(normUrl);
    
    // Check possible local disk locations (standard uploads, avatars subfolder, or direct paths)
    let diskPath = path.resolve(UPLOAD_ROOT_DIR, filename);
    if (!fs.existsSync(diskPath) && fs.existsSync(path.resolve(AVATARS_DIR, filename))) {
      diskPath = path.resolve(AVATARS_DIR, filename);
    }
    if (!fs.existsSync(diskPath)) {
      const directRel = path.resolve(urlOrPath.startsWith("/") ? path.join(process.cwd(), urlOrPath) : path.join(process.cwd(), "uploads", urlOrPath));
      if (fs.existsSync(directRel)) {
        diskPath = directRel;
      }
    }

    // Validate path containment (must be within uploads root)
    if (!this.isSafeUploadPath(diskPath)) {
      return { deleted: false, skipped: true, reason: "INVALID_OR_UNSAFE_PATH" };
    }

    // Check if file exists on disk
    if (!fs.existsSync(diskPath)) {
      return { deleted: false, skipped: true, reason: "FILE_DOES_NOT_EXIST" };
    }

    // Guard against non-central controllers deleting central assets unless explicitly forced
    if (!options.isCentralAssetDeletion && !options.force) {
      const isManaged = await this.isManagedMediaAsset(filename, options.ignoreMediaAssetId);
      if (isManaged) {
        return {
          deleted: false,
          skipped: true,
          reason: "PROTECTED_CENTRAL_PLATFORM_ASSET",
        };
      }
    }

    // Cross-Entity Reference Scan: If not forced, inspect references across all platform entities before any physical file unlinking
    if (!options.force) {
      const refCheck = await this.checkFileReferences(filename, {
        ignoreMediaAssetId: options.ignoreMediaAssetId,
      });

      if (refCheck.hasReferences) {
        return {
          deleted: false,
          skipped: true,
          reason: "FILE_REFERENCED_BY_OTHER_ENTITIES",
          references: refCheck.references,
        };
      }
    }

    // Physical file unlink execution from disk
    try {
      if (fs.existsSync(diskPath)) {
        await fs.promises.unlink(diskPath);
      }
      return { deleted: true, skipped: false };
    } catch (err: any) {
      return { deleted: false, skipped: true, reason: `UNLINK_ERROR: ${err.message}` };
    }
  }

  /**
   * Alias for safeUnlinkFile for backwards compatibility
   */
  public static async safeUnlink(
    urlOrPath: string,
    options: {
      ignoreMediaAssetId?: string;
      isCentralAssetDeletion?: boolean;
      force?: boolean;
    } = {}
  ) {
    return this.safeUnlinkFile(urlOrPath, options);
  }

  /**
   * Get an isolated, validated directory path for a chunked upload
   */
  public static getSafeChunkDirectory(fileId: string): string {
    if (!fileId || typeof fileId !== "string") {
      throw new Error("معرف جلسة رفع الأجزاء (fileId) غير صالح");
    }

    const safeFileId = fileId.replace(/[^a-zA-Z0-9_-]/g, "");
    if (safeFileId.length < 6 || safeFileId.length > 128) {
      throw new Error("معرف جلسة الرفع يجب أن يكون بين 6 و 128 حرفاً أبجدياً ورقمياً");
    }

    const chunkDir = path.resolve(TMP_CHUNKS_DIR, safeFileId);

    // Must be strictly a direct subfolder of TMP_CHUNKS_DIR
    const relative = path.relative(TMP_CHUNKS_DIR, chunkDir);
    if (!relative || relative.includes("..") || path.isAbsolute(relative)) {
      throw new Error("مسار مجلد الأجزاء غير آمن");
    }

    return chunkDir;
  }

  /**
   * Safely clean up only the specific isolated chunk directory for an upload session
   */
  public static cleanupChunkDirectory(fileId: string): void {
    try {
      const chunkDir = this.getSafeChunkDirectory(fileId);
      if (fs.existsSync(chunkDir)) {
        // Double-check directory containment before removal
        const relative = path.relative(TMP_CHUNKS_DIR, chunkDir);
        if (relative && !relative.includes("..") && chunkDir !== TMP_CHUNKS_DIR && chunkDir !== UPLOAD_ROOT_DIR) {
          fs.rmSync(chunkDir, { recursive: true, force: true });
        }
      }
    } catch (e) {
      console.warn("FileSafetyService.cleanupChunkDirectory warning:", e);
    }
  }
}
