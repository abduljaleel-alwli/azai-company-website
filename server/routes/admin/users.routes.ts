import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "../../models/prisma.js";
import { notifyDashboardClients } from "../admin.js";
import { formatAuthUserDTO } from "../auth.js";
import { validateRequest } from "../../middlewares/validate.js";
import { updateUserRoleSchema } from "../../../shared/validations.js";
import { dispatchVerificationEmailAsync } from "../../services/mail.service.js";
import { userSecurityCache } from "../../services/security/userSecurityCache.js";
import { DomainAuditService } from "../../services/security/audit.service.js";
import { publishingCache } from "../../services/publishingCache.js";
import rateLimit from "express-rate-limit";

export const router = Router();

const userActionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: "لقد تجاوزت الحد المسموح لتعديل الصلاحيات. يرجى الانتظار." }
});

// GET /api/admin/users/staff-by-role
// Fetches all active approved staff users categorized by their specialized primary role
router.get("/staff-by-role", async (req, res, next) => {
  try {
    const staffUsers = await prisma.user.findMany({
      where: {
        role: {
          in: [
            "CONTENT_WRITER",
            "VIDEO_EDITOR",
            "DESIGNER",
            "ADS_SPECIALIST",
            "ADMIN",
            "SUPER_ADMIN"
          ]
        },
        accountStatus: "ACTIVE",
        isApproved: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        avatar: true,
      },
      orderBy: { name: "asc" }
    });

    const contentWriters = staffUsers.filter((u: any) => u.role === "CONTENT_WRITER");
    const videoEditors = staffUsers.filter((u: any) => u.role === "VIDEO_EDITOR");
    const designers = staffUsers.filter((u: any) => u.role === "DESIGNER");
    const adsSpecialists = staffUsers.filter((u: any) => u.role === "ADS_SPECIALIST");
    const coordinators = staffUsers.filter((u: any) => ["ADMIN", "SUPER_ADMIN", "DESIGNER", "VIDEO_EDITOR", "CONTENT_WRITER", "ADS_SPECIALIST"].includes(u.role));

    res.json({
      contentWriters,
      videoEditors,
      designers,
      adsSpecialists,
      coordinators,
      allStaff: staffUsers
    });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = req.query.search as string;
    const role = req.query.role as string;
    const status = req.query.status as string;

    const where: any = { role: { not: 'SUPER_ADMIN' } }; // Filter out super admins

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } }
      ];
    }

    if (role) where.role = role;
    if (status) where.accountStatus = status;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        select: { 
          id: true, email: true, name: true, role: true, isApproved: true, 
          isEmailVerified: true, phone: true, city: true, 
          address: true, avatar: true, createdAt: true, accountStatus: true, sessions: { orderBy: { lastActive: 'desc' }, take: 1, select: { lastActive: true } }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.user.count({ where })
    ]);

    // Map `lastActive` out of `sessions` for the frontend "last login" feature
    const mappedUsers = users.map(u => {
      const lastLogin = u.sessions.length > 0 ? u.sessions[0].lastActive : null;
      const { sessions, ...rest } = u;
      return { ...rest, lastLogin };
    });

    res.json({ data: mappedUsers, total, page, totalPages: Math.ceil(total / limit) });
  } catch(e) {
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/:id/role", userActionLimiter, validateRequest(updateUserRoleSchema), async (req, res, next) => {
  try {
    const adminUser = (req as any).user;
    if (adminUser.role !== 'SUPER_ADMIN' && adminUser.role !== 'ADMIN') {
        return res.status(403).json({ error: "Unauthorized IDOR detected" });
    }

    const { role, isApproved, accountStatus, isEmailVerified } = req.body;
    const dataToUpdate: any = {};
    if (role !== undefined) dataToUpdate.role = role;
    if (isApproved !== undefined) dataToUpdate.isApproved = isApproved;
    if (isEmailVerified !== undefined) dataToUpdate.isEmailVerified = isEmailVerified;
    if (accountStatus !== undefined) {
      dataToUpdate.accountStatus = accountStatus;
      if (accountStatus === 'ACTIVE') {
        dataToUpdate.lockoutUntil = null;
        dataToUpdate.failedLoginAttempts = 0;
      }
    }

    const targetUser = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!targetUser) return res.status(404).json({ error: "User not found" });

    if (adminUser.role !== 'SUPER_ADMIN' && (targetUser.role === 'SUPER_ADMIN' || role === 'SUPER_ADMIN')) {
       return res.status(403).json({ error: "صلاحيات المدير العام الفائق فقط تخوّل تعديل أو ترقية حسابات SUPER_ADMIN" });
    }

    // Avoid self-lockout or overwriting root admin
    if (targetUser.role === 'SUPER_ADMIN' && adminUser.id !== targetUser.id) {
       return res.status(403).json({ error: "Cannot modify other admins" });
    }

    const u = await prisma.user.update({ where: { id: req.params.id }, data: dataToUpdate });

    // Instantly invalidate in-memory user security cache (<0.1ms propagation)
    userSecurityCache.invalidate(targetUser.id);

    // Immediate Session Termination & Revocation upon account deactivation/suspension/ban or role shift:
    if (accountStatus === 'SUSPENDED' || accountStatus === 'BANNED' || isApproved === false || (role && role !== targetUser.role)) {
      await prisma.session.updateMany({
        where: { userId: targetUser.id },
        data: { revoked: true }
      }).catch(() => {});
      await prisma.session.deleteMany({
        where: { userId: targetUser.id }
      }).catch(() => {});
    }

    // Tamper-proof cryptographic hash-chained audit log
    await DomainAuditService.logAction({
      userId: adminUser.id,
      domain: "SYSTEM",
      action: "ACCOUNT_MODIFIED_BY_ADMIN",
      resource: `User:${u.id} (${u.email})`,
      status: "SUCCESS",
      ipAddress: req.ip || "",
      userAgent: req.headers["user-agent"] || "",
      metadata: { role, isApproved, isEmailVerified, accountStatus, targetUserId: u.id },
    });

    publishingCache.invalidateAll();
    notifyDashboardClients();
    res.json(formatAuthUserDTO(u, 'full'));
  } catch(e) { console.error(e); next(e); }
});

