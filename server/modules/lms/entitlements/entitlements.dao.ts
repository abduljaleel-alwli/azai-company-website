import prisma from "../../../models/prisma.js";

export class EntitlementsDAO {
  public static async findAllEnrollmentsPaginated(params: {
    search?: string;
    status?: string;
    courseId?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(params.limit) || 12));
    const skip = (page - 1) * limit;
    const sortBy = params.sortBy && ["createdAt", "expiresAt", "status", "userId", "courseId"].includes(params.sortBy) ? params.sortBy : "createdAt";
    const sortOrder = params.sortOrder === "asc" ? "asc" : "desc";

    const where: any = {};

    if (params.status && params.status !== "ALL") {
      where.status = params.status;
    }

    if (params.courseId && params.courseId !== "ALL") {
      where.courseId = params.courseId;
    }

    if (params.search && params.search.trim()) {
      const q = params.search.trim();
      where.OR = [
        { user: { name: { contains: q } } },
        { user: { email: { contains: q } } },
        { course: { title: { contains: q } } },
        { userId: { contains: q } },
        { courseId: { contains: q } },
      ];
    }

    // Base filter for stats aggregation (unfiltered by status, but matching search & course)
    const statsWhere: any = {};
    if (params.courseId && params.courseId !== "ALL") {
      statsWhere.courseId = params.courseId;
    }
    if (params.search && params.search.trim()) {
      const q = params.search.trim();
      statsWhere.OR = [
        { user: { name: { contains: q } } },
        { user: { email: { contains: q } } },
        { course: { title: { contains: q } } },
        { userId: { contains: q } },
        { courseId: { contains: q } },
      ];
    }

    const [total, items, statusGroup] = await Promise.all([
      prisma.courseEnrollment.count({ where }),
      prisma.courseEnrollment.findMany({
        where,
        select: {
          id: true,
          userId: true,
          courseId: true,
          status: true,
          isLifetime: true,
          accessStartsAt: true,
          expiresAt: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { id: true, name: true, email: true, avatar: true } },
          course: { select: { id: true, title: true, price: true, accessDurationType: true } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.courseEnrollment.groupBy({
        by: ["status"],
        _count: { status: true },
        where: statsWhere,
      }),
    ]);

    const statsMap: Record<string, number> = {
      total: 0,
      active: 0,
      grace: 0,
      pending: 0,
      expired: 0,
      suspended: 0,
      cancelled: 0,
    };

    let totalFilteredStats = 0;
    statusGroup.forEach((g) => {
      const cnt = g._count.status;
      totalFilteredStats += cnt;
      if (g.status === "ACTIVE") statsMap.active = cnt;
      else if (g.status === "GRACE_PERIOD") statsMap.grace = cnt;
      else if (g.status === "PENDING_PAYMENT") statsMap.pending = cnt;
      else if (g.status === "EXPIRED") statsMap.expired = cnt;
      else if (g.status === "SUSPENDED") statsMap.suspended = cnt;
      else if (g.status === "CANCELLED") statsMap.cancelled = cnt;
    });
    statsMap.total = totalFilteredStats;

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items,
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
      stats: statsMap,
    };
  }

  public static async findAllEnrollments(filters?: { search?: string; status?: string; courseId?: string }) {
    const where: any = {};
    if (filters?.status && filters.status !== "ALL") {
      where.status = filters.status;
    }
    if (filters?.courseId && filters.courseId !== "ALL") {
      where.courseId = filters.courseId;
    }
    if (filters?.search) {
      const q = filters.search.trim();
      where.OR = [
        { user: { name: { contains: q } } },
        { user: { email: { contains: q } } },
        { course: { title: { contains: q } } },
      ];
    }

    return prisma.courseEnrollment.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, avatar: true } },
        course: { select: { id: true, title: true, price: true, accessDurationType: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  public static async findUserEnrollments(userId: string) {
    return prisma.courseEnrollment.findMany({
      where: { userId },
      include: {
        course: {
          include: {
            instructor: { select: { id: true, name: true, avatar: true } },
            modules: {
              select: {
                id: true,
                lessons: { select: { id: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  public static async findUserByIdOrEmail(userIdentifier: string) {
    return prisma.user.findFirst({
      where: {
        OR: [
          { id: userIdentifier },
          { email: userIdentifier.trim().toLowerCase() },
        ],
      },
      select: { id: true, email: true, name: true },
    });
  }

  public static async findEnrollment(userId: string, courseId: string) {
    return prisma.courseEnrollment.findUnique({
      where: {
        userId_courseId: { userId, courseId },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
  }

  public static async createEnrollment(data: {
    userId: string;
    courseId: string;
    status?: string;
    accessStartsAt?: Date;
    expiresAt?: Date | null;
    isLifetime?: boolean;
    idempotencyKey?: string | null;
  }) {
    return prisma.courseEnrollment.create({
      data: {
        userId: data.userId,
        courseId: data.courseId,
        status: data.status || "ACTIVE",
        accessStartsAt: data.accessStartsAt || new Date(),
        expiresAt: data.isLifetime ? null : data.expiresAt,
        isLifetime: data.isLifetime ?? !data.expiresAt,
        idempotencyKey: data.idempotencyKey || null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
  }

  public static async updateStatus(userId: string, courseId: string, status: string) {
    return prisma.courseEnrollment.update({
      where: {
        userId_courseId: { userId, courseId },
      },
      data: { status },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
  }

  public static async updateExpiry(userId: string, courseId: string, expiresAt: Date | null, isLifetime: boolean, status: string = "ACTIVE") {
    return prisma.courseEnrollment.update({
      where: {
        userId_courseId: { userId, courseId },
      },
      data: {
        expiresAt,
        isLifetime,
        status,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true } },
      },
    });
  }

  public static async getEntitlementAuditLogs(limit: number = 50) {
    return prisma.auditLog.findMany({
      where: {
        action: {
          in: [
            "LMS_ENTITLEMENT_MANUAL_GRANT",
            "LMS_ENTITLEMENT_STATUS_UPDATE",
            "LMS_ENTITLEMENT_EXTENSION",
            "LMS_ENTITLEMENT_AUTO_EXPIRATION",
            "LMS_ENTITLEMENT_REVOCATION"
          ],
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  public static async recordAuditLog(adminId: string, action: string, details: object, ipAddress?: string, userAgent?: string) {
    try {
      await prisma.auditLog.create({
        data: {
          userId: adminId,
          action,
          details: JSON.stringify(details),
          ipAddress: ipAddress || null,
          userAgent: userAgent || null,
        },
      });
    } catch (e) {
      console.error("Failed to record entitlement audit log:", e);
    }
  }
}

