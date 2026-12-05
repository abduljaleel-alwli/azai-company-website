import prisma from "../models/prisma.js";
import { Prisma } from "@prisma/client";
import { CURRENCY_CONFIG, formatPrice } from "../../shared/currency.js";

export interface CartItemInput {
  productId?: string;
  courseId?: string;
  itemType?: "PRODUCT" | "COURSE";
  quantity: number;
}

export interface CouponEvaluationResult {
  valid: boolean;
  couponId?: string;
  code?: string;
  scope?: "GLOBAL" | "COURSE_ONLY" | "PRODUCT_ONLY";
  type?: "PERCENTAGE" | "FIXED";
  value?: number;
  minOrderValue?: number;
  maxDiscount?: number | null;
  eligibleSubtotal?: number;
  discountAmount?: number;
  applicableItemIds?: string[];
  description?: string;
  error?: string;
}

export class CouponEngineService {
  /**
   * Evaluates coupon applicability on cart line items zero-trust on the server.
   */
  static async evaluateCouponForCart(params: {
    couponCode: string;
    items: CartItemInput[];
    userId?: string | null;
    guestEmail?: string | null;
    userRole?: string;
    isApproved?: boolean;
    tx?: Prisma.TransactionClient;
  }): Promise<CouponEvaluationResult> {
    const db = params.tx || prisma;
    const { couponCode, items, userId, guestEmail, userRole = "CLIENT", isApproved = false } = params;

    if (!couponCode || typeof couponCode !== "string" || !couponCode.trim()) {
      return { valid: false, error: "رمز الكوبون مطلوب" };
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return { valid: false, error: "السلة فارغة، لا يمكن تطبيق الكوبون" };
    }

    const cleanCode = couponCode.trim().toUpperCase();

    // 1. Fetch Coupon with Target Relations
    const coupon = await db.coupon.findUnique({
      where: { code: cleanCode },
      include: {
        targetCourses: { select: { courseId: true } },
        targetProducts: { select: { productId: true } },
        targetCategories: { select: { categoryId: true } },
      },
    });

    if (!coupon || !coupon.isActive) {
      return { valid: false, error: "كود الخصم غير صحيح أو ملغى حالياً" };
    }

    // 2. Check Dates
    const now = new Date();
    if (coupon.startDate && now < coupon.startDate) {
      return { valid: false, error: "كود الخصم غير متاح للاستخدام بعد" };
    }
    if (coupon.endDate && now > coupon.endDate) {
      return { valid: false, error: "كود الخصم منتهي الصلاحية" };
    }

    // 3. Check Global Usage Limit
    if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usageCount >= coupon.usageLimit) {
      return { valid: false, error: "عذراً، تم استنفاد الحد الأقصى المسموح به لاستخدام هذا الكوبون" };
    }

    // 4. Check Per-User Limit
    if (coupon.perUserLimit && coupon.perUserLimit > 0 && (userId || guestEmail)) {
      const userUsageCount = await db.couponUsage.count({
        where: {
          couponId: coupon.id,
          OR: [
            ...(userId ? [{ userId }] : []),
            ...(guestEmail ? [{ guestEmail }] : []),
          ],
        },
      });

      if (userUsageCount >= coupon.perUserLimit) {
        return { valid: false, error: "لقد استنفدت الحد الأقصى المسموح به لك لاستخدام هذا الكوبون" };
      }
    }

    // 5. Zero-Trust DB Resolution of Cart Prices & Types
    const productIds = items.filter((i) => (i.productId && i.itemType !== "COURSE")).map((i) => i.productId!);
    const courseIds = items.filter((i) => (i.courseId || i.itemType === "COURSE")).map((i) => (i.courseId || i.productId)!).filter(Boolean);

    const dbProducts = productIds.length > 0
      ? await db.product.findMany({
          where: { id: { in: productIds }, isArchived: false },
          select: { id: true, price: true, offerPrice: true, isOffer: true, categoryId: true },
        })
      : [];

