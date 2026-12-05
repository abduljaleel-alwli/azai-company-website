import prisma from "../models/prisma.js";
import { PaymentStatus } from "../../shared/types.js";
import { computeDateBoundaries } from "./analytics.js";
import { roundMoney } from "../../shared/currency.js";
import { Response } from "express";

export interface FinancialOverviewQuery {
  timeframe?: string;
  startDate?: string;
  endDate?: string;
  gateway?: string;
  search?: string;
  itemType?: string;
}

export interface FinancialTransactionsQuery extends FinancialOverviewQuery {
  paymentStatus?: string;
  page?: number;
  limit?: number;
}

// Gateway fee rates estimation engine
const GATEWAY_FEE_RATES: Record<string, { percent: number; fixed: number; nameAr: string }> = {
  PAYPAL: { percent: 0.034, fixed: 0.30, nameAr: "باي بال (PayPal)" },
  CYBERSOURCE: { percent: 0.025, fixed: 0.15, nameAr: "سايبرسورس / البنك العربي" },
  CREDIT_CARD: { percent: 0.025, fixed: 0.15, nameAr: "بطاقات الائتمان Direct" },
  COD: { percent: 0.0, fixed: 0.0, nameAr: "الدفع عند الاستلام (COD)" },
  MANUAL_BANK: { percent: 0.0, fixed: 0.0, nameAr: "حوالة بنكية مباشرة" },
};

