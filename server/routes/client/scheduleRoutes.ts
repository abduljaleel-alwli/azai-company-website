import { Router } from "express";
import { authenticateToken, AuthRequest } from "../../middlewares/auth.js";
import prisma from "../../models/prisma.js";
import { parsePackageDetails } from "../admin/customerContent.routes.js";

export const clientScheduleRouter = Router();

clientScheduleRouter.use(authenticateToken);

// GET /api/client/publishing/my-schedule
// Returns the client's own publishing schedule, package details, subscription validity, and remaining time
clientScheduleRouter.get("/my-schedule", async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: "الرجاء تسجيل الدخول للوصول إلى جدول النشر" });
    }

    const liveUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, role: true },
    });

    if (!liveUser) {
      return res.status(404).json({ error: "المستخدم غير موجود" });
    }

    // Match client in managedClient table via clientUserId, email, or phone
    const clientRecord = await prisma.managedClient.findFirst({
      where: {
        OR: [
          { clientUserId: liveUser.id },
          { clientEmail: liveUser.email },
          ...(liveUser.phone ? [{ phone: liveUser.phone }] : []),
          { name: liveUser.name },
        ],
      },
      include: {
        contents: {
          orderBy: [{ scheduledDate: "asc" }, { serialNumber: "asc" }],
          select: {
            id: true,
            serialNumber: true,
            contentType: true,
            title: true,
            description: true,
            mediaUrl: true,
            thumbnailUrl: true,
            attachments: true,
            status: true,
            platform: true,
            dimensions: true,
            scheduledDate: true,
            creatorName: true,
            notes: true,
            createdAt: true,
          },
        },
      },
    });

    if (!clientRecord) {
      return res.json({
        hasActivePackage: false,
        message: "لا توجد باقة نشطة أو جدول نشر مرتبط بحسابك حالياً. يمكنك التواصل مع إدارة AZAI لتفعيل اشتراكك.",
        client: null,
        stats: null,
        contents: [],
      });
    }

    const packageDetails = parsePackageDetails(clientRecord.notes, clientRecord.service);

    // Calculate Subscription duration and remaining time
    const now = new Date();
    const start = new Date(clientRecord.startDate);
    const end = new Date(clientRecord.endDate);

    const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const remainingMs = end.getTime() - now.getTime();
    const remainingDays = Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
    const isExpired = remainingMs <= 0;
    const progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((now.getTime() - start.getTime()) / (end.getTime() - start.getTime())) * 100))
    );

    // Scheduled Tasks Breakdown
    const allContents = clientRecord.contents;
    const designs = allContents.filter((c) => c.contentType === "DESIGN");
    const reels = allContents.filter((c) => c.contentType === "REEL");
    const ads = allContents.filter((c) => c.contentType === "AD_CAMPAIGN");

    const completedCount = allContents.filter(
      (c) => c.status === "تم النشر" || c.status === "معتمد"
    ).length;

    res.json({
      hasActivePackage: true,
      client: {
        id: clientRecord.id,
        name: clientRecord.name,
        service: clientRecord.service,
        status: clientRecord.status,
        startDate: clientRecord.startDate.toISOString(),
        endDate: clientRecord.endDate.toISOString(),
        designer: clientRecord.designer,
        videoEditor: clientRecord.videoEditor,
        contentWriter: clientRecord.contentWriter,
        adsSpecialist: clientRecord.adsSpecialist,
        packageDetails,
      },
      subscription: {
        totalDays,
        remainingDays,
        isExpired,
        progressPercent: isExpired ? 100 : progressPercent,
        startDateFormatted: start.toLocaleDateString("ar-EG"),
        endDateFormatted: end.toLocaleDateString("ar-EG"),
      },
      stats: {
        totalContent: allContents.length,
        designsCount: designs.length,
        designsQuota: packageDetails.designsCount,
        reelsCount: reels.length,
        reelsQuota: packageDetails.reelsCount,
        adsCount: ads.length,
        adsQuota: packageDetails.adsCount,
        completedCount,
        inProgressCount: allContents.length - completedCount,
      },
      contents: allContents.map((c) => ({
        ...c,
        scheduledDate: c.scheduledDate ? c.scheduledDate.toISOString() : null,
        createdAt: c.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});
