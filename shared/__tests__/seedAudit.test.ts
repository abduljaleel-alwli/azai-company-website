/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Comprehensive Seed Data Audit, ReBAC Isolation, Auth & Security Verification Suite
 */

import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import prisma from '../../server/models/prisma.js';
import { UserRole, OrderStatus, PaymentStatus, PaymentGateway } from '../types.js';
import { DEV_DEMO_ACCOUNTS } from '../../prisma/seed/data/devAccounts.js';
import {
  isUserAssignedToClient,
  buildClientWhereClause,
} from '../../server/routes/admin/customerContent.routes.js';

const ARABIC_REGEX = /[\u0600-\u06FF]/;
const BANNED_PLACEHOLDERS = ['lorem', 'ipsum', 'dummy', 'asdf', 'test1234', 'sample text', 'foo bar', '313', 'منظمة 313', 'منضمة 313'];

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`[FAIL] ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`[FAIL] ${message}: Expected "${String(expected)}", got "${String(actual)}"`);
  }
}

function assertArabicText(value: string | null | undefined, label: string): void {
  assert(Boolean(value && value.trim().length > 0), `${label} must not be empty`);
  assert(ARABIC_REGEX.test(value!), `${label} must contain Arabic text: "${value}"`);
  const lower = value!.toLowerCase();
  for (const banned of BANNED_PLACEHOLDERS) {
    assert(!lower.includes(banned), `${label} contains banned placeholder "${banned}"`);
  }
}

export async function runSeedAuditTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  const runTest = async (name: string, fn: () => Promise<void> | void) => {
    try {
      await fn();
      passed++;
      console.log(`  [PASS] ${name}`);
    } catch (err: any) {
      failed++;
      console.error(`  [FAIL] ${name}: ${err.message}`);
    }
  };

  console.log('=== AZAI Seed Audit, RBAC/ReBAC & Security Verification ===');

  await runTest('All 7 UserRole accounts seeded with valid bcrypt hashes & active status', async () => {
    const dbRoles = await prisma.user.findMany({
      select: { id: true, email: true, role: true, password: true, isApproved: true, isEmailVerified: true, accountStatus: true },
    });
    const presentRoles = new Set(dbRoles.map((u) => u.role));
    for (const role of Object.values(UserRole)) {
      assert(presentRoles.has(role), `Missing user for role ${role}`);
    }

    for (const acc of DEV_DEMO_ACCOUNTS) {
      const user = dbRoles.find((u) => u.email.toLowerCase() === acc.email.toLowerCase());
      assert(user, `Missing canonical dev account ${acc.email}`);
      assertEqual(user!.role, acc.role, `Role mismatch for ${acc.email}`);
      assertEqual(user!.isApproved, true, `isApproved for ${acc.email}`);
      assertEqual(user!.isEmailVerified, true, `isEmailVerified for ${acc.email}`);
      assertEqual(user!.accountStatus, 'ACTIVE', `accountStatus for ${acc.email}`);
      const passwordMatches = await bcrypt.compare(acc.password, user!.password);
      assert(passwordMatches, `Bcrypt password verification failed for ${acc.email}`);
    }
  });

  await runTest('Platform singletons, currency ILS, VAT 16%, and 5 VaaS providers', async () => {
    const site = await prisma.siteSettings.findUnique({ where: { id: 'CURRENT_SITE_SETTINGS' } });
    assert(site, 'Missing SiteSettings CURRENT_SITE_SETTINGS');
    assertEqual(site!.siteName, 'شركة AZAI', 'SiteSettings.siteName must strictly equal شركة AZAI');
    assertEqual(site!.defaultCurrency, 'ILS', 'SiteSettings defaultCurrency');
    assertEqual(site!.defaultCurrencySymbol, '₪', 'SiteSettings defaultCurrencySymbol');
    assertEqual(site!.themePrimaryColor, '#fbd700', 'SiteSettings themePrimaryColor');
    assertArabicText(site!.siteName, 'SiteSettings.siteName');
    assert(!site!.siteName.includes('313') && !site!.metaDescription?.includes('313'), 'SiteSettings must never contain 313');

    const tax = await prisma.taxSettings.findUnique({ where: { id: 'CURRENT_TAX_SETTINGS' } });
    assert(tax, 'Missing TaxSettings');
    assertEqual(tax!.taxRate, 16, 'TaxSettings taxRate');

    const payment = await prisma.paymentSettings.findUnique({ where: { id: 'CURRENT_PAYMENT_SETTINGS' } });
    assert(payment, 'Missing PaymentSettings');

    const infra = await prisma.infrastructureSettings.findUnique({ where: { id: 'CURRENT_INFRASTRUCTURE_SETTINGS' } });
    assert(infra, 'Missing InfrastructureSettings');

    const policy = await prisma.sessionSecurityPolicy.findUnique({ where: { id: 'GLOBAL_SECURITY_POLICY' } });
    assert(policy, 'Missing SessionSecurityPolicy');

    const reviewSettings = await prisma.courseReviewSettings.findUnique({ where: { id: 'GLOBAL_REVIEW_SETTINGS' } });
    assert(reviewSettings, 'Missing CourseReviewSettings');

    const providers = await prisma.vaasProviderConfig.findMany();
    assertEqual(providers.length, 5, 'Expected 5 VaasProviderConfig entries');
  });

  await runTest('Store, LMS, Coupons, Orders & Certificates schema & enum alignment', async () => {
    const [categories, products, portfolios, courses, tracks, orders, coupons, completions, certs, surveys] =
      await Promise.all([
        prisma.category.findMany(),
        prisma.product.findMany(),
        prisma.portfolio.findMany(),
        prisma.course.findMany({ include: { modules: { include: { lessons: true } } } }),
        prisma.learningTrack.findMany({ include: { courses: true } }),
        prisma.order.findMany({ include: { items: true, history: true } }),
        prisma.coupon.findMany({ include: { targetCourses: true, targetProducts: true, targetCategories: true, usages: true } }),
        prisma.courseCompletionRecord.findMany(),
        prisma.issuedCertificate.findMany(),
        prisma.courseSurveyResponse.findMany(),
      ]);

    assert(categories.length >= 11, 'Expected at least 11 categories');
    assert(products.length >= 10, 'Expected at least 10 products');
    assert(portfolios.length >= 4, 'Expected at least 4 portfolios');
    assert(courses.length >= 3, 'Expected at least 3 courses');
    assert(tracks.length >= 1 && tracks[0].courses.length >= 3, 'Expected LearningTrack with 3 courses');
    assert(orders.length >= 7, 'Expected at least 7 orders');
    assert(coupons.length >= 4, 'Expected at least 4 coupons');
    assert(completions.length >= 1, 'Expected at least 1 CourseCompletionRecord');
    assert(certs.length >= 1, 'Expected at least 1 IssuedCertificate');

    const moderationStatuses = new Set(surveys.map((s) => s.moderationStatus));
    assert(moderationStatuses.has('APPROVED'), 'Expected APPROVED survey responses');
    assert(moderationStatuses.has('PENDING_APPROVAL'), 'Expected PENDING_APPROVAL survey responses');

    const validStatuses = new Set<string>(Object.values(OrderStatus));
    const validPaymentStatuses = new Set<string>(Object.values(PaymentStatus));
    const validGateways = new Set<string>(Object.values(PaymentGateway));

    for (const order of orders) {
      assert(validStatuses.has(order.status), `Invalid OrderStatus: ${order.status}`);
      assert(validPaymentStatuses.has(order.paymentStatus), `Invalid PaymentStatus: ${order.paymentStatus}`);
      assert(validGateways.has(order.paymentGateway), `Invalid PaymentGateway: ${order.paymentGateway}`);
      assert(order.items.length > 0, `Order ${order.orderNumber} missing OrderItems`);
      assert(order.history.length > 0, `Order ${order.orderNumber} missing OrderStatusHistory`);
    }

    const totalCouponTargets = coupons.reduce(
      (sum, c) => sum + c.targetCourses.length + c.targetProducts.length + c.targetCategories.length,
      0
    );
    assert(totalCouponTargets >= 3, 'Expected course, product, and category coupon targets');
  });

  await runTest('ReBAC Client Assignment & Isolation (Positive + Negative Scopes)', async () => {
    const clients = await prisma.managedClient.findMany({ orderBy: { id: 'asc' } });
    assertEqual(clients.length, 4, 'Expected exactly 4 seeded ManagedClient rows');

    const usersByRole = new Map<string, { id: string; name: string; email: string; role: string; phone: string | null }>();
    for (const acc of DEV_DEMO_ACCOUNTS) {
      const user = await prisma.user.findUnique({
        where: { email: acc.email },
        select: { id: true, name: true, email: true, role: true, phone: true },
      });
      assert(user, `Missing user ${acc.email}`);
      usersByRole.set(acc.role, user!);
    }

    const expectedClientIdsByRole: Record<string, string[]> = {
      SUPER_ADMIN: ['seed-mc-01', 'seed-mc-02', 'seed-mc-03', 'seed-mc-04'],
      ADMIN: ['seed-mc-01', 'seed-mc-02', 'seed-mc-03', 'seed-mc-04'],
      DESIGNER: ['seed-mc-01', 'seed-mc-02'],
      CONTENT_WRITER: ['seed-mc-01', 'seed-mc-02'],
      VIDEO_EDITOR: ['seed-mc-01', 'seed-mc-03'],
      ADS_SPECIALIST: ['seed-mc-01', 'seed-mc-03'],
      CLIENT: ['seed-mc-01'],
    };

    for (const [role, expectedIds] of Object.entries(expectedClientIdsByRole)) {
      const user = usersByRole.get(role)!;

      // 1. In-memory ReBAC helper check
      const assignedIds = clients
        .filter((client) => isUserAssignedToClient(client, user))
        .map((c) => c.id)
        .sort();
      assertEqual(
        JSON.stringify(assignedIds),
        JSON.stringify([...expectedIds].sort()),
        `isUserAssignedToClient mismatch for ${role}`
      );

      // 2. Prisma query-level buildClientWhereClause check
      const queried = await prisma.managedClient.findMany({
        where: buildClientWhereClause(user),
        select: { id: true },
        orderBy: { id: 'asc' },
      });
      const queriedIds = queried.map((c) => c.id).sort();
      assertEqual(
        JSON.stringify(queriedIds),
        JSON.stringify([...expectedIds].sort()),
        `buildClientWhereClause DB query mismatch for ${role}`
      );
    }
  });

  await runTest('Arabic Content Quality Across Seeded Domains', async () => {
    const [products, categories, courses, portfolios, messages, contents, employees, reports] =
      await Promise.all([
        prisma.product.findMany(),
        prisma.category.findMany(),
        prisma.course.findMany(),
        prisma.portfolio.findMany(),
        prisma.message.findMany(),
        prisma.customerContent.findMany(),
        prisma.employee.findMany(),
        prisma.staffDailyReport.findMany(),
      ]);

    for (const p of products) assertArabicText(p.name, `Product(${p.sku}).name`);
    for (const c of categories) assertArabicText(c.name, `Category(${c.id}).name`);
    for (const course of courses) assertArabicText(course.title, `Course(${course.slug}).title`);
    for (const port of portfolios) assertArabicText(port.title, `Portfolio(${port.id}).title`);
    for (const msg of messages) assertArabicText(msg.subject, `Message(${msg.id}).subject`);
    for (const item of contents) assertArabicText(item.title, `CustomerContent(${item.id}).title`);
    for (const emp of employees) assertArabicText(emp.fullName, `Employee(${emp.nationalId}).fullName`);
    for (const rep of reports) assertArabicText(rep.tasksSummary, `StaffDailyReport(${rep.id}).tasksSummary`);
  });

  await runTest('HR & Daily Operations Seeding Completeness', async () => {
    const [employees, payments, attendance, achievements, reports, campaigns, content] = await Promise.all([
      prisma.employee.count(),
      prisma.employeePayment.count(),
      prisma.employeeAttendance.count(),
      prisma.employeeAchievement.count(),
      prisma.staffDailyReport.count(),
      prisma.adCampaign.count(),
      prisma.customerContent.count(),
    ]);
    assertEqual(employees, 5, 'Employee count');
    assertEqual(payments, 10, 'EmployeePayment count');
    assertEqual(attendance, 50, 'EmployeeAttendance count');
    assertEqual(achievements, 10, 'EmployeeAchievement count');
    assertEqual(reports, 4, 'StaffDailyReport count');
    assertEqual(campaigns, 3, 'AdCampaign count');
    assertEqual(content, 8, 'CustomerContent count');
  });

  await runTest('Excluded Runtime/Transient Log & Session Tables Are Never Seeded', async () => {
    const seedDir = path.resolve(process.cwd(), 'prisma/seed');
    const collectFiles = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? collectFiles(full) : [full];
      });

    const excludedModels = [
      'prisma.session.',
      'prisma.auditLog.',
      'prisma.productAuditLog.',
      'prisma.activePlaybackSession.',
      'prisma.streamAuditLog.',
      'prisma.vaasWebhookLog.',
      'prisma.analyticsEvent.',
    ];

    const seedFiles = [
      path.resolve(process.cwd(), 'prisma/seed.ts'),
      path.resolve(process.cwd(), 'prisma/seedEmployees.ts'),
      ...collectFiles(seedDir),
    ];

    for (const file of seedFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const modelCall of excludedModels) {
        assert(!content.includes(modelCall), `${file} must not write to excluded transient table (${modelCall})`);
      }
      assert(!content.includes('313'), `${file} must never contain 313`);
    }
  });

  await runTest('Login.tsx & Server Bootstrap Production Security Hardening', () => {
    const loginPath = path.resolve(process.cwd(), 'client/pages/auth/Login.tsx');
    const loginSource = fs.readFileSync(loginPath, 'utf8');
    assert(!loginSource.includes('Password123!'), 'Login.tsx must NOT contain hardcoded Password123!');
    assert(!loginSource.includes('defaultEmail'), 'Login.tsx must NOT contain defaultEmail auto-fill');
    assert(!loginSource.includes('@azai.com'), 'Login.tsx must NOT contain @azai.com credentials');
    assert(loginSource.includes('import.meta.env.DEV'), 'Login.tsx must guard DevDemoAccounts with import.meta.env.DEV');

    const bootstrapPath = path.resolve(process.cwd(), 'server/services/bootstrapUsers.ts');
    const bootstrapSource = fs.readFileSync(bootstrapPath, 'utf8');
    assert(
      bootstrapSource.includes('NODE_ENV === "production"') || bootstrapSource.includes("NODE_ENV === 'production'"),
      'bootstrapUsers.ts must guard against production execution'
    );
  });

  return { passed, failed };
}

const isMainModule =
  (typeof import.meta !== 'undefined' && import.meta.url && import.meta.url.endsWith('seedAudit.test.ts')) ||
  process.argv[1]?.includes('seedAudit.test');

if (isMainModule) {
  runSeedAuditTests()
    .then(async ({ passed, failed }) => {
      console.log(`\nSummary: ${passed} passed, ${failed} failed`);
      await prisma.$disconnect();
      if (failed > 0) process.exit(1);
    })
    .catch(async (err) => {
      console.error('Seed audit test suite crashed:', err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
