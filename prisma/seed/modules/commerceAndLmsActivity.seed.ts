import crypto from "crypto";
import { prisma, daysOffsetDate, assertArabicQuality } from "../utils.js";
import { OrderStatus, PaymentStatus, PaymentGateway } from "../../../shared/types.js";
import { SeededUsersContext } from "./users.seed.js";
import { SeededStoreContext } from "./store.seed.js";
import { SeededLmsContext } from "./lms.seed.js";

export async function seedCommerceAndLmsActivity(
  usersCtx: SeededUsersContext,
  storeCtx: SeededStoreContext,
  lmsCtx: SeededLmsContext
): Promise<void> {
  const { byRole, clients } = usersCtx;
  const adminUser = byRole.SUPER_ADMIN;
  const primaryClient = clients[0];
  const { products, rootCategories } = storeCtx;
  const { courses, lessonsByCourseSlug, defaultTemplate } = lmsCtx;

  // 1. Coupons (covering GLOBAL, PRODUCT_ONLY, COURSE_ONLY)
  const couponsSpec = [
    {
      code: "AZAI20",
      type: "PERCENTAGE",
      value: 20,
      scope: "GLOBAL" as const,
      minOrderValue: 120,
      maxDiscount: 150,
      usageLimit: 500,
      perUserLimit: 2,
      usageCount: 2,
      startDate: daysOffsetDate(-30),
      endDate: daysOffsetDate(180),
      isActive: true,
    },
    {
      code: "CANDLE15",
      type: "PERCENTAGE",
      value: 15,
      scope: "PRODUCT_ONLY" as const,
      minOrderValue: 80,
      maxDiscount: 80,
      usageLimit: 200,
      perUserLimit: 2,
      usageCount: 1,
      startDate: daysOffsetDate(-15),
      endDate: daysOffsetDate(120),
      isActive: true,
    },
    {
      code: "ACADEMY25",
      type: "PERCENTAGE",
      value: 25,
      scope: "COURSE_ONLY" as const,
      minOrderValue: 150,
      maxDiscount: 120,
      usageLimit: 300,
      perUserLimit: 1,
      usageCount: 1,
      startDate: daysOffsetDate(-20),
      endDate: daysOffsetDate(150),
      isActive: true,
    },
    {
      code: "TERRAZZO40",
      type: "FIXED",
      value: 40,
      scope: "PRODUCT_ONLY" as const,
      minOrderValue: 200,
      maxDiscount: null,
      usageLimit: 100,
      perUserLimit: 1,
      usageCount: 0,
      startDate: daysOffsetDate(-10),
      endDate: daysOffsetDate(90),
      isActive: true,
    },
  ];

  const couponByCode = new Map<string, any>();
  for (const c of couponsSpec) {
    const record = await prisma.coupon.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
    couponByCode.set(c.code, record);
  }

  // Coupon Target Mappings
  const academyCoupon = couponByCode.get("ACADEMY25");
  if (academyCoupon && courses[0]) {
    await prisma.couponTargetCourse.upsert({
      where: {
        couponId_courseId: { couponId: academyCoupon.id, courseId: courses[0].id },
      },
      update: {},
      create: { couponId: academyCoupon.id, courseId: courses[0].id },
    });
  }

  const candleCoupon = couponByCode.get("CANDLE15");
  const candleCategory = rootCategories.find((c) => c.name.includes("الشموع"));
  const candleProduct = products.find((p) => p.sku === "AZAI-CND-001");
  if (candleCoupon && candleCategory) {
    await prisma.couponTargetCategory.upsert({
      where: {
        couponId_categoryId: { couponId: candleCoupon.id, categoryId: candleCategory.id },
      },
      update: {},
      create: { couponId: candleCoupon.id, categoryId: candleCategory.id },
    });
  }
  if (candleCoupon && candleProduct) {
    await prisma.couponTargetProduct.upsert({
      where: {
        couponId_productId: { couponId: candleCoupon.id, productId: candleProduct.id },
      },
      update: {},
      create: { couponId: candleCoupon.id, productId: candleProduct.id },
    });
  }

  // 2. Orders, OrderItems, Status Histories & CouponUsages (Strictly valid enums & ILS)
  const ordersSpec = [
    {
      id: "seed-order-1001",
      orderNumber: "AZAI-2026-1001",
      idempotencyKey: "seed-idem-order-1001",
      user: clients[0],
      status: OrderStatus.COMPLETED,
      paymentStatus: PaymentStatus.COMPLETED,
      paymentGateway: PaymentGateway.PAYPAL,
      couponCode: "AZAI20",
      itemType: "COURSE" as const,
      course: courses[0],
      quantity: 1,
      unitPrice: courses[0].price,
      cogs: 0,
      shippingFee: 0,
      notes: "تسجيل معتمد في دورة صناعة الشموع الاحترافية",
      daysAgo: 18,
    },
    {
      id: "seed-order-1002",
      orderNumber: "AZAI-2026-1002",
      idempotencyKey: "seed-idem-order-1002",
      user: clients[0],
      status: OrderStatus.COMPLETED,
      paymentStatus: PaymentStatus.COMPLETED,
      paymentGateway: PaymentGateway.CYBERSOURCE,
      couponCode: null,
      itemType: "PRODUCT" as const,
      product: products[0],
      quantity: 1,
      unitPrice: products[0].offerPrice ?? products[0].price,
      cogs: products[0].cost,
      shippingFee: 20,
      notes: "التوصيل في الفترة المسائية - شارع الإرسال",
      daysAgo: 12,
    },
    {
      id: "seed-order-1003",
      orderNumber: "AZAI-2026-1003",
      idempotencyKey: "seed-idem-order-1003",
      user: clients[1],
      status: OrderStatus.DELIVERING,
      paymentStatus: PaymentStatus.COMPLETED,
      paymentGateway: PaymentGateway.COD,
      couponCode: "CANDLE15",
      itemType: "PRODUCT" as const,
      product: products[4],
      quantity: 2,
      unitPrice: products[4].offerPrice ?? products[4].price,
      cogs: products[4].cost,
      shippingFee: 20,
      notes: "تغليف هدايا مع بطاقة تهنئة بالعربية",
      daysAgo: 4,
    },
    {
      id: "seed-order-1004",
      orderNumber: "AZAI-2026-1004",
      idempotencyKey: "seed-idem-order-1004",
      user: clients[2],
      status: OrderStatus.SHIPPED,
      paymentStatus: PaymentStatus.AUTHORIZED,
      paymentGateway: PaymentGateway.CYBERSOURCE,
      couponCode: null,
      itemType: "PRODUCT" as const,
      product: products[2],
      quantity: 2,
      unitPrice: products[2].price,
      cogs: products[2].cost,
      shippingFee: 20,
      notes: "طلب مستلزمات لورشة التيرازو في نابلس",
      daysAgo: 3,
    },
    {
      id: "seed-order-1005",
      orderNumber: "AZAI-2026-1005",
      idempotencyKey: "seed-idem-order-1005",
      user: clients[3],
      status: OrderStatus.PROCESSING,
      paymentStatus: PaymentStatus.COMPLETED,
      paymentGateway: PaymentGateway.PAYPAL,
      couponCode: "ACADEMY25",
      itemType: "COURSE" as const,
      course: courses[1],
      quantity: 1,
      unitPrice: courses[1].price,
      cogs: 0,
      shippingFee: 0,
      notes: "اشتراك مباشر في دبلوم صب التيرازو",
      daysAgo: 2,
    },
    {
      id: "seed-order-1006",
      orderNumber: "AZAI-2026-1006",
      idempotencyKey: "seed-idem-order-1006",
      user: clients[4],
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.PENDING,
      paymentGateway: PaymentGateway.COD,
      couponCode: null,
      itemType: "PRODUCT" as const,
      product: products[7],
      quantity: 2,
      unitPrice: products[7].price,
      cogs: products[7].cost,
      shippingFee: 20,
      notes: "طلب كتب تعليمية - الدفع عند الاستلام",
      daysAgo: 1,
    },
    {
      id: "seed-order-1007",
      orderNumber: "AZAI-2026-1007",
      idempotencyKey: "seed-idem-order-1007",
      user: clients[5],
      status: OrderStatus.CANCELLED,
      paymentStatus: PaymentStatus.REFUNDED,
      paymentGateway: PaymentGateway.PAYPAL,
      couponCode: null,
      itemType: "PRODUCT" as const,
      product: products[9],
      quantity: 1,
      unitPrice: products[9].offerPrice ?? products[9].price,
      cogs: products[9].cost,
      shippingFee: 20,
      notes: "تم إلغاء الطلب واسترداد المبلغ بناءً على طلب العميل",
      daysAgo: 9,
    },
  ];

  for (const o of ordersSpec) {
    const subtotal = Number((o.unitPrice * o.quantity).toFixed(2));
    const coupon = o.couponCode ? couponByCode.get(o.couponCode) : null;
    const rawDiscount = coupon
      ? coupon.type === "PERCENTAGE"
        ? (subtotal * coupon.value) / 100
        : coupon.value
      : 0;
    const discountAmount = Number(
      Math.min(subtotal, coupon?.maxDiscount ? Math.min(rawDiscount, coupon.maxDiscount) : rawDiscount).toFixed(2)
    );
    const taxableBase = Math.max(0, subtotal - discountAmount);
    const historicalTax = Number((taxableBase * 0.16).toFixed(2));
    const grandTotal = Number((taxableBase + historicalTax + o.shippingFee).toFixed(2));
    const totalCogs = Number((o.cogs * o.quantity).toFixed(2));
    const createdAt = daysOffsetDate(-o.daysAgo);

    const order = await prisma.order.upsert({
      where: { orderNumber: o.orderNumber },
      update: {
        userId: o.user.id,
        subtotal,
        discountAmount,
        historicalTax,
        historicalShippingFee: o.shippingFee,
        historicalTaxName: "ضريبة القيمة المضافة (VAT)",
        historicalTaxRate: 16.0,
        historicalTaxType: "PERCENTAGE",
        historicalTaxInclusion: "EXCLUSIVE",
        historicalTaxNumber: "PS-310123456",
        grandTotal,
        totalCogs,
        currency: "ILS",
        couponCode: o.couponCode,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentGateway: o.paymentGateway,
        phone: o.user.phone || "0599000000",
        city: o.user.city || "رام الله والبيرة",
        address: o.user.address || "رام الله",
        notes: o.notes,
      },
      create: {
        id: o.id,
        orderNumber: o.orderNumber,
        idempotencyKey: o.idempotencyKey,
        userId: o.user.id,
        subtotal,
        discountAmount,
        historicalTax,
        historicalShippingFee: o.shippingFee,
        historicalTaxName: "ضريبة القيمة المضافة (VAT)",
        historicalTaxRate: 16.0,
        historicalTaxType: "PERCENTAGE",
        historicalTaxInclusion: "EXCLUSIVE",
        historicalTaxNumber: "PS-310123456",
        grandTotal,
        totalCogs,
        currency: "ILS",
        couponCode: o.couponCode,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentGateway: o.paymentGateway,
        phone: o.user.phone || "0599000000",
        city: o.user.city || "رام الله والبيرة",
        address: o.user.address || "رام الله",
        notes: o.notes,
        createdAt,
      },
    });

    await prisma.orderItem.upsert({
      where: { id: `${o.id}-item-1` },
      update: {
        orderId: order.id,
        productId: o.itemType === "PRODUCT" ? o.product!.id : null,
        courseId: o.itemType === "COURSE" ? o.course!.id : null,
        itemType: o.itemType,
        historicalTitle: o.itemType === "PRODUCT" ? o.product!.name : o.course!.title,
        quantity: o.quantity,
        historicalItemPrice: o.unitPrice,
        cogs: o.cogs,
        isOffer: o.itemType === "PRODUCT" ? Boolean(o.product!.isOffer) : false,
      },
      create: {
        id: `${o.id}-item-1`,
        orderId: order.id,
        productId: o.itemType === "PRODUCT" ? o.product!.id : null,
        courseId: o.itemType === "COURSE" ? o.course!.id : null,
        itemType: o.itemType,
        historicalTitle: o.itemType === "PRODUCT" ? o.product!.name : o.course!.title,
        quantity: o.quantity,
        historicalItemPrice: o.unitPrice,
        cogs: o.cogs,
        isOffer: o.itemType === "PRODUCT" ? Boolean(o.product!.isOffer) : false,
      },
    });

    await prisma.orderStatusHistory.upsert({
      where: { id: `${o.id}-hist-1` },
      update: {
        orderId: order.id,
        oldStatus: OrderStatus.PENDING,
        newStatus: o.status,
        userId: adminUser.id,
        reason: `تحديث حالة الطلب التلقائي إلى ${o.status}`,
      },
      create: {
        id: `${o.id}-hist-1`,
        orderId: order.id,
        oldStatus: OrderStatus.PENDING,
        newStatus: o.status,
        userId: adminUser.id,
        reason: `تحديث حالة الطلب التلقائي إلى ${o.status}`,
      },
    });

    if (coupon) {
      await prisma.couponUsage.upsert({
        where: { id: `${o.id}-coupon-usage` },
        update: {
          couponId: coupon.id,
          orderId: order.id,
          userId: o.user.id,
        },
        create: {
          id: `${o.id}-coupon-usage`,
          couponId: coupon.id,
          orderId: order.id,
          userId: o.user.id,
        },
      });
    }
  }

  // 3. LMS Enrollments, LessonProgress, QuizSubmissions, CourseCompletions, Certificates & Surveys
  const enrollmentTargets = [
    { user: primaryClient, course: courses[0], key: "seed-enroll-client-candles" },
    { user: primaryClient, course: courses[1], key: "seed-enroll-client-terrazzo" },
    { user: clients[1], course: courses[0], key: "seed-enroll-sara-candles" },
    { user: clients[2], course: courses[2], key: "seed-enroll-ahmad-marketing" },
    { user: clients[3], course: courses[1], key: "seed-enroll-dana-terrazzo" },
  ];

  for (const enr of enrollmentTargets) {
    await prisma.courseEnrollment.upsert({
      where: {
        userId_courseId: { userId: enr.user.id, courseId: enr.course.id },
      },
      update: {
        status: "ACTIVE",
        isLifetime: enr.course.accessDurationType === "LIFETIME",
        idempotencyKey: enr.key,
      },
      create: {
        userId: enr.user.id,
        courseId: enr.course.id,
        status: "ACTIVE",
        isLifetime: enr.course.accessDurationType === "LIFETIME",
        idempotencyKey: enr.key,
      },
    });
  }

  // Complete all lessons of Course 1 for primaryClient + partial progress on Course 2
  const candleLessons = lessonsByCourseSlug["azai-pro-candle-making"] || [];
  for (const lesson of candleLessons) {
    await prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: { userId: primaryClient.id, lessonId: lesson.id },
      },
      update: {
        courseId: courses[0].id,
        isCompleted: true,
        watchTimeSeconds: lesson.durationSeconds,
        watchPercentage: 100,
        completedAt: daysOffsetDate(-10),
      },
      create: {
        userId: primaryClient.id,
        courseId: courses[0].id,
        lessonId: lesson.id,
        isCompleted: true,
        watchTimeSeconds: lesson.durationSeconds,
        watchPercentage: 100,
        completedAt: daysOffsetDate(-10),
      },
    });
  }

  const terrazzoLessons = lessonsByCourseSlug["azai-terrazzo-craft-diploma"] || [];
  if (terrazzoLessons[0]) {
    await prisma.lessonProgress.upsert({
      where: {
        userId_lessonId: { userId: primaryClient.id, lessonId: terrazzoLessons[0].id },
      },
      update: {
        courseId: courses[1].id,
        isCompleted: true,
        watchTimeSeconds: terrazzoLessons[0].durationSeconds,
        watchPercentage: 100,
        completedAt: daysOffsetDate(-3),
      },
      create: {
        userId: primaryClient.id,
        courseId: courses[1].id,
        lessonId: terrazzoLessons[0].id,
        isCompleted: true,
        watchTimeSeconds: terrazzoLessons[0].durationSeconds,
        watchPercentage: 100,
        completedAt: daysOffsetDate(-3),
      },
    });
  }

  // Quiz Submission for primaryClient on Course 1
  await prisma.quizSubmission.upsert({
    where: { id: "seed-quiz-sub-01" },
    update: {
      userId: primaryClient.id,
      courseId: courses[0].id,
      quizId: "quiz-candles-final",
      scorePercent: 95,
      isPassed: true,
      answersJson: JSON.stringify({ q1: "صويا 100%", q2: "65-70°C", q3: "8%" }),
    },
    create: {
      id: "seed-quiz-sub-01",
      userId: primaryClient.id,
      courseId: courses[0].id,
      quizId: "quiz-candles-final",
      scorePercent: 95,
      isPassed: true,
      answersJson: JSON.stringify({ q1: "صويا 100%", q2: "65-70°C", q3: "8%" }),
    },
  });

  // Course Completion & Valid Issued Certificate for primaryClient on Course 1
  await prisma.courseCompletionRecord.upsert({
    where: {
      userId_courseId: { userId: primaryClient.id, courseId: courses[0].id },
    },
    update: {
      isCompleted: true,
      verifiedScore: 95,
      completedLessonsCount: candleLessons.length,
      totalLessonsCount: candleLessons.length,
      verificationDetailsJson: JSON.stringify({
        lessonsCompleted: candleLessons.length,
        quizPassed: true,
        verifiedBy: "SYSTEM_AUTO",
      }),
    },
    create: {
      userId: primaryClient.id,
      courseId: courses[0].id,
      isCompleted: true,
      verifiedScore: 95,
      completedLessonsCount: candleLessons.length,
      totalLessonsCount: candleLessons.length,
      verificationDetailsJson: JSON.stringify({
        lessonsCompleted: candleLessons.length,
        quizPassed: true,
        verifiedBy: "SYSTEM_AUTO",
      }),
    },
  });

  const certHash = crypto
    .createHash("sha256")
    .update(`AZAI-CERT-2026-0001:${primaryClient.id}:${courses[0].id}`)
    .digest("hex")
    .slice(0, 32);

  await prisma.issuedCertificate.upsert({
    where: { serialNumber: "AZAI-CERT-2026-0001" },
    update: {
      verificationHash: certHash,
      userId: primaryClient.id,
      courseId: courses[0].id,
      templateId: defaultTemplate.id,
      studentName: primaryClient.name,
      courseTitle: courses[0].title,
      gradeOrScore: 95,
      issuedBy: "SYSTEM_AUTO",
      status: "VALID",
    },
    create: {
      serialNumber: "AZAI-CERT-2026-0001",
      verificationHash: certHash,
      userId: primaryClient.id,
      courseId: courses[0].id,
      templateId: defaultTemplate.id,
      studentName: primaryClient.name,
      courseTitle: courses[0].title,
      completionDate: daysOffsetDate(-8),
      gradeOrScore: 95,
      issuedBy: "SYSTEM_AUTO",
      status: "VALID",
    },
  });

  // Course Survey Responses (with proper moderationStatus + isApproved sync)
  const surveys = [
    {
      user: primaryClient,
      course: courses[0],
      rating: 5,
      contentQualityRating: 5,
      instructorRating: 5,
      feedback: "دورة عملية رائعة ومفصلة جداً، ساعدتني في إطلاق مشروعي لصناعة الشموع الطبيعية في رام الله.",
      moderationStatus: "APPROVED",
      isApproved: true,
      isFeatured: true,
      officialResponse: "نعتز بنجاحك في إطلاق مشروعك ونتمنى لك دوام التميز مع شركة AZAI.",
      officialResponderName: adminUser.name,
      officialResponderRole: "الإدارة العليا",
    },
    {
      user: clients[1],
      course: courses[0],
      rating: 5,
      contentQualityRating: 5,
      instructorRating: 5,
      feedback: "شرح حساب النسب العطرية ومعالجة فقاعات الشمع كان واضحاً ودقيقاً للغاية.",
      moderationStatus: "APPROVED",
      isApproved: true,
      isFeatured: false,
      officialResponse: null,
      officialResponderName: null,
      officialResponderRole: null,
    },
    {
      user: clients[3],
      course: courses[1],
      rating: 5,
      contentQualityRating: 5,
      instructorRating: 4,
      feedback: "تطبيقات الصقل المائي والعزل للتيرازو أضافت جودة عالية لمنتجاتي في المشغل.",
      moderationStatus: "APPROVED",
      isApproved: true,
      isFeatured: true,
      officialResponse: null,
      officialResponderName: null,
      officialResponderRole: null,
    },
    {
      user: clients[2],
      course: courses[2],
      rating: 4,
      contentQualityRating: 5,
      instructorRating: 4,
      feedback: "محتوى عملي مباشر لفهم قمع المبيعات وإعلانات المشاريع المحلية.",
      moderationStatus: "PENDING_APPROVAL",
      isApproved: false,
      isFeatured: false,
      officialResponse: null,
      officialResponderName: null,
      officialResponderRole: null,
    },
  ];

  for (const s of surveys) {
    assertArabicQuality(s.feedback, "CourseSurveyResponse.feedback");
    await prisma.courseSurveyResponse.upsert({
      where: {
        userId_courseId: { userId: s.user.id, courseId: s.course.id },
      },
      update: {
        rating: s.rating,
        contentQualityRating: s.contentQualityRating,
        instructorRating: s.instructorRating,
        feedback: s.feedback,
        isApproved: s.isApproved,
        moderationStatus: s.moderationStatus,
        isFeatured: s.isFeatured,
        officialResponse: s.officialResponse,
        officialRespondedAt: s.officialResponse ? daysOffsetDate(-5) : null,
        officialResponderName: s.officialResponderName,
        officialResponderRole: s.officialResponderRole,
      },
      create: {
        userId: s.user.id,
        courseId: s.course.id,
        rating: s.rating,
        contentQualityRating: s.contentQualityRating,
        instructorRating: s.instructorRating,
        feedback: s.feedback,
        isApproved: s.isApproved,
        moderationStatus: s.moderationStatus,
        isFeatured: s.isFeatured,
        officialResponse: s.officialResponse,
        officialRespondedAt: s.officialResponse ? daysOffsetDate(-5) : null,
        officialResponderName: s.officialResponderName,
        officialResponderRole: s.officialResponderRole,
      },
    });
  }

  // 4. Customer Support Messages (Authentic Arabic, zero lorem ipsum)
  const messagesSpec = [
    {
      id: "seed-msg-01",
      name: "سارة محمود الجعبري",
      email: "sara.client@azai.com",
      subject: "استفسار حول شحن أطقم التيرازو بالجملة إلى رام الله",
      content: "مرحباً فريق AZAI، أرغب في معرفة تكلفة ومدة شحن 10 أطقم من بودرة وقوالب التيرازو إلى مشغلنا في رام الله.",
      isRead: true,
      replies: JSON.stringify([
        {
          content: "أهلاً بكِ أستاذة سارة، يتم تجهيز طلبات الجملة خلال 48 ساعة والتوصيل مجاني للطلبات فوق 300 شيكل.",
          date: daysOffsetDate(-4).toISOString(),
        },
      ]),
    },
    {
      id: "seed-msg-02",
      name: "أحمد سامي المصري",
      email: "ahmad.client@azai.com",
      subject: "طلب تفعيل باقة إدارة السوشيال ميديا والحملات",
      content: "نرجو التواصل معنا لتنسيق جدول تصوير مقاطع الريلز الشهرية وإطلاق حملة إعلانية لفرع نابلس الجديد.",
      isRead: true,
      replies: JSON.stringify([
        {
          content: "تم تعيين مختص المونتاج ومختص الإعلانات لحسابكم وتفعيل الباقة، يمكنكم المتابعة عبر بوابة العميل.",
          date: daysOffsetDate(-2).toISOString(),
        },
      ]),
    },
    {
      id: "seed-msg-03",
      name: "محمود إبراهيم عواد",
      email: "mahmoud.client@azai.com",
      subject: "سؤال عن شهادة دبلوم التيرازو المعتمدة",
      content: "هل تصدر الشهادة تلقائياً برمز تحقق إلكتروني بعد إتمام جميع الدروس والاختبار النهائي؟",
      isRead: false,
      replies: null,
    },
    {
      id: "seed-msg-04",
      name: "ريم عبد الله أبو شهاب",
      email: "reem.client@azai.com",
      subject: "تحديث موعد استلام طلبية الشموع",
      content: "أرجو تعديل عنوان الاستلام في جنين إلى الفرع الرئيسي قرب دوار السينما وإبلاغي قبل خروج المندوب.",
      isRead: false,
      replies: null,
    },
  ];

  for (const m of messagesSpec) {
    assertArabicQuality(m.subject, `Message(${m.id}).subject`);
    assertArabicQuality(m.content, `Message(${m.id}).content`);
    await prisma.message.upsert({
      where: { id: m.id },
      update: m,
      create: m,
    });
  }

  // 5. Notifications (Admin & Client)
  const notificationsSpec = [
    {
      id: "seed-notif-01",
      userId: null,
      title: "تم تأكيد طلب جديد #AZAI-2026-1002",
      desc: "أتمت العميلة نور الهدى القواسمي طلب طقم صب التيرازو الشامل عبر بوابة الدفع بنجاح.",
      type: "ORDER",
      link: "/admin/orders",
      isRead: true,
      metadata: JSON.stringify({ orderNumber: "AZAI-2026-1002" }),
    },
    {
      id: "seed-notif-02",
      userId: null,
      title: "رسالة دعم جديدة غير مقروءة",
      desc: "وصل استفسار جديد من محمود إبراهيم عواد حول شهادة دبلوم التيرازو المعتمدة.",
      type: "MESSAGE",
      link: "/admin/messages",
      isRead: false,
      metadata: JSON.stringify({ messageId: "seed-msg-03" }),
    },
    {
      id: "seed-notif-03",
      userId: null,
      title: "إصدار شهادة إتمام دورة تلقائياً",
      desc: "أتمت الطالبة نور الهدى القواسمي دورة الشموع بنسبة 100% وصدر لها السجل AZAI-CERT-2026-0001.",
      type: "SYSTEM",
      link: "/admin/lms/curriculum/certificates",
      isRead: false,
      metadata: JSON.stringify({ serialNumber: "AZAI-CERT-2026-0001" }),
    },
    {
      id: "seed-notif-04",
      userId: primaryClient.id,
      title: "شهادتك المعتمدة جاهزة للتحميل",
      desc: "مبارك إتمامك دورة احتراف صناعة الشموع المعطرة! يمكنك استعراض الشهادة والتحقق منها عبر لوحتك.",
      type: "USER",
      link: "/dashboard/certificates",
      isRead: false,
      metadata: JSON.stringify({ serialNumber: "AZAI-CERT-2026-0001" }),
    },
  ];

  for (const n of notificationsSpec) {
    assertArabicQuality(n.title, `Notification(${n.id}).title`);
    assertArabicQuality(n.desc, `Notification(${n.id}).desc`);
    await prisma.notification.upsert({
      where: { id: n.id },
      update: n,
      create: n,
    });
  }
}
