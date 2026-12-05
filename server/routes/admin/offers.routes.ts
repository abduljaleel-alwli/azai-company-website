import { Router, Response, NextFunction } from "express";
import prisma from "../../models/prisma.js";
import { AuthRequest } from "../../middlewares/auth.js";
import { notifyDashboardClients } from "../admin.js";
import { clearProductsCache } from "../store.js";
import { clearSeoCache } from "../../services/seo.service.js";
import { clearSsrCache } from "../../services/ssr.service.js";
import { DomainAuditService } from "../../services/security/audit.service.js";
import { z } from "zod";

export const router = Router();

/**
 * Hybrid RBAC & Scope Isolation Guard Middleware
 * Enforces Principle of Least Privilege and Role/Scope Access Control at Controller/Middleware level.
 */
const requireOffersManagementPermission = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const ipAddress = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "0.0.0.0";
  const userAgent = req.headers["user-agent"] || "Unknown";

  if (!req.user) {
    return res.status(401).json({ error: "غير مصرح: يرجى تسجيل الدخول أولاً" });
  }

  // Role verification: Super Admin or Admin privilege
  if (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") {
    console.warn(`[SECURITY WARN] Unauthorized access attempt to Offers API by User ID: ${req.user.id}, Role: ${req.user.role}`);
    
    await DomainAuditService.logAction({
      userId: req.user.id,
      domain: "STORE",
      action: "ACCESS_DENIED_OFFERS_MANAGEMENT",
      resource: req.originalUrl,
      ipAddress,
      userAgent,
      status: "DENIED",
      metadata: { role: req.user.role, requiredRoles: ["SUPER_ADMIN", "ADMIN"] }
    });

    return res.status(403).json({ 
      error: "غير مصرح: لا تملك صلاحية الإدارة للوصول إلى العروض والتسعيرات الخاصة",
      code: "FORBIDDEN_SCOPE_ACCESS"
    });
  }

  if (req.user.accountStatus && req.user.accountStatus !== "ACTIVE") {
    return res.status(403).json({ error: "حسابك غير نشط. يرجى مراجعة الإدارة" });
  }

  next();
};

router.use(requireOffersManagementPermission);

/**
 * Zod Schemas for Strict Server-Side Input Validation
 */
