import { Router } from "express";
import { authenticateToken, requireRole } from "../middlewares/auth.js";
import prisma from "../models/prisma.js";
import { Prisma } from "@prisma/client";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";

const adminRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1000,
  message: { error: "Too many requests. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req: any) => {
    return req.user?.id ? `admin_${req.user.id}` : (req.ip || "127.0.0.1");
  },
  skip: (req: any) => {
    if (req.method === "OPTIONS") return true;
    if (req.path.includes("direct-upload") || req.path.includes("assets")) return true;
    return false;
  },
});

const router = Router();
let overviewCache: Record<string, { data: any; timestamp: number }> = {};
export const clearOverviewCache = () => {
   overviewCache = {};
};
const CACHE_TTL = 300000; // 5 minutes cache

// Automatic micro-cache cleanup to prevent memory exhaustion
setInterval(() => {
   const now = Date.now();
   for (const key in overviewCache) {
      if (now - overviewCache[key].timestamp > CACHE_TTL) {
         delete overviewCache[key];
      }
   }
}, 60000); // Check every minute

import { SECURITY_CONFIG } from "../config/security.config.js";
import { userSecurityCache } from "../services/security/userSecurityCache.js";

let sseClients: any[] = [];
const JWT_SECRET = SECURITY_CONFIG.JWT_SECRET;

router.get("/sse", async (req, res) => {
  const token = req.query.token as string;
  if (!token) return res.status(401).end();

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    const liveUser = decoded?.id ? await userSecurityCache.getOrFetchUser(decoded.id) : null;
    if (!liveUser) return res.status(401).end();
    if (liveUser.accountStatus === "BANNED" || liveUser.accountStatus === "SUSPENDED") return res.status(403).end();
    if (liveUser.isApproved === false && liveUser.role !== "SUPER_ADMIN" && liveUser.role !== "ADMIN") return res.status(403).end();
    if (liveUser.role !== "SUPER_ADMIN" && liveUser.role !== "ADMIN") return res.status(403).end();

    const expMs = decoded.exp ? decoded.exp * 1000 : Date.now() + 3600_000;
    const timeRemaining = expMs - Date.now();
    if (timeRemaining <= 0) return res.status(401).end();

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    sseClients.push(res);

    const timeout = setTimeout(() => {
      res.end();
      sseClients = sseClients.filter((c) => c !== res);
    }, Math.min(timeRemaining, 2147483647));

    req.on("close", () => {
      clearTimeout(timeout);
      sseClients = sseClients.filter((c) => c !== res);
    });
  } catch {
    res.status(401).end();
  }
});

router.use(authenticateToken);
router.use(adminRateLimiter);

const requireAdmin = requireRole(["SUPER_ADMIN", "ADMIN"]);
const requireStaff = requireRole(["SUPER_ADMIN", "ADMIN", "DESIGNER", "CONTENT_WRITER", "VIDEO_EDITOR", "ADS_SPECIALIST"]);

import { storeDomainRouter } from "./admin/domains/store.routes.js";
import { lmsDomainRouter } from "./admin/domains/lms.routes.js";
import { systemDomainRouter } from "./admin/domains/system.routes.js";

// Decoupled Bounded Context Domain Endpoints (Admin only)
router.use("/domain/store", requireAdmin, storeDomainRouter);
router.use("/domain/lms", requireAdmin, lmsDomainRouter);
router.use("/domain/system", requireAdmin, systemDomainRouter);

import { router as messagesRouter } from "./admin/messages.routes.js";
import { settingsRouter } from "./admin/settings/index.js";
import { router as activityRouter } from "./admin/activity/activity.routes.js";
import { router as ordersRouter } from "./admin/orders.routes.js";
import { router as usersRouter } from "./admin/users.routes.js";
import { router as productsRouter } from "./admin/products.routes.js";
import { router as categoriesRouter } from "./admin/categories.routes.js";
import { router as portfolioRouter } from "./admin/portfolio.routes.js";
import { router as couponsRouter } from "./admin/coupons.routes.js";
import { router as financeRouter } from "./admin/finance.routes.js";
import { router as profileRouter } from "./admin/profile.routes.js";
import { router as uploadRouter } from "./admin/upload.routes.js";
import { router as offersRouter } from "./admin/offers.routes.js";
import { sudoRouter } from "./admin/sudo/sudo.routes.js";
import { vaasRouter } from "./admin/vaas.routes.js";
import { router as platformAssetsRouter } from "./admin/platformAssets.routes.js";
import { notificationRouter } from "./admin/notification.routes.js";
import { cacheRouter } from "./admin/cache.routes.js";
import { router as customersRouter } from "./admin/customers.routes.js";
import { router as customerContentRouter } from "./admin/customerContent.routes.js";
import { router as employeesRouter } from "./admin/employees.routes.js";
import { staffReportsRouter } from "./admin/staffReports.routes.js";
import { adCampaignsRouter } from "./admin/adCampaigns.routes.js";

