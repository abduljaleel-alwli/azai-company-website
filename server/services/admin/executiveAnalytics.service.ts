import prisma from "../../models/prisma.js";
import { Prisma } from "@prisma/client";
import { computeDateBoundaries } from "../analytics.js";
import { roundMoney } from "../../../shared/currency.js";

export interface ExecutiveAnalyticsQuery {
  timeframe?: string;
  startDate?: string;
  endDate?: string;
  roles?: string;
  paymentGateways?: string;
  city?: string;
}

export const GATEWAY_FEE_RATES: Record<string, { percent: number; fixed: number; nameAr: string }> = {
  PAYPAL: { percent: 0.034, fixed: 0.30, nameAr: "باي بال (PayPal)" },
  CYBERSOURCE: { percent: 0.025, fixed: 0.15, nameAr: "سايبرسورس / البنك العربي" },
  CREDIT_CARD: { percent: 0.025, fixed: 0.15, nameAr: "بطاقات الائتمان Direct" },
  COD: { percent: 0.0, fixed: 0.0, nameAr: "الدفع عند الاستلام (COD)" },
  MANUAL_BANK: { percent: 0.0, fixed: 0.0, nameAr: "حوالة بنكية مباشرة" },
};

export function calculateOrderGatewayFee(grandTotal: number, gateway: string): number {
  if (!grandTotal || grandTotal <= 0) return 0;
  const rule = GATEWAY_FEE_RATES[gateway] || { percent: 0.025, fixed: 0.15 };
  return roundMoney(grandTotal * rule.percent + rule.fixed);
}

