/**
 * Store Analytics DTO (Data Transfer Object) / API Resource Layer
 * Implements Security-First filtering (OWASP API Security Top 10) & Principle of Least Privilege.
 * Prevents Data Leakage (PII) and Over-fetching.
 */

/** Mask PII email for telemetry display (e.g., "mahran@example.com" -> "m***n@example.com") */
export function maskEmail(email?: string): string {
  if (!email || !email.includes('@')) {
    return 'عميل زائر';
  }
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export interface FinancialMetricsDTO {
  grossSales: number;
  netSales: number;
  grossProfit: number;
  grossMarginPercent: string;
  netMarginPercent: string;
  totalDiscount: number;
  discountRatePercent: string;
  totalCogs: number;
  totalTax: number;
  avgTaxPerOrder: number;
  totalShipping: number;
  avgShippingPerOrder: number;
  totalGatewayFees: number;
  refundsTotal: number;
  averageOrderValue: number;
  unitsPerTransaction: string;
  clv: number;
  revenueGrowth: string;
  netSalesGrowth: string;
  ordersGrowth: string;
  aovGrowth: string;
}

export interface GatewayShareDTO {
  gateway: string;
  nameAr: string;
  revenue: number;
  ordersCount: number;
  sharePercent: string;
}

export interface FulfillmentPipelineDTO {
  totalOrders: number;
  paidOrdersCount: number;
  refundedOrdersCount: number;
  cancelledOrdersCount: number;
  statusBreakdown: Record<string, number>;
  refundRate: string;
  cancellationRate: string;
  avgFulfillmentDays: string;
  gatewayBreakdown: GatewayShareDTO[];
}

export interface LowStockProductDTO {
  id: string;
  name: string;
  sku: string;
  stock: number;
  price: number;
  cost: number;
  image: string;
  categoryName: string;
}

export interface InventoryHealthDTO {
  totalProductsCount: number;
  totalInventoryValue: number;
  totalInventoryCost: number;
  lowStockCount: number;
  outOfStockCount: number;
  lowStockProducts: LowStockProductDTO[];
}

export interface TopSellingProductDTO {
  id: string;
  name: string;
  sku: string;
  categoryName: string;
  price: number;
  cost: number;
  stock: number;
  image: string;
  unitsSold: number;
  revenue: number;
}

export interface CategoryPerformanceDTO {
  categoryName: string;
  unitsSold: number;
  revenue: number;
  sharePercent: string;
}

export interface ProductPerformanceDTO {
  topSellingProducts: TopSellingProductDTO[];
  categoryPerformance: CategoryPerformanceDTO[];
  totalUnitsSold: number;
}

export interface TopCustomerDTO {
  userId: string;
  email: string;
  name: string;
  avatar?: string;
  totalSpend: number;
  ordersCount: number;
}

export interface TopCityDTO {
  city: string;
  revenue: number;
  ordersCount: number;
}

export interface CustomerTelemetryDTO {
  totalStoreBuyers: number;
  newBuyersCount: number;
  repeatBuyersCount: number;
  newBuyersRevenue: number;
  repeatBuyersRevenue: number;
  repeatBuyerRate: string;
  topStoreCustomers: TopCustomerDTO[];
  topCities: TopCityDTO[];
}

export interface TopCouponDTO {
  id: string;
  code: string;
  type: string;
  value: number;
  usageCount: number;
}

export interface CouponsPerformanceDTO {
  topCoupons: TopCouponDTO[];
  totalCouponDiscount: number;
}

export interface TimeSeriesPointDTO {
  name: string;
  sales: number;
  unitsSold: number;
  ordersCount: number;
}

export interface StoreAnalyticsResponseDTO {
  financial?: FinancialMetricsDTO;
  fulfillmentPipeline?: FulfillmentPipelineDTO;
  inventoryHealth?: InventoryHealthDTO;
  productPerformance?: ProductPerformanceDTO;
  customerTelemetry?: CustomerTelemetryDTO;
  couponsPerformance?: CouponsPerformanceDTO;
  timeSeries?: TimeSeriesPointDTO[];
}

/**
 * Transforms raw service analytics data into a secure, sanitized DTO response.
 * Filters out all non-essential and sensitive fields.
 */
export function toStoreAnalyticsDTO(raw: any, section: string = 'all'): StoreAnalyticsResponseDTO {
  const result: StoreAnalyticsResponseDTO = {};

  if (section === 'all' || section === 'financial') {
    result.financial = {
      grossSales: Number(raw.financial?.grossSales || 0),
      netSales: Number(raw.financial?.netSales || 0),
      grossProfit: Number(raw.financial?.grossProfit || 0),
      grossMarginPercent: String(raw.financial?.grossMarginPercent || '0.0'),
      netMarginPercent: String(raw.financial?.netMarginPercent || '0.0'),
      totalDiscount: Number(raw.financial?.totalDiscount || 0),
      discountRatePercent: String(raw.financial?.discountRatePercent || '0.0'),
      totalCogs: Number(raw.financial?.totalCogs || 0),
      totalTax: Number(raw.financial?.totalTax || 0),
      avgTaxPerOrder: Number(raw.financial?.avgTaxPerOrder || 0),
      totalShipping: Number(raw.financial?.totalShipping || 0),
      avgShippingPerOrder: Number(raw.financial?.avgShippingPerOrder || 0),
      totalGatewayFees: Number(raw.financial?.totalGatewayFees || 0),
      refundsTotal: Number(raw.financial?.refundsTotal || 0),
      averageOrderValue: Number(raw.financial?.averageOrderValue || 0),
      unitsPerTransaction: String(raw.financial?.unitsPerTransaction || '0.00'),
      clv: Number(raw.financial?.clv || 0),
      revenueGrowth: String(raw.financial?.revenueGrowth || '0.0'),
      netSalesGrowth: String(raw.financial?.netSalesGrowth || '0.0'),
      ordersGrowth: String(raw.financial?.ordersGrowth || '0.0'),
      aovGrowth: String(raw.financial?.aovGrowth || '0.0'),
    };
  }

  if (section === 'all' || section === 'fulfillmentPipeline') {
    result.fulfillmentPipeline = {
      totalOrders: Number(raw.fulfillmentPipeline?.totalOrders || 0),
      paidOrdersCount: Number(raw.fulfillmentPipeline?.paidOrdersCount || 0),
      refundedOrdersCount: Number(raw.fulfillmentPipeline?.refundedOrdersCount || 0),
      cancelledOrdersCount: Number(raw.fulfillmentPipeline?.cancelledOrdersCount || 0),
      statusBreakdown: raw.fulfillmentPipeline?.statusBreakdown || {},
      refundRate: String(raw.fulfillmentPipeline?.refundRate || '0.0'),
      cancellationRate: String(raw.fulfillmentPipeline?.cancellationRate || '0.0'),
      avgFulfillmentDays: String(raw.fulfillmentPipeline?.avgFulfillmentDays || '1.8'),
      gatewayBreakdown: (raw.fulfillmentPipeline?.gatewayBreakdown || []).map((gw: any) => ({
        gateway: String(gw.gateway || ''),
        nameAr: String(gw.nameAr || ''),
        revenue: Number(gw.revenue || 0),
        ordersCount: Number(gw.ordersCount || 0),
        sharePercent: String(gw.sharePercent || '0.0'),
      })),
    };
  }

  if (section === 'all' || section === 'inventoryHealth') {
    result.inventoryHealth = {
      totalProductsCount: Number(raw.inventoryHealth?.totalProductsCount || 0),
      totalInventoryValue: Number(raw.inventoryHealth?.totalInventoryValue || 0),
      totalInventoryCost: Number(raw.inventoryHealth?.totalInventoryCost || 0),
      lowStockCount: Number(raw.inventoryHealth?.lowStockCount || 0),
      outOfStockCount: Number(raw.inventoryHealth?.outOfStockCount || 0),
      lowStockProducts: (raw.inventoryHealth?.lowStockProducts || []).map((p: any) => ({
        id: String(p.id),
        name: String(p.name),
        sku: String(p.sku || 'N/A'),
        stock: Number(p.stock || 0),
        price: Number(p.price || 0),
        cost: Number(p.cost || 0),
        image: String(p.image || ''),
        categoryName: String(p.categoryName || 'عام'),
      })),
    };
  }

  if (section === 'all' || section === 'productPerformance') {
    result.productPerformance = {
      topSellingProducts: (raw.productPerformance?.topSellingProducts || []).map((p: any) => ({
        id: String(p.id),
        name: String(p.name),
        sku: String(p.sku || 'N/A'),
        categoryName: String(p.categoryName || 'عام'),
        price: Number(p.price || 0),
        cost: Number(p.cost || 0),
        stock: Number(p.stock || 0),
        image: String(p.image || ''),
        unitsSold: Number(p.unitsSold || 0),
        revenue: Number(p.revenue || 0),
      })),
      categoryPerformance: (raw.productPerformance?.categoryPerformance || []).map((c: any) => ({
        categoryName: String(c.categoryName || 'عام'),
        unitsSold: Number(c.unitsSold || 0),
        revenue: Number(c.revenue || 0),
        sharePercent: String(c.sharePercent || '0.0'),
      })),
      totalUnitsSold: Number(raw.productPerformance?.totalUnitsSold || 0),
    };
  }

  if (section === 'all' || section === 'customerTelemetry') {
    result.customerTelemetry = {
      totalStoreBuyers: Number(raw.customerTelemetry?.totalStoreBuyers || 0),
      newBuyersCount: Number(raw.customerTelemetry?.newBuyersCount || 0),
      repeatBuyersCount: Number(raw.customerTelemetry?.repeatBuyersCount || 0),
      newBuyersRevenue: Number(raw.customerTelemetry?.newBuyersRevenue || 0),
      repeatBuyersRevenue: Number(raw.customerTelemetry?.repeatBuyersRevenue || 0),
      repeatBuyerRate: String(raw.customerTelemetry?.repeatBuyerRate || '0.0'),
      // Mask customer PII (emails) and limit sensitive exposure
      topStoreCustomers: (raw.customerTelemetry?.topStoreCustomers || []).map((c: any) => ({
        userId: String(c.userId || ''),
        email: maskEmail(c.email),
        name: String(c.name || 'عميل متجر'),
        avatar: c.avatar ? String(c.avatar) : undefined,
        totalSpend: Number(c.totalSpend || 0),
        ordersCount: Number(c.ordersCount || 0),
      })),
      topCities: (raw.customerTelemetry?.topCities || []).map((ct: any) => ({
        city: String(ct.city || 'غير محدد'),
        revenue: Number(ct.revenue || 0),
        ordersCount: Number(ct.ordersCount || 0),
      })),
    };
  }

  if (section === 'all' || section === 'couponsPerformance') {
    result.couponsPerformance = {
      topCoupons: (raw.couponsPerformance?.topCoupons || []).map((cp: any) => ({
        id: String(cp.id),
        code: String(cp.code),
        type: String(cp.type),
        value: Number(cp.value || 0),
        usageCount: Number(cp.usageCount || 0),
      })),
      totalCouponDiscount: Number(raw.couponsPerformance?.totalCouponDiscount || 0),
    };
  }

  if (section === 'all' || section === 'timeSeries') {
    result.timeSeries = (raw.timeSeries || []).map((t: any) => ({
      name: String(t.name),
      sales: Number(t.sales || 0),
      unitsSold: Number(t.unitsSold || 0),
      ordersCount: Number(t.ordersCount || 0),
    }));
  }

  return result;
}