// Staff-accessible sub-routers (Customer Content, Ad Campaigns & Budgets, Notifications, Profile, Staff Reports, Media Upload)
router.use("/customer-content", requireStaff, customerContentRouter);
router.use("/ad-campaigns", requireStaff, adCampaignsRouter);
router.use("/staff-reports", requireStaff, staffReportsRouter);
router.use("/notifications", requireStaff, notificationRouter);
router.use("/profile", requireStaff, profileRouter);
router.use("/upload", requireStaff, uploadRouter);

// Strictly Protected Admin-only sub-routers (Least Privilege Principle)
router.use("/employees", requireAdmin, employeesRouter);
router.use("/customers", requireAdmin, customersRouter);
router.use("/orders", requireAdmin, ordersRouter);
router.use("/finance", requireAdmin, financeRouter);
router.use("/users", requireAdmin, usersRouter);
router.use("/settings", requireAdmin, settingsRouter);
router.use("/messages", requireAdmin, messagesRouter);
router.use("/activity", requireAdmin, activityRouter);
router.use("/products", requireAdmin, productsRouter);
router.use("/offers", requireAdmin, offersRouter);
router.use("/categories", requireAdmin, categoriesRouter);
router.use("/portfolio", requireAdmin, portfolioRouter);
router.use("/coupons", requireAdmin, couponsRouter);
router.use("/sudo", requireAdmin, sudoRouter);
router.use("/vaas", requireAdmin, vaasRouter);
router.use("/platform-assets", requireAdmin, platformAssetsRouter);
router.use("/assets", requireAdmin, platformAssetsRouter);
router.use("/cache", requireAdmin, cacheRouter);

import { computeDateBoundaries } from "../services/analytics.js";
import { z } from "zod";

const analyticsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200, // Increased to support dynamic dashboard filters and responsive charts
  message: { error: "تم تجاوز الحد المسموح للاستعلامات الإحصائية." },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req: any) => {
    return req.user?.id ? `admin_analytics_${req.user.id}` : (req.ip || "127.0.0.1");
  },
});

const overviewFilterSchema = z.object({
  timeframe: z.string().optional().default("current_month"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  roles: z.string().optional(), // Expected CSV
  paymentGateways: z.string().optional(), // Expected CSV
  city: z.string().optional(),
  customerType: z.string().optional()
}).refine(data => {
  if (data.timeframe === 'custom') {
    if (!data.startDate || !data.endDate) return false;
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
    if (start > end) return false;
    const maxSpan = 180 * 24 * 60 * 60 * 1000; // ~6 months
    if (end.getTime() - start.getTime() > maxSpan) return false;
  }
  return true;
}, { message: "Invalid custom date range. Maximum range is 6 months and start date must be before end date." });


// Shared Boundaries Logic


import { ExecutiveAnalyticsService } from "../services/admin/executiveAnalytics.service.js";
import { StoreAnalyticsService } from "../services/admin/storeAnalytics.service.js";
import { LmsAnalyticsService } from "../services/admin/lmsAnalytics.service.js";

const storeAnalyticsFilterSchema = z.object({
  timeframe: z.string().optional().default("current_month"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  categoryId: z.string().optional(),
  orderStatus: z.string().optional(),
  paymentGateway: z.string().optional(),
  section: z.string().optional().default("all"),
}).refine(data => {
  if (data.timeframe === 'custom') {
    if (!data.startDate || !data.endDate) return false;
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
    if (start > end) return false;
    const maxSpan = 180 * 24 * 60 * 60 * 1000;
    if (end.getTime() - start.getTime() > maxSpan) return false;
  }
  return true;
}, { message: "فترة التاريخ المخصصة غير صالحة. الحد الأقصى هو 6 أشهر ويجب أن يكون تاريخ البداية قبل النهاية." });

const lmsAnalyticsFilterSchema = z.object({
  timeframe: z.string().optional().default("current_month"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  courseId: z.string().optional(),
  instructorId: z.string().optional(),
  level: z.string().optional(),
  categoryId: z.string().optional(),
}).refine(data => {
  if (data.timeframe === 'custom') {
    if (!data.startDate || !data.endDate) return false;
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
    if (start > end) return false;
    const maxSpan = 180 * 24 * 60 * 60 * 1000;
    if (end.getTime() - start.getTime() > maxSpan) return false;
  }
  return true;
}, { message: "فترة التاريخ المخصصة غير صالحة. الحد الأقصى هو 6 أشهر ويجب أن يكون تاريخ البداية قبل النهاية." });

router.get("/store-analytics", analyticsLimiter, async (req, res, next) => {
  try {
    const userRole = (req as any).user?.role;
    if (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN") {
      return res.status(403).json({ error: "غير مصرح لك بالوصول لوحدة تحليلات المتجر." });
    }

    const parseResult = storeAnalyticsFilterSchema.safeParse(req.query);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.issues[0]?.message || "مدخلات التصفية غير صالحة" });
    }

    const analyticsData = await StoreAnalyticsService.getStoreAnalytics(parseResult.data);
    res.json(analyticsData);
  } catch (error) {
    console.error("Store Analytics error", error);
    res.status(500).json({ error: "خطأ أثناء معالجة تحليلات المتجر" });
  }
});

