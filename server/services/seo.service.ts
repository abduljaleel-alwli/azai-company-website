import prisma from "../models/prisma.js";
import sanitizeHtml from "sanitize-html";
import { resolveRouteMetadata, normalizePath } from "../../shared/routeMetadata.js";

export interface SeoMetadata {
  title: string;
  description: string;
  keywords?: string;
  canonicalUrl: string;
  ogImage: string;
  ogType: "website" | "article" | "product" | "profile";
  robots: string;
  jsonLd: Record<string, any>[];
  statusCode?: number;
  favicon?: string;
  themeColor?: string;
}

// XSS Prevention: Safe string escaping for HTML attribute and tag injection
export function escapeHtml(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Safe JSON-LD Serialization (eliminates script breakout injection)
export function serializeJsonLd(data: Record<string, any>[]): string {
  const jsonString = JSON.stringify(data);
  return jsonString
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

// Strip HTML tags and normalize whitespace for clean meta descriptions
export function cleanText(htmlOrText: string | null | undefined, maxLength = 160): string {
  if (!htmlOrText) return "";
  const stripped = sanitizeHtml(htmlOrText, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
  if (stripped.length <= maxLength) return stripped;
  return stripped.substring(0, maxLength - 3) + "...";
}

interface SeoCacheEntry {
  value: SeoMetadata;
  expiresAt: number;
}

const SEO_CACHE_TTL_MS = 60_000;
const SEO_CACHE_MAX_ENTRIES = 200;
const seoRouteCache = new Map<string, SeoCacheEntry>();
let seoSettingsCache: { value: any; expiresAt: number } | null = null;

export function clearSeoCache(): void {
  seoRouteCache.clear();
  seoSettingsCache = null;
}

export class SeoService {
  private static defaultSiteName = "المنصة";
  private static defaultDesc = "المنصة الرائدة للتدريب المتخصص والمنتجات الحرفية والحلول المتكاملة.";

  public static async getCachedSiteSettings(): Promise<any> {
    const now = Date.now();
    if (seoSettingsCache && now < seoSettingsCache.expiresAt) {
      return seoSettingsCache.value;
    }
    try {
      const siteSettings = await prisma.siteSettings.findUnique({
        where: { id: "CURRENT_SITE_SETTINGS" }
      });
      seoSettingsCache = { value: siteSettings, expiresAt: now + SEO_CACHE_TTL_MS };
      return siteSettings;
    } catch {
      return seoSettingsCache?.value || null;
    }
  }

  private static getBaseUrl(req?: any): string {
    if (process.env.APP_URL) {
      return process.env.APP_URL.replace(/\/+$/, "");
    }
    if (req) {
      const host = req.get("x-forwarded-host") || req.get("host") || "localhost:3000";
      const protocol = req.get("x-forwarded-proto") || req.protocol || "https";
      return `${protocol}://${host}`.replace(/\/+$/, "");
    }
    return "http://localhost:3000";
  }

  public static async resolveMetadata(rawPath: string, req?: any): Promise<SeoMetadata> {
    const baseUrl = this.getBaseUrl(req);
    const cleanPath = normalizePath(rawPath);
    const cacheKey = `${baseUrl}|${cleanPath}`;
    const isCacheable = !cleanPath.startsWith("/verify-certificate/") && !cleanPath.startsWith("/admin") && !cleanPath.startsWith("/dashboard");

    if (isCacheable) {
      const cached = seoRouteCache.get(cacheKey);
      if (cached && Date.now() < cached.expiresAt) {
        return cached.value;
      }
    }

    const canonicalUrl = `${baseUrl}${cleanPath === "/" ? "" : cleanPath}`;

    // Fetch site settings from cache/database with resilient fallback
    const siteSettings = await this.getCachedSiteSettings();

    const siteName = siteSettings?.siteName || this.defaultSiteName;
    const defaultDescription = siteSettings?.metaDescription || this.defaultDesc;
    const defaultKeywords = siteSettings?.metaKeywords || (siteSettings?.siteName ? `تدريب, دورات تدريبية, متجر إلكتروني, منتجات حرفية, شهادات معتمدة, ${siteSettings.siteName}` : "تدريب, دورات تدريبية, متجر إلكتروني, منتجات حرفية, شهادات معتمدة");
    const siteLogo = siteSettings?.logo || `${baseUrl}/favicon.ico`;
    const defaultOgImage = siteLogo.startsWith("http") ? siteLogo : `${baseUrl}${siteLogo.startsWith("/") ? "" : "/"}${siteLogo}`;
    const dynamicFavicon = siteSettings?.favicon || "/favicon.ico";
    const dynamicThemeColor = siteSettings?.themePrimaryColor || "#f298b3";

    // Base Organization & WebSite Schemas for high-domain trust
    const organizationSchema = {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": siteName,
      "url": baseUrl,
      "logo": defaultOgImage,
      "email": siteSettings?.email || "info@example.com",
      "telephone": siteSettings?.phone || "+970599000000",
      "address": {
        "@type": "PostalAddress",
        "addressLocality": siteSettings?.address || "القدس",
        "addressCountry": "PS"
      },
      "sameAs": []
    };

    const websiteSchema = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": siteName,
      "url": baseUrl,
      "potentialAction": {
        "@type": "SearchAction",
        "target": `${baseUrl}/shop?search={search_term_string}`,
        "query-input": "required name=search_term_string"
      }
    };

    // -------------------------------------------------------------
    // DYNAMIC ENTITY 1: Product Detail Page (/product/:id)
    // -------------------------------------------------------------
    if (cleanPath.startsWith("/product/")) {
      const productId = cleanPath.replace("/product/", "").trim();
      let product: any = null;

      try {
        if (productId) {
          product = await prisma.product.findUnique({
            where: { id: productId },
            include: { category: true }
          });
        }
      } catch (e) {
        // Query failure handler
      }

      if (!product || product.isArchived) {
        return {
          title: `المنتج غير موجود | ${siteName}`,
          description: `عذراً، المنتج المطلوب غير متاح حالياً في ${siteName}.`,
          canonicalUrl,
          ogImage: defaultOgImage,
          ogType: "website",
          robots: "noindex, follow",
          jsonLd: [organizationSchema],
          statusCode: 404,
          favicon: dynamicFavicon,
          themeColor: dynamicThemeColor
        };
      }

      const productImage = product.image?.startsWith("http")
        ? product.image
        : `${baseUrl}${product.image?.startsWith("/") ? "" : "/"}${product.image || siteLogo}`;

      const productPrice = product.isOffer && product.offerPrice ? product.offerPrice : product.price;

      const productSchema: Record<string, any> = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": product.name,
        "image": [productImage],
        "description": cleanText(product.description, 300),
        "sku": product.sku || product.id,
        "brand": {
          "@type": "Brand",
          "name": siteName
        },
        "category": product.category?.name || "عام",
        "offers": {
          "@type": "Offer",
          "url": canonicalUrl,
          "priceCurrency": siteSettings?.defaultCurrency || "ILS",
          "price": productPrice,
          "itemCondition": "https://schema.org/NewCondition",
          "availability": product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          "seller": {
            "@type": "Organization",
            "name": siteName
          }
        }
      };

      const breadcrumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "الرئيسية", "item": baseUrl },
          { "@type": "ListItem", "position": 2, "name": "المتجر", "item": `${baseUrl}/shop` },
          { "@type": "ListItem", "position": 3, "name": product.name, "item": canonicalUrl }
        ]
      };

      const result: SeoMetadata = {
        title: `${product.name} | متجر ${siteName}`,
        description: cleanText(product.description, 160) || `اشترِ ${product.name} الآن من ${siteName} بأفضل الأسعار.`,
        keywords: `${product.name}, ${product.category?.name || ""}, شراء اونلاين, ${defaultKeywords}`,
        canonicalUrl,
        ogImage: productImage,
        ogType: "product",
        robots: "index, follow",
        jsonLd: [organizationSchema, productSchema, breadcrumbs],
        statusCode: 200,
        favicon: dynamicFavicon,
        themeColor: dynamicThemeColor
      };
      if (isCacheable) {
        if (seoRouteCache.size >= SEO_CACHE_MAX_ENTRIES) {
          const oldestKey = seoRouteCache.keys().next().value;
          if (oldestKey) seoRouteCache.delete(oldestKey);
        }
        seoRouteCache.set(cacheKey, { value: result, expiresAt: Date.now() + SEO_CACHE_TTL_MS });
      }
      return result;
    }

    // -------------------------------------------------------------
    // DYNAMIC ENTITY 2: Course Detail Page (/courses/:slugOrId)
    // -------------------------------------------------------------
    if (cleanPath.startsWith("/courses/") && cleanPath !== "/courses") {
      const slugOrId = cleanPath.replace("/courses/", "").trim();
      let course: any = null;

      try {
        if (slugOrId) {
          course = await prisma.course.findFirst({
            where: {
              OR: [{ slug: slugOrId }, { id: slugOrId }]
            },
            include: {
              instructor: { select: { name: true, avatar: true } },
              modules: {
                include: {
                  lessons: { select: { id: true, title: true, durationSeconds: true } }
                }
              }
            }
          });
        }
      } catch (e) {
        // Query error handling
      }

      if (!course || !course.isPublished) {
        return {
          title: `الدورة التدريبية غير موجودة | ${siteName}`,
          description: `عذراً، الدورة التدريبية المطلوبة غير متاحة حالياً.`,
          canonicalUrl,
          ogImage: defaultOgImage,
          ogType: "website",
          robots: "noindex, follow",
          jsonLd: [organizationSchema],
          statusCode: 404,
          favicon: dynamicFavicon,
          themeColor: dynamicThemeColor
        };
      }

      const courseImage = course.thumbnail?.startsWith("http")
        ? course.thumbnail
        : `${baseUrl}${course.thumbnail?.startsWith("/") ? "" : "/"}${course.thumbnail || siteLogo}`;

      const totalLessons = course.modules?.reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0) || 0;

      const courseSchema: Record<string, any> = {
        "@context": "https://schema.org",
        "@type": "Course",
        "name": course.title,
        "description": cleanText(course.description, 300),
        "image": courseImage,
        "provider": {
          "@type": "Organization",
          "name": siteName,
          "sameAs": baseUrl
        },
        "instructor": {
          "@type": "Person",
          "name": course.instructor?.name || siteName
        },
        "offers": {
          "@type": "Offer",
          "url": canonicalUrl,
          "price": course.price,
          "priceCurrency": siteSettings?.defaultCurrency || "ILS",
          "category": "Paid",
          "availability": "https://schema.org/InStock"
        },
        "hasCourseInstance": {
          "@type": "CourseInstance",
          "courseMode": "Online",
          "courseWorkload": `${totalLessons} درس تدريبي وتطبيقي`
        }
      };

      const breadcrumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "الرئيسية", "item": baseUrl },
          { "@type": "ListItem", "position": 2, "name": "الدورات التدريبية", "item": `${baseUrl}/courses` },
          { "@type": "ListItem", "position": 3, "name": course.title, "item": canonicalUrl }
        ]
      };

      const result: SeoMetadata = {
        title: `${course.title} | دورة تدريبية معتمدة | ${siteName}`,
        description: cleanText(course.description, 160) || `سجل الآن في دورة ${course.title} مع ${siteName} واحصل على تدريب تطبيقي وشهادة معتمدة.`,
        keywords: `${course.title}, دورة ${course.title}, تدريب مهني, شهادة معتمدة, ${defaultKeywords}`,
        canonicalUrl,
        ogImage: courseImage,
        ogType: "article",
        robots: "index, follow",
        jsonLd: [organizationSchema, courseSchema, breadcrumbs],
        statusCode: 200,
        favicon: dynamicFavicon,
        themeColor: dynamicThemeColor
      };
      if (isCacheable) {
        if (seoRouteCache.size >= SEO_CACHE_MAX_ENTRIES) {
          const oldestKey = seoRouteCache.keys().next().value;
          if (oldestKey) seoRouteCache.delete(oldestKey);
        }
        seoRouteCache.set(cacheKey, { value: result, expiresAt: Date.now() + SEO_CACHE_TTL_MS });
      }
      return result;
    }

    // -------------------------------------------------------------
    // DYNAMIC ENTITY 3: Certificate Verification (/verify-certificate/:identifier)
    // -------------------------------------------------------------
    if (cleanPath.startsWith("/verify-certificate/") && cleanPath !== "/verify-certificate") {
      const identifier = cleanPath.replace("/verify-certificate/", "").trim();
      let cert: any = null;

      try {
        if (identifier) {
          cert = await prisma.issuedCertificate.findFirst({
            where: {
              OR: [{ serialNumber: identifier }, { verificationHash: identifier }, { id: identifier }]
            },
            select: {
              serialNumber: true,
              studentName: true,
              courseTitle: true,
              course: { select: { title: true } },
              user: { select: { name: true } }
            }
          });
        }
      } catch (e) {
        // Query error handling
      }

      if (cert) {
        return {
          title: `شهادة معتمدة: ${cert.studentName || cert.user?.name || 'طالب'} - ${cert.courseTitle || cert.course?.title || 'دورة'} | ${siteName}`,
          description: `التحقق الرسمي من الشهادة المعتمدة رقم ${cert.serialNumber} الصادرة من ${siteName}.`,
          keywords: `شهادة, تحقق, ${cert.serialNumber}, ${defaultKeywords}`,
          canonicalUrl,
          ogImage: defaultOgImage,
          ogType: "website",
          robots: "index, follow",
          jsonLd: [organizationSchema],
          statusCode: 200,
          favicon: dynamicFavicon,
          themeColor: dynamicThemeColor
        };
      }
    }

    // -------------------------------------------------------------
    // DECLARATIVE ROUTE RESOLVER (Hierarchical & Next.js Style Cascading)
    // -------------------------------------------------------------
    const resolved = resolveRouteMetadata(cleanPath, {
      siteName,
      customDescription: cleanPath === "/" ? defaultDescription : undefined,
      customKeywords: defaultKeywords
    });

    const jsonLdList: Record<string, any>[] = [organizationSchema];

    // Page-Specific Breadcrumbs & Structured Data
    if (cleanPath === "/") {
      jsonLdList.push(websiteSchema);
    } else if (cleanPath === "/shop") {
      jsonLdList.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "الرئيسية", "item": baseUrl },
          { "@type": "ListItem", "position": 2, "name": "المتجر الإلكتروني", "item": canonicalUrl }
        ]
      });
    } else if (cleanPath === "/courses") {
      jsonLdList.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "الرئيسية", "item": baseUrl },
          { "@type": "ListItem", "position": 2, "name": "الدورات التدريبية", "item": canonicalUrl }
        ]
      });
    } else if (cleanPath === "/contact") {
      jsonLdList.push({
        "@context": "https://schema.org",
        "@type": "ContactPage",
        "name": `اتصل بنا - ${siteName}`,
        "url": canonicalUrl,
        "description": `تواصل مع فريق ${siteName} للاستفسار وطلب الخدمات والدعم الفني.`
      });
    }

    // Return unified, standardized metadata payload
    const result: SeoMetadata = {
      title: resolved.title,
      description: resolved.description,
      keywords: resolved.keywords || defaultKeywords,
      canonicalUrl,
      ogImage: defaultOgImage,
      ogType: resolved.ogType,
      robots: resolved.robots,
      jsonLd: resolved.robots.includes("noindex") ? [] : jsonLdList,
      statusCode: resolved.statusCode,
      favicon: dynamicFavicon,
      themeColor: dynamicThemeColor
    };
    if (isCacheable) {
      if (seoRouteCache.size >= SEO_CACHE_MAX_ENTRIES) {
        const oldestKey = seoRouteCache.keys().next().value;
        if (oldestKey) seoRouteCache.delete(oldestKey);
      }
      seoRouteCache.set(cacheKey, { value: result, expiresAt: Date.now() + SEO_CACHE_TTL_MS });
    }
    return result;
  }

  // Universal HTML Injection for SSR & SEO Crawler payloads
  public static injectSeoIntoHtml(html: string, seo: SeoMetadata): string {
    const safeTitle = escapeHtml(seo.title);
    const safeDescription = escapeHtml(seo.description);
    const safeKeywords = escapeHtml(seo.keywords || "");
    const safeCanonical = escapeHtml(seo.canonicalUrl);
    const safeOgImage = escapeHtml(seo.ogImage);
    const safeRobots = escapeHtml(seo.robots);
    const safeOgType = escapeHtml(seo.ogType);
    const rawFavicon = seo.favicon || "/favicon.ico";
    const safeFavicon = escapeHtml(rawFavicon);
    const safeThemeColor = escapeHtml(seo.themeColor || "#f298b3");

    // Determine MIME type for the favicon link
    let faviconType = "";
    const lowerFavicon = rawFavicon.toLowerCase().split("?")[0].split("#")[0];
    if (lowerFavicon.endsWith(".svg") || rawFavicon.startsWith("data:image/svg+xml")) {
      faviconType = 'type="image/svg+xml"';
    } else if (lowerFavicon.endsWith(".png") || rawFavicon.startsWith("data:image/png")) {
      faviconType = 'type="image/png"';
    } else if (lowerFavicon.endsWith(".ico") || rawFavicon.startsWith("data:image/x-icon") || rawFavicon.startsWith("data:image/vnd.microsoft.icon")) {
      faviconType = 'type="image/x-icon"';
    } else if (lowerFavicon.endsWith(".webp") || rawFavicon.startsWith("data:image/webp")) {
      faviconType = 'type="image/webp"';
    } else if (lowerFavicon.endsWith(".jpg") || lowerFavicon.endsWith(".jpeg") || rawFavicon.startsWith("data:image/jpeg")) {
      faviconType = 'type="image/jpeg"';
    }

    const jsonLdBlock = seo.jsonLd && seo.jsonLd.length > 0
      ? `<script type="application/ld+json" id="ssr-json-ld">${serializeJsonLd(seo.jsonLd)}</script>`
      : "";

    // Replace Title tag completely
    let transformed = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

    // Ensure lang="ar" and dir="rtl" on html tag
    transformed = transformed.replace(/<html([^>]*)>/i, (match, attrs) => {
      let updated = attrs;
      const lower = updated.toLowerCase();
      if (!lower.includes("lang=")) updated += ' lang="ar"';
      if (!lower.includes("dir=")) updated += ' dir="rtl"';
      return `<html${updated}>`;
    });

    // Strip pre-existing placeholder meta and icon tags to avoid duplicate or conflicting tags
    transformed = transformed
      .replace(/<meta\s+name=["']description["'][^>]*>/gi, "")
      .replace(/<meta\s+name=["']keywords["'][^>]*>/gi, "")
      .replace(/<meta\s+name=["']robots["'][^>]*>/gi, "")
      .replace(/<meta\s+name=["']theme-color["'][^>]*>/gi, "")
      .replace(/<link\s+[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*>/gi, "")
      .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, "")
      .replace(/<meta\s+property=["']og:[^"']*["'][^>]*>/gi, "")
      .replace(/<meta\s+name=["']twitter:[^"']*["'][^>]*>/gi, "")
      .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "");

    // High-performance SEO, Favicon & Security meta payload
    const seoHeaders = `
    <!-- Dynamic Favicon & Browser Icons (Server-Rendered from Database) -->
    <link rel="icon" href="${safeFavicon}" ${faviconType} />
    <link rel="shortcut icon" href="${safeFavicon}" />
    <link rel="apple-touch-icon" href="${safeFavicon}" />
    <meta name="theme-color" content="${safeThemeColor}" />

    <!-- Comprehensive SEO Meta Tags (Server Rendered) -->
    <meta name="description" content="${safeDescription}" />
    ${safeKeywords ? `<meta name="keywords" content="${safeKeywords}" />` : ""}
    <meta name="robots" content="${safeRobots}" />
    <link rel="canonical" href="${safeCanonical}" />
    
    <!-- Open Graph (Facebook, WhatsApp, LinkedIn) -->
    <meta property="og:site_name" content="${escapeHtml(seo.title.split("|")[0].trim())}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDescription}" />
    <meta property="og:type" content="${safeOgType}" />
    <meta property="og:url" content="${safeCanonical}" />
    <meta property="og:image" content="${safeOgImage}" />
    <meta property="og:locale" content="ar_AR" />

    <!-- Twitter Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDescription}" />
    <meta name="twitter:image" content="${safeOgImage}" />

    <!-- Performance & Font Preload Resource Hints -->
    <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
    <link rel="dns-prefetch" href="https://fonts.gstatic.com" />
    <link rel="dns-prefetch" href="https://cdnjs.cloudflare.com" />
    <link rel="preconnect" href="https://fonts.googleapis.com" crossorigin />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />

    <!-- Structured Data (JSON-LD) -->
    ${jsonLdBlock}
    `;

    // Inject before </head>
    return transformed.replace("</head>", `${seoHeaders}\n  </head>`);
  }
}
