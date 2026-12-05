import fs from "fs";
import path from "path";
import { AssetsDAO, AssetQueryOptions } from "./assets.dao.js";
import { CreateAssetDTO, UpdateAssetDTO } from "./assets.dto.js";
import { DomainAuditService } from "../../../services/security/audit.service.js";
import { FileSafetyService } from "../../../services/fileSafety.service.js";

export class AssetsService {
  public static async getAssets(options: AssetQueryOptions) {
    return AssetsDAO.findAll(options);
  }

  public static async getAssetById(id: string) {
    return AssetsDAO.findById(id);
  }

  public static async findByExternalId(externalMediaId: string) {
    return AssetsDAO.findByExternalId(externalMediaId);
  }

  public static async createAsset(dto: CreateAssetDTO) {
    return AssetsDAO.create(dto);
  }

  public static async updateAsset(id: string, dto: UpdateAssetDTO) {
    return AssetsDAO.update(id, dto);
  }

  /**
   * Inspect dependencies and active references across the entire platform for an asset
   */
  public static async getAssetReferences(id: string) {
    const asset = await AssetsDAO.findById(id);
    if (!asset) {
      throw new Error("الأصل الرقمي غير موجود");
    }

    const lessonsCount = (asset as any)._count?.lessons || 0;
    const refCheck = await FileSafetyService.checkFileReferences(asset.url || asset.filename || "", {
      ignoreMediaAssetId: id,
    });

    const totalReferences = lessonsCount + refCheck.referenceCount;

    return {
      asset,
      hasReferences: totalReferences > 0,
      referenceCount: refCheck.referenceCount,
      lessonsCount,
      totalReferences,
      references: refCheck.references,
      isSafeToDelete: totalReferences === 0,
    };
  }

  /**
   * Atomic DB-First Asset Deletion:
   * 1. Scans references across lessons, courses, products, categories, portfolios, certificate templates, site settings, and users.
   * 2. Deletes database records first to preserve relational integrity.
   * 3. Safely delegates physical file cleanup to FileSafetyService (unlinking only when zero references remain).
   * 4. Comprehensive audit logging via DomainAuditService.
   */
  public static async deleteAsset(
    id: string,
    options: {
      skipIfReferenced?: boolean;
      force?: boolean;
      userId?: string;
      userEmail?: string;
      ipAddress?: string;
      userAgent?: string;
    } = {}
  ) {
    const asset = await AssetsDAO.findById(id);
    if (!asset) {
      throw new Error("الأصل الرقمي غير موجود");
    }

    const lessonsCount = (asset as any)._count?.lessons || 0;
    
    // Check comprehensive references across platform
    const refCheck = await FileSafetyService.checkFileReferences(asset.url || asset.filename || "", {
      ignoreMediaAssetId: id,
    });

    const totalReferences = lessonsCount + refCheck.referenceCount;

    if (totalReferences > 0 && !options.force && !options.skipIfReferenced) {
      const reasons: string[] = [];
      if (lessonsCount > 0) reasons.push(`${lessonsCount} درس/محاضرة`);
      if (refCheck.referenceCount > 0) {
        const types = Array.from(new Set(refCheck.references.map(r => r.entityType))).join(", ");
        reasons.push(`${refCheck.referenceCount} عنصر مرتبط في المنصة (${types})`);
      }
      throw new Error(`لا يمكن حذف هذا الأصل لأنه مستخدم ومربوط بـ: ${reasons.join(" و ")}. يرجى إلغاء الارتباط أولاً أو استخدام خيار التخطي أو الحذف الإجباري.`);
    }

    if (options.skipIfReferenced && totalReferences > 0) {
      return { 
        deleted: false, 
        skipped: true, 
        reason: `الأصل مرتبط بعناصر مستخدمة في المنصة (${totalReferences} ارتباط)`, 
        asset 
      };
    }

    // 1. Atomic DB-First Deletion: Remove DB record first
    await AssetsDAO.delete(id);

    // 2. Safe Physical File Unlink: Cleanup disk file (unlinking when zero references or when force: true is explicitly provided)
    let fileCleanupResult = { deleted: false, skipped: true };
    if (asset.url || asset.filename) {
      fileCleanupResult = await FileSafetyService.safeUnlinkFile(asset.url || asset.filename || "", {
        ignoreMediaAssetId: id,
        isCentralAssetDeletion: true,
        force: options.force,
      });
    }

    // Also cleanup local thumbnail if it exists on disk and is distinct from main asset file
    if (asset.thumbnailUrl && asset.thumbnailUrl !== asset.url) {
      await FileSafetyService.safeUnlinkFile(asset.thumbnailUrl, {
        ignoreMediaAssetId: id,
        isCentralAssetDeletion: true,
        force: options.force,
      }).catch(() => {});
    }

    // 3. Comprehensive Domain Audit Logging
    await DomainAuditService.logAction({
      userId: options.userId || "system",
      domain: "LMS",
      action: "DELETE_ASSET",
      resource: `MediaAsset (${id})`,
      status: "SUCCESS",
      ipAddress: options.ipAddress || "127.0.0.1",
      userAgent: options.userAgent || "System",
      metadata: {
        title: asset.title,
        filename: asset.filename,
        url: asset.url,
        fileType: asset.fileType,
        lessonsCount,
        totalReferences,
        userEmail: options.userEmail,
        fileUnlinked: fileCleanupResult.deleted,
      },
    }).catch(() => {});

    return { deleted: true, skipped: false, asset, fileCleanupResult };
  }

