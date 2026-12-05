import { Router } from "express";
import prisma from "../../models/prisma.js";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { AuthRequest } from "../../middlewares/auth.js";

export const staffReportsRouter = Router();

const reportRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { error: "يرجى الانتظار قليلاً قبل إرسال طلب جديد." },
});

staffReportsRouter.use(reportRateLimiter);

const ARABIC_DAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

const reportCreateSchema = z.object({
  tasksSummary: z.string().trim().min(3, "يرجى كتابة ملخص واضح للمهام والإنجازات"),
  completedCount: z.coerce.number().int().min(0).default(0),
  inProgressCount: z.coerce.number().int().min(0).default(0),
  challenges: z.string().trim().optional().nullable(),
  hoursWorked: z.coerce.number().min(0).max(24).default(8),
  reportDate: z.string().optional().nullable(),
});

// Helper to format YYYY-MM-DD
function getLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// 1. POST /api/admin/staff-reports
// Submit a daily performance report (Designer, Video Editor, Content Writer, Ads Specialist)
staffReportsRouter.post("/", async (req: AuthRequest, res, next) => {
  try {
    const currentUserId = req.user?.id;
    if (!currentUserId) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const liveUser = await prisma.user.findUnique({
      where: { id: currentUserId },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!liveUser) {
      return res.status(401).json({ error: "المستخدم غير موجود" });
    }

    const parsed = reportCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "بيانات التقرير اليومي غير صالحة",
      });
    }

    const data = parsed.data;
    let targetDate: Date;
    if (data.reportDate) {
      const normalized = /^\d{4}-\d{2}-\d{2}$/.test(data.reportDate.trim())
        ? `${data.reportDate.trim()}T12:00:00`
        : data.reportDate;
      targetDate = new Date(normalized);
      if (isNaN(targetDate.getTime())) {
        return res.status(400).json({ error: "تاريخ التقرير المحدد غير صالح" });
      }
    } else {
      targetDate = new Date();
    }
    const dateString = getLocalDateString(targetDate);
    const dayName = ARABIC_DAYS[targetDate.getDay()] || "اليوم";

    const report = await prisma.staffDailyReport.create({
      data: {
        userId: liveUser.id,
        userName: liveUser.name,
        userRole: liveUser.role,
        userEmail: liveUser.email,
        reportDate: targetDate,
        dateString,
        dayName,
        tasksSummary: data.tasksSummary,
        completedCount: data.completedCount,
        inProgressCount: data.inProgressCount,
        challenges: data.challenges || null,
        hoursWorked: data.hoursWorked,
        status: "SUBMITTED",
      },
    });

    res.status(201).json({
      success: true,
      message: "تم إرسال التقرير اليومي إلى لوحة تحكم الإدارة بنجاح",
      report: {
        ...report,
        reportDate: report.reportDate.toISOString(),
        createdAt: report.createdAt.toISOString(),
        updatedAt: report.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// 2. GET /api/admin/staff-reports/my-reports
// Staff retrieves their own daily reports history
staffReportsRouter.get("/my-reports", async (req: AuthRequest, res, next) => {
  try {
    const currentUserId = req.user?.id;
    if (!currentUserId) {
      return res.status(401).json({ error: "غير مصرح" });
    }

    const { limit = "30" } = req.query;
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 30));

    const reports = await prisma.staffDailyReport.findMany({
      where: { userId: currentUserId },
      orderBy: { reportDate: "desc" },
      take,
    });

    res.json({
      success: true,
      reports: reports.map((r) => ({
        ...r,
        reportDate: r.reportDate.toISOString(),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// 3. GET /api/admin/staff-reports
// Admin retrieves all daily and weekly reports from all staff members (with metrics & filters)
staffReportsRouter.get("/", async (req: AuthRequest, res, next) => {
  try {
    const userRole = req.user?.role;
    const isPrivilegedAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";

    const { role, staffId, date, range, search, page = "1", limit = "50" } = req.query;

    const where: any = {};

    // Non-admin can only see their own reports
    if (!isPrivilegedAdmin) {
      where.userId = req.user?.id;
    } else {
      if (role && typeof role === "string" && role !== "ALL") {
        where.userRole = role;
      }
      if (staffId && typeof staffId === "string" && staffId !== "ALL") {
        where.userId = staffId;
      }
    }

    if (date && typeof date === "string" && date.trim()) {
      where.dateString = date.trim();
    }

    const now = new Date();
    const todayDateString = getLocalDateString(now);
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    weekAgo.setHours(0, 0, 0, 0);
    const monthAgo = new Date(now);
    monthAgo.setDate(now.getDate() - 30);
    monthAgo.setHours(0, 0, 0, 0);

    const hasExplicitDate = Boolean(date && typeof date === "string" && date.trim());
    if (hasExplicitDate) {
      where.dateString = String(date).trim();
    } else if (range === "today") {
      where.dateString = todayDateString;
    } else if (range === "week") {
      where.reportDate = { gte: weekAgo };
    } else if (range === "month") {
      where.reportDate = { gte: monthAgo };
    }

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      where.OR = [
        { userName: { contains: q } },
        { userRole: { contains: q } },
        { tasksSummary: { contains: q } },
        { challenges: { contains: q } },
        { dayName: { contains: q } },
      ];
    }

    const take = Math.min(200, Math.max(1, parseInt(String(limit)) || 50));
    const skip = (Math.max(1, parseInt(String(page)) || 1) - 1) * take;

    const todayStatsWhere: any = { dateString: todayDateString };
    const weekSummaryWhere: any = { reportDate: { gte: weekAgo } };
    if (!isPrivilegedAdmin && req.user?.id) {
      todayStatsWhere.userId = req.user.id;
      weekSummaryWhere.userId = req.user.id;
    }

    // Build daysSummary query scoped to role/staff/search (without pinning to a single selected date)
    const daysWhere: any = {};
    if (where.userId) daysWhere.userId = where.userId;
    if (where.userRole) daysWhere.userRole = where.userRole;
    if (where.OR) daysWhere.OR = where.OR;
    if (range === "week") {
      daysWhere.reportDate = { gte: weekAgo };
    } else if (range === "month") {
      daysWhere.reportDate = { gte: monthAgo };
    }

    const targetStaffId =
      staffId && typeof staffId === "string" && staffId !== "ALL"
        ? isPrivilegedAdmin
          ? staffId
          : req.user?.id || null
        : null;

    const [reports, total, allToday, weekReports, dayScopeReports, employeeAllReports, targetStaffUser] =
      await Promise.all([
        prisma.staffDailyReport.findMany({
          where,
          orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
          take,
          skip,
        }),
        prisma.staffDailyReport.count({ where }),
        prisma.staffDailyReport.findMany({
          where: todayStatsWhere,
          select: { id: true, userId: true, userRole: true, completedCount: true },
        }),
        prisma.staffDailyReport.findMany({
          where: weekSummaryWhere,
          orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
          select: {
            userId: true,
            userName: true,
            userRole: true,
            dateString: true,
            dayName: true,
            completedCount: true,
            inProgressCount: true,
            hoursWorked: true,
            status: true,
          },
        }),
        prisma.staffDailyReport.findMany({
          where: daysWhere,
          orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
          take: 2000,
          select: {
            userId: true,
            userName: true,
            userRole: true,
            dateString: true,
            dayName: true,
            completedCount: true,
            inProgressCount: true,
            hoursWorked: true,
            status: true,
          },
        }),
        targetStaffId
          ? prisma.staffDailyReport.findMany({
              where: { userId: targetStaffId },
              orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
              select: {
                userName: true,
                userRole: true,
                userEmail: true,
                dateString: true,
                completedCount: true,
                inProgressCount: true,
                hoursWorked: true,
                status: true,
              },
            })
          : Promise.resolve(null),
        targetStaffId
          ? prisma.user.findUnique({
              where: { id: targetStaffId },
              select: { id: true, name: true, role: true, email: true },
            })
          : Promise.resolve(null),
      ]);

    const todayReportsCount = allToday.length;
    const todayCompletedTasks = allToday.reduce((sum, r) => sum + (r.completedCount || 0), 0);

    // Aggregate weekly summary by employee
    const weeklyByStaffMap = new Map<string, {
      userId: string;
      userName: string;
      userRole: string;
      reportsCount: number;
      approvedCount: number;
      totalCompleted: number;
      totalInProgress: number;
      totalHours: number;
      daysSubmitted: string[];
      dayEntries: Array<{ dateString: string; dayName: string }>;
      latestDateString: string;
    }>();

    for (const r of weekReports) {
      const existing = weeklyByStaffMap.get(r.userId);
      if (!existing) {
        weeklyByStaffMap.set(r.userId, {
          userId: r.userId,
          userName: r.userName,
          userRole: r.userRole,
          reportsCount: 1,
          approvedCount: r.status === "APPROVED" ? 1 : 0,
          totalCompleted: r.completedCount || 0,
          totalInProgress: r.inProgressCount || 0,
          totalHours: Number(r.hoursWorked || 0),
          daysSubmitted: [r.dayName || r.dateString],
          dayEntries: [{ dateString: r.dateString, dayName: r.dayName || r.dateString }],
          latestDateString: r.dateString,
        });
      } else {
        existing.reportsCount += 1;
        if (r.status === "APPROVED") existing.approvedCount += 1;
        existing.totalCompleted += r.completedCount || 0;
        existing.totalInProgress += r.inProgressCount || 0;
        existing.totalHours += Number(r.hoursWorked || 0);
        if (r.dayName && !existing.daysSubmitted.includes(r.dayName)) {
          existing.daysSubmitted.push(r.dayName);
        }
        if (!existing.dayEntries.some((d) => d.dateString === r.dateString)) {
          existing.dayEntries.push({
            dateString: r.dateString,
            dayName: r.dayName || r.dateString,
          });
        }
        if (r.dateString > existing.latestDateString) {
          existing.latestDateString = r.dateString;
        }
      }
    }

    const weeklySummary = Array.from(weeklyByStaffMap.values()).sort(
      (a, b) => b.totalCompleted - a.totalCompleted || b.reportsCount - a.reportsCount
    );

    // Aggregate reports by day (YYYY-MM-DD descending)
    const daysMap = new Map<string, {
      dateString: string;
      dayName: string;
      isToday: boolean;
      reportsCount: number;
      approvedCount: number;
      totalCompleted: number;
      totalInProgress: number;
      totalHours: number;
      staffMap: Map<string, { userId: string; userName: string; userRole: string; reportsCount: number }>;
    }>();

    for (const r of dayScopeReports) {
      let dayBucket = daysMap.get(r.dateString);
      if (!dayBucket) {
        dayBucket = {
          dateString: r.dateString,
          dayName: r.dayName || r.dateString,
          isToday: r.dateString === todayDateString,
          reportsCount: 0,
          approvedCount: 0,
          totalCompleted: 0,
          totalInProgress: 0,
          totalHours: 0,
          staffMap: new Map(),
        };
        daysMap.set(r.dateString, dayBucket);
      }

      dayBucket.reportsCount += 1;
      if (r.status === "APPROVED") dayBucket.approvedCount += 1;
      dayBucket.totalCompleted += r.completedCount || 0;
      dayBucket.totalInProgress += r.inProgressCount || 0;
      dayBucket.totalHours += Number(r.hoursWorked || 0);

      const existingStaff = dayBucket.staffMap.get(r.userId);
      if (!existingStaff) {
        dayBucket.staffMap.set(r.userId, {
          userId: r.userId,
          userName: r.userName,
          userRole: r.userRole,
          reportsCount: 1,
        });
      } else {
        existingStaff.reportsCount += 1;
      }
    }

    const daysSummary = Array.from(daysMap.values())
      .map((d) => ({
        dateString: d.dateString,
        dayName: d.dayName,
        isToday: d.isToday,
        reportsCount: d.reportsCount,
        staffCount: d.staffMap.size,
        approvedCount: d.approvedCount,
        totalCompleted: d.totalCompleted,
        totalInProgress: d.totalInProgress,
        totalHours: Math.round(d.totalHours * 10) / 10,
        staffMembers: Array.from(d.staffMap.values()),
      }))
      .sort((a, b) => b.dateString.localeCompare(a.dateString));

    // Employee archive summary when staffId filter is active
    let employeeSummary: {
      userId: string;
      userName: string;
      userRole: string;
      userEmail: string | null;
      totalReports: number;
      approvedCount: number;
      pendingCount: number;
      totalCompleted: number;
      totalInProgress: number;
      totalHours: number;
      activeDaysCount: number;
      firstDateString: string | null;
      latestDateString: string | null;
    } | null = null;

    if (targetStaffId && employeeAllReports) {
      const uniqueDates = new Set<string>();
      let approvedCount = 0;
      let totalCompleted = 0;
      let totalInProgress = 0;
      let totalHours = 0;
      let firstDateString: string | null = null;
      let latestDateString: string | null = null;

      for (const r of employeeAllReports) {
        uniqueDates.add(r.dateString);
        if (r.status === "APPROVED") approvedCount += 1;
        totalCompleted += r.completedCount || 0;
        totalInProgress += r.inProgressCount || 0;
        totalHours += Number(r.hoursWorked || 0);
        if (!firstDateString || r.dateString < firstDateString) firstDateString = r.dateString;
        if (!latestDateString || r.dateString > latestDateString) latestDateString = r.dateString;
      }

      const latestReportMeta = employeeAllReports[0];
      employeeSummary = {
        userId: targetStaffId,
        userName: targetStaffUser?.name || latestReportMeta?.userName || "موظف",
        userRole: targetStaffUser?.role || latestReportMeta?.userRole || "STAFF",
        userEmail: targetStaffUser?.email || latestReportMeta?.userEmail || null,
        totalReports: employeeAllReports.length,
        approvedCount,
        pendingCount: employeeAllReports.length - approvedCount,
        totalCompleted,
        totalInProgress,
        totalHours: Math.round(totalHours * 10) / 10,
        activeDaysCount: uniqueDates.size,
        firstDateString,
        latestDateString,
      };
    }

    res.json({
      success: true,
      reports: reports.map((r) => ({
        ...r,
        reportDate: r.reportDate.toISOString(),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      weeklySummary,
      daysSummary,
      employeeSummary,
      pagination: {
        page: Math.max(1, parseInt(String(page)) || 1),
        limit: take,
        total,
        totalPages: Math.ceil(total / take) || 1,
      },
      stats: {
        totalReports: total,
        todayReportsCount,
        todayCompletedTasks,
        todayDateString,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 4. PUT /api/admin/staff-reports/:id/review
// Admin reviews or approves a staff report
staffReportsRouter.put("/:id/review", async (req: AuthRequest, res, next) => {
  try {
    const userRole = req.user?.role;
    if (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN") {
      return res.status(403).json({ error: "صلاحية مراجعة واعتماد التقارير مقتصرة على الإدارة" });
    }

    const reviewSchema = z.object({
      status: z.enum(["SUBMITTED", "APPROVED", "REJECTED", "REVIEWED"]).default("APPROVED"),
      managerFeedback: z.string().trim().max(2000).optional().nullable(),
    });

    const parsedReview = reviewSchema.safeParse(req.body);
    if (!parsedReview.success) {
      return res.status(400).json({
        error: parsedReview.error.issues[0]?.message || "بيانات مراجعة التقرير غير صالحة",
      });
    }

    const { id } = req.params;
    const { status, managerFeedback } = parsedReview.data;

    const existing = await prisma.staffDailyReport.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: "التقرير المطلوب غير موجود" });
    }

    const updated = await prisma.staffDailyReport.update({
      where: { id },
      data: {
        status,
        managerFeedback: managerFeedback !== undefined ? (managerFeedback || null) : existing.managerFeedback,
      },
    });

    res.json({
      success: true,
      message: "تم تحديث حالة التقرير بنجاح",
      report: {
        ...updated,
        reportDate: updated.reportDate.toISOString(),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
