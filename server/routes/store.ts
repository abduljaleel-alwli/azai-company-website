import { Router } from "express";
import jwt from "jsonwebtoken";
import validator from "validator";
import prisma from "../models/prisma.js";
import { SECURITY_CONFIG } from "../config/security.config.js";
import { authenticateToken, AuthRequest } from "../middlewares/auth.js";
import { validateRequest } from "../middlewares/validate.js";
import { orderFreezeMiddleware } from "../middlewares/securityControls.js";
import { getSettingsCache } from "../services/settingsCache.js";
import { calculateTaxAndTotals, getTaxSettings } from "../services/tax.service.js";
import { CouponEngineService, CartItemInput } from "../services/couponEngine.service.js";
import { guestAutoRegistrationService } from "../services/guestAuth.service.js";
import { contactMessageSchema, guestCheckoutSchema, authCheckoutSchema, evaluateCodEligibility } from "../../shared/validations.js";
import { getMyOrders, cancelOrder } from "../controllers/client/ordersController.js";
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import rateLimit from "express-rate-limit";

import { EntitlementsService } from "../modules/lms/entitlements/entitlements.service.js";
import { CoursePurchaseGuard } from "../services/lms/coursePurchaseGuard.js";
import { writeFileSync } from 'fs';
import { NotificationService } from "../services/notification.service.js";
import { userSecurityCache } from "../services/security/userSecurityCache.js";

// Helper function to calculate final product price based on user role and offers
function calculateProductPriceForUser(
  dbProduct: any,
  userRole: string = "CLIENT",
  isApproved: boolean = false
): { resolvedPrice: number; isOffer: boolean } {
  let basePrice = Number(dbProduct.price) || 0;

  const isOfferConfigured = Boolean(
    dbProduct.isOffer ||
    dbProduct.isFeaturedOffer ||
    dbProduct.offerPrice != null
  );

  let candidateOffer: number | null = null;
  if (isOfferConfigured) {
    candidateOffer = dbProduct.offerPrice != null ? Number(dbProduct.offerPrice) : null;
  }

  const hasOffer = candidateOffer !== null && candidateOffer > 0 && candidateOffer < basePrice;
  const resolvedPrice = hasOffer ? candidateOffer! : basePrice;

  return {
    resolvedPrice,
    isOffer: isOfferConfigured || hasOffer
  };
}

const router = Router();

// Rate limiting for product search to prevent DDoS / Scraping
const productSearchLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 300, // 300 requests per minute
  message: { error: "Too many requests, please slow down." }
});

import * as crypto from "crypto";

const vaultStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = path.join(process.cwd(), "vault");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const uId = (req as any).user?.id || 'guest';
    const uniqueSuffix = crypto.randomUUID();
    cb(null, uId + '_' + uniqueSuffix + path.extname(file.originalname));
  }
});
const maxUploadSize = process.env.MAX_UPLOAD_SIZE_MB ? parseInt(process.env.MAX_UPLOAD_SIZE_MB) * 1024 * 1024 : 50 * 1024 * 1024;
const vaultUpload = multer({ 
  storage: vaultStorage,
  limits: { fileSize: maxUploadSize }
});

import fsSync from "fs";

export async function validateMagicBytes(filePath: string): Promise<boolean> {
  try {
    const buffer = Buffer.alloc(8);
    const fd = await fs.promises.open(filePath, 'r');
    await fd.read(buffer, 0, 8, 0);
    await fd.close();
    
    const hex = buffer.toString('hex').toUpperCase();
    
    // PDF
    if (hex.startsWith('255044462D')) return true;
    // JPEG
    if (hex.startsWith('FFD8FF')) return true;
    // PNG
    if (hex.startsWith('89504E470D0A1A0A')) return true;
    
    return false;
  } catch (e) {
    return false;
  }
}

const vaultUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30, // Max 30 uploads per hour per user
  message: { error: "لقد تجاوزت الحد المسموح به لرفع الملفات، يرجى المحاولة لاحقاً." }
});

router.post("/upload", authenticateToken, vaultUploadLimiter, vaultUpload.single("file"), async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  const isValid = await validateMagicBytes(req.file.path);
  if (!isValid) {
    await fs.promises.unlink(req.file.path).catch(() => {}); // delete invalid file
    return res.status(400).json({ error: "نوع الملف غير مدعوم أو به خلل أمني" });
  }

  res.json({ url: `/api/store/vault/${req.file.filename}` });
});

router.get("/vault/:filename", async (req: AuthRequest, res, next) => {
  const filename = req.params.filename;
  
  // Custom auth parsing for viewing files seamlessly in browser
  const authHeader = req.headers["authorization"];
  const token = (authHeader && authHeader.split(" ")[1]) || (req.query.token as string);

  // If not a public image, enforce strict security
  if (!token) return res.status(401).json({ error: "Unauthorized: No token provided" });

  try {
    const decodedUser = jwt.verify(token, SECURITY_CONFIG.JWT_SECRET) as any;
    
    const liveUser = await prisma.user.findUnique({
      where: { id: decodedUser.id },
      select: { role: true, id: true }
    });

    if (!liveUser) return res.status(401).json({ error: "Unauthorized: User not found" });

    if (liveUser.role !== 'SUPER_ADMIN' && liveUser.role !== 'ADMIN') {
      if (!filename.startsWith(`${liveUser.id}_`)) {
        return res.status(403).json({ error: "Forbidden: You do not have access to this file." });
      }
    }

    const safeFilename = path.basename(filename);
    const vaultDir = path.resolve(process.cwd(), "vault");
    const filePath = path.resolve(vaultDir, safeFilename);
    if (safeFilename !== filename || !filePath.startsWith(vaultDir + path.sep)) {
      return res.status(400).json({ error: "Invalid filename." });
    }
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "File not found." });
    }

    res.sendFile(filePath);
  } catch (err) {
    return res.status(401).json({ error: "Unauthorized: Invalid token" });
  }
});

import { 
  formatProductDTO, 
  getProductSelectFields, 
  extractUserForPricing, 
  formatProductListDTO 
} from "../services/productSerializer.js";

export { formatProductDTO, getProductSelectFields, extractUserForPricing, formatProductListDTO };

export const clearProductsCache = () => {
  if (offersCacheManager && offersCacheManager.cache) {
    offersCacheManager.clearCache();
  }
};

