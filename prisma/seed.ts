import "dotenv/config";
import { prisma } from "./seed/utils.js";
import { purgeDatabase } from "./purge.js";
import { seedSettings } from "./seed/modules/settings.seed.js";
import { seedUsers } from "./seed/modules/users.seed.js";
import { seedStore } from "./seed/modules/store.seed.js";
import { seedLms } from "./seed/modules/lms.seed.js";
import { seedCommerceAndLmsActivity } from "./seed/modules/commerceAndLmsActivity.seed.js";
import { seedOperationsAndHr } from "./seed/modules/operationsAndHr.seed.js";

async function main() {
  const shouldPurge = process.argv.includes("--purge");

  if (shouldPurge) {
    console.log("[Seed] --purge flag detected. Executing explicit clean-slate purge first...");
    const deleted = await purgeDatabase();
    const total = Object.values(deleted).reduce((sum, v) => sum + v, 0);
    console.log(`[Seed] Purge complete (${total} rows deleted).`);
  }

  console.log("[Seed] 1/6 Seeding system & VaaS settings...");
  await seedSettings();

  console.log("[Seed] 2/6 Seeding canonical role users & clients...");
  const usersCtx = await seedUsers();

  console.log("[Seed] 3/6 Seeding store categories, products & portfolios...");
  const storeCtx = await seedStore();

  console.log("[Seed] 4/6 Seeding LMS templates, media assets, courses & tracks...");
  const lmsCtx = await seedLms(usersCtx.byRole.SUPER_ADMIN.id);

  console.log("[Seed] 5/6 Seeding coupons, orders, enrollments, certificates, reviews, messages & notifications...");
  await seedCommerceAndLmsActivity(usersCtx, storeCtx, lmsCtx);

  console.log("[Seed] 6/6 Seeding ManagedClients, CustomerContent, AdCampaigns, StaffDailyReports & HR Employees...");
  await seedOperationsAndHr(usersCtx);

  console.log("[Seed] AZAI Arabic-first idempotent seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("[Seed] Fatal error during seed execution:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
