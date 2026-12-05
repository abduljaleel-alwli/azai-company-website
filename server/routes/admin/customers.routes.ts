import { Router } from "express";
import prisma from "../../models/prisma.js";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { notifyDashboardClients, clearOverviewCache } from "../admin.js";
import { publishingCache } from "../../services/publishingCache.js";

export const router = Router();

const customerRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { error: "الرجاء الانتظار قليلاً قبل إرسال طلب جديد." },
});

router.use(customerRateLimiter);

const VALID_STATUSES = ["جاري", "متوقف", "مجدد"] as const;

const customerSchema = z.object({
  name: z.string().trim().min(2, "اسم العميل يجب ألا يقل عن حرفين"),
  phone: z.string().trim().min(7, "رقم الجوال يجب ألا يقل عن 7 أرقام"),
  service: z.string().trim().min(2, "يرجى تحديد أو كتابة الخدمة المقدمة"),
  paidAmount: z.coerce.number().min(0, "المبلغ المدفوع يجب أن يكون صفراً أو أكثر").default(0),
  remainingAmount: z.coerce.number().min(0, "المبلغ المتبقي يجب أن يكون صفراً أو أكثر").default(0),
  startDate: z.string().or(z.date()).refine((d) => !isNaN(new Date(d).getTime()), {
    message: "تاريخ بدأ الاشتراك غير صالح",
  }),
  endDate: z.string().or(z.date()).refine((d) => !isNaN(new Date(d).getTime()), {
    message: "تاريخ انتهاء الاشتراك غير صالح",
  }),
  employee: z.string().trim().min(2, "يرجى تحديد أو كتابة اسم الموظفة المسؤول"),
  designer: z.string().trim().optional().nullable(),
  designerId: z.string().trim().optional().nullable(),
  videoEditor: z.string().trim().optional().nullable(),
  videoEditorId: z.string().trim().optional().nullable(),
  contentWriter: z.string().trim().optional().nullable(),
  contentWriterId: z.string().trim().optional().nullable(),
  adsSpecialist: z.string().trim().optional().nullable(),
  adsSpecialistId: z.string().trim().optional().nullable(),
  clientUserId: z.string().trim().optional().nullable(),
  clientEmail: z.string().trim().optional().nullable(),
  status: z.enum(VALID_STATUSES),
  notes: z.string().trim().optional().nullable(),
});

async function resolveStaffAssignment(
  rawName: string | null | undefined,
  rawId: string | null | undefined,
  allowedRoles: string[]
): Promise<{ id: string | null; name: string | null }> {
  const cleanId = (rawId || "").trim();
  const cleanName = (rawName || "").trim();
  const emptyMarkers = ["", "غير محدد", "لم يحدد", "none", "null", "undefined"];

  const hasValidId = cleanId && !emptyMarkers.includes(cleanId.toLowerCase());
  const hasValidName = cleanName && !emptyMarkers.includes(cleanName.toLowerCase());

  if (!hasValidId && !hasValidName) {
    return { id: null, name: null };
  }

  if (hasValidId) {
    const byId = await prisma.user.findFirst({
      where: { id: cleanId, role: { in: allowedRoles } },
      select: { id: true, name: true },
    });
    if (byId) return { id: byId.id, name: byId.name };
  }

  if (hasValidName) {
    const normalizedInput = cleanName.replace(/\s+/g, " ").toLowerCase();
    const byNameOrEmail = await prisma.user.findFirst({
      where: {
        OR: [{ name: cleanName }, { id: cleanName }, { email: cleanName.toLowerCase() }],
        role: { in: allowedRoles },
      },
      select: { id: true, name: true },
    });
    if (byNameOrEmail) return { id: byNameOrEmail.id, name: byNameOrEmail.name };

    // Resilient fallback if display name has extra/irregular spacing
    const roleCandidates = await prisma.user.findMany({
      where: { role: { in: allowedRoles } },
      select: { id: true, name: true, email: true },
    });
    const fuzzyExact = roleCandidates.find(
      (u) =>
        u.name.trim().replace(/\s+/g, " ").toLowerCase() === normalizedInput ||
        u.email.trim().toLowerCase() === normalizedInput
    );
    if (fuzzyExact) return { id: fuzzyExact.id, name: fuzzyExact.name };

    return { id: null, name: cleanName };
  }

  return { id: null, name: null };
}