router.get("/lms-analytics", analyticsLimiter, async (req, res, next) => {
  try {
    const userRole = (req as any).user?.role;
    if (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN") {
      return res.status(403).json({ error: "غير مصرح لك بالوصول لوحدة تحليلات المنصة التعليمية LMS." });
    }

    const parseResult = lmsAnalyticsFilterSchema.safeParse(req.query);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.issues[0]?.message || "مدخلات التصفية غير صالحة" });
    }

    const analyticsData = await LmsAnalyticsService.getLmsAnalytics(parseResult.data);
    res.json(analyticsData);
  } catch (error) {
    console.error("LMS Analytics error", error);
    res.status(500).json({ error: "خطأ أثناء معالجة تحليلات المنصة التعليمية LMS" });
  }
});

router.get("/overview/finance", analyticsLimiter, async (req, res, next) => {
  try {
    const userRole = (req as any).user?.role;
    if (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN") {
        return res.status(403).json({ error: "Access deeply denied" });
    }

    const overview = await ExecutiveAnalyticsService.getExecutiveOverview(req.query as any);

    res.json({
      financial: {
        revenue: overview.financial.grossRevenue,
        revenueGrowth: overview.financial.revenueGrowth,
        netProfit: overview.financial.netProfit,
        profitGrowth: overview.financial.profitGrowth,
        averageOrderValue: overview.financial.averageOrderValue
      },
      orders: {
        totalOrders: overview.store.totalAllOrdersCount,
        ordersGrowth: overview.financial.ordersGrowth
      },
      products: {
        totalProductsSold: overview.engineShares.store.itemsSold + overview.engineShares.lms.itemsSold
      },
      chartData: overview.timeSeries.map((t) => ({ revenue: t.revenue }))
    });
  } catch (error) {
    console.error("Overview finance error", error);
    res.status(500).json({ error: "Server error" });
  }
});


// Overview unified logic (Executive Intelligence Hub)
router.get("/overview", analyticsLimiter, async (req, res, next) => {
  try {
    const userRole = (req as any).user?.role;
    if (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN") {
      return res.status(403).json({ error: "Access deeply denied by central security engine." });
    }

    const parseResult = overviewFilterSchema.safeParse(req.query);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.issues[0]?.message || "Invalid input" });
    }

    const { timeframe, startDate: customStart, endDate: customEnd, roles, paymentGateways, city } = parseResult.data;
    const cacheKey = `${timeframe}_${customStart || ''}_${customEnd || ''}_${roles || ''}_${paymentGateways || ''}_${city || ''}`;

    if (overviewCache[cacheKey] && Date.now() - overviewCache[cacheKey].timestamp < CACHE_TTL) {
      return res.json(overviewCache[cacheKey].data);
    }

    const responsePayload = await ExecutiveAnalyticsService.getExecutiveOverview(parseResult.data);

    overviewCache[cacheKey] = { data: responsePayload, timestamp: Date.now() };
    res.json(responsePayload);
  } catch (error) {
    console.error("Executive Overview analytics error", error);
    res.status(500).json({ error: "Server error generating executive analytics" });
  }
});

export const notifyDashboardClients = () => {
  overviewCache = {};
  sseClients.forEach((client) => client.write(`data: update\n\n`));
};

export default router;
