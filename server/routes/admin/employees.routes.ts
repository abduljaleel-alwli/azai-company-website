import { Router } from "express";
import prisma from "../../models/prisma.js";
import { z } from "zod";
import rateLimit from "express-rate-limit";

export const router = Router();

const hrRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  message: { error: "الرجاء الانتظار قليلاً قبل إرسال طلب جديد." },
});

router.use(hrRateLimiter);

// -------------------------------------------------------------
// Validation Schemas
// -------------------------------------------------------------
const employeeCreateSchema = z.object({
  fullName: z.string().trim().min(3, "الاسم الكامل يجب ألا يقل عن 3 أحرف"),
  nationalId: z.string().trim().min(5, "رقم الهوية غير صالح"),
  phone: z.string().trim().min(7, "رقم الجوال يجب ألا يقل عن 7 أرقام"),
  contractDate: z.string().or(z.date()).refine((d) => !isNaN(new Date(d).getTime()), {
    message: "تاريخ توقيع العقد غير صالح",
  }),
  jobTitle: z.string().trim().min(2, "يرجى تحديد المهمة أو المسمى الوظيفي"),
  department: z.string().trim().default("عام"),
  monthlySalary: z.coerce.number().min(0, "المستحقات الشهرية يجب أن تكون 0 أو أكثر"),
  status: z.enum(["ACTIVE", "ON_LEAVE", "SUSPENDED", "TERMINATED"]).default("ACTIVE"),
  email: z.string().trim().email("البريد الإلكتروني غير صالح").optional().nullable().or(z.literal("")),
  address: z.string().trim().optional().nullable().or(z.literal("")),
  bankName: z.string().trim().optional().nullable().or(z.literal("")),
  bankAccountNumber: z.string().trim().optional().nullable().or(z.literal("")),
  iban: z.string().trim().optional().nullable().or(z.literal("")),
  notes: z.string().trim().optional().nullable().or(z.literal("")),
});

const paymentCreateSchema = z.object({
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2050),
  monthName: z.string().trim().min(2, "يرجى تحديد اسم الشهر المستحق"),
  baseSalary: z.coerce.number().min(0).default(0),
  amountPaid: z.coerce.number().min(0, "المبلغ المدفوع يجب ألا يقل عن صفر"),
  bonusAmount: z.coerce.number().min(0).default(0),
  deductionAmount: z.coerce.number().min(0).default(0),
  paymentDate: z.string().or(z.date()).refine((d) => !isNaN(new Date(d).getTime()), {
    message: "تاريخ استلام الدفعة غير صالح",
  }),
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER", "CHEQUE"]).default("CASH"),
  referenceNumber: z.string().trim().optional().nullable().or(z.literal("")),
  status: z.enum(["PAID", "PARTIAL", "PENDING"]).default("PAID"),
  notes: z.string().trim().optional().nullable().or(z.literal("")),
});

const attendanceRecordSchema = z.object({
  dateString: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تنسيق التاريخ يجب أن يكون YYYY-MM-DD"),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]),
  checkInTime: z.string().trim().optional().nullable().or(z.literal("")),
  checkOutTime: z.string().trim().optional().nullable().or(z.literal("")),
  notes: z.string().trim().optional().nullable().or(z.literal("")),
});

const achievementCreateSchema = z.object({
  dateString: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تنسيق التاريخ يجب أن يكون YYYY-MM-DD"),
  title: z.string().trim().min(3, "عنوان المهمة أو الإنجاز مطلوب"),
  description: z.string().trim().min(5, "تفاصيل ما تم إنجازه مطلوبة"),
  efficiency: z.enum(["EXCELLENT", "VERY_GOOD", "GOOD", "ACCEPTABLE", "NEEDS_IMPROVEMENT"]).default("EXCELLENT"),
  rating: z.coerce.number().min(1).max(5).default(5),
  status: z.enum(["COMPLETED", "IN_PROGRESS", "REVIEWED"]).default("COMPLETED"),
  managerNotes: z.string().trim().optional().nullable().or(z.literal("")),
});

