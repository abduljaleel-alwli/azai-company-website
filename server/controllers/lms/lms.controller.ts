import { Response } from "express";
import prisma from "../../models/prisma.js";
import { AuthRequest } from "../../middlewares/auth.js";
import { EntitlementService } from "../../services/lms/entitlementService.js";
import { VaasProviderFactory } from "../../services/lms/vaasProvider.js";
import { z } from "zod";
import sanitizeHtml from "sanitize-html";
import { lmsModuleSchema, updateLmsModuleSchema, lmsLessonSchema, updateLmsLessonSchema } from "../../../shared/validations.js";

// Helper to format Zod validation errors into a clean, military-grade security error response
function formatZodError(err: z.ZodError) {
  const issues = err.issues.map(i => i.message);
  const mainMessage = issues.length > 0 ? issues.join(' | ') : "بيانات الإدخال غير صالحة";
  return {
    error: mainMessage,
    issues: err.issues,
    fieldErrors: err.flatten().fieldErrors,
  };
}

// Military-grade sanitization using sanitize-html against XSS / script injection vectors
function sanitizeInputString(val?: string | null): string {
  if (!val) return "";
  return sanitizeHtml(val, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
}

// Input validation schemas
const createCourseSchema = z.object({
  title: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(2, "عنوان الدورة يجب أن يتكون من حرفين على الأقل")
       .max(200, "عنوان الدورة طويل جداً (الحد الأقصى 200 حرف)")
    ),
  slug: z
    .string()
    .trim()
    .min(2, "الرابط المختصر يجب أن يتكون من حرفين على الأقل")
    .max(100, "الرابط المختصر طويل جداً")
    .transform(s => {
      const formatted = s.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
      return formatted.length >= 2 ? formatted : `course-${Date.now().toString(36)}`;
    }),
  description: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(10, "وصف الدورة يجب أن يتكون من 10 أحرف على الأقل (يرجى إضافة وصف تفصيلي للدورة)")
       .max(5000, "وصف الدورة طويل جداً (الحد الأقصى 5000 حرف)")
    ),
  thumbnail: z.string().trim().optional().nullable(),
  price: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseFloat(v) || 0 : v))
    .pipe(z.number().min(0, "السعر لا يمكن أن يكون سالباً")),
  isPublished: z.boolean().default(false),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).default("BEGINNER"),
  accessDurationType: z.enum(["MONTH_1", "MONTH_6", "YEAR_1", "LIFETIME", "CUSTOM"]).default("LIFETIME"),
  accessDurationDays: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || null : v))
    .nullable()
    .optional(),
});

const createModuleSchema = z.object({
  courseId: z.string().min(1, "معرف الدورة مطلوب"),
  title: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(2, "عنوان الوحدة يجب أن يتكون من حرفين على الأقل")
       .max(200, "عنوان الوحدة طويل جداً (الحد الأقصى 200 حرف)")
    ),
  description: z
    .string()
    .trim()
    .max(2000, "وصف الوحدة طويل جداً (الحد الأقصى 2000 حرف)")
    .optional()
    .nullable()
    .transform(val => (val ? sanitizeInputString(val) : null)),
  sortOrder: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v))
    .default(0),
});

const createLessonSchema = z.object({
  moduleId: z.string().min(1, "معرف الوحدة مطلوب"),
  title: z
    .string()
    .trim()
    .transform(sanitizeInputString)
    .pipe(
      z.string()
       .min(2, "عنوان الدرس يجب أن يتكون من حرفين على الأقل")
       .max(200, "عنوان الدرس طويل جداً (الحد الأقصى 200 حرف)")
    ),
  description: z
    .string()
    .trim()
    .max(5000, "وصف الدرس طويل جداً (الحد الأقصى 5000 حرف)")
    .optional()
    .nullable()
    .transform(val => (val ? sanitizeInputString(val) : null)),
  durationSeconds: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v))
    .default(0),
  sortOrder: z
    .union([z.number(), z.string()])
    .transform(v => (typeof v === 'string' ? parseInt(v, 10) || 0 : v))
    .default(0),
  isPreview: z.boolean().default(false),
  videoProvider: z
    .enum(["BUNNY_STREAM", "YOUTUBE", "VIMEO", "DIRECT_URL", "LOCAL_MEDIA", "LOCAL"])
    .default("BUNNY_STREAM"),
  videoLibraryId: z.string().trim().optional().nullable(),
  videoId: z.string().trim().min(1, "معرف الفيديو (Video ID) مطلوب"),
});