export class FinancialService {
  /**
   * Comprehensive Real-Time Financial Overview & Analytics Engine
   */
  public static async getOverview(query: FinancialOverviewQuery) {
    const timeframe = query.timeframe || "current_month";
    const { startDate, endDate, prevStartDate, prevEndDate } = computeDateBoundaries(
      timeframe,
      query.startDate,
      query.endDate
    );

    const dateFilter = timeframe === "all" ? undefined : { gte: startDate, lte: endDate };
    const prevDateFilter = timeframe === "all" ? undefined : { gte: prevStartDate, lte: prevEndDate };

    // Build base filter conditions
    const baseWhere: any = {};
    if (dateFilter) {
      baseWhere.createdAt = dateFilter;
    }
    if (query.gateway) {
      baseWhere.paymentGateway = query.gateway;
    }
    if (query.search) {
      const q = query.search.trim();
      baseWhere.OR = [
        { orderNumber: { contains: q } },
        { user: { name: { contains: q } } },
        { user: { email: { contains: q } } },
        { guestName: { contains: q } },
        { guestEmail: { contains: q } },
      ];
    }
    if (query.itemType) {
      baseWhere.items = {
        some: {
          itemType: query.itemType,
        },
      };
    }

    // Previous period base filter
    const prevBaseWhere: any = { ...baseWhere };
    if (prevDateFilter) {
      prevBaseWhere.createdAt = prevDateFilter;
    } else {
      delete prevBaseWhere.createdAt;
    }

    // Completed & Paid orders filter
    const paidWhere = {
      ...baseWhere,
      paymentStatus: { in: [PaymentStatus.COMPLETED, "PAID"] },
      status: { notIn: ["CANCELLED", "REFUNDED"] },
    };

    const prevPaidWhere = {
      ...prevBaseWhere,
      paymentStatus: { in: [PaymentStatus.COMPLETED, "PAID"] },
      status: { notIn: ["CANCELLED", "REFUNDED"] },
    };

    // Refunded orders filter
    const refundedWhere = {
      ...baseWhere,
      paymentStatus: PaymentStatus.REFUNDED,
    };

    // Fetch Current & Previous Period Orders
    const [paidOrders, refundedOrders, prevPaidOrders, orderItemsData] = await Promise.all([
      prisma.order.findMany({
        where: paidWhere,
        include: {
          items: {
            include: {
              course: { select: { id: true, title: true } },
              product: { select: { id: true, name: true, category: { select: { name: true } } } },
            },
          },
        },
      }),
      prisma.order.findMany({
        where: refundedWhere,
        select: { grandTotal: true, id: true },
      }),
      prisma.order.findMany({
        where: prevPaidWhere,
        select: { grandTotal: true, subtotal: true, discountAmount: true, totalCogs: true, paymentGateway: true },
      }),
      prisma.orderItem.findMany({
        where: {
          order: paidWhere,
        },
        include: {
          course: { select: { id: true, title: true } },
          product: { select: { id: true, name: true, category: { select: { name: true } } } },
        },
      }),
    ]);

    // Financial Metrics Initialization
    let grossIncome = 0;
    let subtotal = 0;
    let totalTax = 0;
    let totalShipping = 0;
    let totalDiscountByCoupons = 0;
    let totalCogs = 0;
    let totalGatewayFees = 0;

    let specialOffersRevenue = 0;
    let specialOffersCount = 0;
    let regularRevenue = 0;
    let regularCount = 0;

    const couponBreakdown: Record<string, number> = {};
    const gatewayBreakdownMap: Record<
      string,
      { gatewayKey: string; label: string; revenue: number; orderCount: number; estimatedFees: number }
    > = {};

    const streams = {
      lmsCourses: { revenue: 0, orderCount: 0, itemsSold: 0 },
      digitalAssets: { revenue: 0, orderCount: 0, itemsSold: 0 },
      physicalGoods: { revenue: 0, orderCount: 0, itemsSold: 0 },
    };

    const courseLeaderboardMap: Record<string, { id: string; title: string; revenue: number; salesCount: number }> = {};
    const productLeaderboardMap: Record<string, { id: string; name: string; revenue: number; salesCount: number }> = {};
    const categoryBreakdownMap: Record<string, { name: string; revenue: number; itemsSold: number }> = {};

    // Process Paid Orders
    for (const order of paidOrders) {
      grossIncome += order.grandTotal;
      subtotal += order.subtotal;
      totalTax += order.historicalTax;
      totalShipping += order.historicalShippingFee;
      totalDiscountByCoupons += order.discountAmount;
      totalCogs += order.totalCogs;

      // Gateway breakdown & estimated fee calculation
      const gw = order.paymentGateway || "PAYPAL";
      const feeRule = GATEWAY_FEE_RATES[gw] || { percent: 0.025, fixed: 0, nameAr: gw };
      const estFee = order.grandTotal * feeRule.percent + (order.grandTotal > 0 ? feeRule.fixed : 0);
      totalGatewayFees += estFee;

      if (!gatewayBreakdownMap[gw]) {
        gatewayBreakdownMap[gw] = {
          gatewayKey: gw,
          label: feeRule.nameAr,
          revenue: 0,
          orderCount: 0,
          estimatedFees: 0,
        };
      }
      gatewayBreakdownMap[gw].revenue += order.grandTotal;
      gatewayBreakdownMap[gw].orderCount += 1;
      gatewayBreakdownMap[gw].estimatedFees += estFee;

      // Coupon breakdown
      if (order.couponCode) {
        couponBreakdown[order.couponCode] = (couponBreakdown[order.couponCode] || 0) + order.discountAmount;
      }
    }

    // Process Line Items for Streams, Categories, and Leaderboards
    for (const item of orderItemsData) {
      const itemRevenue = item.quantity * item.historicalItemPrice;

      if (item.isOffer) {
        specialOffersRevenue += itemRevenue;
        specialOffersCount += item.quantity;
      } else {
        regularRevenue += itemRevenue;
        regularCount += item.quantity;
      }

      // Stream Classification: COURSE vs PRODUCT (Digital or Physical)
      if (item.itemType === "COURSE" || item.courseId) {
        streams.lmsCourses.revenue += itemRevenue;
        streams.lmsCourses.itemsSold += item.quantity;

        if (item.course) {
          const cId = item.course.id;
          if (!courseLeaderboardMap[cId]) {
            courseLeaderboardMap[cId] = {
              id: cId,
              title: item.course.title,
              revenue: 0,
              salesCount: 0,
            };
          }
          courseLeaderboardMap[cId].revenue += itemRevenue;
          courseLeaderboardMap[cId].salesCount += item.quantity;

          const catName = "دورات تعليمية العامة";
          if (!categoryBreakdownMap[catName]) {
            categoryBreakdownMap[catName] = { name: catName, revenue: 0, itemsSold: 0 };
          }
          categoryBreakdownMap[catName].revenue += itemRevenue;
          categoryBreakdownMap[catName].itemsSold += item.quantity;
        }
      } else {
        // Product (Check if digital or physical)
        streams.physicalGoods.revenue += itemRevenue;
        streams.physicalGoods.itemsSold += item.quantity;

        if (item.product) {
          const pId = item.product.id;
          if (!productLeaderboardMap[pId]) {
            productLeaderboardMap[pId] = {
              id: pId,
              name: item.product.name,
              revenue: 0,
              salesCount: 0,
            };
          }
          productLeaderboardMap[pId].revenue += itemRevenue;
          productLeaderboardMap[pId].salesCount += item.quantity;

          const catName = item.product.category?.name || "منتجات ومستلزمات عامة";
          if (!categoryBreakdownMap[catName]) {
            categoryBreakdownMap[catName] = { name: catName, revenue: 0, itemsSold: 0 };
          }
          categoryBreakdownMap[catName].revenue += itemRevenue;
          categoryBreakdownMap[catName].itemsSold += item.quantity;
        }
      }
    }

    // Process Refunds
    let totalRefunds = 0;
    for (const ro of refundedOrders) {
      totalRefunds += ro.grandTotal;
    }

    grossIncome = roundMoney(grossIncome);
    subtotal = roundMoney(subtotal);
    totalDiscountByCoupons = roundMoney(totalDiscountByCoupons);
    totalCogs = roundMoney(totalCogs);
    totalGatewayFees = roundMoney(totalGatewayFees);
    totalRefunds = roundMoney(totalRefunds);

    const paidOrdersCount = paidOrders.length;
    const refundedOrdersCount = refundedOrders.length;
    const averageOrderValue = paidOrdersCount > 0 ? roundMoney(grossIncome / paidOrdersCount) : 0;
    const netIncome = roundMoney(subtotal - totalDiscountByCoupons - totalCogs - totalGatewayFees);

    // Growth Comparison Calculations
    let prevGrossIncome = 0;
    let prevSubtotal = 0;
    let prevDiscounts = 0;
    let prevCogs = 0;
    let prevGatewayFees = 0;

    for (const po of prevPaidOrders) {
      prevGrossIncome += po.grandTotal;
      prevSubtotal += po.subtotal;
      prevDiscounts += po.discountAmount;
      prevCogs += po.totalCogs;
      const rate = GATEWAY_FEE_RATES[po.paymentGateway] || { percent: 0.025, fixed: 0.15 };
      prevGatewayFees += (po.grandTotal * rate.percent) + rate.fixed;
    }

    prevGrossIncome = roundMoney(prevGrossIncome);
    prevSubtotal = roundMoney(prevSubtotal);
    prevDiscounts = roundMoney(prevDiscounts);
    prevCogs = roundMoney(prevCogs);
    prevGatewayFees = roundMoney(prevGatewayFees);

    const prevNetIncome = roundMoney(prevSubtotal - prevDiscounts - prevCogs - prevGatewayFees);
    const prevOrdersCount = prevPaidOrders.length;

    const grossRevenueGrowth =
      prevGrossIncome === 0 ? (grossIncome > 0 ? 100 : 0) : ((grossIncome - prevGrossIncome) / prevGrossIncome) * 100;
    const netProfitGrowth =
      prevNetIncome === 0 ? (netIncome > 0 ? 100 : 0) : ((netIncome - prevNetIncome) / prevNetIncome) * 100;
    const ordersCountGrowth =
      prevOrdersCount === 0 ? (paidOrdersCount > 0 ? 100 : 0) : ((paidOrdersCount - prevOrdersCount) / prevOrdersCount) * 100;

    // Time-Series Trend Charts Generator
    const timeSeries = FinancialService.generateTimeSeriesData(paidOrders, startDate, endDate);

    // Leaderboards Sorting
    const topCourses = Object.values(courseLeaderboardMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const topProducts = Object.values(productLeaderboardMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const categoryBreakdown = Object.values(categoryBreakdownMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    return {
      metrics: {
        grossIncome,
        netIncome,
        subtotal,
        totalTax,
        totalShipping,
        totalDiscountByCoupons,
        totalCogs,
        totalGatewayFees,
        totalRefunds,
        paidOrdersCount,
        refundedOrdersCount,
        averageOrderValue,
        couponBreakdown,
        specialOffersBreakdown: { revenue: specialOffersRevenue, itemsCount: specialOffersCount },
        regularItemsBreakdown: { revenue: regularRevenue, itemsCount: regularCount },
      },
      streams,
      gateways: Object.values(gatewayBreakdownMap),
      topCourses,
      topProducts,
      categoryBreakdown,
      growth: {
        grossRevenueGrowth: parseFloat(grossRevenueGrowth.toFixed(1)),
        netProfitGrowth: parseFloat(netProfitGrowth.toFixed(1)),
        ordersCountGrowth: parseFloat(ordersCountGrowth.toFixed(1)),
      },
      timeSeries,
    };
  }

  /**
   * Time-Series Bucketing Engine for Visualizing Trends
   */
  private static generateTimeSeriesData(orders: any[], startDate: Date, endDate: Date) {
    const timeSeriesMap: Record<string, { date: string; revenue: number; subtotal: number; ordersCount: number }> = {};

    const diffDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24));

    // Generate buckets (Daily or Monthly)
    const current = new Date(startDate);
    while (current <= endDate) {
      let key = "";
      if (diffDays <= 31) {
        key = current.toISOString().split("T")[0]; // YYYY-MM-DD
      } else {
        key = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`; // YYYY-MM
      }

      if (!timeSeriesMap[key]) {
        timeSeriesMap[key] = { date: key, revenue: 0, subtotal: 0, ordersCount: 0 };
      }

      if (diffDays <= 31) {
        current.setDate(current.getDate() + 1);
      } else {
        current.setMonth(current.getMonth() + 1);
      }
    }

    // Populate order amounts into buckets
    for (const o of orders) {
      const oDate = new Date(o.createdAt);
      let key = "";
      if (diffDays <= 31) {
        key = oDate.toISOString().split("T")[0];
      } else {
        key = `${oDate.getFullYear()}-${String(oDate.getMonth() + 1).padStart(2, "0")}`;
      }

      if (timeSeriesMap[key]) {
        timeSeriesMap[key].revenue += o.grandTotal;
        timeSeriesMap[key].subtotal += o.subtotal;
        timeSeriesMap[key].ordersCount += 1;
      }
    }

    return Object.values(timeSeriesMap);
  }

  /**
   * Paginated Ledger Querying
   */
  public static async getTransactions(query: FinancialTransactionsQuery) {
    const timeframe = query.timeframe || "current_month";
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const { startDate, endDate } = computeDateBoundaries(timeframe, query.startDate, query.endDate);
    const dateFilter = timeframe === "all" ? undefined : { gte: startDate, lte: endDate };

    const where: any = {};
    if (dateFilter) where.createdAt = dateFilter;
    if (query.gateway) where.paymentGateway = query.gateway;
    if (query.paymentStatus) {
      where.paymentStatus = query.paymentStatus;
    } else {
      where.paymentStatus = { in: [PaymentStatus.COMPLETED, "PAID", PaymentStatus.REFUNDED] };
    }

    if (query.search) {
      const q = query.search.trim();
      where.OR = [
        { orderNumber: { contains: q } },
        { user: { name: { contains: q } } },
        { user: { email: { contains: q } } },
        { guestName: { contains: q } },
        { guestEmail: { contains: q } },
      ];
    }

    if (query.itemType) {
      where.items = {
        some: {
          itemType: query.itemType,
        },
      };
    }

    const [total, transactions] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        select: {
          id: true,
          orderNumber: true,
          createdAt: true,
          paymentGateway: true,
          paymentStatus: true,
          grandTotal: true,
          subtotal: true,
          discountAmount: true,
          historicalTax: true,
          historicalShippingFee: true,
          currency: true,
          user: { select: { id: true, name: true, email: true } },
          guestName: true,
          guestEmail: true,
          items: {
            select: {
              id: true,
              itemType: true,
              quantity: true,
              historicalItemPrice: true,
              course: { select: { id: true, title: true } },
              product: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return {
      data: transactions,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Memory-Optimized Streaming CSV Exporter to handle high volume records without memory leaks
   */
  public static async streamCsvExport(res: Response, query: FinancialOverviewQuery) {
    const timeframe = query.timeframe || "current_month";
    const { startDate, endDate } = computeDateBoundaries(timeframe, query.startDate, query.endDate);
    const dateFilter = timeframe === "all" ? undefined : { gte: startDate, lte: endDate };

    const where: any = {};
    if (dateFilter) where.createdAt = dateFilter;
    if (query.gateway) where.paymentGateway = query.gateway;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="financial_intelligence_report_${timeframe}_${Date.now()}.csv"`
    );

    // Write UTF-8 BOM for Arabic text compatibility in Microsoft Excel
    res.write("\uFEFF");

    // CSV Header Line
    const headers = [
      "رقم الطلب (Order #)",
      "التاريخ والوقت (Date)",
      "اسم العميل (Customer)",
      "البريد الإلكتروني (Email)",
      "إجمالي الفاتورة (Gross Total)",
      "المجموع الفرعي (Subtotal)",
      "التكلفة COGS",
      "ضريبة القيمة المضافة (Tax)",
      "رسوم التوصيل (Shipping)",
      "خصم الكوبون (Discount)",
      "كود الكوبون (Coupon Code)",
      "بوابة الدفع (Gateway)",
      "حالة الدفع (Status)",
    ];
    res.write(headers.map((h) => `"${h}"`).join(",") + "\n");

    const batchSize = 100;
    let skip = 0;
    let hasMore = true;

    while (hasMore) {
      const orders = await prisma.order.findMany({
        where,
        select: {
          orderNumber: true,
          createdAt: true,
          grandTotal: true,
          subtotal: true,
          totalCogs: true,
          historicalTax: true,
          historicalShippingFee: true,
          discountAmount: true,
          couponCode: true,
          paymentGateway: true,
          paymentStatus: true,
          user: { select: { name: true, email: true } },
          guestName: true,
          guestEmail: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: batchSize,
      });

      if (orders.length === 0) {
        hasMore = false;
        break;
      }

      for (const o of orders) {
        const customerName = o.user?.name || o.guestName || "عميل زائر";
        const customerEmail = o.user?.email || o.guestEmail || "غير محدد";

        const row = [
          o.orderNumber || "N/A",
          new Date(o.createdAt).toISOString(),
          customerName.replace(/"/g, '""'),
          customerEmail,
          o.grandTotal,
          o.subtotal,
          o.totalCogs,
          o.historicalTax,
          o.historicalShippingFee,
          o.discountAmount,
          o.couponCode || "بدون",
          o.paymentGateway,
          o.paymentStatus,
        ];

        res.write(row.map((val) => `"${val}"`).join(",") + "\n");
      }

      skip += batchSize;
      if (orders.length < batchSize) {
        hasMore = false;
      }
    }

    res.end();
  }
}
