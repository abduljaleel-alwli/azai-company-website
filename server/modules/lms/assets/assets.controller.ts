import { Response } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { AuthRequest } from "../../../middlewares/auth.js";
import { AssetsService } from "./assets.service.js";
import { VaasProviderFactory } from "../../../services/lms/vaasProvider.js";
import { createAssetDTOSchema, updateAssetDTOSchema } from "./assets.dto.js";
import { z } from "zod";
import prisma from "../../../models/prisma.js";
import { FileSafetyService } from "../../../services/fileSafety.service.js";

// Ensure Base Upload and Chunk Directories Exist
FileSafetyService.ensureBaseDirectories();
const uploadDir = path.join(process.cwd(), "uploads");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    const cleanName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
    const uniqueName = `asset_${cleanName}_${Date.now()}_${crypto.randomBytes(8).toString("hex")}${ext}`;
    cb(null, uniqueName);
  },
});

export const multerUpload = multer({
  storage,
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1 GB max for large files
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const dangerousExts = [".php", ".phtml", ".exe", ".sh", ".bat", ".cmd", ".js", ".html", ".htm", ".jsp", ".asp", ".aspx", ".py", ".rb", ".cgi"];
    if (dangerousExts.includes(ext)) {
      cb(new Error(`نوع الملف (${ext}) محظور لأسباب أمنية`));
    } else {
      cb(null, true);
    }
  },
});

export class AssetsController {
  public static async getMediaAssets(req: AuthRequest, res: Response) {
    try {
      const { search, fileType, folder, providerKey, sortBy, page, limit } = req.query;
      const result = await AssetsService.getAssets({
        search: search as string,
        fileType: fileType as string,
        folder: folder as string,
        providerKey: providerKey as string,
        sortBy: sortBy as string,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 24,
      });

      return res.json(result);
    } catch (err: any) {
      console.error("AssetsController.getMediaAssets error:", err);
      return res.status(500).json({ error: "فشل في تحميل مكتبة الأصول الرقمية" });
    }
  }

  public static async getStats(req: AuthRequest, res: Response) {
    try {
      const stats = await AssetsService.getStats();
      return res.json({ stats });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل تحميل إحصائيات الأصول" });
    }
  }