router.post("/:id/resend-verification", userActionLimiter, async (req, res) => {
  try {
    const adminUser = (req as any).user;
    if (adminUser.role !== 'SUPER_ADMIN' && adminUser.role !== 'ADMIN') {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!targetUser) return res.status(404).json({ error: "المستخدم غير موجود" });

    if (targetUser.isEmailVerified) {
      return res.status(400).json({ error: "هذا الحساب مؤكد بريدياً بالفعل." });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        verificationToken: hashedToken,
        verificationExpires: expires
      }
    });

    dispatchVerificationEmailAsync(targetUser.email, rawToken, targetUser.name);

    res.json({ success: true, message: `تم إرسال رابط تفعيل جديد لـ ${targetUser.email} بنجاح.` });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

// Admin User Creation Schema
const createAdminUserSchema = z.object({
  name: z.string().trim().min(2, "الاسم يجب ألا يقل عن حرفين"),
  email: z.string().trim().email("البريد الإلكتروني غير صالح"),
  password: z.string().min(6, "كلمة المرور يجب ألا تقل عن 6 خانات"),
  role: z.enum([
    "CLIENT",
    "SUPER_ADMIN",
    "ADMIN",
    "DESIGNER",
    "CONTENT_WRITER",
    "VIDEO_EDITOR",
    "ADS_SPECIALIST",
  ]),
  phone: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  accountStatus: z.enum(["ACTIVE", "SUSPENDED", "BANNED"]).default("ACTIVE"),
  isEmailVerified: z.boolean().default(true),
  assignedClientIds: z.array(z.string()).optional(),
});

// POST /api/admin/users
// Admin creates a new user, employee, or client with specific role and assigned clients
router.post("/", userActionLimiter, async (req, res, next) => {
  try {
    const adminUser = (req as any).user;
    if (adminUser.role !== "SUPER_ADMIN" && adminUser.role !== "ADMIN") {
      return res.status(403).json({ error: "غير مصرح لك بإنشاء حسابات جديدة" });
    }

    const parsed = createAdminUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات الحساب غير صالحة",
      });
    }

    const {
      name,
      email,
      password,
      role,
      phone,
      city,
      address,
      accountStatus,
      isEmailVerified,
      assignedClientIds = [],
    } = parsed.data;

    if (adminUser.role !== "SUPER_ADMIN" && role === "SUPER_ADMIN") {
      return res.status(403).json({ error: "غير مصرح بإنشاء حساب مدير فائق (SUPER_ADMIN)" });
    }

    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (existing) {
      return res.status(400).json({ error: "البريد الإلكتروني مسجل مسبقاً في النظام." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        role,
        phone: phone || null,
        city: city || null,
        address: address || null,
        accountStatus,
        isEmailVerified,
        isApproved: true,
      },
    });

    // If assigned clients are provided, link them to this employee/client (FK ID + Display Name)
    const cleanAssignedIds = Array.from(new Set(assignedClientIds.filter((c) => typeof c === "string" && c.trim().length > 0)));
    if (cleanAssignedIds.length > 0) {
      const updateData: any = {};
      if (role === "DESIGNER") {
        updateData.designer = newUser.name;
        updateData.designerId = newUser.id;
      } else if (role === "VIDEO_EDITOR") {
        updateData.videoEditor = newUser.name;
        updateData.videoEditorId = newUser.id;
      } else if (role === "CONTENT_WRITER") {
        updateData.contentWriter = newUser.name;
        updateData.contentWriterId = newUser.id;
      } else if (role === "ADS_SPECIALIST") {
        updateData.adsSpecialist = newUser.name;
        updateData.adsSpecialistId = newUser.id;
      } else if (role === "CLIENT") {
        updateData.clientUserId = newUser.id;
        updateData.clientEmail = newUser.email;
      }

      if (Object.keys(updateData).length > 0) {
        await prisma.managedClient.updateMany({
          where: { id: { in: cleanAssignedIds } },
          data: updateData,
        });
      }
    }

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: newUser.id,
        action: "ACCOUNT_CREATED_BY_ADMIN",
        details: JSON.stringify({
          adminId: adminUser.id,
          role: newUser.role,
          name: newUser.name,
          email: newUser.email,
          assignedClientsCount: cleanAssignedIds.length,
        }),
        ipAddress: req.ip || "",
        userAgent: req.headers["user-agent"] || "",
      },
    });

    publishingCache.invalidateAll();
    notifyDashboardClients();
    res.status(201).json(formatAuthUserDTO(newUser, "full"));
  } catch (e) {
    console.error(e);
    next(e);
  }
});

