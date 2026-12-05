import { Router } from "express";
import { authenticateToken } from "../middlewares/auth.js";
import { PaymentFactory } from "../services/payment/PaymentFactory.js";
import prisma from "../models/prisma.js";
import jwt from "jsonwebtoken";
import { guestAutoRegistrationService } from "../services/guestAuth.service.js";
import { EntitlementsService } from "../modules/lms/entitlements/entitlements.service.js";
import { CoursePurchaseGuard } from "../services/lms/coursePurchaseGuard.js";
import { SECURITY_CONFIG } from "../config/security.config.js";
import { clearProductsCache } from "./store.js"; // if needed
import { CURRENCY_CONFIG } from "../../shared/currency.js";
import { evaluateCodEligibility } from "../../shared/validations.js";
import { CheckoutCalculationService } from "../services/checkoutCalculation.service.js";
import { getSettingsCache } from "../services/settingsCache.js";
import { dispatchOrderConfirmationEmailAsync } from "../services/mail.service.js";

const router = Router();

const optionalPaymentAuth = async (req: any, res: any, next: any) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return next();
  }

  jwt.verify(token, SECURITY_CONFIG.JWT_SECRET, async (err: any, decoded: any) => {
    if (err || !decoded) {
      return next();
    }

    if (decoded.guestOrderId) {
      req.guestOrderId = decoded.guestOrderId;
      return next();
    }

    if (decoded.id) {
      try {
        const liveUser = await prisma.user.findUnique({
          where: { id: decoded.id },
          select: { id: true, role: true, isApproved: true, accountStatus: true, email: true, name: true, phone: true, city: true, address: true }
        });
        if (liveUser && liveUser.accountStatus !== 'BANNED' && liveUser.accountStatus !== 'SUSPENDED') {
          req.user = liveUser;
        }
      } catch (e) {
        // Continue unauthenticated on lookup error
      }
    }
    next();
  });
};

const authenticatePaymentRequest = async (req: any, res: any, next: any) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  
  if (!token) return res.status(401).json({ error: "Unauthorized: No token provided" });
  
  jwt.verify(token, SECURITY_CONFIG.JWT_SECRET, async (err: any, decoded: any) => {
    if (err) return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
    
    if (decoded.guestOrderId) {
       req.guestOrderId = decoded.guestOrderId;
       next();
    } else {
       try {
         // Selective Eager Loading / Principle of Least Privilege: Fetch strictly required security fields
         const liveUser = await prisma.user.findUnique({ 
           where: { id: decoded.id },
           select: { id: true, role: true, accountStatus: true }
         });
         if (!liveUser) return res.status(401).json({ error: "Unauthorized: User not found" });
         if (liveUser.accountStatus === 'BANNED' || liveUser.accountStatus === 'SUSPENDED') {
           return res.status(403).json({ error: "Account suspended" });
         }
         req.user = { id: decoded.id, role: liveUser.role };
         next();
       } catch (e) {
         res.status(500).json({ error: "Server error" });
       }
    }
  });
};

// DTO / Resource Transformer for Payment Configuration (Principle of Least Privilege & OWASP API Security)
function formatPaymentConfigDTO(settings: any, requestedFields?: string[]) {
  if (!settings) return null;

  const isValidString = (val?: string | null): boolean => {
    if (!val) return false;
    const v = val.trim();
    if (/^v\d+\.aesgcm256\./i.test(v)) return false;
    return v.length >= 3 && v !== 'null' && v !== 'undefined';
  };

  const hasPaypalCredentials = Boolean(
    settings.enablePaypal &&
    isValidString(settings.paypalClientId) &&
    isValidString(settings.paypalClientSecret)
  );

  const hasCybersourceCredentials = Boolean(
    settings.enableCybersource &&
    isValidString(settings.cybersourceMerchantId) &&
    isValidString(settings.cybersourceKeyId) &&
    isValidString(settings.cybersourceSecretKey)
  );

  // Safe public fields mapping
  const dto: Record<string, any> = {
    clientId: hasPaypalCredentials ? (settings.paypalClientId || null) : null,
    enablePaypal: hasPaypalCredentials,
    enableCod: !!settings.enableCod,
    enableCybersource: hasCybersourceCredentials,
    paypalMode: settings.paypalMode || 'sandbox',
    cybersourceMode: settings.cybersourceMode || 'test'
  };

  if (requestedFields && requestedFields.length > 0) {
    const filtered: Record<string, any> = {};
    for (const field of requestedFields) {
      if (field in dto) {
        filtered[field] = dto[field];
      }
    }
    return filtered;
  }
  return dto;
}

// Public Endpoint: Get Payment Configuration with Selective Eager Loading & Field Selection
router.get("/config", async (req, res) => {
  try {
    let requestedFields: string[] = [];
    if (req.query.fields && typeof req.query.fields === 'string') {
      requestedFields = req.query.fields.split(',').map(f => f.trim());
    }

    // Selective Eager Loading at DB Level: Select required verification fields
    let settings = await prisma.paymentSettings.findUnique({
      where: { id: "CURRENT_PAYMENT_SETTINGS" },
      select: {
        enablePaypal: true,
        paypalClientId: true,
        paypalClientSecret: true,
        enableCod: true,
        enableCybersource: true,
        cybersourceMerchantId: true,
        cybersourceKeyId: true,
        cybersourceSecretKey: true,
        paypalMode: true,
        cybersourceMode: true
      }
    });
    
    if (!settings) {
      // Graceful fallback and auto-creation if not exists
      settings = await prisma.paymentSettings.upsert({
        where: { id: "CURRENT_PAYMENT_SETTINGS" },
        update: {},
        create: {
          id: "CURRENT_PAYMENT_SETTINGS",
          enableCod: true,
          enablePaypal: false,
          enableCybersource: false,
          paypalMode: 'sandbox',
          cybersourceMode: 'test'
        },
        select: {
          enablePaypal: true,
          paypalClientId: true,
          paypalClientSecret: true,
          enableCod: true,
          enableCybersource: true,
          cybersourceMerchantId: true,
          cybersourceKeyId: true,
          cybersourceSecretKey: true,
          paypalMode: true,
          cybersourceMode: true
        }
      });
    }

    const safeConfig = formatPaymentConfigDTO(settings, requestedFields);
    res.json(safeConfig);
  } catch(e) {
    console.error("Failed to fetch payment config:", e);
    res.status(500).json({ error: "Server error" });
  }
});

