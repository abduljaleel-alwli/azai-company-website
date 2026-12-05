import "dotenv/config";
import prisma from "../server/models/prisma.js";

/**
 * Cleanly purges ALL rows from all 49 Prisma database tables in strict
 * leaf-to-root foreign-key dependency order while preserving schema & tables.
 *
 * NOTE: Never drops tables or database. Intended only for explicit clean-slate resets.
 */
export async function purgeDatabase(): Promise<Record<string, number>> {
  const deletedCounts: Record<string, number> = {};

  const steps: Array<[string, () => Promise<{ count: number }>]> = [
    // 1. LMS Student Activity, Certificates & Logs
    ["CourseCompletionRecord", () => prisma.courseCompletionRecord.deleteMany()],
    ["CourseSurveyResponse", () => prisma.courseSurveyResponse.deleteMany()],
    ["QuizSubmission", () => prisma.quizSubmission.deleteMany()],
    ["LessonProgress", () => prisma.lessonProgress.deleteMany()],
    ["IssuedCertificate", () => prisma.issuedCertificate.deleteMany()],
    ["ActivePlaybackSession", () => prisma.activePlaybackSession.deleteMany()],
    ["StreamAuditLog", () => prisma.streamAuditLog.deleteMany()],
    ["VaasWebhookLog", () => prisma.vaasWebhookLog.deleteMany()],
    ["CourseEnrollment", () => prisma.courseEnrollment.deleteMany()],
    ["LearningTrackCourse", () => prisma.learningTrackCourse.deleteMany()],
    ["LearningTrack", () => prisma.learningTrack.deleteMany()],

    // 2. Coupons & Commerce Histories / Line Items
    ["CouponUsage", () => prisma.couponUsage.deleteMany()],
    ["CouponTargetCourse", () => prisma.couponTargetCourse.deleteMany()],
    ["CouponTargetProduct", () => prisma.couponTargetProduct.deleteMany()],
    ["CouponTargetCategory", () => prisma.couponTargetCategory.deleteMany()],
    ["Coupon", () => prisma.coupon.deleteMany()],
    ["OrderStatusHistory", () => prisma.orderStatusHistory.deleteMany()],
    ["OrderItem", () => prisma.orderItem.deleteMany()],
    ["Order", () => prisma.order.deleteMany()],

    // 3. LMS Curriculum & Media
    ["Lesson", () => prisma.lesson.deleteMany()],
    ["Module", () => prisma.module.deleteMany()],
    ["Course", () => prisma.course.deleteMany()],
    ["CertificateTemplate", () => prisma.certificateTemplate.deleteMany()],
    ["MediaAsset", () => prisma.mediaAsset.deleteMany()],
    ["VaasProviderConfig", () => prisma.vaasProviderConfig.deleteMany()],

    // 4. Store Catalog & Portfolios
    ["ProductAuditLog", () => prisma.productAuditLog.deleteMany()],
    ["Product", () => prisma.product.deleteMany()],
    ["Category (Sub)", () => prisma.category.deleteMany({ where: { parentId: { not: null } } })],
    ["Category (Root)", () => prisma.category.deleteMany()],
    ["Portfolio", () => prisma.portfolio.deleteMany()],

    // 5. Operations, Marketing & Staff Reports
    ["AdCampaign", () => prisma.adCampaign.deleteMany()],
    ["CustomerContent", () => prisma.customerContent.deleteMany()],
    ["ManagedClient", () => prisma.managedClient.deleteMany()],
    ["StaffDailyReport", () => prisma.staffDailyReport.deleteMany()],

    // 6. HR Employees
    ["EmployeePayment", () => prisma.employeePayment.deleteMany()],
    ["EmployeeAttendance", () => prisma.employeeAttendance.deleteMany()],
    ["EmployeeAchievement", () => prisma.employeeAchievement.deleteMany()],
    ["Employee", () => prisma.employee.deleteMany()],

    // 7. System Communications, Auth & Analytics
    ["Notification", () => prisma.notification.deleteMany()],
    ["Message", () => prisma.message.deleteMany()],
    ["AuditLog", () => prisma.auditLog.deleteMany()],
    ["Session", () => prisma.session.deleteMany()],
    ["AnalyticsEvent", () => prisma.analyticsEvent.deleteMany()],

    // 8. Settings Singletons
    ["SiteSettings", () => prisma.siteSettings.deleteMany()],
    ["PaymentSettings", () => prisma.paymentSettings.deleteMany()],
    ["InfrastructureSettings", () => prisma.infrastructureSettings.deleteMany()],
    ["TaxSettings", () => prisma.taxSettings.deleteMany()],
    ["SessionSecurityPolicy", () => prisma.sessionSecurityPolicy.deleteMany()],
    ["CourseReviewSettings", () => prisma.courseReviewSettings.deleteMany()],

    // 9. Root Users
    ["User", () => prisma.user.deleteMany()],
  ];

  for (const [label, op] of steps) {
    const res = await op();
    deletedCounts[label] = res.count;
  }

  return deletedCounts;
}

const isMainModule =
  typeof process !== "undefined" &&
  process.argv[1] &&
  (process.argv[1].endsWith("purge.ts") || process.argv[1].endsWith("purge.js"));

if (isMainModule) {
  (async () => {
    console.log("=== Executing Complete Database Purge (Rows Only, Schema Preserved) ===");
    const deleted = await purgeDatabase();
    const totalDeleted = Object.values(deleted).reduce((acc, n) => acc + n, 0);
    console.log("Purged rows per model:", JSON.stringify(deleted, null, 2));
    console.log(`Total deleted rows: ${totalDeleted}`);

    // Verify all 49 models have 0 rows
    const verifyProps = [
      "user", "course", "module", "lesson", "vaasProviderConfig", "mediaAsset",
      "courseEnrollment", "activePlaybackSession", "streamAuditLog", "vaasWebhookLog",
      "sessionSecurityPolicy", "session", "auditLog", "category", "product",
      "productAuditLog", "portfolio", "order", "orderStatusHistory", "orderItem",
      "message", "coupon", "couponTargetCourse", "couponTargetProduct",
      "couponTargetCategory", "couponUsage", "siteSettings", "analyticsEvent",
      "paymentSettings", "infrastructureSettings", "taxSettings", "learningTrack",
      "learningTrackCourse", "certificateTemplate", "issuedCertificate",
      "lessonProgress", "quizSubmission", "courseSurveyResponse", "courseReviewSettings",
      "courseCompletionRecord", "notification", "managedClient", "adCampaign",
      "customerContent", "employee", "employeePayment", "employeeAttendance",
      "employeeAchievement", "staffDailyReport",
    ] as const;

    const nonEmpty: Record<string, number> = {};
    for (const prop of verifyProps) {
      const count = await (prisma as any)[prop].count();
      if (count > 0) nonEmpty[prop] = count;
    }

    if (Object.keys(nonEmpty).length > 0) {
      console.error("Purge verification FAILED, non-empty models:", nonEmpty);
      process.exit(1);
    }
    console.log("Purge verification PASSED: All 49 Prisma models contain 0 rows.");
    await prisma.$disconnect();
  })().catch(async (err) => {
    console.error("Database purge failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
}
