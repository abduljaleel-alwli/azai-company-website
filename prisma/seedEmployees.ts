import "dotenv/config";
import { prisma } from "./seed/utils.js";
import { seedEmployeesOnly } from "./seed/modules/operationsAndHr.seed.js";

async function run() {
  console.log("[Seed:Employees] Running idempotent AZAI HR employees seed...");
  await seedEmployeesOnly();
  console.log("[Seed:Employees] Completed successfully.");
}

run()
  .catch((error) => {
    console.error("[Seed:Employees] Failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
