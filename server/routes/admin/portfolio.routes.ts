import { Router } from "express";
import prisma from "../../models/prisma.js";
import { notifyDashboardClients } from "../admin.js";
import { portfolioSchema, updatePortfolioSchema } from "../../../shared/validations.js";
import sanitizeHtml from "sanitize-html";
import { AuthRequest } from "../../middlewares/auth.js";
import { portfolioCacheManager } from "../store.js";
import { clearSeoCache } from "../../services/seo.service.js";
import { clearSsrCache } from "../../services/ssr.service.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import * as crypto from "crypto";
import { StorageSafetyService } from "../../services/storage/storageSafety.service.js";

export const router = Router();

const sanitizeInput = (desc: string) => sanitizeHtml(desc, {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat([ 'img' ]),
});

const logAudit = async (req: AuthRequest, action: string, details: any) => {
  if (!req.user) return;
  try {
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action,
        details: JSON.stringify(details),
        ipAddress: req.ip || req.socket.remoteAddress,
        userAgent: req.get('User-Agent'),
      }
    });
  } catch (err) {
    console.error("Audit log failed:", err);
  }
};

const storage = multer.memoryStorage();
const maxUploadSize = process.env.MAX_UPLOAD_SIZE_MB ? parseInt(process.env.MAX_UPLOAD_SIZE_MB) * 1024 * 1024 : 5 * 1024 * 1024;
const upload = multer({ storage, limits: { fileSize: maxUploadSize } });

function validateMagicBytesFromBuffer(buffer: Buffer, ext: string): boolean {
  try {
    if (ext === '.svg') {
      const raw = buffer.toString('utf8');
      if (!raw.toLowerCase().includes('<svg')) return false;
      if (/<script[\s>]|<\/script>|javascript:|data:text\/html|<foreignobject|<iframe|<object|<embed|\bon[a-z]+\s*=/i.test(raw)) {
        return false;
      }
      return true;
    }
    const hex = buffer.toString('hex', 0, 8).toUpperCase();
    if (hex.startsWith('255044462D')) return true; // PDF
    if (hex.startsWith('FFD8FF')) return true; // JPEG
    if (hex.startsWith('89504E470D0A1A0A')) return true; // PNG
    if (hex.startsWith('0000002066747970')) return true; // MP4
    if (hex.startsWith('47494638')) return true; // GIF
    if (hex.startsWith('52494646')) return true; // WEBP/WAV (RIFF)
    if (hex.startsWith('00000100')) return true; // ICO
    return false;
  } catch (e) {
    return false;
  }
}

router.get("/", async (req, res, next) => {
   try {
     const { page = '1', limit = '10', search = '', status = '', category = '' } = req.query;
     const pageNum = parseInt(page as string, 10);
     const limitNum = parseInt(limit as string, 10);
     const skip = (pageNum - 1) * limitNum;
     const where: any = {};
     if (search) where.title = { contains: search as string };
     if (status) where.status = status;
     if (category) where.category = { contains: category as string };

     const items = await prisma.portfolio.findMany({
       where, skip, take: limitNum,
       select: { id: true, title: true, status: true, category: true, description: true, image: true, displayOrder: true, createdAt: true },
       orderBy: [{ displayOrder: 'desc' }, { createdAt: 'desc' }]
     });
     const total = await prisma.portfolio.count({ where });
     res.json({ data: items, pagination: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) } });
   } catch(e) { next(e); }
});

router.get("/:id", async (req, res, next) => {
    try {
        const p = await prisma.portfolio.findUnique({
            where: { id: req.params.id },
            select: { id: true, title: true, description: true, image: true, images: true, status: true, category: true, clientName: true, completionDate: true, projectDuration: true, displayOrder: true }
        });
        if (!p) return res.status(404).json({error: "Not found"});
        res.json(p);
    } catch(e) { next(e); }
});

router.post("/", upload.fields([{ name: 'imageFile', maxCount: 1 }, { name: 'extraImagesFile', maxCount: 10 }]), async (req: AuthRequest, res, next) => {
   const filesWritten: string[] = [];
   try {
     const uploadDir = path.join(process.cwd(), "uploads");
     if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

     const parsedBody = portfolioSchema.parse(req.body);
     if (parsedBody.description) {
       parsedBody.description = sanitizeInput(parsedBody.description);
     }

     const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
     const imageFile = files?.['imageFile']?.[0];
     const extraImages = files?.['extraImagesFile'] || [];

     let imageUrl = parsedBody.image || '';
     let imagesUrls = JSON.parse(parsedBody.images || '[]');

     if (imageFile) {
        const ext = path.extname(imageFile.originalname).toLowerCase();
        if (!validateMagicBytesFromBuffer(imageFile.buffer, ext)) {
            return res.status(400).json({ error: "الصورة غير صالحة أو بها خلل أمني" });
        }
        const filename = crypto.randomUUID() + ext;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, imageFile.buffer);
        filesWritten.push(filePath);
        imageUrl = `/uploads/${filename}`;
     }

     for (const extra of extraImages) {
        const ext = path.extname(extra.originalname).toLowerCase();
        if (!validateMagicBytesFromBuffer(extra.buffer, ext)) {
            for (const f of filesWritten) fs.unlinkSync(f);
            return res.status(400).json({ error: "إحدى الصور الإضافية غير صالحة" });
        }
        const filename = crypto.randomUUID() + ext;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, extra.buffer);
        filesWritten.push(filePath);
        imagesUrls.push(`/uploads/${filename}`);
     }

     parsedBody.image = imageUrl;
     parsedBody.images = JSON.stringify(imagesUrls);

     const p = await prisma.portfolio.create({ data: parsedBody });
     await logAudit(req, "CREATE_PORTFOLIO", { id: p.id, title: p.title });
     portfolioCacheManager.clearCache();
     clearSeoCache();
     clearSsrCache();
     notifyDashboardClients();
     res.json(p);
   } catch(e) { 
     for (const f of filesWritten) if (fs.existsSync(f)) fs.unlinkSync(f);
     console.error(e); next(e); 
   }
});