const getOffersQuerySchema = z.object({
  page: z.string().optional().transform(val => Math.max(1, parseInt(val || '1') || 1)),
  limit: z.string().optional().transform(val => Math.max(1, Math.min(100, parseInt(val || '20') || 20))),
  search: z.string().optional(),
  onlyOffers: z.string().optional(),
  isFeaturedOffer: z.string().optional(),
  categoryId: z.string().optional(),
  minPrice: z.string().optional().transform(val => (val !== undefined && val !== '' && !isNaN(parseFloat(val))) ? parseFloat(val) : undefined),
  maxPrice: z.string().optional().transform(val => (val !== undefined && val !== '' && !isNaN(parseFloat(val))) ? parseFloat(val) : undefined),
  stockStatus: z.enum(['all', 'inStock', 'outOfStock']).optional().default('all'),
  sortBy: z.enum(['updatedAt', 'price', 'name', 'stock', 'offerPrice', 'createdAt']).optional().default('updatedAt'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  fields: z.string().optional(),
});

const updateOfferSchema = z.object({
  isOffer: z.boolean().optional(),
  isFeaturedOffer: z.boolean().optional(),
  offerPrice: z.number().nullable().optional(),
});

/**
 * Offer DTO / API Resource Layer (OWASP API Security: Prevents Over-fetching & PII Data Leakage)
 * Applies Principle of Least Privilege by returning strictly whitelisted, sanitized fields.
 */
export function formatOfferDTO(p: any, requestedFields?: string[]) {
  if (!p) return null;

  const fullDto = {
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    categoryId: p.categoryId ?? null,
    category: p.category ? { id: p.category.id, name: p.category.name } : null,
    sku: p.sku ?? null,
    stock: p.stock ?? 0,
    price: p.price ?? 0,
    image: p.image ?? null,
    isFeatured: Boolean(p.isFeatured),
    isOffer: Boolean(p.isOffer),
    isFeaturedOffer: Boolean(p.isFeaturedOffer),
    offerPrice: p.offerPrice ?? null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt
  };

  if (!requestedFields || requestedFields.length === 0) {
    return fullDto;
  }

  // Selective Field Projection (API Query Splitting / Field Selection)
  const projected: Record<string, any> = { id: fullDto.id };
  for (const rawField of requestedFields) {
    const fieldKey = rawField.trim();
    if (
      fieldKey &&
      fieldKey !== "__proto__" &&
      fieldKey !== "constructor" &&
      fieldKey in fullDto
    ) {
      projected[fieldKey] = (fullDto as any)[fieldKey];
    }
  }

  return projected;
}

/**
 * GET /api/admin/offers
 * Server-Side Filtering, Searching, and Server-Side Pagination with Metadata
 * Implements Selective Eager Loading & DTO Data Filtering (Least Privilege).
 */
router.get("/", async (req: AuthRequest, res: Response) => {
  try {
    // Controller-Level Assertion Guard for Role & Scope Isolation
    if (!req.user || (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") || req.user.accountStatus !== "ACTIVE") {
      return res.status(403).json({ 
        error: "غير مصرح: تم رفض الطلب في طبقة التحكم (Controller Layer)", 
        code: "CONTROLLER_RBAC_REJECTED" 
      });
    }

    const parseResult = getOffersQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      return res.status(400).json({ 
        error: "معاملات الاستعلام غير صالحة", 
        details: parseResult.error.issues 
      });
    }

    const { 
      page, 
      limit, 
      search, 
      onlyOffers, 
      isFeaturedOffer, 
      categoryId, 
      minPrice, 
      maxPrice, 
      stockStatus, 
      sortBy, 
      order, 
      fields 
    } = parseResult.data;

    const skip = (page - 1) * limit;

    // Build Server-Side Prisma Where Clause dynamically
    const where: any = { isArchived: false };

    if (search && search.trim()) {
      const cleanSearch = search.trim();
      where.OR = [
        { name: { contains: cleanSearch } },
        { sku: { contains: cleanSearch } },
        { description: { contains: cleanSearch } }
      ];
    }

    if (categoryId && categoryId !== "all") {
      where.categoryId = categoryId;
    }

    if (onlyOffers === "true") {
      where.OR = [
        { isOffer: true },
        { isFeaturedOffer: true },
        { offerPrice: { not: null } }
      ];
    }

    if (isFeaturedOffer === "true") {
      where.isFeaturedOffer = true;
    }

    // Min/Max Price filter
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }

    // Stock Status filter
    if (stockStatus === "inStock") {
      where.stock = { gt: 0 };
    } else if (stockStatus === "outOfStock") {
      where.stock = { lte: 0 };
    }

    // Selective Eager Loading at database level (Principle of Least Privilege)
    const selectFields = {
      id: true,
      name: true,
      description: true,
      categoryId: true,
      category: {
        select: { id: true, name: true }
      },
      sku: true,
      stock: true,
      price: true,
      image: true,
      isFeatured: true,
      isOffer: true,
      isFeaturedOffer: true,
      offerPrice: true,
      createdAt: true,
      updatedAt: true
    };

    const orderByClause: any[] = [];
    if (sortBy === 'updatedAt') {
      orderByClause.push({ isFeaturedOffer: "desc" }, { isOffer: "desc" }, { updatedAt: order });
    } else if (sortBy === 'offerPrice') {
      orderByClause.push({ offerPrice: order });
    } else {
      orderByClause.push({ [sortBy]: order });
    }

    const [offers, totalCount, totalCatalogCount, activeOffersCount, featuredOffersCount] = await Promise.all([
      prisma.product.findMany({
        where,
        select: selectFields,
        skip,
        take: limit,
        orderBy: orderByClause
      }),
      prisma.product.count({ where }),
      prisma.product.count({ where: { isArchived: false } }),
      prisma.product.count({
        where: {
          isArchived: false,
          OR: [
            { isOffer: true },
            { offerPrice: { not: null } }
          ]
        }
      }),
      prisma.product.count({
        where: { isArchived: false, isFeaturedOffer: true }
      })
    ]);

    const requestedFields = fields ? fields.split(",") : undefined;
    const transformed = offers.map((p) => formatOfferDTO(p, requestedFields));
    const totalPages = Math.ceil(totalCount / limit) || 1;

    res.json({
      data: transformed,
      pagination: {
        total: totalCount,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null
      },
      stats: {
        totalProducts: totalCatalogCount,
        activeOffers: activeOffersCount,
        featuredOffers: featuredOffersCount,
        filteredCount: totalCount
      }
    });
  } catch (error) {
    console.error("GET /api/admin/offers error:", error);
    res.status(500).json({ error: "حدث خطأ غير متوقع في السيرفر أثناء جلب العروض" });
  }
});