// Main paginated, searchable endpoint with Selective Eager Loading, DTO Filtering, and Scope Isolation
router.get("/products/search", productSearchLimiter, async (req, res, next) => {
  try {
    const { userRole, isApproved } = await extractUserForPricing(req);
    
    let { 
      page = '1', 
      limit = '20', 
      pageSize,
      search = '', 
      minPrice, 
      maxPrice, 
      inStock, 
      sortBy, 
      categoryId, 
      isFeatured,
      isOffer,
      fields 
    } = req.query;

    const limitVal = pageSize ? pageSize : limit;
    const pageNum = Math.max(1, parseInt(page as string) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limitVal as string) || 20));
    const skip = (pageNum - 1) * limitNum;
    
    // Build Where Clause safely (RBAC Scope Isolation: only show non-archived unless admin)
    const where: any = {};
    if (userRole !== "SUPER_ADMIN" && userRole !== "ADMIN") {
      where.isArchived = false;
    }
    
    // Search keyword across name, description, sku, and category name
    if (search && typeof search === 'string' && search.trim()) {
      const cleanSearch = search.trim().slice(0, 100);
      where.OR = [
        { name: { contains: cleanSearch } },
        { description: { contains: cleanSearch } },
        { sku: { contains: cleanSearch } },
        { category: { name: { contains: cleanSearch } } }
      ];
    }
    
    // Featured / Offer filters
    if (isFeatured === 'true') {
      where.isFeatured = true;
    }
    if (isOffer === 'true') {
      where.OR = where.OR || [];
      where.OR.push(
        { isOffer: true },
        { isFeaturedOffer: true },
        { offerPrice: { not: null, gt: 0 } }
      );
    }

    // Hierarchical Category Filtering: Include child categories if parent is selected
    if (categoryId && categoryId !== 'all') {
      const targetCatId = String(categoryId).trim();
      const childCategories = await prisma.category.findMany({
        where: { parentId: targetCatId, isActive: true },
        select: { id: true }
      });
      if (childCategories.length > 0) {
        where.categoryId = { in: [targetCatId, ...childCategories.map(c => c.id)] };
      } else {
        where.categoryId = targetCatId;
      }
    }
    
    // In stock filter
    if (inStock === 'true') {
      where.stock = { gt: 0 };
    }
    
    // Price range filtering taking into account offer prices (effective selling price)
    const minP = minPrice ? parseFloat(minPrice as string) : NaN;
    const maxP = maxPrice ? parseFloat(maxPrice as string) : NaN;
    
    if (!isNaN(minP) || !isNaN(maxP)) {
      where.AND = where.AND || [];
      if (!isNaN(maxP)) {
        where.AND.push({
          OR: [
            { isOffer: true, offerPrice: { not: null, gt: 0, lte: maxP } },
            { offerPrice: { not: null, gt: 0, lte: maxP } },
            {
              AND: [
                { OR: [{ isOffer: false }, { offerPrice: null }, { offerPrice: 0 }] },
                { price: { lte: maxP } }
              ]
            }
          ]
        });
      }
      if (!isNaN(minP)) {
        where.AND.push({
          OR: [
            { isOffer: true, offerPrice: { not: null, gt: 0, gte: minP } },
            { offerPrice: { not: null, gt: 0, gte: minP } },
            {
              AND: [
                { OR: [{ isOffer: false }, { offerPrice: null }, { offerPrice: 0 }] },
                { price: { gte: minP } }
              ]
            }
          ]
        });
      }
    }
    
    // Build Order By
    let orderBy: any = { createdAt: 'desc' };
    if (sortBy === 'price_asc') {
      orderBy = { price: 'asc' };
    } else if (sortBy === 'price_desc') {
      orderBy = { price: 'desc' };
    } else if (sortBy === 'newest') {
      orderBy = { createdAt: 'desc' };
    } else if (sortBy === 'oldest') {
      orderBy = { createdAt: 'asc' };
    }

    const selectFields = getProductSelectFields(userRole, isApproved);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        select: selectFields,
        orderBy,
        skip,
        take: limitNum
      }),
      prisma.product.count({ where })
    ]);

    const requestedFields = fields ? (fields as string).split(',') : undefined;
    let transformed = products.map(p => formatProductDTO(p, userRole, isApproved, requestedFields));
    
    // In-memory re-sort by effective price if price sorting is requested
    if (sortBy === 'price_asc') {
      transformed.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      transformed.sort((a, b) => b.price - a.price);
    }
    
    const totalPages = Math.ceil(total / limitNum) || 1;
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    res.json({
      data: transformed,
      pagination: {
        totalItems: total,
        totalPages,
        currentPage: pageNum,
        pageSize: limitNum,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? pageNum + 1 : null,
        prevPage: hasPrevPage ? pageNum - 1 : null
      },
      total,
      page: pageNum,
      totalPages
    });
  } catch (error) {
    console.error("GET /products/search error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Server-side Paginated & Filtered Home Featured Products Endpoint
router.get("/products/home-featured", productSearchLimiter, async (req, res, next) => {
  try {
    const { userRole, isApproved } = await extractUserForPricing(req);

    let { 
      page = '1', 
      limit = '8', 
      pageSize,
      search = '', 
      categoryId, 
      minPrice, 
      maxPrice, 
      inStock,
      sortBy = 'newest' 
    } = req.query;

    const limitVal = pageSize ? pageSize : limit;
    const pageNum = Math.max(1, parseInt(page as string) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limitVal as string) || 8));
    const skip = (pageNum - 1) * limitNum;

    // Scope Isolation: Only active, non-archived products for non-super-admins
    const where: any = {
      isArchived: false,
    };

    // Filter for featured products OR offer products
    const featuredConditions: any[] = [
      { isFeatured: true },
      { isOffer: true },
      { isFeaturedOffer: true },
      { offerPrice: { not: null, gt: 0 } }
    ];

    where.OR = featuredConditions;

    // Optional Search Filter on DB level
    if (search && typeof search === 'string' && search.trim()) {
      const cleanSearch = search.trim().slice(0, 100);
      where.AND = where.AND || [];
      where.AND.push({
        OR: [
          { name: { contains: cleanSearch } },
          { description: { contains: cleanSearch } },
          { sku: { contains: cleanSearch } },
          { category: { name: { contains: cleanSearch } } }
        ]
      });
    }

    // Category Filter on DB level
    if (categoryId && categoryId !== 'all') {
      const targetCatId = String(categoryId).trim();
      const childCategories = await prisma.category.findMany({
        where: { parentId: targetCatId, isActive: true },
        select: { id: true }
      });
      const catIds = childCategories.length > 0 ? [targetCatId, ...childCategories.map(c => c.id)] : [targetCatId];
      where.AND = where.AND || [];
      where.AND.push({ categoryId: { in: catIds } });
    }

    // In Stock Filter
    if (inStock === 'true') {
      where.stock = { gt: 0 };
    }

    // Price Filtering
    const minP = minPrice ? parseFloat(minPrice as string) : NaN;
    const maxP = maxPrice ? parseFloat(maxPrice as string) : NaN;
    if (!isNaN(minP) || !isNaN(maxP)) {
      where.AND = where.AND || [];
      if (!isNaN(maxP)) {
        where.AND.push({ price: { lte: maxP } });
      }
      if (!isNaN(minP)) {
        where.AND.push({ price: { gte: minP } });
      }
    }

    // Sorting
    let orderBy: any = { createdAt: 'desc' };
    if (sortBy === 'price_asc') {
      orderBy = { price: 'asc' };
    } else if (sortBy === 'price_desc') {
      orderBy = { price: 'desc' };
    } else if (sortBy === 'oldest') {
      orderBy = { createdAt: 'asc' };
    }

    const selectFields = getProductSelectFields(userRole, isApproved);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        select: selectFields,
        orderBy,
        skip,
        take: limitNum
      }),
      prisma.product.count({ where })
    ]);

    const transformed = products.map(p => formatProductDTO(p, userRole, isApproved));

    if (sortBy === 'price_asc') {
      transformed.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      transformed.sort((a, b) => b.price - a.price);
    }

    const totalPages = Math.ceil(total / limitNum) || 1;
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    res.json({
      data: transformed,
      pagination: {
        totalItems: total,
        totalPages,
        currentPage: pageNum,
        pageSize: limitNum,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? pageNum + 1 : null,
        prevPage: hasPrevPage ? pageNum - 1 : null
      },
      total,
      page: pageNum,
      totalPages
    });
  } catch (error) {
    console.error("GET /products/home-featured error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

export let offersCacheManager = {
  cache: new Map<string, any>(),
  clearCache: () => {
    offersCacheManager.cache.clear();
  }
};

// Dedicated Security-First Offers Endpoint (DTO Filtering, Selective Eager Loading, Caching)
router.get("/offers", productSearchLimiter, async (req, res, next) => {
  try {
    const { userRole, isApproved } = await extractUserForPricing(req);

    let { 
      page = '1', 
      limit = '20', 
      pageSize,
      search = '', 
      categoryId, 
      minPrice, 
      maxPrice, 
      inStock,
      sortBy = 'newest',
      fields
    } = req.query;

    const limitVal = pageSize ? pageSize : limit;
    const pageNum = Math.max(1, parseInt(page as string) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limitVal as string) || 20));
    const skip = (pageNum - 1) * limitNum;

    const cacheKey = `offers_${userRole}_${isApproved}_${pageNum}_${limitNum}_${categoryId || 'all'}_${search}_${minPrice}_${maxPrice}_${inStock}_${sortBy}_${fields || 'all'}`;
    if (offersCacheManager.cache.has(cacheKey)) {
      return res.json(offersCacheManager.cache.get(cacheKey));
    }

    // Security & Scope Isolation: Only active non-archived offer products
    const where: any = {
      isArchived: false,
      OR: [
        { isOffer: true },
        { isFeaturedOffer: true },
        { offerPrice: { not: null, gt: 0 } }
      ]
    };

    if (search && typeof search === 'string' && search.trim()) {
      const cleanSearch = search.trim().slice(0, 100);
      where.AND = where.AND || [];
      where.AND.push({
        OR: [
          { name: { contains: cleanSearch } },
          { description: { contains: cleanSearch } },
          { sku: { contains: cleanSearch } },
          { category: { name: { contains: cleanSearch } } }
        ]
      });
    }

    if (categoryId && categoryId !== 'all') {
      const targetCatId = String(categoryId).trim();
      const childCategories = await prisma.category.findMany({
        where: { parentId: targetCatId, isActive: true },
        select: { id: true }
      });
      const catIds = childCategories.length > 0 ? [targetCatId, ...childCategories.map(c => c.id)] : [targetCatId];
      where.AND = where.AND || [];
      where.AND.push({ categoryId: { in: catIds } });
    }

    if (inStock === 'true') {
      where.stock = { gt: 0 };
    }

    const selectFields = getProductSelectFields(userRole, isApproved);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        select: selectFields,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.product.count({ where })
    ]);

    const requestedFields = fields ? (fields as string).split(',') : undefined;
    const transformed = formatProductListDTO(products, userRole, isApproved, requestedFields);

    if (sortBy === 'price_asc') {
      transformed.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      transformed.sort((a, b) => b.price - a.price);
    }

    const totalPages = Math.ceil(total / limitNum) || 1;
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    const responseData = {
      data: transformed,
      pagination: {
        totalItems: total,
        totalPages,
        currentPage: pageNum,
        pageSize: limitNum,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? pageNum + 1 : null,
        prevPage: hasPrevPage ? pageNum - 1 : null
      },
      total,
      page: pageNum,
      totalPages
    };

    offersCacheManager.cache.set(cacheKey, responseData);
    res.json(responseData);
  } catch (error) {
    console.error("GET /offers error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Init endpoint for global StoreContext (to cover Home featured, offers, and user Cartesian/wishlist dependencies)
router.post("/products/init", productSearchLimiter, async (req, res, next) => {
  try {
    const { userRole, isApproved } = await extractUserForPricing(req);
    const { ids = [], limit = 50 } = req.body;
    
    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 100);
    const safeIds = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];

    const orConditions: any[] = [
      { isFeatured: true },
      { isOffer: true }
    ];
    if (safeIds.length > 0) {
      orConditions.push({ id: { in: safeIds } });
    }

    const selectFields = getProductSelectFields(userRole, isApproved);

    // Fetch featured, offers, and explicitly requested product IDs
    const products = await prisma.product.findMany({ 
      where: {
        isArchived: false,
        OR: orConditions
      },
      select: selectFields,
      take: safeLimit,
      orderBy: { createdAt: 'desc' } 
    });
    
    const transformed = products.map(p => formatProductDTO(p, userRole, isApproved));
    res.json(transformed);
  } catch (error) {
    console.error("POST /products/init error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Get single product (for Quick View and details)
router.get("/products/:id", async (req, res, next) => {
  try {
    const { userRole, isApproved } = await extractUserForPricing(req);
    const selectFields = getProductSelectFields(userRole, isApproved);

    const product = await prisma.product.findUnique({
      where: { id: req.params.id, isArchived: false },
      select: selectFields
    });
    if (!product) return res.status(404).json({ error: "Product not found" });
    const transformed = formatProductDTO(product, userRole, isApproved);
    res.json(transformed);
  } catch (error) {
    console.error("GET /products/:id error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Backward compatible endpoint for Admin mostly, or fallback
router.get("/products", async (req, res, next) => {
  try {
    const { userRole, isApproved } = await extractUserForPricing(req);
    const selectFields = getProductSelectFields(userRole, isApproved);

    const products = await prisma.product.findMany({ 
      where: { isArchived: false },
      select: selectFields,
      take: (userRole === "SUPER_ADMIN" || userRole === "ADMIN") ? undefined : 100,
      orderBy: { createdAt: 'desc' } 
    });
    const transformed = products.map(p => formatProductDTO(p, userRole, isApproved));
    res.json(transformed);
  } catch (error) {
    console.error("GET /products error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Cache system for Categories (Keyed cache with TTL)
let categoriesCacheMap = new Map<string, { data: any; timestamp: number }>();
const CATEGORIES_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export const clearCategoriesCache = () => {
  categoriesCacheMap.clear();
};

// DTO / API Resource Transformer for Category (OWASP API Data Leakage Prevention)
export function formatCategoryDTO(cat: any, requestedFields?: string[]) {
  if (!cat) return null;
  const fullCategory = {
    id: cat.id,
    name: cat.name,
    description: cat.description || null,
    parentId: cat.parentId || null,
    image: cat.image || null,
    isActive: cat.isActive !== false,
    sortOrder: cat.sortOrder ?? 0
  };

  if (!requestedFields || requestedFields.length === 0) {
    return fullCategory;
  }

  // Selective Field Projection (API Splitting / Field Selection)
  const filtered: any = { id: fullCategory.id };
  for (const field of requestedFields) {
    const trimmed = field.trim();
    if (trimmed in fullCategory) {
      filtered[trimmed] = (fullCategory as any)[trimmed];
    }
  }
  return filtered;
}

router.get("/categories", async (req, res, next) => {
  try {
    const { parentId, includeInactive, fields } = req.query;
    const cacheKey = `${parentId || 'all'}_${includeInactive || 'all'}_${fields || 'all'}`;

    const cached = categoriesCacheMap.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CATEGORIES_CACHE_TTL_MS) {
      return res.json(cached.data);
    }

    // Selective Eager Loading / Principle of Least Privilege
    const where: any = {};
    if (includeInactive === 'false') {
      where.isActive = true;
    }
    if (parentId !== undefined) {
      if (parentId === 'null' || parentId === '') {
        where.parentId = null;
      } else {
        where.parentId = parentId as string;
      }
    }

    const categories = await prisma.category.findMany({
      where,
      select: {
        id: true,
        name: true,
        description: true,
        parentId: true,
        image: true,
        isActive: true,
        sortOrder: true
      },
      orderBy: { sortOrder: 'asc' }
    });

    const requestedFields = fields ? (fields as string).split(',') : undefined;

    // Apply DTO Transformation Layer to sanitize outgoing payload
    const sanitizedCategories = categories.map((cat: any) => formatCategoryDTO(cat, requestedFields));

    categoriesCacheMap.set(cacheKey, { data: sanitizedCategories, timestamp: Date.now() });

    res.json(sanitizedCategories);
  } catch (error) {
    console.error("GET /api/store/categories error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Settings Cache Manager (Singleton State Manager)
export let settingsCacheManager = {
  publicSettings: null as any,
  privateSettings: null as any,
  clearCache: () => {
    settingsCacheManager.publicSettings = null;
    settingsCacheManager.privateSettings = null;
  }
};

export const clearSettingsCache = () => {
  settingsCacheManager.clearCache();
};

// API Resources / DTO Pattern: Principle of Least Privilege
// We explicitly filter outgoing data to prevent Over-fetching and Data Leakage of sensitive fields
const extractPublicSettings = (s: any, p?: any) => {
  if (!s) return null;
  return {
    siteName: s.siteName,
    phone: s.phone,
    email: s.email,
    address: s.address,
    socialLinks: s.socialLinks,
    logo: s.logo,
    favicon: s.favicon,
    metaDescription: s.metaDescription,
    metaKeywords: s.metaKeywords,
    maintenanceMode: s.maintenanceMode,
    maintenanceMessage: s.maintenanceMessage,
    allowNewRegistrations: s.allowNewRegistrations,
    pauseOrders: s.pauseOrders,
    globalShippingFee: s.globalShippingFee,
    freeShippingThreshold: s.freeShippingThreshold,
    isFreeShippingThresholdEnabled: s.isFreeShippingThresholdEnabled,
    enableCod: p ? p.enableCod : s.enableCod,
    enablePaypal: p ? p.enablePaypal : s.enablePaypal,
    enableCybersource: p ? p.enableCybersource : false,
    googleAnalyticsId: s.googleAnalyticsId,
    facebookPixelId: s.facebookPixelId,
    themePrimaryColor: s.themePrimaryColor
  };
};

export const getPrivateSettingsCached = async () => {
  if (settingsCacheManager.privateSettings) return settingsCacheManager.privateSettings;
  let settings = await prisma.siteSettings.findUnique({ where: { id: "CURRENT_SITE_SETTINGS" } });
  let paymentSettings = await prisma.paymentSettings.findUnique({
    where: { id: "CURRENT_PAYMENT_SETTINGS" },
    select: {
      enableCod: true,
      enablePaypal: true,
      enableCybersource: true
    }
  });
  if (!settings) {
    settings = await prisma.siteSettings.create({ data: { socialLinks: "[]" } });
  }
  settingsCacheManager.privateSettings = settings;
  settingsCacheManager.publicSettings = extractPublicSettings(settings, paymentSettings);
  return settingsCacheManager.privateSettings;
};

// Settings (Public Endpoint) with safe DTO and DB-level field selection (OWASP API Security)
router.get("/settings", async (req, res, next) => {
  try {
    if (settingsCacheManager.publicSettings) {
      return res.json(settingsCacheManager.publicSettings);
    }
    
    let settings = await prisma.siteSettings.findUnique({
      where: { id: "CURRENT_SITE_SETTINGS" },
      select: {
        siteName: true,
        phone: true,
        email: true,
        address: true,
        socialLinks: true,
        logo: true,
        favicon: true,
        metaDescription: true,
        metaKeywords: true,
        maintenanceMode: true,
        maintenanceMessage: true,
        allowNewRegistrations: true,
        pauseOrders: true,
        globalShippingFee: true,
        freeShippingThreshold: true,
        isFreeShippingThresholdEnabled: true,
        enableCod: true,
        enablePaypal: true,
        googleAnalyticsId: true,
        facebookPixelId: true,
        themePrimaryColor: true
      }
    });

    let paymentSettings = await prisma.paymentSettings.findUnique({
      where: { id: "CURRENT_PAYMENT_SETTINGS" },
      select: {
        enableCod: true,
        enablePaypal: true,
        enableCybersource: true
      }
    });

    if (!settings) {
      settings = await prisma.siteSettings.create({
        data: { socialLinks: "[]" },
        select: {
          siteName: true,
          phone: true,
          email: true,
          address: true,
          socialLinks: true,
          logo: true,
          favicon: true,
          metaDescription: true,
          metaKeywords: true,
          maintenanceMode: true,
          maintenanceMessage: true,
          allowNewRegistrations: true,
          pauseOrders: true,
          globalShippingFee: true,
          freeShippingThreshold: true,
          isFreeShippingThresholdEnabled: true,
          enableCod: true,
          enablePaypal: true,
          googleAnalyticsId: true,
          facebookPixelId: true,
          themePrimaryColor: true
        }
      });
    }
    
    const publicDTO = extractPublicSettings(settings, paymentSettings);
    settingsCacheManager.publicSettings = publicDTO;
    
    res.json(publicDTO);
  } catch (error: any) {
    console.error("GET /settings error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/tax-settings", async (req, res) => {
  try {
    const taxSettings = await getTaxSettings();
    res.json(taxSettings);
  } catch (error: any) {
    console.error("GET /tax-settings error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/contact", validateRequest(contactMessageSchema), async (req, res, next) => {
  try {
    const { name, email, subject, content, bot_catch } = req.body;

    // Honeypot spam protection: if bot filled hidden field, return gracefully without inserting
    if (bot_catch && String(bot_catch).trim().length > 0) {
      return res.json({
        id: 'bot_filtered',
        name,
        email,
        subject,
        content,
        isRead: true,
        replies: null,
        createdAt: new Date().toISOString()
      });
    }

    const message = await prisma.message.create({
      data: {
        name,
        email,
        subject,
        content
      }
    });
    
    // Auto-trigger notification for super admin
    NotificationService.createNotification({
      title: `رسالة جديدة من ${message.name}`,
      desc: message.subject || 'استفسار جديد عبر نموذج اتصل بنا',
      type: 'MESSAGE',
      link: '/admin/messages',
      metadata: { messageId: message.id, email: message.email },
    }).catch(console.error);

    res.json(message);
  } catch (error) {
    console.error("POST /contact error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

import { trackEvent } from "../services/analytics.js";

const trackingRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 300, // Max 300 tracking requests per 10 mins
  message: { error: "Too many requests" }
});

const originProtection = (req: any, res: any, next: any) => {
  const origin = req.headers.origin || req.headers.referer;
  // If request has no User-Agent, it's definitely a simple script
  if (!req.headers['user-agent']) {
    return res.status(403).end();
  }
  next();
};

router.post("/track-visit", trackingRateLimiter, originProtection, (req, res) => {
  // Fire-and-Forget: respond immediately with 204 No Content
  res.status(204).end();
  
  // Async background processing
  try {
    trackEvent(req);
  } catch (err) {
    console.error("Tracking error in background", err);
  }
});

router.post("/track-social", trackingRateLimiter, originProtection, (req, res) => {
  res.status(204).end();
  // We can track this via trackEvent with a specific path
  try {
    req.body.path = "/action/social-click";
    trackEvent(req);
  } catch (err) {
    console.error("Tracking error in background", err);
  }
});

// Military-Grade Course Purchase Eligibility Check Endpoint
router.post("/courses/check-eligibility", async (req, res) => {
  try {
    const { courseIds, email } = req.body;
    let userId = (req as any).user?.id || null;

    if (!userId && req.headers.authorization) {
      try {
        const token = req.headers.authorization.split(" ")[1];
        if (token) {
          const decoded: any = jwt.verify(token, SECURITY_CONFIG.JWT_SECRET);
          if (decoded && decoded.id) {
            userId = decoded.id;
          }
        }
      } catch (e) {
        // Token invalid or missing, fallback to guest mode
      }
    }

    const result = await CoursePurchaseGuard.checkEligibility({
      userId,
      email,
      courseIds: Array.isArray(courseIds) ? courseIds : [],
      ipAddress: (req.ip || req.headers['x-forwarded-for'] || '').toString(),
      userAgent: (req.headers['user-agent'] || '').toString()
    });

    return res.json(result);
  } catch (error) {
    console.error("Course purchase eligibility check error:", error);
    return res.status(500).json({ eligible: false, message: "فشل في التحقق من صلاحية شراء الدورة." });
  }
});

router.post("/guest-checkout", orderFreezeMiddleware, validateRequest(guestCheckoutSchema), async (req, res, next) => {
  try {
    const { items, paymentGateway, customer, couponCode } = req.body;
    const idempotencyKey = req.headers["idempotency-key"] as string | undefined;

    // Military-Grade Duplicate Course Purchase Prevention Guard
    const courseIdsInCart = items
      .filter((i: any) => i.itemType === 'COURSE' || i.courseId)
      .map((i: any) => i.courseId || i.productId)
      .filter((id: any): id is string => Boolean(id));

    if (courseIdsInCart.length > 0) {
      const guardResult = await CoursePurchaseGuard.checkEligibility({
        email: customer?.email,
        courseIds: courseIdsInCart,
        ipAddress: (req.ip || req.headers['x-forwarded-for'] || '').toString(),
        userAgent: (req.headers['user-agent'] || '').toString()
      });

      if (!guardResult.eligible) {
        return res.status(409).json({
          error: guardResult.message || "لا يمكنك شراء بعض الدورات في السلة لأن لديك اشتراك أو طلب معلق مسبقاً.",
          code: "DUPLICATE_COURSE_PURCHASE_BLOCKED",
          blockedCourses: guardResult.blockedCourses
        });
      }
    }

    // 1. Initial Validations
    const { allowNewRegistrations, enableCod, enablePaypal, enableCybersource } = getSettingsCache();
    if (!allowNewRegistrations) {
      return res.status(403).json({
        error: "Forbidden",
        message: "Registration is currently disabled. Please log in with an existing account to place an order.",
        code: "REGISTRATION_DISABLED_GUEST_CHECKOUT"
      });
    }

    if (paymentGateway === "COD") {
      const codCheck = evaluateCodEligibility(items, enableCod);
      if (!codCheck.isEligible) {
        console.warn(`[SECURITY ALERT] Illegal COD payment attempt on guest checkout. IP: ${req.ip}, Customer: ${customer.email}`, { items, reason: codCheck.reason });
        return res.status(422).json({
          error: codCheck.reason || "الدفع عند الاستلام متاح فقط للمنتجات المادية 100%.",
          code: "COD_NOT_ALLOWED"
        });
      }
    }
    if (paymentGateway === "PAYPAL" && !enablePaypal) return res.status(400).json({ error: "طريقة الدفع غير متاحة حالياً." });
    if (paymentGateway === "CYBERSOURCE" && !enableCybersource) return res.status(400).json({ error: "طريقة الدفع غير متاحة حالياً." });

    // Pre-Flight Email Check for ALL Gateways to prevent "Charge First, Validate Later" bug
    const existingUser = await prisma.user.findFirst({
      where: {
        email: {
          equals: customer.email,
          
        }
      }
    });
    
    if (existingUser) {
      return res.status(409).json({ requiresLogin: true, message: "Email already registered. Please log in." });
    }

    if (idempotencyKey) {
      const existingOrder = await prisma.order.findUnique({
        where: { idempotencyKey },
        include: { items: true }
      });
      if (existingOrder && existingOrder.status === "PENDING") {
        const token = jwt.sign({ guestOrderId: existingOrder.id }, SECURITY_CONFIG.JWT_SECRET, { expiresIn: '1h' });
        return res.json({ token, order: existingOrder });
      }
    }

    // 2. Compute Totals & Prepare Items BEFORE Transaction
    const productIds = items.filter((i: any) => i.productId && i.itemType !== 'COURSE').map((i: any) => i.productId);
    const courseIds = items.filter((i: any) => i.courseId || i.itemType === 'COURSE').map((i: any) => i.courseId || i.productId).filter(Boolean);

    const dbProducts = productIds.length > 0 
      ? await prisma.product.findMany({ where: { id: { in: productIds } } })
      : [];

    const dbCourses = courseIds.length > 0
      ? await prisma.course.findMany({ where: { id: { in: courseIds } } })
      : [];
    
    let subtotal = 0;
    let totalCogs = 0;

    const orderItemsData = items.map((i: any) => {
      if (i.itemType === 'COURSE' || i.courseId) {
        const cId = i.courseId || i.productId;
        const dbCourse = dbCourses.find((c: any) => c.id === cId);
        if (!dbCourse) throw new Error(`Course ${cId} not found`);
        const resolvedPrice = Number(dbCourse.price) || 0;
        subtotal += resolvedPrice * (i.quantity || 1);
        return {
          courseId: dbCourse.id,
          itemType: 'COURSE',
          quantity: i.quantity || 1,
          historicalItemPrice: resolvedPrice,
          historicalTitle: dbCourse.title,
          cogs: 0,
          isOffer: false
        };
      } else {
        const dbProduct = dbProducts.find((p: any) => p.id === i.productId);
        if (!dbProduct) throw new Error(`Product ${i.productId} not found`);
        if (dbProduct.stock < i.quantity) throw new Error(`الكمية المطلوبة غير متوفرة في المخزون للمنتج ${dbProduct.name}`);

        const { resolvedPrice, isOffer } = calculateProductPriceForUser(dbProduct, "CLIENT", false);

        subtotal += resolvedPrice * i.quantity;
        totalCogs += (dbProduct.cost || 0) * i.quantity;

        return {
          productId: i.productId,
          itemType: 'PRODUCT',
          quantity: i.quantity,
          historicalItemPrice: resolvedPrice,
          historicalTitle: dbProduct.name,
          cogs: dbProduct.cost || 0,
          isOffer
        };
      }
    });

    let discountAmount = 0;
    let appliedCouponId: string | null = null;

    if (couponCode) {
      const evalResult = await CouponEngineService.evaluateCouponForCart({
        couponCode,
        items,
        guestEmail: customer.email,
        userRole: "CLIENT",
        isApproved: false
      });

      if (!evalResult.valid) {
        return res.status(400).json({ error: evalResult.error || "كود الخصم غير صالح لهذا الطلب" });
      }

      discountAmount = evalResult.discountAmount || 0;
      appliedCouponId = evalResult.couponId || null;
    }

    const { globalShippingFee, freeShippingThreshold, isFreeShippingThresholdEnabled } = getSettingsCache();
    let historicalShippingFee = globalShippingFee;
    if (isFreeShippingThresholdEnabled && subtotal >= freeShippingThreshold) {
      historicalShippingFee = 0;
    }

    const taxCalc = await calculateTaxAndTotals({
      subtotal,
      shippingFee: historicalShippingFee,
      discountAmount
    });

    const historicalTax = taxCalc.taxAmount;
    const grandTotal = taxCalc.grandTotal;
    const taxSnapshot = taxCalc.taxSettingsSnapshot;

    const orderNumber = "ORD-" + Math.floor(10000 + Math.random() * 90000).toString();

    // 3. Pre-hash password for COD to prevent event-loop blocking inside the transaction
    let securePassword = "";
    let hashedPassword = "";
    if (paymentGateway === "COD") {
       const passData = await guestAutoRegistrationService.prepareGuestAccountData();
       securePassword = passData.securePassword;
       hashedPassword = passData.hashedPassword;
    }

    // 4. ATOMIC TRANSACTION: User Creation (if COD) + Order Creation + Inventory Decrement
    const result = await prisma.$transaction(async (tx) => {
      let finalUserId = null;
      let newUserObj = null;
      
      if (paymentGateway === "COD") {
         const existingUser = await tx.user.findUnique({ where: { email: customer.email } });
         if (existingUser) {
            throw new Error("EMAIL_ALREADY_REGISTERED"); // Controlled rollback
         }

         newUserObj = await tx.user.create({
           data: {
             email: customer.email,
             name: customer.name,
             password: hashedPassword,
             role: "CLIENT",
             isApproved: false,
             phone: customer.phone || '',
             city: customer.city || 'تسليم رقمي',
             address: customer.address || 'محتوى رقمي'
           }
         });
         finalUserId = newUserObj.id;
      }

      const order = await tx.order.create({
        data: {
          orderNumber, subtotal, discountAmount, historicalShippingFee,
          historicalTax, grandTotal, totalCogs, couponCode: discountAmount > 0 ? couponCode : null,
          historicalTaxName: taxSnapshot.taxName,
          historicalTaxRate: taxSnapshot.taxRate,
          historicalTaxType: taxSnapshot.taxType,
          historicalTaxInclusion: taxSnapshot.taxInclusion,
          historicalTaxNumber: taxSnapshot.taxNumber,
          paymentGateway, 
          phone: customer.phone || '0000000000', 
          city: customer.city || 'تسليم رقمي', 
          address: customer.address || 'محتوى رقمي', 
          notes: customer.notes,
          userId: finalUserId, guestEmail: customer.email, guestName: customer.name,
          idempotencyKey,
          items: { create: orderItemsData }
        },
        include: { items: true }
      });

      // Decrement Inventory safely within transaction ONLY for COD. For PayPal, defer to capture-order.
      if (paymentGateway === "COD") {
         const hasDigital = orderItemsData.some((i: any) => i.itemType === 'COURSE' || Boolean(i.courseId));
         if (hasDigital) {
            throw new Error("COD_RESTRICTED_FOR_DIGITAL_ITEMS");
         }
         for (const item of orderItemsData) {
            if (item.itemType === 'COURSE' && item.courseId && finalUserId) {
               await EntitlementsService.enrollUserInCourse(finalUserId, item.courseId, `guest_cod_${order.id}_${item.courseId}`);
            } else if (item.productId) {
               const updateResult = await tx.product.updateMany({
                 where: { id: item.productId, stock: { gte: item.quantity } },
                 data: { stock: { decrement: item.quantity } }
               });
               if (updateResult.count === 0) {
                 throw new Error(`INSUFFICIENT_STOCK:${item.productId}`);
               }
            }
         }
      }

      if (appliedCouponId && order.id) {
        await CouponEngineService.recordUsage({
          couponId: appliedCouponId,
          orderId: order.id,
          userId: finalUserId,
          guestEmail: customer.email,
          tx
        });
      }

      return { order, newUserObj };
    }, { timeout: 15000 }); 

    // 5. Post-transaction responses
    if (paymentGateway === "COD") {
       const authToken = jwt.sign(
         { userId: result.newUserObj!.id, role: result.newUserObj!.role },
         SECURITY_CONFIG.JWT_SECRET,
         { expiresIn: '7d' }
       );
       return res.json({ token: authToken, user: formatUserDTO(result.newUserObj), rawPassword: securePassword, order: formatOrderDTO(result.order) });
    } else {
       const token = jwt.sign({ guestOrderId: result.order.id }, SECURITY_CONFIG.JWT_SECRET, { expiresIn: '1h' });
       return res.json({ token, order: formatOrderDTO(result.order) });
    }

  } catch (error: any) {
    console.error("Guest Checkout Atomic Transaction Error:", error.stack || error);
    
    if (error.message === "COD_RESTRICTED_FOR_DIGITAL_ITEMS") {
       return res.status(422).json({ error: "الدفع عند الاستلام متاح حصرياً للطلبات التي تحتوي على منتجات مادية بنسبة 100%. لا يمكن استخدام الدفع عند الاستلام للطلبات التي تحتوي على دورات تدريبية أو منتجات رقمية.", code: "COD_NOT_ALLOWED" });
    }

    if (error.message === "EMAIL_ALREADY_REGISTERED") {
       return res.status(409).json({ requiresLogin: true, message: "Email already registered. Please log in." });
    }
    
    // Explicitly handle race-condition duplicates gracefully instead of crashing with 500
    if (error.code === 'P2002' && error.meta?.target?.includes('email')) {
       return res.status(409).json({ requiresLogin: true, message: "Email already registered. Please log in." });
    }

    if (error.message?.startsWith("INSUFFICIENT_STOCK:")) {
       return res.status(400).json({ error: "عذراً، بعض المنتجات نفدت كميتها أو لم تعد متوفرة." });
    }

    if (error.message && (error.message.includes("الكمية المطلوبة") || error.message.includes("not found"))) {
       return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ error: "Server error" });
  }
});

// DTO / Resource pattern for Portfolio objects (OWASP API Data Leakage Prevention & Least Privilege)
export function formatPortfolioDTO(item: any, requestedFields?: string[]) {
  if (!item) return null;

  const fullDTO = {
    id: item.id,
    title: item.title,
    description: item.description || '',
    image: item.image || '',
    images: item.images || null,
    status: item.status || 'PUBLISHED',
    category: item.category || null,
    clientName: item.clientName || null,
    completionDate: item.completionDate || null,
    projectDuration: item.projectDuration || null,
    displayOrder: item.displayOrder ?? 0,
    createdAt: item.createdAt
  };

  if (!requestedFields || requestedFields.length === 0) {
    return fullDTO;
  }

  // Selective Field Projection (Field Selection DTO)
  const filtered: any = { id: fullDTO.id };
  for (const field of requestedFields) {
    const trimmed = field.trim();
    if (trimmed in fullDTO) {
      filtered[trimmed] = (fullDTO as any)[trimmed];
    }
  }
  return filtered;
}

// Cache system for Portfolio
export let portfolioCacheManager = {
  cache: new Map<string, any>(),
  clearCache: () => {
    portfolioCacheManager.cache.clear();
  }
};

// Portfolio Categories API (API Splitting pattern to eliminate over-fetching)
router.get("/portfolio/categories", async (req, res, next) => {
  try {
    const cacheKey = "portfolio_categories_unique";
    if (portfolioCacheManager.cache.has(cacheKey)) {
      return res.json(portfolioCacheManager.cache.get(cacheKey));
    }

    const categories = await prisma.portfolio.findMany({
      where: { status: "PUBLISHED" },
      select: { category: true },
      distinct: ['category']
    });

    const categoryList = Array.from(
      new Set(categories.map(c => c.category).filter((c): c is string => Boolean(c) && c.trim() !== ''))
    );

    portfolioCacheManager.cache.set(cacheKey, categoryList);
    res.json(categoryList);
  } catch (error) {
    console.error("GET /portfolio/categories error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/portfolio", async (req, res, next) => {
  try {
    const { cursor, limit = '10', category, fields } = req.query;
    const limitNum = Math.min(50, Math.max(1, parseInt(limit as string, 10) || 10));
    
    const requestedFields = fields ? (fields as string).split(',') : undefined;
    const cacheKey = `${cursor || 'start'}_${limitNum}_${category || 'all'}_${fields || 'all'}`;

    if (portfolioCacheManager.cache.has(cacheKey)) {
      return res.json(portfolioCacheManager.cache.get(cacheKey));
    }

    const where: any = { status: "PUBLISHED" };
    if (category && category !== 'all') {
      where.category = category as string;
    }

    // Selective DB Level Field Projection (Principle of Least Privilege)
    let selectFields: any = {
      id: true,
      title: true,
      category: true,
      image: true,
      description: true,
      images: true,
      clientName: true,
      completionDate: true,
      projectDuration: true,
      displayOrder: true,
      createdAt: true
    };

    if (requestedFields && requestedFields.length > 0) {
      selectFields = { id: true };
      for (const f of requestedFields) {
        const trimmed = f.trim();
        if (['title', 'description', 'image', 'images', 'status', 'category', 'clientName', 'completionDate', 'projectDuration', 'displayOrder', 'createdAt'].includes(trimmed)) {
          selectFields[trimmed] = true;
        }
      }
    }

    const items = await prisma.portfolio.findMany({
      where,
      take: limitNum + 1, // Fetch one extra to determine if there are more
      ...(cursor ? { skip: 1, cursor: { id: cursor as string } } : {}),
      select: selectFields,
      orderBy: [
        { displayOrder: 'desc' },
        { createdAt: 'desc' }
      ]
    });

    let nextCursor: string | null = null;
    if (items.length > limitNum) {
      const nextItem = items.pop();
      nextCursor = nextItem!.id;
    }

    const sanitizedItems = items.map(item => formatPortfolioDTO(item, requestedFields));

    const responseData = { data: sanitizedItems, nextCursor };
    portfolioCacheManager.cache.set(cacheKey, responseData);

    res.json(responseData);
  } catch (error) {
    console.error("GET /portfolio error:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// Helper to sanitize User objects (DTO Pattern / Principle of Least Privilege)
function formatUserDTO(user: any) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isApproved: user.isApproved,
    phone: user.phone || null,
    city: user.city || null,
    address: user.address || null,
    avatar: user.avatar || null,
    accountStatus: user.accountStatus
  };
}

// Helper to sanitize Order objects (DTO Pattern)
function formatOrderDTO(order: any) {
  if (!order) return null;
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    historicalShippingFee: order.historicalShippingFee,
    historicalTax: order.historicalTax,
    grandTotal: order.grandTotal,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentGateway: order.paymentGateway,
    couponCode: order.couponCode,
    phone: order.phone,
    city: order.city,
    address: order.address,
    notes: order.notes,
    createdAt: order.createdAt,
    items: order.items ? order.items.map((item: any) => ({
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      historicalItemPrice: item.historicalItemPrice
    })) : []
  };
}

const couponValidationLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  message: { error: "تم تجاوز عدد محاولات التحقق من الكوبون. يرجى الانتظار دقيقة." }
});

// Universal World-Class Public Coupon Validation Handler (Supporting both Guests and Authenticated Users)
const handleValidateCoupon = async (req: any, res: any) => {
  try {
    const rawCode = req.body?.code || req.body?.couponCode || req.query?.code || req.query?.couponCode;
    if (!rawCode || typeof rawCode !== 'string' || !rawCode.trim()) {
      return res.status(400).json({ valid: false, error: "كود الخصم مطلوب" });
    }

    const code = String(rawCode).trim().toUpperCase();

    // Parse items from body or query string
    let rawItems = req.body?.items;
    if (!rawItems && req.query?.items) {
      try {
        rawItems = typeof req.query.items === 'string' ? JSON.parse(req.query.items) : req.query.items;
      } catch {
        rawItems = [];
      }
    }
    if (!Array.isArray(rawItems)) {
      rawItems = [];
    }

    // Standardize cart line items format for the engine
    const formattedItems: CartItemInput[] = rawItems.map((it: any) => {
      const isCourse = it.itemType === 'COURSE' || Boolean(it.courseId);
      const cId = it.courseId || (isCourse ? (it.productId || it.id) : undefined);
      const pId = !isCourse ? (it.productId || it.id) : undefined;
      return {
        productId: pId,
        courseId: cId,
        itemType: isCourse ? ('COURSE' as const) : ('PRODUCT' as const),
        quantity: Math.max(1, Number(it.quantity) || 1),
      };
    });

    let userId: string | null = null;
    let userRole = "CLIENT";
    let isApproved = false;

    // Optional Auth Token Extraction (Zero-Trust & Guest Friendly)
    const authHeader = req.headers["authorization"];
    const token = (authHeader && authHeader.split(" ")[1]) || req.cookies?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, SECURITY_CONFIG.JWT_SECRET) as any;
        if (decoded && decoded.id) {
          userId = String(decoded.id);
          const u = await userSecurityCache.getOrFetchUser(userId);
          if (u) {
            userRole = u.role;
            isApproved = u.isApproved;
          }
        }
      } catch {
        // Safe fallback to guest evaluation on missing/invalid token
      }
    }

    const guestEmail = req.body?.email || req.body?.customerEmail || req.body?.customer?.email || req.query?.email || null;

    const result = await CouponEngineService.evaluateCouponForCart({
      couponCode: code,
      items: formattedItems,
      userId,
      guestEmail: guestEmail ? String(guestEmail).trim().toLowerCase() : null,
      userRole,
      isApproved,
    });

    if (!result.valid) {
      return res.status(400).json({
        valid: false,
        error: result.error || "كود الخصم غير صالح أو منتهي الصلاحية",
        coupon: null
      });
    }

    return res.json({
      valid: true,
      coupon: {
        ...result,
        code,
      },
      ...result,
    });
  } catch (error) {
    console.error("Coupon validation error:", error);
    return res.status(500).json({ valid: false, error: "حدث خطأ أثناء التحقق من الكوبون" });
  }
};

// Public store coupon routes
router.post("/validate-coupon", couponValidationLimiter, handleValidateCoupon);
router.post("/coupons/validate", couponValidationLimiter, handleValidateCoupon);
router.post("/coupons/apply", couponValidationLimiter, handleValidateCoupon);
router.get("/validate-coupon", couponValidationLimiter, handleValidateCoupon);
router.get("/coupons/validate", couponValidationLimiter, handleValidateCoupon);

const cancelPendingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // max 10 cancellation attempts per IP per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "تم تجاوز الحد المسموح به من محاولات إلغاء الطلبات المعلقة، يرجى المحاولة لاحقاً" }
});

const handleCancelPendingOrder = async (req: any, res: any) => {
  // Prevent caching of security-sensitive operations
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");

  try {
    const rawOrderId = String(req.params.id || req.body?.orderId || req.query?.orderId || "").trim();
    const bodyEmail = String(req.body?.email || req.query?.email || "").trim().toLowerCase();

    // 1. Strict Input Sanitization & Format Validation
    if (!rawOrderId || !validator.isLength(rawOrderId, { min: 1, max: 100 }) || !validator.isAlphanumeric(rawOrderId, undefined, { ignore: '_-' })) {
      return res.status(400).json({ error: "رقم أو معرّف الطلب غير صالح" });
    }

    if (bodyEmail && (!validator.isLength(bodyEmail, { max: 255 }) || !validator.isEmail(bodyEmail))) {
      return res.status(400).json({ error: "صيغة البريد الإلكتروني غير صحيحة" });
    }

    // 2. Cryptographic Token Verification
    let authenticatedUserId: string | null = null;
    let authenticatedUserEmail: string | null = null;
    let tokenGuestOrderId: string | null = null;
    let isElevatedRole = false;

    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];
    if (token) {
      try {
        const decoded = jwt.verify(token, SECURITY_CONFIG.JWT_SECRET) as any;
        if (decoded?.id) authenticatedUserId = String(decoded.id);
        if (decoded?.email) authenticatedUserEmail = String(decoded.email).trim().toLowerCase();
        if (decoded?.guestOrderId) tokenGuestOrderId = String(decoded.guestOrderId);
        if (decoded?.role === "ADMIN" || decoded?.role === "SUPER_ADMIN") {
          isElevatedRole = true;
        }
      } catch (e) {
        // Token is invalid, expired, or malformed - treat as unauthenticated
      }
    }

    // 3. Database Order Lookup
    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { id: rawOrderId },
          { orderNumber: rawOrderId }
        ]
      },
      include: {
        items: true,
        user: { select: { id: true, email: true } }
      }
    });

    if (!order) {
      return res.status(404).json({ error: "الطلب غير موجود أو تم إلغاؤه مسبقاً" });
    }

    // 4. State & Payment Status Verification
    if (order.status === "CANCELLED") {
      return res.json({ success: true, message: "تم إلغاء الطلب المعلق بالفعل" });
    }

    if (order.status !== "PENDING") {
      return res.status(400).json({ error: "لا يمكن إلغاء الطلب إلا إذا كان في حالة معلقة" });
    }

    if (order.paymentStatus === "PAID" || order.paymentStatus === "COMPLETED") {
      return res.status(400).json({ error: "لا يمكن إلغاء الطلب لأنه تم سداد قيمته بنجاح" });
    }

    // 5. Anti-IDOR & Zero-Trust Ownership Authorization
    let isAuthorized = false;
    const effectiveEmail = bodyEmail || authenticatedUserEmail || "";

    if (isElevatedRole) {
      isAuthorized = true;
    } else if (order.userId) {
      // Order belongs to a registered user account:
      // High security constraint: An unauthenticated guest can NEVER cancel a registered account's order.
      if (authenticatedUserId && order.userId === authenticatedUserId) {
        isAuthorized = true;
      } else if (
        authenticatedUserEmail &&
        order.user?.email &&
        authenticatedUserEmail === order.user.email.trim().toLowerCase()
      ) {
        isAuthorized = true;
      } else {
        isAuthorized = false;
      }
    } else {
      // Order is a guest order (order.userId is null):
      // High security constraint: Must match cryptographically signed guest token OR exact guest email
      const guestOrderEmail = (order.guestEmail || "").trim().toLowerCase();
      
      if (tokenGuestOrderId && (tokenGuestOrderId === order.id || tokenGuestOrderId === order.orderNumber)) {
        isAuthorized = true;
      } else if (guestOrderEmail && effectiveEmail && effectiveEmail === guestOrderEmail) {
        isAuthorized = true;
      } else {
        isAuthorized = false;
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({ error: "غير مصرح لك بإلغاء هذا الطلب" });
    }

    // 6. Concurrency-Safe Atomic Database Transaction
    const transactionSuccess = await prisma.$transaction(async (tx) => {
      // Optimistic lock check: update only if still PENDING and unpaid
      const updateResult = await tx.order.updateMany({
        where: {
          id: order.id,
          status: "PENDING",
          paymentStatus: { notIn: ["PAID", "COMPLETED"] }
        },
        data: {
          status: "CANCELLED",
          paymentStatus: "CANCELLED"
        }
      });

      if (updateResult.count === 0) {
        return false;
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          oldStatus: order.status,
          newStatus: "CANCELLED",
          userId: authenticatedUserId || order.userId || null,
          reason: "إلغاء الطلب المعلق بواسطة العميل (تم اجتياز التحقق الأمني الكامل)"
        }
      });

      // If order contains courses, cancel any PENDING_PAYMENT enrollment
      if (order.userId && order.items && order.items.length > 0) {
        const courseIds = order.items.map((i: any) => i.courseId).filter(Boolean) as string[];
        if (courseIds.length > 0) {
          await tx.courseEnrollment.updateMany({
            where: {
              userId: order.userId,
              courseId: { in: courseIds },
              status: "PENDING_PAYMENT"
            },
            data: {
              status: "CANCELLED"
            }
          });
        }
      }

      return true;
    });

    if (!transactionSuccess) {
      return res.status(400).json({ error: "تعذر إلغاء الطلب، قد تكون حالة الطلب تغيرت أو تم سداده مسبقاً" });
    }

    return res.json({ success: true, message: "تم إلغاء الطلب المعلق بنجاح وبأمان تام" });
  } catch (error) {
    console.error("POST /orders/cancel-pending security error:", error);
    return res.status(500).json({ error: "حدث خطأ أثناء إلغاء الطلب المعلق" });
  }
};

router.post("/orders/:id/cancel-pending", cancelPendingLimiter, handleCancelPendingOrder);
router.post("/orders/cancel-pending", cancelPendingLimiter, handleCancelPendingOrder);
router.put("/orders/:id/cancel-pending", cancelPendingLimiter, handleCancelPendingOrder);
router.put("/orders/cancel-pending", cancelPendingLimiter, handleCancelPendingOrder);

// Protected store routes
router.use(authenticateToken);

router.post("/orders", orderFreezeMiddleware, validateRequest(authCheckoutSchema), async (req: AuthRequest, res, next) => {
  try {
    const { items, paymentGateway, customer, couponCode } = req.body;
    const userId = req.user!.id;
    const idempotencyKey = req.headers["idempotency-key"] as string | undefined;

    // Military-Grade Duplicate Course Purchase Prevention Guard
    const courseIdsInCart = items
      .filter((i: any) => i.itemType === 'COURSE' || i.courseId)
      .map((i: any) => i.courseId || i.productId)
      .filter((id: any): id is string => Boolean(id));

    if (courseIdsInCart.length > 0) {
      const userObj = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      const guardResult = await CoursePurchaseGuard.checkEligibility({
        userId,
        email: userObj?.email,
        courseIds: courseIdsInCart,
        ipAddress: (req.ip || req.headers['x-forwarded-for'] || '').toString(),
        userAgent: (req.headers['user-agent'] || '').toString()
      });

      if (!guardResult.eligible) {
        return res.status(409).json({
          error: guardResult.message || "لا يمكنك شراء بعض الدورات في السلة لأن لديك اشتراك أو طلب معلق مسبقاً.",
          code: "DUPLICATE_COURSE_PURCHASE_BLOCKED",
          blockedCourses: guardResult.blockedCourses
        });
      }
    }

    if (idempotencyKey) {
      const existingOrder = await prisma.order.findUnique({
        where: { idempotencyKey },
        include: { items: true }
      });
      if (existingOrder && existingOrder.status === "PENDING" && existingOrder.userId === userId) {
        return res.json(existingOrder);
      }
    }
    
    const { enableCod, enablePaypal, enableCybersource } = getSettingsCache();
    if (paymentGateway === "COD") {
      const codCheck = evaluateCodEligibility(items, enableCod);
      if (!codCheck.isEligible) {
        try {
          await prisma.auditLog.create({
            data: {
              userId,
              action: "COD_PAYMENT_BYPASS_ATTEMPT",
              details: JSON.stringify({ items, reason: codCheck.reason, path: req.originalUrl }),
              ipAddress: (req.ip || req.headers['x-forwarded-for'] || '').toString(),
              userAgent: (req.headers['user-agent'] || '').toString()
            }
          });
        } catch (auditErr) {
          console.error("Failed to record security audit log for COD bypass attempt:", auditErr);
        }

        return res.status(422).json({
          error: codCheck.reason || "الدفع عند الاستلام متاح فقط للمنتجات المادية 100%.",
          code: "COD_NOT_ALLOWED"
        });
      }
    }
    if (paymentGateway === "PAYPAL" && !enablePaypal) {
      return res.status(400).json({ error: "طريقة الدفع غير متاحة حالياً." });
    }
    if (paymentGateway === "CYBERSOURCE" && !enableCybersource) {
      return res.status(400).json({ error: "طريقة الدفع غير متاحة حالياً." });
    }
    
    // Fetch products and courses and verify prices on server
    const productIds = items.filter((i: any) => i.productId && i.itemType !== 'COURSE').map((i: any) => i.productId);
    const courseIds = items.filter((i: any) => i.courseId || i.itemType === 'COURSE').map((i: any) => i.courseId || i.productId).filter(Boolean);

    const dbProducts = productIds.length > 0 
      ? await prisma.product.findMany({ where: { id: { in: productIds } } })
      : [];

    const dbCourses = courseIds.length > 0
      ? await prisma.course.findMany({ where: { id: { in: courseIds } } })
      : [];

    const userForPricing = await prisma.user.findUnique({ where: { id: userId } });
    const userRole = userForPricing?.role || "CLIENT";
    const isApproved = userForPricing?.isApproved || false;

    let subtotal = 0;
    let totalCogs = 0;
    
    const orderItemsData = items.map((i: any) => {
      if (i.itemType === 'COURSE' || i.courseId) {
        const cId = i.courseId || i.productId;
        const dbCourse = dbCourses.find((c: any) => c.id === cId);
        if (!dbCourse) throw new Error(`Course ${cId} not found`);
        const resolvedPrice = Number(dbCourse.price) || 0;
        subtotal += resolvedPrice * (i.quantity || 1);
        return {
          courseId: dbCourse.id,
          itemType: 'COURSE',
          quantity: i.quantity || 1,
          historicalItemPrice: resolvedPrice,
          historicalTitle: dbCourse.title,
          cogs: 0,
          isOffer: false
        };
      } else {
        const dbProduct = dbProducts.find((p: any) => p.id === i.productId);
        if (!dbProduct) throw new Error(`Product ${i.productId} not found`);
        if (dbProduct.stock < i.quantity) throw new Error(`الكمية المطلوبة غير متوفرة في المخزون للمنتج ${dbProduct.name}`);

        const { resolvedPrice, isOffer } = calculateProductPriceForUser(dbProduct, userRole, isApproved);

        subtotal += resolvedPrice * i.quantity;
        totalCogs += (dbProduct.cost || 0) * i.quantity;

        return {
          productId: i.productId,
          itemType: 'PRODUCT',
          quantity: i.quantity,
          historicalItemPrice: resolvedPrice,
          historicalTitle: dbProduct.name,
          cogs: dbProduct.cost || 0,
          isOffer
        };
      }
    });

    let discountAmount = 0;
    let appliedCouponId: string | null = null;

    if (couponCode) {
      const evalResult = await CouponEngineService.evaluateCouponForCart({
        couponCode,
        items,
        userId,
        userRole,
        isApproved
      });

      if (!evalResult.valid) {
        return res.status(400).json({ error: evalResult.error || "كود الخصم غير صالح لهذا الطلب" });
      }

      discountAmount = evalResult.discountAmount || 0;
      appliedCouponId = evalResult.couponId || null;
    }

    const { globalShippingFee, freeShippingThreshold, isFreeShippingThresholdEnabled } = getSettingsCache();
    let historicalShippingFee = globalShippingFee;
    if (isFreeShippingThresholdEnabled && subtotal >= freeShippingThreshold) {
      historicalShippingFee = 0;
    }

    const taxCalcAuth = await calculateTaxAndTotals({
      subtotal,
      shippingFee: historicalShippingFee,
      discountAmount
    });

    const historicalTax = taxCalcAuth.taxAmount;
    const grandTotal = taxCalcAuth.grandTotal;
    const taxSnapshot = taxCalcAuth.taxSettingsSnapshot;

    const orderNumber = "ORD-" + Math.floor(10000 + Math.random() * 90000).toString();

    if (paymentGateway === "COD") {
       const order = await prisma.$transaction(async (tx) => {
         const hasDigital = orderItemsData.some((i: any) => i.itemType === 'COURSE' || Boolean(i.courseId));
         if (hasDigital) {
            throw new Error("COD_RESTRICTED_FOR_DIGITAL_ITEMS");
         }

         const newOrder = await tx.order.create({
           data: {
             userId, orderNumber, subtotal, discountAmount, historicalShippingFee,
             historicalTax, grandTotal, totalCogs, couponCode: discountAmount > 0 ? couponCode : null,
             historicalTaxName: taxSnapshot.taxName,
             historicalTaxRate: taxSnapshot.taxRate,
             historicalTaxType: taxSnapshot.taxType,
             historicalTaxInclusion: taxSnapshot.taxInclusion,
             historicalTaxNumber: taxSnapshot.taxNumber,
             paymentGateway, 
             phone: customer?.phone || userForPricing?.phone || null, 
             city: customer?.city || userForPricing?.city || null, 
             address: customer?.address || userForPricing?.address || null, 
             notes: customer?.notes || null,
             idempotencyKey,
             items: { create: orderItemsData }
           },
           include: { items: true }
         });

         for (const item of orderItemsData) {
            if (item.itemType === 'COURSE' && item.courseId && userId) {
               await EntitlementsService.enrollUserInCourse(userId, item.courseId, `auth_cod_${newOrder.id}_${item.courseId}`);
            } else if (item.productId) {
               const updateResult = await tx.product.updateMany({
                 where: { id: item.productId, stock: { gte: item.quantity } },
                 data: { stock: { decrement: item.quantity } }
               });
               if (updateResult.count === 0) {
                 throw new Error(`عذراً، بعض المنتجات نفدت كميتها أو لم تعد متوفرة: المنتج ${item.productId}`);
               }
            }
         }

         if (appliedCouponId) {
           await CouponEngineService.recordUsage({
             couponId: appliedCouponId,
             orderId: newOrder.id,
             userId,
             tx
           });
         }

         return newOrder;
       });

       NotificationService.createNotification({
         title: `طلب جديد #${order.orderNumber || '0000'}`,
         desc: `تم استلام طلب جديد بقيمة ${order.grandTotal} ${order.currency || '$'}`,
         type: 'ORDER',
         link: '/admin/orders',
         metadata: { orderId: order.id, grandTotal: order.grandTotal },
       }).catch(console.error);

       return res.json(formatOrderDTO(order));
    } else {
       const order = await prisma.$transaction(async (tx) => {
         const newOrder = await tx.order.create({
           data: {
             userId, orderNumber, subtotal, discountAmount, historicalShippingFee,
             historicalTax, grandTotal, totalCogs, couponCode: discountAmount > 0 ? couponCode : null,
             historicalTaxName: taxSnapshot.taxName,
             historicalTaxRate: taxSnapshot.taxRate,
             historicalTaxType: taxSnapshot.taxType,
             historicalTaxInclusion: taxSnapshot.taxInclusion,
             historicalTaxNumber: taxSnapshot.taxNumber,
             paymentGateway, 
             phone: customer?.phone || userForPricing?.phone || null, 
             city: customer?.city || userForPricing?.city || null, 
             address: customer?.address || userForPricing?.address || null, 
             notes: customer?.notes || null,
             idempotencyKey,
             items: { create: orderItemsData }
           },
           include: { items: true }
         });

         if (appliedCouponId) {
           await CouponEngineService.recordUsage({
             couponId: appliedCouponId,
             orderId: newOrder.id,
             userId,
             tx
           });
         }

         return newOrder;
       });

       NotificationService.createNotification({
         title: `طلب جديد #${order.orderNumber || '0000'}`,
         desc: `تم استلام طلب جديد بقيمة ${order.grandTotal} ${order.currency || '$'}`,
         type: 'ORDER',
         link: '/admin/orders',
         metadata: { orderId: order.id, grandTotal: order.grandTotal },
       }).catch(console.error);

       return res.json(formatOrderDTO(order));
    }
  } catch (error: any) {
    console.error(error);
    if (error.message === "COD_RESTRICTED_FOR_DIGITAL_ITEMS") {
       return res.status(422).json({ error: "الدفع عند الاستلام متاح حصرياً للطلبات التي تحتوي على منتجات مادية بنسبة 100%. لا يمكن استخدام الدفع عند الاستلام للطلبات التي تحتوي على دورات تدريبية أو منتجات رقمية.", code: "COD_NOT_ALLOWED" });
    }
    if (error.message && (error.message.includes("الكمية المطلوبة") || error.message.includes("نفدت كميتها") || error.message.includes("not found"))) {
       return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/orders/my", getMyOrders as any);

router.put("/orders/:id/cancel", cancelOrder as any);

router.get("/messages/my", async (req: AuthRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) return res.status(404).json({ error: "User not found" });
    
    // We fetch messages that either belong to this user's email
    const messages = await prisma.message.findMany({
      where: { email: user.email },
      orderBy: { createdAt: 'desc' }
    });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
