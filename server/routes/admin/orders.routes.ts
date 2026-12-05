import { Router } from "express";
import prisma from "../../models/prisma.js";
import { notifyDashboardClients } from "../admin.js";
import { validateRequest } from "../../middlewares/validate.js";
import { updateOrderStatusSchema } from "../../../shared/validations.js";
import { OrderStatus, PaymentStatus } from "../../../shared/types.js";
import { EntitlementsService } from "../../modules/lms/entitlements/entitlements.service.js";
import { EntitlementService } from "../../services/lms/entitlementService.js";

export const router = Router();

// Basic rate limiting for admin orders
const rateLimitMap: Record<string, { count: number; resetTime: number }> = {};
const rateLimitMiddleware = (req: any, res: any, next: any) => {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  if (!rateLimitMap[ip] || rateLimitMap[ip].resetTime < now) {
    rateLimitMap[ip] = { count: 1, resetTime: now + 60000 };
  } else {
    rateLimitMap[ip].count++;
    if (rateLimitMap[ip].count > 100) return res.status(429).json({ error: "Too many requests" });
  }
  next();
};

router.use(rateLimitMiddleware);

// Secure DTO for Admin Orders with full LMS course support
const formatAdminOrderDTO = (order: any, enrollmentsMap?: Record<string, any>) => {
  const items = Array.isArray(order.items) ? order.items.map((item: any) => {
    const isCourse = item.itemType === 'COURSE' || Boolean(item.courseId);
    let enrollment = null;
    if (isCourse && item.courseId && order.userId && enrollmentsMap) {
      const key = `${order.userId}_${item.courseId}`;
      enrollment = enrollmentsMap[key] || null;
    }

    return {
      id: item.id,
      itemType: isCourse ? 'COURSE' : 'PRODUCT',
      quantity: item.quantity,
      historicalItemPrice: item.historicalItemPrice,
      historicalTitle: item.historicalTitle || null,
      productId: item.productId || null,
      courseId: item.courseId || null,
      product: item.product ? {
        id: item.product.id,
        name: item.product.name,
        price: item.product.price,
        image: item.product.image || null
      } : null,
      course: item.course ? {
        id: item.course.id,
        title: item.course.title,
        slug: item.course.slug,
        thumbnail: item.course.thumbnail || null,
        price: item.course.price,
        level: item.course.level || null
      } : null,
      enrollment
    };
  }) : [];

  const hasLmsCourses = items.some((i: any) => i.itemType === 'COURSE' || Boolean(i.courseId));
  const hasStoreProducts = items.some((i: any) => i.itemType === 'PRODUCT' || Boolean(i.productId));

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentGateway: order.paymentGateway,
    grandTotal: order.grandTotal,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    couponCode: order.couponCode,
    createdAt: order.createdAt,
    city: order.city,
    phone: order.phone,
    address: order.address,
    notes: order.notes,
    hasLmsCourses,
    hasStoreProducts,
    orderDomain: hasLmsCourses && hasStoreProducts ? 'HYBRID' : hasLmsCourses ? 'LMS' : 'STORE',
    user: order.user ? {
      id: order.user.id,
      name: order.user.name,
      email: order.user.email,
      phone: order.user.phone,
      avatar: order.user.avatar || null
    } : null,
    items,
    history: Array.isArray(order.history) ? order.history.map((h: any) => ({
      id: h.id,
      oldStatus: h.oldStatus,
      newStatus: h.newStatus,
      createdAt: h.createdAt,
      reason: h.reason
    })) : []
  };
};

