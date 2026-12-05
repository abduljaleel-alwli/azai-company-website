import prisma from "../../models/prisma.js";

export interface CourseEligibilityCheckInput {
  userId?: string | null;
  email?: string | null;
  courseIds: string[];
  ipAddress?: string;
  userAgent?: string;
  excludeOrderId?: string | null;
}

export interface BlockedCourseDetail {
  courseId: string;
  courseTitle: string;
  reason: string;
  code: "ALREADY_ACTIVE_ENROLLED" | "PENDING_ORDER_EXISTS" | "SUSPENDED_ACCOUNT" | "LIFETIME_ACCESS_EXISTS";
  expiresAt?: Date | null;
  orderNumber?: string | null;
  orderId?: string | null;
}

export interface CourseEligibilityResult {
  eligible: boolean;
  blockedCourses: BlockedCourseDetail[];
  message?: string;
}

export class CoursePurchaseGuard {
  /**
   * Military-Grade Multi-Tenant & Zero-Trust Eligibility Evaluator
   * Validates active enrollments, lifetime entitlements, grace periods, and pending payment holds.
   */
  public static async checkEligibility(input: CourseEligibilityCheckInput): Promise<CourseEligibilityResult> {
    const { userId, email, courseIds, ipAddress, userAgent, excludeOrderId } = input;

    if (!courseIds || courseIds.length === 0) {
      return { eligible: true, blockedCourses: [] };
    }

    const cleanCourseIds = Array.from(new Set(courseIds.filter(Boolean)));
    const blockedCourses: BlockedCourseDetail[] = [];
    const now = new Date();

    // 1. Resolve target User ID
    let targetUserId: string | null = userId || null;
    let targetEmail: string | null = email || null;

    if (!targetUserId && targetEmail) {
      const existingUser = await prisma.user.findFirst({
        where: {
          email: { equals: targetEmail }
        },
        select: { id: true, email: true }
      });
      if (existingUser) {
        targetUserId = existingUser.id;
      }
    } else if (targetUserId && !targetEmail) {
      const existingUser = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { email: true }
      });
      if (existingUser) {
        targetEmail = existingUser.email;
      }
    }

    // Fetch titles for courses
    const courses = await prisma.course.findMany({
      where: { id: { in: cleanCourseIds } },
      select: { id: true, title: true }
    });

    const getCourseTitle = (id: string) => courses.find(c => c.id === id)?.title || "دورة تدريبية";

    // 2. Evaluate User Active Enrollments if user exists
    if (targetUserId) {
      const enrollments = await prisma.courseEnrollment.findMany({
        where: {
          userId: targetUserId,
          courseId: { in: cleanCourseIds }
        }
      });

      for (const enrollment of enrollments) {
        const title = getCourseTitle(enrollment.courseId);

        if (enrollment.status === "SUSPENDED") {
          blockedCourses.push({
            courseId: enrollment.courseId,
            courseTitle: title,
            reason: `تم إيقاف اشتراكك في دورة "${title}" لأسباب إدارية. يرجى التواصل مع الدعم الفني.`,
            code: "SUSPENDED_ACCOUNT"
          });
          continue;
        }

        if (["ACTIVE", "GRACE_PERIOD", "COMPLETED"].includes(enrollment.status)) {
          // Check Expiration
          const isExpired = !enrollment.isLifetime && enrollment.expiresAt && enrollment.expiresAt <= now;
          if (!isExpired) {
            if (enrollment.isLifetime || !enrollment.expiresAt) {
              blockedCourses.push({
                courseId: enrollment.courseId,
                courseTitle: title,
                reason: `أنت تمتلك اشتراكاً دائماً (مدى الحياة) في دورة "${title}". لا يمكنك إعادت شراء دورة تملكها بالفعل.`,
                code: "LIFETIME_ACCESS_EXISTS",
                expiresAt: null
              });
            } else {
              const formattedDate = new Intl.DateTimeFormat("ar-EG", { year: "numeric", month: "long", day: "numeric" }).format(enrollment.expiresAt);
              blockedCourses.push({
                courseId: enrollment.courseId,
                courseTitle: title,
                reason: `أنت مشترك بالفعل في دورة "${title}" ولديك صلاحية وصول نشطة حتى ${formattedDate}. لا داعي لإعادة الشراء طالما أن اشتراكك فعال.`,
                code: "ALREADY_ACTIVE_ENROLLED",
                expiresAt: enrollment.expiresAt
              });
            }
          }
        } else if (enrollment.status === "PENDING_PAYMENT") {
          blockedCourses.push({
            courseId: enrollment.courseId,
            courseTitle: title,
            reason: `اشتراكك في دورة "${title}" بانتظار تأكيد إتمام عملية الدفع.`,
            code: "PENDING_ORDER_EXISTS"
          });
        }
      }

      // Check CourseEntitlements table if defined for zero-trust coverage
      if ((prisma as any).courseEntitlement) {
        const entitlements = await (prisma as any).courseEntitlement.findMany({
          where: {
            userId: targetUserId,
            courseId: { in: cleanCourseIds },
            status: "ACTIVE"
          }
        });

        for (const ent of entitlements) {
          // Avoid duplicate blocked entries if already caught
          if (blockedCourses.some(b => b.courseId === ent.courseId)) continue;

          const isExpired = ent.expiresAt && ent.expiresAt <= now;
          if (!isExpired) {
            const title = getCourseTitle(ent.courseId);
            blockedCourses.push({
              courseId: ent.courseId,
              courseTitle: title,
              reason: `أنت تملك استحقاقاً فعالاً لمشاهدة دورة "${title}". لا يمكنك شرائها مجدداً.`,
              code: "ALREADY_ACTIVE_ENROLLED",
              expiresAt: ent.expiresAt
            });
          }
        }
      }
    }

    // 3. Evaluate Active Pending Orders (Prevents duplicate pending payment orders)
    const pendingOrderWhere: any = {
      status: "PENDING",
      paymentStatus: "PENDING",
      items: {
        some: {
          courseId: { in: cleanCourseIds }
        }
      }
    };

    if (excludeOrderId) {
      pendingOrderWhere.id = { not: excludeOrderId };
    }

    if (targetUserId) {
      pendingOrderWhere.OR = [
        { userId: targetUserId },
        ...(targetEmail ? [{ guestEmail: targetEmail }] : [])
      ];
    } else if (targetEmail) {
      pendingOrderWhere.guestEmail = targetEmail;
    }

    if (targetUserId || targetEmail) {
      const pendingOrders = await prisma.order.findMany({
        where: pendingOrderWhere,
        include: {
          items: {
            select: { courseId: true }
          }
        },
        orderBy: { createdAt: "desc" }
      });

      for (const pOrder of pendingOrders) {
        for (const item of pOrder.items) {
          if (item.courseId && cleanCourseIds.includes(item.courseId)) {
            if (!blockedCourses.some(b => b.courseId === item.courseId)) {
              const title = getCourseTitle(item.courseId);
              blockedCourses.push({
                courseId: item.courseId,
                courseTitle: title,
                reason: `يوجد لديك طلب معلق برقم (${pOrder.orderNumber}) يتضمن دورة "${title}". يرجى استكمال الدفع للطلب الحالي أو إلغائه قبل إنشاء طلب جديد.`,
                code: "PENDING_ORDER_EXISTS",
                orderNumber: pOrder.orderNumber,
                orderId: pOrder.id
              });
            }
          }
        }
      }
    }

    const isEligible = blockedCourses.length === 0;

    // 4. Audit Log on violation attempt (Defense-in-Depth Forensics)
    if (!isEligible) {
      try {
        await prisma.auditLog.create({
          data: {
            userId: targetUserId || null,
            action: "DUPLICATE_COURSE_PURCHASE_PREVENTED",
            details: JSON.stringify({
              targetEmail,
              blockedCourses,
              inputCourseIds: cleanCourseIds
            }),
            ipAddress: ipAddress || "127.0.0.1",
            userAgent: userAgent || "Internal System"
          }
        });
      } catch (auditErr) {
        console.error("Failed to log DUPLICATE_COURSE_PURCHASE_PREVENTED audit log:", auditErr);
      }
    }

    return {
      eligible: isEligible,
      blockedCourses,
      message: isEligible ? undefined : blockedCourses[0]?.reason
    };
  }
}
