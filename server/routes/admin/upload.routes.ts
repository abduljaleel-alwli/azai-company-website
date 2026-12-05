import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { AuthRequest } from "../../middlewares/auth.js";

export const router = Router();

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MIME_TO_SAFE_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_SAFE_EXT[file.mimetype.toLowerCase()] || '.jpg';
    const uniqueName = `admin_prod_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB max for high-res images and video clips
  fileFilter: (_req, file, cb) => {
    if (MIME_TO_SAFE_EXT[file.mimetype.toLowerCase()]) {
      cb(null, true);
    } else {
      cb(new Error("نوع الملف غير مدعوم. يرجى اختيار صورة (JPG, PNG, WEBP, GIF, SVG) أو فيديو (MP4, MOV, WEBM) بحجم لا يتجاوز 50 ميجابايت"));
    }
  }
});

function isSafeSvgContent(raw: string): boolean {
  const lower = raw.toLowerCase();
  if (!lower.includes('<svg')) return false;
  if (/<script[\s>]|<\/script>|javascript:|data:text\/html|<foreignobject|<iframe|<object|<embed|\bon[a-z]+\s*=/i.test(raw)) {
    return false;
  }
  return true;
}

// Binary Magic Byte Inspection for Military-Grade Upload Security
async function validateImageMagicBytes(filePath: string, mimeType: string): Promise<boolean> {
  try {
    const buffer = Buffer.alloc(16);
    const fd = await fs.promises.open(filePath, 'r');
    await fd.read(buffer, 0, 16, 0);
    await fd.close();

    const hex = buffer.toString('hex').toUpperCase();

    // JPEG: FFD8FF
    if (hex.startsWith('FFD8FF')) return true;
    // PNG: 89504E47
    if (hex.startsWith('89504E47')) return true;
    // GIF: 47494638
    if (hex.startsWith('47494638')) return true;
    // WEBP: 52494646 (RIFF)
    if (hex.startsWith('52494646')) return true;
    // MP4 / MOV: ftyp / moov
    if (hex.includes('66747970') || hex.includes('6D6F6F76')) return true;
    // WEBM / MKV: 1A45DFA3
    if (hex.startsWith('1A45DFA3')) return true;

    // SVG / XML: Inspect full file up to 2MB for active script XSS patterns
    if (mimeType.toLowerCase() === 'image/svg+xml') {
      const stat = await fs.promises.stat(filePath);
      if (stat.size > 2 * 1024 * 1024) return false;
      const svgRaw = await fs.promises.readFile(filePath, 'utf8');
      return isSafeSvgContent(svgRaw);
    }

    return false;
  } catch (e) {
    return false;
  }
}

router.post("/", upload.single("file"), async (req: AuthRequest, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "لم يتم اختيار أي ملف للرفع" });
    }

    const isValid = await validateImageMagicBytes(req.file.path, req.file.mimetype);
    if (!isValid) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ error: "تم رفض الملف لأسباب أمنية (نوع الملف أو البنية الثنائية غير صالحة)" });
    }

    const url = `/uploads/${req.file.filename}`;
    res.json({ url, success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "حدث خطأ أثناء رفع الصورة" });
  }
});
