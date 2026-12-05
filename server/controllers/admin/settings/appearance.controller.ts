import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../../middlewares/auth.js';
import { persistSettings } from '../../../services/admin/settings/settings.service.js';
import { saveIdempotency } from '../../../middlewares/admin/idempotency.js';
import { appearanceSchema } from '../../../validations/admin/settings/index.js';
import { ZodError } from 'zod';
import prisma from '../../../models/prisma.js';
import path from 'path';
import fs from 'fs';
import * as crypto from 'crypto';
import { StorageSafetyService } from '../../../services/storage/storageSafety.service.js';

export function validateMagicBytesFromBuffer(buffer: Buffer, ext: string): boolean {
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

export const updateAppearance = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const filesWritten: string[] = [];
  try {
    // 1. Validate Text Fields
    const parsedBody = appearanceSchema.parse(req.body);
    
    // 2. Extract Files
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const logoFile = files?.['logoFile']?.[0];
    const faviconFile = files?.['faviconFile']?.[0];
    
    const uploadDir = path.join(process.cwd(), "uploads");
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

    let newLogoUrl = parsedBody.logo;
    let newFaviconUrl = parsedBody.favicon;
    
    // 3. In-Memory Validation & Save to Disk
    if (logoFile) {
        const ext = path.extname(logoFile.originalname).toLowerCase();
        if (!validateMagicBytesFromBuffer(logoFile.buffer, ext)) {
            return res.status(400).json({ error: "شعار غير صالح أو به خلل أمني" });
        }
        const filename = crypto.randomUUID() + ext;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, logoFile.buffer);
        filesWritten.push(filePath);
        newLogoUrl = `/uploads/${filename}`;
    } else {
        if (newLogoUrl) {
           const normalizedLogo = path.posix.resolve('/', newLogoUrl);
           const expectedUploadDir = path.posix.resolve('/', 'uploads');
           if (!normalizedLogo.startsWith(expectedUploadDir + '/')) {
               return res.status(400).json({ error: "مسار الشعار غير صالح" });
           }
        }
    }

    if (faviconFile) {
        const ext = path.extname(faviconFile.originalname).toLowerCase();
        if (!validateMagicBytesFromBuffer(faviconFile.buffer, ext)) {
            // Cleanup previously written files in this transaction
            for (const f of filesWritten) fs.unlinkSync(f);
            return res.status(400).json({ error: "أيقونة غير صالحة أو بها خلل أمني" });
        }
        const filename = crypto.randomUUID() + ext;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, faviconFile.buffer);
        filesWritten.push(filePath);
        newFaviconUrl = `/uploads/${filename}`;
    } else {
        if (newFaviconUrl) {
           const normalizedFavicon = path.posix.resolve('/', newFaviconUrl);
           const expectedUploadDir = path.posix.resolve('/', 'uploads');
           if (!normalizedFavicon.startsWith(expectedUploadDir + '/')) {
               return res.status(400).json({ error: "مسار الأيقونة غير صالح" });
           }
        }
    }

    // 4. Update Database
    const updateData = {
        themePrimaryColor: parsedBody.themePrimaryColor,
        logo: newLogoUrl,
        favicon: newFaviconUrl
    };

    // Get old settings to know which files to delete
    const oldSettings = await prisma.siteSettings.findFirst();

    const ip = req.ip || req.connection?.remoteAddress || 'UNKNOWN';
    const userAgent = req.headers['user-agent'] || 'UNKNOWN';
    
    const s = await persistSettings(req.user?.id, ip as string, userAgent, updateData, 'UPDATE_BRANDING');
    saveIdempotency(req, s);
    
    // 5. Safe Cleanup of Old Files (Preserving Central Platform Assets & Shared References)
    if (oldSettings?.logo && oldSettings.logo !== newLogoUrl) {
        await StorageSafetyService.safeUnlink(oldSettings.logo, { isCentralAssetDeletion: false });
    }
    if (oldSettings?.favicon && oldSettings.favicon !== newFaviconUrl) {
        await StorageSafetyService.safeUnlink(oldSettings.favicon, { isCentralAssetDeletion: false });
    }

    res.json(s);
  } catch (error) {
    // File System Rollback
    for (const f of filesWritten) {
       if (fs.existsSync(f)) fs.unlinkSync(f);
    }

    if (error instanceof ZodError) {
      const formattedErrors: Record<string, string> = {};
      error.issues.forEach((err: any) => {
        const p = err.path.join('.');
        if (!formattedErrors[p]) formattedErrors[p] = err.message;
      });
      return res.status(422).json({ message: 'فشل التحقق من صحة البيانات', errors: formattedErrors });
    }
    next(error);
  }
};