export class ExecutiveAnalyticsService {
  /**
   * Executive Intelligence Hub - Core Aggregation Engine
   * Combines telemetry across LMS Engine, E-Commerce Store, Analytics Events, and User Accounts.
   */
  public static async getExecutiveOverview(query: ExecutiveAnalyticsQuery) {
    const timeframe = query.timeframe || "current_month";
    const { startDate, endDate, prevStartDate, prevEndDate } = computeDateBoundaries(
      timeframe,
      query.startDate,
      query.endDate
    );

    const dateFilter = timeframe === "all" ? undefined : { gte: startDate, lte: endDate };
    const prevDateFilter = timeframe === "all" ? undefined : { gte: prevStartDate, lte: prevEndDate };

    const roleList = query.roles ? query.roles.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    const pmList = query.paymentGateways ? query.paymentGateways.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    const city = query.city?.trim() || undefined;

    // Base Order Filter
    const orderWhere: any = {};
    if (dateFilter) orderWhere.createdAt = dateFilter;
    if (pmList && pmList.length > 0) orderWhere.paymentGateway = { in: pmList };
    if (city) orderWhere.city = city;
    if (roleList && roleList.length > 0) {
      orderWhere.user = { role: { in: roleList } };
    }

    // Completed & Paid orders filter
    const paidOrderWhere: any = {
      ...orderWhere,
      paymentStatus: { in: ["PAID", "COMPLETED"] },
      status: { notIn: ["CANCELLED", "REFUNDED"] },
    };

    // Previous period paid orders filter
    const prevPaidOrderWhere: any = {
      ...paidOrderWhere,
      createdAt: prevDateFilter,
    };
    if (!prevDateFilter) delete prevPaidOrderWhere.createdAt;

    // Refunded orders filter
    const refundedOrderWhere: any = {
      ...orderWhere,
      paymentStatus: "REFUNDED",
    };

    const isDaily = timeframe === "today" || timeframe === "this_week" || timeframe === "current_month" || timeframe === "custom";
    const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
    const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    // Execute ALL independent database queries in parallel to eliminate sequential network RTTs
    const [
      paidOrdersList,
      prevPaidOrdersList,
      refundedOrdersAggr,
      ordersStatusGroup,
      paymentGatewayGroup,
      cityGroup,
      totalUsers,
      newUsersInPeriod,
      prevUsersInPeriod,
      userGrowthBucketsRaw,
      coursesGroup,
      totalEnrollmentsCount,
      periodEnrollmentsCount,
      prevPeriodEnrollmentsCount,
      completedEnrollmentsCount,
      quizGroup,
      validCertificatesCount,
      periodCertificatesCount,
      prevPeriodCertificatesCount,
      lowStockProducts,
      unreadMessagesCount,
      paidOrderItems,
      crossSynergyRaw,
      topCoursesRaw,
      topInstructorsRaw,
      topProductsRaw,
      topCustomersGroup,
      visitorStatsRaw,
      bounceRaw,
      deviceRaw,
      chartOrdersRaw,
      chartVisitorsRaw,
    ] = await Promise.all([
      prisma.order.findMany({
        where: paidOrderWhere,
        select: {
          id: true,
          grandTotal: true,
          subtotal: true,
          discountAmount: true,
          totalCogs: true,
          historicalTax: true,
          historicalShippingFee: true,
          paymentGateway: true,
          userId: true,
        },
      }),
      prevDateFilter
        ? prisma.order.findMany({
            where: prevPaidOrderWhere,
            select: {
              grandTotal: true,
              subtotal: true,
              discountAmount: true,
              totalCogs: true,
              paymentGateway: true,
            },
          })
        : Promise.resolve([]),
      prisma.order.aggregate({
        _sum: { grandTotal: true },
        _count: { id: true },
        where: refundedOrderWhere,
      }),
      prisma.order.groupBy({
        by: ["status"],
        _count: { id: true },
        where: orderWhere,
      }),
      prisma.order.groupBy({
        by: ["paymentGateway"],
        _count: { id: true },
        where: paidOrderWhere,
      }),
      prisma.order.groupBy({
        by: ["city"],
        _sum: { grandTotal: true },
        _count: { id: true },
        where: paidOrderWhere,
      }),
      prisma.user.count({
        where: roleList?.length || city ? { role: roleList?.length ? { in: roleList } : undefined, city } : undefined,
      }),
      prisma.user.count({
        where: {
          createdAt: dateFilter,
          role: roleList?.length ? { in: roleList } : undefined,
          city,
        },
      }),
      prevDateFilter
        ? prisma.user.count({
            where: {
              createdAt: prevDateFilter,
              role: roleList?.length ? { in: roleList } : undefined,
              city,
            },
          })
        : Promise.resolve(0),
      prisma.$queryRaw(Prisma.sql`
        SELECT
          SUM(CASE WHEN createdAt >= ${todayStart} THEN 1 ELSE 0 END) as todayCount,
          SUM(CASE WHEN createdAt >= ${weekStart} THEN 1 ELSE 0 END) as weekCount,
          SUM(CASE WHEN createdAt >= ${monthStart} THEN 1 ELSE 0 END) as monthCount
        FROM users
      `) as Promise<any[]>,
      prisma.course.groupBy({
        by: ["isPublished"],
        _count: { id: true },
      }),
      prisma.courseEnrollment.count({ where: { status: "ACTIVE" } }),
      prisma.courseEnrollment.count({
        where: { status: "ACTIVE", createdAt: dateFilter },
      }),
      prevDateFilter
        ? prisma.courseEnrollment.count({
            where: { status: "ACTIVE", createdAt: prevDateFilter },
          })
        : Promise.resolve(0),
      prisma.courseCompletionRecord.count({ where: { isCompleted: true } }),
      prisma.quizSubmission.groupBy({
        by: ["isPassed"],
        _count: { id: true },
      }),
      prisma.issuedCertificate.count({ where: { status: "VALID" } }),
      prisma.issuedCertificate.count({
        where: { status: "VALID", createdAt: dateFilter },
      }),
      prevDateFilter
        ? prisma.issuedCertificate.count({ where: { status: "VALID", createdAt: prevDateFilter } })
        : Promise.resolve(0),
      prisma.product.findMany({
        where: { stock: { lte: 5 }, isArchived: false },
        select: { id: true, name: true, stock: true, image: true, price: true, category: { select: { name: true } } },
        take: 6,
      }),
      prisma.message.count({ where: { isRead: false } }),
      prisma.orderItem.findMany({
        where: { order: paidOrderWhere },
        select: {
          itemType: true,
          isOffer: true,
          quantity: true,
          historicalItemPrice: true,
        },
      }),
      prisma.$queryRaw(Prisma.sql`
        SELECT COUNT(DISTINCT e.userId) as crossUserCount,
               COALESCE(SUM(o.grandTotal), 0) as crossRevenue
        FROM lms_enrollments e
        JOIN orders o ON e.userId = o.userId
        WHERE (o.paymentStatus = 'PAID' OR o.paymentStatus = 'COMPLETED') AND o.status NOT IN ('CANCELLED', 'REFUNDED')
      `) as Promise<any[]>,
      prisma.$queryRaw(Prisma.sql`
        SELECT 
          c.id, c.title, c.price, c.thumbnail,
          COUNT(DISTINCT e.id) as enrollmentsCount,
          COALESCE(AVG(s.rating), 5.0) as avgRating,
          COALESCE(SUM(oi.quantity * oi.historicalItemPrice), 0) as revenue
        FROM lms_courses c
        LEFT JOIN lms_enrollments e ON c.id = e.courseId AND e.status = 'ACTIVE'
        LEFT JOIN lms_course_surveys s ON c.id = s.courseId AND s.moderationStatus = 'APPROVED'
        LEFT JOIN order_items oi ON c.id = oi.courseId
        LEFT JOIN orders o ON oi.orderId = o.id AND (o.paymentStatus = 'PAID' OR o.paymentStatus = 'COMPLETED') AND o.status NOT IN ('CANCELLED', 'REFUNDED')
        ${dateFilter ? Prisma.sql`AND o.createdAt >= ${startDate} AND o.createdAt <= ${endDate}` : Prisma.empty}
        GROUP BY c.id
        ORDER BY enrollmentsCount DESC, revenue DESC
        LIMIT 5
      `) as Promise<any[]>,
      prisma.$queryRaw(Prisma.sql`
        SELECT 
          u.id, u.name, u.email, u.avatar,
          COUNT(DISTINCT c.id) as coursesCount,
          COUNT(DISTINCT e.id) as totalStudents,
          COALESCE(SUM(oi.quantity * oi.historicalItemPrice), 0) as totalRevenue
        FROM users u
        JOIN lms_courses c ON u.id = c.instructorId
        LEFT JOIN lms_enrollments e ON c.id = e.courseId
        LEFT JOIN order_items oi ON c.id = oi.courseId
        LEFT JOIN orders o ON oi.orderId = o.id AND (o.paymentStatus = 'PAID' OR o.paymentStatus = 'COMPLETED') AND o.status NOT IN ('CANCELLED', 'REFUNDED')
        ${dateFilter ? Prisma.sql`AND o.createdAt >= ${startDate} AND o.createdAt <= ${endDate}` : Prisma.empty}
        GROUP BY u.id
        ORDER BY totalStudents DESC, totalRevenue DESC
        LIMIT 5
      `) as Promise<any[]>,
      prisma.$queryRaw(Prisma.sql`
        SELECT 
          p.id, p.name, p.image, p.price, p.stock,
          cat.name as categoryName,
          SUM(oi.quantity) as count,
          SUM(oi.quantity * oi.historicalItemPrice) as revenue
        FROM order_items oi
        JOIN orders o ON oi.orderId = o.id
        JOIN products p ON oi.productId = p.id
        LEFT JOIN categories cat ON p.categoryId = cat.id
        WHERE (o.paymentStatus = 'PAID' OR o.paymentStatus = 'COMPLETED') AND o.status NOT IN ('CANCELLED', 'REFUNDED')
        ${dateFilter ? Prisma.sql`AND o.createdAt >= ${startDate} AND o.createdAt <= ${endDate}` : Prisma.empty}
        GROUP BY p.id
        ORDER BY revenue DESC
        LIMIT 5
      `) as Promise<any[]>,
      prisma.order.groupBy({
        by: ["userId"],
        _sum: { grandTotal: true },
        _count: { id: true },
        where: paidOrderWhere,
        orderBy: { _sum: { grandTotal: "desc" } },
        take: 5,
      }),
      prisma.$queryRaw(Prisma.sql`
        SELECT 
          COUNT(DISTINCT sessionId) as totalVisitors,
          COUNT(id) as totalPageViews
        FROM analytics_events
        ${dateFilter ? Prisma.sql`WHERE createdAt >= ${startDate} AND createdAt <= ${endDate}` : Prisma.empty}
      `) as Promise<any[]>,
      prisma.$queryRaw(Prisma.sql`
        SELECT COUNT(*) as bounced
        FROM (
          SELECT sessionId
          FROM analytics_events
          ${dateFilter ? Prisma.sql`WHERE createdAt >= ${startDate} AND createdAt <= ${endDate}` : Prisma.empty}
          GROUP BY sessionId
          HAVING COUNT(id) = 1
        ) as single_sessions
      `) as Promise<any[]>,
      prisma.$queryRaw(Prisma.sql`
        SELECT deviceType, COUNT(DISTINCT sessionId) as count
        FROM analytics_events
        ${dateFilter ? Prisma.sql`WHERE createdAt >= ${startDate} AND createdAt <= ${endDate}` : Prisma.empty}
        GROUP BY deviceType
      `) as Promise<any[]>,
      prisma.$queryRaw(Prisma.sql`
        SELECT 
          ${isDaily ? Prisma.sql`DATE_FORMAT(o.createdAt, '%Y-%m-%d')` : Prisma.sql`DATE_FORMAT(o.createdAt, '%Y-%m')`} as dateLabel,
          SUM(o.grandTotal) as revenue,
          COUNT(o.id) as ordersCount
        FROM orders o
        WHERE (o.paymentStatus = 'PAID' OR o.paymentStatus = 'COMPLETED') AND o.status NOT IN ('CANCELLED', 'REFUNDED')
        ${dateFilter ? Prisma.sql`AND o.createdAt >= ${startDate} AND o.createdAt <= ${endDate}` : Prisma.empty}
        GROUP BY dateLabel
      `) as Promise<any[]>,
      prisma.$queryRaw(Prisma.sql`
        SELECT 
          ${isDaily ? Prisma.sql`DATE_FORMAT(createdAt, '%Y-%m-%d')` : Prisma.sql`DATE_FORMAT(createdAt, '%Y-%m')`} as dateLabel,
          COUNT(DISTINCT sessionId) as visitors
        FROM analytics_events
        ${dateFilter ? Prisma.sql`WHERE createdAt >= ${startDate} AND createdAt <= ${endDate}` : Prisma.empty}
        GROUP BY dateLabel
      `) as Promise<any[]>,
    ]);

    const usersTodayCount = Number(userGrowthBucketsRaw[0]?.todayCount || 0);
    const usersWeekCount = Number(userGrowthBucketsRaw[0]?.weekCount || 0);
    const usersMonthCount = Number(userGrowthBucketsRaw[0]?.monthCount || 0);
    const publishedCoursesCount = coursesGroup.find((c) => c.isPublished)?._count.id || 0;
    const totalCoursesCount = coursesGroup.reduce((sum, c) => sum + c._count.id, 0);
    const passedQuizSubmissionsCount = quizGroup.find((q) => q.isPassed)?._count.id || 0;
    const totalQuizSubmissionsCount = quizGroup.reduce((sum, q) => sum + q._count.id, 0);

    // Precise Financial Metrics Calculation
    let grossRevenue = 0;
    let subtotal = 0;
    let discountAmount = 0;
    let totalCogs = 0;
    let totalTax = 0;
    let totalShipping = 0;
    let estimatedGatewayFees = 0;

    for (const o of paidOrdersList) {
      grossRevenue += o.grandTotal || 0;
      subtotal += o.subtotal || 0;
      discountAmount += o.discountAmount || 0;
      totalCogs += o.totalCogs || 0;
      totalTax += o.historicalTax || 0;
      totalShipping += o.historicalShippingFee || 0;
      estimatedGatewayFees += calculateOrderGatewayFee(o.grandTotal || 0, o.paymentGateway || "PAYPAL");
    }

    grossRevenue = roundMoney(grossRevenue);
    subtotal = roundMoney(subtotal);
    discountAmount = roundMoney(discountAmount);
    totalCogs = roundMoney(totalCogs);
    totalTax = roundMoney(totalTax);
    totalShipping = roundMoney(totalShipping);
    estimatedGatewayFees = roundMoney(estimatedGatewayFees);

    const totalRefunds = roundMoney(refundedOrdersAggr._sum.grandTotal || 0);
    const refundedOrdersCount = refundedOrdersAggr._count.id || 0;

    const netProfit = roundMoney(subtotal - discountAmount - totalCogs - estimatedGatewayFees);
    const paidOrdersCount = paidOrdersList.length;

    let prevGrossRevenue = 0;
    let prevSubtotal = 0;
    let prevDiscountAmount = 0;
    let prevTotalCogs = 0;
    let prevGatewayFees = 0;

    for (const po of prevPaidOrdersList) {
      prevGrossRevenue += po.grandTotal || 0;
      prevSubtotal += po.subtotal || 0;
      prevDiscountAmount += po.discountAmount || 0;
      prevTotalCogs += po.totalCogs || 0;
      prevGatewayFees += calculateOrderGatewayFee(po.grandTotal || 0, po.paymentGateway || "PAYPAL");
    }

    prevGrossRevenue = roundMoney(prevGrossRevenue);
    prevSubtotal = roundMoney(prevSubtotal);
    prevDiscountAmount = roundMoney(prevDiscountAmount);
    prevTotalCogs = roundMoney(prevTotalCogs);
    prevGatewayFees = roundMoney(prevGatewayFees);
    const prevNetProfit = roundMoney(prevSubtotal - prevDiscountAmount - prevTotalCogs - prevGatewayFees);
    const prevPaidOrdersCount = prevPaidOrdersList.length;

    const revenueGrowth = prevGrossRevenue === 0 ? (grossRevenue > 0 ? 100 : 0) : ((grossRevenue - prevGrossRevenue) / prevGrossRevenue) * 100;
    const profitGrowth = prevNetProfit === 0 ? (netProfit > 0 ? 100 : 0) : ((netProfit - prevNetProfit) / prevNetProfit) * 100;
    const ordersGrowth = prevPaidOrdersCount === 0 ? (paidOrdersCount > 0 ? 100 : 0) : ((paidOrdersCount - prevPaidOrdersCount) / prevPaidOrdersCount) * 100;
    const enrollmentGrowth = prevPeriodEnrollmentsCount === 0 ? (periodEnrollmentsCount > 0 ? 100 : 0) : ((periodEnrollmentsCount - prevPeriodEnrollmentsCount) / prevPeriodEnrollmentsCount) * 100;
    const certificateGrowth = prevPeriodCertificatesCount === 0 ? (periodCertificatesCount > 0 ? 100 : 0) : ((periodCertificatesCount - prevPeriodCertificatesCount) / prevPeriodCertificatesCount) * 100;

    const averageOrderValue = paidOrdersCount > 0 ? roundMoney(grossRevenue / paidOrdersCount) : 0;

    // Paying Users Count & Platform Lifetime Value (LTV)
    const uniquePayingUserIds = new Set(paidOrdersList.map((o) => o.userId).filter(Boolean));
    const totalPayingUsers = Math.max(1, uniquePayingUserIds.size);
    const platformLTV = roundMoney(grossRevenue / totalPayingUsers);

    // Order Lifecycle Status Breakdown
    const statusBreakdown: Record<string, number> = {
      PENDING: 0,
      PROCESSING: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      COMPLETED: 0,
      CANCELED: 0,
      REFUNDED: 0,
    };
    let totalAllOrdersCount = 0;
    ordersStatusGroup.forEach((g) => {
      statusBreakdown[g.status] = g._count.id;
      totalAllOrdersCount += g._count.id;
    });

    // Dual-Engine Revenue Breakdown (LMS vs Store vs Offers)
    let lmsRevenue = 0;
    let lmsItemsSold = 0;
    let storeRevenue = 0;
    let storeItemsSold = 0;
    let offersRevenue = 0;
    let offersItemsSold = 0;

    paidOrderItems.forEach((item) => {
      const rev = roundMoney((item.quantity || 0) * (item.historicalItemPrice || 0));
      const cnt = item.quantity || 0;

      if (item.isOffer) {
        offersRevenue += rev;
        offersItemsSold += cnt;
      } else if (item.itemType === "COURSE") {
        lmsRevenue += rev;
        lmsItemsSold += cnt;
      } else {
        storeRevenue += rev;
        storeItemsSold += cnt;
      }
    });

    lmsRevenue = roundMoney(lmsRevenue);
    storeRevenue = roundMoney(storeRevenue);
    offersRevenue = roundMoney(offersRevenue);

    const totalSplitRevenue = Math.max(1, lmsRevenue + storeRevenue + offersRevenue);
    const engineShares = {
      lms: { revenue: lmsRevenue, itemsSold: lmsItemsSold, sharePercent: ((lmsRevenue / totalSplitRevenue) * 100).toFixed(1) },
      store: { revenue: storeRevenue, itemsSold: storeItemsSold, sharePercent: ((storeRevenue / totalSplitRevenue) * 100).toFixed(1) },
      offers: { revenue: offersRevenue, itemsSold: offersItemsSold, sharePercent: ((offersRevenue / totalSplitRevenue) * 100).toFixed(1) },
    };

    const crossUserCount = Number(crossSynergyRaw[0]?.crossUserCount || 0);
    const crossRevenue = roundMoney(Number(crossSynergyRaw[0]?.crossRevenue || 0));
    const crossAdoptionRate = totalPayingUsers > 0 ? ((crossUserCount / totalPayingUsers) * 100).toFixed(1) : "0.0";

    const topCourses = topCoursesRaw.map((c) => ({
      id: c.id,
      title: c.title,
      price: Number(c.price || 0),
      thumbnail: c.thumbnail,
      enrollmentsCount: Number(c.enrollmentsCount || 0),
      avgRating: Number(c.avgRating || 5).toFixed(1),
      revenue: roundMoney(Number(c.revenue || 0)),
    }));

    const topInstructors = topInstructorsRaw.map((i) => ({
      id: i.id,
      name: i.name,
      email: i.email,
      avatar: i.avatar,
      coursesCount: Number(i.coursesCount || 0),
      totalStudents: Number(i.totalStudents || 0),
      totalRevenue: roundMoney(Number(i.totalRevenue || 0)),
    }));

    const topSellingProducts = topProductsRaw.map((p) => ({
      id: p.id,
      name: p.name,
      image: p.image,
      price: Number(p.price || 0),
      stock: Number(p.stock || 0),
      categoryName: p.categoryName || "منتج عام",
      count: Number(p.count || 0),
      revenue: roundMoney(Number(p.revenue || 0)),
    }));

    // Top Customers Users (single indexed IN query)
    const customerIds = topCustomersGroup.map((g) => g.userId).filter(Boolean) as string[];
    const topCustomersUsers = customerIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: customerIds } },
          select: { id: true, name: true, email: true, avatar: true },
        })
      : [];

    const topCustomers = topCustomersGroup
      .filter((g) => g.userId)
      .map((g) => {
        const u = topCustomersUsers.find((x) => x.id === g.userId);
        return {
          id: g.userId,
          name: u?.name || "عميل بدون أسم",
          email: u?.email || "",
          avatar: u?.avatar,
          totalSpend: roundMoney(g._sum.grandTotal || 0),
          ordersCount: g._count.id,
        };
      });

    // Analytics Traffic Metrics
    const totalVisitors = Number(visitorStatsRaw[0]?.totalVisitors || 0);
    const totalPageViews = Number(visitorStatsRaw[0]?.totalPageViews || 0);
    const bouncedCount = Number(bounceRaw[0]?.bounced || 0);
    const averageBounceRate = totalVisitors > 0 ? ((bouncedCount / totalVisitors) * 100).toFixed(1) : "0.0";
    const cartConversionRate = totalVisitors > 0 ? ((paidOrdersCount / totalVisitors) * 100).toFixed(1) : "0.0";

    const deviceBreakdown = deviceRaw.map((d) => ({
      device: d.deviceType === "mobile" ? "جوال" : d.deviceType === "tablet" ? "أجهزة لوحية" : "أجهزة مكتبية",
      count: Number(d.count || 0),
    }));

    // City & Gateway Top Formats
    const topCities = cityGroup
      .map((c) => ({ name: c.city?.trim() || "غير محدد", revenue: roundMoney(c._sum.grandTotal || 0), ordersCount: c._count.id }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const paymentGatewaysBreakdown = paymentGatewayGroup.map((g) => ({
      name: g.paymentGateway === "PAYPAL" ? "باي بال (PayPal)" : g.paymentGateway === "CYBERSOURCE" ? "سايبر سورس" : "دفع مباشر",
      key: g.paymentGateway,
      count: g._count.id,
    }));

    // Time-Series Continuous Bucketing (Daily or Monthly)
    const timeSeriesMap = new Map<string, any>();
    let curr = new Date(startDate);
    curr.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    if (isDaily) {
      while (curr <= end) {
        const dateStr = curr.toISOString().split("T")[0];
        timeSeriesMap.set(dateStr, { name: dateStr, revenue: 0, lmsRevenue: 0, storeRevenue: 0, visitors: 0, orders: 0 });
        curr.setDate(curr.getDate() + 1);
      }
    } else {
      curr.setDate(1);
      while (curr <= end) {
        const monthStr = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, "0")}`;
        timeSeriesMap.set(monthStr, { name: monthStr, revenue: 0, lmsRevenue: 0, storeRevenue: 0, visitors: 0, orders: 0 });
        curr.setMonth(curr.getMonth() + 1);
      }
    }

    chartOrdersRaw.forEach((r) => {
      const label = r.dateLabel;
      const rev = roundMoney(Number(r.revenue || 0));
      const ords = Number(r.ordersCount || 0);

      if (timeSeriesMap.has(label)) {
        const item = timeSeriesMap.get(label);
        item.revenue = rev;
        item.orders = ords;
      } else {
        timeSeriesMap.set(label, {
          name: label,
          revenue: rev,
          lmsRevenue: 0,
          storeRevenue: 0,
          visitors: 0,
          orders: ords,
        });
      }
    });

    chartVisitorsRaw.forEach((r) => {
      const label = r.dateLabel;
      if (timeSeriesMap.has(label)) {
        timeSeriesMap.get(label).visitors = Number(r.visitors || 0);
      } else {
        timeSeriesMap.set(label, { name: label, revenue: 0, lmsRevenue: 0, storeRevenue: 0, visitors: Number(r.visitors || 0), orders: 0 });
      }
    });

    const timeSeries = Array.from(timeSeriesMap.values()).sort((a, b) => a.name.localeCompare(b.name));

    // Alerts Engine
    const alerts = [];
    if (statusBreakdown["PENDING"] > 0) {
      alerts.push({ type: "warning", text: `يوجد ${statusBreakdown["PENDING"]} طلب شراء معلق بانتظار التأكيد والمراجعة.` });
    }
    if (lowStockProducts.length > 0) {
      alerts.push({ type: "warning", text: `تنبيه المخزون: هناك ${lowStockProducts.length} منتجات في المتجر قرب النفاذ (أقل من 5 قطع).` });
    }
    if (unreadMessagesCount > 0) {
      alerts.push({ type: "info", text: `يوجد لديك ${unreadMessagesCount} رسائل واستفسارات جديدة في صندوق الوارد.` });
    }

    const courseCompletionRate = totalEnrollmentsCount > 0 ? ((completedEnrollmentsCount / totalEnrollmentsCount) * 100).toFixed(1) : "0.0";
    const quizPassRate = totalQuizSubmissionsCount > 0 ? ((passedQuizSubmissionsCount / totalQuizSubmissionsCount) * 100).toFixed(1) : "0.0";

    return {
      alerts,
      financial: {
        grossRevenue,
        netProfit,
        platformLTV,
        averageOrderValue,
        totalTax,
        totalShipping,
        discountAmount,
        totalCogs,
        totalRefunds,
        refundedOrdersCount,
        estimatedGatewayFees,
        revenueGrowth: revenueGrowth.toFixed(1),
        profitGrowth: profitGrowth.toFixed(1),
        ordersGrowth: ordersGrowth.toFixed(1),
      },
      engineShares,
      lms: {
        totalCoursesCount,
        publishedCoursesCount,
        totalEnrollmentsCount,
        periodEnrollmentsCount,
        enrollmentGrowth: enrollmentGrowth.toFixed(1),
        completedEnrollmentsCount,
        courseCompletionRate,
        quizPassRate,
        totalQuizSubmissionsCount,
        passedQuizSubmissionsCount,
        validCertificatesCount,
        periodCertificatesCount,
        certificateGrowth: certificateGrowth.toFixed(1),
        topCourses,
        topInstructors,
      },
      store: {
        totalAllOrdersCount,
        paidOrdersCount,
        statusBreakdown,
        topSellingProducts,
        lowStockProducts,
        topCities,
        paymentGatewaysBreakdown,
        cartConversionRate,
      },
      crossDomainSynergy: {
        crossUserCount,
        crossRevenue,
        crossAdoptionRate,
      },
      users: {
        totalUsers,
        newUsersInPeriod,
        growth: {
          today: usersTodayCount,
          week: usersWeekCount,
          month: usersMonthCount,
        },
        topCustomers,
      },
      traffic: {
        totalVisitors,
        totalPageViews,
        averageBounceRate,
        deviceBreakdown,
      },
      timeSeries,
    };
  }
}