    const dbCourses = courseIds.length > 0
      ? await db.course.findMany({
          where: { id: { in: courseIds } },
          select: { id: true, price: true },
        })
      : [];

    // Map resolved items
    const resolvedCart = items.map((item) => {
      if (item.itemType === "COURSE" || item.courseId) {
        const cId = item.courseId || item.productId;
        const foundCourse = dbCourses.find((c) => c.id === cId);
        return {
          id: cId!,
          type: "COURSE" as const,
          quantity: item.quantity || 1,
          price: foundCourse ? Number(foundCourse.price) || 0 : 0,
          categoryId: null,
        };
      } else {
        const foundProduct = dbProducts.find((p) => p.id === item.productId);
        let resolvedPrice = foundProduct ? Number(foundProduct.price) || 0 : 0;
        if (foundProduct && foundProduct.isOffer && foundProduct.offerPrice !== null && foundProduct.offerPrice !== undefined) {
          resolvedPrice = Number(foundProduct.offerPrice);
        }
        return {
          id: item.productId!,
          type: "PRODUCT" as const,
          quantity: item.quantity || 1,
          price: resolvedPrice,
          categoryId: foundProduct?.categoryId || null,
        };
      }
    });

    // 6. Evaluate Scope & Target Restrictions
    const targetCourseIds = new Set(coupon.targetCourses.map((tc) => tc.courseId));
    const targetProductIds = new Set(coupon.targetProducts.map((tp) => tp.productId));
    const targetCategoryIds = new Set(coupon.targetCategories.map((tc) => tc.categoryId));

    let qualifyingItems: typeof resolvedCart = [];

    if (coupon.scope === "COURSE_ONLY") {
      const courseItems = resolvedCart.filter((i) => i.type === "COURSE");
      if (courseItems.length === 0) {
        return {
          valid: false,
          error: "هذا الكوبون مخصص للدورات التدريبية فقط، والسلة لا تحتوي على أي دورات تعليمية",
        };
      }

      if (targetCourseIds.size > 0) {
        qualifyingItems = courseItems.filter((i) => targetCourseIds.has(i.id));
        if (qualifyingItems.length === 0) {
          return {
            valid: false,
            error: "هذا الكوبون مخصص لدورات تدريبية محددة غير موجودة في سلتك حالياً",
          };
        }
      } else {
        qualifyingItems = courseItems;
      }
    } else if (coupon.scope === "PRODUCT_ONLY") {
      const productItems = resolvedCart.filter((i) => i.type === "PRODUCT");
      if (productItems.length === 0) {
        return {
          valid: false,
          error: "هذا الكوبون مخصص لمنتجات المتجر فقط، والسلة لا تحتوي على منتجات متجر",
        };
      }

      if (targetProductIds.size > 0 || targetCategoryIds.size > 0) {
        qualifyingItems = productItems.filter((i) => {
          const matchesProduct = targetProductIds.has(i.id);
          const matchesCategory = i.categoryId ? targetCategoryIds.has(i.categoryId) : false;
          return matchesProduct || matchesCategory;
        });

        if (qualifyingItems.length === 0) {
          return {
            valid: false,
            error: "هذا الكوبون مخصص لمنتجات أو أقسام محددة بالمتجر غير مطابقة لسلتك الحالية",
          };
        }
      } else {
        qualifyingItems = productItems;
      }
    } else {
      // GLOBAL scope
      if (targetCourseIds.size > 0 || targetProductIds.size > 0 || targetCategoryIds.size > 0) {
        qualifyingItems = resolvedCart.filter((i) => {
          if (i.type === "COURSE") {
            return targetCourseIds.size === 0 || targetCourseIds.has(i.id);
          } else {
            const matchesProduct = targetProductIds.has(i.id);
            const matchesCategory = i.categoryId ? targetCategoryIds.has(i.categoryId) : false;
            return targetProductIds.size === 0 && targetCategoryIds.size === 0 ? true : (matchesProduct || matchesCategory);
          }
        });

        if (qualifyingItems.length === 0) {
          return {
            valid: false,
            error: "كود الخصم لا ينطبق على محتويات السلة الحالية",
          };
        }
      } else {
        qualifyingItems = resolvedCart;
      }
    }

