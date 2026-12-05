import { Router } from "express";
import prisma from "../../models/prisma.js";
import { validateRequest } from "../../middlewares/validate.js";
import { productSchema, updateProductSchema } from "../../../shared/validations.js";
import { notifyDashboardClients } from "../admin.js";
import { AuthRequest } from "../../middlewares/auth.js";
import { clearProductsCache } from "../store.js";
import { clearSeoCache } from "../../services/seo.service.js";
import { clearSsrCache } from "../../services/ssr.service.js";
import { formatProductDTO, getProductSelectFields } from "../../services/productSerializer.js";

export const router = Router();

// GET all products with server-side pagination (ignoring soft-deleted by default, but admins can filter)
router.get("/", async (req: AuthRequest, res, next) => {
  try {
    const userRole = req.user?.role || "SUPER_ADMIN";
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit as string) || 20));
    const skip = (page - 1) * limit;

    const { search, categoryId, minPrice, maxPrice, fields } = req.query;

    const where: any = { isArchived: false };

    if (search) {
      where.OR = [
        { name: { contains: search as string } },
        { sku: { contains: search as string } }
      ];
    }
    
    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = parseFloat(minPrice as string);
      if (maxPrice) where.price.lte = parseFloat(maxPrice as string);
    }

    const selectFields = getProductSelectFields(userRole, true);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        select: selectFields,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.count({ where })
    ]);

    const requestedFields = fields ? (fields as string).split(",") : undefined;
    const transformed = products.map((p) => formatProductDTO(p, userRole, true, requestedFields));

    res.json({ products: transformed, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const userRole = req.user?.role || "SUPER_ADMIN";
    const selectFields = getProductSelectFields(userRole, true);

    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      select: selectFields
    });
    if (!product || (product as any).isArchived) {
      return res.status(404).json({ error: "Product not found" });
    }
    const transformed = formatProductDTO(product, userRole, true);
    res.json(transformed);
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/", validateRequest(productSchema), async (req: AuthRequest, res, next) => {
  try {
    const data = req.body;
    const adminId = req.user!.id;

    // Strict Category Database Integrity Check
    const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!category) {
      return res.status(400).json({ error: "القسم المحدد غير موجود في قاعدة البيانات" });
    }

    // SKU Uniqueness Check if SKU is provided
    const cleanSku = data.sku && data.sku.trim() ? data.sku.trim() : null;
    if (cleanSku) {
      const existingSku = await prisma.product.findUnique({ where: { sku: cleanSku } });
      if (existingSku) {
        return res.status(400).json({ error: `رمز المنتج (SKU: ${cleanSku}) مستخدم بالفعل لمنتج آخر` });
      }
    }
    
    // Strict Payload Mapping
    const p = await prisma.product.create({ 
      data: {
        name: data.name,
        description: data.description || '',
        categoryId: data.categoryId,
        sku: cleanSku,
        stock: data.stock || 0,
        cost: data.cost || 0,
        price: data.price,
        image: data.image || '',
        isFeatured: data.isFeatured || false,
        isOffer: data.isOffer || false,
        isFeaturedOffer: data.isFeaturedOffer || false,
        offerPrice: data.offerPrice || null,
      } 
    });

    await prisma.productAuditLog.create({
      data: {
        productId: p.id,
        adminId: adminId,
        action: "CREATE_PRODUCT",
        newValues: JSON.stringify(p)
      }
    });

    clearProductsCache();
    clearSeoCache();
    clearSsrCache();
    notifyDashboardClients();
    res.json(formatProductDTO(p, req.user?.role || "SUPER_ADMIN", true));
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: "رمز المنتج (SKU) مستخدم من قبل، يرجى إدخال رمز فريد." });
    }
    if (error.code === 'P2003') {
      return res.status(400).json({ error: "القسم المختار غير صحيح أو محذوف." });
    }
    console.error("POST /admin/products error:", error);
    res.status(500).json({ error: error.message || "حدث خطأ أثناء إنشاء المنتج" });
  }
});

router.put("/:id", validateRequest(updateProductSchema), async (req: AuthRequest, res, next) => {
  try {
    const data = req.body;
    const adminId = req.user!.id;

    // Fetch old product for audit
    const oldProduct = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!oldProduct) return res.status(404).json({ error: "Product not found" });

    // Strict Payload Mapping
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;
    if (data.sku !== undefined) updateData.sku = data.sku || null;
    if (data.stock !== undefined) updateData.stock = data.stock;
    if (data.cost !== undefined) updateData.cost = data.cost;
    if (data.price !== undefined) updateData.price = data.price;
    if (data.image !== undefined) updateData.image = data.image;
    if (data.isFeatured !== undefined) updateData.isFeatured = data.isFeatured;
    if (data.isOffer !== undefined) updateData.isOffer = data.isOffer;
    if (data.isFeaturedOffer !== undefined) updateData.isFeaturedOffer = data.isFeaturedOffer;
    if (data.offerPrice !== undefined) updateData.offerPrice = data.offerPrice || null;

    const p = await prisma.product.update({ 
      where: { id: req.params.id }, 
      data: updateData 
    });

    await prisma.productAuditLog.create({
      data: {
        productId: p.id,
        adminId: adminId,
        action: "UPDATE_PRODUCT",
        oldValues: JSON.stringify(oldProduct),
        newValues: JSON.stringify(p)
      }
    });

    clearProductsCache();
    clearSeoCache();
    clearSsrCache();
    notifyDashboardClients();
    res.json(formatProductDTO(p, req.user?.role || "SUPER_ADMIN", true));
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const adminId = req.user!.id;
    // Soft Delete Implementation
    const p = await prisma.product.update({ 
      where: { id: req.params.id },
      data: { isArchived: true }
    });

    await prisma.productAuditLog.create({
      data: {
        productId: p.id,
        adminId: adminId,
        action: "SOFT_DELETE_PRODUCT",
      }
    });

    clearProductsCache();
    clearSeoCache();
    clearSsrCache();
    notifyDashboardClients();
    res.json({ success: true, message: "Product archived securely" });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});