  /**
   * Get active dependency references across all platform entities before deletion
   */
  public static async getAssetReferences(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const refData = await AssetsService.getAssetReferences(id);
      return res.json(refData);
    } catch (err: any) {
      console.error("AssetsController.getAssetReferences error:", err);
      return res.status(500).json({ error: err.message || "فشل فحص مراجع وارتباطات الأصل الرقمي" });
    }
  }

  public static async uploadFiles(req: AuthRequest, res: Response) {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      const singleFile = req.file as Express.Multer.File | undefined;

      const fileList = files && files.length > 0 ? files : singleFile ? [singleFile] : [];

      if (fileList.length === 0) {
        return res.status(400).json({ error: "لم يتم تحديد أي ملفات للرفع" });
      }

      const globalFolder = (req.body.folder || "general").trim();
      const globalTags = (req.body.tags || "").trim();

      // Support metadata array or JSON string containing per-file metadata
      let metadataList: Array<{ title?: string; tags?: string; description?: string; altText?: string; folder?: string }> = [];
      if (req.body.metadata) {
        try {
          const parsed = typeof req.body.metadata === "string" ? JSON.parse(req.body.metadata) : req.body.metadata;
          if (Array.isArray(parsed)) {
            metadataList = parsed;
          }
        } catch (e) {
          console.warn("AssetsController.uploadFiles metadata JSON parse warning:", e);
        }
      }

      const createdAssets = [];

      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const ext = path.extname(file.originalname).toLowerCase();
        
        // Military-Grade Binary Magic Byte Verification
        const verification = await AssetsService.validateMagicBytes(file.path, ext);
        if (!verification.isValid) {
          await fs.promises.unlink(file.path).catch(() => {});
          return res.status(400).json({
            error: `فشل التحقق الأمني للملف (${file.originalname}): ${verification.reason || "بنية الملف غير صالحة"}`,
          });
        }

        const fileType = AssetsService.determineFileType(file.mimetype, file.originalname);
        const url = `/uploads/${file.filename}`;

        const meta = metadataList[i] || {};
        const fileTitle = (meta.title || req.body.title || path.basename(file.originalname, ext)).trim();
        const fileTags = (meta.tags || globalTags || "").trim();
        const fileFolder = (meta.folder || globalFolder || "general").trim();
        const fileDesc = (meta.description || req.body.description || "").trim();
        const fileAltText = (meta.altText || req.body.altText || "").trim();

        const asset = await AssetsService.createAsset({
          title: fileTitle,
          filename: file.filename,
          mimeType: file.mimetype,
          fileType,
          fileSize: file.size,
          url,
          folder: fileFolder,
          tags: fileTags || null,
          description: fileDesc || null,
          altText: fileAltText || null,
          providerKey: "LOCAL",
          durationSeconds: 0,
          resolution: "1080p",
          status: "READY",
        });

        createdAssets.push(asset);
      }

      return res.status(201).json({
        message: `تم رفع ${createdAssets.length} ملف بنجاح وإضافتها للمكتبة!`,
        assets: createdAssets,
      });
    } catch (err: any) {
      console.error("AssetsController.uploadFiles error:", err);
      return res.status(500).json({ error: err.message || "حدث خطأ أثناء رفع وتحليل الملفات" });
    }
  }

  /**
   * Resumable Chunked Uploading for Large Media Assets (up to 1GB+)
   * Handles individual chunks, reassembles when complete, verifies binary magic bytes, and registers asset.
   */
  public static async uploadChunk(req: AuthRequest, res: Response) {
    let currentTmpDir: string | null = null;
    let safeFileId: string | null = null;

    try {
      const file = req.file as Express.Multer.File | undefined;
      if (!file) {
        return res.status(400).json({ error: "لم يتم استلام جزء الملف (chunk)" });
      }

      const { fileId, chunkIndex, totalChunks, filename, title, folder, tags, description, altText } = req.body;
      if (!fileId || chunkIndex === undefined || totalChunks === undefined || !filename) {
        await fs.promises.unlink(file.path).catch(() => {});
        return res.status(400).json({ error: "بيانات الجزء المرفوع (fileId, chunkIndex, totalChunks, filename) غير مكتملة" });
      }

      const total = Number(totalChunks);
      const index = Number(chunkIndex);

      if (isNaN(total) || total <= 0 || isNaN(index) || index < 0 || index >= total) {
        await fs.promises.unlink(file.path).catch(() => {});
        return res.status(400).json({ error: "بيانات ترقيم أجزاء الملف غير صالحة" });
      }

      // Safe isolated temporary directory strictly under .tmp_chunks/<safeFileId>
      try {
        currentTmpDir = FileSafetyService.getSafeChunkDirectory(String(fileId));
        safeFileId = String(fileId).replace(/[^a-zA-Z0-9_-]/g, "");
      } catch (err: any) {
        await fs.promises.unlink(file.path).catch(() => {});
        return res.status(400).json({ error: err.message || "معرف جلسة الرفع غير آمن أو غير صالح" });
      }

      if (!fs.existsSync(currentTmpDir)) {
        fs.mkdirSync(currentTmpDir, { recursive: true });
      }

      const chunkPath = path.join(currentTmpDir, `chunk_${index}`);
      await fs.promises.rename(file.path, chunkPath);

      // Verify received chunks
      let allChunksPresent = true;
      let receivedCount = 0;

      for (let i = 0; i < total; i++) {
        const cPath = path.join(currentTmpDir, `chunk_${i}`);
        if (fs.existsSync(cPath)) {
          receivedCount++;
        } else {
          allChunksPresent = false;
        }
      }

      if (!allChunksPresent) {
        return res.json({
          completed: false,
          received: receivedCount,
          total,
          message: `تم استقبال الجزء ${index + 1} من ${total}`,
        });
      }

      // All chunks received in order -> validate extension & reassemble
      const ext = path.extname(String(filename)).toLowerCase() || ".bin";
      const forbiddenChunkExts = new Set([".exe", ".sh", ".php", ".js", ".mjs", ".cjs", ".ts", ".html", ".htm", ".xhtml", ".bat", ".cmd", ".ps1", ".vbs", ".dll", ".so", ".bin", ".svg"]);
      if (forbiddenChunkExts.has(ext)) {
        if (safeFileId) FileSafetyService.cleanupChunkDirectory(safeFileId);
        return res.status(400).json({ error: `امتداد الملف (${ext}) غير مسموح به لأسباب أمنية.` });
      }
      const cleanName = path.basename(String(filename), ext).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
      const uniqueName = `asset_${cleanName}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext}`;
      const finalDestPath = path.resolve(uploadDir, uniqueName);
      if (!finalDestPath.startsWith(path.resolve(uploadDir) + path.sep)) {
        if (safeFileId) FileSafetyService.cleanupChunkDirectory(safeFileId);
        return res.status(400).json({ error: "مسار الملف النهائي غير صالح" });
      }

      const writeStream = fs.createWriteStream(finalDestPath);
      for (let i = 0; i < total; i++) {
        const cPath = path.join(currentTmpDir, `chunk_${i}`);
        if (!fs.existsSync(cPath)) {
          writeStream.close();
          if (fs.existsSync(finalDestPath)) await fs.promises.unlink(finalDestPath).catch(() => {});
          return res.status(400).json({ error: `الجزء رقم ${i} مفقود أثناء التجميع` });
        }
        const chunkData = await fs.promises.readFile(cPath);
        writeStream.write(chunkData);
      }
      writeStream.end();

      await new Promise<void>((resolve, reject) => {
        writeStream.on("finish", () => resolve());
        writeStream.on("error", reject);
      });

      // Safely cleanup only this specific chunk session folder
      if (safeFileId) {
        FileSafetyService.cleanupChunkDirectory(safeFileId);
      }

      // Binary Magic Byte Verification on assembled file
      const verification = await AssetsService.validateMagicBytes(finalDestPath, ext);
      if (!verification.isValid) {
        await fs.promises.unlink(finalDestPath).catch(() => {});
        return res.status(400).json({
          error: `فشل التحقق الأمني للملف المجمع (${filename}): ${verification.reason || "بنية الملف غير صالحة"}`,
        });
      }

      const stats = await fs.promises.stat(finalDestPath);
      const mimeType = "application/octet-stream";
      const fileType = AssetsService.determineFileType(ext.replace(".", ""), filename);
      const url = `/uploads/${uniqueName}`;

      const asset = await AssetsService.createAsset({
        title: (title || path.basename(filename, ext)).trim(),
        filename: uniqueName,
        mimeType,
        fileType,
        fileSize: stats.size,
        url,
        folder: (folder || "general").trim(),
        tags: tags ? String(tags).trim() : null,
        description: description ? String(description).trim() : null,
        altText: altText ? String(altText).trim() : null,
        providerKey: "LOCAL",
        durationSeconds: 0,
        resolution: "1080p",
        status: "READY",
      });

      return res.status(201).json({
        completed: true,
        message: "تم رفع الملف الكبير وتجميعه وفحصه أمنياً بنجاح!",
        asset,
      });
    } catch (err: any) {
      console.error("AssetsController.uploadChunk error:", err);
      return res.status(500).json({ error: err.message || "حدث خطأ أثناء معالجة الجزء المرفوع" });
    }
  }

  public static async createMediaAsset(req: AuthRequest, res: Response) {
    try {
      const parsed = createAssetDTOSchema.parse(req.body);
      const asset = await AssetsService.createAsset(parsed);
      return res.status(201).json({ message: "تم إضافة الأصل الرقمي للمكتبة بنجاح", asset });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      console.error("AssetsController.createMediaAsset error:", err);
      return res.status(500).json({ error: "فشل في إضافة الأصل الرقمي للمكتبة" });
    }
  }

  public static async updateMediaAsset(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = updateAssetDTOSchema.parse(req.body);
      const updated = await AssetsService.updateAsset(id, parsed);
      return res.json({ message: "تم تحديث بيانات الأصل بنجاح", asset: updated });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      return res.status(500).json({ error: "فشل تحديث بيانات الأصل" });
    }
  }

  public static async deleteMediaAsset(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const force = req.query.force === "true" || req.body?.force === true;
      const skipIfReferenced = req.query.skipIfReferenced === "true" || req.body?.skipIfReferenced === true;

      const result = await AssetsService.deleteAsset(id, {
        force,
        skipIfReferenced,
        userId: req.user?.id,
        userEmail: req.user?.email,
        ipAddress: req.ip || (req.headers["x-forwarded-for"] as string) || "127.0.0.1",
        userAgent: (req.headers["user-agent"] as string) || "System",
      });

      if (result.skipped) {
        return res.status(409).json({
          skipped: true,
          reason: result.reason,
          message: result.reason || "تم تخطي حذف الأصل لأنه مرتبط بدورات أو دروس قائمة",
        });
      }

      return res.json({ message: "تم حذف الأصل الرقمي وملفه بنجاح", ...result });
    } catch (err: any) {
      if (err.message && err.message.includes("مرتبط بـ")) {
        return res.status(409).json({ error: err.message });
      }
      return res.status(500).json({ error: err.message || "فشل في حذف الأصل الرقمي" });
    }
  }

  public static async bulkDeleteAssets(req: AuthRequest, res: Response) {
    try {
      const { ids, force, skipReferenced = true } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "يرجى اختيار الأصول المراد حذفها" });
      }

      const result = await AssetsService.deleteManyAssets(ids, {
        force: Boolean(force),
        skipReferenced: Boolean(skipReferenced),
        userId: req.user?.id,
        userEmail: req.user?.email,
        ipAddress: req.ip || (req.headers["x-forwarded-for"] as string) || "127.0.0.1",
        userAgent: (req.headers["user-agent"] as string) || "System",
      });

      let msg = `تم حذف ${result.count} أصل بنجاح!`;
      if (result.countSkipped > 0) {
        msg += ` (تم تخطي ${result.countSkipped} أصل لارتباطهم بدروس قائمة)`;
      }

      return res.json({ message: msg, ...result });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل الحذف الجماعي للأصول" });
    }
  }

  public static async syncBunnyVideo(req: AuthRequest, res: Response) {
    try {
      const { title, guid, libraryId, durationSeconds, resolution, thumbnailUrl, playbackUrl } = req.body;

      if (!guid || !libraryId) {
        return res.status(400).json({ error: "معرف الفيديو ومكتبة Bunny مطلوبان للمزامنة" });
      }

      const cleanGuid = String(guid).trim();
      const cleanLibId = String(libraryId).trim();

      // Check if asset already exists by externalMediaId
      const existingAsset = await AssetsService.findByExternalId(cleanGuid);

      if (existingAsset) {
        // Safe cleanup of any orphan duplicate rows created previously without linked lessons
        try {
          const duplicates = await prisma.mediaAsset.findMany({
            where: {
              externalMediaId: cleanGuid,
              id: { not: existingAsset.id },
            },
            include: {
              _count: { select: { lessons: true } },
            },
          });

          for (const dup of duplicates) {
            if (dup._count.lessons === 0) {
              await prisma.mediaAsset.delete({ where: { id: dup.id } }).catch(() => {});
            }
          }
        } catch (e) {
          // Ignore non-fatal cleanup errors
        }

        // Update existing asset with latest video metadata instead of duplicating
        const computedThumb = thumbnailUrl && !thumbnailUrl.includes("/embed/")
          ? thumbnailUrl
          : `https://iframe.mediadelivery.net/play/${cleanLibId}/${cleanGuid}/thumbnail.jpg`;

        const updatedAsset = await AssetsService.updateAsset(existingAsset.id, {
          title: title || existingAsset.title,
          libraryId: cleanLibId,
          durationSeconds: Number(durationSeconds) || existingAsset.durationSeconds,
          resolution: resolution || existingAsset.resolution,
          thumbnailUrl: computedThumb,
          playbackUrl: playbackUrl || existingAsset.playbackUrl || `https://iframe.mediadelivery.net/embed/${cleanLibId}/${cleanGuid}`,
          url: playbackUrl || existingAsset.url || `https://iframe.mediadelivery.net/embed/${cleanLibId}/${cleanGuid}`,
          status: "READY",
        });

        return res.status(200).json({
          message: "هذا الفيديو متزامن بالفعل في مكتبة الأصول، تم تحديث بياناته بنجاح دون تكرار!",
          asset: updatedAsset,
          isAlreadySynced: true,
        });
      }

      const computedThumb = thumbnailUrl && !thumbnailUrl.includes("/embed/")
        ? thumbnailUrl
        : `https://iframe.mediadelivery.net/play/${cleanLibId}/${cleanGuid}/thumbnail.jpg`;

      const asset = await AssetsService.createAsset({
        title: title || `Bunny Video (${cleanGuid})`,
        fileType: "VIDEO",
        fileSize: 0,
        providerKey: "BUNNY_STREAM",
        externalMediaId: cleanGuid,
        libraryId: cleanLibId,
        durationSeconds: Number(durationSeconds) || 0,
        resolution: resolution || "1080p",
        thumbnailUrl: computedThumb,
        playbackUrl: playbackUrl || `https://iframe.mediadelivery.net/embed/${cleanLibId}/${cleanGuid}`,
        url: playbackUrl || `https://iframe.mediadelivery.net/embed/${cleanLibId}/${cleanGuid}`,
        folder: "bunny_videos",
        status: "READY",
      });

      return res.status(201).json({
        message: "تمت مزامنة واستيراد فيديو Bunny بنجاح إلى مكتبة الأصول!",
        asset,
        isAlreadySynced: false,
      });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل استيراد ومزامنة فيديو Bunny" });
    }
  }

  /**
   * Enterprise TUS Protocol Direct Upload Initialization
   */
  public static async initiateDirectUpload(req: AuthRequest, res: Response) {
    try {
      const { title, tags, libraryId } = req.body;
      const cleanTitle = (title || "فيديو مرفوع عبر Bunny TUS").trim();

      const { provider, dbConfig } = await VaasProviderFactory.getProviderWithDbConfig("BUNNY_STREAM");

      const delegation = await provider.generateUploadDelegationToken(
        {
          userId: req.user!.id,
          title: cleanTitle,
          videoProvider: "BUNNY_STREAM",
          libraryId,
        },
        dbConfig
      );

      // Do NOT auto-create a MediaAsset record in local database to avoid clutter and duplicate entries.
      // The video will be uploaded directly to Bunny Stream VaaS. Admin can sync/import it to local DB on demand.
      return res.status(201).json({
        videoId: delegation.videoId,
        libraryId: delegation.libraryId,
        endpoint: delegation.uploadUrl,
        headers: delegation.headers,
        expiresAt: delegation.expiresAt,
        message: "تم توليد توقيع الرفع المباشر إلى Bunny Stream بنجاح!",
      });
    } catch (err: any) {
      console.error("AssetsController.initiateDirectUpload error:", err);
      return res.status(500).json({ error: "فشل في تهيئة الرفع المباشر إلى Bunny Stream" });
    }
  }

  /**
   * Finalize Direct Upload Sync After TUS Completion
   */
  public static async completeDirectUpload(req: AuthRequest, res: Response) {
    try {
      const { assetId, videoId, libraryId } = req.body;
      if (!videoId) {
        return res.status(400).json({ error: "معرف الفيديو مطلوب لإتمام المزامنة" });
      }

      const { provider, dbConfig } = await VaasProviderFactory.getProviderWithDbConfig("BUNNY_STREAM");
      const targetLibId = libraryId || "1001";

      const statusData = await (provider as any).fetchVideoStatus?.(targetLibId, videoId, dbConfig);

      let updatedAsset = null;
      if (assetId) {
        const updateData: any = {
          status: statusData?.statusName || "PROCESSING",
        };

        if (statusData) {
          if (statusData.length > 0) updateData.durationSeconds = statusData.length;
          if (statusData.width && statusData.height) updateData.resolution = `${statusData.width}x${statusData.height}`;
          if (statusData.storageSize > 0) updateData.fileSize = statusData.storageSize;
          if (statusData.thumbnailUrl) updateData.thumbnailUrl = statusData.thumbnailUrl;
        }

        updatedAsset = await AssetsService.updateAsset(assetId, updateData);
      }

      return res.json({
        message: "تم إتمام الرفع المباشر على Bunny Stream بنجاح!",
        asset: updatedAsset,
        statusData,
        videoId,
        libraryId: targetLibId,
      });
    } catch (err: any) {
      console.error("AssetsController.completeDirectUpload error:", err);
      return res.status(500).json({ error: "فشل في تحديث حالة الفيديو بعد الرفع المباشر" });
    }
  }

  /**
   * Check Dynamic Transcode & Processing Status
   */
  public static async checkAssetStatus(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const { AssetsService } = await import("./assets.service.js");
      const prisma = (await import("../../../models/prisma.js")).default;
      
      const asset = await prisma.mediaAsset.findUnique({ where: { id } });
      if (!asset) {
        return res.status(404).json({ error: "الأصل الرقمي غير موجود" });
      }

      if (asset.providerKey === "BUNNY_STREAM" && asset.externalMediaId && asset.libraryId) {
        const { provider, dbConfig } = await VaasProviderFactory.getProviderWithDbConfig("BUNNY_STREAM");
        const statusData = await (provider as any).fetchVideoStatus?.(asset.libraryId, asset.externalMediaId, dbConfig);

        if (statusData) {
          const updateData: any = {};
          if (statusData.statusName && statusData.statusName !== asset.status) {
            updateData.status = statusData.statusName;
          }
          if (statusData.length > 0 && statusData.length !== asset.durationSeconds) {
            updateData.durationSeconds = statusData.length;
          }
          if (statusData.width && statusData.height) {
            updateData.resolution = `${statusData.width}x${statusData.height}`;
          }
          if (statusData.storageSize > 0 && statusData.storageSize !== asset.fileSize) {
            updateData.fileSize = statusData.storageSize;
          }

          if (Object.keys(updateData).length > 0) {
            const updated = await AssetsService.updateAsset(id, updateData);
            return res.json({ asset: updated, synced: true });
          }
        }
      }

      return res.json({ asset, synced: false });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في جلب حالة الأصل الرقمي" });
    }
  }
}