// Helper for Arabic Month Names
const ARABIC_MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

// -------------------------------------------------------------
// 1. General HR & Dashboard Stats
// -------------------------------------------------------------
router.get("/stats", async (req: any, res, next) => {
  try {
    const todayStr = new Date().toISOString().split("T")[0];
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    // Total employees count
    const totalEmployees = await prisma.employee.count();
    const activeEmployees = await prisma.employee.count({ where: { status: "ACTIVE" } });

    // Aggregate monthly payroll commitment
    const payrollCommitment = await prisma.employee.aggregate({
      where: { status: "ACTIVE" },
      _sum: { monthlySalary: true },
    });

    // Aggregate total payments historically paid
    const paymentsSummary = await prisma.employeePayment.aggregate({
      _sum: {
        amountPaid: true,
        bonusAmount: true,
        deductionAmount: true,
      },
    });

    // Attendance stats for today
    const todayPresentCount = await prisma.employeeAttendance.count({
      where: { dateString: todayStr, status: "PRESENT" },
    });
    const todayAbsentCount = await prisma.employeeAttendance.count({
      where: { dateString: todayStr, status: "ABSENT" },
    });

    // Attendance rate for active employees today
    const attendanceRateToday = activeEmployees > 0 
      ? Math.round((todayPresentCount / activeEmployees) * 100) 
      : 100;

    // Current month paid out
    const currentMonthPayments = await prisma.employeePayment.aggregate({
      where: { year: currentYear, month: currentMonth },
      _sum: { amountPaid: true },
    });

    res.json({
      success: true,
      stats: {
        totalEmployees,
        activeEmployees,
        totalMonthlyPayroll: Number(payrollCommitment._sum.monthlySalary || 0),
        totalHistoricalPaid: Number(paymentsSummary._sum.amountPaid || 0),
        currentMonthPaid: Number(currentMonthPayments._sum.amountPaid || 0),
        todayPresentCount,
        todayAbsentCount,
        attendanceRateToday,
        currentMonthName: `راتب شهر ${ARABIC_MONTHS[currentMonth - 1]} ${currentYear}`,
      },
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 2. Employees Directory List
// -------------------------------------------------------------
router.get("/", async (req: any, res, next) => {
  try {
    const { search, status, department, page = "1", limit = "50" } = req.query;

    const where: any = {};

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      where.OR = [
        { fullName: { contains: q } },
        { nationalId: { contains: q } },
        { phone: { contains: q } },
        { jobTitle: { contains: q } },
        { department: { contains: q } },
      ];
    }

    if (status && typeof status === "string" && status !== "ALL") {
      where.status = status;
    }

    if (department && typeof department === "string" && department !== "ALL") {
      where.department = department;
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
    const skip = (pageNum - 1) * take;

    const [total, rawEmployees] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.employee.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: "desc" },
        include: {
          payments: {
            select: {
              id: true,
              amountPaid: true,
              bonusAmount: true,
              deductionAmount: true,
              month: true,
              year: true,
              paymentDate: true,
              status: true,
            },
          },
          attendances: {
            where: {
              dateString: {
                startsWith: new Date().toISOString().substring(0, 7), // Current month YYYY-MM
              },
            },
            select: {
              status: true,
              dateString: true,
            },
          },
          _count: {
            select: {
              payments: true,
              achievements: true,
              attendances: true,
            },
          },
        },
      }),
    ]);

    // Format employee records with calculated financial dues
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();

    const employees = rawEmployees.map((emp: any) => {
      const totalPaid = emp.payments.reduce((sum: number, p: any) => sum + Number(p.amountPaid || 0), 0);
      const totalBonuses = emp.payments.reduce((sum: number, p: any) => sum + Number(p.bonusAmount || 0), 0);
      const totalDeductions = emp.payments.reduce((sum: number, p: any) => sum + Number(p.deductionAmount || 0), 0);
      
      const currentMonthPayment = emp.payments.find((p: any) => p.month === currentMonth && p.year === currentYear);
      const currentMonthPaid = currentMonthPayment ? Number(currentMonthPayment.amountPaid || 0) : 0;
      const baseSalaryNum = Number(emp.monthlySalary || 0);
      const currentMonthRemaining = Math.max(0, baseSalaryNum - currentMonthPaid);

      const presentDaysThisMonth = emp.attendances.filter((a: any) => a.status === "PRESENT").length;
      const absentDaysThisMonth = emp.attendances.filter((a: any) => a.status === "ABSENT").length;

      return {
        id: emp.id,
        fullName: emp.fullName,
        nationalId: emp.nationalId,
        phone: emp.phone,
        contractDate: emp.contractDate,
        jobTitle: emp.jobTitle,
        department: emp.department || "عام",
        monthlySalary: baseSalaryNum,
        totalPaid,
        totalBonuses,
        totalDeductions,
        currentMonthPaid,
        currentMonthRemaining,
        status: emp.status,
        email: emp.email,
        address: emp.address,
        bankName: emp.bankName,
        bankAccountNumber: emp.bankAccountNumber,
        iban: emp.iban,
        notes: emp.notes,
        createdAt: emp.createdAt,
        counts: emp._count,
        attendanceSummary: {
          presentDays: presentDaysThisMonth,
          absentDays: absentDaysThisMonth,
        },
      };
    });

    res.json({
      success: true,
      data: employees,
      pagination: {
        total,
        page: pageNum,
        limit: take,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 2.1 Excel-Style Unified Monthly Attendance & Achievements Matrix
// -------------------------------------------------------------
router.get("/monthly-matrix", async (req: any, res, next) => {
  try {
    const { year, month, department, search } = req.query;
    const now = new Date();
    const currentYear = parseInt(year as string, 10) || now.getFullYear();
    const currentMonth = parseInt(month as string, 10) || (now.getMonth() + 1);
    const monthPad = String(currentMonth).padStart(2, "0");
    const prefix = `${currentYear}-${monthPad}`;

    // Calculate total days in this specific month
    const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

    // Query active and relevant employees
    const empWhere: any = {};
    if (department && department !== "ALL") {
      empWhere.department = department;
    }
    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      empWhere.OR = [
        { fullName: { contains: q } },
        { nationalId: { contains: q } },
        { phone: { contains: q } },
        { jobTitle: { contains: q } },
      ];
    }

    const employees = await prisma.employee.findMany({
      where: empWhere,
      orderBy: [
        { status: "asc" },
        { fullName: "asc" },
      ],
      select: {
        id: true,
        fullName: true,
        nationalId: true,
        phone: true,
        jobTitle: true,
        department: true,
        monthlySalary: true,
        status: true,
        createdAt: true,
      },
    });

    const employeeIds = employees.map(e => e.id);

    // Fetch all attendance records for these employees in this month
    const attendances = await prisma.employeeAttendance.findMany({
      where: {
        employeeId: { in: employeeIds },
        dateString: { startsWith: prefix },
      },
      select: {
        id: true,
        employeeId: true,
        dateString: true,
        status: true,
        checkInTime: true,
        checkOutTime: true,
        notes: true,
      },
    });

    // Fetch all achievements for these employees in this month
    const achievements = await prisma.employeeAchievement.findMany({
      where: {
        employeeId: { in: employeeIds },
        dateString: { startsWith: prefix },
      },
      select: {
        id: true,
        employeeId: true,
        dateString: true,
        title: true,
        description: true,
        efficiency: true,
        rating: true,
        status: true,
        managerNotes: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Map records by employee
    const attendanceByEmp: Record<string, Record<string, any>> = {};
    const achievementsByEmp: Record<string, Record<string, any[]>> = {};

    attendances.forEach(att => {
      if (!attendanceByEmp[att.employeeId]) {
        attendanceByEmp[att.employeeId] = {};
      }
      attendanceByEmp[att.employeeId][att.dateString] = att;
    });

    achievements.forEach(ach => {
      if (!achievementsByEmp[ach.employeeId]) {
        achievementsByEmp[ach.employeeId] = {};
      }
      if (!achievementsByEmp[ach.employeeId][ach.dateString]) {
        achievementsByEmp[ach.employeeId][ach.dateString] = [];
      }
      achievementsByEmp[ach.employeeId][ach.dateString].push(ach);
    });

    let companyTotalPresent = 0;
    let companyTotalAbsent = 0;
    let companyTotalLate = 0;
    let companyTotalExcused = 0;
    const companyTotalAchievements = achievements.length;

    const matrixRows = employees.map(emp => {
      const empAttendance = attendanceByEmp[emp.id] || {};
      const empAchievements = achievementsByEmp[emp.id] || {};

      let presentCount = 0;
      let absentCount = 0;
      let lateCount = 0;
      let excusedCount = 0;

      Object.values(empAttendance).forEach((att: any) => {
        if (att.status === "PRESENT") presentCount++;
        else if (att.status === "ABSENT") absentCount++;
        else if (att.status === "LATE") lateCount++;
        else if (att.status === "EXCUSED") excusedCount++;
      });

      companyTotalPresent += presentCount;
      companyTotalAbsent += absentCount;
      companyTotalLate += lateCount;
      companyTotalExcused += excusedCount;

      let empAchievementsTotal = 0;
      let empRatingSum = 0;
      Object.values(empAchievements).forEach((list: any[]) => {
        empAchievementsTotal += list.length;
        list.forEach(item => {
          empRatingSum += Number(item.rating || 5);
        });
      });

      const totalTracked = presentCount + absentCount + lateCount + excusedCount;
      const attendanceRate = totalTracked > 0
        ? Math.round(((presentCount + lateCount) / totalTracked) * 100)
        : 100;

      const avgRating = empAchievementsTotal > 0
        ? Number((empRatingSum / empAchievementsTotal).toFixed(1))
        : 5.0;

      return {
        ...emp,
        monthlySalary: Number(emp.monthlySalary || 0),
        attendance: empAttendance,
        achievements: empAchievements,
        stats: {
          presentCount,
          absentCount,
          lateCount,
          excusedCount,
          totalTracked,
          attendanceRate,
          achievementsCount: empAchievementsTotal,
          avgRating,
        },
      };
    });

    res.json({
      success: true,
      year: currentYear,
      month: currentMonth,
      monthName: ARABIC_MONTHS[currentMonth - 1] || "",
      daysInMonth,
      employeesCount: employees.length,
      metrics: {
        companyTotalPresent,
        companyTotalAbsent,
        companyTotalLate,
        companyTotalExcused,
        companyTotalAchievements,
      },
      rows: matrixRows,
    });
  } catch (error) {
    next(error);
  }
});

// Toggle or quick-set attendance cell in matrix
router.post("/matrix/toggle-cell", async (req: any, res, next) => {
  try {
    const { employeeId, dateString, targetStatus, nextCycle } = req.body;
    if (!employeeId || !dateString) {
      return res.status(400).json({ success: false, error: "المعرف وتاريخ اليوم مطلوبان" });
    }

    const STATUS_CYCLE = ["PRESENT", "ABSENT", "LATE", "EXCUSED", "NONE"];

    const existing = await prisma.employeeAttendance.findUnique({
      where: {
        employeeId_dateString: {
          employeeId,
          dateString,
        },
      },
    });

    let newStatus: string | null = targetStatus;

    if (nextCycle) {
      const current = existing ? existing.status : "NONE";
      const currentIndex = STATUS_CYCLE.indexOf(current);
      const nextIndex = (currentIndex + 1) % STATUS_CYCLE.length;
      newStatus = STATUS_CYCLE[nextIndex];
    }

    if (!newStatus || newStatus === "NONE") {
      if (existing) {
        await prisma.employeeAttendance.delete({
          where: {
            employeeId_dateString: {
              employeeId,
              dateString,
            },
          },
        });
      }
      return res.json({
        success: true,
        action: "DELETED",
        status: null,
        dateString,
        employeeId,
      });
    }

    const dateObj = new Date(`${dateString}T00:00:00.000Z`);
    const record = await prisma.employeeAttendance.upsert({
      where: {
        employeeId_dateString: {
          employeeId,
          dateString,
        },
      },
      update: {
        status: newStatus,
        recordedBy: req.user?.name || "مدير النظام",
      },
      create: {
        employeeId,
        date: dateObj,
        dateString,
        status: newStatus,
        recordedBy: req.user?.name || "مدير النظام",
      },
    });

    res.json({
      success: true,
      action: "SAVED",
      status: record.status,
      dateString,
      employeeId,
      data: record,
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 3. Single Employee Full Profile with Financial Ledger & Logs
// -------------------------------------------------------------
router.get("/:id", async (req: any, res, next) => {
  try {
    const { id } = req.params;

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        payments: {
          orderBy: { paymentDate: "desc" },
        },
        achievements: {
          orderBy: { date: "desc" },
          take: 30,
        },
      },
    });

    if (!employee) {
      return res.status(404).json({ success: false, error: "الموظف غير موجود بالنظام" });
    }

    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    // Financial totals
    const totalPaid = employee.payments.reduce((sum: number, p: any) => sum + Number(p.amountPaid || 0), 0);
    const totalBonuses = employee.payments.reduce((sum: number, p: any) => sum + Number(p.bonusAmount || 0), 0);
    const totalDeductions = employee.payments.reduce((sum: number, p: any) => sum + Number(p.deductionAmount || 0), 0);

    const currentMonthPayment = employee.payments.find((p: any) => p.month === currentMonth && p.year === currentYear);
    const currentMonthPaid = currentMonthPayment ? Number(currentMonthPayment.amountPaid || 0) : 0;
    const baseSalaryNum = Number(employee.monthlySalary || 0);
    const currentMonthRemaining = Math.max(0, baseSalaryNum - currentMonthPaid);

    res.json({
      success: true,
      data: {
        ...employee,
        monthlySalary: baseSalaryNum,
        totalPaid,
        totalBonuses,
        totalDeductions,
        currentMonthPaid,
        currentMonthRemaining,
        currentMonthStatus: currentMonthPaid >= baseSalaryNum ? "PAID" : currentMonthPaid > 0 ? "PARTIAL" : "UNPAID",
      },
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 4. Create New Employee
// -------------------------------------------------------------
router.post("/", async (req: any, res, next) => {
  try {
    const parsed = employeeCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "بيانات غير صالحة",
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;

    // Check unique national ID
    const existing = await prisma.employee.findUnique({
      where: { nationalId: data.nationalId },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: "رقم الهوية الوطنية مسجل مسبقاً لموظف آخر",
      });
    }

    const employee = await prisma.employee.create({
      data: {
        fullName: data.fullName,
        nationalId: data.nationalId,
        phone: data.phone,
        contractDate: new Date(data.contractDate),
        jobTitle: data.jobTitle,
        department: data.department || "عام",
        monthlySalary: data.monthlySalary,
        status: data.status,
        email: data.email || null,
        address: data.address || null,
        bankName: data.bankName || null,
        bankAccountNumber: data.bankAccountNumber || null,
        iban: data.iban || null,
        notes: data.notes || null,
      },
    });

    res.status(201).json({
      success: true,
      message: "تم تسجيل الموظف الجديد بنجاح في قاعدة البيانات",
      data: employee,
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 5. Update Employee Details
// -------------------------------------------------------------
router.put("/:id", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    const parsed = employeeCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "بيانات غير صالحة",
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;

    // Ensure nationalId is not duplicated by another employee
    const existing = await prisma.employee.findFirst({
      where: {
        nationalId: data.nationalId,
        id: { not: id },
      },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: "رقم الهوية الوطنية مسجل مسبقاً لموظف آخر",
      });
    }

    const updated = await prisma.employee.update({
      where: { id },
      data: {
        fullName: data.fullName,
        nationalId: data.nationalId,
        phone: data.phone,
        contractDate: new Date(data.contractDate),
        jobTitle: data.jobTitle,
        department: data.department || "عام",
        monthlySalary: data.monthlySalary,
        status: data.status,
        email: data.email || null,
        address: data.address || null,
        bankName: data.bankName || null,
        bankAccountNumber: data.bankAccountNumber || null,
        iban: data.iban || null,
        notes: data.notes || null,
      },
    });

    res.json({
      success: true,
      message: "تم تحديث بيانات الموظف بنجاح",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 6. Delete Employee
// -------------------------------------------------------------
router.delete("/:id", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    await prisma.employee.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: "تم حذف سجل الموظف وكافة متعلقاته بنجاح",
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 7. PAYROLL & FINANCIAL LEDGER
// -------------------------------------------------------------
// Get payments ledger for an employee
router.get("/:id/payments", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    const payments = await prisma.employeePayment.findMany({
      where: { employeeId: id },
      orderBy: { paymentDate: "desc" },
    });

    res.json({
      success: true,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
});

// Record new salary payment
router.post("/:id/payments", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    const employee = await prisma.employee.findUnique({ where: { id } });
    if (!employee) {
      return res.status(404).json({ success: false, error: "الموظف غير موجود" });
    }

    const parsed = paymentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "بيانات الدفعة غير صالحة",
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    const baseSalary = data.baseSalary > 0 ? data.baseSalary : Number(employee.monthlySalary);
    const calculatedRemaining = Math.max(0, baseSalary + data.bonusAmount - data.deductionAmount - data.amountPaid);
    const paymentStatus = calculatedRemaining <= 0 ? "PAID" : "PARTIAL";

    const payment = await prisma.employeePayment.create({
      data: {
        employeeId: id,
        month: data.month,
        year: data.year,
        monthName: data.monthName,
        baseSalary,
        amountPaid: data.amountPaid,
        bonusAmount: data.bonusAmount,
        deductionAmount: data.deductionAmount,
        remainingAmount: calculatedRemaining,
        paymentDate: new Date(data.paymentDate),
        paymentMethod: data.paymentMethod,
        referenceNumber: data.referenceNumber || `PAY-${Date.now().toString().slice(-6)}`,
        status: data.status || paymentStatus,
        notes: data.notes || null,
        recordedBy: req.user?.name || "مدير النظام",
      },
    });

    res.status(201).json({
      success: true,
      message: "تم تسجيل الدفعة المالية بنجاح في السجل المالي للموظف",
      data: payment,
    });
  } catch (error) {
    next(error);
  }
});

// Update an existing payment
router.put("/payments/:paymentId", async (req: any, res, next) => {
  try {
    const { paymentId } = req.params;
    const existing = await prisma.employeePayment.findUnique({ where: { id: paymentId } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "سند الدفعة غير موجود" });
    }

    const parsed = paymentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "بيانات الدفعة غير صالحة",
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    const baseSalary = data.baseSalary > 0 ? data.baseSalary : Number(existing.baseSalary);
    const calculatedRemaining = Math.max(0, baseSalary + data.bonusAmount - data.deductionAmount - data.amountPaid);

    const updated = await prisma.employeePayment.update({
      where: { id: paymentId },
      data: {
        month: data.month,
        year: data.year,
        monthName: data.monthName,
        baseSalary,
        amountPaid: data.amountPaid,
        bonusAmount: data.bonusAmount,
        deductionAmount: data.deductionAmount,
        remainingAmount: calculatedRemaining,
        paymentDate: new Date(data.paymentDate),
        paymentMethod: data.paymentMethod,
        referenceNumber: data.referenceNumber || existing.referenceNumber,
        status: data.status || (calculatedRemaining <= 0 ? "PAID" : "PARTIAL"),
        notes: data.notes || null,
        recordedBy: req.user?.name || existing.recordedBy,
      },
    });

    res.json({
      success: true,
      message: "تم تحديث بيانات الدفعة المالية بنجاح",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
});

// Delete payment
router.delete("/payments/:paymentId", async (req: any, res, next) => {
  try {
    const { paymentId } = req.params;
    await prisma.employeePayment.delete({ where: { id: paymentId } });
    res.json({
      success: true,
      message: "تم حذف سند الدفعة المالية بنجاح",
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 8. INTERACTIVE ATTENDANCE GRID & LOGS
// -------------------------------------------------------------
// Get attendance month grid for an employee
router.get("/:id/attendance", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    const { year, month } = req.query;

    const currentYear = parseInt(year as string, 10) || new Date().getFullYear();
    const currentMonth = parseInt(month as string, 10) || new Date().getMonth() + 1;
    const monthPad = String(currentMonth).padStart(2, "0");
    const prefix = `${currentYear}-${monthPad}`;

    const records = await prisma.employeeAttendance.findMany({
      where: {
        employeeId: id,
        dateString: { startsWith: prefix },
      },
      orderBy: { dateString: "asc" },
    });

    // Create a fast lookup map: { "2026-05-01": { status: "PRESENT", notes: "...", ... } }
    const dateMap: Record<string, any> = {};
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let excusedCount = 0;

    records.forEach((r: any) => {
      dateMap[r.dateString] = {
        id: r.id,
        status: r.status,
        checkInTime: r.checkInTime,
        checkOutTime: r.checkOutTime,
        notes: r.notes,
      };
      if (r.status === "PRESENT") presentCount++;
      else if (r.status === "ABSENT") absentCount++;
      else if (r.status === "LATE") lateCount++;
      else if (r.status === "EXCUSED") excusedCount++;
    });

    const totalTrackedDays = records.length;
    const attendanceRate = totalTrackedDays > 0 
      ? Math.round(((presentCount + lateCount) / totalTrackedDays) * 100) 
      : 100;

    res.json({
      success: true,
      year: currentYear,
      month: currentMonth,
      monthName: ARABIC_MONTHS[currentMonth - 1],
      stats: {
        presentCount,
        absentCount,
        lateCount,
        excusedCount,
        totalTrackedDays,
        attendanceRate,
      },
      dateMap,
    });
  } catch (error) {
    next(error);
  }
});

// Record or toggle attendance status for a single day
router.post("/:id/attendance", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    const parsed = attendanceRecordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "بيانات الحضور غير صالحة",
        issues: parsed.error.issues,
      });
    }

    const { dateString, status, checkInTime, checkOutTime, notes } = parsed.data;
    const dateObj = new Date(`${dateString}T00:00:00.000Z`);

    const record = await prisma.employeeAttendance.upsert({
      where: {
        employeeId_dateString: {
          employeeId: id,
          dateString,
        },
      },
      update: {
        status,
        checkInTime: checkInTime || null,
        checkOutTime: checkOutTime || null,
        notes: notes || null,
        recordedBy: req.user?.name || "مدير النظام",
      },
      create: {
        employeeId: id,
        date: dateObj,
        dateString,
        status,
        checkInTime: checkInTime || null,
        checkOutTime: checkOutTime || null,
        notes: notes || null,
        recordedBy: req.user?.name || "مدير النظام",
      },
    });

    res.json({
      success: true,
      message: `تم توثيق حالة الحضور (${status === "PRESENT" ? "حاضر" : "غائب"}) بنجاح ليوم ${dateString}`,
      data: record,
    });
  } catch (error) {
    next(error);
  }
});

// Bulk mark attendance for all active employees for today or a chosen date
router.post("/attendance/bulk-mark", async (req: any, res, next) => {
  try {
    const { dateString, status = "PRESENT" } = req.body;
    const targetDate = dateString || new Date().toISOString().split("T")[0];
    const dateObj = new Date(`${targetDate}T00:00:00.000Z`);

    const activeEmployees = await prisma.employee.findMany({
      where: { status: "ACTIVE" },
      select: { id: true },
    });

    const operations = activeEmployees.map((emp: any) =>
      prisma.employeeAttendance.upsert({
        where: {
          employeeId_dateString: {
            employeeId: emp.id,
            dateString: targetDate,
          },
        },
        update: {
          status,
          recordedBy: req.user?.name || "تسجيل جماعي",
        },
        create: {
          employeeId: emp.id,
          date: dateObj,
          dateString: targetDate,
          status,
          recordedBy: req.user?.name || "تسجيل جماعي",
        },
      })
    );

    await prisma.$transaction(operations);

    res.json({
      success: true,
      message: `تم تسجيل حالة (${status === "PRESENT" ? "حاضر" : "غائب"}) لجميع الموظفين النشطين (${activeEmployees.length} موظف) بنجاح ليوم ${targetDate}`,
      count: activeEmployees.length,
    });
  } catch (error) {
    next(error);
  }
});

// -------------------------------------------------------------
// 9. DAILY PERFORMANCE & ACHIEVEMENT LOGS
// -------------------------------------------------------------
// Get achievements for an employee
router.get("/:id/achievements", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    const { search, efficiency, page = "1", limit = "30" } = req.query;

    const where: any = { employeeId: id };

    if (efficiency && typeof efficiency === "string" && efficiency !== "ALL") {
      where.efficiency = efficiency;
    }

    if (search && typeof search === "string" && search.trim()) {
      where.OR = [
        { title: { contains: search.trim() } },
        { description: { contains: search.trim() } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 30));
    const skip = (pageNum - 1) * take;

    const [total, achievements] = await Promise.all([
      prisma.employeeAchievement.count({ where }),
      prisma.employeeAchievement.findMany({
        where,
        take,
        skip,
        orderBy: { date: "desc" },
      }),
    ]);

    res.json({
      success: true,
      data: achievements,
      pagination: {
        total,
        page: pageNum,
        limit: take,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Record a new daily achievement log
router.post("/:id/achievements", async (req: any, res, next) => {
  try {
    const { id } = req.params;
    const employee = await prisma.employee.findUnique({ where: { id } });
    if (!employee) {
      return res.status(404).json({ success: false, error: "الموظف غير موجود" });
    }

    const parsed = achievementCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "بيانات الإنجاز اليومي غير صالحة",
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    const dateObj = new Date(`${data.dateString}T00:00:00.000Z`);

    const achievement = await prisma.employeeAchievement.create({
      data: {
        employeeId: id,
        date: dateObj,
        dateString: data.dateString,
        title: data.title,
        description: data.description,
        efficiency: data.efficiency,
        rating: data.rating,
        status: data.status,
        managerNotes: data.managerNotes || null,
        loggedBy: req.user?.name || "مدير النظام",
      },
    });

    res.status(201).json({
      success: true,
      message: "تم توثيق سجل الإنجاز اليومي بنجاح",
      data: achievement,
    });
  } catch (error) {
    next(error);
  }
});

// Update achievement log
router.put("/achievements/:achievementId", async (req: any, res, next) => {
  try {
    const { achievementId } = req.params;
    const existing = await prisma.employeeAchievement.findUnique({ where: { id: achievementId } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "سجل الإنجاز غير موجود" });
    }

    const parsed = achievementCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "بيانات الإنجاز اليومي غير صالحة",
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    const dateObj = new Date(`${data.dateString}T00:00:00.000Z`);

    const updated = await prisma.employeeAchievement.update({
      where: { id: achievementId },
      data: {
        date: dateObj,
        dateString: data.dateString,
        title: data.title,
        description: data.description,
        efficiency: data.efficiency,
        rating: data.rating,
        status: data.status,
        managerNotes: data.managerNotes || null,
        loggedBy: req.user?.name || existing.loggedBy,
      },
    });

    res.json({
      success: true,
      message: "تم تحديث سجل الإنجاز بنجاح",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
});

// Delete achievement log
router.delete("/achievements/:achievementId", async (req: any, res, next) => {
  try {
    const { achievementId } = req.params;
    await prisma.employeeAchievement.delete({ where: { id: achievementId } });
    res.json({
      success: true,
      message: "تم حذف سجل الإنجاز بنجاح",
    });
  } catch (error) {
    next(error);
  }
});