router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit as string) || 20));
    const search = req.query.search as string;
    const status = req.query.status as string;
    const paymentStatus = req.query.paymentStatus as string;
    const itemType = req.query.itemType as string; // ALL, COURSE, PRODUCT, HYBRID

    const query: any = {};
    if (status && status !== 'ALL') query.status = status;
    if (paymentStatus && paymentStatus !== 'ALL') query.paymentStatus = paymentStatus;
    
    if (itemType && itemType !== 'ALL') {
      if (itemType === 'COURSE') {
        query.items = { some: { OR: [{ itemType: 'COURSE' }, { courseId: { not: null } }] } };
      } else if (itemType === 'PRODUCT') {
        query.items = { some: { OR: [{ itemType: 'PRODUCT' }, { productId: { not: null } }] } };
      } else if (itemType === 'HYBRID') {
        query.AND = [
          { items: { some: { OR: [{ itemType: 'COURSE' }, { courseId: { not: null } }] } } },
          { items: { some: { OR: [{ itemType: 'PRODUCT' }, { productId: { not: null } }] } } }
        ];
      }
    }

    if (search) {
      const searchOR = [
        { orderNumber: { contains: search } },
        { phone: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { phone: { contains: search } } },
        { items: { some: { course: { title: { contains: search } } } } },
        { items: { some: { product: { name: { contains: search } } } } }
      ];
      if (query.OR) {
        query.AND = query.AND || [];
        query.AND.push({ OR: searchOR });
      } else {
        query.OR = searchOR;
      }
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where: query,
        select: {
           id: true,
           orderNumber: true,
           status: true,
           paymentStatus: true,
           paymentGateway: true,
           grandTotal: true,
           subtotal: true,
           discountAmount: true,
           couponCode: true,
           createdAt: true,
           city: true,
           phone: true,
           address: true,
           notes: true,
           userId: true,
           user: {
             select: { id: true, name: true, email: true, phone: true, avatar: true }
           },
           items: {
             select: {
               id: true,
               itemType: true,
               quantity: true,
               historicalItemPrice: true,
               historicalTitle: true,
               productId: true,
               courseId: true,
               product: { select: { id: true, name: true, price: true, image: true } },
               course: { select: { id: true, title: true, slug: true, thumbnail: true, price: true, level: true } }
             }
           },
           history: {
             select: {
               id: true,
               oldStatus: true,
               newStatus: true,
               createdAt: true,
               reason: true
             },
             orderBy: { createdAt: 'desc' }
           }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.order.count({ where: query })
    ]);

    // Batch fetch LMS course enrollments for all relevant users/courses in this page
    const userCoursePairs: { userId: string; courseId: string }[] = [];
    orders.forEach(o => {
      if (o.userId && Array.isArray(o.items)) {
        o.items.forEach(item => {
          if (item.courseId) {
            userCoursePairs.push({ userId: o.userId!, courseId: item.courseId });
          }
        });
      }
    });

    const enrollmentsMap: Record<string, any> = {};
    if (userCoursePairs.length > 0) {
      const userIds = Array.from(new Set(userCoursePairs.map(p => p.userId)));
      const courseIds = Array.from(new Set(userCoursePairs.map(p => p.courseId)));
      
      const enrollments = await prisma.courseEnrollment.findMany({
        where: {
          userId: { in: userIds },
          courseId: { in: courseIds }
        },
        select: {
          id: true,
          userId: true,
          courseId: true,
          status: true,
          accessStartsAt: true,
          expiresAt: true,
          isLifetime: true,
          createdAt: true
        }
      });

      enrollments.forEach(e => {
        enrollmentsMap[`${e.userId}_${e.courseId}`] = {
          id: e.id,
          status: e.status,
          isLifetime: e.isLifetime,
          accessStartsAt: e.accessStartsAt,
          expiresAt: e.expiresAt,
          enrolledAt: e.createdAt
        };
      });
    }

    const sanitizedOrders = orders.map(o => formatAdminOrderDTO(o, enrollmentsMap));

    res.json({ data: sanitizedOrders, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } });
  } catch (e) {
    console.error("Fetch orders error:", e);
    res.status(500).json({ error: "Server error" });
  }
});

// State machine validation
const isValidStatusTransition = (oldStatus: OrderStatus, newStatus: OrderStatus): boolean => {
  if (oldStatus === newStatus) return true;
  if (oldStatus === OrderStatus.CANCELLED || oldStatus === OrderStatus.COMPLETED) return false;
  
  if (oldStatus === OrderStatus.PENDING && newStatus === OrderStatus.PROCESSING) {
    console.warn(`[SECURITY] Attempted manual state transition from PENDING to PROCESSING blocked.`);
    return false;
  }
  
  return true;
};