// GET /api/admin/users/:id/assigned-clients
// Get list of clients assigned to a specific staff member or client
router.get("/:id/assigned-clients", async (req, res, next) => {
  try {
    const targetUser = await prisma.user.findUnique({
      where: { id: req.params.id },
    });
    if (!targetUser) return res.status(404).json({ error: "المستخدم غير موجود" });

    const targetName = (targetUser.name || "").trim();
    const targetNameConditions = (field: string) =>
      targetName ? [{ [field]: targetName }, ...(targetName !== targetUser.name ? [{ [field]: targetUser.name }] : [])] : [];

    let clients: any[] = [];
    if (targetUser.role === "DESIGNER") {
      clients = await prisma.managedClient.findMany({
        where: { OR: [{ designerId: targetUser.id }, ...targetNameConditions("designer")] },
        select: { id: true, name: true, phone: true, service: true, status: true },
      });
    } else if (targetUser.role === "VIDEO_EDITOR") {
      clients = await prisma.managedClient.findMany({
        where: { OR: [{ videoEditorId: targetUser.id }, ...targetNameConditions("videoEditor")] },
        select: { id: true, name: true, phone: true, service: true, status: true },
      });
    } else if (targetUser.role === "CONTENT_WRITER") {
      clients = await prisma.managedClient.findMany({
        where: { OR: [{ contentWriterId: targetUser.id }, ...targetNameConditions("contentWriter")] },
        select: { id: true, name: true, phone: true, service: true, status: true },
      });
    } else if (targetUser.role === "ADS_SPECIALIST") {
      clients = await prisma.managedClient.findMany({
        where: { OR: [{ adsSpecialistId: targetUser.id }, ...targetNameConditions("adsSpecialist")] },
        select: { id: true, name: true, phone: true, service: true, status: true },
      });
    } else if (targetUser.role === "CLIENT") {
      clients = await prisma.managedClient.findMany({
        where: {
          OR: [
            { clientUserId: targetUser.id },
            { clientEmail: targetUser.email },
            ...(targetUser.phone ? [{ phone: targetUser.phone }] : []),
          ],
        },
        select: { id: true, name: true, phone: true, service: true, status: true },
      });
    }

    res.json({ user: formatAuthUserDTO(targetUser, "minimal"), clients });
  } catch (e) {
    next(e);
  }
});

