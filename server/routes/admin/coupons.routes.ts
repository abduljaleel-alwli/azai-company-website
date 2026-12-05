import { Router } from "express";
import prisma from "../../models/prisma.js";
import { notifyDashboardClients } from "../admin.js";
import { validateRequest } from "../../middlewares/validate.js";
import { couponSchema } from "../../../shared/validations.js";

export const router = Router();

// GET all coupons with full scope metadata and target details
router.get("/", async (req, res, next) => {
  try {
    const coupons = await prisma.coupon.findMany({
      include: {
        targetCourses: {
          select: {
            courseId: true,
            course: { select: { id: true, title: true, price: true } },
          },
        },
        targetProducts: {
          select: {
            productId: true,
            product: { select: { id: true, name: true, price: true } },
          },
        },
        targetCategories: {
          select: {
            categoryId: true,
            category: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: { usages: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = coupons.map((c) => ({
      ...c,
      targetCourseIds: c.targetCourses.map((tc) => tc.courseId),
      targetProductIds: c.targetProducts.map((tp) => tp.productId),
      targetCategoryIds: c.targetCategories.map((tc) => tc.categoryId),
    }));

    res.json(formatted);
  } catch (e) {
    next(e);
  }
});

// CREATE coupon with targets
router.post("/", validateRequest(couponSchema), async (req, res, next) => {
  try {
    const {
      code,
      type,
      value,
      scope = "GLOBAL",
      minOrderValue = 0,
      maxDiscount = null,
      usageLimit = null,
      perUserLimit = 1,
      startDate = null,
      endDate = null,
      isActive = true,
      targetCourseIds = [],
      targetProductIds = [],
      targetCategoryIds = [],
    } = req.body;

    const cleanCode = code.trim().toUpperCase();

    const existing = await prisma.coupon.findUnique({ where: { code: cleanCode } });
    if (existing) {
      return res.status(400).json({ error: "كود الخصم هذا مستخدم بالفعل، يرجى كتابة كود جديد" });
    }

    const created = await prisma.$transaction(async (tx) => {
      const newCoupon = await tx.coupon.create({
        data: {
          code: cleanCode,
          type,
          value: Number(value),
          scope,
          minOrderValue: minOrderValue !== null ? Number(minOrderValue) : null,
          maxDiscount: maxDiscount !== null ? Number(maxDiscount) : null,
          usageLimit: usageLimit !== null ? Number(usageLimit) : null,
          perUserLimit: perUserLimit !== null ? Number(perUserLimit) : 1,
          startDate: startDate ? new Date(startDate) : null,
          endDate: endDate ? new Date(endDate) : null,
          isActive: Boolean(isActive),
        },
      });

      if (scope === "COURSE_ONLY" && Array.isArray(targetCourseIds) && targetCourseIds.length > 0) {
        await tx.couponTargetCourse.createMany({
          data: targetCourseIds.map((courseId: string) => ({
            couponId: newCoupon.id,
            courseId,
          })),
        });
      }

      if (scope === "PRODUCT_ONLY") {
        if (Array.isArray(targetProductIds) && targetProductIds.length > 0) {
          await tx.couponTargetProduct.createMany({
            data: targetProductIds.map((productId: string) => ({
              couponId: newCoupon.id,
              productId,
            })),
          });
        }
        if (Array.isArray(targetCategoryIds) && targetCategoryIds.length > 0) {
          await tx.couponTargetCategory.createMany({
            data: targetCategoryIds.map((categoryId: string) => ({
              couponId: newCoupon.id,
              categoryId,
            })),
          });
        }
      }

      return newCoupon;
    });

    notifyDashboardClients();
    res.status(201).json(created);
  } catch (e) {
    next(e);
  }
});

// UPDATE coupon
router.put("/:id", validateRequest(couponSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      code,
      type,
      value,
      scope = "GLOBAL",
      minOrderValue = 0,
      maxDiscount = null,
      usageLimit = null,
      perUserLimit = 1,
      startDate = null,
      endDate = null,
      isActive = true,
      targetCourseIds = [],
      targetProductIds = [],
      targetCategoryIds = [],
    } = req.body;

    const cleanCode = code.trim().toUpperCase();

    const existingOther = await prisma.coupon.findFirst({
      where: { code: cleanCode, NOT: { id } },
    });
    if (existingOther) {
      return res.status(400).json({ error: "كود الخصم هذا مستخدم بواسطة كوبون آخر" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Clear old target mappings
      await tx.couponTargetCourse.deleteMany({ where: { couponId: id } });
      await tx.couponTargetProduct.deleteMany({ where: { couponId: id } });
      await tx.couponTargetCategory.deleteMany({ where: { couponId: id } });

      const updatedCoupon = await tx.coupon.update({
        where: { id },
        data: {
          code: cleanCode,
          type,
          value: Number(value),
          scope,
          minOrderValue: minOrderValue !== null ? Number(minOrderValue) : null,
          maxDiscount: maxDiscount !== null ? Number(maxDiscount) : null,
          usageLimit: usageLimit !== null ? Number(usageLimit) : null,
          perUserLimit: perUserLimit !== null ? Number(perUserLimit) : 1,
          startDate: startDate ? new Date(startDate) : null,
          endDate: endDate ? new Date(endDate) : null,
          isActive: Boolean(isActive),
        },
      });

      if (scope === "COURSE_ONLY" && Array.isArray(targetCourseIds) && targetCourseIds.length > 0) {
        await tx.couponTargetCourse.createMany({
          data: targetCourseIds.map((courseId: string) => ({
            couponId: id,
            courseId,
          })),
        });
      }

      if (scope === "PRODUCT_ONLY") {
        if (Array.isArray(targetProductIds) && targetProductIds.length > 0) {
          await tx.couponTargetProduct.createMany({
            data: targetProductIds.map((productId: string) => ({
              couponId: id,
              productId,
            })),
          });
        }
        if (Array.isArray(targetCategoryIds) && targetCategoryIds.length > 0) {
          await tx.couponTargetCategory.createMany({
            data: targetCategoryIds.map((categoryId: string) => ({
              couponId: id,
              categoryId,
            })),
          });
        }
      }

      return updatedCoupon;
    });

    notifyDashboardClients();
    res.json(updated);
  } catch (e) {
    next(e);
  }
});

// DELETE coupon
router.delete("/:id", async (req, res, next) => {
  try {
    await prisma.coupon.delete({ where: { id: req.params.id } });
    notifyDashboardClients();
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});