// Helper function to sync LMS course enrollments on order status changes
async function syncLmsEnrollmentsForOrder(orderId: string, targetStatus: string, adminId: string = 'admin', reason?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { course: true } } }
  });

  if (!order || !order.userId) return;

  const courseItems = order.items.filter(i => i.itemType === 'COURSE' || Boolean(i.courseId));
  if (courseItems.length === 0) return;

  if (targetStatus === OrderStatus.COMPLETED || targetStatus === OrderStatus.PROCESSING) {
    for (const item of courseItems) {
      if (item.courseId) {
        try {
          await EntitlementsService.enrollUserInCourse(
            order.userId,
            item.courseId,
            `admin_order_${order.id}_${item.courseId}`
          );
        } catch (err) {
          console.error(`Failed to auto-enroll user ${order.userId} in course ${item.courseId}:`, err);
        }
      }
    }
  } else if (targetStatus === OrderStatus.CANCELLED) {
    for (const item of courseItems) {
      if (item.courseId) {
        try {
          await EntitlementsService.updateSubscriptionStatus(
            adminId,
            {
              userId: order.userId,
              courseId: item.courseId,
              status: 'CANCELLED',
              reason: reason || `Order ${order.orderNumber || order.id} was cancelled by admin.`
            }
          );
          await EntitlementService.revokeUserCourseSessions(order.userId, item.courseId);
        } catch (err) {
          console.error(`Failed to revoke enrollment for user ${order.userId} in course ${item.courseId}:`, err);
        }
      }
    }
  }
}

router.put("/:id/status", validateRequest(updateOrderStatusSchema), async (req, res, next) => {
  try {
    const { status, paymentStatus, version, reason } = req.body;
    const adminId = (req as any).user?.id || 'admin';
    
    // Find order
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json({ error: "Order not found" });

    // Optimistic Locking Check
    if (order.version !== version) {
      return res.status(409).json({ error: "Order was updated by someone else. Please refresh." });
    }

    if (order.paymentGateway !== "COD" && paymentStatus && paymentStatus !== order.paymentStatus) {
      return res.status(403).json({ error: "لا يمكن تعديل حالة الدفع للطلبات المدفوعة إلكترونياً يدوياً." });
    }

    if (status && !isValidStatusTransition(order.status as OrderStatus, status as OrderStatus)) {
      return res.status(400).json({ error: "Invalid status transition" });
    }

    // Execute in transaction
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: req.params.id },
        data: {
          ...(status ? { status } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
          version: { increment: 1 }
        },
        include: {
          user: { select: { id: true, name: true, email: true, phone: true, avatar: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, image: true, price: true } },
              course: { select: { id: true, title: true, slug: true, thumbnail: true, price: true, level: true } }
            }
          },
          history: { orderBy: { createdAt: 'desc' } }
        }
      });

      if (status && status !== order.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            oldStatus: order.status,
            newStatus: status,
            userId: adminId,
            reason: reason || 'Admin updated status'
          }
        });
      }

      return updated;
    }, { timeout: 20000 });

    // Sync LMS Enrollments if order status changed
    if (status && status !== order.status) {
      await syncLmsEnrollmentsForOrder(order.id, status, adminId, reason);
    }

    notifyDashboardClients();
    res.json(updatedOrder);
  } catch(e) { 
    console.error(e);
    res.status(500).json({ error: "Server error" }); 
  }
});

