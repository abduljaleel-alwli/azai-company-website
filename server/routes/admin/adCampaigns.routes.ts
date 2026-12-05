import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import prisma from "../../models/prisma.js";
import { AuthRequest } from "../../middlewares/auth.js";
import {
  buildClientWhereClause,
  isUserAssignedToClient,
  parsePackageDetails,
  serializePackageDetails,
} from "./customerContent.routes.js";
import { publishingCache } from "../../services/publishingCache.js";
import { addMoney, roundMoney, subMoney } from "../../../shared/currency.js";

export const adCampaignsRouter = Router();

const adsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req: any) => (req.user?.id ? `ads_${req.user.id}` : req.ip || "127.0.0.1"),
  message: { error: "الرجاء الانتظار قليلاً قبل إرسال طلب جديد." },
});

adCampaignsRouter.use(adsLimiter);

const ALLOWED_ADS_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "ADS_SPECIALIST"]);

async function resolveAdsActor(req: AuthRequest) {
  if (!req.user?.id) return null;
  return prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, name: true, email: true, role: true, phone: true },
  });
}

function normalizeDateInput(val: string | Date): Date | null {
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  const trimmed = String(val || "").trim();
  if (!trimmed) return null;
  // Normalize YYYY-MM-DD to midday UTC to prevent timezone day-shift
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T12:00:00.000Z` : trimmed;
  const d = new Date(normalized);
  return isNaN(d.getTime()) ? null : d;
}

const createAdsClientSchema = z.object({
  name: z.string().trim().min(2, "يرجى إدخال اسم العميل (حرفين على الأقل)").max(191),
  phone: z.string().trim().max(50).optional().nullable(),
  packageName: z.string().trim().min(1, "يرجى تحديد اسم الباقة").max(191),
  packageBudget: z.coerce.number().min(0, "ميزانية الباقة يجب أن تكون صفراً أو أكثر").max(100_000_000).default(0),
  adsBudget: z.coerce.number().min(0, "المبلغ المخصص للإعلانات يجب أن يكون صفراً أو أكثر").max(100_000_000).default(0),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  notes: z.string().trim().max(5000).optional().nullable(),
  adsSpecialistId: z.string().trim().optional().nullable(),
  adsSpecialist: z.string().trim().optional().nullable(),
});

const updateClientBudgetSchema = z.object({
  clientName: z.string().trim().min(2, "اسم العميل يجب ألا يقل عن حرفين").max(191).optional(),
  packageName: z.string().trim().min(1, "يرجى تحديد اسم الباقة").max(191).optional(),
  packageBudget: z.coerce.number().min(0, "ميزانية الباقة يجب أن تكون صفراً أو أكثر").max(100_000_000).optional(),
  adsBudget: z.coerce.number().min(0, "المبلغ المخصص للإعلانات يجب أن يكون صفراً أو أكثر").max(100_000_000).optional(),
  notes: z.string().trim().max(5000).optional().nullable(),
});

const campaignSchema = z.object({
  title: z.string().trim().max(255).optional().nullable(),
  platform: z.string().trim().max(100).optional().nullable(),
  budgetSpent: z.coerce
    .number({ message: "يرجى إدخال قيمة رقمية صالحة للميزانية المصروفة" })
    .min(0, "الميزانية المصروفة يجب أن تكون صفراً أو أكثر")
    .max(100_000_000),
  startDate: z.string().min(1, "يرجى تحديد موعد إنشاء الإعلان"),
  endDate: z.string().min(1, "يرجى تحديد تاريخ انتهاء الإعلان"),
  status: z.string().trim().max(50).optional().default("نشط"),
  notes: z.string().trim().max(5000).optional().nullable(),
});

const updateCampaignSchema = z.object({
  title: z.string().trim().max(255).optional().nullable(),
  platform: z.string().trim().max(100).optional().nullable(),
  budgetSpent: z.coerce
    .number({ message: "يرجى إدخال قيمة رقمية صالحة للميزانية المصروفة" })
    .min(0, "الميزانية المصروفة يجب أن تكون صفراً أو أكثر")
    .max(100_000_000)
    .optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(5000).optional().nullable(),
});

function buildCampaignLedger(adsBudgetInput: number, rawCampaigns: any[]) {
  const adsBudget = roundMoney(adsBudgetInput);

  // Sort chronologically (oldest first) to compute running balance accurately
  const chronological = [...rawCampaigns].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
      (a.serialNumber || 0) - (b.serialNumber || 0)
  );

  let runningSpent = 0;
  const enrichedChronological = chronological.map((c) => {
    const spent = roundMoney(Number(c.budgetSpent) || 0);
    runningSpent = addMoney(runningSpent, spent);
    const remainingAfter = subMoney(adsBudget, runningSpent);
    return {
      id: c.id,
      clientId: c.clientId,
      serialNumber: c.serialNumber,
      title: c.title,
      platform: c.platform || null,
      budgetSpent: spent,
      startDate: c.startDate instanceof Date ? c.startDate.toISOString() : String(c.startDate),
      endDate: c.endDate instanceof Date ? c.endDate.toISOString() : String(c.endDate),
      status: c.status || "نشط",
      notes: c.notes || null,
      createdBy: c.createdBy || null,
      createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : String(c.createdAt),
      updatedAt: c.updatedAt instanceof Date ? c.updatedAt.toISOString() : String(c.updatedAt),
      remainingAfter,
    };
  });

  // Present newest first in UI tables and logs
  const campaignsDesc = [...enrichedChronological].reverse();
  const totalSpent = roundMoney(runningSpent);
  const remainingBudget = subMoney(adsBudget, totalSpent);
  const utilizationPercent =
    adsBudget > 0 ? Math.min(999, Math.round((totalSpent / adsBudget) * 1000) / 10) : totalSpent > 0 ? 100 : 0;

  return {
    campaigns: campaignsDesc,
    totalSpent,
    remainingBudget,
    utilizationPercent,
    isOverBudget: remainingBudget < 0,
    campaignsCount: campaignsDesc.length,
  };
}

function serializeClientSummary(client: any, campaigns: any[]) {
  const pkg = parsePackageDetails(client.notes, client.service);
  const packageBudget = roundMoney(Number((client as any).packageBudget) || 0);
  const adsBudget = roundMoney(Number((client as any).adsBudget) || 0);
  const ledger = buildCampaignLedger(adsBudget, campaigns);

  return {
    id: client.id,
    name: client.name,
    phone: client.phone || "",
    service: client.service,
    status: client.status,
    packageName: pkg.packageName || client.service || "باقة مخصصة",
    packageBudget,
    adsBudget,
    totalSpent: ledger.totalSpent,
    remainingBudget: ledger.remainingBudget,
    utilizationPercent: ledger.utilizationPercent,
    isOverBudget: ledger.isOverBudget,
    campaignsCount: ledger.campaignsCount,
    startDate: client.startDate instanceof Date ? client.startDate.toISOString() : String(client.startDate),
    endDate: client.endDate instanceof Date ? client.endDate.toISOString() : String(client.endDate),
    adsSpecialist: client.adsSpecialist || null,
    adsSpecialistId: client.adsSpecialistId || null,
    userNotes: pkg.userNotes || "",
    campaigns: ledger.campaigns,
  };
}

// 1. GET /api/admin/ad-campaigns/clients
// Returns all accessible clients with their package budget, allocated ads budget, spent totals & campaigns
adCampaignsRouter.get("/clients", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveAdsActor(req);
    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }
    if (!ALLOWED_ADS_ROLES.has(liveUser.role)) {
      return res.status(403).json({
        error: "هذه اللوحة مخصصة لمسؤول الحملات الإعلانية والإدارة فقط.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const isPrivilegedAdmin = liveUser.role === "SUPER_ADMIN" || liveUser.role === "ADMIN";
    const where: any = isPrivilegedAdmin ? {} : buildClientWhereClause(liveUser);

    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    if (search) {
      const searchConds = [
        { name: { contains: search } },
        { service: { contains: search } },
        { phone: { contains: search } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConds }];
        delete where.OR;
      } else {
        where.OR = searchConds;
      }
    }

    const clients = await prisma.managedClient.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        adCampaigns: {
          orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
        },
      },
    });

    const summaries = clients.map((c) => serializeClientSummary(c, c.adCampaigns || []));

    const totals = summaries.reduce(
      (acc, c) => {
        acc.totalPackageBudget = addMoney(acc.totalPackageBudget, c.packageBudget);
        acc.totalAdsBudget = addMoney(acc.totalAdsBudget, c.adsBudget);
        acc.totalSpent = addMoney(acc.totalSpent, c.totalSpent);
        acc.totalRemainingBudget = addMoney(acc.totalRemainingBudget, c.remainingBudget);
        acc.totalCampaigns += c.campaignsCount;
        return acc;
      },
      {
        totalClients: summaries.length,
        totalPackageBudget: 0,
        totalAdsBudget: 0,
        totalSpent: 0,
        totalRemainingBudget: 0,
        totalCampaigns: 0,
      }
    );

    res.json({
      clients: summaries,
      totals,
    });
  } catch (err) {
    next(err);
  }
});

// 2. POST /api/admin/ad-campaigns/clients
// Allows adding a client slot directly inside the Ads Control Panel with package & ads budget
adCampaignsRouter.post("/clients", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveAdsActor(req);
    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }
    if (!ALLOWED_ADS_ROLES.has(liveUser.role)) {
      return res.status(403).json({
        error: "غير مصرح لك بإنشاء سجل عميل في لوحة الإعلانات.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const parsed = createAdsClientSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات العميل والميزانية غير صالحة",
      });
    }

    const data = parsed.data;
    const now = new Date();
    const defaultEnd = new Date(now);
    defaultEnd.setMonth(defaultEnd.getMonth() + 1);

    const parsedStart = data.startDate ? normalizeDateInput(data.startDate) : now;
    const parsedEnd = data.endDate ? normalizeDateInput(data.endDate) : defaultEnd;

    if (!parsedStart || !parsedEnd) {
      return res.status(400).json({ error: "تاريخ بداية أو نهاية الاشتراك غير صالح" });
    }
    if (parsedEnd.getTime() < parsedStart.getTime()) {
      return res.status(400).json({ error: "تاريخ انتهاء الاشتراك يجب أن يكون بعد تاريخ البداية" });
    }

    const packageDetails = serializePackageDetails({
      packageName: data.packageName,
      designsCount: 0,
      reelsCount: 0,
      adsCount: 0,
      userNotes: data.notes || "",
    });

    const isAdsSpecialist = liveUser.role === "ADS_SPECIALIST";
    let assignedAdsId = isAdsSpecialist ? liveUser.id : data.adsSpecialistId || null;
    let assignedAdsName = isAdsSpecialist ? liveUser.name : data.adsSpecialist || null;

    if (!isAdsSpecialist && assignedAdsId) {
      const specialist = await prisma.user.findFirst({
        where: { id: assignedAdsId, role: { in: ["ADS_SPECIALIST", "ADMIN", "SUPER_ADMIN"] } },
        select: { id: true, name: true },
      });
      if (specialist) {
        assignedAdsId = specialist.id;
        assignedAdsName = specialist.name;
      }
    }

    const created = await prisma.managedClient.create({
      data: {
        name: data.name,
        phone: (data.phone || "").trim() || "غير محدد",
        service: data.packageName,
        packageBudget: roundMoney(data.packageBudget),
        adsBudget: roundMoney(data.adsBudget),
        paidAmount: 0,
        remainingAmount: 0,
        startDate: parsedStart,
        endDate: parsedEnd,
        employee: liveUser.name || "إدارة الإعلانات",
        adsSpecialist: assignedAdsName,
        adsSpecialistId: assignedAdsId,
        status: "جاري",
        notes: packageDetails,
      },
      include: {
        adCampaigns: true,
      },
    });

    publishingCache.invalidateAll();

    res.status(201).json({
      success: true,
      message: "تم إنشاء خانة العميل وتحديد ميزانية الباقة والإعلانات بنجاح.",
      client: serializeClientSummary(created, []),
    });
  } catch (err) {
    next(err);
  }
});

// 3. GET /api/admin/ad-campaigns/client/:clientId
// Full ledger for a single client: package budget, allocated ads budget, spent sum, remaining & all ads log
adCampaignsRouter.get("/client/:clientId", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveAdsActor(req);
    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }
    if (!ALLOWED_ADS_ROLES.has(liveUser.role)) {
      return res.status(403).json({
        error: "هذه اللوحة مخصصة لمسؤول الحملات الإعلانية والإدارة فقط.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const { clientId } = req.params;
    const client = await prisma.managedClient.findUnique({
      where: { id: clientId },
      include: {
        adCampaigns: {
          orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
        },
      },
    });

    if (!client) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const isPrivilegedAdmin = liveUser.role === "SUPER_ADMIN" || liveUser.role === "ADMIN";
    if (!isPrivilegedAdmin && !isUserAssignedToClient(client, liveUser)) {
      return res.status(403).json({
        error: "تم رفض الوصول: هذا العميل غير مسند لحسابك.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const summaryClient = serializeClientSummary(client, client.adCampaigns || []);
    res.json({
      client: summaryClient,
      campaigns: summaryClient.campaigns,
      summary: {
        packageBudget: summaryClient.packageBudget,
        adsBudget: summaryClient.adsBudget,
        totalSpent: summaryClient.totalSpent,
        remainingBudget: summaryClient.remainingBudget,
        utilizationPercent: summaryClient.utilizationPercent,
        isOverBudget: summaryClient.isOverBudget,
        campaignsCount: summaryClient.campaignsCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 4. PUT /api/admin/ad-campaigns/client/:clientId/budget
// Updates client's name/package name/packageBudget/allocated adsBudget and returns updated ledger
adCampaignsRouter.put("/client/:clientId/budget", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveAdsActor(req);
    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }
    if (!ALLOWED_ADS_ROLES.has(liveUser.role)) {
      return res.status(403).json({
        error: "غير مصرح لك بتعديل ميزانية الإعلانات لهذا العميل.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const { clientId } = req.params;
    const existing = await prisma.managedClient.findUnique({
      where: { id: clientId },
      include: { adCampaigns: true },
    });

    if (!existing) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const isPrivilegedAdmin = liveUser.role === "SUPER_ADMIN" || liveUser.role === "ADMIN";
    if (!isPrivilegedAdmin && !isUserAssignedToClient(existing, liveUser)) {
      return res.status(403).json({
        error: "تم رفض الوصول: هذا العميل غير مسند لحسابك.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const parsed = updateClientBudgetSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات الميزانية غير صالحة",
      });
    }

    const data = parsed.data;
    const currentPkg = parsePackageDetails(existing.notes, existing.service);

    const nextPackageName = data.packageName !== undefined ? data.packageName : currentPkg.packageName;
    const nextNotesText = data.notes !== undefined ? (data.notes || "") : currentPkg.userNotes;

    const updatedSerializedNotes = serializePackageDetails({
      packageName: nextPackageName,
      designsCount: currentPkg.designsCount,
      reelsCount: currentPkg.reelsCount,
      adsCount: currentPkg.adsCount,
      userNotes: nextNotesText,
      lastDistributedAt: currentPkg.lastDistributedAt,
    });

    const updated = await prisma.managedClient.update({
      where: { id: clientId },
      data: {
        ...(data.clientName ? { name: data.clientName } : {}),
        ...(data.packageName ? { service: data.packageName } : {}),
        ...(data.packageBudget !== undefined ? { packageBudget: roundMoney(data.packageBudget) } : {}),
        ...(data.adsBudget !== undefined ? { adsBudget: roundMoney(data.adsBudget) } : {}),
        notes: updatedSerializedNotes,
      },
      include: {
        adCampaigns: {
          orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
        },
      },
    });

    publishingCache.invalidateAll();

    const summaryClient = serializeClientSummary(updated, updated.adCampaigns || []);
    res.json({
      success: true,
      message: "تم تحديث بيانات الباقة والميزانية المخصصة للإعلانات بنجاح.",
      client: summaryClient,
      campaigns: summaryClient.campaigns,
      summary: {
        packageBudget: summaryClient.packageBudget,
        adsBudget: summaryClient.adsBudget,
        totalSpent: summaryClient.totalSpent,
        remainingBudget: summaryClient.remainingBudget,
        utilizationPercent: summaryClient.utilizationPercent,
        isOverBudget: summaryClient.isOverBudget,
        campaignsCount: summaryClient.campaignsCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 5. POST /api/admin/ad-campaigns/client/:clientId
// Create a new ad campaign for the client and automatically deduct budgetSpent from allocated adsBudget
adCampaignsRouter.post("/client/:clientId", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveAdsActor(req);
    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }
    if (!ALLOWED_ADS_ROLES.has(liveUser.role)) {
      return res.status(403).json({
        error: "غير مصرح لك بإنشاء إعلانات أو خصم ميزانيات.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const { clientId } = req.params;
    const client = await prisma.managedClient.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const isPrivilegedAdmin = liveUser.role === "SUPER_ADMIN" || liveUser.role === "ADMIN";
    if (!isPrivilegedAdmin && !isUserAssignedToClient(client, liveUser)) {
      return res.status(403).json({
        error: "تم رفض الوصول: هذا العميل غير مسند لحسابك.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const parsed = campaignSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات الإعلان غير صالحة",
      });
    }

    const data = parsed.data;
    const startDate = normalizeDateInput(data.startDate);
    const endDate = normalizeDateInput(data.endDate);

    if (!startDate) {
      return res.status(400).json({ error: "موعد إنشاء الإعلان غير صالح" });
    }
    if (!endDate) {
      return res.status(400).json({ error: "تاريخ انتهاء الإعلان غير صالح" });
    }
    if (endDate.getTime() < startDate.getTime()) {
      return res.status(400).json({ error: "تاريخ الانتهاء يجب أن يكون في نفس يوم الإنشاء أو بعده" });
    }

    const lastItem = await prisma.adCampaign.findFirst({
      where: { clientId },
      orderBy: { serialNumber: "desc" },
      select: { serialNumber: true },
    });
    const nextSerial = (lastItem?.serialNumber || 0) + 1;
    const finalTitle =
      (data.title || "").trim().slice(0, 255) || `إعلان #${String(nextSerial).padStart(2, "0")}`;

    const created = await prisma.adCampaign.create({
      data: {
        clientId,
        serialNumber: nextSerial,
        title: finalTitle,
        platform: (data.platform || "").trim().slice(0, 100) || null,
        budgetSpent: roundMoney(data.budgetSpent),
        startDate,
        endDate,
        status: (data.status || "نشط").trim().slice(0, 50) || "نشط",
        notes: (data.notes || "").trim() || null,
        createdBy: (liveUser.name || "مسؤول الإعلانات").slice(0, 191),
      },
    });

    const updatedClient = await prisma.managedClient.findUnique({
      where: { id: clientId },
      include: {
        adCampaigns: {
          orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
        },
      },
    });

    const summaryClient = serializeClientSummary(updatedClient || client, updatedClient?.adCampaigns || [created]);

    res.status(201).json({
      success: true,
      message: "تم إنشاء الإعلان وخصم ميزانيته من المبلغ الإجمالي المخصص بنجاح.",
      campaign: summaryClient.campaigns?.find((c) => c.id === created.id) || null,
      client: summaryClient,
      campaigns: summaryClient.campaigns,
      summary: {
        packageBudget: summaryClient.packageBudget,
        adsBudget: summaryClient.adsBudget,
        totalSpent: summaryClient.totalSpent,
        remainingBudget: summaryClient.remainingBudget,
        utilizationPercent: summaryClient.utilizationPercent,
        isOverBudget: summaryClient.isOverBudget,
        campaignsCount: summaryClient.campaignsCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 6. PUT /api/admin/ad-campaigns/item/:id
// Update an ad campaign and recalculate remaining budget automatically
adCampaignsRouter.put("/item/:id", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveAdsActor(req);
    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }
    if (!ALLOWED_ADS_ROLES.has(liveUser.role)) {
      return res.status(403).json({
        error: "غير مصرح لك بتعديل سجل الإعلانات.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const { id } = req.params;
    const existing = await prisma.adCampaign.findUnique({
      where: { id },
      include: { client: true },
    });

    if (!existing) {
      return res.status(404).json({ error: "سجل الإعلان المطلوب غير موجود" });
    }

    const isPrivilegedAdmin = liveUser.role === "SUPER_ADMIN" || liveUser.role === "ADMIN";
    if (!isPrivilegedAdmin && !isUserAssignedToClient(existing.client, liveUser)) {
      return res.status(403).json({
        error: "تم رفض الوصول: هذا الإعلان يتبع لعميل غير مسند لحسابك.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const parsed = updateCampaignSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات التحديث غير صالحة",
      });
    }

    const data = parsed.data;
    const nextStartDate =
      data.startDate !== undefined ? normalizeDateInput(data.startDate) : existing.startDate;
    const nextEndDate =
      data.endDate !== undefined ? normalizeDateInput(data.endDate) : existing.endDate;

    if (!nextStartDate) {
      return res.status(400).json({ error: "موعد إنشاء الإعلان غير صالح" });
    }
    if (!nextEndDate) {
      return res.status(400).json({ error: "تاريخ انتهاء الإعلان غير صالح" });
    }
    if (nextEndDate.getTime() < nextStartDate.getTime()) {
      return res.status(400).json({ error: "تاريخ الانتهاء يجب أن يكون في نفس يوم الإنشاء أو بعده" });
    }

    const updated = await prisma.adCampaign.update({
      where: { id },
      data: {
        title:
          data.title !== undefined
            ? (data.title || "").trim().slice(0, 255) || existing.title
            : existing.title,
        platform:
          data.platform !== undefined
            ? (data.platform || "").trim().slice(0, 100) || null
            : existing.platform,
        budgetSpent:
          data.budgetSpent !== undefined ? roundMoney(data.budgetSpent) : existing.budgetSpent,
        startDate: nextStartDate,
        endDate: nextEndDate,
        status:
          data.status !== undefined
            ? (data.status || "نشط").trim().slice(0, 50) || existing.status
            : existing.status,
        notes: data.notes !== undefined ? (data.notes || "").trim() || null : existing.notes,
      },
    });

    const updatedClient = await prisma.managedClient.findUnique({
      where: { id: existing.clientId },
      include: {
        adCampaigns: {
          orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
        },
      },
    });

    const summaryClient = serializeClientSummary(updatedClient || existing.client, updatedClient?.adCampaigns || [updated]);

    res.json({
      success: true,
      message: "تم تحديث بيانات الإعلان وإعادة احتساب الميزانية المتبقية بنجاح.",
      campaign: summaryClient.campaigns?.find((c) => c.id === updated.id) || null,
      client: summaryClient,
      campaigns: summaryClient.campaigns,
      summary: {
        packageBudget: summaryClient.packageBudget,
        adsBudget: summaryClient.adsBudget,
        totalSpent: summaryClient.totalSpent,
        remainingBudget: summaryClient.remainingBudget,
        utilizationPercent: summaryClient.utilizationPercent,
        isOverBudget: summaryClient.isOverBudget,
        campaignsCount: summaryClient.campaignsCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 7. DELETE /api/admin/ad-campaigns/item/:id
// Delete an ad campaign and restore its budgetSpent back to client's remainingBudget
adCampaignsRouter.delete("/item/:id", async (req: AuthRequest, res, next) => {
  try {
    const liveUser = await resolveAdsActor(req);
    if (!liveUser) {
      return res.status(401).json({ error: "غير مصرح" });
    }
    if (!ALLOWED_ADS_ROLES.has(liveUser.role)) {
      return res.status(403).json({
        error: "غير مصرح لك بحذف سجل الإعلانات.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    const { id } = req.params;
    const existing = await prisma.adCampaign.findUnique({
      where: { id },
      include: { client: true },
    });

    if (!existing) {
      return res.status(404).json({ error: "سجل الإعلان المطلوب غير موجود" });
    }

    const isPrivilegedAdmin = liveUser.role === "SUPER_ADMIN" || liveUser.role === "ADMIN";
    if (!isPrivilegedAdmin && !isUserAssignedToClient(existing.client, liveUser)) {
      return res.status(403).json({
        error: "تم رفض الوصول: هذا الإعلان يتبع لعميل غير مسند لحسابك.",
        code: "FORBIDDEN_SCOPE",
      });
    }

    await prisma.adCampaign.delete({ where: { id } });

    const updatedClient = await prisma.managedClient.findUnique({
      where: { id: existing.clientId },
      include: {
        adCampaigns: {
          orderBy: [{ createdAt: "desc" }, { serialNumber: "desc" }],
        },
      },
    });

    const summaryClient = serializeClientSummary(updatedClient || existing.client, updatedClient?.adCampaigns || []);

    res.json({
      success: true,
      message: "تم حذف الإعلان وإعادة احتساب الميزانية المتبقية بنجاح.",
      client: summaryClient,
      campaigns: summaryClient.campaigns,
      summary: {
        packageBudget: summaryClient.packageBudget,
        adsBudget: summaryClient.adsBudget,
        totalSpent: summaryClient.totalSpent,
        remainingBudget: summaryClient.remainingBudget,
        utilizationPercent: summaryClient.utilizationPercent,
        isOverBudget: summaryClient.isOverBudget,
        campaignsCount: summaryClient.campaignsCount,
      },
    });
  } catch (err) {
    next(err);
  }
});