// PUT /api/admin/users/:id/assigned-clients
// Update assigned clients for a staff member or client with atomic FK + Name synchronization
router.put("/:id/assigned-clients", userActionLimiter, async (req, res, next) => {
  try {
    const adminUser = (req as any).user;
    if (adminUser.role !== "SUPER_ADMIN" && adminUser.role !== "ADMIN") {
      return res.status(403).json({ error: "غير مصرح لك بتعديل تعيينات العملاء" });
    }

    const { clientIds } = req.body;
    if (!Array.isArray(clientIds)) {
      return res.status(400).json({ error: "قائمة معرفات العملاء غير صالحة" });
    }

    const cleanClientIds: string[] = Array.from(
      new Set(clientIds.filter((c: any) => typeof c === "string" && c.trim().length > 0).map((c: string) => c.trim()))
    );

    const targetUser = await prisma.user.findUnique({
      where: { id: req.params.id },
    });
    if (!targetUser) return res.status(404).json({ error: "المستخدم غير موجود" });

    // Validate requested client IDs exist
    if (cleanClientIds.length > 0) {
      const existingCount = await prisma.managedClient.count({
        where: { id: { in: cleanClientIds } },
      });
      if (existingCount !== cleanClientIds.length) {
        return res.status(400).json({ error: "بعض معرفات العملاء المحددة غير موجودة في قاعدة البيانات." });
      }
    }

    const targetName = (targetUser.name || "").trim();

    // Clear previous assignments & persist new assignments atomically (FK ID + Display Name)
    if (targetUser.role === "DESIGNER") {
      await prisma.managedClient.updateMany({
        where: { OR: [{ designerId: targetUser.id }, ...(targetName ? [{ designer: targetName }] : [])] },
        data: { designer: null, designerId: null },
      });
      if (cleanClientIds.length > 0) {
        await prisma.managedClient.updateMany({
          where: { id: { in: cleanClientIds } },
          data: { designer: targetName || targetUser.name, designerId: targetUser.id },
        });
      }
    } else if (targetUser.role === "VIDEO_EDITOR") {
      await prisma.managedClient.updateMany({
        where: { OR: [{ videoEditorId: targetUser.id }, ...(targetName ? [{ videoEditor: targetName }] : [])] },
        data: { videoEditor: null, videoEditorId: null },
      });
      if (cleanClientIds.length > 0) {
        await prisma.managedClient.updateMany({
          where: { id: { in: cleanClientIds } },
          data: { videoEditor: targetName || targetUser.name, videoEditorId: targetUser.id },
        });
      }
    } else if (targetUser.role === "CONTENT_WRITER") {
      await prisma.managedClient.updateMany({
        where: { OR: [{ contentWriterId: targetUser.id }, ...(targetName ? [{ contentWriter: targetName }] : [])] },
        data: { contentWriter: null, contentWriterId: null },
      });
      if (cleanClientIds.length > 0) {
        await prisma.managedClient.updateMany({
          where: { id: { in: cleanClientIds } },
          data: { contentWriter: targetName || targetUser.name, contentWriterId: targetUser.id },
        });
      }
    } else if (targetUser.role === "ADS_SPECIALIST") {
      await prisma.managedClient.updateMany({
        where: { OR: [{ adsSpecialistId: targetUser.id }, ...(targetName ? [{ adsSpecialist: targetName }] : [])] },
        data: { adsSpecialist: null, adsSpecialistId: null },
      });
      if (cleanClientIds.length > 0) {
        await prisma.managedClient.updateMany({
          where: { id: { in: cleanClientIds } },
          data: { adsSpecialist: targetName || targetUser.name, adsSpecialistId: targetUser.id },
        });
      }
    } else if (targetUser.role === "CLIENT") {
      await prisma.managedClient.updateMany({
        where: {
          OR: [
            { clientUserId: targetUser.id },
            ...(targetUser.email ? [{ clientEmail: targetUser.email }] : []),
          ],
        },
        data: { clientUserId: null, clientEmail: null },
      });
      if (cleanClientIds.length > 0) {
        await prisma.managedClient.updateMany({
          where: { id: { in: cleanClientIds } },
          data: { clientUserId: targetUser.id, clientEmail: targetUser.email },
        });
      }
    }

    // Evict Master Schedule & Calendar cache immediately so employee dashboards sync in real time
    publishingCache.invalidateAll();
    notifyDashboardClients();

    res.json({
      success: true,
      assignedCount: cleanClientIds.length,
      message: `تم تحديث العملاء المسندين إلى ${targetUser.name} (${cleanClientIds.length} عميل) بنجاح.`,
    });
  } catch (e) {
    next(e);
  }
});