    // 7. Calculate Qualifying Subtotal
    const qualifyingSubtotal = qualifyingItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

    if (qualifyingSubtotal <= 0) {
      return { valid: false, error: `المبلغ الخاضع للخصم هو 0 ${CURRENCY_CONFIG.symbolArabic}` };
    }

    // 8. Minimum Order Threshold Validation
    if (coupon.minOrderValue && coupon.minOrderValue > 0 && qualifyingSubtotal < coupon.minOrderValue) {
      return {
        valid: false,
        error: `الحد الأدنى لقيمة المنتجات المستهدفة لاستخدام هذا الكوبون هو ${formatPrice(coupon.minOrderValue)} (المتاح حالياً: ${formatPrice(qualifyingSubtotal)})`,
      };
    }

    // 9. Calculate Discount
    let discountAmount = 0;
    if (coupon.type === "PERCENTAGE") {
      discountAmount = (qualifyingSubtotal * coupon.value) / 100;
      if (coupon.maxDiscount && coupon.maxDiscount > 0) {
        discountAmount = Math.min(discountAmount, coupon.maxDiscount);
      }
    } else {
      discountAmount = Math.min(qualifyingSubtotal, coupon.value);
    }

    discountAmount = Math.round(discountAmount * 100) / 100;

    const applicableItemIds = Array.from(new Set(qualifyingItems.map((i) => i.id)));

    // Description
    let description = "";
    if (coupon.scope === "COURSE_ONLY") {
      description = `خصم ${coupon.type === "PERCENTAGE" ? `${coupon.value}%` : `${formatPrice(coupon.value)}`} مخصص للدورات التدريبية`;
    } else if (coupon.scope === "PRODUCT_ONLY") {
      description = `خصم ${coupon.type === "PERCENTAGE" ? `${coupon.value}%` : `${formatPrice(coupon.value)}`} مخصص لمنتجات المتجر`;
    } else {
      description = `خصم شامل ${coupon.type === "PERCENTAGE" ? `${coupon.value}%` : `${formatPrice(coupon.value)}`}`;
    }

    return {
      valid: true,
      couponId: coupon.id,
      code: coupon.code,
      scope: coupon.scope as any,
      type: coupon.type as any,
      value: coupon.value,
      minOrderValue: coupon.minOrderValue || 0,
      maxDiscount: coupon.maxDiscount,
      eligibleSubtotal: qualifyingSubtotal,
      discountAmount,
      applicableItemIds,
      description,
    };
  }

  /**
   * Atomically records coupon usage and increments the usage counter inside a transaction.
   */
  static async recordUsage(params: {
    couponId: string;
    orderId: string;
    userId?: string | null;
    guestEmail?: string | null;
    tx: Prisma.TransactionClient;
  }): Promise<void> {
    const { couponId, orderId, userId, guestEmail, tx } = params;

    // Check locking or counter safety
    const coupon = await tx.coupon.findUnique({
      where: { id: couponId },
      select: { id: true, usageLimit: true, usageCount: true },
    });

    if (!coupon) return;

    if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usageCount >= coupon.usageLimit) {
      throw new Error("عذراً، تم استنفاد الحد الأقصى لاستخدام الكوبون أثناء إتمام الطلب.");
    }

    // Increment count atomically
    await tx.coupon.update({
      where: { id: couponId },
      data: {
        usageCount: { increment: 1 },
      },
    });

    // Record Usage Log
    await tx.couponUsage.create({
      data: {
        couponId,
        orderId,
        userId: userId || null,
        guestEmail: guestEmail || null,
      },
    });
  }
}
