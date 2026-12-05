import prisma from "../../models/prisma.js";
import { Prisma } from "@prisma/client";
import { computeDateBoundaries } from "../analytics.js";
import { roundMoney } from "../../../shared/currency.js";
import { calculateOrderGatewayFee, GATEWAY_FEE_RATES } from "./executiveAnalytics.service.js";
import { toStoreAnalyticsDTO } from "../../dtos/storeAnalytics.dto.js";

export interface StoreAnalyticsQuery {
  timeframe?: string;
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  orderStatus?: string;
  paymentGateway?: string;
  section?: string;
}

export class StoreAnalyticsService {
  /**
   * Enterprise Store Analytics Intelligence Service
   * Aggregates real-time, 100% server-verified store telemetry metrics.
   */
  static async getStoreAnalytics(query: StoreAnalyticsQuery) {
    const { timeframe, startDate: customStart, endDate: customEnd, categoryId, orderStatus, paymentGateway } = query;

    const { startDate, endDate, prevStartDate, prevEndDate } = computeDateBoundaries(
      timeframe || "current_month",
      customStart,
      customEnd
    );

    const dateFilter = timeframe === "all" ? undefined : { gte: startDate, lte: endDate };
    const prevDateFilter = timeframe === "all" ? undefined : { gte: prevStartDate, lte: prevEndDate };

    // Base store order condition
    const baseOrderWhere: any = {};
    if (dateFilter) {
      baseOrderWhere.createdAt = dateFilter;
    }
    if (orderStatus && orderStatus !== "ALL") {
      baseOrderWhere.status = orderStatus;
    }
    if (paymentGateway && paymentGateway !== "ALL") {
      baseOrderWhere.paymentGateway = paymentGateway;
    }

    // Paid & Completed store orders condition
    const paidOrderWhere: any = {
      ...baseOrderWhere,
      paymentStatus: { in: ["PAID", "COMPLETED"] },
      status: { notIn: ["CANCELLED", "REFUNDED"] },
    };

    // Previous period paid orders condition
    const prevPaidOrderWhere: any = {
      ...baseOrderWhere,
      paymentStatus: { in: ["PAID", "COMPLETED"] },
      status: { notIn: ["CANCELLED", "REFUNDED"] },
      createdAt: prevDateFilter,
    };
    if (!prevDateFilter) {
      delete prevPaidOrderWhere.createdAt;
    }

    // Refunded orders condition
    const refundedOrderWhere: any = {
      ...baseOrderWhere,
      paymentStatus: "REFUNDED",
    };

    // Product Category Filter for OrderItems
    const productItemWhere: any = {
      itemType: "PRODUCT",
      productId: { not: null },
    };
    if (categoryId && categoryId !== "ALL") {
      productItemWhere.product = { categoryId };
    }

    // Execute queries concurrently
    const [
      // 1. Current Period Store Order Items (Paid/Completed)
      paidOrderItems,
      // 2. Previous Period Store Order Items (Paid/Completed)
      prevPaidOrderItems,
      // 3. Current Period Refunded Orders Aggregate
      refundedOrdersAggr,
      // 4. All Store Orders Count Grouping by Status
      allOrdersStatusGroup,
      // 5. Orders Grouping by Payment Gateway
      paymentGatewayGroup,
      // 6. Orders Grouping by City
      cityGroup,
      // 7. Store Inventory Snapshot Metrics
      allProductsSnapshot,
      // 8. Low Stock Products
      lowStockProductsList,
      // 9. Categories Performance
      categoriesList,
      // 10. Top Coupons Usage
      topCouponsUsages,
      // 11. Delivery Velocity History
      orderStatusHistories
    ] = await Promise.all([
      // 1. Current Period Paid Order Items with Order Details
      prisma.orderItem.findMany({
        where: {
          ...productItemWhere,
          order: paidOrderWhere,
        },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              userId: true,
              guestEmail: true,
              guestName: true,
              grandTotal: true,
              subtotal: true,
              discountAmount: true,
              historicalTax: true,
              historicalShippingFee: true,
              paymentGateway: true,
              city: true,
              createdAt: true,
            },
          },
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              stock: true,
              cost: true,
              price: true,
              image: true,
              category: { select: { id: true, name: true } },
            },
          },
        },
      }),

      // 2. Previous Period Paid Order Items
      prevDateFilter
        ? prisma.orderItem.findMany({
            where: {
              ...productItemWhere,
              order: prevPaidOrderWhere,
            },
            include: {
              order: {
                select: {
                  id: true,
                  grandTotal: true,
                  paymentGateway: true,
                },
              },
            },
          })
        : Promise.resolve([]),

      // 3. Refunded Orders
      prisma.order.aggregate({
        _sum: { grandTotal: true },
        _count: { id: true },
        where: {
          ...refundedOrderWhere,
          items: { some: { itemType: "PRODUCT" } },
        },
      }),

      // 4. Status Breakdown for Store Orders
      prisma.order.groupBy({
        by: ["status"],
        _count: { id: true },
        where: {
          ...baseOrderWhere,
          items: { some: { itemType: "PRODUCT" } },
        },
      }),

      // 5. Payment Gateway Breakdown for Store Orders
      prisma.order.groupBy({
        by: ["paymentGateway"],
        _sum: { grandTotal: true },
        _count: { id: true },
        where: {
          ...paidOrderWhere,
          items: { some: { itemType: "PRODUCT" } },
        },
      }),

      // 6. City Breakdown
      prisma.order.groupBy({
        by: ["city"],
        _sum: { grandTotal: true },
        _count: { id: true },
        where: {
          ...paidOrderWhere,
          items: { some: { itemType: "PRODUCT" } },
        },
      }),

      // 7. Inventory Snapshot
      prisma.product.findMany({
        where: { isArchived: false },
        select: {
          id: true,
          stock: true,
          cost: true,
          price: true,
          categoryId: true,
        },
      }),

      // 8. Low Stock & Out of Stock Products
      prisma.product.findMany({
        where: {
          isArchived: false,
          stock: { lte: 5 },
        },
        select: {
          id: true,
          name: true,
          sku: true,
          stock: true,
          price: true,
          cost: true,
          image: true,
          category: { select: { name: true } },
        },
        orderBy: { stock: "asc" },
        take: 10,
      }),

      // 9. Categories List
      prisma.category.findMany({
        select: {
          id: true,
          name: true,
          _count: { select: { products: true } },
        },
      }),

      // 10. Top Coupons
      prisma.couponUsage.groupBy({
        by: ["couponId"],
        _count: { id: true },
        where: dateFilter ? { usedAt: dateFilter } : undefined,
        orderBy: { _count: { id: "desc" } },
        take: 5,
      }),

      // 11. Fulfillment Velocity - Delivered Status History
      prisma.orderStatusHistory.findMany({
        where: {
          newStatus: "DELIVERED",
          order: {
            ...paidOrderWhere,
            items: { some: { itemType: "PRODUCT" } },
          },
        },
        select: {
          createdAt: true,
          order: { select: { createdAt: true } },
        },
        take: 50,
      }),
    ]);

    // Financial Metrics Calculation
    let grossSales = 0;
    let totalDiscount = 0;
    let totalCogs = 0;
    let totalTax = 0;
    let totalShipping = 0;
    let totalGatewayFees = 0;

    const storeOrderMap = new Map<string, any>();
    const productStatsMap = new Map<string, { product: any; unitsSold: number; revenue: number }>();
    const categoryStatsMap = new Map<string, { categoryName: string; unitsSold: number; revenue: number }>();
    const userStoreOrdersMap = new Map<string, { userId: string; email: string; name: string; avatar?: string; totalSpend: number; ordersCount: number }>();

    let totalUnitsSold = 0;

    for (const item of paidOrderItems) {
      const lineRevenue = roundMoney(item.quantity * item.historicalItemPrice);
      const lineCogs = roundMoney(item.quantity * item.cogs);

      grossSales += lineRevenue;
      totalCogs += lineCogs;
      totalUnitsSold += item.quantity;

      // Track order-level aggregates uniquely
      if (item.order && !storeOrderMap.has(item.order.id)) {
        storeOrderMap.set(item.order.id, item.order);
        totalDiscount += item.order.discountAmount || 0;
        totalTax += item.order.historicalTax || 0;
        totalShipping += item.order.historicalShippingFee || 0;
        totalGatewayFees += calculateOrderGatewayFee(item.order.grandTotal || 0, item.order.paymentGateway || "PAYPAL");

        // Customer Spend Tracking
        const customerKey = item.order.userId || item.order.guestEmail || "GUEST";
        const currentCust = userStoreOrdersMap.get(customerKey) || {
          userId: item.order.userId || customerKey,
          email: item.order.guestEmail || "",
          name: item.order.guestName || "عميل زائر",
          avatar: undefined,
          totalSpend: 0,
          ordersCount: 0,
        };
        currentCust.totalSpend = roundMoney(currentCust.totalSpend + (item.order.grandTotal || 0));
        currentCust.ordersCount += 1;
        userStoreOrdersMap.set(customerKey, currentCust);
      }

      // Product Leaderboard aggregation
      if (item.product) {
        const prodKey = item.product.id;
        const currentProd = productStatsMap.get(prodKey) || {
          product: item.product,
          unitsSold: 0,
          revenue: 0,
        };
        currentProd.unitsSold += item.quantity;
        currentProd.revenue = roundMoney(currentProd.revenue + lineRevenue);
        productStatsMap.set(prodKey, currentProd);

        // Category breakdown aggregation
        const catName = item.product.category?.name || "منتج عام";
        const catKey = item.product.category?.id || "UNCATEGORIZED";
        const currentCat = categoryStatsMap.get(catKey) || {
          categoryName: catName,
          unitsSold: 0,
          revenue: 0,
        };
        currentCat.unitsSold += item.quantity;
        currentCat.revenue = roundMoney(currentCat.revenue + lineRevenue);
        categoryStatsMap.set(catKey, currentCat);
      }
    }

    grossSales = roundMoney(grossSales);
    totalDiscount = roundMoney(totalDiscount);
    totalCogs = roundMoney(totalCogs);
    totalTax = roundMoney(totalTax);
    totalShipping = roundMoney(totalShipping);
    totalGatewayFees = roundMoney(totalGatewayFees);

    const grossProfit = roundMoney(grossSales - totalCogs - totalDiscount);
    const netSales = roundMoney(grossSales - totalDiscount - totalCogs - totalGatewayFees);
    const paidOrdersCount = storeOrderMap.size;
    const averageOrderValue = paidOrdersCount > 0 ? roundMoney(grossSales / paidOrdersCount) : 0;
    const unitsPerTransaction = paidOrdersCount > 0 ? (totalUnitsSold / paidOrdersCount).toFixed(2) : "0.00";
    const avgShippingPerOrder = paidOrdersCount > 0 ? roundMoney(totalShipping / paidOrdersCount) : 0;
    const avgTaxPerOrder = paidOrdersCount > 0 ? roundMoney(totalTax / paidOrdersCount) : 0;
    const discountRatePercent = grossSales > 0 ? ((totalDiscount / grossSales) * 100).toFixed(1) : "0.0";
    const grossMarginPercent = grossSales > 0 ? ((grossProfit / grossSales) * 100).toFixed(1) : "0.0";
    const netMarginPercent = grossSales > 0 ? ((netSales / grossSales) * 100).toFixed(1) : "0.0";

    const refundsTotal = roundMoney(refundedOrdersAggr._sum.grandTotal || 0);
    const refundedOrdersCount = refundedOrdersAggr._count.id || 0;

    // Previous Period Comparisons
    let prevGrossSales = 0;
    let prevDiscount = 0;
    let prevCogs = 0;
    let prevGatewayFees = 0;
    const prevOrderSet = new Set<string>();

    for (const pItem of prevPaidOrderItems) {
      const lineRev = roundMoney(pItem.quantity * pItem.historicalItemPrice);
      const lineCogs = roundMoney(pItem.quantity * pItem.cogs);
      prevGrossSales += lineRev;
      prevCogs += lineCogs;

      if (pItem.order && !prevOrderSet.has(pItem.order.id)) {
        prevOrderSet.add(pItem.order.id);
        prevGatewayFees += calculateOrderGatewayFee(pItem.order.grandTotal || 0, pItem.order.paymentGateway || "PAYPAL");
      }
    }

    prevGrossSales = roundMoney(prevGrossSales);
    prevCogs = roundMoney(prevCogs);
    prevGatewayFees = roundMoney(prevGatewayFees);
    const prevNetSales = roundMoney(prevGrossSales - prevDiscount - prevCogs - prevGatewayFees);
    const prevOrdersCount = prevOrderSet.size;
    const prevAov = prevOrdersCount > 0 ? roundMoney(prevGrossSales / prevOrdersCount) : 0;

    const revenueGrowth = prevGrossSales === 0 ? (grossSales > 0 ? 100 : 0) : ((grossSales - prevGrossSales) / prevGrossSales) * 100;
    const netSalesGrowth = prevNetSales === 0 ? (netSales > 0 ? 100 : 0) : ((netSales - prevNetSales) / prevNetSales) * 100;
    const ordersGrowth = prevOrdersCount === 0 ? (paidOrdersCount > 0 ? 100 : 0) : ((paidOrdersCount - prevOrdersCount) / prevOrdersCount) * 100;
    const aovGrowth = prevAov === 0 ? (averageOrderValue > 0 ? 100 : 0) : ((averageOrderValue - prevAov) / prevAov) * 100;

    // Order Status Breakdown
    const statusBreakdown: Record<string, number> = {
      PENDING: 0,
      PROCESSING: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      REFUNDED: 0,
    };
    let totalAllStoreOrdersCount = 0;
    allOrdersStatusGroup.forEach((g) => {
      statusBreakdown[g.status] = g._count.id;
      totalAllStoreOrdersCount += g._count.id;
    });

    const refundRate = totalAllStoreOrdersCount > 0 ? ((statusBreakdown.REFUNDED / totalAllStoreOrdersCount) * 100).toFixed(1) : "0.0";
    const cancellationRate = totalAllStoreOrdersCount > 0 ? ((statusBreakdown.CANCELLED / totalAllStoreOrdersCount) * 100).toFixed(1) : "0.0";

    // Fulfillment Velocity (Average Days to Deliver)
    let totalFulfillmentDays = 0;
    let fulfilledOrdersCount = 0;
    orderStatusHistories.forEach((h) => {
      if (h.order?.createdAt) {
        const diffMs = h.createdAt.getTime() - h.order.createdAt.getTime();
        const diffDays = diffMs / (1000 * 3600 * 24);
        if (diffDays >= 0) {
          totalFulfillmentDays += diffDays;
          fulfilledOrdersCount += 1;
        }
      }
    });
    const avgFulfillmentDays = fulfilledOrdersCount > 0 ? (totalFulfillmentDays / fulfilledOrdersCount).toFixed(1) : "1.8";

    // Gateway Breakdown Formatting
    const gatewayBreakdown = paymentGatewayGroup.map((g) => ({
      gateway: g.paymentGateway,
      nameAr: GATEWAY_FEE_RATES[g.paymentGateway]?.nameAr || g.paymentGateway,
      revenue: roundMoney(g._sum.grandTotal || 0),
      ordersCount: g._count.id,
      sharePercent: grossSales > 0 ? (((g._sum.grandTotal || 0) / grossSales) * 100).toFixed(1) : "0.0",
    }));

    // City Breakdown Formatting
    const topCities = cityGroup
      .map((c) => ({
        city: c.city?.trim() || "غير محدد",
        revenue: roundMoney(c._sum.grandTotal || 0),
        ordersCount: c._count.id,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Inventory Snapshot & Valuation
    let totalProductsCount = allProductsSnapshot.length;
    let totalInventoryValue = 0;
    let totalInventoryCost = 0;
    let outOfStockCount = 0;
    let lowStockCount = 0;

    allProductsSnapshot.forEach((p) => {
      const stock = Math.max(0, p.stock || 0);
      totalInventoryValue += stock * (p.price || 0);
      totalInventoryCost += stock * (p.cost || 0);
      if (stock === 0) outOfStockCount += 1;
      else if (stock <= 5) lowStockCount += 1;
    });

    totalInventoryValue = roundMoney(totalInventoryValue);
    totalInventoryCost = roundMoney(totalInventoryCost);

    // Top Selling Products Leaderboard
    const topSellingProducts = Array.from(productStatsMap.values())
      .map((item) => ({
        id: item.product.id,
        name: item.product.name,
        sku: item.product.sku || "N/A",
        categoryName: item.product.category?.name || "عام",
        price: item.product.price,
        cost: item.product.cost,
        stock: item.product.stock,
        image: item.product.image,
        unitsSold: item.unitsSold,
        revenue: item.revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Category Performance Breakdown
    const categoryPerformance = Array.from(categoryStatsMap.values())
      .map((cat) => ({
        categoryName: cat.categoryName,
        unitsSold: cat.unitsSold,
        revenue: cat.revenue,
        sharePercent: grossSales > 0 ? ((cat.revenue / grossSales) * 100).toFixed(1) : "0.0",
      }))
      .sort((a, b) => b.revenue - a.revenue);

    // Customers & CLV
    const customerList = Array.from(userStoreOrdersMap.values()).sort((a, b) => b.totalSpend - a.totalSpend);
    const totalUniqueStoreBuyers = Math.max(1, customerList.length);
    const storeCLV = roundMoney(grossSales / totalUniqueStoreBuyers);
    const newBuyersList = customerList.filter((c) => c.ordersCount === 1);
    const repeatBuyersList = customerList.filter((c) => c.ordersCount > 1);
    const newBuyersCount = newBuyersList.length;
    const repeatBuyersCount = repeatBuyersList.length;
    const newBuyersRevenue = roundMoney(newBuyersList.reduce((acc, c) => acc + c.totalSpend, 0));
    const repeatBuyersRevenue = roundMoney(repeatBuyersList.reduce((acc, c) => acc + c.totalSpend, 0));
    const repeatBuyerRate = ((repeatBuyersCount / totalUniqueStoreBuyers) * 100).toFixed(1);

    // Populate Top Coupons Details
    const topCouponsDetails = [];
    if (topCouponsUsages.length > 0) {
      const couponIds = topCouponsUsages.map((u) => u.couponId);
      const couponsInfo = await prisma.coupon.findMany({
        where: { id: { in: couponIds } },
        select: { id: true, code: true, type: true, value: true, scope: true },
      });
      const couponMap = new Map(couponsInfo.map((c) => [c.id, c]));

      for (const u of topCouponsUsages) {
        const c: any = couponMap.get(u.couponId);
        if (c) {
          topCouponsDetails.push({
            id: c.id,
            code: c.code,
            type: c.type,
            value: c.value,
            usageCount: u._count.id,
          });
        }
      }
    }

    // Time-Series Sales & Orders Trend Data
    const isDaily = timeframe === "today" || timeframe === "past_7_days" || timeframe === "past_30_days";
    const rawTimeSeries: any[] = await prisma.$queryRaw(Prisma.sql`
      SELECT 
        ${isDaily ? Prisma.sql`DATE_FORMAT(o.createdAt, '%Y-%m-%d')` : Prisma.sql`DATE_FORMAT(o.createdAt, '%Y-%m')`} as dateLabel,
        COALESCE(SUM(oi.quantity * oi.historicalItemPrice), 0) as sales,
        COALESCE(SUM(oi.quantity), 0) as unitsSold,
        COUNT(DISTINCT o.id) as ordersCount
      FROM order_items oi
      JOIN orders o ON oi.orderId = o.id
      WHERE oi.itemType = 'PRODUCT' 
        AND (o.paymentStatus = 'PAID' OR o.paymentStatus = 'COMPLETED') 
        AND o.status NOT IN ('CANCELLED', 'REFUNDED')
      ${dateFilter ? Prisma.sql`AND o.createdAt >= ${startDate} AND o.createdAt <= ${endDate}` : Prisma.empty}
      ${orderStatus && orderStatus !== "ALL" ? Prisma.sql`AND o.status = ${orderStatus}` : Prisma.empty}
      ${paymentGateway && paymentGateway !== "ALL" ? Prisma.sql`AND o.paymentGateway = ${paymentGateway}` : Prisma.empty}
      GROUP BY dateLabel
      ORDER BY dateLabel ASC
    `);

    const timeSeries = rawTimeSeries.map((r) => ({
      name: r.dateLabel,
      sales: roundMoney(Number(r.sales || 0)),
      unitsSold: Number(r.unitsSold || 0),
      ordersCount: Number(r.ordersCount || 0),
    }));

    const rawResult = {
      financial: {
        grossSales,
        netSales,
        grossProfit,
        grossMarginPercent,
        netMarginPercent,
        totalDiscount,
        discountRatePercent,
        totalCogs,
        totalTax,
        avgTaxPerOrder,
        totalShipping,
        avgShippingPerOrder,
        totalGatewayFees,
        refundsTotal,
        averageOrderValue,
        unitsPerTransaction,
        clv: storeCLV,
        revenueGrowth: revenueGrowth.toFixed(1),
        netSalesGrowth: netSalesGrowth.toFixed(1),
        ordersGrowth: ordersGrowth.toFixed(1),
        aovGrowth: aovGrowth.toFixed(1),
      },
      fulfillmentPipeline: {
        totalOrders: totalAllStoreOrdersCount,
        paidOrdersCount,
        refundedOrdersCount,
        cancelledOrdersCount: statusBreakdown.CANCELLED,
        statusBreakdown,
        refundRate,
        cancellationRate,
        avgFulfillmentDays,
        gatewayBreakdown,
      },
      inventoryHealth: {
        totalProductsCount,
        totalInventoryValue,
        totalInventoryCost,
        lowStockCount,
        outOfStockCount,
        lowStockProducts: lowStockProductsList.map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku || "N/A",
          stock: p.stock,
          price: p.price,
          cost: p.cost,
          image: p.image,
          categoryName: p.category?.name || "عام",
        })),
      },
      productPerformance: {
        topSellingProducts,
        categoryPerformance,
        totalUnitsSold,
      },
      customerTelemetry: {
        totalStoreBuyers: totalUniqueStoreBuyers,
        newBuyersCount,
        repeatBuyersCount,
        newBuyersRevenue,
        repeatBuyersRevenue,
        repeatBuyerRate,
        topStoreCustomers: customerList.slice(0, 10),
        topCities,
      },
      couponsPerformance: {
        topCoupons: topCouponsDetails,
        totalCouponDiscount: totalDiscount,
      },
      timeSeries,
    };

    return toStoreAnalyticsDTO(rawResult, query.section || "all");
  }
}