async function resolveClientUserAssignment(rawClientUserId?: string | null, rawClientEmail?: string | null) {
  const cleanId = (rawClientUserId || "").trim();
  const cleanEmail = (rawClientEmail || "").trim().toLowerCase();

  if (cleanId) {
    const match = await prisma.user.findUnique({
      where: { id: cleanId },
      select: { id: true, email: true },
    });
    if (match) return { clientUserId: match.id, clientEmail: cleanEmail || match.email };
  }

  if (cleanEmail) {
    const match = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, email: true },
    });
    if (match) return { clientUserId: match.id, clientEmail: match.email };
    return { clientUserId: null, clientEmail: cleanEmail };
  }

  return { clientUserId: null, clientEmail: null };
}

// GET /api/admin/customers
// Fetch customers with search, status & employee filter, and summary statistics
router.get("/", async (req, res, next) => {
  try {
    const { search, status, employee, designer, videoEditor, contentWriter, adsSpecialist, teamMember, sortBy = "createdAt", sortOrder = "desc" } = req.query;

    const where: any = {};
    const andConditions: any[] = [];

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { name: { contains: q } },
          { phone: { contains: q } },
          { service: { contains: q } },
        ],
      });
    }

    if (status && typeof status === "string" && status !== "ALL") {
      where.status = status;
    }

    if (employee && typeof employee === "string" && employee !== "ALL") {
      where.employee = employee;
    }

    if (designer && typeof designer === "string" && designer !== "ALL") {
      andConditions.push({ OR: [{ designer }, { designerId: designer }] });
    }

    if (videoEditor && typeof videoEditor === "string" && videoEditor !== "ALL") {
      andConditions.push({ OR: [{ videoEditor }, { videoEditorId: videoEditor }] });
    }

    if (contentWriter && typeof contentWriter === "string" && contentWriter !== "ALL") {
      andConditions.push({ OR: [{ contentWriter }, { contentWriterId: contentWriter }] });
    }

    if (adsSpecialist && typeof adsSpecialist === "string" && adsSpecialist !== "ALL") {
      andConditions.push({ OR: [{ adsSpecialist }, { adsSpecialistId: adsSpecialist }] });
    }

    if (teamMember && typeof teamMember === "string" && teamMember !== "ALL") {
      andConditions.push({
        OR: [
          { employee: teamMember },
          { designer: teamMember },
          { designerId: teamMember },
          { videoEditor: teamMember },
          { videoEditorId: teamMember },
          { contentWriter: teamMember },
          { contentWriterId: teamMember },
          { adsSpecialist: teamMember },
          { adsSpecialistId: teamMember },
        ],
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const validSortFields = ["createdAt", "name", "paidAmount", "remainingAmount", "startDate", "endDate"];
    const sortField = validSortFields.includes(String(sortBy)) ? String(sortBy) : "createdAt";
    const orderDirection = sortOrder === "asc" ? "asc" : "desc";

    const [customers, allCustomersForStats] = await Promise.all([
      prisma.managedClient.findMany({
        where,
        orderBy: { [sortField]: orderDirection },
      }),
      prisma.managedClient.findMany({
        select: {
          id: true,
          status: true,
          employee: true,
          designer: true,
          videoEditor: true,
          contentWriter: true,
          adsSpecialist: true,
          paidAmount: true,
          remainingAmount: true,
        },
      }),
    ]);

    // Compute comprehensive summary stats across all records
    let totalPaid = 0;
    let totalRemaining = 0;
    let activeCount = 0;
    let stoppedCount = 0;
    let renewedCount = 0;
    const employeesSet = new Set<string>();
    const designersSet = new Set<string>();
    const videoEditorsSet = new Set<string>();
    const contentWritersSet = new Set<string>();
    const adsSpecialistsSet = new Set<string>();

    for (const c of allCustomersForStats) {
      totalPaid += Number(c.paidAmount) || 0;
      totalRemaining += Number(c.remainingAmount) || 0;
      if (c.status === "جاري") activeCount++;
      else if (c.status === "متوقف") stoppedCount++;
      else if (c.status === "مجدد") renewedCount++;
      if (c.employee) employeesSet.add(c.employee);
      if (c.designer) designersSet.add(c.designer);
      if (c.videoEditor) videoEditorsSet.add(c.videoEditor);
      if (c.contentWriter) contentWritersSet.add(c.contentWriter);
      if (c.adsSpecialist) adsSpecialistsSet.add(c.adsSpecialist);
    }

    const stats = {
      totalClients: allCustomersForStats.length,
      totalPaid: Math.round(totalPaid * 100) / 100,
      totalRemaining: Math.round(totalRemaining * 100) / 100,
      activeCount,
      stoppedCount,
      renewedCount,
      uniqueEmployees: Array.from(employeesSet).sort(),
      uniqueDesigners: Array.from(designersSet).sort(),
      uniqueVideoEditors: Array.from(videoEditorsSet).sort(),
      uniqueContentWriters: Array.from(contentWritersSet).sort(),
      uniqueAdsSpecialists: Array.from(adsSpecialistsSet).sort(),
    };

    // Serialize Decimal amounts into Numbers for clean client consumption
    const serializedCustomers = customers.map((c: any) => ({
      ...c,
      paidAmount: Number(c.paidAmount) || 0,
      remainingAmount: Number(c.remainingAmount) || 0,
      startDate: c.startDate instanceof Date ? c.startDate.toISOString() : c.startDate,
      endDate: c.endDate instanceof Date ? c.endDate.toISOString() : c.endDate,
      createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : c.createdAt,
      updatedAt: c.updatedAt instanceof Date ? c.updatedAt.toISOString() : c.updatedAt,
    }));

    res.json({
      customers: serializedCustomers,
      stats,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/customers
// Create new customer
router.post("/", async (req, res, next) => {
  try {
    const parsed = customerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات العميل غير مكتملة أو غير صالحة",
      });
    }

    const data = parsed.data;

    // Strict Backend Validation & Foreign Key / User Role Integrity
    const [designerRes, editorRes, writerRes, adsRes, clientUserRes] = await Promise.all([
      resolveStaffAssignment(data.designer, data.designerId, ["DESIGNER", "ADMIN", "SUPER_ADMIN"]),
      resolveStaffAssignment(data.videoEditor, data.videoEditorId, ["VIDEO_EDITOR", "ADMIN", "SUPER_ADMIN"]),
      resolveStaffAssignment(data.contentWriter, data.contentWriterId, ["CONTENT_WRITER", "ADMIN", "SUPER_ADMIN"]),
      resolveStaffAssignment(data.adsSpecialist, data.adsSpecialistId, ["ADS_SPECIALIST", "ADMIN", "SUPER_ADMIN"]),
      resolveClientUserAssignment(data.clientUserId, data.clientEmail),
    ]);

    const newCustomer = await prisma.managedClient.create({
      data: {
        name: data.name,
        phone: data.phone,
        service: data.service,
        paidAmount: data.paidAmount,
        remainingAmount: data.remainingAmount,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        employee: data.employee,
        designer: designerRes.name,
        designerId: designerRes.id,
        videoEditor: editorRes.name,
        videoEditorId: editorRes.id,
        contentWriter: writerRes.name,
        contentWriterId: writerRes.id,
        adsSpecialist: adsRes.name,
        adsSpecialistId: adsRes.id,
        clientUserId: clientUserRes.clientUserId,
        clientEmail: clientUserRes.clientEmail,
        status: data.status,
        notes: data.notes || null,
      },
    });

    publishingCache.invalidateAll();
    clearOverviewCache();
    notifyDashboardClients();

    res.status(201).json({
      ...newCustomer,
      paidAmount: Number(newCustomer.paidAmount) || 0,
      remainingAmount: Number(newCustomer.remainingAmount) || 0,
      startDate: newCustomer.startDate.toISOString(),
      endDate: newCustomer.endDate.toISOString(),
      createdAt: newCustomer.createdAt.toISOString(),
      updatedAt: newCustomer.updatedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/customers/:id
// Update existing customer
router.put("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.managedClient.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    const parsed = customerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات العميل غير صالحة",
      });
    }

    const data = parsed.data;

    // Resolve each staff role with exact clearing semantics when null/empty string is sent
    const designerRes = (data.designer !== undefined || data.designerId !== undefined)
      ? await resolveStaffAssignment(data.designer, data.designerId, ["DESIGNER", "ADMIN", "SUPER_ADMIN"])
      : { id: existing.designerId, name: existing.designer };

    const editorRes = (data.videoEditor !== undefined || data.videoEditorId !== undefined)
      ? await resolveStaffAssignment(data.videoEditor, data.videoEditorId, ["VIDEO_EDITOR", "ADMIN", "SUPER_ADMIN"])
      : { id: existing.videoEditorId, name: existing.videoEditor };

    const writerRes = (data.contentWriter !== undefined || data.contentWriterId !== undefined)
      ? await resolveStaffAssignment(data.contentWriter, data.contentWriterId, ["CONTENT_WRITER", "ADMIN", "SUPER_ADMIN"])
      : { id: existing.contentWriterId, name: existing.contentWriter };

    const adsRes = (data.adsSpecialist !== undefined || data.adsSpecialistId !== undefined)
      ? await resolveStaffAssignment(data.adsSpecialist, data.adsSpecialistId, ["ADS_SPECIALIST", "ADMIN", "SUPER_ADMIN"])
      : { id: existing.adsSpecialistId, name: existing.adsSpecialist };

    const clientUserRes = (data.clientUserId !== undefined || data.clientEmail !== undefined)
      ? await resolveClientUserAssignment(data.clientUserId, data.clientEmail)
      : { clientUserId: existing.clientUserId, clientEmail: existing.clientEmail };

    const updated = await prisma.managedClient.update({
      where: { id },
      data: {
        name: data.name,
        phone: data.phone,
        service: data.service,
        paidAmount: data.paidAmount,
        remainingAmount: data.remainingAmount,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        employee: data.employee,
        designer: designerRes.name,
        designerId: designerRes.id,
        videoEditor: editorRes.name,
        videoEditorId: editorRes.id,
        contentWriter: writerRes.name,
        contentWriterId: writerRes.id,
        adsSpecialist: adsRes.name,
        adsSpecialistId: adsRes.id,
        clientUserId: clientUserRes.clientUserId,
        clientEmail: clientUserRes.clientEmail,
        status: data.status,
        notes: data.notes !== undefined ? (data.notes || null) : existing.notes,
      },
    });

    publishingCache.invalidateAll();
    clearOverviewCache();
    notifyDashboardClients();

    res.json({
      ...updated,
      paidAmount: Number(updated.paidAmount) || 0,
      remainingAmount: Number(updated.remainingAmount) || 0,
      startDate: updated.startDate.toISOString(),
      endDate: updated.endDate.toISOString(),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/customers/:id
// Delete a customer
router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.managedClient.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "العميل المطلوب غير موجود" });
    }

    await prisma.managedClient.delete({ where: { id } });
    publishingCache.invalidateAll();
    clearOverviewCache();
    notifyDashboardClients();

    res.json({ success: true, message: "تم حذف العميل بنجاح" });
  } catch (err) {
    next(err);
  }
});