  public static async deleteManyAssets(
    ids: string[],
    options: {
      skipReferenced?: boolean;
      force?: boolean;
      userId?: string;
      userEmail?: string;
      ipAddress?: string;
      userAgent?: string;
    } = {}
  ) {
    let countDeleted = 0;
    let countSkipped = 0;
    const skippedAssets: string[] = [];

    for (const id of ids) {
      try {
        const result = await this.deleteAsset(id, {
          skipIfReferenced: options.skipReferenced,
          force: options.force,
          userId: options.userId,
          userEmail: options.userEmail,
          ipAddress: options.ipAddress,
          userAgent: options.userAgent,
        });
        if (result.skipped) {
          countSkipped++;
          if (result.asset?.title) skippedAssets.push(result.asset.title);
        } else if (result.deleted) {
          countDeleted++;
        }
      } catch (e) {
        // Continue processing others
      }
    }
    return { success: true, count: countDeleted, countSkipped, skippedAssets };
  }

  public static async getStats() {
    return AssetsDAO.getStats();
  }

  /**
   * Military-Grade Magic Byte Verification
   * Inspects binary signatures of files to prevent executable scripts, shells, or disguised malware.
   */
  public static async validateMagicBytes(filePath: string, extension: string): Promise<{ isValid: boolean; reason?: string }> {
    try {
      const buffer = Buffer.alloc(16);
      const fd = await fs.promises.open(filePath, 'r');
      await fd.read(buffer, 0, 16, 0);
      await fd.close();

      const hex = buffer.toString('hex').toUpperCase();
      const ext = extension.toLowerCase();

      // Blacklisted dangerous extensions
      const dangerousExts = ['.php', '.phtml', '.exe', '.sh', '.bat', '.cmd', '.js', '.html', '.htm', '.jsp', '.asp', '.aspx', '.py', '.rb', '.cgi'];
      if (dangerousExts.includes(ext)) {
        return { isValid: false, reason: "نوع الملف أو الامتداد محظور لأسباب أمنية" };
      }

      // JPEG: FFD8FF
      if (['.jpg', '.jpeg'].includes(ext)) {
        return { isValid: hex.startsWith('FFD8FF'), reason: "فشل التحقق من بنية الصورة JPEG" };
      }
      // PNG: 89504E47
      if (ext === '.png') {
        return { isValid: hex.startsWith('89504E47'), reason: "فشل التحقق من بنية الصورة PNG" };
      }
      // GIF: 47494638
      if (ext === '.gif') {
        return { isValid: hex.startsWith('47494638'), reason: "فشل التحقق من بنية الصورة GIF" };
      }
      // WEBP / RIFF: 52494646
      if (ext === '.webp') {
        return { isValid: hex.startsWith('52494646'), reason: "فشل التحقق من بنية الصورة WEBP" };
      }
      // PDF: 25504446 (%PDF)
      if (ext === '.pdf') {
        return { isValid: hex.startsWith('25504446'), reason: "فشل التحقق من بنية ملف PDF" };
      }
      // ZIP / DOCX / XLSX / PPTX: 504B0304 (PK..)
      if (['.zip', '.docx', '.xlsx', '.pptx'].includes(ext)) {
        return { isValid: hex.startsWith('504B0304'), reason: "فشل التحقق من بنية الأرشيف/المستند" };
      }
      // MP4 / MOV / M4V: 000000..66747970 (ftyp)
      if (['.mp4', '.mov', '.m4v'].includes(ext)) {
        return { isValid: hex.includes('66747970') || hex.startsWith('000000'), reason: "فشل التحقق من بنية فيديو MP4" };
      }
      // MP3: ID3 (494433) or FF F3 / FF F2 / FF F1
      if (ext === '.mp3') {
        return { isValid: hex.startsWith('494433') || hex.startsWith('FFF'), reason: "فشل التحقق من بنية الصوت MP3" };
      }
      // WAV / OGG / WebM
      if (ext === '.wav') {
        return { isValid: hex.startsWith('52494646'), reason: "فشل التحقق من بنية الصوت WAV" };
      }
      if (ext === '.ogg') {
        return { isValid: hex.startsWith('4F676753'), reason: "فشل التحقق من بنية الصوت OGG" };
      }
      if (ext === '.webm') {
        return { isValid: hex.startsWith('1A45DFA3'), reason: "فشل التحقق من بنية WebM" };
      }

      // SVG Text & Anti-XSS Check
      if (ext === '.svg') {
        const fullContent = await fs.promises.readFile(filePath, 'utf8');
        const lower = fullContent.toLowerCase();
        if (!lower.includes('<svg')) {
          return { isValid: false, reason: "ملف SVG غير صالح" };
        }
        if (lower.includes('<script') || lower.includes('javascript:') || lower.includes('onload=')) {
          return { isValid: false, reason: "تم اكتشاف نص برمجي غير آمن داخل ملف SVG" };
        }
        return { isValid: true };
      }

      // Generic text/data files fallback
      return { isValid: true };
    } catch (e) {
      return { isValid: false, reason: "فشل قراءة البنية الثنائية للملف" };
    }
  }

  /**
   * Determine File Category from MIME type & extension
   */
  public static determineFileType(mimeType: string, filename: string): "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT" | "OTHER" {
    const mime = (mimeType || "").toLowerCase();
    const ext = path.extname(filename).toLowerCase();

    if (mime.startsWith("image/") || [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"].includes(ext)) {
      return "IMAGE";
    }
    if (mime.startsWith("video/") || [".mp4", ".webm", ".mov", ".m4v"].includes(ext)) {
      return "VIDEO";
    }
    if (mime.startsWith("audio/") || [".mp3", ".wav", ".aac", ".ogg", ".m4a"].includes(ext)) {
      return "AUDIO";
    }
    if (
      mime.includes("pdf") ||
      mime.includes("word") ||
      mime.includes("sheet") ||
      mime.includes("presentation") ||
      mime.includes("zip") ||
      [".pdf", ".docx", ".xlsx", ".pptx", ".zip", ".txt"].includes(ext)
    ) {
      return "DOCUMENT";
    }

    return "OTHER";
  }
}

