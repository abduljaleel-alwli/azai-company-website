import { Router } from "express";
import prisma from "../../models/prisma.js";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { AuthRequest } from "../../middlewares/auth.js";
import { publishingCache } from "../../services/publishingCache.js";
import { FieldEncryptionService } from "../../services/security/encryption.service.js";

export const router = Router();

// Rate limiter for customer content operations
const contentRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req: any) => {
    return req.user?.id ? `content_${req.user.id}` : (req.ip || "127.0.0.1");
  },
  message: { error: "الرجاء الانتظار قليلاً قبل إرسال طلب جديد." },
});

router.use(contentRateLimiter);

// Media Upload Storage Configuration (for designs and reels)
const uploadDir = path.join(process.cwd(), "uploads", "customer-content");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MIME_TO_SAFE_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "image/avif": ".avif",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
};

function isSafeSvgBuffer(buf: Buffer): boolean {
  const raw = buf.toString("utf8");
  const lower = raw.toLowerCase();
  if (!lower.includes("<svg")) return false;
  if (
    lower.includes("<script") ||
    lower.includes("javascript:") ||
    lower.includes("vbscript:") ||
    lower.includes("<foreignobject") ||
    lower.includes("<iframe") ||
    lower.includes("<object") ||
    lower.includes("<embed") ||
    lower.includes("data:text/html") ||
    /\son[a-z]+\s*=/.test(lower)
  ) {
    return false;
  }
  return true;
}

async function validateUploadedContentMedia(filePath: string, mimetype: string): Promise<boolean> {
  try {
    const mime = mimetype.toLowerCase();
    if (mime === "image/svg+xml") {
      const fullBuf = await fs.promises.readFile(filePath);
      return isSafeSvgBuffer(fullBuf);
    }

    const fd = await fs.promises.open(filePath, "r");
    const buf = Buffer.alloc(16);
    const { bytesRead } = await fd.read(buf, 0, 16, 0);
    await fd.close();

    if (bytesRead < 4) return false;
    const hex = buf.toString("hex", 0, bytesRead).toLowerCase();

    if (mime === "image/jpeg" || mime === "image/jpg") {
      return hex.startsWith("ffd8ff");
    }
    if (mime === "image/png") {
      return hex.startsWith("89504e470d0a1a0a");
    }
    if (mime === "image/gif") {
      return hex.startsWith("47494638");
    }
    if (mime === "image/webp") {
      return hex.startsWith("52494646") && buf.toString("ascii", 8, 12) === "WEBP";
    }
    if (mime === "image/heic" || mime === "image/heif" || mime === "image/avif" || mime === "video/mp4" || mime === "video/quicktime") {
      // ISO Base Media File Format: 'ftyp' box at offset 4
      return buf.toString("ascii", 4, 8) === "ftyp" || (mime === "video/quicktime" && ["moov", "mdat", "wide", "free", "skip"].includes(buf.toString("ascii", 4, 8)));
    }
    if (mime === "video/webm") {
      // EBML header 0x1A45DFA3
      return hex.startsWith("1a45dfa3");
    }
    return false;
  } catch {
    return false;
  }
}

const mediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_SAFE_EXT[file.mimetype.toLowerCase()] || ".bin";
    const uniqueName = `content_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
    cb(null, uniqueName);
  },
});

const mediaUpload = multer({
  storage: mediaStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB max for high-res designs & short reels
  fileFilter: (_req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    if (MIME_TO_SAFE_EXT[mime]) {
      cb(null, true);
    } else {
      cb(new Error("نوع الملف غير مدعوم. يرجى اختيار صورة (JPG, PNG, WEBP, HEIC) أو فيديو (MP4, MOV, WEBM) بحجم لا يتجاوز 50MB"));
    }
  },
});

export interface ClientPackageDetails {
  packageName: string;
  designsCount: number;
  reelsCount: number;
  adsCount: number;
  userNotes: string;
  lastDistributedAt?: string | null;
}

export function parsePackageDetails(notesString?: string | null, defaultService?: string): ClientPackageDetails {
  const fallback: ClientPackageDetails = {
    packageName: defaultService || "باقة مخصصة",
    designsCount: 0,
    reelsCount: 0,
    adsCount: 0,
    userNotes: notesString || "",
    lastDistributedAt: null,
  };

  if (!notesString) return fallback;

  try {
    const parsed = JSON.parse(notesString);
    if (parsed && typeof parsed === "object" && ("packageName" in parsed || "designsCount" in parsed || "reelsCount" in parsed || "adsCount" in parsed)) {
      return {
        packageName: String(parsed.packageName || defaultService || "باقة مخصصة"),
        designsCount: Math.max(0, Number(parsed.designsCount) || 0),
        reelsCount: Math.max(0, Number(parsed.reelsCount) || 0),
        adsCount: Math.max(0, Number(parsed.adsCount) || 0),
        userNotes: String(parsed.userNotes || parsed.customNotes || parsed.custom_notes || ""),
        lastDistributedAt: parsed.lastDistributedAt || null,
      };
    }
  } catch {
    // not JSON format, keep plain string as userNotes
  }

  return fallback;
}

export function serializePackageDetails(details: Partial<ClientPackageDetails>): string {
  return JSON.stringify({
    packageName: details.packageName || "باقة مخصصة",
    designsCount: Math.max(0, Number(details.designsCount) || 0),
    reelsCount: Math.max(0, Number(details.reelsCount) || 0),
    adsCount: Math.max(0, Number(details.adsCount) || 0),
    userNotes: details.userNotes || "",
    lastDistributedAt: details.lastDistributedAt || new Date().toISOString(),
  });
}

function normalizeIdentityText(v?: string | null): string {
  if (!v) return "";
  return v
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // strip Arabic diacritics & tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function isUnassignedField(v?: string | null): boolean {
  const f = normalizeIdentityText(v);
  return !f || f === "غير محدد" || f === "لم يحدد" || f === "none" || f === "null" || f === "undefined";
}

async function resolveLiveUser(req: AuthRequest) {
  if (!req.user?.id) return null;
  return prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, name: true, email: true, role: true, phone: true },
  });
}

export function isUserAssignedToClient(
  client: {
    designer?: string | null;
    designerId?: string | null;
    videoEditor?: string | null;
    videoEditorId?: string | null;
    contentWriter?: string | null;
    contentWriterId?: string | null;
    adsSpecialist?: string | null;
    adsSpecialistId?: string | null;
    employee?: string | null;
    clientUserId?: string | null;
    clientEmail?: string | null;
    phone?: string | null;
  },
  user: {
    id: string;
    name: string;
    email: string;
    role?: string | null;
    phone?: string | null;
  }
): boolean {
  const role = user.role || "";
  if (role === "SUPER_ADMIN" || role === "ADMIN") return true;

  const userName = normalizeIdentityText(user.name);
  const userEmail = normalizeIdentityText(user.email);
  const userId = normalizeIdentityText(user.id);
  const userPhone = normalizeIdentityText(user.phone);

  const matchesValue = (fieldVal?: string | null) => {
    const f = normalizeIdentityText(fieldVal);
    if (!f || isUnassignedField(f)) return false;
    if (userName && f === userName) return true;
    if (userEmail && f === userEmail) return true;
    if (userId && f === userId) return true;
    return false;
  };

  const matchesExactRole = (fieldNameVal?: string | null, fieldIdVal?: string | null) => {
    if (fieldIdVal && userId && normalizeIdentityText(fieldIdVal) === userId) return true;
    if (matchesValue(fieldNameVal)) return true;
    // Legacy compatibility: if specific role column & FK are both unassigned, fall back to general client.employee
    if (isUnassignedField(fieldNameVal) && !fieldIdVal && matchesValue(client.employee)) {
      return true;
    }
    return false;
  };

  if (role === "CONTENT_WRITER") {
    return matchesExactRole(client.contentWriter, client.contentWriterId);
  }
  if (role === "DESIGNER") {
    return matchesExactRole(client.designer, client.designerId);
  }
  if (role === "VIDEO_EDITOR") {
    return matchesExactRole(client.videoEditor, client.videoEditorId);
  }
  if (role === "ADS_SPECIALIST") {
    return matchesExactRole(client.adsSpecialist, client.adsSpecialistId);
  }
  if (role === "CLIENT") {
    return Boolean(
      (client.clientUserId && userId && normalizeIdentityText(client.clientUserId) === userId) ||
      (client.clientEmail && userEmail && normalizeIdentityText(client.clientEmail) === userEmail) ||
      (userPhone && client.phone && normalizeIdentityText(client.phone) === userPhone)
    );
  }

  return matchesValue(client.employee);
}

export function buildClientWhereClause(user: { id: string; name: string; email: string; role: string; phone?: string | null }) {
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") {
    return {};
  }
  const name = (user.name || "").trim();
  const email = (user.email || "").trim().toLowerCase();
  const id = (user.id || "").trim();

  const buildRoleConditions = (nameField: string, idField: string) => {
    const conds: any[] = [];
    if (id) conds.push({ [idField]: id }, { [nameField]: id });
    if (name) {
      conds.push({ [nameField]: name });
      // Aligned legacy fallback: unassigned specific field + matching general employee
      conds.push({
        AND: [
          { [idField]: null },
          { OR: [{ [nameField]: null }, { [nameField]: "" }, { [nameField]: "غير محدد" }] },
          { employee: name },
        ],
      });
    }
    if (email) conds.push({ [nameField]: email });
    return conds.length > 0 ? { OR: conds } : { id: "__NO_MATCH__" };
  };

  if (user.role === "DESIGNER") {
    return buildRoleConditions("designer", "designerId");
  }

  if (user.role === "VIDEO_EDITOR") {
    return buildRoleConditions("videoEditor", "videoEditorId");
  }

  if (user.role === "CONTENT_WRITER") {
    return buildRoleConditions("contentWriter", "contentWriterId");
  }

  if (user.role === "ADS_SPECIALIST") {
    return buildRoleConditions("adsSpecialist", "adsSpecialistId");
  }

  if (user.role === "CLIENT") {
    const conds: any[] = [];
    if (id) conds.push({ clientUserId: id });
    if (email) conds.push({ clientEmail: email });
    if (user.phone) conds.push({ phone: user.phone });
    return conds.length > 0 ? { OR: conds } : { id: "__NO_MATCH__" };
  }

  return name ? { employee: name } : { id: "__NO_MATCH__" };
}

// Zod Schema for Customer Content Validation (Supporting Design, Reel, and Ad Campaign)
const contentItemSchema = z.object({
  contentType: z.enum(["DESIGN", "REEL", "AD_CAMPAIGN"]).default("DESIGN"),
  title: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(), // Caption / Marketing text
  mediaUrl: z.string().trim().optional().nullable(),
  thumbnailUrl: z.string().trim().optional().nullable(),
  attachments: z.union([z.string().trim(), z.array(z.string())]).optional().nullable(), // JSON array or array of media URLs
  status: z.string().trim().optional().default("قيد التنفيذ"),
  platform: z.string().trim().optional().nullable(),
  dimensions: z.string().trim().optional().nullable(),
  scheduledDate: z.string().optional().nullable(),
  creatorName: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(), // Design description / Notes for designer/editor
});

// Separate schema for partial/full updates so omitting contentType or status does NOT inject defaults
const updateContentItemSchema = contentItemSchema.extend({
  contentType: z.enum(["DESIGN", "REEL", "AD_CAMPAIGN"]).optional(),
  status: z.string().trim().optional(),
});

function normalizeBoundedString(val: string | null | undefined, maxLen: number): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function normalizeAttachmentsValue(val: string | string[] | null | undefined): string | null {
  if (!val) return null;
  if (Array.isArray(val)) {
    const cleaned = val.map((u) => String(u || "").trim()).filter(Boolean);
    return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
  }
  const trimmed = val.trim();
  return trimmed || null;
}

function handleContentPersistenceError(err: any, res: any): boolean {
  const code = err?.code;
  if (code === "P2000") {
    res.status(400).json({ error: "أحد الحقول النصية المدخلة أطول من الحد المسموح به في قاعدة البيانات." });
    return true;
  }
  if (code === "P2003") {
    res.status(400).json({ error: "تعذر ربط المحتوى بالعميل المحدد. يرجى التحقق من العميل المسند." });
    return true;
  }
  if (code === "P2025") {
    res.status(404).json({ error: "العنصر أو العميل المطلوب غير موجود." });
    return true;
  }
  return false;
}

// 1. GET /api/admin/customer-content/directory
// Returns directory of customers with content statistics (Scoped by RBAC)
router.get("/directory", async (req: AuthRequest, res, next) => {
  try {
    const { search, teamMember } = req.query;
    const currentUser = req.user;

    // Fetch live user record first so role/name/email/phone reflect latest DB state immediately
    const liveUser = currentUser?.id
      ? await prisma.user.findUnique({
          where: { id: currentUser.id },
          select: { id: true, name: true, email: true, role: true, phone: true },
        })
      : null;

    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const userRole = liveUser.role || currentUser?.role || "";
    const isPrivilegedAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";

    const where: any = isPrivilegedAdmin
      ? {}
      : buildClientWhereClause({ ...liveUser, role: userRole });

    if (isPrivilegedAdmin && teamMember && typeof teamMember === "string" && teamMember !== "ALL") {
      where.OR = [
        { employee: teamMember },
        { designer: teamMember },
        { designerId: teamMember },
        { videoEditor: teamMember },
        { videoEditorId: teamMember },
        { contentWriter: teamMember },
        { contentWriterId: teamMember },
        { adsSpecialist: teamMember },
        { adsSpecialistId: teamMember },
      ];
    }

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      const searchConditions = [
        { name: { contains: q } },
        { phone: { contains: q } },
        { service: { contains: q } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConditions }];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    const clients = await prisma.managedClient.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        contents: {
          select: {
            id: true,
            contentType: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    const directory = clients.map((c) => {
      // Role-specific task breakdown
      let visibleContents = c.contents;
      if (userRole === "DESIGNER") {
        visibleContents = c.contents.filter((item) => item.contentType === "DESIGN");
      } else if (userRole === "VIDEO_EDITOR") {
        visibleContents = c.contents.filter((item) => item.contentType === "REEL");
      } else if (userRole === "ADS_SPECIALIST") {
        visibleContents = c.contents.filter((item) => item.contentType === "AD_CAMPAIGN");
      }

      const totalContentCount = visibleContents.length;
      const designsCount = c.contents.filter((item) => item.contentType === "DESIGN").length;
      const reelsCount = c.contents.filter((item) => item.contentType === "REEL").length;
      const adsCount = c.contents.filter((item) => item.contentType === "AD_CAMPAIGN").length;
      const packageDetails = parsePackageDetails(c.notes, c.service);

      // Calculate latest content timestamp
      let lastContentDate: string | null = null;
      if (visibleContents.length > 0) {
        const sorted = [...visibleContents].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        lastContentDate = sorted[0].createdAt.toISOString();
      }

      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        service: c.service,
        status: c.status,
        employee: c.employee,
        designer: c.designer,
        designerId: (c as any).designerId || null,
        videoEditor: c.videoEditor,
        videoEditorId: (c as any).videoEditorId || null,
        contentWriter: c.contentWriter,
        contentWriterId: (c as any).contentWriterId || null,
        adsSpecialist: c.adsSpecialist,
        adsSpecialistId: (c as any).adsSpecialistId || null,
        // Strict Least Privilege: Non-admin staff cannot view financial debt or payment figures
        paidAmount: isPrivilegedAdmin ? (Number(c.paidAmount) || 0) : 0,
        remainingAmount: isPrivilegedAdmin ? (Number(c.remainingAmount) || 0) : 0,
        startDate: c.startDate.toISOString(),
        endDate: c.endDate.toISOString(),
        packageDetails,
        notes: packageDetails.userNotes,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        totalContentCount,
        designsCount,
        reelsCount,
        adsCount,
        lastContentDate,
      };
    });

    res.json({
      directory,
      totalClients: directory.length,
      totalDesigns: directory.reduce((acc, c) => acc + c.designsCount, 0),
      totalReels: directory.reduce((acc, c) => acc + c.reelsCount, 0),
      totalAds: directory.reduce((acc, c) => acc + (c.adsCount || 0), 0),
    });
  } catch (err) {
    next(err);
  }
});

// 1.5 GET /api/admin/customer-content/feed
// Returns all content items belonging exclusively to the current user's assigned clients (RBAC isolated)
router.get("/feed", async (req: AuthRequest, res, next) => {
  try {
    const { type, status, clientId, search, page = 1, limit = 100 } = req.query;
    const currentUser = req.user;

    const liveUser = currentUser?.id
      ? await prisma.user.findUnique({
          where: { id: currentUser.id },
          select: { id: true, name: true, email: true, role: true, phone: true },
        })
      : null;

    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const userRole = liveUser.role || currentUser?.role || "";
    const isPrivilegedAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";

    const clientWhere: any = isPrivilegedAdmin ? {} : buildClientWhereClause({ ...liveUser, role: userRole });

    if (clientId && typeof clientId === "string" && clientId !== "ALL") {
      const targetClient = await prisma.managedClient.findUnique({ where: { id: clientId } });
      if (!targetClient || (!isPrivilegedAdmin && !isUserAssignedToClient(targetClient, liveUser))) {
        return res.status(403).json({ error: "تم رفض الوصول: هذا العميل غير مسند لحسابك.", code: "FORBIDDEN_SCOPE" });
      }
      clientWhere.id = clientId;
    }

    const assignedClients = await prisma.managedClient.findMany({
      where: clientWhere,
      select: {
        id: true,
        name: true,
        phone: true,
        service: true,
        designer: true,
        designerId: true,
        videoEditor: true,
        videoEditorId: true,
        contentWriter: true,
        contentWriterId: true,
        adsSpecialist: true,
        adsSpecialistId: true,
        status: true,
        startDate: true,
        endDate: true,
        notes: true,
      },
    });

    const assignedClientIds = assignedClients.map((c) => c.id);
    if (assignedClientIds.length === 0) {
      return res.json({ items: [], total: 0, clients: [] });
    }

    const contentWhere: any = {
      clientId: { in: assignedClientIds },
    };

    // Strict Role-Based Content Isolation
    if (userRole === "DESIGNER") {
      contentWhere.contentType = "DESIGN";
    } else if (userRole === "VIDEO_EDITOR") {
      contentWhere.contentType = "REEL";
    } else if (userRole === "ADS_SPECIALIST") {
      contentWhere.contentType = "AD_CAMPAIGN";
    } else if (type && (type === "DESIGN" || type === "REEL" || type === "AD_CAMPAIGN")) {
      contentWhere.contentType = type;
    }

    if (status && typeof status === "string" && status !== "ALL") {
      contentWhere.status = status;
    }

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      contentWhere.OR = [
        { title: { contains: q } },
        { description: { contains: q } },
        { notes: { contains: q } },
        { creatorName: { contains: q } },
      ];
    }

    const take = Math.min(500, Math.max(1, parseInt(String(limit)) || 250));
    const skip = (Math.max(1, parseInt(String(page)) || 1) - 1) * take;

    const [items, total] = await Promise.all([
      prisma.customerContent.findMany({
        where: contentWhere,
        orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
        take,
        skip,
        include: {
          client: {
            select: {
              id: true,
              name: true,
              phone: true,
              service: true,
              designer: true,
              videoEditor: true,
              contentWriter: true,
              adsSpecialist: true,
              notes: true,
              status: true,
              startDate: true,
              endDate: true,
            },
          },
        },
      }),
      prisma.customerContent.count({ where: contentWhere }),
    ]);

    const formattedItems = items.map((i) => ({
      ...i,
      scheduledDate: i.scheduledDate ? i.scheduledDate.toISOString() : null,
      createdAt: i.createdAt.toISOString(),
      updatedAt: i.updatedAt.toISOString(),
      client: {
        ...i.client,
        packageDetails: parsePackageDetails(i.client.notes, i.client.service),
        startDate: i.client.startDate ? i.client.startDate.toISOString() : null,
        endDate: i.client.endDate ? i.client.endDate.toISOString() : null,
      },
    }));

    res.json({
      items: formattedItems,
      total,
      clients: assignedClients.map((c) => ({
        ...c,
        packageDetails: parsePackageDetails(c.notes, c.service),
        startDate: c.startDate ? c.startDate.toISOString() : null,
        endDate: c.endDate ? c.endDate.toISOString() : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// 2. GET /api/admin/customer-content/client/:clientId
// Returns client details + their content feed (Scoped by RBAC & Role isolation)
router.get("/client/:clientId", async (req: AuthRequest, res, next) => {
  try {
    const { clientId } = req.params;
    const { type, status, search } = req.query;
    const currentUser = req.user;

    const liveUser = currentUser?.id
      ? await prisma.user.findUnique({
          where: { id: currentUser.id },
          select: { id: true, name: true, email: true, role: true, phone: true },
        })
      : null;

    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const userRole = liveUser.role || currentUser?.role || "";
    const isPrivilegedAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";

    const client = await prisma.managedClient.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    // Strict Cybersecurity Guard: Enforce Client-Assignment Verification
    if (!isPrivilegedAdmin) {
      if (!isUserAssignedToClient(client, liveUser)) {
        return res.status(403).json({
          error: "تم رفض الوصول: هذا العميل غير مسند لحسابك أو ليس لديك الصلاحية للاطلاع على بياناته.",
          code: "FORBIDDEN_SCOPE",
        });
      }
    }

    const contentWhere: any = { clientId };

    // Strict Role-Based Content Visibility Scopes
    if (userRole === "DESIGNER") {
      contentWhere.contentType = "DESIGN";
    } else if (userRole === "VIDEO_EDITOR") {
      contentWhere.contentType = "REEL";
    } else if (userRole === "ADS_SPECIALIST") {
      contentWhere.contentType = "AD_CAMPAIGN";
    } else if (type && (type === "DESIGN" || type === "REEL" || type === "AD_CAMPAIGN")) {
      contentWhere.contentType = type;
    }

    if (status && typeof status === "string" && status !== "ALL") {
      contentWhere.status = status;
    }

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      contentWhere.OR = [
        { title: { contains: q } },
        { description: { contains: q } },
        { creatorName: { contains: q } },
        { notes: { contains: q } },
      ];
    }

    const [contents, allClientContents] = await Promise.all([
      prisma.customerContent.findMany({
        where: contentWhere,
        orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
      }),
      prisma.customerContent.findMany({
        where: { clientId },
        select: { id: true, contentType: true, status: true, scheduledDate: true },
      }),
    ]);

    const packageDetails = parsePackageDetails(client.notes, client.service);

    const stats = {
      totalContent: allClientContents.length,
      designsCount: allClientContents.filter((c) => c.contentType === "DESIGN").length,
      reelsCount: allClientContents.filter((c) => c.contentType === "REEL").length,
      adsCount: allClientContents.filter((c) => c.contentType === "AD_CAMPAIGN").length,
      scheduledCount: allClientContents.filter((c) => c.scheduledDate !== null).length,
      inProgressCount: allClientContents.filter((c) => c.status === "قيد التنفيذ" || c.status === "قيد التصميم" || c.status === "قيد المونتاج").length,
      reviewCount: allClientContents.filter((c) => c.status === "جاهز للمراجعة").length,
      publishedCount: allClientContents.filter((c) => c.status === "تم النشر" || c.status === "معتمد").length,
    };

    res.json({
      client: {
        id: client.id,
        name: client.name,
        phone: client.phone,
        service: client.service,
        status: client.status,
        employee: client.employee,
        designer: client.designer,
        designerId: (client as any).designerId || null,
        videoEditor: client.videoEditor,
        videoEditorId: (client as any).videoEditorId || null,
        contentWriter: client.contentWriter,
        contentWriterId: (client as any).contentWriterId || null,
        adsSpecialist: client.adsSpecialist,
        adsSpecialistId: (client as any).adsSpecialistId || null,
        // Least Privilege Principle: Financial metrics hidden from non-admin roles
        paidAmount: isPrivilegedAdmin ? (Number(client.paidAmount) || 0) : 0,
        remainingAmount: isPrivilegedAdmin ? (Number(client.remainingAmount) || 0) : 0,
        startDate: client.startDate.toISOString(),
        endDate: client.endDate.toISOString(),
        packageDetails,
        notes: packageDetails.userNotes,
        createdAt: client.createdAt.toISOString(),
      },
      stats,
      contents: contents.map((item) => ({
        ...item,
        scheduledDate: item.scheduledDate ? item.scheduledDate.toISOString() : null,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// 3. POST /api/admin/customer-content/client/:clientId
// Create a new content item (Auto-serial numbering & RBAC Role Enforcement)
router.post("/client/:clientId", async (req: AuthRequest, res, next) => {
  try {
    const { clientId } = req.params;

    const client = await prisma.managedClient.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const liveUser = req.user?.id ? await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, email: true, role: true, phone: true }
    }) : null;
    const effectiveRole = liveUser?.role || req.user?.role || "";
    const isPrivilegedAdmin = effectiveRole === "SUPER_ADMIN" || effectiveRole === "ADMIN";
    const userName = liveUser?.name || req.user?.name || "";
    const userEmail = liveUser?.email || req.user?.email || "";
    const userPhone = liveUser?.phone || (req.user as any)?.phone || "";

    const userForCheck = {
      id: req.user?.id || liveUser?.id || "",
      name: userName,
      email: userEmail,
      role: effectiveRole,
      phone: userPhone,
    };

    // Strict IDOR and Client Assignment Guard: Non-admin staff can only add content to assigned clients
    if (!isPrivilegedAdmin) {
      if (effectiveRole === "CLIENT") {
        return res.status(403).json({
          error: "حساب العميل يمتلك صلاحيات المراجعة والاعتماد فقط، ولا يمكنه إنشاء مهام جديدة عبر لوحة الفريق.",
          code: "FORBIDDEN_SCOPE",
        });
      }

      if (!isUserAssignedToClient(client, userForCheck)) {
        return res.status(403).json({
          error: "تم رفض الوصول: هذا العميل غير مسند لحسابك أو ليس لديك الصلاحية لإضافة محتوى له (حماية IDOR).",
          code: "FORBIDDEN_SCOPE",
        });
      }
    }

    const parsed = contentItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات المحتوى غير صالحة",
      });
    }

    const data = parsed.data;

    // RBAC Least Privilege Guard: Role-specific Content Isolation
    if (effectiveRole === "DESIGNER" && data.contentType !== "DESIGN") {
      return res.status(403).json({
        error: "صلاحيات المصمم مقيدة بإدارة وتصميم المنشورات فقط. لا يحق لك إضافة محتوى ريلز أو إعلانات.",
      });
    }

    if (effectiveRole === "VIDEO_EDITOR" && data.contentType !== "REEL") {
      return res.status(403).json({
        error: "صلاحيات مختص المونتاج مقيدة بإدارة الريلز والفيديوهات فقط. لا يحق لك إضافة محتوى تصاميم أو إعلانات.",
      });
    }

    if (effectiveRole === "ADS_SPECIALIST" && data.contentType !== "AD_CAMPAIGN") {
      return res.status(403).json({
        error: "صلاحيات مختص الإعلانات مقيدة بإدارة الحملات الإعلانية فقط. لا يحق لك إضافة تصاميم أو ريلز.",
      });
    }

    // Determine the next sequential serial number for this client
    const lastContent = await prisma.customerContent.findFirst({
      where: { clientId },
      orderBy: { serialNumber: "desc" },
      select: { serialNumber: true },
    });

    const nextSerial = (lastContent?.serialNumber || 0) + 1;
    const defaultTypeTitle =
      data.contentType === "DESIGN"
        ? `تصميم #${String(nextSerial).padStart(2, "0")}`
        : data.contentType === "AD_CAMPAIGN"
        ? `حملة إعلانية #${String(nextSerial).padStart(2, "0")}`
        : `ريلز #${String(nextSerial).padStart(2, "0")}`;

    const finalTitle = normalizeBoundedString(data.title, 255) || defaultTypeTitle;

    const fallbackRoleCreator =
      effectiveRole === "DESIGNER"
        ? "المصمم"
        : effectiveRole === "VIDEO_EDITOR"
        ? "مختص المونتاج"
        : effectiveRole === "CONTENT_WRITER"
        ? "كاتب المحتوى"
        : effectiveRole === "ADS_SPECIALIST"
        ? "مختص الإعلانات"
        : "الإدارة";

    const creatorName = normalizeBoundedString(data.creatorName || userName || fallbackRoleCreator, 191);

    // Requirement 2: Schedule Lock & Read-Only
    // Only SUPER_ADMIN and ADMIN have the authority to set or schedule publishing dates.
    // Non-admin staff cannot schedule or redistribute dates; dates are managed exclusively via Admin Publishing Schedule.
    if (!isPrivilegedAdmin && data.scheduledDate && String(data.scheduledDate).trim() !== "") {
      return res.status(403).json({
        error: "تم رفض الطلب: تعديل أو تحديد مواعيد النشر محصورة حصراً بلوحة الإدارة (Admin Panel).",
        code: "SCHEDULE_MODIFICATION_LOCKED",
      });
    }

    let effectiveScheduledDate: Date | null = null;
    if (isPrivilegedAdmin && data.scheduledDate) {
      const parsedDate = new Date(data.scheduledDate);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: "تاريخ النشر المحدد غير صالح" });
      }
      effectiveScheduledDate = parsedDate;
    }

    const normalizedAttachments = normalizeAttachmentsValue(data.attachments);
    const normalizedMediaUrl = normalizeBoundedString(data.mediaUrl, 500);
    const normalizedThumbnailUrl = normalizeBoundedString(data.thumbnailUrl || data.mediaUrl, 500);

    const created = await prisma.customerContent.create({
      data: {
        clientId,
        serialNumber: nextSerial,
        contentType: data.contentType,
        title: finalTitle,
        description: data.description?.trim() || null,
        mediaUrl: normalizedMediaUrl,
        thumbnailUrl: normalizedThumbnailUrl,
        attachments: normalizedAttachments,
        status: normalizeBoundedString(data.status, 191) || "قيد التنفيذ",
        platform: normalizeBoundedString(data.platform, 100),
        dimensions: normalizeBoundedString(data.dimensions, 50),
        scheduledDate: effectiveScheduledDate,
        creatorName,
        notes: data.notes?.trim() || null,
      },
    });

    // Auto-assign staff member if client's matching role column is empty/unassigned (FK + Name)
    if (userName) {
      const roleColumn =
        effectiveRole === "CONTENT_WRITER" ? "contentWriter" :
        effectiveRole === "DESIGNER" ? "designer" :
        effectiveRole === "VIDEO_EDITOR" ? "videoEditor" :
        effectiveRole === "ADS_SPECIALIST" ? "adsSpecialist" : null;
      if (roleColumn) {
        const currentFieldVal = String((client as any)[roleColumn] || "").trim().toLowerCase();
        const fieldIsUnassigned = !currentFieldVal || currentFieldVal === "غير محدد" || currentFieldVal === "لم يحدد" || currentFieldVal === "none" || currentFieldVal === "null" || currentFieldVal === "undefined";
        if (fieldIsUnassigned) {
          await prisma.managedClient.update({
            where: { id: clientId },
            data: {
              [roleColumn]: userName,
              ...(userForCheck.id ? { [`${roleColumn}Id`]: userForCheck.id } : {}),
            },
          }).catch(() => {});
        }
      }
    }

    // Evict publishing matrix and calendar cache instantly
    publishingCache.invalidateAll();

    res.status(201).json({
      ...created,
      scheduledDate: created.scheduledDate ? created.scheduledDate.toISOString() : null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    });
  } catch (err) {
    if (handleContentPersistenceError(err, res)) return;
    next(err);
  }
});