/**
 * PUT /api/admin/offers/:id
 * Securely updates product offer configuration and prices with RBAC audit logging.
 */
router.put("/:id", async (req: AuthRequest, res: Response) => {
  try {
    // Controller-Level Assertion Guard for Role & Scope Isolation
    if (!req.user || (req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") || req.user.accountStatus !== "ACTIVE") {
      return res.status(403).json({ 
        error: "غير مصرح: تم رفض التعديل في طبقة التحكم (Controller Layer)", 
        code: "CONTROLLER_RBAC_REJECTED" 
      });
    }

    const parseResult = updateOfferSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ error: parseResult.error.issues[0]?.message || "بيانات غير صالحة" });
    }

    const { isOffer, isFeaturedOffer, offerPrice } = parseResult.data;
    const adminId = req.user.id;
    const ipAddress = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "0.0.0.0";
    const userAgent = req.headers["user-agent"] || "Unknown";

    const existing = await prisma.product.findUnique({
      where: { id: req.params.id },
      select: { id: true, isFeaturedOffer: true, isArchived: true, isOffer: true, offerPrice: true }
    });

    if (!existing || existing.isArchived) {
      return res.status(404).json({ error: "المنتج غير موجود" });
    }

    const updateData: any = {};
    if (isOffer !== undefined) {
      updateData.isOffer = isOffer;
      if (!isOffer) {
        updateData.isFeaturedOffer = false;
        updateData.offerPrice = null;
      }
    }
    if (isFeaturedOffer !== undefined) {
      updateData.isFeaturedOffer = isOffer === false ? false : isFeaturedOffer;
    }
    if (offerPrice !== undefined && isOffer !== false) {
      updateData.offerPrice = offerPrice;
    }

    const selectFields = {
      id: true,
      name: true,
      description: true,
      categoryId: true,
      category: {
        select: { id: true, name: true }
      },
      sku: true,
      stock: true,
      price: true,
      image: true,
      isFeatured: true,
      isOffer: true,
      isFeaturedOffer: true,
      offerPrice: true,
      createdAt: true,
      updatedAt: true
    };

    const updatedProduct = await prisma.product.update({
      where: { id: req.params.id },
      data: updateData,
      select: selectFields
    });

    // Create Audit Log securely
    await prisma.productAuditLog.create({
      data: {
        productId: updatedProduct.id,
        adminId: adminId,
        action: "UPDATE_OFFER_PRICING",
        oldValues: JSON.stringify({ isOffer: existing.isOffer, isFeaturedOffer: existing.isFeaturedOffer, offerPrice: existing.offerPrice }),
        newValues: JSON.stringify(updateData)
      }
    });

    await DomainAuditService.logAction({
      userId: adminId,
      domain: "STORE",
      action: "UPDATE_OFFER_PRICING",
      resource: `/api/admin/offers/${req.params.id}`,
      ipAddress,
      userAgent,
      status: "SUCCESS",
      metadata: { productId: updatedProduct.id, changes: updateData }
    });

    clearProductsCache();
    clearSeoCache();
    clearSsrCache();
    notifyDashboardClients();

    res.json(formatOfferDTO(updatedProduct));
  } catch (error) {
    console.error("PUT /api/admin/offers/:id error:", error);
    res.status(500).json({ error: "حدث خطأ في الخادم أثناء تحديث العرض" });
  }
});

export default router;
