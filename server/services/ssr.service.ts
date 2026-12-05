/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Full-Spectrum Server-Side Rendering (SSR) & Pre-Hydration Engine
 * Generates rich, semantic, crawlable HTML payloads for the <body> content
 * and serializes initial state for zero-CLS, sub-second LCP client hydration.
 */

import prisma from "../models/prisma.js";
import { formatPrice } from "../../shared/currency.js";
import { SsrInitialData } from "../../shared/ssrTypes.js";
import { escapeHtml, cleanText } from "./seo.service.js";
import { normalizePath } from "../../shared/routeMetadata.js";

interface SsrCacheEntry {
  html: string;
  initialData: SsrInitialData;
  statusCode: number;
  expiresAt: number;
}

const SSR_CACHE_TTL_MS = 45_000;
const SSR_SETTINGS_TTL_MS = 60_000;
const SSR_CACHE_MAX_ENTRIES = 100;
const ssrRouteCache = new Map<string, SsrCacheEntry>();
let ssrSettingsCache: { siteSettings: any; paymentSettings: any; expiresAt: number } | null = null;

export function clearSsrCache(): void {
  ssrRouteCache.clear();
  ssrSettingsCache = null;
}

export class SsrService {
  /**
   * Safely serializes data into a script tag without XSS vulnerabilities
   */
  public static serializeInitialData(data: SsrInitialData): string {
    const jsonStr = JSON.stringify(data);
    const safeStr = jsonStr
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    return `<script id="__INITIAL_DATA__">window.__INITIAL_DATA__ = ${safeStr};</script>`;
  }

  private static async getCachedGlobalSettings(): Promise<{ siteSettings: any; paymentSettings: any }> {
    const now = Date.now();
    if (ssrSettingsCache && now < ssrSettingsCache.expiresAt) {
      return {
        siteSettings: ssrSettingsCache.siteSettings,
        paymentSettings: ssrSettingsCache.paymentSettings
      };
    }

    try {
      const [siteSettings, paymentSettings] = await Promise.all([
        prisma.siteSettings.findUnique({ where: { id: "CURRENT_SITE_SETTINGS" } }),
        prisma.paymentSettings.findUnique({
          where: { id: "CURRENT_PAYMENT_SETTINGS" },
          select: {
            enableCod: true,
            enablePaypal: true,
            enableCybersource: true
          }
        })
      ]);
      ssrSettingsCache = {
        siteSettings,
        paymentSettings,
        expiresAt: now + SSR_SETTINGS_TTL_MS
      };
      return { siteSettings, paymentSettings };
    } catch {
      return {
        siteSettings: ssrSettingsCache?.siteSettings || null,
        paymentSettings: ssrSettingsCache?.paymentSettings || null
      };
    }
  }