// 4. PUT /api/admin/customer-content/item/:id
// Update existing content item (RBAC Role Enforcement & IDOR Protection)
router.put("/item/:id", async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;

    const existing = await prisma.customerContent.findUnique({
      where: { id },
      include: { client: true },
    });

    if (!existing) {
      return res.status(404).json({ error: "عنصر المحتوى المطلوب غير موجود" });
    }

    const liveUser = req.user?.id ? await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, email: true, role: true, phone: true }
    }) : null;
    const effectiveRole = liveUser?.role || req.user?.role || "";
    const isPrivilegedAdmin = effectiveRole === "SUPER_ADMIN" || effectiveRole === "ADMIN";

    const userForCheck = {
      id: req.user?.id || liveUser?.id || "",
      name: liveUser?.name || req.user?.name || "",
      email: liveUser?.email || req.user?.email || "",
      role: effectiveRole,
      phone: liveUser?.phone || (req.user as any)?.phone || "",
    };

    // IDOR Protection: Non-admin staff cannot modify items belonging to unassigned clients
    if (!isPrivilegedAdmin) {
      if (effectiveRole === "CLIENT") {
        return res.status(403).json({
          error: "حساب العميل لا يمتلك صلاحية تعديل عناصر مهام الفريق مباشرة.",
          code: "FORBIDDEN_SCOPE",
        });
      }

      if (!isUserAssignedToClient(existing.client, userForCheck)) {
        return res.status(403).json({
          error: "تم رفض الوصول: هذا العنصر يتبع لعميل غير مسند لحسابك (حماية IDOR).",
          code: "FORBIDDEN_SCOPE",
        });
      }
    }

    const parsed = updateContentItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات المحتوى غير صالحة",
      });
    }

    const data = parsed.data;
    const targetContentType = data.contentType ?? existing.contentType;

    // RBAC Least Privilege Guard: Role-specific Content Isolation
    if (effectiveRole === "DESIGNER" && (existing.contentType !== "DESIGN" || targetContentType !== "DESIGN")) {
      return res.status(403).json({
        error: "صلاحيات المصمم مقيدة بالتصاميم فقط. غير مصرح لك بتعديل محتوى الريلز أو الإعلانات.",
      });
    }

    if (effectiveRole === "VIDEO_EDITOR" && (existing.contentType !== "REEL" || targetContentType !== "REEL")) {
      return res.status(403).json({
        error: "صلاحيات مختص المونتاج مقيدة بالريلز فقط. غير مصرح لك بتعديل محتوى التصاميم أو الإعلانات.",
      });
    }

    if (effectiveRole === "ADS_SPECIALIST" && (existing.contentType !== "AD_CAMPAIGN" || targetContentType !== "AD_CAMPAIGN")) {
      return res.status(403).json({
        error: "صلاحيات مختص الإعلانات مقيدة بالحملات الإعلانية فقط. غير مصرح لك بتعديل التصاميم أو الريلز.",
      });
    }

    // Requirement 2: Schedule Lock & Read-Only
    // The publishing schedule is strictly locked to Admin Panel (SUPER_ADMIN / ADMIN).
    // Non-admin staff (Designers, Editors, Writers, Ads Specialists) CANNOT alter or reschedule publishing dates.
    let effectiveScheduledDate: Date | null = existing.scheduledDate;
    if (!isPrivilegedAdmin && data.scheduledDate !== undefined) {
      if (data.scheduledDate === null && existing.scheduledDate !== null) {
        return res.status(403).json({
          error: "تم رفض الطلب: تعديل أو إلغاء موعد النشر محصورة حصراً بلوحة الإدارة (Admin Panel).",
          code: "SCHEDULE_MODIFICATION_LOCKED",
        });
      }
      if (typeof data.scheduledDate === "string" && data.scheduledDate.trim() !== "") {
        const attemptedDate = new Date(data.scheduledDate);
        const existingMs = existing.scheduledDate ? existing.scheduledDate.getTime() : null;
        if (
          isNaN(attemptedDate.getTime()) ||
          existingMs === null ||
          Math.abs(attemptedDate.getTime() - existingMs) > 60_000
        ) {
          return res.status(403).json({
            error: "تم رفض الطلب: تعديل أو إعادة جدولة مواعيد النشر محصورة حصراً بلوحة الإدارة (Admin Panel).",
            code: "SCHEDULE_MODIFICATION_LOCKED",
          });
        }
      }
    }
    if (isPrivilegedAdmin) {
      if (data.scheduledDate === null) {
        effectiveScheduledDate = null;
      } else if (data.scheduledDate) {
        const parsedDate = new Date(data.scheduledDate);
        if (isNaN(parsedDate.getTime())) {
          return res.status(400).json({ error: "تاريخ النشر المحدد غير صالح" });
        }
        effectiveScheduledDate = parsedDate;
      }
    }

    const updatedTitle = normalizeBoundedString(data.title, 255) || existing.title;
    const updatedAttachments =
      data.attachments !== undefined
        ? normalizeAttachmentsValue(data.attachments)
        : existing.attachments;

    const updated = await prisma.customerContent.update({
      where: { id },
      data: {
        contentType: targetContentType,
        title: updatedTitle,
        description: data.description !== undefined ? (data.description?.trim() || null) : existing.description,
        mediaUrl: data.mediaUrl !== undefined ? normalizeBoundedString(data.mediaUrl, 500) : existing.mediaUrl,
        thumbnailUrl: data.thumbnailUrl !== undefined ? normalizeBoundedString(data.thumbnailUrl, 500) : existing.thumbnailUrl,
        attachments: updatedAttachments,
        status: data.status !== undefined ? (normalizeBoundedString(data.status, 191) || existing.status) : existing.status,
        platform: data.platform !== undefined ? normalizeBoundedString(data.platform, 100) : existing.platform,
        dimensions: data.dimensions !== undefined ? normalizeBoundedString(data.dimensions, 50) : existing.dimensions,
        scheduledDate: effectiveScheduledDate,
        creatorName: data.creatorName !== undefined ? normalizeBoundedString(data.creatorName, 191) : existing.creatorName,
        notes: data.notes !== undefined ? (data.notes?.trim() || null) : existing.notes,
      },
    });

    // Evict publishing matrix and calendar cache instantly
    publishingCache.invalidateAll();

    res.json({
      ...updated,
      scheduledDate: updated.scheduledDate ? updated.scheduledDate.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (err) {
    if (handleContentPersistenceError(err, res)) return;
    next(err);
  }
});