router.put("/:id", upload.fields([{ name: 'imageFile', maxCount: 1 }, { name: 'extraImagesFile', maxCount: 10 }]), async (req: AuthRequest, res, next) => {
   const filesWritten: string[] = [];
   try {
     const uploadDir = path.join(process.cwd(), "uploads");
     if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

     const parsedBody = updatePortfolioSchema.parse(req.body);
     if (parsedBody.description) {
       parsedBody.description = sanitizeInput(parsedBody.description);
     }

     const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
     const imageFile = files?.['imageFile']?.[0];
     const extraImages = files?.['extraImagesFile'] || [];

     let imageUrl = parsedBody.image || '';
     let imagesUrls = JSON.parse(parsedBody.images || '[]');

     const oldPortfolio = await prisma.portfolio.findUnique({ where: { id: req.params.id } });

     if (imageFile) {
        const ext = path.extname(imageFile.originalname).toLowerCase();
        if (!validateMagicBytesFromBuffer(imageFile.buffer, ext)) {
            return res.status(400).json({ error: "الصورة غير صالحة أو بها خلل أمني" });
        }
        const filename = crypto.randomUUID() + ext;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, imageFile.buffer);
        filesWritten.push(filePath);
        imageUrl = `/uploads/${filename}`;
     }

     for (const extra of extraImages) {
        const ext = path.extname(extra.originalname).toLowerCase();
        if (!validateMagicBytesFromBuffer(extra.buffer, ext)) {
            for (const f of filesWritten) fs.unlinkSync(f);
            return res.status(400).json({ error: "إحدى الصور الإضافية غير صالحة" });
        }
        const filename = crypto.randomUUID() + ext;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, extra.buffer);
        filesWritten.push(filePath);
        imagesUrls.push(`/uploads/${filename}`);
     }

     parsedBody.image = imageUrl;
     parsedBody.images = JSON.stringify(imagesUrls);

     const p = await prisma.portfolio.update({ where: {id: req.params.id}, data: parsedBody });
     
     // Safe cleanup of old files without affecting central platform assets
     if (oldPortfolio) {
        if (imageFile && oldPortfolio.image && oldPortfolio.image !== imageUrl) {
            await StorageSafetyService.safeUnlink(oldPortfolio.image, { isCentralAssetDeletion: false });
        }
        if (extraImages.length > 0 && oldPortfolio.images) {
            try {
              const oldImages = JSON.parse(oldPortfolio.images);
              for (const img of oldImages) {
                 if (!imagesUrls.includes(img)) {
                     await StorageSafetyService.safeUnlink(img, { isCentralAssetDeletion: false });
                 }
              }
            } catch (e) {}
        }
     }

     await logAudit(req, "UPDATE_PORTFOLIO", { id: p.id, title: p.title });
     portfolioCacheManager.clearCache();
     clearSeoCache();
     clearSsrCache();
     notifyDashboardClients();
     res.json(p);
   } catch(e) { 
     for (const f of filesWritten) if (fs.existsSync(f)) fs.unlinkSync(f);
     next(e); 
   }
});

router.delete("/:id", async (req: AuthRequest, res, next) => {
   try {
     const p = await prisma.portfolio.findUnique({ where: {id: req.params.id} });
     await prisma.portfolio.delete({ where: {id: req.params.id} });
     
     if (p?.image) {
        await StorageSafetyService.safeUnlink(p.image, { isCentralAssetDeletion: false });
     }
     if (p?.images) {
        try {
          const imgs = JSON.parse(p.images);
          for (const img of imgs) {
              await StorageSafetyService.safeUnlink(img, { isCentralAssetDeletion: false });
          }
        } catch (e) {}
     }

     await logAudit(req, "DELETE_PORTFOLIO", { id: req.params.id, title: p?.title });
     portfolioCacheManager.clearCache();
     clearSeoCache();
     clearSsrCache();
     notifyDashboardClients();
     res.json({success:true});
   } catch(e) { next(e); }
});