  /**
   * Main entry point to resolve data and optionally render full semantic HTML body
   */
  public static async renderRouteHtml(
    rawPath: string,
    req?: any,
    options: { dataOnly?: boolean } = {}
  ): Promise<{ html: string; initialData: SsrInitialData; statusCode: number }> {
    const path = normalizePath(rawPath);
    const dataOnly = Boolean(options.dataOnly);
    const isCacheable = !path.startsWith("/verify-certificate/") && !path.startsWith("/admin") && !path.startsWith("/dashboard");
    const cacheKey = `${dataOnly ? "data" : "html"}|${path}`;

    if (isCacheable) {
      const cached = ssrRouteCache.get(cacheKey);
      if (cached && Date.now() < cached.expiresAt) {
        return {
          html: cached.html,
          initialData: cached.initialData,
          statusCode: cached.statusCode
        };
      }
    }

    let statusCode = 200;

    // 1. Fetch Global Settings & Payment Settings (with TTL cache)
    const { siteSettings, paymentSettings } = await this.getCachedGlobalSettings();

    const brandName = siteSettings?.siteName || "المنصة";
    const brandLogo = siteSettings?.logo || "";
    const phone = siteSettings?.phone || "+970 59 900 0000";
    const email = siteSettings?.email || "info@example.com";
    const address = siteSettings?.address || "فلسطين، القدس - شارع صلاح الدين";

    const initialData: SsrInitialData = {
      routePath: path,
      timestamp: Date.now(),
      settings: siteSettings ? {
        ...siteSettings,
        enableCod: paymentSettings ? paymentSettings.enableCod : siteSettings.enableCod,
        enablePaypal: paymentSettings ? paymentSettings.enablePaypal : siteSettings.enablePaypal,
        enableCybersource: paymentSettings ? paymentSettings.enableCybersource : false,
        socialLinks: typeof siteSettings.socialLinks === 'string' ? JSON.parse(siteSettings.socialLinks || '[]') : siteSettings.socialLinks
      } : null
    };

    let mainContentHtml = "";

    try {
      if (path === "/") {
        // HOME ROUTE
        const [featuredCourses, featuredProducts, categories] = await Promise.all([
          prisma.course.findMany({
            where: { isPublished: true, isFeatured: true },
            take: 4,
            orderBy: { createdAt: "desc" },
            include: {
              instructor: { select: { id: true, name: true, avatar: true } },
              modules: {
                include: {
                  lessons: { select: { id: true, durationSeconds: true } }
                }
              },
              _count: { select: { enrollments: true, surveyResponses: true } }
            }
          }),
          prisma.product.findMany({
            where: { isArchived: false, isFeatured: true },
            take: 8,
            orderBy: { createdAt: "desc" },
            include: { category: true }
          }),
          prisma.category.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            take: 12
          })
        ]);

        initialData.homeFeaturedCourses = featuredCourses;
        initialData.homeFeaturedProducts = featuredProducts;
        initialData.categories = categories;

        if (!dataOnly) {
          mainContentHtml = this.renderHomeView({
            brandName,
            courses: featuredCourses,
            products: featuredProducts,
            categories
          });
        }
      } else if (path === "/courses" || path.startsWith("/courses?")) {
        // COURSES CATALOG
        const [courses, totalCount, categories] = await Promise.all([
          prisma.course.findMany({
            where: { isPublished: true },
            take: 12,
            orderBy: { createdAt: "desc" },
            include: {
              instructor: { select: { id: true, name: true, avatar: true } },
              modules: {
                include: { lessons: { select: { id: true, durationSeconds: true } } }
              },
              _count: { select: { enrollments: true } }
            }
          }),
          prisma.course.count({ where: { isPublished: true } }),
          prisma.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } })
        ]);

        initialData.coursesCatalog = {
          courses,
          pagination: {
            totalItems: totalCount,
            totalPages: Math.ceil(totalCount / 12) || 1,
            currentPage: 1,
            pageSize: 12,
            hasNextPage: totalCount > 12,
            hasPrevPage: false
          }
        };
        initialData.categories = categories;

        if (!dataOnly) {
          mainContentHtml = this.renderCoursesCatalogView({
            courses,
            totalCount,
            categories,
            brandName
          });
        }
      } else if (path.startsWith("/courses/")) {
        // COURSE DETAIL
        const slugOrId = path.replace("/courses/", "").split("/")[0].split("?")[0];
        const course = await prisma.course.findFirst({
          where: {
            OR: [{ slug: slugOrId }, { id: slugOrId }],
            isPublished: true
          },
          include: {
            instructor: { select: { id: true, name: true, avatar: true, email: true } },
            certificateTemplate: true,
            modules: {
              orderBy: { sortOrder: "asc" },
              include: {
                lessons: {
                  orderBy: { sortOrder: "asc" },
                  select: {
                    id: true,
                    title: true,
                    description: true,
                    durationSeconds: true,
                    sortOrder: true,
                    isPreview: true,
                    videoProvider: true
                  }
                }
              }
            },
            surveyResponses: {
              where: { isApproved: true },
              take: 5,
              orderBy: { rating: "desc" },
              include: { user: { select: { name: true, avatar: true } } }
            },
            _count: { select: { enrollments: true, surveyResponses: true } }
          }
        });

        if (!course) {
          statusCode = 404;
          if (!dataOnly) {
            mainContentHtml = this.renderNotFoundView("الدورة التدريبية غير موجودة أو لم تعد متاحة.");
          }
        } else {
          initialData.courseDetail = course;
          if (!dataOnly) {
            mainContentHtml = this.renderCourseDetailView({ course, brandName });
          }
        }
      } else if (path === "/shop" || path.startsWith("/shop?")) {
        // SHOP CATALOG
        const [products, totalCount, categories] = await Promise.all([
          prisma.product.findMany({
            where: { isArchived: false },
            take: 12,
            orderBy: { createdAt: "desc" },
            include: { category: true }
          }),
          prisma.product.count({ where: { isArchived: false } }),
          prisma.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } })
        ]);

        initialData.shopCatalog = {
          data: products,
          total: totalCount,
          page: 1,
          limit: 12
        };
        initialData.products = products;
        initialData.categories = categories;

        if (!dataOnly) {
          mainContentHtml = this.renderShopView({ products, categories, brandName });
        }
      } else if (path.startsWith("/product/")) {
        // PRODUCT DETAIL
        const productId = path.replace("/product/", "").split("/")[0].split("?")[0];
        const product = await prisma.product.findFirst({
          where: {
            OR: [{ id: productId }, { sku: productId }],
            isArchived: false
          },
          include: { category: true }
        });

        if (!product) {
          statusCode = 404;
          if (!dataOnly) {
            mainContentHtml = this.renderNotFoundView("المنتج المطلوب غير موجود أو تم إيقافه.");
          }
        } else {
          initialData.productDetail = product;
          if (!dataOnly) {
            const relatedProducts = await prisma.product.findMany({
              where: {
                categoryId: product.categoryId,
                id: { not: product.id },
                isArchived: false
              },
              take: 4,
              include: { category: true }
            });
            mainContentHtml = this.renderProductDetailView({ product, relatedProducts, brandName });
          }
        }
      } else if (path === "/offers") {
        // OFFERS
        const offerProducts = await prisma.product.findMany({
          where: {
            OR: [{ isOffer: true }, { isFeaturedOffer: true }],
            isArchived: false
          },
          take: 50,
          include: { category: true }
        });

        initialData.offers = offerProducts;
        initialData.products = offerProducts;
        if (!dataOnly) {
          mainContentHtml = this.renderOffersView({ products: offerProducts, brandName });
        }
      } else if (path === "/portfolio") {
        // PORTFOLIO
        const items = await prisma.portfolio.findMany({
          where: { status: "PUBLISHED" },
          orderBy: { displayOrder: "asc" }
        });

        const categoriesList: string[] = Array.from(new Set(items.map((i: any) => i.category).filter((c): c is string => Boolean(c))));
        initialData.portfolio = {
          data: items,
          totalCount: items.length,
          nextCursor: null
        };
        initialData.portfolioCategories = categoriesList;
        initialData.portfolioItems = items;
        if (!dataOnly) {
          mainContentHtml = this.renderPortfolioView({ items, brandName });
        }
      } else if (path === "/contact") {
        if (!dataOnly) {
          mainContentHtml = this.renderContactView({ brandName, phone, email, address });
        }
      } else if (path === "/verify-certificate" || path.startsWith("/verify-certificate/")) {
        // VERIFY CERTIFICATE
        const identifier = path.startsWith("/verify-certificate/")
          ? path.replace("/verify-certificate/", "").split("/")[0].trim()
          : null;

        let certificateData: any = null;
        if (identifier) {
          certificateData = await prisma.issuedCertificate.findFirst({
            where: {
              OR: [
                { serialNumber: identifier },
                { verificationHash: identifier },
                { id: identifier }
              ]
            },
            include: {
              course: { select: { title: true, id: true } },
              template: true
            }
          });
          initialData.certificateData = certificateData;
        }

        if (!dataOnly) {
          mainContentHtml = this.renderVerifyCertificateView({ certificate: certificateData, identifier, brandName });
        }
      } else if (path === "/cart") {
        if (!dataOnly) mainContentHtml = this.renderCartShellView({ brandName });
      } else if (path === "/wishlist") {
        if (!dataOnly) mainContentHtml = this.renderWishlistShellView({ brandName });
      } else if (path === "/login" || path === "/register" || path === "/forgot-password") {
        if (!dataOnly) mainContentHtml = this.renderAuthShellView({ path, brandName });
      } else {
        if (path === "/404" || statusCode === 404) {
          statusCode = 404;
          if (!dataOnly) mainContentHtml = this.renderNotFoundView("الصفحة المطلوبة غير موجودة.");
        } else if (!dataOnly) {
          mainContentHtml = this.renderGenericShellView({ path, brandName });
        }
      }
    } catch (err) {
      console.error("[SSR Render Error]:", err);
      statusCode = 500;
      if (!dataOnly) {
        mainContentHtml = this.renderErrorView("حدث خطأ أثناء معالجة الصفحة على الخادم.");
      }
    }

    const completeBodyHtml = dataOnly
      ? ""
      : `
      <div id="root" class="min-h-screen flex flex-col font-sans selection:bg-[#f298b3]/30 selection:text-slate-900 bg-[#FDFBF7] text-[#3E2723]" dir="rtl">
        ${this.renderHeader({ brandName, brandLogo, currentPath: path })}
        <main class="flex-grow">
          ${mainContentHtml}
        </main>
        ${this.renderFooter({ brandName, brandLogo, phone, email, address })}
      </div>
    `;

    if (isCacheable && statusCode < 500) {
      if (ssrRouteCache.size >= SSR_CACHE_MAX_ENTRIES) {
        const oldestKey = ssrRouteCache.keys().next().value;
        if (oldestKey) ssrRouteCache.delete(oldestKey);
      }
      ssrRouteCache.set(cacheKey, {
        html: completeBodyHtml,
        initialData,
        statusCode,
        expiresAt: Date.now() + SSR_CACHE_TTL_MS
      });
    }

    return {
      html: completeBodyHtml,
      initialData,
      statusCode
    };
  }

  // --- HEADER & NAVIGATION COMPONENT ---
  private static renderHeader(ctx: { brandName: string; brandLogo: string; currentPath: string }): string {
    const navLinks = [
      { path: "/", label: "الرئيسية" },
      { path: "/courses", label: "الدورات" },
      { path: "/shop", label: "المتجر" },
      { path: "/offers", label: "العروض" },
      { path: "/portfolio", label: "أعمالنا" },
      { path: "/contact", label: "تواصل معنا" }
    ];

    const linksHtml = navLinks.map(l => {
      const isActive = ctx.currentPath === l.path || (l.path !== "/" && ctx.currentPath.startsWith(l.path));
      const activeClass = isActive 
        ? "text-[#3E2723] bg-[#f298b3]/20 shadow-xs" 
        : "text-[#5D4037] hover:text-[#3E2723] hover:bg-[#f298b3]/10";
      return `<a href="${l.path}" class="px-4 py-2 text-sm font-bold rounded-full transition-all ${activeClass}">${escapeHtml(l.label)}</a>`;
    }).join("");

    return `
      <nav class="bg-[#FDFBF7]/90 backdrop-blur-md border-b border-[#EFE8DF] sticky top-0 z-50 transition-all duration-300" id="main-nav" dir="rtl">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex justify-between h-20 items-center">
            <!-- Logo -->
            <a href="/" class="flex items-center gap-3 group" id="logo-link">
              ${ctx.brandLogo ? `<img src="${escapeHtml(ctx.brandLogo)}" alt="${escapeHtml(ctx.brandName)}" class="h-10 max-w-[150px] object-contain transition-transform group-hover:scale-105" />` : `
                <div class="flex items-center justify-center w-10 h-10 bg-[#f298b3]/15 border border-[#f298b3]/30 rounded-2xl text-[#f298b3] shadow-xs group-hover:bg-[#f298b3] group-hover:text-white transition-all">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"></path></svg>
                </div>
                <div class="flex flex-col">
                  <span class="text-xl font-black text-[#3E2723] group-hover:text-[#f298b3] transition-colors tracking-tight">
                    ${escapeHtml(ctx.brandName)}
                  </span>
                </div>
              `}
            </a>

            <!-- Desktop Nav -->
            <div class="hidden md:flex items-center space-x-1 space-x-reverse rtl:space-x-reverse">
              ${linksHtml}
            </div>

            <!-- Icons & Actions -->
            <div class="hidden md:flex items-center gap-5">
              <a href="/wishlist" class="relative text-slate-500 hover:text-[#f298b3] transition-colors">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>
              </a>
              <a href="/cart" class="relative text-slate-500 hover:text-[#f298b3] transition-colors">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path></svg>
              </a>
              <div class="h-5 w-px bg-stone-200 mx-2"></div>
              <a href="/login" class="flex items-center gap-2 text-sm font-bold text-[#5D4037] hover:text-[#3E2723] px-3 py-1.5 rounded-full hover:bg-stone-100 transition-all">
                <span>تسجيل الدخول</span>
              </a>
            </div>
          </div>
        </div>
      </nav>
    `;
  }

  // --- FOOTER COMPONENT ---
  private static renderFooter(ctx: { brandName: string; brandLogo: string; phone: string; email: string; address: string }): string {
    return `
      <footer class="relative z-0 bg-[#3E2723] text-[#FDFBF7] pt-20 md:pt-24 pb-8 overflow-hidden border-t border-[#4E342E]" id="main-footer" dir="rtl">
        <div class="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="grid grid-cols-2 md:grid-cols-12 gap-y-10 gap-x-6 md:gap-12 lg:gap-8 mb-16">
            <!-- Logo & About -->
            <div class="col-span-2 md:col-span-12 lg:col-span-4 space-y-6 flex flex-col items-center md:items-start text-center md:text-right pr-0 md:pr-2">
              <a href="/" class="flex flex-col md:flex-row items-center gap-3 group">
                ${ctx.brandLogo ? `<img src="${escapeHtml(ctx.brandLogo)}" alt="${escapeHtml(ctx.brandName)}" class="h-12 max-w-[200px] object-contain transition-transform group-hover:scale-105" />` : `
                  <div class="flex items-center justify-center w-12 h-12 bg-[#f298b3]/20 border border-[#f298b3]/40 rounded-2xl text-[#f298b3] shadow-xs">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"></path></svg>
                  </div>
                  <span class="text-2xl font-black text-[#FDFBF7]">${escapeHtml(ctx.brandName)}</span>
                `}
              </a>
              <p class="text-sm text-[#D7CCC8] leading-relaxed max-w-sm font-medium">
                المنصة المتكاملة للتدريب التخصصي عالي المستوى، الشهادات المعتمدة، والمنتجات الحرفية المصممة باحترافية.
              </p>
            </div>

            <!-- Quick Links -->
            <div class="col-span-1 md:col-span-4 lg:col-span-2 space-y-4">
              <h4 class="text-base font-black text-[#FDFBF7] border-r-2 border-[#f298b3] pr-3">روابط سريعة</h4>
              <ul class="space-y-2.5 text-sm font-bold text-[#D7CCC8]">
                <li><a href="/courses" class="hover:text-[#f298b3] transition-colors">الدورات التدريبية</a></li>
                <li><a href="/shop" class="hover:text-[#f298b3] transition-colors">المتجر الإلكتروني</a></li>
                <li><a href="/offers" class="hover:text-[#f298b3] transition-colors">العروض الخاصة</a></li>
                <li><a href="/portfolio" class="hover:text-[#f298b3] transition-colors">معرض الأعمال</a></li>
              </ul>
            </div>

            <!-- Services -->
            <div class="col-span-1 md:col-span-4 lg:col-span-3 space-y-4">
              <h4 class="text-base font-black text-[#FDFBF7] border-r-2 border-[#f298b3] pr-3">خدمات المنصة</h4>
              <ul class="space-y-2.5 text-sm font-bold text-[#D7CCC8]">
                <li><a href="/verify-certificate" class="hover:text-[#f298b3] transition-colors">التحقق من الشهادات</a></li>
                <li><a href="/contact" class="hover:text-[#f298b3] transition-colors">تواصل معنا</a></li>
                <li><a href="/login" class="hover:text-[#f298b3] transition-colors">تسجيل الدخول</a></li>
              </ul>
            </div>

            <!-- Contact -->
            <div class="col-span-2 md:col-span-4 lg:col-span-3 space-y-4">
              <h4 class="text-base font-black text-[#FDFBF7] border-r-2 border-[#f298b3] pr-3">معلومات التواصل</h4>
              <ul class="space-y-3 text-sm font-medium text-[#D7CCC8]">
                ${ctx.phone ? `<li class="flex items-center gap-2.5"><span dir="ltr">${escapeHtml(ctx.phone)}</span></li>` : ''}
                ${ctx.email ? `<li class="flex items-center gap-2.5"><span>${escapeHtml(ctx.email)}</span></li>` : ''}
                ${ctx.address ? `<li class="flex items-center gap-2.5"><span>${escapeHtml(ctx.address)}</span></li>` : ''}
              </ul>
            </div>
          </div>

          <div class="pt-8 border-t border-[#4E342E] flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-bold text-[#A1887F]">
            <p>جميع الحقوق محفوظة &copy; ${new Date().getFullYear()} ${escapeHtml(ctx.brandName)}</p>
          </div>
        </div>
      </footer>
    `;
  }

  // --- HOME VIEW ---
  private static renderHomeView(ctx: { brandName: string; courses: any[]; products: any[]; categories: any[] }): string {
    const coursesCardsHtml = ctx.courses.map(c => {
      const priceText = c.price === 0 ? "مجاناً" : formatPrice(c.price);
      const instructorName = c.instructor?.name || "مدرب معتمد";
      const lessonsCount = c.modules?.reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0) || 0;
      const thumbnail = c.thumbnail || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop";

      return `
        <article class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col">
          <div class="relative aspect-video bg-slate-100 overflow-hidden">
            <img src="${escapeHtml(thumbnail)}" alt="${escapeHtml(c.title)}" class="w-full h-full object-cover" loading="lazy" />
            <span class="absolute top-3 right-3 bg-slate-900/80 backdrop-blur-xs text-white text-xs px-2.5 py-1 rounded-full font-medium">
              ${escapeHtml(c.level === 'BEGINNER' ? 'مبتدئ' : c.level === 'INTERMEDIATE' ? 'متوسط' : 'متقدم')}
            </span>
          </div>
          <div class="p-6 flex-1 flex flex-col justify-between">
            <div>
              <h3 class="text-lg font-bold text-slate-900 mb-2 line-clamp-2">
                <a href="/courses/${escapeHtml(c.slug || c.id)}" class="hover:text-rose-600 transition-colors">
                  ${escapeHtml(c.title)}
                </a>
              </h3>
              <p class="text-sm text-slate-600 line-clamp-2 mb-4">
                ${cleanText(c.description, 100)}
              </p>
            </div>
            <div class="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div class="text-xs text-slate-500">
                <span>${escapeHtml(instructorName)}</span> &bull; <span>${lessonsCount} درس</span>
              </div>
              <div class="text-base font-extrabold text-rose-600">
                ${priceText}
              </div>
            </div>
          </div>
        </article>
      `;
    }).join("");

    const productsCardsHtml = ctx.products.map(p => {
      const priceText = formatPrice(p.price);
      const categoryName = p.category?.name || "عام";
      const image = p.image || "https://images.unsplash.com/photo-1544816155-12df9643f363?w=600&auto=format&fit=crop";

      return `
        <article class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col">
          <div class="relative aspect-square bg-slate-100 overflow-hidden">
            <img src="${escapeHtml(image)}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover" loading="lazy" />
            <span class="absolute top-3 right-3 bg-white/90 backdrop-blur-xs text-slate-800 text-xs px-2.5 py-1 rounded-full font-semibold">
              ${escapeHtml(categoryName)}
            </span>
          </div>
          <div class="p-5 flex-1 flex flex-col justify-between">
            <div>
              <h3 class="text-base font-bold text-slate-900 mb-1 line-clamp-1">
                <a href="/product/${escapeHtml(p.id)}" class="hover:text-rose-600 transition-colors">
                  ${escapeHtml(p.name)}
                </a>
              </h3>
              <p class="text-xs text-slate-500 line-clamp-2 mb-3">
                ${cleanText(p.description, 80)}
              </p>
            </div>
            <div class="flex items-center justify-between pt-3 border-t border-slate-100">
              <span class="text-base font-extrabold text-slate-900">${priceText}</span>
              <a href="/product/${escapeHtml(p.id)}" class="text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors">
                عرض التفاصيل
              </a>
            </div>
          </div>
        </article>
      `;
    }).join("");

    return `
      <!-- Hero Section (LCP Optimized) -->
      <section class="relative bg-gradient-to-b from-rose-50/50 via-white to-white py-16 lg:py-24 border-b border-slate-200/60 overflow-hidden">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div class="text-center max-w-3xl mx-auto">
            <span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 mb-6">
              <span>المنصة الرائدة والمعتمدة</span>
            </span>
            <h1 class="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-950 tracking-tight leading-tight mb-6">
              اكتشف عالم التدريب الاحترافي والمنتجات المتخصصة
            </h1>
            <p class="text-lg sm:text-xl text-slate-600 leading-relaxed mb-8">
              برامج تدريبية متقدمة بشهادات موثوقة معتمدة، وتشكيلات حصرية من المنتجات الحرفية المصنوعة بأعلى معايير الجودة والإتقان.
            </p>
            <div class="flex flex-wrap items-center justify-center gap-4">
              <a href="/courses" class="px-7 py-3.5 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md hover:shadow-lg transition-all">
                استكشف الدورات المتاحة
              </a>
              <a href="/shop" class="px-7 py-3.5 rounded-xl font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 shadow-xs hover:shadow-sm transition-all">
                تصفح المتجر
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- Featured Courses Section -->
      <section class="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between mb-8">
          <div>
            <h2 class="text-2xl sm:text-3xl font-black text-slate-950">أبرز الدورات التدريبية المعتمدة</h2>
            <p class="text-sm text-slate-600 mt-1">برامج نوعية تقدم بإشراف نخبة من المتخصصين والخبراء</p>
          </div>
          <a href="/courses" class="text-sm font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1">
            <span>عرض كل الدورات</span> &larr;
          </a>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          ${coursesCardsHtml}
        </div>
      </section>

      <!-- Featured Products Section -->
      <section class="py-16 bg-slate-50 border-t border-slate-200">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex items-center justify-between mb-8">
            <div>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-950">أحدث المنتجات والمجموعات الحرفية</h2>
              <p class="text-sm text-slate-600 mt-1">منتجات متميزة ومختارة بعناية لتلبية رغباتكم</p>
            </div>
            <a href="/shop" class="text-sm font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1">
              <span>تصفح كل المنتجات</span> &larr;
            </a>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            ${productsCardsHtml}
          </div>
        </div>
      </section>

      <!-- Trust & Accreditation Section -->
      <section class="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div class="p-8 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col items-center text-center">
            <div class="w-12 h-12 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold mb-4">
              &check;
            </div>
            <h3 class="text-lg font-bold text-slate-900 mb-2">شهادات معتمدة وموثقة</h3>
            <p class="text-sm text-slate-600">إصدار فوري لشهادات التدريب مع رمز تحقق أمني مشفر للتحقق الإلكتروني.</p>
          </div>
          <div class="p-8 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col items-center text-center">
            <div class="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold mb-4">
              &star;
            </div>
            <h3 class="text-lg font-bold text-slate-900 mb-2">مدربون ومختصون محترفون</h3>
            <p class="text-sm text-slate-600">محتوى تعليمي وتطبيقي مصمم بعناية ليضمن أعلى درجات الاستفادة العملية.</p>
          </div>
          <div class="p-8 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col items-center text-center">
            <div class="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold mb-4">
              &infin;
            </div>
            <h3 class="text-lg font-bold text-slate-900 mb-2">دعم فني وضمان شامل</h3>
            <p class="text-sm text-slate-600">تجربة شراء آمنة مع وسائل دفع متعددة وخدمة عملاء مباشرة على مدار الساعة.</p>
          </div>
        </div>
      </section>
    `;
  }

  // --- COURSES CATALOG VIEW ---
  private static renderCoursesCatalogView(ctx: { courses: any[]; totalCount: number; categories: any[]; brandName: string }): string {
    const cardsHtml = ctx.courses.map(c => {
      const priceText = c.price === 0 ? "مجاناً" : formatPrice(c.price);
      const instructorName = c.instructor?.name || "مدرب معتمد";
      const lessonsCount = c.modules?.reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0) || 0;
      const thumbnail = c.thumbnail || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop";

      return `
        <article class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col">
          <div class="relative aspect-video bg-slate-100 overflow-hidden">
            <img src="${escapeHtml(thumbnail)}" alt="${escapeHtml(c.title)}" class="w-full h-full object-cover" loading="lazy" />
            <span class="absolute top-3 right-3 bg-slate-900/80 backdrop-blur-xs text-white text-xs px-2.5 py-1 rounded-full font-medium">
              ${escapeHtml(c.level === 'BEGINNER' ? 'مبتدئ' : c.level === 'INTERMEDIATE' ? 'متوسط' : 'متقدم')}
            </span>
          </div>
          <div class="p-6 flex-1 flex flex-col justify-between">
            <div>
              <h2 class="text-lg font-bold text-slate-900 mb-2 line-clamp-2">
                <a href="/courses/${escapeHtml(c.slug || c.id)}" class="hover:text-rose-600 transition-colors">
                  ${escapeHtml(c.title)}
                </a>
              </h2>
              <p class="text-sm text-slate-600 line-clamp-2 mb-4">
                ${cleanText(c.description, 110)}
              </p>
            </div>
            <div class="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div class="text-xs text-slate-500">
                <span>${escapeHtml(instructorName)}</span> &bull; <span>${lessonsCount} درس</span>
              </div>
              <div class="text-base font-extrabold text-rose-600">
                ${priceText}
              </div>
            </div>
          </div>
        </article>
      `;
    }).join("");

    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <header class="mb-10 text-center max-w-3xl mx-auto">
          <h1 class="text-3xl sm:text-4xl font-black text-slate-950 mb-3">الدورات التدريبية والبرامج المهنية</h1>
          <p class="text-base text-slate-600">
            انضم إلى نخبة المتدربين وطوّر مهاراتك من خلال برامج تدريبية احترافية بشهادات إتمام معتمدة.
          </p>
        </header>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          ${cardsHtml}
        </div>
      </div>
    `;
  }

  // --- COURSE DETAIL VIEW ---
  private static renderCourseDetailView(ctx: { course: any; brandName: string }): string {
    const c = ctx.course;
    const priceText = c.price === 0 ? "مجاناً" : formatPrice(c.price);
    const instructorName = c.instructor?.name || "مدرب معتمد";
    const totalLessons = c.modules?.reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0) || 0;
    const thumbnail = c.thumbnail || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1200&auto=format&fit=crop";

    const modulesHtml = (c.modules || []).map((m: any, idx: number) => {
      const lessonsHtml = (m.lessons || []).map((l: any, lIdx: number) => `
        <li class="flex items-center justify-between py-2.5 px-4 bg-slate-50 rounded-xl text-sm">
          <div class="flex items-center gap-3">
            <span class="text-xs font-bold text-slate-400">${lIdx + 1}</span>
            <span class="font-medium text-slate-800">${escapeHtml(l.title)}</span>
            ${l.isPreview ? `<span class="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">معاينة مجانية</span>` : ""}
          </div>
          <span class="text-xs text-slate-500">${Math.round((l.durationSeconds || 0) / 60)} دقيقة</span>
        </li>
      `).join("");

      return `
        <div class="border border-slate-200 rounded-2xl overflow-hidden mb-4">
          <div class="bg-slate-100/70 px-6 py-4 flex items-center justify-between font-bold text-slate-900 text-base">
            <span>الوحدة ${idx + 1}: ${escapeHtml(m.title)}</span>
            <span class="text-xs font-medium text-slate-500">${m.lessons?.length || 0} دروس</span>
          </div>
          <ul class="p-4 space-y-2 bg-white">
            ${lessonsHtml || '<li class="text-xs text-slate-400 py-2">لا توجد دروس مضافة حالياً.</li>'}
          </ul>
        </div>
      `;
    }).join("");

    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <!-- Breadcrumbs -->
        <nav class="flex items-center gap-2 text-xs text-slate-500 mb-6">
          <a href="/" class="hover:text-rose-600">الرئيسية</a>
          <span>/</span>
          <a href="/courses" class="hover:text-rose-600">الدورات</a>
          <span>/</span>
          <span class="text-slate-900 font-semibold truncate">${escapeHtml(c.title)}</span>
        </nav>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <!-- Main Content (2 Cols) -->
          <div class="lg:col-span-2">
            <h1 class="text-3xl sm:text-4xl font-black text-slate-950 leading-tight mb-4">
              ${escapeHtml(c.title)}
            </h1>
            <div class="flex flex-wrap items-center gap-4 text-sm text-slate-600 mb-8 pb-6 border-b border-slate-200">
              <span>المدرب: <strong class="text-slate-900">${escapeHtml(instructorName)}</strong></span>
              <span>&bull;</span>
              <span>المستوى: <strong class="text-slate-900">${escapeHtml(c.level)}</strong></span>
              <span>&bull;</span>
              <span>إجمالي الدروس: <strong class="text-slate-900">${totalLessons}</strong></span>
            </div>

            <!-- Overview -->
            <article class="prose prose-slate max-w-none mb-12">
              <h2 class="text-xl font-bold text-slate-900 mb-4">عن الدورة والمنهج التدريبي</h2>
              <div class="text-slate-700 leading-relaxed whitespace-pre-line text-base">
                ${escapeHtml(c.description)}
              </div>
            </article>

            <!-- Syllabus / Modules -->
            <section class="mb-12">
              <h2 class="text-xl font-bold text-slate-900 mb-6">محتويات الدورة والمحاور التعليمية</h2>
              ${modulesHtml || '<p class="text-slate-500">جاري إعداد محاور الدورة.</p>'}
            </section>
          </div>

          <!-- Sticky Sidebar / Enrollment (1 Col) -->
          <div class="lg:col-span-1">
            <div class="sticky top-28 bg-white border border-slate-200 rounded-3xl p-6 shadow-md">
              <div class="aspect-video rounded-2xl overflow-hidden mb-6 bg-slate-100">
                <img src="${escapeHtml(thumbnail)}" alt="${escapeHtml(c.title)}" class="w-full h-full object-cover" />
              </div>
              <div class="text-3xl font-black text-slate-950 mb-4">
                ${priceText}
              </div>
              <div class="space-y-3 mb-6">
                <a href="/courses/${escapeHtml(c.slug || c.id)}" class="w-full inline-flex items-center justify-center py-3.5 px-6 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md transition-all text-center">
                  انضم للدورة الآن
                </a>
              </div>
              <ul class="space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <li class="flex items-center gap-2">&check; وصول كامل وشامل لمحتوى الدورة</li>
                <li class="flex items-center gap-2">&check; شهادة إتمام معتمدة برقم تسلسلي موثق</li>
                <li class="flex items-center gap-2">&check; إمكانية المشاهدة من جميع الأجهزة</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // --- SHOP VIEW ---
  private static renderShopView(ctx: { products: any[]; categories: any[]; brandName: string }): string {
    const productsCardsHtml = ctx.products.map(p => {
      const priceText = formatPrice(p.price);
      const categoryName = p.category?.name || "عام";
      const image = p.image || "https://images.unsplash.com/photo-1544816155-12df9643f363?w=600&auto=format&fit=crop";

      return `
        <article class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col">
          <div class="relative aspect-square bg-slate-100 overflow-hidden">
            <img src="${escapeHtml(image)}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover" loading="lazy" />
            <span class="absolute top-3 right-3 bg-white/90 backdrop-blur-xs text-slate-800 text-xs px-2.5 py-1 rounded-full font-semibold">
              ${escapeHtml(categoryName)}
            </span>
          </div>
          <div class="p-5 flex-1 flex flex-col justify-between">
            <div>
              <h2 class="text-base font-bold text-slate-900 mb-1 line-clamp-1">
                <a href="/product/${escapeHtml(p.id)}" class="hover:text-rose-600 transition-colors">
                  ${escapeHtml(p.name)}
                </a>
              </h2>
              <p class="text-xs text-slate-500 line-clamp-2 mb-3">
                ${cleanText(p.description, 80)}
              </p>
            </div>
            <div class="flex items-center justify-between pt-3 border-t border-slate-100">
              <span class="text-base font-extrabold text-slate-900">${priceText}</span>
              <a href="/product/${escapeHtml(p.id)}" class="text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors">
                عرض المنتج
              </a>
            </div>
          </div>
        </article>
      `;
    }).join("");

    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <header class="mb-10 text-center max-w-3xl mx-auto">
          <h1 class="text-3xl sm:text-4xl font-black text-slate-950 mb-3">المتجر الإلكتروني والمنتجات الحرفية</h1>
          <p class="text-base text-slate-600">
            تصفح مجموعاتنا الحصرية من المنتجات الحرفية والمستلزمات المصممة بأرقى درجات العناية والجودة.
          </p>
        </header>

        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          ${productsCardsHtml}
        </div>
      </div>
    `;
  }

  // --- PRODUCT DETAIL VIEW ---
  private static renderProductDetailView(ctx: { product: any; relatedProducts: any[]; brandName: string }): string {
    const p = ctx.product;
    const priceText = formatPrice(p.price);
    const categoryName = p.category?.name || "عام";
    const image = p.image || "https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&auto=format&fit=crop";

    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <!-- Breadcrumbs -->
        <nav class="flex items-center gap-2 text-xs text-slate-500 mb-6">
          <a href="/" class="hover:text-rose-600">الرئيسية</a>
          <span>/</span>
          <a href="/shop" class="hover:text-rose-600">المتجر</a>
          <span>/</span>
          <span class="text-slate-900 font-semibold truncate">${escapeHtml(p.name)}</span>
        </nav>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">
          <!-- Product Gallery -->
          <div class="aspect-square bg-slate-100 rounded-3xl overflow-hidden border border-slate-200 shadow-sm">
            <img src="${escapeHtml(image)}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover" />
          </div>

          <!-- Product Details & Actions -->
          <div class="flex flex-col justify-center">
            <span class="inline-block text-xs font-bold text-rose-600 mb-2">${escapeHtml(categoryName)}</span>
            <h1 class="text-3xl sm:text-4xl font-black text-slate-950 mb-4">${escapeHtml(p.name)}</h1>
            <div class="text-3xl font-extrabold text-slate-900 mb-6">${priceText}</div>

            <article class="prose prose-slate mb-8">
              <p class="text-slate-600 leading-relaxed text-base">${escapeHtml(p.description)}</p>
            </article>

            <div class="space-y-4 pt-6 border-t border-slate-200">
              <button type="button" class="w-full py-4 px-8 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-md transition-all">
                إضافة إلى سلة المشتريات
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // --- OFFERS VIEW ---
  private static renderOffersView(ctx: { products: any[]; brandName: string }): string {
    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <header class="mb-10 text-center max-w-3xl mx-auto">
          <h1 class="text-3xl sm:text-4xl font-black text-slate-950 mb-3">العروض والتخفيضات الحصرية</h1>
          <p class="text-base text-slate-600">اغتنم أفضل الصفقات والخصومات على منتجات ودورات مختارة لفترة محدودة.</p>
        </header>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          ${ctx.products.map(p => `
            <article class="bg-white rounded-2xl border border-rose-200 overflow-hidden shadow-xs p-5 flex flex-col justify-between">
              <div class="aspect-square bg-slate-100 rounded-xl overflow-hidden mb-4">
                <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover" />
              </div>
              <h2 class="font-bold text-slate-900 mb-2">${escapeHtml(p.name)}</h2>
              <div class="text-rose-600 font-extrabold text-lg">${formatPrice(p.offerPrice || p.price)}</div>
            </article>
          `).join("")}
        </div>
      </div>
    `;
  }

  // --- PORTFOLIO VIEW ---
  private static renderPortfolioView(ctx: { items: any[]; brandName: string }): string {
    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <header class="mb-10 text-center max-w-3xl mx-auto">
          <h1 class="text-3xl sm:text-4xl font-black text-slate-950 mb-3">معرض الأعمال والمشاريع المنجزة</h1>
          <p class="text-base text-slate-600">استعرض نخبة من أعمالنا ومشاريعنا المنجزة باحترافية وإتقان.</p>
        </header>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          ${ctx.items.map(item => `
            <article class="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow">
              <div class="aspect-video bg-slate-100 overflow-hidden">
                <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover" />
              </div>
              <div class="p-6">
                <h2 class="text-xl font-bold text-slate-900 mb-2">${escapeHtml(item.title)}</h2>
                <p class="text-sm text-slate-600 line-clamp-3">${escapeHtml(item.description)}</p>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    `;
  }

  // --- CONTACT VIEW ---
  private static renderContactView(ctx: { brandName: string; phone: string; email: string; address: string }): string {
    return `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <header class="mb-12 text-center max-w-3xl mx-auto">
          <h1 class="text-3xl sm:text-4xl font-black text-slate-950 mb-3">اتصل بنا والتواصل المباشر</h1>
          <p class="text-base text-slate-600">يسعدنا دائماً استقبال استفساراتكم واقتراحاتكم وتقديم الدعم الكامل.</p>
        </header>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div class="space-y-6">
            <div class="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs">
              <h3 class="font-bold text-slate-900 mb-1">الهاتف المباشر</h3>
              <p class="text-slate-600 text-sm" dir="ltr">${escapeHtml(ctx.phone)}</p>
            </div>
            <div class="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs">
              <h3 class="font-bold text-slate-900 mb-1">البريد الإلكتروني</h3>
              <p class="text-slate-600 text-sm">${escapeHtml(ctx.email)}</p>
            </div>
            <div class="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs">
              <h3 class="font-bold text-slate-900 mb-1">المقر الرئيسي</h3>
              <p class="text-slate-600 text-sm">${escapeHtml(ctx.address)}</p>
            </div>
          </div>

          <div class="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
            <h2 class="text-xl font-bold text-slate-900 mb-6">أرسل لنا رسالة</h2>
            <form class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input type="text" placeholder="الاسم الكامل" class="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-rose-500" />
                <input type="email" placeholder="البريد الإلكتروني" class="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-rose-500" />
              </div>
              <input type="text" placeholder="موضوع الرسالة" class="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-rose-500" />
              <textarea rows="5" placeholder="اكتب تفاصيل رسالتك هنا..." class="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-rose-500"></textarea>
              <button type="button" class="px-8 py-3.5 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md transition-all">
                إرسال الرسالة
              </button>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  // --- VERIFY CERTIFICATE VIEW ---
  private static renderVerifyCertificateView(ctx: { certificate?: any; identifier?: string | null; brandName: string }): string {
    const cert = ctx.certificate;
    return `
      <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <header class="mb-10 text-center">
          <h1 class="text-3xl sm:text-4xl font-black text-slate-950 mb-3">التحقق من صحة الشهادات المعتمدة</h1>
          <p class="text-base text-slate-600">خدمة الاستعلام الأمني المباشر والتحقق من مصداقية وثائق التخرج والتدريب.</p>
        </header>

        ${cert ? `
          <div class="bg-white rounded-3xl border-2 border-emerald-500/30 p-8 shadow-lg text-center mb-8">
            <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-4">
              &check; وثيقة معتمدة وسارية المفعول
            </div>
            <h2 class="text-2xl font-black text-slate-900 mb-2">${escapeHtml(cert.studentName)}</h2>
            <p class="text-base text-slate-600 mb-6">أتم بنجاح متطلبات الدورة التدريبية: <strong class="text-slate-900">${escapeHtml(cert.courseTitle)}</strong></p>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs text-slate-600 bg-slate-50 p-4 rounded-2xl mb-6">
              <div>الرقم التسلسلي: <strong class="text-slate-900">${escapeHtml(cert.serialNumber)}</strong></div>
              <div>تاريخ الإصدار: <strong class="text-slate-900">${new Date(cert.completionDate).toLocaleDateString('ar-SA')}</strong></div>
              <div>الحالة: <strong class="text-emerald-700">${escapeHtml(cert.status === 'VALID' ? 'معتمدة' : cert.status)}</strong></div>
            </div>
          </div>
        ` : `
          <div class="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs text-center max-w-xl mx-auto">
            <p class="text-sm text-slate-600 mb-6">أدخل الرقم التسلسلي للشهادة للتحقق المباشر من صحتها.</p>
            <div class="flex gap-2">
              <input type="text" value="${escapeHtml(ctx.identifier || '')}" placeholder="مثال: AZAI-2026-XXXX" class="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-center uppercase font-mono" />
              <button type="button" class="px-6 py-3 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800">
                تحقق
              </button>
            </div>
          </div>
        `}
      </div>
    `;
  }

  // --- SHELL FALLBACKS ---
  private static renderCartShellView(ctx: { brandName: string }): string {
    return `
      <div class="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 class="text-3xl font-black text-slate-950 mb-4">سلة المشتريات</h1>
        <p class="text-slate-600">جاري تحميل عناصر السلة...</p>
      </div>
    `;
  }

  private static renderWishlistShellView(ctx: { brandName: string }): string {
    return `
      <div class="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 class="text-3xl font-black text-slate-950 mb-4">قائمة الرغبات والمفضلة</h1>
        <p class="text-slate-600">جاري تحميل المنتجات المفضلة...</p>
      </div>
    `;
  }

  private static renderAuthShellView(ctx: { path: string; brandName: string }): string {
    const isLogin = ctx.path === "/login";
    return `
      <div class="max-w-md mx-auto px-4 py-16 text-center">
        <h1 class="text-3xl font-black text-slate-950 mb-4">${isLogin ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}</h1>
        <p class="text-slate-600">بوابة الدخول الآمنة لـ ${escapeHtml(ctx.brandName)}</p>
      </div>
    `;
  }

  private static renderGenericShellView(ctx: { path: string; brandName: string }): string {
    return `
      <div class="max-w-7xl mx-auto px-4 py-16 text-center">
        <h1 class="text-2xl font-bold text-slate-900 mb-2">${escapeHtml(ctx.brandName)}</h1>
        <p class="text-slate-500">جاري تحميل محتوى الصفحة...</p>
      </div>
    `;
  }

  private static renderNotFoundView(message: string): string {
    return `
      <div class="max-w-xl mx-auto px-4 py-20 text-center">
        <div class="text-6xl font-black text-rose-600 mb-4">404</div>
        <h1 class="text-2xl font-black text-slate-900 mb-3">الصفحة غير موجودة</h1>
        <p class="text-slate-600 mb-8">${escapeHtml(message)}</p>
        <a href="/" class="px-6 py-3 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all">
          العودة للرئيسية
        </a>
      </div>
    `;
  }

  private static renderErrorView(message: string): string {
    return `
      <div class="max-w-xl mx-auto px-4 py-20 text-center">
        <div class="text-5xl font-black text-amber-600 mb-4">500</div>
        <h1 class="text-2xl font-black text-slate-900 mb-3">خطأ في الخادم</h1>
        <p class="text-slate-600 mb-8">${escapeHtml(message)}</p>
        <a href="/" class="px-6 py-3 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all">
          العودة للرئيسية
        </a>
      </div>
    `;
  }
}