router.post("/bulk-update", async (req, res, next) => {
  try {
    const { orderIds, status, paymentStatus } = req.body;
    const adminId = (req as any).user?.id || 'admin';
    if (!Array.isArray(orderIds) || orderIds.length === 0) return res.status(400).json({ error: "No orders selected" });
    
    if (status && !Object.values(OrderStatus).includes(status)) return res.status(400).json({ error: "Invalid status value" });
    if (paymentStatus && !Object.values(PaymentStatus).includes(paymentStatus)) return res.status(400).json({ error: "Invalid paymentStatus value" });

    let updatedCount = 0;
    for (const id of orderIds) {
      const order = await prisma.order.findUnique({ where: { id } });
      if (order && order.status !== OrderStatus.COMPLETED && order.status !== OrderStatus.CANCELLED) {
         if (status && !isValidStatusTransition(order.status as OrderStatus, status as OrderStatus)) {
           continue;
         }
         
         const canUpdatePayment = order.paymentGateway === "COD";
         if (paymentStatus && !canUpdatePayment && paymentStatus !== order.paymentStatus) {
           continue;
         }

         await prisma.$transaction(async (tx) => {
           await tx.order.update({
             where: { id },
             data: {
               ...(status ? { status } : {}),
               ...(paymentStatus && canUpdatePayment ? { paymentStatus } : {}),
               version: { increment: 1 }
             }
           });
           
           if (status === "CANCELLED" && order.status !== "CANCELLED") {
             const shouldRestoreStock = order.paymentGateway === "COD" || order.paymentStatus === "COMPLETED";
             if (shouldRestoreStock) {
               const orderWithItems = await tx.order.findUnique({ where: { id: order.id }, include: { items: true } });
               if (orderWithItems) {
                 for (const item of orderWithItems.items) {
                   if (item.productId) {
                     await tx.product.update({
                       where: { id: item.productId },
                       data: { stock: { increment: item.quantity } }
                     });
                   }
                 }
               }
             }
           }
         });

         if (status && status !== order.status) {
           await syncLmsEnrollmentsForOrder(order.id, status, adminId, 'Bulk order status update');
         }

         updatedCount++;
      }
    }
    
    notifyDashboardClients();
    res.json({ success: true, updatedCount });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

// Dedicated endpoint to manually Grant or Revoke LMS access for a specific course in an order
router.post("/:id/lms-sync", async (req, res, next) => {
  try {
    const { action, courseId } = req.body; // action: 'enroll' | 'revoke'
    const adminId = (req as any).user?.id || 'admin';
    const orderId = req.params.id;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        items: { include: { course: true } }
      }
    });

    if (!order) return res.status(404).json({ error: "الطلب غير موجود" });
    if (!order.userId) return res.status(400).json({ error: "هذا الطلب غير مرتبط بحساب مستخدم مسجل" });

    const targetCourseItems = courseId
      ? order.items.filter(i => i.courseId === courseId)
      : order.items.filter(i => i.itemType === 'COURSE' || Boolean(i.courseId));

    if (targetCourseItems.length === 0) {
      return res.status(400).json({ error: "لا توجد دورات تدريبية مطابقة في هذا الطلب" });
    }

    const results = [];
    for (const item of targetCourseItems) {
      if (!item.courseId) continue;

      if (action === 'enroll') {
        const enrollment = await EntitlementsService.enrollUserInCourse(
          order.userId,
          item.courseId,
          `manual_admin_order_${order.id}_${item.courseId}_${Date.now()}`
        );
        results.push({ courseId: item.courseId, title: item.course?.title, action: 'ENROLLED', enrollment });
      } else if (action === 'revoke') {
        await EntitlementsService.updateSubscriptionStatus(
          adminId,
          {
            userId: order.userId,
            courseId: item.courseId,
            status: 'CANCELLED',
            reason: `Manual LMS access revocation from admin order ${order.orderNumber || order.id}`
          }
        );
        await EntitlementService.revokeUserCourseSessions(order.userId, item.courseId);
        results.push({ courseId: item.courseId, title: item.course?.title, action: 'REVOKED' });
      }
    }

    notifyDashboardClients();
    res.json({ success: true, results });
  } catch (e: any) {
    console.error("LMS Sync Error:", e);
    res.status(500).json({ error: e.message || "فشل في تحديث اشتراكات LMS" });
  }
});