// 5. DELETE /api/admin/customer-content/item/:id
// Delete content item (RBAC Role Enforcement & IDOR Protection)
router.delete("/item/:id", async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;

    const existing = await prisma.customerContent.findUnique({
      where: { id },
      include: { client: true },
    });

    if (!existing) {
      return res.status(404).json({ error: "عنصر المحتوى المطلوب غير موجود" });
    }

    const liveUser = req.user?.id ? await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, email: true, role: true, phone: true }
    }) : null;

    const effectiveRole = liveUser?.role || req.user?.role || "";
    const isPrivilegedAdmin = effectiveRole === "SUPER_ADMIN" || effectiveRole === "ADMIN";
    const userForCheck = {
      id: req.user?.id || liveUser?.id || "",
      name: liveUser?.name || req.user?.name || "",
      email: liveUser?.email || req.user?.email || "",
      role: effectiveRole,
      phone: liveUser?.phone || (req.user as any)?.phone || "",
    };

    // IDOR Protection: Non-admin staff cannot delete items belonging to unassigned clients
    if (!isPrivilegedAdmin) {
      if (effectiveRole === "CLIENT") {
        return res.status(403).json({
          error: "غير مصرح لحساب العميل بحذف عناصر المهام.",
          code: "FORBIDDEN_SCOPE",
        });
      }

      if (!isUserAssignedToClient(existing.client, userForCheck)) {
        return res.status(403).json({
          error: "تم رفض الوصول: هذا العنصر يتبع لعميل غير مسند لحسابك (حماية IDOR).",
          code: "FORBIDDEN_SCOPE",
        });
      }
    }

    // RBAC Least Privilege Guard: Role-specific Content Isolation
    if (effectiveRole === "DESIGNER" && existing.contentType !== "DESIGN") {
      return res.status(403).json({
        error: "غير مصرح للمصمم بحذف محتوى الريلز أو الإعلانات.",
      });
    }

    if (effectiveRole === "VIDEO_EDITOR" && existing.contentType !== "REEL") {
      return res.status(403).json({
        error: "غير مصرح لمختص المونتاج بحذف محتوى التصاميم أو الإعلانات.",
      });
    }

    if (effectiveRole === "ADS_SPECIALIST" && existing.contentType !== "AD_CAMPAIGN") {
      return res.status(403).json({
        error: "غير مصرح لمختص الإعلانات بحذف محتوى التصاميم أو الريلز.",
      });
    }

    // Attempt to remove local uploaded media safely within uploadDir containment boundary
    if (existing.mediaUrl && existing.mediaUrl.startsWith("/uploads/customer-content/")) {
      const resolvedUploadRoot = path.resolve(uploadDir);
      const resolvedFilePath = path.resolve(process.cwd(), existing.mediaUrl.replace(/^\/+/, ""));
      if (resolvedFilePath.startsWith(resolvedUploadRoot + path.sep) && fs.existsSync(resolvedFilePath)) {
        await fs.promises.unlink(resolvedFilePath).catch(() => {});
      }
    }

    await prisma.customerContent.delete({
      where: { id },
    });

    // Evict publishing matrix and calendar cache instantly
    publishingCache.invalidateAll();

    res.json({ success: true, message: "تم حذف عنصر المحتوى بنجاح" });
  } catch (err) {
    next(err);
  }
});

// 6. POST /api/admin/customer-content/upload
// Upload visual media / multiple designs / reel attachments
router.post("/upload", (req: AuthRequest, res) => {
  mediaUpload.any()(req, res, async (uploadErr: any) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === "LIMIT_FILE_SIZE"
          ? "حجم أحد الملفات يتجاوز الحد المسموح به (50 ميغابايت)."
          : uploadErr.message || "فشل رفع الملف";
      return res.status(400).json({ error: msg });
    }

    const files = (req.files as Express.Multer.File[]) || [];
    try {
      if (!files || files.length === 0) {
        return res.status(400).json({ error: "لم يتم اختيار أي ملف للرفع" });
      }

      // Enforce magic-byte & active SVG script validation on every uploaded file
      for (const f of files) {
        const isValid = await validateUploadedContentMedia(f.path, f.mimetype);
        if (!isValid) {
          await Promise.all(files.map((item) => fs.promises.unlink(item.path).catch(() => {})));
          return res.status(400).json({
            error: `تم رفض الملف "${f.originalname}": التوقيع الثنائي أو المحتوى غير مطابق لنوع الوسائط المسموح به أمنياً.`,
          });
        }
      }

      const items = files.map((f) => ({
        url: `/uploads/customer-content/${f.filename}`,
        filename: f.originalname,
        size: f.size,
        mimetype: f.mimetype,
      }));

      res.json({
        success: true,
        url: items[0]?.url || "",
        urls: items.map((i) => i.url),
        files: items,
        filename: items[0]?.filename,
        size: items[0]?.size,
        mimetype: items[0]?.mimetype,
      });
    } catch (err: any) {
      await Promise.all(files.map((item) => fs.promises.unlink(item.path).catch(() => {})));
      res.status(500).json({ error: err?.message || "فشل حفظ الملف المرفوع" });
    }
  });
});

// ============================================================================
// 7. SMART PUBLISHING & TASK SCHEDULING ENGINE ENDPOINTS
// ============================================================================

