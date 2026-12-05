import prisma from "../models/prisma.js";
import { getSettingsCache } from "../services/settingsCache.js";
import { calculateTaxAndTotals } from "../services/tax.service.js";
import { CouponEngineService } from "../services/couponEngine.service.js";
import { CoursePurchaseGuard } from "../services/lms/coursePurchaseGuard.js";
import { evaluateCodEligibility } from "../../shared/validations.js";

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

export interface PreparedOrderItem {
  productId?: string;
  courseId?: string;
  itemType: 'PRODUCT' | 'COURSE';
  quantity: number;
  historicalItemPrice: number;
  historicalTitle: string;
  cogs: number;
  isOffer: boolean;
}

export interface CheckoutCalculationInput {
  items: Array<{
    productId?: string;
    courseId?: string;
    itemType?: 'PRODUCT' | 'COURSE';
    quantity: number;
  }>;
  couponCode?: string | null;
  userId?: string | null;
  customerEmail?: string | null;
  userRole?: string;
  isApproved?: boolean;
  paymentGateway?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface CheckoutCalculationResult {
  orderItemsData: PreparedOrderItem[];
  subtotal: number;
  totalCogs: number;
  discountAmount: number;
  appliedCouponId: string | null;
  historicalShippingFee: number;
  historicalTax: number;
  grandTotal: number;
  taxSnapshot: {
    taxName?: string;
    taxRate: number;
    taxType: string;
    taxInclusion: string;
    taxNumber?: string;
  };
  hasPhysicalProducts: boolean;
  hasDigitalProducts: boolean;
  orderNumber: string;
}

export class CheckoutCalculationService {
  /**
   * Enterprise Order Calculation & Pre-Payment Guard
   * Verifies catalog prices, active stock, coupon discounts, taxes, and duplicate course enrollments.
   */
  static async calculateAndVerify(input: CheckoutCalculationInput): Promise<CheckoutCalculationResult> {
    const {
      items,
      couponCode,
      userId,
      customerEmail,
      userRole = "CLIENT",
      isApproved = false,
      paymentGateway,
      ipAddress = '',
      userAgent = ''
    } = input;

    if (!items || !Array.isArray(items) || items.length === 0) {
      throw new Error("سلة المشتريات فارغة.");
    }

    // 1. Guard against duplicate course purchases
    const courseIdsInCart = items
      .filter((i: any) => i.itemType === 'COURSE' || i.courseId)
      .map((i: any) => i.courseId || i.productId)
      .filter((id: any): id is string => Boolean(id));

    if (courseIdsInCart.length > 0) {
      const guardResult = await CoursePurchaseGuard.checkEligibility({
        userId: userId || undefined,
        email: customerEmail || undefined,
        courseIds: courseIdsInCart,
        ipAddress,
        userAgent
      });

      if (!guardResult.eligible) {
        const err: any = new Error(guardResult.message || "لا يمكنك شراء بعض الدورات في السلة لأن لديك اشتراك مسبقاً.");
        err.code = "DUPLICATE_COURSE_PURCHASE_BLOCKED";
        err.blockedCourses = guardResult.blockedCourses;
        err.status = 409;
        throw err;
      }
    }

    // 2. Fetch products and courses from DB
    const productIds = items
      .filter((i: any) => i.productId && i.itemType !== 'COURSE')
      .map((i: any) => i.productId);

    const courseIds = items
      .filter((i: any) => i.courseId || i.itemType === 'COURSE')
      .map((i: any) => i.courseId || i.productId)
      .filter(Boolean);

    const [dbProducts, dbCourses] = await Promise.all([
      productIds.length > 0 ? prisma.product.findMany({ where: { id: { in: productIds } } }) : [],
      courseIds.length > 0 ? prisma.course.findMany({ where: { id: { in: courseIds } } }) : []
    ]);

    let subtotal = 0;
    let totalCogs = 0;

    const orderItemsData: PreparedOrderItem[] = items.map((i: any) => {
      if (i.itemType === 'COURSE' || i.courseId) {
        const cId = i.courseId || i.productId;
        const dbCourse = dbCourses.find((c: any) => c.id === cId);
        if (!dbCourse) {
          const notFoundErr: any = new Error(`الدورة التدريبية غير موجودة: ${cId}`);
          notFoundErr.status = 400;
          throw notFoundErr;
        }
        const resolvedPrice = Number(dbCourse.price) || 0;
        const qty = i.quantity || 1;
        subtotal += resolvedPrice * qty;
        return {
          courseId: dbCourse.id,
          itemType: 'COURSE',
          quantity: qty,
          historicalItemPrice: resolvedPrice,
          historicalTitle: dbCourse.title,
          cogs: 0,
          isOffer: false
        };
      } else {
        const dbProduct = dbProducts.find((p: any) => p.id === i.productId);
        if (!dbProduct) {
          const notFoundErr: any = new Error(`المنتج غير موجود: ${i.productId}`);
          notFoundErr.status = 400;
          throw notFoundErr;
        }
        if (dbProduct.stock < i.quantity) {
          const stockErr: any = new Error(`الكمية المطلوبة غير متوفرة في المخزون للمنتج ${dbProduct.name}`);
          stockErr.status = 400;
          throw stockErr;
        }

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

    // 3. Evaluate Coupon Discount
    let discountAmount = 0;
    let appliedCouponId: string | null = null;

    if (couponCode && typeof couponCode === 'string' && couponCode.trim()) {
      const evalResult = await CouponEngineService.evaluateCouponForCart({
        couponCode: couponCode.trim(),
        items,
        userId: userId || null,
        guestEmail: customerEmail || null,
        userRole,
        isApproved
      });

      if (!evalResult.valid) {
        const couponErr: any = new Error(evalResult.error || "كود الخصم غير صالح لهذا الطلب");
        couponErr.status = 400;
        throw couponErr;
      }

      discountAmount = evalResult.discountAmount || 0;
      appliedCouponId = evalResult.couponId || null;
    }

    // 4. Shipping Calculation
    const { globalShippingFee, freeShippingThreshold, isFreeShippingThresholdEnabled } = getSettingsCache();
    let historicalShippingFee = globalShippingFee;
    if (isFreeShippingThresholdEnabled && subtotal >= freeShippingThreshold) {
      historicalShippingFee = 0;
    }

    // 5. Tax Calculation
    const taxCalc = await calculateTaxAndTotals({
      subtotal,
      shippingFee: historicalShippingFee,
      discountAmount
    });

    const historicalTax = taxCalc.taxAmount;
    const grandTotal = taxCalc.grandTotal;
    const taxSnapshot = taxCalc.taxSettingsSnapshot;

    const hasPhysicalProducts = orderItemsData.some(i => i.itemType === 'PRODUCT' || Boolean(i.productId));
    const hasDigitalProducts = orderItemsData.some(i => i.itemType === 'COURSE' || Boolean(i.courseId));

    if (paymentGateway?.toUpperCase() === "COD" && hasDigitalProducts) {
      const codErr: any = new Error("الدفع عند الاستلام متاح حصرياً للطلبات التي تحتوي على منتجات مادية بنسبة 100%.");
      codErr.code = "COD_NOT_ALLOWED";
      codErr.status = 422;
      throw codErr;
    }

    const orderNumber = "ORD-" + Math.floor(10000 + Math.random() * 90000).toString();

    return {
      orderItemsData,
      subtotal,
      totalCogs,
      discountAmount,
      appliedCouponId,
      historicalShippingFee,
      historicalTax,
      grandTotal,
      taxSnapshot,
      hasPhysicalProducts,
      hasDigitalProducts,
      orderNumber
    };
  }
}