export class LmsController {
  /**
   * List all published courses (or all courses if Super Admin)
   */
  public static async getCourses(req: AuthRequest, res: Response) {
    try {
      const isUserAdmin = req.user?.role === "SUPER_ADMIN" || req.user?.role === "ADMIN";
      const whereClause = isUserAdmin ? {} : { isPublished: true };

      const courses = await prisma.course.findMany({
        where: whereClause,
        include: {
          instructor: {
            select: { id: true, name: true, avatar: true },
          },
          modules: {
            select: {
              id: true,
              lessons: { select: { id: true } },
            },
          },
          _count: {
            select: { enrollments: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      // If user logged in, fetch user's active enrollments
      let enrolledCourseIds = new Set<string>();
      if (req.user?.id) {
        const enrollments = await prisma.courseEnrollment.findMany({
          where: {
            userId: req.user.id,
            status: "ACTIVE",
          },
          select: { courseId: true },
        });
        enrolledCourseIds = new Set(enrollments.map((e: any) => e.courseId));
      }

      const formatted = courses.map((course: any) => {
        const totalLessons = course.modules.reduce((sum: number, m: any) => sum + m.lessons.length, 0);
        return {
          id: course.id,
          title: course.title,
          slug: course.slug,
          description: course.description,
          thumbnail: course.thumbnail,
          price: course.price,
          isPublished: Boolean(course.isPublished),
          isFeatured: Boolean(course.isFeatured),
          isCertificateEnabled: Boolean(course.isCertificateEnabled),
          level: course.level,
          accessDurationType: course.accessDurationType,
          accessDurationDays: course.accessDurationDays,
          instructor: course.instructor,
          studentsCount: course._count.enrollments,
          totalModulesCount: course.modules.length,
          totalLessonsCount: totalLessons,
          isEnrolled: enrolledCourseIds.has(course.id),
          createdAt: course.createdAt,
        };
      });

      return res.json({ courses: formatted });
    } catch (err: any) {
      console.error("LmsController.getCourses error:", err);
      return res.status(500).json({ error: "فشل في تحميل الدورات التدريبية" });
    }
  }

  /**
   * Get single course details with module & lesson structure
   */
  public static async getCourseDetails(req: AuthRequest, res: Response) {
    try {
      const { slugOrId } = req.params;
      const userId = req.user?.id;
      const userRole = req.user?.role;

      const isUserAdmin = userRole === "SUPER_ADMIN" || userRole === "ADMIN";
      const whereConditions: any[] = [
        { OR: [{ id: slugOrId }, { slug: slugOrId }] }
      ];

      if (!isUserAdmin) {
        whereConditions.push({ isPublished: true });
      }

      const course = await prisma.course.findFirst({
        where: { AND: whereConditions },
        include: {
          instructor: {
            select: { id: true, name: true, avatar: true },
          },
          modules: {
            orderBy: { sortOrder: "asc" },
            include: {
              lessons: {
                orderBy: { sortOrder: "asc" },
              },
            },
          },
        },
      });

      if (!course) {
        return res.status(404).json({ error: "الدورة التدريبية غير موجودة" });
      }

      // Check if user is enrolled & check auto-expiry
      let isEnrolled = false;
      let enrollmentDetails: any = null;

      if (userId) {
        if (userRole === "SUPER_ADMIN" || userRole === "ADMIN" || course.instructorId === userId) {
          isEnrolled = true;
        } else {
          const enrollment = await prisma.courseEnrollment.findFirst({
            where: {
              userId,
              courseId: course.id,
            },
          });

          if (enrollment) {
            const now = new Date();
            // Check auto-expiry for ACTIVE enrollments
            if (enrollment.status === "ACTIVE" && !enrollment.isLifetime && enrollment.expiresAt && enrollment.expiresAt <= now) {
              await prisma.courseEnrollment.update({
                where: { id: enrollment.id },
                data: { status: "EXPIRED" },
              });
              enrollment.status = "EXPIRED";
            }

            if (enrollment.status === "ACTIVE" || enrollment.status === "GRACE_PERIOD") {
              isEnrolled = true;
            }

            const daysRemaining = enrollment.isLifetime
              ? null
              : enrollment.expiresAt
              ? Math.max(0, Math.ceil((new Date(enrollment.expiresAt).getTime() - now.getTime()) / (1000 * 3600 * 24)))
              : null;

            enrollmentDetails = {
              status: enrollment.status,
              accessStartsAt: enrollment.accessStartsAt,
              expiresAt: enrollment.expiresAt,
              isLifetime: enrollment.isLifetime,
              daysRemaining,
            };
          }
        }
      }

      // Zero-Trust BOLA Protection: Redact raw videoId and videoLibraryId from locked lessons
      const sanitizedModules = course.modules.map((mod: any) => ({
        id: mod.id,
        title: mod.title,
        description: mod.description,
        sortOrder: mod.sortOrder,
        lessons: mod.lessons.map((les: any) => {
          const isAccessible = isEnrolled || les.isPreview;
          return {
            id: les.id,
            title: les.title,
            description: les.description,
            durationSeconds: les.durationSeconds,
            sortOrder: les.sortOrder,
            isPreview: les.isPreview,
            isLocked: !isAccessible,
            // Hide sensitive provider video identifiers unless authorized or admin
            videoProvider: (isUserAdmin || isAccessible) ? les.videoProvider : null,
            videoLibraryId: (isUserAdmin || isAccessible) ? les.videoLibraryId : null,
            videoId: (isUserAdmin || isAccessible) ? les.videoId : null,
          };
        }),
      }));

      return res.json({
        course: {
          id: course.id,
          title: course.title,
          slug: course.slug,
          description: course.description,
          thumbnail: course.thumbnail,
          price: course.price,
          isPublished: Boolean(course.isPublished),
          isFeatured: Boolean(course.isFeatured),
          isCertificateEnabled: Boolean(course.isCertificateEnabled),
          level: course.level,
          accessDurationType: course.accessDurationType,
          accessDurationDays: course.accessDurationDays,
          instructor: course.instructor,
          isEnrolled,
          enrollmentDetails,
          enrollment: enrollmentDetails,
          modules: sanitizedModules,
          createdAt: course.createdAt,
        },
      });
    } catch (err: any) {
      console.error("LmsController.getCourseDetails error:", err);
      return res.status(500).json({ error: "فشل في تحميل تفاصيل الدورة" });
    }
  }

  /**
   * Issue short-lived video playback token & session registration
   */
  public static async requestStreamToken(req: AuthRequest, res: Response) {
    try {
      const { lessonId, deviceFingerprint } = req.body;
      if (!lessonId) {
        return res.status(400).json({ error: "معرف الدرس مطلوب" });
      }

      if (!req.user) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول لمشاهدة الفيديو" });
      }

      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      const streamResult = await EntitlementService.requestStreamToken({
        userId: req.user.id,
        userEmail: req.user.email || req.user.id,
        userRole: req.user.role,
        lessonId,
        clientIp,
        userAgent,
        deviceFingerprint,
      });

      if (!streamResult.allowed) {
        return res.status(403).json({ error: streamResult.reason });
      }

      return res.json(streamResult);
    } catch (err: any) {
      console.error("LmsController.requestStreamToken error:", err);
      return res.status(500).json({ error: "حدث خطأ أثناء إعداد بث الفيديو" });
    }
  }

  /**
   * Heartbeat to sync active playback session & detect concurrent stream hijack
   */
  public static async heartbeat(req: AuthRequest, res: Response) {
    try {
      const { sessionToken } = req.body;
      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const userAgent = req.headers["user-agent"] || "Unknown Browser";

      const result = await EntitlementService.processHeartbeat(sessionToken, clientIp, userAgent);

      if (!result.valid) {
        return res.status(401).json({
          error: result.reason || "جلسة غير صالحة",
          sessionRevoked: true,
        });
      }

      return res.json({ status: "OK", timestamp: new Date().toISOString() });
    } catch (err: any) {
      return res.status(500).json({ error: "Heartbeat failed" });
    }
  }

  /**
   * Enroll in a course
   */
  public static async enrollCourse(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }

      const { courseId, idempotencyKey } = req.body;
      if (!courseId) {
        return res.status(400).json({ error: "معرف الدورة مطلوب" });
      }

      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course) {
        return res.status(404).json({ error: "الدورة غير موجودة" });
      }

      // Check if free or paid
      if (course.price > 0 && req.user.role !== "SUPER_ADMIN" && req.user.role !== "ADMIN") {
        // Enforce payment confirmation flow or allow test enrollment
      }

      const enrollment = await EntitlementService.enrollUser(req.user.id, courseId, idempotencyKey);
      return res.json({
        message: "تم التسجيل في الدورة بنجاح!",
        enrollmentId: enrollment.enrollmentId,
      });
    } catch (err: any) {
      console.error("LmsController.enrollCourse error:", err);
      return res.status(500).json({ error: "حدث خطأ أثناء التسجيل في الدورة" });
    }
  }

  /**
   * Webhook Handler for VaaS Events & Payment confirmations
   */
  public static async handleWebhook(req: any, res: Response) {
    try {
      const provider = req.params.provider?.toUpperCase() || "BUNNY_STREAM";
      const signature = req.headers["x-signature"] || req.headers["paypal-transmission-sig"] || "";
      const rawBody = req.rawBody || JSON.stringify(req.body);

      const secret = process.env.LMS_WEBHOOK_SECRET || "lms_webhook_secret_key";
      const vaasProvider = VaasProviderFactory.getProvider(provider);

      const isValidSignature = vaasProvider.verifyWebhookSignature(signature, rawBody, secret);
      
      // In production mode, reject invalid signatures
      if (process.env.NODE_ENV === "production" && !isValidSignature) {
        return res.status(401).json({ error: "توقيع التنبيه الإلكتروني غير صالح" });
      }

      const eventId = req.body.eventId || req.body.id || `evt_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      const eventType = req.body.eventType || req.body.event || "UNKNOWN_EVENT";

      // Database idempotency check
      const existing = await prisma.vaasWebhookLog.findUnique({ where: { eventId } });
      if (existing) {
        return res.json({ status: "ALREADY_PROCESSED" });
      }

      await prisma.vaasWebhookLog.create({
        data: {
          provider,
          eventId,
          eventType,
          payload: JSON.stringify(req.body),
          status: "PROCESSED",
        },
      });

      // Automatic MediaAsset Status Synchronization upon Bunny Webhook events
      const videoGuid = req.body.VideoGuid || req.body.VideoId || req.body.videoGuid || req.body.videoId || req.body.guid;
      if (videoGuid) {
        const matchingAsset = await prisma.mediaAsset.findFirst({
          where: { externalMediaId: String(videoGuid) },
        });

        if (matchingAsset) {
          const statusNum = req.body.Status ?? req.body.status;
          let newStatus = matchingAsset.status;
          if (statusNum === 4 || eventType.toLowerCase().includes("encoded") || eventType.toLowerCase().includes("ready")) {
            newStatus = "READY";
          } else if (statusNum === 3 || eventType.toLowerCase().includes("uploaded")) {
            newStatus = "PROCESSING";
          } else if (statusNum === 5 || eventType.toLowerCase().includes("error") || eventType.toLowerCase().includes("failed")) {
            newStatus = "ERROR";
          }

          const length = req.body.Length || req.body.length || req.body.duration;
          const width = req.body.Width || req.body.width;
          const height = req.body.Height || req.body.height;

          await prisma.mediaAsset.update({
            where: { id: matchingAsset.id },
            data: {
              status: newStatus,
              ...(length ? { durationSeconds: Number(length) } : {}),
              ...(width && height ? { resolution: `${width}x${height}` } : {}),
            },
          });
        }
      }

      return res.json({ status: "SUCCESS" });
    } catch (err: any) {
      console.error("LmsController.handleWebhook error:", err);
      return res.status(500).json({ error: "Webhook error" });
    }
  }

  // ================= ADMIN CONTROLLER METHODS =================

  public static async adminCreateCourse(req: AuthRequest, res: Response) {
    try {
      const parsed = createCourseSchema.parse(req.body);
      const instructorId = req.user!.id;

      const existingSlug = await prisma.course.findUnique({ where: { slug: parsed.slug } });
      if (existingSlug) {
        return res.status(400).json({ error: "الرابط المختصر (slug) مستخدم بالفعل في دورة أخرى" });
      }

      const course = await prisma.course.create({
        data: {
          ...parsed,
          instructorId,
        },
      });

      return res.status(201).json({ message: "تم إنشاء الدورة بنجاح", course });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json(formatZodError(err));
      }
      console.error("LmsController.adminCreateCourse error:", err);
      return res.status(500).json({ error: "فشل في إنشاء الدورة" });
    }
  }

  public static async adminUpdateCourse(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const parsed = createCourseSchema.partial().parse(req.body);

      if (parsed.slug) {
        const existingSlug = await prisma.course.findFirst({
          where: { slug: parsed.slug, NOT: { id } },
        });
        if (existingSlug) {
          return res.status(400).json({ error: "الرابط المختصر مستخدم في دورة أخرى" });
        }
      }

      const course = await prisma.course.update({
        where: { id },
        data: parsed,
      });

      return res.json({ message: "تم تحديث الدورة بنجاح", course });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json(formatZodError(err));
      }
      return res.status(500).json({ error: "فشل في تحديث الدورة" });
    }
  }

  public static async adminDeleteCourse(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      await prisma.course.delete({ where: { id } });
      return res.json({ message: "تم حذف الدورة بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في حذف الدورة" });
    }
  }

  public static async adminCreateModule(req: AuthRequest, res: Response) {
    try {
      const body = {
        ...req.body,
        title: sanitizeInputString(req.body?.title),
        description: req.body?.description ? sanitizeInputString(req.body.description) : undefined,
      };
      const parsed = lmsModuleSchema.parse(body);
      const moduleItem = await prisma.module.create({
        data: parsed,
      });
      return res.status(201).json({ message: "تم إضافة الوحدة بنجاح", module: moduleItem });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json(formatZodError(err));
      }
      return res.status(400).json({ error: "بيانات الوحدة غير صالحة" });
    }
  }

  public static async adminUpdateModule(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const body = { ...req.body };
      if (typeof body.title === "string") body.title = sanitizeInputString(body.title);
      if (typeof body.description === "string") body.description = sanitizeInputString(body.description);

      const parsed = updateLmsModuleSchema.parse(body);
      const moduleItem = await prisma.module.update({
        where: { id },
        data: parsed,
      });
      return res.json({ message: "تم تحديث الوحدة بنجاح", module: moduleItem });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json(formatZodError(err));
      }
      return res.status(500).json({ error: "فشل في تحديث الوحدة" });
    }
  }

  public static async adminDeleteModule(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      await prisma.module.delete({ where: { id } });
      return res.json({ message: "تم حذف الوحدة بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في حذف الوحدة" });
    }
  }

  public static async adminCreateLesson(req: AuthRequest, res: Response) {
    try {
      const body = {
        ...req.body,
        title: sanitizeInputString(req.body?.title),
        description: req.body?.description ? sanitizeInputString(req.body.description) : undefined,
      };
      const parsed = lmsLessonSchema.parse(body);

      // Verify module exists
      const targetModule = await prisma.module.findUnique({ where: { id: parsed.moduleId } });
      if (!targetModule) {
        return res.status(404).json({ error: "الوحدة التعليمية غير موجودة" });
      }

      const lesson = await prisma.lesson.create({
        data: parsed,
      });
      return res.status(201).json({ message: "تم إضافة الدرس بنجاح", lesson });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json(formatZodError(err));
      }
      console.error("LmsController.adminCreateLesson error:", err);
      return res.status(400).json({ error: err?.message || "بيانات الدرس غير صالحة" });
    }
  }

  public static async adminUpdateLesson(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const body = { ...req.body };
      if (typeof body.title === "string") body.title = sanitizeInputString(body.title);
      if (typeof body.description === "string") body.description = sanitizeInputString(body.description);

      const parsed = updateLmsLessonSchema.parse(body);
      const lesson = await prisma.lesson.update({
        where: { id },
        data: parsed,
      });
      return res.json({ message: "تم تحديث الدرس بنجاح", lesson });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json(formatZodError(err));
      }
      console.error("LmsController.adminUpdateLesson error:", err);
      return res.status(500).json({ error: err?.message || "فشل في تحديث الدرس" });
    }
  }

  public static async adminDeleteLesson(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      await prisma.lesson.delete({ where: { id } });
      return res.json({ message: "تم حذف الدرس بنجاح" });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في حذف الدرس" });
    }
  }

  public static async adminGetStreamLogs(req: AuthRequest, res: Response) {
    try {
      const logs = await prisma.streamAuditLog.findMany({
        take: 50,
        orderBy: { createdAt: "desc" },
      });
      return res.json({ logs });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في تحميل سجلات الأمان" });
    }
  }
}