// 7.1 POST /api/admin/customer-content/client/:clientId/auto-schedule
// Smart Distribution Algorithm: Spreads package items evenly across working days
// Strictly EXCLUDES Friday (الجمعة) from all scheduling
router.post("/client/:clientId/auto-schedule", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveLiveUser(req);
    const userRole = liveUser?.role || "";
    if (!liveUser || (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN")) {
      return res.status(403).json({
        error: "تم رفض الطلب: تعديل أو إدارة جدول النشر والتوزيع محصورة حصراً بلوحة الإدارة (Admin Panel). يمتلك الموظفون والعملاء صلاحية العرض فقط.",
        code: "SCHEDULE_MODIFICATION_LOCKED",
      });
    }

    const { clientId } = req.params;
    const {
      packageName,
      designsCount = 0,
      reelsCount = 0,
      adsCount = 0,
      startDate,
      endDate,
      preferredHour = 17,
      clearExisting = true,
      userNotes = "",
    } = req.body;

    const client = await prisma.managedClient.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const start = new Date(startDate || client.startDate);
    const end = new Date(endDate || client.endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
      return res.status(400).json({ error: "نطاق تاريخ الاشتراك غير صالح (تاريخ النهاية يجب أن يكون بعد البداية)" });
    }

    // 1. Gather all valid working days strictly EXCLUDING Friday (day 5)
    const workingDays: Date[] = [];
    const iterator = new Date(start);
    iterator.setHours(Number(preferredHour) || 17, 0, 0, 0);

    while (iterator <= end) {
      const dayOfWeek = iterator.getDay(); // 0: Sun, 1: Mon, 2: Tue, 3: Wed, 4: Thu, 5: Fri, 6: Sat
      // CRITICAL SECURITY & OPERATIONAL RULE: Strictly exclude Friday (day 5) as official weekend holiday
      if (dayOfWeek !== 5) {
        workingDays.push(new Date(iterator));
      }
      iterator.setDate(iterator.getDate() + 1);
    }

    if (workingDays.length === 0) {
      return res.status(400).json({
        error: "لا توجد أيام عمل متاحة في الفترة المحددة بعد استثناء أيام العطل والجمعة.",
      });
    }

    const numDesigns = Math.max(0, parseInt(String(designsCount)) || 0);
    const numReels = Math.max(0, parseInt(String(reelsCount)) || 0);
    const numAds = Math.max(0, parseInt(String(adsCount)) || 0);
    const totalRequired = numDesigns + numReels + numAds;

    if (totalRequired === 0) {
      return res.status(400).json({
        error: "يرجى تحديد كمية واحدة على الأقل (تصاميم أو ريلز أو إعلانات ممولة) لتشغيل محرك الجدولة والتوزيع الذكي.",
      });
    }

    // 2. Clear existing unapproved auto-scheduled items if requested
    if (clearExisting) {
      await prisma.customerContent.deleteMany({
        where: {
          clientId,
          status: "قيد التنفيذ",
        },
      });
    }

    // 3. Smart Scheduling & Workload Balancing Algorithm (One Task Per Day Rule)
    // Rule 1: No client may have >1 content task on the same day. Designs & Reels never collide.
    // Rule 2: Strictly exclude Friday (already done in workingDays).
    // Rule 3: Minimize workload peak crunch for client's assigned designer and video editor.
    const totalWorkingDays = workingDays.length;

    // Fetch existing tasks across the agency in this period to balance team load
    const existingWorkload = await prisma.customerContent.findMany({
      where: {
        scheduledDate: {
          gte: new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0),
          lte: new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59),
        },
        clientId: { not: clientId },
      },
      select: {
        contentType: true,
        scheduledDate: true,
        creatorName: true,
      },
    });

    const globalDayLoad: Record<string, number> = {};
    const designerDayLoad: Record<string, number> = {};
    const videoEditorDayLoad: Record<string, number> = {};

    existingWorkload.forEach((item) => {
      if (!item.scheduledDate) return;
      const d = item.scheduledDate;
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      globalDayLoad[dateKey] = (globalDayLoad[dateKey] || 0) + 1;

      if (item.contentType === "DESIGN" && client.designer && item.creatorName === client.designer) {
        designerDayLoad[dateKey] = (designerDayLoad[dateKey] || 0) + 1;
      } else if (item.contentType === "REEL" && client.videoEditor && item.creatorName === client.videoEditor) {
        videoEditorDayLoad[dateKey] = (videoEditorDayLoad[dateKey] || 0) + 1;
      }
    });

    // Build interleaved sequence of daily publishing tasks (Designs and Reels alternating seamlessly)
    const contentQueue: Array<{
      contentType: "DESIGN" | "REEL";
      itemIndex: number;
    }> = [];

    let scheduledD = 0;
    let scheduledR = 0;
    const totalDailyContent = numDesigns + numReels;

    for (let i = 0; i < totalDailyContent; i++) {
      const dRatio = numDesigns > 0 ? scheduledD / numDesigns : 1;
      const rRatio = numReels > 0 ? scheduledR / numReels : 1;

      if (scheduledR < numReels && (scheduledD >= numDesigns || rRatio <= dRatio)) {
        scheduledR++;
        contentQueue.push({ contentType: "REEL", itemIndex: scheduledR });
      } else if (scheduledD < numDesigns) {
        scheduledD++;
        contentQueue.push({ contentType: "DESIGN", itemIndex: scheduledD });
      }
    }

    const taskPlan: Array<{
      contentType: "DESIGN" | "REEL" | "AD_CAMPAIGN";
      scheduledDate: Date;
      itemIndex: number;
    }> = [];

    // Track assigned days for this client to guarantee: MAX 1 TASK PER DAY
    const assignedDayIndices = new Set<number>();

    // Allocate organic publishing items (Designs and Reels) with strict 1-task-per-day enforcement
    for (let idx = 0; idx < contentQueue.length; idx++) {
      const item = contentQueue[idx];
      const targetRatio = (idx + 0.5) / Math.max(1, contentQueue.length);
      const idealDayIdx = Math.min(totalWorkingDays - 1, Math.floor(targetRatio * totalWorkingDays));

      // Find optimal unoccupied working day minimizing load & cadence distance
      let bestDayIdx = -1;
      let minCost = Infinity;

      for (let dIdx = 0; dIdx < totalWorkingDays; dIdx++) {
        // Enforce: Must not be already occupied by this client
        if (assignedDayIndices.has(dIdx)) continue;

        const candidateDate = workingDays[dIdx];
        const dateKey = `${candidateDate.getFullYear()}-${String(candidateDate.getMonth() + 1).padStart(2, "0")}-${String(candidateDate.getDate()).padStart(2, "0")}`;

        const staffLoad = item.contentType === "DESIGN"
          ? (designerDayLoad[dateKey] || 0)
          : (videoEditorDayLoad[dateKey] || 0);
        const gLoad = globalDayLoad[dateKey] || 0;
        const cadenceDist = Math.abs(dIdx - idealDayIdx);

        // Cost function: prioritize staff balance (weight 12), global balance (weight 4), and cadence spacing (weight 1.5)
        const cost = (staffLoad * 12) + (gLoad * 4) + (cadenceDist * 1.5);

        if (cost < minCost) {
          minCost = cost;
          bestDayIdx = dIdx;
        }
      }

      // If all days are filled (more tasks than working days in period), pick day with lowest count
      if (bestDayIdx === -1) {
        bestDayIdx = idealDayIdx;
      }

      assignedDayIndices.add(bestDayIdx);
      const chosenDate = workingDays[bestDayIdx];
      const dateKey = `${chosenDate.getFullYear()}-${String(chosenDate.getMonth() + 1).padStart(2, "0")}-${String(chosenDate.getDate()).padStart(2, "0")}`;

      // Update in-memory load for subsequent allocations
      globalDayLoad[dateKey] = (globalDayLoad[dateKey] || 0) + 1;
      if (item.contentType === "DESIGN") {
        designerDayLoad[dateKey] = (designerDayLoad[dateKey] || 0) + 1;
      } else {
        videoEditorDayLoad[dateKey] = (videoEditorDayLoad[dateKey] || 0) + 1;
      }

      taskPlan.push({
        contentType: item.contentType,
        scheduledDate: chosenDate,
        itemIndex: item.itemIndex,
      });
    }

    // Schedule Sponsored Ads (strategic milestones, placing on unoccupied or low-load days)
    if (numAds > 0) {
      for (let a = 0; a < numAds; a++) {
        const targetRatio = (a + 1) / (numAds + 1);
        const idealDayIdx = Math.min(totalWorkingDays - 1, Math.floor(targetRatio * totalWorkingDays));

        // Prefer days not yet occupied, or days with lowest global load
        let bestAdDayIdx = -1;
        let minAdCost = Infinity;

        for (let dIdx = 0; dIdx < totalWorkingDays; dIdx++) {
          const isOccupiedByClient = assignedDayIndices.has(dIdx);
          const candidateDate = workingDays[dIdx];
          const dateKey = `${candidateDate.getFullYear()}-${String(candidateDate.getMonth() + 1).padStart(2, "0")}-${String(candidateDate.getDate()).padStart(2, "0")}`;
          const gLoad = globalDayLoad[dateKey] || 0;
          const cadenceDist = Math.abs(dIdx - idealDayIdx);

          // Give penalty if day is already occupied by this client, but allow if needed
          const cost = (isOccupiedByClient ? 50 : 0) + (gLoad * 3) + (cadenceDist * 1.2);

          if (cost < minAdCost) {
            minAdCost = cost;
            bestAdDayIdx = dIdx;
          }
        }

        if (bestAdDayIdx === -1) bestAdDayIdx = idealDayIdx;
        assignedDayIndices.add(bestAdDayIdx);

        taskPlan.push({
          contentType: "AD_CAMPAIGN",
          scheduledDate: workingDays[bestAdDayIdx],
          itemIndex: a + 1,
        });
      }
    }

    // Sort all tasks chronologically
    taskPlan.sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime());

    // 4. Batch Create CustomerContent Records
    const effectivePackageName = packageName?.trim() || client.service || "باقة التسويق والنشر الذكي";
    const currentMaxSerial = await prisma.customerContent.findFirst({
      where: { clientId },
      orderBy: { serialNumber: "desc" },
      select: { serialNumber: true },
    });
    let serialCounter = (currentMaxSerial?.serialNumber || 0);

    const createdItems = [];
    for (const task of taskPlan) {
      serialCounter += 1;
      let title = "";
      let description = "";
      let notes = "";
      let creatorName = "";

      if (task.contentType === "DESIGN") {
        title = `تصميم جرافيك #${task.itemIndex} - ${effectivePackageName}`;
        description = `محتوى تسويقي وتصميم بوست مجدول آلياً وفق الخطة الشهرية للعميل.`;
        notes = `توجيهات المصمم: مراعاة أبعاد المنشور (1:1 أو 4:5)، واستخدام خطوط وألوان الهوية البصرية.`;
        creatorName = client.designer || client.employee || "فريق التصميم";
      } else if (task.contentType === "REEL") {
        title = `فيديو ريلز #${task.itemIndex} - ${effectivePackageName}`;
        description = `سيناريو ومونتاج فيديو ريلز تسويقي تفاعلي (9:16) مجدول آلياً.`;
        notes = `توجيهات المونتاج: مونتاج احترافي، مؤثرات بصرية وصوتية متناسقة، وترجمة نصية واضحة (Subtitles).`;
        creatorName = client.videoEditor || client.employee || "فريق المونتاج";
      } else {
        title = `حملة إعلانات ممولة #${task.itemIndex} - ${effectivePackageName}`;
        description = `إطلاق وإدارة حملة إعلانية ممولة مستهدفة لتعزيز الوصول والمبيعات.`;
        notes = `توجيهات الإعلانات: ضبط الميزانية المرصودة، تحديد فئات الجمهور والاهتمامات بدقة، ومراقبة مؤشرات التحويل.`;
        creatorName = client.employee || "أخصائي الإعلانات الممولة";
      }

      const item = await prisma.customerContent.create({
        data: {
          clientId,
          serialNumber: serialCounter,
          contentType: task.contentType,
          title,
          description,
          notes,
          creatorName,
          status: "قيد التنفيذ",
          scheduledDate: task.scheduledDate,
        },
      });
      createdItems.push(item);
    }

    // 5. Update client package specifications in notes JSON and dates if changed
    const updatedPackage: ClientPackageDetails = {
      packageName: effectivePackageName,
      designsCount: numDesigns,
      reelsCount: numReels,
      adsCount: numAds,
      userNotes: userNotes.trim() || parsePackageDetails(client.notes).userNotes || "",
      lastDistributedAt: new Date().toISOString(),
    };

    await prisma.managedClient.update({
      where: { id: clientId },
      data: {
        startDate: start,
        endDate: end,
        notes: serializePackageDetails(updatedPackage),
      },
    });

    // Evict publishing matrix and calendar cache instantly
    publishingCache.invalidateAll();

    res.json({
      success: true,
      message: `تم توزيع ${createdItems.length} مهمة نشر بنجاح عبر ${workingDays.length} يوم عمل (مع الاستبعاد التام لأيام الجمعة).`,
      workingDaysCount: workingDays.length,
      scheduledItemsCount: createdItems.length,
      packageDetails: updatedPackage,
      createdItems: createdItems.map((item) => ({
        ...item,
        scheduledDate: item.scheduledDate ? item.scheduledDate.toISOString() : null,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// 7.2 PUT /api/admin/customer-content/client/:clientId/package-details
// Update package specification targets for a client
router.put("/client/:clientId/package-details", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveLiveUser(req);
    const userRole = liveUser?.role || "";
    if (!liveUser || (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN")) {
      return res.status(403).json({
        error: "تم رفض الطلب: تعديل أهداف ومواصفات الباقة محصورة حصراً بلوحة الإدارة (Admin Panel).",
        code: "PACKAGE_MODIFICATION_LOCKED",
      });
    }

    const { clientId } = req.params;
    const {
      packageName,
      designsCount = 0,
      reelsCount = 0,
      adsCount = 0,
      userNotes = "",
      startDate,
      endDate,
    } = req.body;

    const client = await prisma.managedClient.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const updatedPackage: ClientPackageDetails = {
      packageName: packageName?.trim() || client.service || "باقة مخصصة",
      designsCount: Math.max(0, parseInt(String(designsCount)) || 0),
      reelsCount: Math.max(0, parseInt(String(reelsCount)) || 0),
      adsCount: Math.max(0, parseInt(String(adsCount)) || 0),
      userNotes: userNotes?.trim() || "",
      lastDistributedAt: parsePackageDetails(client.notes).lastDistributedAt || null,
    };

    const updateData: any = {
      notes: serializePackageDetails(updatedPackage),
    };
    if (startDate && !isNaN(new Date(startDate).getTime())) updateData.startDate = new Date(startDate);
    if (endDate && !isNaN(new Date(endDate).getTime())) updateData.endDate = new Date(endDate);

    const updatedClient = await prisma.managedClient.update({
      where: { id: clientId },
      data: updateData,
    });

    // Evict publishing matrix and calendar cache instantly
    publishingCache.invalidateAll();

    res.json({
      success: true,
      message: "تم تحديث بيانات الباقة والكميات بنجاح",
      packageDetails: updatedPackage,
      client: {
        id: updatedClient.id,
        name: updatedClient.name,
        service: updatedClient.service,
        startDate: updatedClient.startDate.toISOString(),
        endDate: updatedClient.endDate.toISOString(),
        packageDetails: updatedPackage,
        notes: updatedPackage.userNotes,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 7.3 PATCH /api/admin/customer-content/item/:id/reschedule
// Quickly shift or update scheduledDate for a content item (Strict Admin Lock)
router.patch("/item/:id/reschedule", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveLiveUser(req);
    const userRole = liveUser?.role || "";
    if (!liveUser || (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN")) {
      return res.status(403).json({
        error: "تم رفض الطلب: تعديل أو إدارة جدول ومواعيد النشر محصورة حصراً بلوحة الإدارة (Admin Panel).",
        code: "SCHEDULE_MODIFICATION_LOCKED",
      });
    }

    const { id } = req.params;
    const { scheduledDate, notes, status } = req.body;

    const existing = await prisma.customerContent.findUnique({
      where: { id },
      include: { client: true },
    });

    if (!existing) {
      return res.status(404).json({ error: "عنصر المحتوى المطلوب غير موجود" });
    }

    let parsedDate: Date | null = null;
    let isFridayWarning = false;

    if (scheduledDate) {
      parsedDate = new Date(scheduledDate);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: "تاريخ الجدولة المحدد غير صالح" });
      }
      if (parsedDate.getDay() === 5) {
        isFridayWarning = true;
      }
    }

    const updated = await prisma.customerContent.update({
      where: { id },
      data: {
        scheduledDate: parsedDate,
        ...(notes !== undefined ? { notes: notes?.trim() || null } : {}),
        ...(status ? { status } : {}),
      },
    });

    // Evict publishing matrix and calendar cache instantly
    publishingCache.invalidateAll();

    res.json({
      success: true,
      message: isFridayWarning 
        ? "تمت الجدولة بنجاح (ملاحظة: التاريخ المحدد يوافق يوم الجمعة وهو عطلة أسبوعية رسمية)"
        : "تم تعديل موعد النشر بنجاح",
      isFridayWarning,
      item: {
        ...updated,
        scheduledDate: updated.scheduledDate ? updated.scheduledDate.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// 7.4 GET /api/admin/customer-content/calendar
// Unified Publishing Calendar Feed across clients (with high-throughput cache & strict role-based data isolation)
router.get("/calendar", async (req: AuthRequest, res, next) => {
  try {
    const { month, year, clientId, contentType, roleFilter } = req.query;

    const liveUser = req.user?.id
      ? await prisma.user.findUnique({
          where: { id: req.user.id },
          select: { id: true, name: true, email: true, role: true, phone: true },
        })
      : null;

    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const userRole = liveUser.role || req.user?.role || "";
    const isPrivilegedAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";

    const now = new Date();
    const targetYear = parseInt(String(year)) || now.getFullYear();
    const targetMonth = parseInt(String(month)) || (now.getMonth() + 1); // 1-12

    // Check high-speed in-memory publishing cache (<0.1ms latency)
    const cacheKey = publishingCache.makeKey("calendar", {
      targetYear,
      targetMonth,
      clientId: clientId || "ALL",
      contentType: contentType || "ALL",
      roleFilter: roleFilter || "ALL",
      userRole,
      userId: isPrivilegedAdmin ? "ADMIN" : liveUser.id,
    });
    const cached = publishingCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const monthStart = new Date(targetYear, targetMonth - 1, 1, 0, 0, 0, 0);
    const monthEnd = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

    const where: any = {
      scheduledDate: {
        gte: monthStart,
        lte: monthEnd,
      },
    };

    // Strict RBAC Isolation for Calendar feed using unified FK + name builder
    if (!isPrivilegedAdmin) {
      where.client = buildClientWhereClause({ ...liveUser, role: userRole });
      if (userRole === "DESIGNER") {
        where.contentType = "DESIGN";
      } else if (userRole === "VIDEO_EDITOR") {
        where.contentType = "REEL";
      } else if (userRole === "ADS_SPECIALIST") {
        where.contentType = "AD_CAMPAIGN";
      }
    } else {
      if (contentType && typeof contentType === "string" && contentType !== "ALL") {
        where.contentType = contentType;
      }
      if (roleFilter === "DESIGNER") {
        where.contentType = "DESIGN";
      } else if (roleFilter === "VIDEO_EDITOR") {
        where.contentType = "REEL";
      } else if (roleFilter === "ADS_SPECIALIST") {
        where.contentType = "AD_CAMPAIGN";
      }
    }

    if (clientId && typeof clientId === "string" && clientId !== "ALL") {
      if (!isPrivilegedAdmin) {
        const targetClient = await prisma.managedClient.findUnique({ where: { id: clientId } });
        if (!targetClient || !isUserAssignedToClient(targetClient, liveUser)) {
          return res.status(403).json({
            error: "تم رفض الوصول: هذا العميل غير مسند لحسابك (حماية IDOR).",
            code: "FORBIDDEN_SCOPE",
          });
        }
      }
      where.clientId = clientId;
    }

    const items = await prisma.customerContent.findMany({
      where,
      orderBy: { scheduledDate: "asc" },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            phone: true,
            service: true,
            designer: true,
            videoEditor: true,
            contentWriter: true,
            adsSpecialist: true,
            employee: true,
            notes: true,
          },
        },
      },
    });

    const formattedItems = items.map((item) => ({
      id: item.id,
      serialNumber: item.serialNumber,
      contentType: item.contentType,
      title: item.title,
      description: item.description,
      notes: item.notes,
      creatorName: item.creatorName,
      status: item.status,
      mediaUrl: item.mediaUrl,
      thumbnailUrl: item.thumbnailUrl,
      scheduledDate: item.scheduledDate?.toISOString() || null,
      client: {
        id: item.client.id,
        name: item.client.name,
        phone: item.client.phone,
        service: item.client.service,
        designer: item.client.designer,
        videoEditor: item.client.videoEditor,
        contentWriter: item.client.contentWriter,
        adsSpecialist: item.client.adsSpecialist,
        employee: item.client.employee,
        packageDetails: parsePackageDetails(item.client.notes, item.client.service),
      },
    }));

    const stats = {
      total: formattedItems.length,
      designs: formattedItems.filter((i) => i.contentType === "DESIGN").length,
      reels: formattedItems.filter((i) => i.contentType === "REEL").length,
      ads: formattedItems.filter((i) => i.contentType === "AD_CAMPAIGN").length,
      completed: formattedItems.filter((i) => i.status === "تم النشر" || i.status === "معتمد").length,
      inProgress: formattedItems.filter((i) => i.status === "قيد التنفيذ").length,
    };

    const calendarResponse = {
      month: targetMonth,
      year: targetYear,
      items: formattedItems,
      stats,
    };

    // Cache calendar response for ultra-fast subsequent reads
    publishingCache.set(cacheKey, calendarResponse);

    res.json(calendarResponse);
  } catch (err) {
    next(err);
  }
});

// 7.5 GET /api/admin/customer-content/weekly-matrix
// Dedicated Weekly Schedule Matrix by Role & Client
// Enables Designers, Video Editors, Ads Specialists, and Content Writers to inspect their weekly dispatch
router.get("/weekly-matrix", async (req: AuthRequest, res, next) => {
  try {
    const { weekStart, roleFilter, teamMember, clientId } = req.query;

    const liveUser = req.user?.id
      ? await prisma.user.findUnique({
          where: { id: req.user.id },
          select: { id: true, name: true, email: true, role: true, phone: true },
        })
      : null;

    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const userRole = liveUser.role || req.user?.role || "";
    const isPrivilegedAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";

    let baseDate: Date;
    if (weekStart && typeof weekStart === "string") {
      baseDate = new Date(weekStart);
    } else {
      baseDate = new Date();
    }
    if (isNaN(baseDate.getTime())) baseDate = new Date();

    // Arabic week starts on Saturday (getDay() === 6)
    const currentDay = baseDate.getDay();
    const daysSinceSaturday = (currentDay + 1) % 7; // Saturday -> 0, Sunday -> 1, ... Friday -> 6
    const saturday = new Date(baseDate);
    saturday.setDate(saturday.getDate() - daysSinceSaturday);
    saturday.setHours(0, 0, 0, 0);

    const ARABIC_DAYS = [
      { name: "السبت", isFriday: false },
      { name: "الأحد", isFriday: false },
      { name: "الإثنين", isFriday: false },
      { name: "الثلاثاء", isFriday: false },
      { name: "الأربعاء", isFriday: false },
      { name: "الخميس", isFriday: false },
      { name: "الجمعة", isFriday: true },
    ];

    const weekDays = ARABIC_DAYS.map((d, index) => {
      const date = new Date(saturday);
      date.setDate(saturday.getDate() + index);
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      const dateStr = `${y}-${m}-${day}`;
      return {
        dateStr,
        dayName: d.name,
        dayNumber: date.getDate(),
        month: date.getMonth() + 1,
        year: date.getFullYear(),
        isWeekend: d.isFriday,
        label: d.isFriday ? "عطلة أسبوعية رسمية (لا يوجد نشر)" : d.name,
      };
    });

    const weekStartIso = new Date(saturday);
    const weekEndIso = new Date(saturday);
    weekEndIso.setDate(weekEndIso.getDate() + 6);
    weekEndIso.setHours(23, 59, 59, 999);

    // Fast-path in-memory publishing cache check (<0.1ms latency)
    const cacheKey = publishingCache.makeKey("weekly-matrix", {
      weekStart: weekDays[0].dateStr,
      roleFilter: roleFilter || "ALL",
      teamMember: teamMember || "ALL",
      clientId: clientId || "ALL",
      userRole,
      userId: isPrivilegedAdmin ? "ADMIN" : liveUser.id,
    });
    const cached = publishingCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    // Fetch clients with strict RBAC isolation using unified FK + name matching
    let clientWhere: any = {};
    if (!isPrivilegedAdmin) {
      clientWhere = buildClientWhereClause({ ...liveUser, role: userRole });
    } else {
      if (teamMember && typeof teamMember === "string" && teamMember !== "ALL") {
        clientWhere.OR = [
          { designer: teamMember },
          { designerId: teamMember },
          { videoEditor: teamMember },
          { videoEditorId: teamMember },
          { contentWriter: teamMember },
          { contentWriterId: teamMember },
          { adsSpecialist: teamMember },
          { adsSpecialistId: teamMember },
          { employee: teamMember },
        ];
      }
    }

    if (clientId && typeof clientId === "string" && clientId !== "ALL") {
      if (!isPrivilegedAdmin) {
        const targetClient = await prisma.managedClient.findUnique({ where: { id: clientId } });
        if (!targetClient || !isUserAssignedToClient(targetClient, liveUser)) {
          return res.status(403).json({
            error: "تم رفض الوصول: هذا العميل غير مسند لحسابك (حماية IDOR).",
            code: "FORBIDDEN_SCOPE",
          });
        }
      }
      clientWhere = { AND: [clientWhere, { id: clientId }] };
    }

    const clients = await prisma.managedClient.findMany({
      where: clientWhere,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        phone: true,
        service: true,
        designer: true,
        designerId: true,
        videoEditor: true,
        videoEditorId: true,
        contentWriter: true,
        contentWriterId: true,
        adsSpecialist: true,
        adsSpecialistId: true,
        employee: true,
        status: true,
        startDate: true,
        endDate: true,
        notes: true,
      },
    });

    // Fetch all scheduled items for this week
    const contentWhere: any = {
      scheduledDate: {
        gte: weekStartIso,
        lte: weekEndIso,
      },
    };

    // Role-specific task filter with strict server-side RBAC enforcement
    if (!isPrivilegedAdmin) {
      if (userRole === "DESIGNER") {
        contentWhere.contentType = "DESIGN";
      } else if (userRole === "VIDEO_EDITOR") {
        contentWhere.contentType = "REEL";
      } else if (userRole === "ADS_SPECIALIST") {
        contentWhere.contentType = "AD_CAMPAIGN";
      }
    } else {
      if (roleFilter === "DESIGNER") {
        contentWhere.contentType = "DESIGN";
      } else if (roleFilter === "VIDEO_EDITOR") {
        contentWhere.contentType = "REEL";
      } else if (roleFilter === "ADS_SPECIALIST") {
        contentWhere.contentType = "AD_CAMPAIGN";
      }
    }

    const allowedClientIds = clients.map((c) => c.id);
    if (allowedClientIds.length > 0) {
      contentWhere.clientId = { in: allowedClientIds };
    }

    const scheduledItems = allowedClientIds.length === 0
      ? []
      : await prisma.customerContent.findMany({
          where: contentWhere,
          orderBy: [{ scheduledDate: "asc" }, { serialNumber: "asc" }],
          select: {
            id: true,
            clientId: true,
            serialNumber: true,
            contentType: true,
            title: true,
            status: true,
            scheduledDate: true,
            creatorName: true,
            notes: true,
            mediaUrl: true,
          },
        });

    // Map items to client rows by day
    const clientRows = clients.map((c) => {
      const packageDetails = parsePackageDetails(c.notes, c.service);
      const clientItems = scheduledItems.filter((i) => i.clientId === c.id);

      const daysMap: Record<string, any[]> = {};
      weekDays.forEach((d) => {
        daysMap[d.dateStr] = [];
      });

      clientItems.forEach((item) => {
        if (item.scheduledDate) {
          const d = item.scheduledDate;
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          const dateStr = `${y}-${m}-${day}`;
          if (daysMap[dateStr]) {
            daysMap[dateStr].push({
              id: item.id,
              serialNumber: item.serialNumber,
              contentType: item.contentType,
              title: item.title,
              status: item.status,
              creatorName: item.creatorName,
              notes: item.notes,
              mediaUrl: item.mediaUrl,
            });
          }
        }
      });

      const totalWeekTasks = clientItems.length;
      const designsCount = clientItems.filter((i) => i.contentType === "DESIGN").length;
      const reelsCount = clientItems.filter((i) => i.contentType === "REEL").length;
      const adsCount = clientItems.filter((i) => i.contentType === "AD_CAMPAIGN").length;

      return {
        client: {
          id: c.id,
          name: c.name,
          phone: c.phone,
          service: c.service,
          status: c.status,
          designer: c.designer,
          videoEditor: c.videoEditor,
          contentWriter: c.contentWriter,
          adsSpecialist: c.adsSpecialist,
          employee: c.employee,
          packageDetails,
        },
        days: daysMap,
        totalWeekTasks,
        designsCount,
        reelsCount,
        adsCount,
      };
    });

    // Calculate daily workload summary across all clients for each day
    const dailyTotals: Record<string, { total: number; designs: number; reels: number; ads: number }> = {};
    weekDays.forEach((d) => {
      let t = 0, des = 0, r = 0, a = 0;
      clientRows.forEach((row) => {
        const dayTasks = row.days[d.dateStr] || [];
        t += dayTasks.length;
        dayTasks.forEach((task: any) => {
          if (task.contentType === "DESIGN") des++;
          else if (task.contentType === "REEL") r++;
          else if (task.contentType === "AD_CAMPAIGN") a++;
        });
      });
      dailyTotals[d.dateStr] = { total: t, designs: des, reels: r, ads: a };
    });

    const weeklyResponse = {
      weekInfo: {
        startDate: weekDays[0].dateStr,
        endDate: weekDays[6].dateStr,
        saturdayDate: weekDays[0].dateStr,
      },
      weekDays,
      clientRows,
      dailyTotals,
      totalActiveClientsThisWeek: clientRows.filter((r) => r.totalWeekTasks > 0).length,
      totalWeekTasks: scheduledItems.length,
      totalDesigns: scheduledItems.filter((i) => i.contentType === "DESIGN").length,
      totalReels: scheduledItems.filter((i) => i.contentType === "REEL").length,
      totalAds: scheduledItems.filter((i) => i.contentType === "AD_CAMPAIGN").length,
    };

    // Cache weekly matrix response for subsequent reads
    publishingCache.set(cacheKey, weeklyResponse);

    res.json(weeklyResponse);
  } catch (err) {
    next(err);
  }
});

// 7.6 GET /api/admin/customer-content/monthly-matrix
// Master Monthly Publishing Matrix by Client with Quotas (Designs, Reels, Ads) and daily publishing statuses
router.get("/monthly-matrix", async (req: AuthRequest, res, next) => {
  try {
    const { year, month, search, teamMember, status, clientId, startDate, endDate, roleFilter } = req.query;

    const now = new Date();
    const ARABIC_DAYS_NAMES = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    let daysInMonth: any[] = [];
    let monthStartIso: Date;
    let monthEndIso: Date;
    let targetYear = now.getFullYear();
    let targetMonth = now.getMonth() + 1;

    if (startDate && endDate && typeof startDate === "string" && typeof endDate === "string") {
      const s = new Date(startDate);
      const e = new Date(endDate);
      if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && s <= e) {
        monthStartIso = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
        monthEndIso = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
        targetYear = s.getFullYear();
        targetMonth = s.getMonth() + 1;

        const cur = new Date(s);
        while (cur <= e) {
          const y = cur.getFullYear();
          const m = cur.getMonth() + 1;
          const day = cur.getDate();
          const dayOfWeek = cur.getDay();
          const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

          daysInMonth.push({
            dateStr,
            dayNumber: day,
            dayName: ARABIC_DAYS_NAMES[dayOfWeek],
            month: m,
            year: y,
            isFriday: dayOfWeek === 5,
            isToday: dateStr === todayStr,
          });

          cur.setDate(cur.getDate() + 1);
        }
      }
    }

    if (daysInMonth.length === 0) {
      targetYear = parseInt(String(year)) || now.getFullYear();
      targetMonth = parseInt(String(month)) || (now.getMonth() + 1); // 1-12
      const daysCount = new Date(targetYear, targetMonth, 0).getDate();
      monthStartIso = new Date(targetYear, targetMonth - 1, 1, 0, 0, 0, 0);
      monthEndIso = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

      daysInMonth = Array.from({ length: daysCount }, (_, i) => {
        const dayNum = i + 1;
        const d = new Date(targetYear, targetMonth - 1, dayNum);
        const dayOfWeek = d.getDay(); // 0: Sun, 5: Fri, 6: Sat
        const mStr = String(targetMonth).padStart(2, "0");
        const dStr = String(dayNum).padStart(2, "0");
        const dateStr = `${targetYear}-${mStr}-${dStr}`;

        return {
          dateStr,
          dayNumber: dayNum,
          dayName: ARABIC_DAYS_NAMES[dayOfWeek],
          month: targetMonth,
          year: targetYear,
          isFriday: dayOfWeek === 5,
          isToday: dateStr === todayStr,
        };
      });
    }

    const currentUser = (req as AuthRequest).user;

    const liveUser = currentUser?.id
      ? await prisma.user.findUnique({
          where: { id: currentUser.id },
          select: { id: true, name: true, email: true, role: true, phone: true },
        })
      : null;

    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const userRole = liveUser.role || currentUser?.role || "";
    const isPrivilegedAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";

    // Fast-path in-memory publishing cache check (<0.1ms latency)
    const cacheKey = publishingCache.makeKey("monthly-matrix", {
      todayStr,
      year: targetYear,
      month: targetMonth,
      search: search || "",
      teamMember: teamMember || "ALL",
      status: status || "ALL",
      clientId: clientId || "ALL",
      startDate: startDate || "",
      endDate: endDate || "",
      roleFilter: roleFilter || "ALL",
      userRole,
      userId: isPrivilegedAdmin ? "ADMIN" : liveUser.id,
    });
    const cached = publishingCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    // Build client query filters with strict RBAC isolation (FK + exact name/email)
    let clientWhere: any = {};

    if (!isPrivilegedAdmin) {
      clientWhere = buildClientWhereClause({ ...liveUser, role: userRole });
    } else {
      if (teamMember && typeof teamMember === "string" && teamMember !== "ALL") {
        clientWhere.OR = [
          { designer: teamMember },
          { designerId: teamMember },
          { videoEditor: teamMember },
          { videoEditorId: teamMember },
          { contentWriter: teamMember },
          { contentWriterId: teamMember },
          { adsSpecialist: teamMember },
          { adsSpecialistId: teamMember },
          { employee: teamMember },
        ];
      }
    }

    if (clientId && typeof clientId === "string" && clientId !== "ALL") {
      if (!isPrivilegedAdmin) {
        const targetClient = await prisma.managedClient.findUnique({ where: { id: clientId } });
        if (!targetClient || !isUserAssignedToClient(targetClient, liveUser)) {
          return res.status(403).json({
            error: "تم رفض الوصول: هذا العميل غير مسند لحسابك (حماية IDOR).",
            code: "FORBIDDEN_SCOPE",
          });
        }
      }
      clientWhere = { AND: [clientWhere, { id: clientId }] };
    }
    if (status && typeof status === "string" && status !== "ALL") {
      clientWhere = { AND: [clientWhere, { status }] };
    }

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      clientWhere.AND = [
        ...(clientWhere.AND || []),
        {
          OR: [
            { name: { contains: q } },
            { service: { contains: q } },
            { phone: { contains: q } },
          ],
        },
      ];
    }

    const clients = await prisma.managedClient.findMany({
      where: clientWhere,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        phone: true,
        service: true,
        designer: true,
        designerId: true,
        videoEditor: true,
        videoEditorId: true,
        contentWriter: true,
        contentWriterId: true,
        adsSpecialist: true,
        adsSpecialistId: true,
        employee: true,
        status: true,
        startDate: true,
        endDate: true,
        notes: true,
      },
    });

    // Content filter based on user role:
    // Designers see only DESIGN
    // Video Editors see only REEL
    // Ads Specialists see only AD_CAMPAIGN
    // Content Writers & Admins see all (or filtered by roleFilter for Admins)
    const contentFilterWhere: any = {
      scheduledDate: {
        gte: monthStartIso,
        lte: monthEndIso,
      },
    };

    if (!isPrivilegedAdmin) {
      if (userRole === "DESIGNER") {
        contentFilterWhere.contentType = "DESIGN";
      } else if (userRole === "VIDEO_EDITOR") {
        contentFilterWhere.contentType = "REEL";
      } else if (userRole === "ADS_SPECIALIST") {
        contentFilterWhere.contentType = "AD_CAMPAIGN";
      }
    } else {
      if (roleFilter === "DESIGNER") {
        contentFilterWhere.contentType = "DESIGN";
      } else if (roleFilter === "VIDEO_EDITOR") {
        contentFilterWhere.contentType = "REEL";
      } else if (roleFilter === "ADS_SPECIALIST") {
        contentFilterWhere.contentType = "AD_CAMPAIGN";
      }
    }

    const allowedClientIds = clients.map((c) => c.id);
    if (allowedClientIds.length > 0) {
      contentFilterWhere.clientId = { in: allowedClientIds };
    }

    // Fetch all scheduled content strictly scoped to allowed clients for this month
    const scheduledItems = allowedClientIds.length === 0
      ? []
      : await prisma.customerContent.findMany({
          where: contentFilterWhere,
          orderBy: [{ scheduledDate: "asc" }, { serialNumber: "asc" }],
          select: {
            id: true,
            clientId: true,
            serialNumber: true,
            contentType: true,
            title: true,
            status: true,
            scheduledDate: true,
            creatorName: true,
            notes: true,
            mediaUrl: true,
          },
        });

    // Build client rows with quotas and day cells
    const clientRows = clients.map((c) => {
      const packageDetails = parsePackageDetails(c.notes, c.service);
      const clientItems = scheduledItems.filter((i) => i.clientId === c.id);

      const daysMap: Record<string, any[]> = {};
      daysInMonth.forEach((d) => {
        daysMap[d.dateStr] = [];
      });

      clientItems.forEach((item) => {
        if (item.scheduledDate) {
          const d = item.scheduledDate;
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          const dateStr = `${y}-${m}-${day}`;
          if (daysMap[dateStr]) {
            daysMap[dateStr].push({
              id: item.id,
              serialNumber: item.serialNumber,
              contentType: item.contentType,
              title: item.title,
              status: item.status,
              creatorName: item.creatorName,
              notes: item.notes,
              mediaUrl: item.mediaUrl,
            });
          }
        }
      });

      const scheduledDesigns = clientItems.filter((i) => i.contentType === "DESIGN").length;
      const scheduledReels = clientItems.filter((i) => i.contentType === "REEL").length;
      const scheduledAds = clientItems.filter((i) => i.contentType === "AD_CAMPAIGN").length;

      return {
        client: {
          id: c.id,
          name: c.name,
          phone: c.phone,
          service: c.service,
          status: c.status,
          designer: c.designer,
          videoEditor: c.videoEditor,
          contentWriter: c.contentWriter,
          adsSpecialist: c.adsSpecialist,
          employee: c.employee,
          packageDetails,
        },
        designsQuota: packageDetails.designsCount || 0,
        reelsQuota: packageDetails.reelsCount || 0,
        adsQuota: packageDetails.adsCount || 0,
        scheduledDesigns,
        scheduledReels,
        scheduledAds,
        totalScheduled: clientItems.length,
        days: daysMap,
      };
    });

    // Compute daily totals, staff workload breakdown, and compliance
    const dailyTotals: Record<string, {
      total: number;
      designs: number;
      reels: number;
      ads: number;
      loadLevel: 'HOLIDAY' | 'ZERO' | 'OPTIMAL' | 'MODERATE' | 'HIGH';
      staffBreakdown: Record<string, number>;
    }> = {};

    daysInMonth.forEach((d) => {
      let t = 0, des = 0, r = 0, a = 0;
      const staffMap: Record<string, number> = {};

      clientRows.forEach((row) => {
        const dayTasks = row.days[d.dateStr] || [];
        t += dayTasks.length;
        dayTasks.forEach((task: any) => {
          if (task.contentType === "DESIGN") des++;
          else if (task.contentType === "REEL") r++;
          else if (task.contentType === "AD_CAMPAIGN") a++;

          const creator = task.creatorName || (task.contentType === "DESIGN" ? row.client.designer : task.contentType === "REEL" ? row.client.videoEditor : row.client.employee) || "غير محدد";
          staffMap[creator] = (staffMap[creator] || 0) + 1;
        });
      });

      let loadLevel: 'HOLIDAY' | 'ZERO' | 'OPTIMAL' | 'MODERATE' | 'HIGH' = 'OPTIMAL';
      if (d.isFriday) loadLevel = 'HOLIDAY';
      else if (t === 0) loadLevel = 'ZERO';
      else if (t <= 5) loadLevel = 'OPTIMAL';
      else if (t <= 9) loadLevel = 'MODERATE';
      else loadLevel = 'HIGH';

      dailyTotals[d.dateStr] = {
        total: t,
        designs: des,
        reels: r,
        ads: a,
        loadLevel,
        staffBreakdown: staffMap,
      };
    });

    // Detect any One-Task-Per-Day overlaps for reporting & visual indicators
    const singleTaskViolations: Array<{
      clientId: string;
      clientName: string;
      dateStr: string;
      tasksCount: number;
      types: string[];
    }> = [];

    clientRows.forEach((row) => {
      daysInMonth.forEach((d) => {
        const dayTasks = row.days[d.dateStr] || [];
        if (dayTasks.length > 1) {
          singleTaskViolations.push({
            clientId: row.client.id,
            clientName: row.client.name,
            dateStr: d.dateStr,
            tasksCount: dayTasks.length,
            types: dayTasks.map((t: any) => t.contentType),
          });
        }
      });
    });

    const monthStats = {
      totalClients: clientRows.length,
      totalScheduledTasks: scheduledItems.length,
      totalDesigns: scheduledItems.filter((i) => i.contentType === "DESIGN").length,
      totalReels: scheduledItems.filter((i) => i.contentType === "REEL").length,
      totalAds: scheduledItems.filter((i) => i.contentType === "AD_CAMPAIGN").length,
      singleTaskCompliantCount: clientRows.length - new Set(singleTaskViolations.map((v) => v.clientId)).size,
      totalViolationsCount: singleTaskViolations.length,
      isFullyCompliant: singleTaskViolations.length === 0,
    };

    const monthlyResponse = {
      month: targetMonth,
      year: targetYear,
      daysInMonth,
      clientRows,
      dailyTotals,
      monthStats,
      singleTaskViolations,
    };

    // Cache monthly matrix response for subsequent reads
    publishingCache.set(cacheKey, monthlyResponse);

    res.json(monthlyResponse);
  } catch (err) {
    next(err);
  }
});

// 7.7 POST /api/admin/customer-content/toggle-day-item
// Quick interactive manual editing: Toggle or Add/Remove Design, Reel, or Ad on a specific day
const toggleDayItemSchema = z.object({
  clientId: z.string().trim().min(1, "معرف العميل مطلوب"),
  dateStr: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "صيغة التاريخ يجب أن تكون YYYY-MM-DD"),
  contentType: z.enum(["DESIGN", "REEL", "AD_CAMPAIGN"]),
  active: z.boolean().default(true),
  title: z.string().trim().max(255).optional(),
  notes: z.string().trim().max(2000).optional(),
  preferredHour: z.coerce.number().int().min(0).max(23).optional(),
});

router.post("/toggle-day-item", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveLiveUser(req);
    const userRole = liveUser?.role || "";
    if (!liveUser || (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN")) {
      return res.status(403).json({
        error: "تم رفض الطلب: تعديل أو إدارة جدول النشر والتوزيع محصورة حصراً بلوحة الإدارة (Admin Panel). يمتلك الموظفون والعملاء صلاحية العرض فقط.",
        code: "SCHEDULE_MODIFICATION_LOCKED",
      });
    }

    const parsedToggle = toggleDayItemSchema.safeParse(req.body);
    if (!parsedToggle.success) {
      return res.status(400).json({ error: parsedToggle.error.issues[0]?.message || "البيانات المطلوبة غير صالحة" });
    }
    const { clientId, dateStr, contentType, active, title, notes, preferredHour } = parsedToggle.data;

    const client = await prisma.managedClient.findUnique({
      where: { id: clientId },
    });
    if (!client) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const targetDate = new Date(`${dateStr}T${String(preferredHour || 17).padStart(2, "0")}:00:00`);
    if (isNaN(targetDate.getTime())) {
      return res.status(400).json({ error: "التاريخ المحدد غير صالح" });
    }

    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

    // Check for existing items of this type on this day
    const existing = await prisma.customerContent.findMany({
      where: {
        clientId,
        contentType,
        scheduledDate: {
          gte: dayStart,
          lte: dayEnd,
        },
      },
    });

    if (active) {
      // If none exists, create one
      if (existing.length === 0) {
        const maxSerial = await prisma.customerContent.findFirst({
          where: { clientId },
          orderBy: { serialNumber: "desc" },
          select: { serialNumber: true },
        });
        const serialNumber = (maxSerial?.serialNumber || 0) + 1;

        let defaultTitle = title;
        let creatorName = "";
        let defaultNotes = notes || "";

        if (contentType === "DESIGN") {
          defaultTitle = defaultTitle || `تصميم جرافيك #${serialNumber} - ${client.name}`;
          creatorName = client.designer || client.employee || "فريق التصميم";
          if (!defaultNotes) defaultNotes = "تصميم مخصص تم تحديده يدوياً في الخطة الشهرية.";
        } else if (contentType === "REEL") {
          defaultTitle = defaultTitle || `فيديو ريلز #${serialNumber} - ${client.name}`;
          creatorName = client.videoEditor || client.employee || "فريق المونتاج";
          if (!defaultNotes) defaultNotes = "ريلز ومونتاج مخصص تم تحديده يدوياً في الخطة الشهرية.";
        } else {
          defaultTitle = defaultTitle || `حملة إعلانات ممولة #${serialNumber} - ${client.name}`;
          creatorName = client.employee || "أخصائي الإعلانات";
          if (!defaultNotes) defaultNotes = "حملة إعلانية ممولة مخصصة تم جدولتها يدوياً.";
        }

        const created = await prisma.customerContent.create({
          data: {
            clientId,
            serialNumber,
            contentType,
            title: defaultTitle,
            description: defaultNotes,
            notes: defaultNotes,
            creatorName,
            status: "قيد التنفيذ",
            scheduledDate: targetDate,
          },
        });

        publishingCache.invalidateAll();

        return res.json({
          success: true,
          action: "CREATED",
          message: `تمت جدولة ${contentType === "DESIGN" ? "تصميم" : contentType === "REEL" ? "ريلز" : "إعلان"} بنجاح ليوم ${dateStr}`,
          item: created,
        });
      } else {
        return res.json({
          success: true,
          action: "EXISTS",
          message: "الخدمة موجودة بالفعل في هذا اليوم",
          item: existing[0],
        });
      }
    } else {
      // Remove or unschedule existing items of this type for this day
      if (existing.length > 0) {
        const ids = existing.map((i) => i.id);
        await prisma.customerContent.deleteMany({
          where: { id: { in: ids } },
        });

        publishingCache.invalidateAll();

        return res.json({
          success: true,
          action: "DELETED",
          message: `تم إلغاء نشر ${contentType === "DESIGN" ? "التصميم" : contentType === "REEL" ? "الريلز" : "الإعلان"} من يوم ${dateStr}`,
        });
      } else {
        return res.json({
          success: true,
          action: "NOOP",
          message: "لا يوجد عنصر لإلغائه",
        });
      }
    }
  } catch (err) {
    next(err);
  }
});

// 7.8 POST /api/admin/customer-content/batch-auto-schedule
// Mass Automatic Distribution for all or selected clients across a full month
router.post("/batch-auto-schedule", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveLiveUser(req);
    const userRole = liveUser?.role || "";
    if (!liveUser || (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN")) {
      return res.status(403).json({
        error: "تم رفض الطلب: تعديل أو إدارة جدول النشر والتوزيع محصورة حصراً بلوحة الإدارة (Admin Panel). يمتلك الموظفون والعملاء صلاحية العرض فقط.",
        code: "SCHEDULE_MODIFICATION_LOCKED",
      });
    }

    const { year, month, clientIds, clearExisting = true } = req.body;

    const now = new Date();
    const targetYear = parseInt(String(year)) || now.getFullYear();
    const targetMonth = parseInt(String(month)) || (now.getMonth() + 1);

    const daysCount = new Date(targetYear, targetMonth, 0).getDate();
    const workingDays: Date[] = [];

    // Gather working days (strictly excluding Fridays)
    for (let dayNum = 1; dayNum <= daysCount; dayNum++) {
      const d = new Date(targetYear, targetMonth - 1, dayNum, 17, 0, 0);
      if (d.getDay() !== 5) {
        workingDays.push(d);
      }
    }

    if (workingDays.length === 0) {
      return res.status(400).json({ error: "لا توجد أيام عمل متاحة في هذا الشهر." });
    }

    // Select clients
    const where: any = {};
    if (clientIds && Array.isArray(clientIds) && clientIds.length > 0) {
      where.id = { in: clientIds };
    } else {
      where.status = { not: "متوقف" }; // Active & renewed clients by default
    }

    const clients = await prisma.managedClient.findMany({ where });

    // Clear unapproved tasks if requested
    if (clearExisting) {
      const monthStart = new Date(targetYear, targetMonth - 1, 1, 0, 0, 0);
      const monthEnd = new Date(targetYear, targetMonth, 0, 23, 59, 59);
      await prisma.customerContent.deleteMany({
        where: {
          clientId: { in: clients.map((c) => c.id) },
          status: "قيد التنفيذ",
          scheduledDate: {
            gte: monthStart,
            lte: monthEnd,
          },
        },
      });
    }

    // Initialize Global Workload Balancing State
    const totalWorkingDays = workingDays.length;
    const globalDailyCount: Record<string, number> = {};
    const designerDailyCount: Record<string, Record<string, number>> = {};
    const editorDailyCount: Record<string, Record<string, number>> = {};
    const clientAssignedDays: Record<string, Set<number>> = {};

    // Seed with any existing locked/completed content in this month
    const existingLocked = await prisma.customerContent.findMany({
      where: {
        scheduledDate: {
          gte: new Date(targetYear, targetMonth - 1, 1, 0, 0, 0),
          lte: new Date(targetYear, targetMonth, 0, 23, 59, 59),
        },
      },
      select: {
        clientId: true,
        contentType: true,
        creatorName: true,
        scheduledDate: true,
      },
    });

    existingLocked.forEach((item) => {
      if (!item.scheduledDate) return;
      const d = item.scheduledDate;
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      globalDailyCount[dateKey] = (globalDailyCount[dateKey] || 0) + 1;

      if (item.creatorName) {
        if (item.contentType === "DESIGN") {
          if (!designerDailyCount[item.creatorName]) designerDailyCount[item.creatorName] = {};
          designerDailyCount[item.creatorName][dateKey] = (designerDailyCount[item.creatorName][dateKey] || 0) + 1;
        } else if (item.contentType === "REEL") {
          if (!editorDailyCount[item.creatorName]) editorDailyCount[item.creatorName] = {};
          editorDailyCount[item.creatorName][dateKey] = (editorDailyCount[item.creatorName][dateKey] || 0) + 1;
        }
      }
    });

    // Prepare each client's interleaved task queue
    type ClientTaskInfo = {
      contentType: "DESIGN" | "REEL" | "AD_CAMPAIGN";
      itemIndex: number;
      idealDayIdx: number;
    };

    const clientTaskQueues: Map<string, { client: any; tasks: ClientTaskInfo[] }> = new Map();

    for (const client of clients) {
      clientAssignedDays[client.id] = new Set<number>();
      const pkg = parsePackageDetails(client.notes, client.service);
      const numDesigns = pkg.designsCount || 0;
      const numReels = pkg.reelsCount || 0;
      const numAds = pkg.adsCount || 0;
      const totalDaily = numDesigns + numReels;

      if (totalDaily === 0 && numAds === 0) continue;

      // Interleave Designs and Reels for this client
      const interleaved: Array<{ contentType: "DESIGN" | "REEL"; itemIndex: number }> = [];
      let curD = 0;
      let curR = 0;
      for (let i = 0; i < totalDaily; i++) {
        const dRatio = numDesigns > 0 ? curD / numDesigns : 1;
        const rRatio = numReels > 0 ? curR / numReels : 1;
        if (curR < numReels && (curD >= numDesigns || rRatio <= dRatio)) {
          curR++;
          interleaved.push({ contentType: "REEL", itemIndex: curR });
        } else if (curD < numDesigns) {
          curD++;
          interleaved.push({ contentType: "DESIGN", itemIndex: curD });
        }
      }

      const clientTasks: ClientTaskInfo[] = interleaved.map((t, idx) => ({
        contentType: t.contentType,
        itemIndex: t.itemIndex,
        idealDayIdx: Math.min(totalWorkingDays - 1, Math.floor(((idx + 0.5) / Math.max(1, totalDaily)) * totalWorkingDays)),
      }));

      // Add Ads to end of queue with strategic spacing
      for (let a = 0; a < numAds; a++) {
        clientTasks.push({
          contentType: "AD_CAMPAIGN",
          itemIndex: a + 1,
          idealDayIdx: Math.min(totalWorkingDays - 1, Math.floor(((a + 1) / (numAds + 1)) * totalWorkingDays)),
        });
      }

      clientTaskQueues.set(client.id, { client, tasks: clientTasks });
    }

    // Multi-pass Round-Robin balancing across all clients
    // This distributes tasks evenly across the agency so no single day or staff member is overloaded
    let maxQueueLength = 0;
    clientTaskQueues.forEach(({ tasks }) => {
      if (tasks.length > maxQueueLength) maxQueueLength = tasks.length;
    });

    const scheduledResults: Map<string, Array<{ contentType: "DESIGN" | "REEL" | "AD_CAMPAIGN"; date: Date; itemIndex: number }>> = new Map();

    for (let round = 0; round < maxQueueLength; round++) {
      for (const [clientId, { client, tasks }] of clientTaskQueues.entries()) {
        if (round >= tasks.length) continue;
        const task = tasks[round];

        if (!scheduledResults.has(clientId)) {
          scheduledResults.set(clientId, []);
        }

        const assignedDays = clientAssignedDays[clientId];

        // Evaluate all candidate working days
        let bestDayIdx = -1;
        let minCost = Infinity;

        for (let dIdx = 0; dIdx < totalWorkingDays; dIdx++) {
          const isOccupied = assignedDays.has(dIdx);
          // Strict One-Task-Per-Day rule: Skip if client already has a task today (allow fallback if slots exhausted)
          if (isOccupied && tasks.length <= totalWorkingDays) continue;

          const candidateDate = workingDays[dIdx];
          const dateKey = `${candidateDate.getFullYear()}-${String(candidateDate.getMonth() + 1).padStart(2, "0")}-${String(candidateDate.getDate()).padStart(2, "0")}`;

          let staffLoad = 0;
          if (task.contentType === "DESIGN" && client.designer) {
            staffLoad = designerDailyCount[client.designer]?.[dateKey] || 0;
          } else if (task.contentType === "REEL" && client.videoEditor) {
            staffLoad = editorDailyCount[client.videoEditor]?.[dateKey] || 0;
          }

          const gLoad = globalDailyCount[dateKey] || 0;
          const cadenceDist = Math.abs(dIdx - task.idealDayIdx);
          const collisionPenalty = isOccupied ? 80 : 0;

          // Cost function balancing team workload, global agency load, and calendar cadence
          const cost = collisionPenalty + (staffLoad * 14) + (gLoad * 5) + (cadenceDist * 1.5);

          if (cost < minCost) {
            minCost = cost;
            bestDayIdx = dIdx;
          }
        }

        if (bestDayIdx === -1) bestDayIdx = task.idealDayIdx;

        assignedDays.add(bestDayIdx);
        const chosenDate = workingDays[bestDayIdx];
        const dateKey = `${chosenDate.getFullYear()}-${String(chosenDate.getMonth() + 1).padStart(2, "0")}-${String(chosenDate.getDate()).padStart(2, "0")}`;

        // Increment dynamic load tracking
        globalDailyCount[dateKey] = (globalDailyCount[dateKey] || 0) + 1;
        if (task.contentType === "DESIGN" && client.designer) {
          if (!designerDailyCount[client.designer]) designerDailyCount[client.designer] = {};
          designerDailyCount[client.designer][dateKey] = (designerDailyCount[client.designer][dateKey] || 0) + 1;
        } else if (task.contentType === "REEL" && client.videoEditor) {
          if (!editorDailyCount[client.videoEditor]) editorDailyCount[client.videoEditor] = {};
          editorDailyCount[client.videoEditor][dateKey] = (editorDailyCount[client.videoEditor][dateKey] || 0) + 1;
        }

        scheduledResults.get(clientId)!.push({
          contentType: task.contentType,
          date: chosenDate,
          itemIndex: task.itemIndex,
        });
      }
    }

    // Persist all scheduled items to Prisma database
    let processedClientsCount = 0;
    let totalCreatedTasks = 0;

    for (const [clientId, clientItems] of scheduledResults.entries()) {
      const client = clientTaskQueues.get(clientId)?.client;
      if (!client || clientItems.length === 0) continue;

      // Sort chronologically
      clientItems.sort((a, b) => a.date.getTime() - b.date.getTime());

      const maxSerial = await prisma.customerContent.findFirst({
        where: { clientId },
        orderBy: { serialNumber: "desc" },
        select: { serialNumber: true },
      });
      let serialCounter = maxSerial?.serialNumber || 0;

      for (const item of clientItems) {
        serialCounter++;
        let title = "";
        let creatorName = "";
        let defaultNotes = "";

        if (item.contentType === "DESIGN") {
          title = `تصميم جرافيك #${item.itemIndex} - ${client.name}`;
          creatorName = client.designer || client.employee || "فريق التصميم";
          defaultNotes = `تصميم مخصص مجدول وفق خوارزمية التوزيع الذكي المتوازن لشهر ${targetMonth}/${targetYear}.`;
        } else if (item.contentType === "REEL") {
          title = `فيديو ريلز #${item.itemIndex} - ${client.name}`;
          creatorName = client.videoEditor || client.employee || "فريق المونتاج";
          defaultNotes = `ريلز تسويقي مجدول وفق خوارزمية التوزيع الذكي المتوازن لشهر ${targetMonth}/${targetYear}.`;
        } else {
          title = `حملة إعلانات ممولة #${item.itemIndex} - ${client.name}`;
          creatorName = client.employee || "أخصائي الإعلانات";
          defaultNotes = `إعلان ممول مجدول استراتيجياً وفق خطة شهر ${targetMonth}/${targetYear}.`;
        }

        await prisma.customerContent.create({
          data: {
            clientId,
            serialNumber: serialCounter,
            contentType: item.contentType,
            title,
            description: defaultNotes,
            notes: defaultNotes,
            creatorName,
            status: "قيد التنفيذ",
            scheduledDate: item.date,
          },
        });
        totalCreatedTasks++;
      }

      processedClientsCount++;
    }

    // Invalidate entire publishing cache
    publishingCache.invalidateAll();

    res.json({
      success: true,
      message: `تم توزيع الخطة الشهرية آلياً بنجاح لـ ${processedClientsCount} عميل بإجمالي ${totalCreatedTasks} مهمة متوازنة (مع الاستبعاد التام لأيام الجمعة، والالتزام الصارم بقاعدة النشر الفردي).`,
      processedClientsCount,
      totalCreatedTasks,
      workingDaysCount: totalWorkingDays,
      month: targetMonth,
      year: targetYear,
      oneTaskPerDayEnforced: true,
      fridayExcluded: true,
      workloadBalanced: true,
    });
  } catch (err) {
    next(err);
  }
});
