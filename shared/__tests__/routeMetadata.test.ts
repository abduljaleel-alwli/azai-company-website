/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Enterprise Route Metadata & Next.js-Style Layout Cascading Verification Suite
 */

import {
  resolveRouteMetadata,
  normalizePath,
  matchPattern,
  ROUTE_METADATA_REGISTRY,
  LAYOUT_REGISTRY
} from '../routeMetadata';

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`[FAIL] ${message}: Expected "${String(expected)}", got "${String(actual)}"`);
  }
}

function assertContains(actual: string, substring: string, message: string): void {
  if (!actual.includes(substring)) {
    throw new Error(`[FAIL] ${message}: Expected string to contain "${substring}", got "${actual}"`);
  }
}

export function runRouteMetadataTests(): { passed: number; failed: number } {
  let passed = 0;
  let failed = 0;

  const runTest = (name: string, fn: () => void) => {
    try {
      fn();
      passed++;
      console.log(`  [PASS] ${name}`);
    } catch (err: any) {
      failed++;
      console.error(`  [FAIL] ${name}: ${err.message}`);
    }
  };

  console.log('=== Enterprise Route Metadata Architecture Verification ===');

  runTest('Root / Home Route Metadata Resolution', () => {
    const res = resolveRouteMetadata('/', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(res.canonicalPath, '/', 'Canonical path is /');
    assertEqual(res.layout, 'public', 'Public layout');
    assertContains(res.title, 'المنصة الرائدة للتدريب والمنتجات المتخصصة', 'Title includes main heading');
    assertContains(res.title, 'شركة أزاي | AZAI', 'Title includes siteName without double concatenation');
    assertContains(res.robots, 'index, follow', 'Home is indexable');
  });

  runTest('Public Shop & Courses Routes Resolution', () => {
    const shop = resolveRouteMetadata('/shop', { siteName: 'شركة أزاي | AZAI' });
    assertContains(shop.title, 'المتجر الإلكتروني', 'Shop title');
    assertEqual(shop.robots, 'index, follow', 'Shop is indexable');

    const courses = resolveRouteMetadata('/courses', { siteName: 'شركة أزاي | AZAI' });
    assertContains(courses.title, 'الدورات التدريبية والبرامج المهنية المعتمدة', 'Courses title');
    assertEqual(courses.robots, 'index, follow', 'Courses is indexable');
  });

  runTest('Dynamic Routes Resolution with Params (Product & Course & Cert)', () => {
    const product = resolveRouteMetadata('/product/prod_abc123', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(product.isDynamic, true, 'Product is marked dynamic');
    assertEqual(product.params.id, 'prod_abc123', 'Param id extracted');
    assertContains(product.title, 'prod_abc123', 'Title contains param if not overridden');

    const course = resolveRouteMetadata('/courses/fullstack-react', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(course.isDynamic, true, 'Course is marked dynamic');
    assertEqual(course.params.slugOrId, 'fullstack-react', 'Param slugOrId extracted');

    const cert = resolveRouteMetadata('/verify-certificate/AZAI-2026-999', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(cert.isDynamic, true, 'Cert is marked dynamic');
    assertEqual(cert.params.identifier, 'AZAI-2026-999', 'Param identifier extracted');
  });

  runTest('Auth Routes Strict Non-Indexing & Cascading', () => {
    const login = resolveRouteMetadata('/login', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(login.layout, 'auth', 'Auth layout');
    assertContains(login.robots, 'noindex, nofollow', 'Login has noindex');

    const register = resolveRouteMetadata('/register', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(register.layout, 'auth', 'Auth layout');
    assertContains(register.robots, 'noindex, nofollow', 'Register has noindex');
  });

  runTest('Client Dashboard Hierarchical Layout Cascading', () => {
    const dash = resolveRouteMetadata('/dashboard', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(dash.layout, 'dashboard', 'Dashboard layout');
    assertContains(dash.robots, 'noindex, nofollow', 'Dashboard has noindex');

    const orders = resolveRouteMetadata('/dashboard/orders', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(orders.layout, 'dashboard', 'Child inherits dashboard layout');
    assertContains(orders.robots, 'noindex, nofollow', 'Orders has noindex');

    const certs = resolveRouteMetadata('/dashboard/certificates', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(certs.layout, 'dashboard', 'Certificates dashboard layout');
  });

  runTest('Admin Control Center Routes & Wildcard Fallbacks', () => {
    const adminOverview = resolveRouteMetadata('/admin', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(adminOverview.layout, 'admin', 'Admin layout');
    assertContains(adminOverview.robots, 'noindex, nofollow', 'Admin has noindex');

    const adminSeo = resolveRouteMetadata('/admin/settings/seo', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(adminSeo.layout, 'admin', 'Admin SEO layout');

    // Unlisted admin sub-route
    const adminCustom = resolveRouteMetadata('/admin/custom-unknown-feature', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(adminCustom.layout, 'admin', 'Unlisted admin route cascades to admin layout');
    assertContains(adminCustom.robots, 'noindex, nofollow', 'Unlisted admin route has noindex');
  });

  runTest('Error Routes & 404 Resolution', () => {
    const err500 = resolveRouteMetadata('/500', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(err500.layout, 'error', '500 error layout');
    assertEqual(err500.statusCode, 500, '500 status code');

    const err404 = resolveRouteMetadata('/some-nonexistent-page-url', { siteName: 'شركة أزاي | AZAI' });
    assertEqual(err404.layout, 'error', '404 error layout');
    assertEqual(err404.statusCode, 404, '404 status code');
    assertContains(err404.title, '404', '404 in title');
  });

  runTest('Zero Duplicate SiteName Guarantee in Document Title', () => {
    const custom = resolveRouteMetadata('/contact', {
      siteName: 'شركة أزاي | AZAI',
      customTitle: 'اتصل بنا والتواصل المباشر | شركة أزاي | AZAI'
    });
    assertEqual(custom.title, 'اتصل بنا والتواصل المباشر | شركة أزاي | AZAI', 'No duplicate branding');
  });

  return { passed, failed };
}

// Auto-run if executed directly via tsx
if (process.argv[1]?.includes('routeMetadata.test')) {
  const { passed, failed } = runRouteMetadataTests();
  if (failed > 0) {
    process.exit(1);
  }
}
