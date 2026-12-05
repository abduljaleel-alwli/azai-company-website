import { Router } from "express";
import { notifyDashboardClients } from "../admin.js";
import prisma from "../../models/prisma.js";
import { validateRequest } from "../../middlewares/validate.js";
import { categorySchema } from "../../../shared/validations.js";
import rateLimit from "express-rate-limit";
import { clearCategoriesCache } from "../store.js";
import { clearSeoCache } from "../../services/seo.service.js";
import { clearSsrCache } from "../../services/ssr.service.js";

export const router = Router();

// Rate limiter: Max 30 creation requests per minute per IP
const createLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  message: { error: "Too many requests to create categories, please try again later." }
});

router.post("/", createLimiter, validateRequest(categorySchema), async (req, res, next) => {
  try {
    const { name, image, description, parentId, isActive, sortOrder } = req.body;
    const c = await prisma.category.create({
      data: {
        name,
        ...(image !== undefined ? { image } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(parentId !== undefined ? { parentId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(sortOrder !== undefined ? { sortOrder } : {}),
      },
    });
    clearCategoriesCache();
    clearSeoCache();
    clearSsrCache();
    notifyDashboardClients();
    res.json(c);
  } catch(e) { next(e)}
});

router.put("/:id", validateRequest(categorySchema.partial()), async (req, res, next) => {
  try {
    const { name, image, description, parentId, isActive, sortOrder } = req.body;
    const c = await prisma.category.update({
      where: { id: req.params.id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(image !== undefined ? { image } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(parentId !== undefined ? { parentId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(sortOrder !== undefined ? { sortOrder } : {}),
      },
    });
    clearCategoriesCache();
    clearSeoCache();
    clearSsrCache();
    notifyDashboardClients();
    res.json(c);
  } catch(e: any) {
    if (e?.code === "P2025") {
      return res.status(404).json({ error: "التصنيف المطلوب غير موجود" });
    }
    next(e);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    // Pre-flight check: Cannot delete category if there are products
    const productCount = await prisma.product.count({
      where: { categoryId: req.params.id }
    });

    if (productCount > 0) {
      return res.status(400).json({ error: `You cannot delete this category because it is linked to ${productCount} products.`});
    }

    // Check if it has subcategories
    const childCount = await prisma.category.count({
      where: { parentId: req.params.id }
    });

    if (childCount > 0) {
      return res.status(400).json({ error: `You cannot delete this category because it has ${childCount} subcategories.`});
    }

    await prisma.category.delete({ where: { id: req.params.id } });
    clearCategoriesCache();
    clearSeoCache();
    clearSsrCache();
    notifyDashboardClients();
    res.json({ success: true });
  } catch(e: any) { 
    if (e?.code === "P2025") {
      return res.status(404).json({ error: "التصنيف المطلوب غير موجود" });
    }
    console.error("DELETE category error", e);
    res.status(500).json({ error: "Server error" });
  }
});