// 1. Enterprise Decoupled Capture Context / Transient Session Endpoint (Shopify/Stripe Standard)
// Generates CyberSource Capture Context immediately for guest/authenticated carts with zero database writes / zero orphan orders.
router.post("/setup-transient-session", optionalPaymentAuth, async (req, res) => {
  try {
    const { items, couponCode, amount, currency, payerData } = req.body;
    const user = (req as any).user;

    const pSettings = await prisma.paymentSettings.findUnique({
      where: { id: "CURRENT_PAYMENT_SETTINGS" },
      select: { enableCybersource: true }
    });
    if (!pSettings?.enableCybersource) {
      return res.status(400).json({
        error: "بوابة الدفع البنك العربي (CyberSource) غير مفعلة حالياً.",
        code: "GATEWAY_DISABLED"
      });
    }

    let calculatedAmount = Number(amount) || 0;
    let resolvedCurrency = (currency || CURRENCY_CONFIG.code || "ILS").toUpperCase();
    let preparedItems: any[] = [];

    if (items && Array.isArray(items) && items.length > 0) {
      try {
        const calcResult = await CheckoutCalculationService.calculateAndVerify({
          items,
          couponCode,
          userId: user?.id,
          customerEmail: user?.email || payerData?.email,
          userRole: user?.role || "CLIENT",
          isApproved: user?.isApproved || false,
          paymentGateway: "CYBERSOURCE",
          ipAddress: (req.ip || req.headers['x-forwarded-for'] || '').toString(),
          userAgent: (req.headers['user-agent'] || '').toString()
        });
        calculatedAmount = calcResult.grandTotal;
        preparedItems = calcResult.orderItemsData;
      } catch (calcErr: any) {
        if (calcErr.code === "DUPLICATE_COURSE_PURCHASE_BLOCKED") {
          return res.status(409).json({
            error: calcErr.message,
            code: calcErr.code,
            blockedCourses: calcErr.blockedCourses
          });
        }
        if (calculatedAmount <= 0) {
          calculatedAmount = 1;
        }
      }
    }

    if (calculatedAmount <= 0) {
      calculatedAmount = 1;
    }

    const clientOrigin = payerData?.origin || req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : null) || process.env.APP_URL;
    const transientSessionId = `SESS_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const providerPayerData = {
      ...payerData,
      origin: clientOrigin,
      email: payerData?.email || user?.email,
      name: payerData?.name || user?.name,
      phone: payerData?.phone || user?.phone,
      city: payerData?.city || user?.city,
      address: payerData?.address || user?.address,
      items: preparedItems.length > 0 ? preparedItems : payerData?.items,
      ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1'
    };

    const provider = PaymentFactory.getProvider("CYBERSOURCE");
    const result = await provider.createOrder(calculatedAmount, transientSessionId, resolvedCurrency, providerPayerData);

    res.json({
      transientSessionId,
      captureContext: result.captureContext,
      sdkUrl: result.sdkUrl,
      clientLibraryIntegrity: result.clientLibraryIntegrity,
      mode: result.mode,
      clientReferenceCode: result.clientReferenceCode || transientSessionId,
      amount: calculatedAmount,
      currency: resolvedCurrency,
      method: result.method || 'UNIFIED_CHECKOUT'
    });
  } catch (error: any) {
    console.error("Setup Transient Session Error:", error);
    res.status(500).json({
      error: error.message || "Failed to initialize CyberSource transient session",
      code: error.code || "SESSION_INIT_FAILED"
    });
  }
});

// 2. Enterprise Atomic Checkout & Payment Endpoint (Single-Step Authorize & Create Order)
// Verifies cart, authorizes payment in real-time with zero database bloat, and creates the order atomically on success.
router.post("/checkout-and-pay", optionalPaymentAuth, async (req, res) => {
  try {
    const {
      items,
      customer,
      couponCode,
      paymentGateway = "CYBERSOURCE",
      paymentData,
      idempotencyKey
    } = req.body;

    const user = (req as any).user;
    const ipAddress = (req.ip || req.headers['x-forwarded-for'] || '').toString();
    const userAgent = (req.headers['user-agent'] || '').toString();

    // 1. Initial Validation
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "سلة المشتريات فارغة." });
    }

    let effectiveCustomer = customer || {};
    if (user) {
      effectiveCustomer = {
        fullName: effectiveCustomer.fullName || effectiveCustomer.name || user.name || "عميل المتجر",
        email: effectiveCustomer.email || user.email,
        phone: effectiveCustomer.phone || user.phone || "0000000000",
        city: effectiveCustomer.city || user.city || "تسليم رقمي",
        address: effectiveCustomer.address || user.address || "محتوى رقمي",
        country: effectiveCustomer.country || "PS",
        ...effectiveCustomer
      };
    }

    if (!effectiveCustomer?.fullName || !effectiveCustomer?.email || !effectiveCustomer?.phone) {
      return res.status(400).json({ error: "يرجى إكمال البيانات الأساسية (الاسم، البريد الإلكتروني، ورقم الهاتف)." });
    }

    const settings = getSettingsCache();
    const allowNewRegistrations = settings?.allowNewRegistrations ?? true;
    const enableCod = settings?.enableCod ?? true;
    const enablePaypal = settings?.enablePaypal ?? false;
    const enableCybersource = settings?.enableCybersource ?? true;
    const normalizedGateway = paymentGateway.toString().toUpperCase();

    if (normalizedGateway === "CYBERSOURCE" && !enableCybersource) {
      return res.status(400).json({ error: "بوابة الدفع البنك العربي (CyberSource) غير مفعلة حالياً." });
    }
    if (normalizedGateway === "PAYPAL" && !enablePaypal) {
      return res.status(400).json({ error: "بوابة الدفع PayPal غير مفعلة حالياً." });
    }
    if (normalizedGateway === "COD" && !enableCod) {
      return res.status(400).json({ error: "الدفع عند الاستلام غير مفعل حالياً." });
    }

    // 2. Guest Registration & Email Conflict Pre-Flight Check
    let finalUserId: string | null = user?.id || null;
    const isGuest = !user;

    if (isGuest) {
      if (!allowNewRegistrations) {
        return res.status(403).json({
          error: "التسجيل كزائر معطل حالياً. يرجى تسجيل الدخول بحساب موجود.",
          code: "REGISTRATION_DISABLED"
        });
      }

      const existingUser = await prisma.user.findFirst({
        where: { email: { equals: effectiveCustomer.email } }
      });
      if (existingUser) {
        return res.status(409).json({
          requiresLogin: true,
          message: "هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول لإتمام الطلب.",
          code: "EMAIL_EXISTS"
        });
      }
    }

    // 3. Official Catalog, Taxes, Discounts & Course Guard Calculations
    const calcResult = await CheckoutCalculationService.calculateAndVerify({
      items,
      couponCode,
      userId: finalUserId,
      customerEmail: effectiveCustomer.email,
      userRole: user?.role || "CLIENT",
      isApproved: user?.isApproved || false,
      paymentGateway: normalizedGateway,
      ipAddress,
      userAgent
    });

    if (calcResult.hasPhysicalProducts && (!effectiveCustomer.city || !effectiveCustomer.address)) {
      return res.status(400).json({ error: "يرجى تحديد المدينة وعنوان الشحن للمنتجات المادية." });
    }

    // 4. Authorize / Capture Payment in Real-Time
    let transactionId = null;
    let paymentStatus = "PENDING";
    let captureResponseData: any = null;

    if (normalizedGateway === "CYBERSOURCE") {
      const provider = PaymentFactory.getProvider("CYBERSOURCE");
      const clientOrigin = paymentData?.origin || req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : null) || process.env.APP_URL;

      const captureExtraData = {
        transientToken: paymentData?.transientToken,
        jti: paymentData?.jti,
        paymentResult: paymentData?.paymentResult,
        amount: calcResult.grandTotal,
        currency: CURRENCY_CONFIG.code,
        payerData: {
          name: customer.fullName,
          email: customer.email,
          phone: customer.phone,
          city: customer.city,
          address: customer.address,
          country: customer.country || 'PS',
          origin: clientOrigin
        }
      };

      const captureResult: any = await provider.capturePayment(calcResult.orderNumber, captureExtraData);

      if (captureResult.status === "PENDING_AUTHENTICATION") {
        return res.json({
          status: "STEP_UP_REQUIRED",
          stepUpUrl: captureResult.stepUpUrl,
          accessToken: captureResult.accessToken,
          referenceId: calcResult.orderNumber,
          raw: captureResult.raw
        });
      }

      if (captureResult.status !== "COMPLETED") {
        const errorMsg = captureResult.raw?.userMessage ||
          captureResult.raw?.errorInformation?.message ||
          captureResult.raw?.response?.rmsg ||
          captureResult.raw?.message ||
          "تم رفض عملية الدفع من قبل البنك. يرجى مراجعة بيانات البطاقة وإعادة المحاولة.";
        return res.status(400).json({
          error: errorMsg,
          code: "PAYMENT_DECLINED",
          captureResult
        });
      }

      transactionId = captureResult.transactionId || `CS-${Date.now()}`;
      paymentStatus = "COMPLETED";
      captureResponseData = captureResult;
    } else if (normalizedGateway === "PAYPAL") {
      if (paymentData?.providerOrderId) {
        const provider = PaymentFactory.getProvider("PAYPAL");
        const captureResult = await provider.capturePayment(paymentData.providerOrderId);
        if (captureResult.status !== "COMPLETED") {
          return res.status(400).json({ error: "فشل استلام دفعة PayPal.", code: "PAYPAL_CAPTURE_FAILED" });
        }
        transactionId = captureResult.transactionId || paymentData.providerOrderId;
        paymentStatus = "COMPLETED";
      }
    } else if (normalizedGateway === "COD") {
      paymentStatus = "PENDING";
    }

    // 5. Atomic Database Creation (User, Order, Stock Decrement, LMS Enrollments, Audit)
    let rawPassword = null;
    let newUserObj = null;

    if (isGuest) {
      const guestAccount = await guestAutoRegistrationService.createGuestAccount({
        email: effectiveCustomer.email,
        name: effectiveCustomer.fullName,
        phone: effectiveCustomer.phone,
        city: effectiveCustomer.city || '',
        address: effectiveCustomer.address || ''
      });
      finalUserId = guestAccount.userId;
      rawPassword = guestAccount.rawPassword;
      newUserObj = await prisma.user.findUnique({
        where: { id: finalUserId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isApproved: true,
          phone: true,
          city: true,
          address: true,
          accountStatus: true
        }
      });
    }

    const orderInitialStatus = paymentStatus === "COMPLETED"
      ? (calcResult.hasPhysicalProducts ? "PROCESSING" : "COMPLETED")
      : "PENDING";

    const createdOrder = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          orderNumber: calcResult.orderNumber,
          user: finalUserId ? { connect: { id: finalUserId } } : undefined,
          guestName: effectiveCustomer.fullName || '',
          guestEmail: effectiveCustomer.email || '',
          phone: effectiveCustomer.phone || '0000000000',
          city: effectiveCustomer.city || 'تسليم رقمي',
          address: effectiveCustomer.address || 'محتوى رقمي',
          notes: effectiveCustomer.notes || '',
          status: orderInitialStatus,
          paymentStatus,
          paymentGateway: normalizedGateway,
          transactionId,
          subtotal: calcResult.subtotal,
          totalCogs: calcResult.totalCogs,
          historicalShippingFee: calcResult.historicalShippingFee,
          historicalTax: calcResult.historicalTax,
          discountAmount: calcResult.discountAmount,
          grandTotal: calcResult.grandTotal,
          couponCode: calcResult.appliedCouponId ? (couponCode || null) : null,
          historicalTaxName: calcResult.taxSnapshot?.taxName || 'ضريبة القيمة المضافة (VAT)',
          historicalTaxRate: calcResult.taxSnapshot?.taxRate ?? 15.0,
          historicalTaxType: calcResult.taxSnapshot?.taxType || 'PERCENTAGE',
          historicalTaxInclusion: calcResult.taxSnapshot?.taxInclusion || 'EXCLUSIVE',
          historicalTaxNumber: calcResult.taxSnapshot?.taxNumber || '310123456700003',
          idempotencyKey: idempotencyKey || null,
          items: {
            create: calcResult.orderItemsData
          }
        },
        include: { items: true }
      });

      // Stock Decrement
      for (const item of calcResult.orderItemsData) {
        if (item.productId) {
          const updateRes = await tx.product.updateMany({
            where: { id: item.productId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } }
          });
          if (updateRes.count === 0) {
            throw new Error(`الكمية المطلوبة غير متوفرة في المخزون للمنتج ${item.historicalTitle}`);
          }
        }
      }

      // Coupon Usage Increment
      if (calcResult.appliedCouponId) {
        await tx.coupon.update({
          where: { id: calcResult.appliedCouponId },
          data: { usageCount: { increment: 1 } }
        });
      }

      // LMS Enrollments
      if (finalUserId && paymentStatus === "COMPLETED") {
        for (const item of calcResult.orderItemsData) {
          if (item.courseId) {
            await EntitlementsService.enrollUserInCourse(finalUserId, item.courseId, `atomic_order_${newOrder.id}_${item.courseId}`);
          }
        }
      }

      // Status History
      await tx.orderStatusHistory.create({
        data: {
          orderId: newOrder.id,
          oldStatus: "INIT",
          newStatus: orderInitialStatus,
          userId: finalUserId,
          reason: `Atomic checkout completed via ${normalizedGateway} (Payment: ${paymentStatus})`
        }
      });

      return newOrder;
    }, { timeout: 25000 });

    clearProductsCache();

    // Trigger Dynamic Order Confirmation Email Asynchronously
    try {
      dispatchOrderConfirmationEmailAsync({
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber || createdOrder.id,
        customerName: effectiveCustomer.fullName || user?.name || 'العميل الكريم',
        customerEmail: effectiveCustomer.email || user?.email || '',
        customerPhone: effectiveCustomer.phone || user?.phone || '',
        customerCity: effectiveCustomer.city || user?.city || '',
        customerAddress: effectiveCustomer.address || user?.address || '',
        paymentGateway: normalizedGateway,
        paymentStatus,
        orderStatus: createdOrder.status,
        subtotal: calcResult.subtotal,
        discountAmount: calcResult.discountAmount,
        shippingFee: calcResult.historicalShippingFee,
        taxAmount: calcResult.historicalTax,
        taxName: calcResult.taxSnapshot?.taxName,
        taxNumber: calcResult.taxSnapshot?.taxNumber,
        grandTotal: calcResult.grandTotal,
        currencySymbol: CURRENCY_CONFIG.symbol,
        items: calcResult.orderItemsData.map((item: any) => ({
          title: item.historicalTitle || 'عنصر في الطلب',
          itemType: item.itemType,
          quantity: item.quantity,
          price: item.historicalItemPrice,
        })),
        rawPassword,
        hasCourses: calcResult.orderItemsData.some((it: any) => it.itemType === 'COURSE' || Boolean(it.courseId)),
      });
    } catch (mailErr) {
      console.error('[CHECKOUT MAIL TRIGGER ERROR]', mailErr);
    }

    let token = null;
    let safeUserObj = null;

    if (newUserObj) {
      token = jwt.sign(
        { id: newUserObj.id, role: newUserObj.role },
        SECURITY_CONFIG.JWT_SECRET,
        { expiresIn: SECURITY_CONFIG.JWT_EXPIRES_IN as any }
      );
      safeUserObj = newUserObj;
    } else if (user) {
      safeUserObj = user;
    }

    res.json({
      status: "success",
      order: createdOrder,
      user: safeUserObj,
      token,
      rawPassword,
      captureData: captureResponseData
    });
  } catch (error: any) {
    console.error("Atomic Checkout Error:", error);
    res.status(error.status || 500).json({
      error: error.message || "فشلت عملية إتمام الطلب والدفع.",
      code: error.code || "CHECKOUT_FAILED"
    });
  }
});

// Create Order
router.post("/create-order", authenticatePaymentRequest, async (req, res, next) => {
  try {
    const { orderId, gateway = 'PAYPAL', payerData } = req.body;
    const userId = (req as any).user?.id;
    const guestOrderId = (req as any).guestOrderId;

    // Principle of Least Privilege & Selective Eager Loading: Fetch ONLY necessary fields required for payment creation
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        userId: true,
        grandTotal: true,
        status: true,
        paymentStatus: true,
        guestEmail: true,
        guestName: true,
        phone: true,
        city: true,
        address: true,
        items: {
          select: {
            itemType: true,
            courseId: true,
            productId: true
          }
        }
      }
    });

    if (!order) return res.status(404).json({ error: "Order not found" });
    if (userId && order.userId !== userId) return res.status(403).json({ error: "Forbidden" });
    if (guestOrderId && order.id !== guestOrderId) return res.status(403).json({ error: "Forbidden" });
    if (order.status !== "PENDING" || order.paymentStatus !== "PENDING") {
      return res.status(400).json({ error: "Order cannot be paid" });
    }

    // Military-Grade Pre-Payment Guard for Course Purchase Eligibility
    const orderCourseIds = order.items
      .filter((i: any) => i.itemType === 'COURSE' || i.courseId)
      .map((i: any) => i.courseId)
      .filter((c: any): c is string => Boolean(c));

    if (orderCourseIds.length > 0) {
      const guardResult = await CoursePurchaseGuard.checkEligibility({
        userId: order.userId,
        email: order.guestEmail,
        courseIds: orderCourseIds,
        excludeOrderId: order.id,
        ipAddress: (req.ip || req.headers['x-forwarded-for'] || '').toString(),
        userAgent: (req.headers['user-agent'] || '').toString()
      });

      if (!guardResult.eligible) {
        return res.status(409).json({
          error: guardResult.message || "عذراً، هذا الطلب يحتوي على دورات لديك اشتراك فعال فيها مسبقاً.",
          code: "DUPLICATE_COURSE_PURCHASE_BLOCKED",
          blockedCourses: guardResult.blockedCourses
        });
      }
    }

    const pSettings = await prisma.paymentSettings.findUnique({
      where: { id: "CURRENT_PAYMENT_SETTINGS" },
      select: { enableCod: true, enablePaypal: true, enableCybersource: true }
    });

    if (gateway.toString().toUpperCase() === "COD") {
      const codCheck = evaluateCodEligibility(order.items, pSettings?.enableCod ?? true);
      if (!codCheck.isEligible) {
        if (userId) {
          try {
            await prisma.auditLog.create({
              data: {
                userId,
                action: "COD_PAYMENT_BYPASS_ATTEMPT",
                details: JSON.stringify({ orderId, items: order.items, reason: codCheck.reason }),
                ipAddress: (req.ip || req.headers['x-forwarded-for'] || '').toString(),
                userAgent: (req.headers['user-agent'] || '').toString()
              }
            });
          } catch (auditErr) {
            console.error("Audit log error:", auditErr);
          }
        }
        return res.status(422).json({
          error: codCheck.reason || "الدفع عند الاستلام غير متاح لهذا الطلب.",
          code: "COD_NOT_ALLOWED"
        });
      }
    } else if (gateway.toString().toUpperCase() === "CYBERSOURCE") {
      if (!pSettings?.enableCybersource) {
        return res.status(400).json({
          error: "بوابة الدفع البنك العربي (CyberSource) غير مفعلة حالياً.",
          code: "GATEWAY_DISABLED"
        });
      }
    } else if (gateway.toString().toUpperCase() === "PAYPAL") {
      if (!pSettings?.enablePaypal) {
        return res.status(400).json({
          error: "بوابة الدفع PayPal غير مفعلة حالياً.",
          code: "GATEWAY_DISABLED"
        });
      }
    }

    const clientOrigin = payerData?.origin || req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : null) || process.env.APP_URL;

    const providerPayerData = {
      ...payerData,
      origin: clientOrigin,
      email: payerData?.email || order.guestEmail,
      name: payerData?.name || order.guestName,
      phone: payerData?.phone || order.phone,
      city: payerData?.city || order.city,
      address: payerData?.address || order.address,
      items: order.items,
      ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1'
    };

    const provider = PaymentFactory.getProvider(gateway);
    const result = await provider.createOrder(order.grandTotal, order.id, CURRENCY_CONFIG.code, providerPayerData);
    
    // Update order with the selected gateway
    await prisma.order.update({
      where: { id: orderId },
      data: { paymentGateway: gateway.toUpperCase() }
    });

    // DTO / Resource Transformer: Sanitize outgoing response to prevent data leakage
    const createOrderDTO = {
      providerOrderId: result.providerOrderId,
      paymentUrl: result.paymentUrl,
      formData: result.formData,
      captureContext: result.captureContext,
      sdkUrl: result.sdkUrl,
      clientLibraryIntegrity: result.clientLibraryIntegrity,
      mode: result.mode,
      clientReferenceCode: result.clientReferenceCode,
      amount: result.amount,
      currency: result.currency,
      method: result.method || 'SDK',
      isDummyCredentials: Boolean(result.isDummyCredentials)
    };

    res.json(createOrderDTO);
  } catch (error: any) {
    console.error("Create Order Error:", error);
    const status = error.status || 500;
    const isGatewayDecline = error.code === 'COMPLIANCE_VIOLATION' || error.code === 'INSTRUMENT_DECLINED' || status === 422 || status === 400;
    res.status(isGatewayDecline ? 400 : 500).json({ 
      error: error.message || "Failed to create order",
      code: error.code || 'PAYMENT_ERROR'
    });
  }
});

// Capture Order
router.post("/capture-order", authenticatePaymentRequest, async (req, res, next) => {
  try {
    const { orderId, providerOrderId, gateway = 'PAYPAL', extraData } = req.body;
    const userId = (req as any).user?.id;
    const guestOrderId = (req as any).guestOrderId;

    // Selective Eager Loading / Principle of Least Privilege: Fetch strictly required order and items fields
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        userId: true,
        guestEmail: true,
        guestName: true,
        phone: true,
        city: true,
        address: true,
        grandTotal: true,
        paymentStatus: true,
        items: {
          select: {
            productId: true,
            courseId: true,
            itemType: true,
            quantity: true
          }
        }
      }
    });

    if (!order) return res.status(404).json({ error: "Order not found" });
    if (userId && order.userId !== userId) return res.status(403).json({ error: "Forbidden" });
    if (guestOrderId && order.id !== guestOrderId) return res.status(403).json({ error: "Forbidden" });
    
    if (order.paymentStatus === "COMPLETED" || order.paymentStatus === "AUTHORIZED") {
      return res.status(400).json({ error: "Order already paid" });
    }

    const provider = PaymentFactory.getProvider(gateway);
    const enrichedExtraData = {
      ...extraData,
      amount: extraData?.amount || order.grandTotal,
      currency: CURRENCY_CONFIG.code,
      payerData: {
        ...(extraData?.payerData || {}),
        name: order.guestName || (req as any).user?.name,
        email: order.guestEmail || (req as any).user?.email,
        phone: order.phone,
        city: order.city,
        address: order.address
      }
    };
    const captureData = await provider.capturePayment(providerOrderId, enrichedExtraData);

    if (captureData.status === "COMPLETED") {
      let rawPassword = null;
      let newUserObj = null;
      let finalUserId = order.userId;
      
      // Auto-Registration execution
      if (!finalUserId && order.guestEmail && order.guestName) {
        try {
          const existingUser = await prisma.user.findFirst({
            where: {
              email: {
                equals: order.guestEmail,
              }
            },
            select: { id: true }
          });
          if (!existingUser) {
            const guestAccount = await guestAutoRegistrationService.createGuestAccount({
              email: order.guestEmail,
              name: order.guestName,
              phone: order.phone || '',
              city: order.city || '',
              address: order.address || ''
            });
            finalUserId = guestAccount.userId;
            rawPassword = guestAccount.rawPassword;
            newUserObj = await prisma.user.findUnique({
              where: { id: finalUserId },
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                isApproved: true,
                phone: true,
                city: true,
                address: true,
                accountStatus: true
              }
            });
          } else {
            finalUserId = existingUser.id;
          }
        } catch (err: any) {
          if (err.code === 'P2002') {
            const existingUser = await prisma.user.findFirst({
              where: {
                email: {
                  equals: order.guestEmail,
                }
              },
              select: { id: true }
            });
            if (existingUser) finalUserId = existingUser.id;
          } else {
            console.error("Auto-Registration Error:", err);
          }
        }
      }

      await prisma.$transaction(async (tx) => {
        // Principle of Least Privilege: Select ONLY required order fields for checking payment status
        const currentOrder = await tx.order.findUnique({
          where: { id: orderId },
          select: { paymentStatus: true, notes: true }
        });
        if (currentOrder?.paymentStatus === "COMPLETED") return;
        
        // Determine order target status based on physical vs digital fulfillment
        const hasPhysicalProducts = order.items.some(item => item.itemType === 'PRODUCT' || Boolean(item.productId));
        const newTargetStatus = hasPhysicalProducts ? "PROCESSING" : "COMPLETED";

        await tx.order.update({
          where: { id: orderId },
          data: {
            status: newTargetStatus,
            paymentStatus: "COMPLETED",
            transactionId: captureData.transactionId,
            userId: finalUserId,
            notes: (currentOrder?.notes ? currentOrder.notes + "\n" : "") + `${gateway} Transaction ID: ${captureData.transactionId}`,
            version: { increment: 1 }
          }
        });

        // Safe Stock Deferment & Entitlements Grant execution
        for (const item of order.items) {
          if (item.itemType === 'COURSE' && item.courseId && finalUserId) {
            await EntitlementsService.enrollUserInCourse(finalUserId, item.courseId, `capture_${orderId}_${item.courseId}`);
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

        await tx.orderStatusHistory.create({
          data: {
            orderId,
            oldStatus: "PENDING",
            newStatus: newTargetStatus,
            userId: finalUserId,
            reason: `Payment captured successfully via ${gateway} (${hasPhysicalProducts ? 'Physical/Hybrid order -> PROCESSING' : 'LMS Digital-only order -> COMPLETED'})`
          }
        });
      }, { timeout: 20000 });
      
      let token = null;
      let safeUserObj = null;
      if (newUserObj) {
        token = jwt.sign(
          { id: newUserObj.id, role: newUserObj.role },
          SECURITY_CONFIG.JWT_SECRET,
          { expiresIn: SECURITY_CONFIG.JWT_EXPIRES_IN as any }
        );
        safeUserObj = {
          id: newUserObj.id,
          name: newUserObj.name,
          email: newUserObj.email,
          role: newUserObj.role,
          isApproved: newUserObj.isApproved,
          phone: newUserObj.phone,
          city: newUserObj.city,
          address: newUserObj.address,
          accountStatus: newUserObj.accountStatus
        };
      }

      // DTO / Resource Transformer for Capture Response
      const captureResultDTO = {
        status: "success",
        captureData: {
          status: captureData.status || "COMPLETED",
          transactionId: captureData.transactionId || null
        },
        user: safeUserObj,
        token,
        rawPassword
      };

      try {
        const fullOrder = await prisma.order.findUnique({
          where: { id: orderId },
          include: { items: true, user: true }
        });
        if (fullOrder) {
          dispatchOrderConfirmationEmailAsync({
            orderId: fullOrder.id,
            orderNumber: fullOrder.orderNumber || fullOrder.id,
            customerName: fullOrder.guestName || fullOrder.user?.name || safeUserObj?.name || 'العميل الكريم',
            customerEmail: fullOrder.guestEmail || fullOrder.user?.email || safeUserObj?.email || '',
            customerPhone: fullOrder.phone || fullOrder.user?.phone || safeUserObj?.phone || '',
            customerCity: fullOrder.city || fullOrder.user?.city || safeUserObj?.city || '',
            customerAddress: fullOrder.address || fullOrder.user?.address || safeUserObj?.address || '',
            paymentGateway: fullOrder.paymentGateway || gateway,
            paymentStatus: "COMPLETED",
            orderStatus: fullOrder.status,
            subtotal: fullOrder.subtotal,
            discountAmount: fullOrder.discountAmount,
            shippingFee: fullOrder.historicalShippingFee,
            taxAmount: fullOrder.historicalTax,
            taxName: fullOrder.historicalTaxName || undefined,
            taxNumber: fullOrder.historicalTaxNumber || undefined,
            grandTotal: fullOrder.grandTotal,
            currencySymbol: CURRENCY_CONFIG.symbol,
            items: fullOrder.items.map((item: any) => ({
              title: item.historicalTitle || 'عنصر في الطلب',
              itemType: item.itemType,
              quantity: item.quantity,
              price: item.historicalItemPrice,
            })),
            rawPassword,
            hasCourses: fullOrder.items.some((it: any) => it.itemType === 'COURSE' || Boolean(it.courseId)),
          });
        }
      } catch (e) {
        console.error('[CAPTURE ORDER MAIL ERROR]', e);
      }

      res.json(captureResultDTO);
    } else {
      const errorMsg = captureData.raw?.userMessage ||
                       captureData.raw?.errorInformation?.message ||
                       captureData.raw?.response?.rmsg ||
                       captureData.raw?.message ||
                       captureData.raw?.error ||
                       "تم رفض عملية الدفع من قبل البنك أو فشل التحقق من البطاقة.";
      res.status(400).json({ 
        error: errorMsg, 
        code: captureData.raw?.response?.rmsg === 'Authentication Failed' ? 'CYBERSOURCE_AUTH_FAILED' : 'PAYMENT_DECLINED',
        captureData 
      });
    }
  } catch (error: any) {
    console.error("Capture Error:", error);
    const status = error.status || 500;
    const isGatewayDecline = error.code === 'COMPLIANCE_VIOLATION' || error.code === 'INSTRUMENT_DECLINED' || status === 422 || status === 400;
    res.status(isGatewayDecline ? 400 : 500).json({ 
      error: error.message || "Failed to capture order",
      code: error.code || 'PAYMENT_ERROR'
    });
  }
});

// CyberSource Dedicated Receipt/Callback Handler (POST callback from CyberSource Hosted Page)
router.post("/callback/cybersource", async (req, res) => {
  try {
    const payload = req.body || {};
    const provider = PaymentFactory.getProvider("CYBERSOURCE");
    const isValidSignature = await provider.verifyWebhook(req as any, JSON.stringify(payload));

    if (!isValidSignature) {
      console.error("CyberSource callback signature invalid");
      return res.status(400).send("Invalid Signature");
    }

    const orderId = payload.req_reference_number || payload.reference_number;
    const decision = (payload.decision || payload.reason_code || '').toString().toUpperCase();
    const isSuccess = decision === 'ACCEPT' || decision === '100' || decision === 'SUCCESS';

    if (orderId && isSuccess) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true }
      });

      if (order && order.paymentStatus !== "COMPLETED") {
        let finalUserId: string | null = order.userId;
        
        if (!finalUserId && order.guestEmail && order.guestName) {
          try {
            const existingUser = await prisma.user.findFirst({
              where: { email: { equals: order.guestEmail } },
              select: { id: true }
            });
            if (!existingUser) {
              const guestAccount = await guestAutoRegistrationService.createGuestAccount({
                email: order.guestEmail,
                name: order.guestName,
                phone: order.phone || '',
                city: order.city || '',
                address: order.address || ''
              });
              finalUserId = guestAccount.userId;
            } else {
              finalUserId = existingUser.id;
            }
          } catch (err) {
            console.error("CyberSource Callback Auto-Reg Error:", err);
          }
        }

        await prisma.$transaction(async (tx) => {
          const currentOrder = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
          if (!currentOrder || currentOrder.paymentStatus === "COMPLETED") return;

          const transactionId = payload.transaction_id || payload.request_token || `CYBS_${Date.now()}`;
          const hasPhysicalProducts = currentOrder.items.some(item => item.itemType === 'PRODUCT' || Boolean(item.productId));
          const newTargetStatus = hasPhysicalProducts ? "PROCESSING" : "COMPLETED";

          await tx.order.update({
            where: { id: orderId },
            data: {
              status: newTargetStatus,
              paymentStatus: "COMPLETED",
              transactionId,
              userId: finalUserId,
              notes: (currentOrder.notes ? currentOrder.notes + "\n" : "") + `Arab Bank (CyberSource) Transaction ID: ${transactionId}`,
              version: { increment: 1 }
            }
          });

          for (const item of currentOrder.items) {
            if (item.itemType === 'COURSE' && item.courseId && finalUserId) {
              await EntitlementsService.enrollUserInCourse(finalUserId, item.courseId, `cybs_cb_${orderId}_${item.courseId}`);
            } else if (item.productId) {
              await tx.product.updateMany({
                where: { id: item.productId, stock: { gte: item.quantity } },
                data: { stock: { decrement: item.quantity } }
              });
            }
          }

          await tx.orderStatusHistory.create({
            data: {
              orderId,
              oldStatus: "PENDING",
              newStatus: newTargetStatus,
              userId: finalUserId,
              reason: `Payment verified successfully via Arab Bank (CyberSource) callback (${hasPhysicalProducts ? 'Physical/Hybrid order -> PROCESSING' : 'LMS Digital-only order -> COMPLETED'})`
            }
          });
        }, { timeout: 20000 });
      }

      // Return HTML script to notify client tab or parent iframe and redirect to order confirmation
      return res.send(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>تم الدفع بنجاح</title>
            <script>
              const payload = { type: 'CYBERSOURCE_PAYMENT_SUCCESS', orderId: '${orderId}' };
              try {
                if (window.opener) {
                  window.opener.postMessage(payload, '*');
                  window.close();
                }
              } catch(e) {}
              try {
                if (window.parent && window.parent !== window) {
                  window.parent.postMessage(payload, '*');
                }
              } catch(e) {}
              setTimeout(() => {
                window.location.href = '/dashboard';
              }, 1500);
            </script>
          </head>
          <body style="font-family: sans-serif; text-align: center; padding: 40px;">
            <h2>تمت عملية الدفع بنجاح</h2>
            <p>جاري استكمال طلبك وتوجيهك...</p>
          </body>
        </html>
      `);
    }

    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>فشل عملية الدفع</title>
          <script>
            const errPayload = { type: 'CYBERSOURCE_PAYMENT_FAILED', orderId: '${orderId}', decision: '${decision}' };
            try {
              if (window.opener) {
                window.opener.postMessage(errPayload, '*');
                window.close();
              }
            } catch(e) {}
            try {
              if (window.parent && window.parent !== window) {
                window.parent.postMessage(errPayload, '*');
              }
            } catch(e) {}
          </script>
        </head>
        <body style="font-family: sans-serif; text-align: center; padding: 40px; color: #991b1b;">
          <h2>تعذرت عملية الدفع</h2>
          <p>تم رفض المعاملة من قبل البنك. يرجى التأكد من بيانات البطاقة وإعادة المحاولة.</p>
        </body>
      </html>
    `);
  } catch (e: any) {
    console.error("CyberSource callback error:", e);
    return res.status(500).send("Callback Internal Server Error");
  }
});

// Webhook
router.post("/webhook/:gateway", async (req, res, next) => {
  try {
    const { gateway } = req.params;
    const provider = PaymentFactory.getProvider(gateway);
    const rawBody = (req as any).rawBody;
    
    const isValid = await provider.verifyWebhook(req as any, rawBody);
    
    if (!isValid) {
      console.error(`${gateway} webhook signature verification failed`);
      return res.status(400).send("Invalid signature");
    }

    const event = req.body;
    
    if (gateway.toUpperCase() === 'PAYPAL') {
        if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
          const captureData = event.resource;
          const orderId = captureData.custom_id; 
          
          if (orderId) {
            let finalUserId: string | null = null;
            
            const fullOrder = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
            if (fullOrder && !fullOrder.userId && fullOrder.guestEmail && fullOrder.guestName) {
              try {
                const existingUser = await prisma.user.findFirst({
                  where: {
                    email: {
                      equals: fullOrder.guestEmail,
                      
                    }
                  }
                });
                if (!existingUser) {
                  const guestAccount = await guestAutoRegistrationService.createGuestAccount({
                    email: fullOrder.guestEmail,
                    name: fullOrder.guestName,
                    phone: fullOrder.phone || '',
                    city: fullOrder.city || '',
                    address: fullOrder.address || ''
                  });
                  finalUserId = guestAccount.userId;
                } else {
                  finalUserId = existingUser.id;
                }
              } catch (err: any) {
                if (err.code === 'P2002') {
                  const existingUser = await prisma.user.findFirst({
                    where: {
                      email: {
                        equals: fullOrder.guestEmail,
                        
                      }
                    }
                  });
                  if (existingUser) finalUserId = existingUser.id;
                } else {
                  console.error("Webhook Auto-Registration Error:", err);
                }
              }
            } else if (fullOrder) {
              finalUserId = fullOrder.userId;
            }

            await prisma.$transaction(async (tx) => {
              const currentOrder = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
              if (!currentOrder || currentOrder.paymentStatus === "COMPLETED") return;

              const hasPhysicalProducts = currentOrder.items.some(item => item.itemType === 'PRODUCT' || Boolean(item.productId));
              const newTargetStatus = hasPhysicalProducts ? "PROCESSING" : "COMPLETED";
              
              await tx.order.update({
                where: { id: orderId },
                data: {
                  status: newTargetStatus,
                  paymentStatus: "COMPLETED",
                  transactionId: captureData.id,
                  userId: finalUserId,
                  notes: (currentOrder.notes ? currentOrder.notes + "\n" : "") + `PayPal Transaction ID: ${captureData.id}`,
                  version: { increment: 1 }
                }
              });

              for (const item of currentOrder.items) {
                if (item.itemType === 'COURSE' && item.courseId && finalUserId) {
                  await EntitlementsService.enrollUserInCourse(finalUserId, item.courseId, `webhook_${orderId}_${item.courseId}`);
                } else if (item.productId) {
                  const updateResult = await tx.product.updateMany({
                    where: { id: item.productId, stock: { gte: item.quantity } },
                    data: { stock: { decrement: item.quantity } }
                  });
                  if (updateResult.count === 0) {
                    throw new Error(`عذراً، بعض المنتجات نفدت كميتها: ${item.productId}`);
                  }
                }
              }

              await tx.orderStatusHistory.create({
                data: {
                  orderId,
                  oldStatus: "PENDING",
                  newStatus: newTargetStatus,
                  userId: finalUserId,
                  reason: `Payment captured successfully via PayPal webhook (${hasPhysicalProducts ? 'Physical/Hybrid order -> PROCESSING' : 'LMS Digital-only order -> COMPLETED'})`
                }
              });
            }, { timeout: 20000 });
          }
          console.log("Payment capture completed webhook processed", captureData.id);
        }
    }

    res.status(200).send("OK");
  } catch (error) {
    console.error("Webhook processing error:", error);
    res.status(500).send("Webhook error");
  }
});

export default router;
