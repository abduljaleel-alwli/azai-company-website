/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type LayoutType = 'root' | 'public' | 'dashboard' | 'admin' | 'auth' | 'error';

export interface RouteMetadataConfig {
  pattern: string;
  title: string | ((params: Record<string, string>, context?: any) => string);
  description?: string | ((params: Record<string, string>, context?: any) => string);
  keywords?: string;
  ogType?: 'website' | 'article' | 'product' | 'profile';
  robots?: string;
  parentLayout?: LayoutType;
  isDynamic?: boolean;
  statusCode?: number;
}

export interface LayoutMetadataConfig {
  name: LayoutType;
  defaultRobots: string;
  defaultOgType: 'website' | 'article' | 'product' | 'profile';
  titlePrefix?: string;
  descriptionFallback?: string;
}

export interface ResolvedRouteMetadata {
  title: string;
  pageTitle: string;
  description: string;
  keywords: string;
  ogType: 'website' | 'article' | 'product' | 'profile';
  robots: string;
  canonicalPath: string;
  layout: LayoutType;
  isDynamic: boolean;
  params: Record<string, string>;
  statusCode: number;
}

export const LAYOUT_REGISTRY: Record<LayoutType, LayoutMetadataConfig> = {
  root: {
    name: 'root',
    defaultRobots: 'index, follow',
    defaultOgType: 'website',
    descriptionFallback: 'المنصة الرائدة للتدريب المتخصص والمنتجات الحرفية والحلول المتكاملة.'
  },
  public: {
    name: 'public',
    defaultRobots: 'index, follow',
    defaultOgType: 'website',
    descriptionFallback: 'المنصة الرائدة للتدريب المتخصص والمنتجات الحرفية والحلول المتكاملة.'
  },
  auth: {
    name: 'auth',
    defaultRobots: 'noindex, nofollow, noarchive',
    defaultOgType: 'website',
    descriptionFallback: 'بوابة تسجيل الدخول والمصادقة الآمنة.'
  },
  dashboard: {
    name: 'dashboard',
    defaultRobots: 'noindex, nofollow, noarchive',
    defaultOgType: 'website',
    descriptionFallback: 'لوحة التحكم وإدارة الحساب والخدمات الشخصية.'
  },
  admin: {
    name: 'admin',
    defaultRobots: 'noindex, nofollow, noarchive',
    defaultOgType: 'website',
    descriptionFallback: 'لوحة الإدارة والتحكم المركزي للنظام والمحتوى والعمليات.'
  },
  error: {
    name: 'error',
    defaultRobots: 'noindex, nofollow, noarchive',
    defaultOgType: 'website',
    descriptionFallback: 'صفحة إشعار وتنبيه عن حالة النظام.'
  }
};

export const ROUTE_METADATA_REGISTRY: RouteMetadataConfig[] = [
  // ==========================================
  // PUBLIC ROUTES
  // ==========================================
  {
    pattern: '/',
    title: 'المنصة الرائدة للتدريب والمنتجات المتخصصة',
    description: 'المنصة الرائدة للتدريب المتخصص والمنتجات الحرفية والحلول المتكاملة بأعلى معايير الجودة والاعتماد.',
    keywords: 'تدريب, دورات تدريبية, متجر إلكتروني, منتجات حرفية, شهادات معتمدة, AZAI, أزاي',
    parentLayout: 'public',
    ogType: 'website',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  },
  {
    pattern: '/shop',
    title: 'المتجر الإلكتروني والمنتجات الحصرية',
    description: 'تسوق أرقى المنتجات والمستلزمات الحرفية والمهنية مع شحن سريع وضمان جودة متكامل.',
    keywords: 'متجر, تسوق اونلاين, منتجات حصرية, مستلزمات مهنية',
    parentLayout: 'public',
    ogType: 'website'
  },
  {
    pattern: '/product/:id',
    title: (params) => `تفاصيل المنتج ${params.id || ''}`.trim(),
    description: 'استكشف مواصفات المنتج والأسعار وخيارات الشراء والضمان المباشر.',
    parentLayout: 'public',
    ogType: 'product',
    isDynamic: true
  },
  {
    pattern: '/courses',
    title: 'الدورات التدريبية والبرامج المهنية المعتمدة',
    description: 'استكشف أحدث الدورات والورشات التدريبية المعتمدة مع نخبة من المدربين والخبراء وبشهادات رقمية موثوقة.',
    keywords: 'دورات تدريبية, ورش عمل, شهادات معتمدة, تعليم مستمر, تدريب تطبيقي',
    parentLayout: 'public',
    ogType: 'website'
  },
  {
    pattern: '/courses/:slugOrId',
    title: (params) => `دورة تدريبية معتمدة ${params.slugOrId || ''}`.trim(),
    description: 'برنامج تدريبي متكامل مع تطبيقات عملية واختبارات تقييم وشهادة معتمدة دولياً.',
    parentLayout: 'public',
    ogType: 'article',
    isDynamic: true
  },
  {
    pattern: '/offers',
    title: 'العروض الحصرية والخصومات',
    description: 'استفد من أقوى التخفيضات والباقات التدريبية والعروض الترويجية الحصرية لفترة محدودة.',
    keywords: 'عروض, خصومات, تخفيضات, باقات تدريبية, صفقات حصرية',
    parentLayout: 'public',
    ogType: 'website'
  },
  {
    pattern: '/portfolio',
    title: 'معرض الأعمال والمشاريع المميزة',
    description: 'استعرض سابقة أعمال وإبداعات المنصة في التصاميم والمنتجات والحرف الفاخرة بجودة استثنائية.',
    keywords: 'معرض اعمال, مشاريع, انجازات, تصاميم, ابداع',
    parentLayout: 'public',
    ogType: 'website'
  },
  {
    pattern: '/contact',
    title: 'اتصل بنا والتواصل المباشر',
    description: 'تواصل مع فريق العمل للاستفسارات والدعم الفني وخدمات العملاء. نسعد بخدمتك دائماً.',
    keywords: 'اتصل بنا, تواصل معنا, خدمة العملاء, الدعم الفني',
    parentLayout: 'public',
    ogType: 'website'
  },
  {
    pattern: '/verify-certificate',
    title: 'التحقق الفوري من صحة الشهادات المعتمدة',
    description: 'خدمة التحقق الرقمي الموثوق من الشهادات التدريبية الصادرة برقم الاعتماد والباركود المباشر.',
    keywords: 'التحقق من الشهادة, توثيق الشهادات, فحص الشهادة, اعتماد الشهادة',
    parentLayout: 'public',
    ogType: 'website'
  },
  {
    pattern: '/verify-certificate/:identifier',
    title: (params) => `التحقق من الشهادة #${params.identifier || ''}`.trim(),
    description: 'البيانات الرسمية وسجل الاعتماد للشهادة التدريبية المعتمدة.',
    parentLayout: 'public',
    ogType: 'website',
    isDynamic: true
  },
  {
    pattern: '/cart',
    title: 'سلة المشتريات',
    description: 'مراجعة المنتجات والدورات المضافة إلى سلة التسوق الخاصة بك.',
    parentLayout: 'public',
    robots: 'noindex, nofollow'
  },
  {
    pattern: '/checkout',
    title: 'إتمام الطلب والدفع الآمن',
    description: 'بوابة الدفع الآمن وإتمام عمليات الشراء والتسجيل.',
    parentLayout: 'public',
    robots: 'noindex, nofollow'
  },
  {
    pattern: '/wishlist',
    title: 'قائمة الرغبات والمفضلة',
    description: 'المنتجات والدورات التدريبية المفضلة المحفوظة في قائمتك.',
    parentLayout: 'public',
    robots: 'noindex, nofollow'
  },

  // ==========================================
  // AUTH ROUTES
  // ==========================================
  {
    pattern: '/login',
    title: 'تسجيل الدخول',
    description: 'تسجيل الدخول للوصول إلى حسابك ودوراتك التدريبية وطلباتك.',
    parentLayout: 'auth'
  },
  {
    pattern: '/register',
    title: 'إنشاء حساب جديد',
    description: 'سجل الآن واستفد من جميع الخدمات والدورات التدريبية والمنتجات الحصرية.',
    parentLayout: 'auth'
  },
  {
    pattern: '/forgot-password',
    title: 'استعادة كلمة المرور',
    description: 'استعادة كلمة المرور وإعادة تعيين بيانات الدخول بأمان.',
    parentLayout: 'auth'
  },
  {
    pattern: '/reset-password',
    title: 'تعيين كلمة المرور الجديدة',
    description: 'إدخال وتأكيد كلمة المرور الجديدة لحسابك.',
    parentLayout: 'auth'
  },
  {
    pattern: '/verify-email',
    title: 'تأكيد البريد الإلكتروني',
    description: 'تأكيد وتفعيل البريد الإلكتروني الخاص بحسابك.',
    parentLayout: 'auth'
  },

  // ==========================================
  // CLIENT DASHBOARD ROUTES (/dashboard/*)
  // ==========================================
  {
    pattern: '/dashboard',
    title: 'إعدادات الحساب الشخصي',
    description: 'إدارة الملف الشخصي والبيانات والأمان.',
    parentLayout: 'dashboard'
  },
  {
    pattern: '/dashboard/courses',
    title: 'دوراتي التدريبية',
    description: 'متابعة البرامج التدريبية ومسارات التعلم الحالية والمكتملة.',
    parentLayout: 'dashboard'
  },
  {
    pattern: '/dashboard/certificates',
    title: 'شهاداتي المعتمدة',
    description: 'استعراض وتحميل وطباعة الشهادات الرقمية المعتمدة الصادرة باسمك.',
    parentLayout: 'dashboard'
  },
  {
    pattern: '/dashboard/orders',
    title: 'طلباتي وسجل المشتريات',
    description: 'متابعة حالة الطلبات وسجل الفواتير وعمليات الدفع.',
    parentLayout: 'dashboard'
  },
  {
    pattern: '/dashboard/orders/:id',
    title: (params) => `تفاصيل الطلب #${params.id || ''}`.trim(),
    description: 'بيانات تفاصيل الفاتورة والشحن وحالة التوصيل.',
    parentLayout: 'dashboard',
    isDynamic: true
  },

  // ==========================================
  // ADMIN DASHBOARD ROUTES (/admin/*)
  // ==========================================
  {
    pattern: '/admin',
    title: 'لوحة التحكم - نظرة عامة',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/store-analytics',
    title: 'لوحة التحكم - تحليلات المتجر',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/orders',
    title: 'لوحة التحكم - إدارة الطلبات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/products',
    title: 'لوحة التحكم - إدارة المنتجات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/products/new',
    title: 'لوحة التحكم - إضافة منتج جديد',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/products/:id/edit',
    title: (params) => `لوحة التحكم - تعديل المنتج #${params.id || ''}`.trim(),
    parentLayout: 'admin',
    isDynamic: true
  },
  {
    pattern: '/admin/categories',
    title: 'لوحة التحكم - تصنيفات المنتجات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/users',
    title: 'لوحة التحكم - إدارة المستخدمين',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/offers',
    title: 'لوحة التحكم - العروض والخصومات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/messages',
    title: 'لوحة التحكم - رسائل واستفسارات العملاء',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/portfolio',
    title: 'لوحة التحكم - معرض الأعمال',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/portfolio/new',
    title: 'لوحة التحكم - إضافة عمل جديد',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/portfolio/:id/edit',
    title: (params) => `لوحة التحكم - تعديل العمل #${params.id || ''}`.trim(),
    parentLayout: 'admin',
    isDynamic: true
  },
  {
    pattern: '/admin/finance',
    title: 'لوحة التحكم - المالية والفواتير',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/finance/invoice/:id',
    title: (params) => `لوحة التحكم - تفاصيل الفاتورة #${params.id || ''}`.trim(),
    parentLayout: 'admin',
    isDynamic: true
  },
  {
    pattern: '/admin/social',
    title: 'لوحة التحكم - منصات التواصل الاجتماعي',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/coupons',
    title: 'لوحة التحكم - كوبونات الخصم',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/settings',
    title: 'لوحة التحكم - إعدادات النظام',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/settings/appearance',
    title: 'لوحة التحكم - تخصيص المظهر',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/settings/control-center',
    title: 'لوحة التحكم - مركز التحكم',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/settings/tax',
    title: 'لوحة التحكم - الضرائب والرسوم',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/settings/payment',
    title: 'لوحة التحكم - بوابات الدفع',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/settings/seo',
    title: 'لوحة التحكم - إعدادات السيو والربط',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/settings/infrastructure',
    title: 'لوحة التحكم - البنية التحتية',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/logs',
    title: 'لوحة التحكم - سجل العمليات والأمان',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/logs/:id',
    title: (params) => `لوحة التحكم - تفاصيل سجل العملية #${params.id || ''}`.trim(),
    parentLayout: 'admin',
    isDynamic: true
  },
  {
    pattern: '/admin/profile',
    title: 'لوحة التحكم - الملف الشخصي',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/curriculum',
    title: 'لوحة التحكم - إدارة المناهج والدورات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/curriculum/tracks',
    title: 'لوحة التحكم - مسارات التعلم',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/curriculum/quizzes',
    title: 'لوحة التحكم - إدارة الاختبارات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/curriculum/certificates',
    title: 'لوحة التحكم - قوالب الشهادات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/curriculum/reviews',
    title: 'لوحة التحكم - مراجعات وتقييمات الدورات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/vaas',
    title: 'لوحة التحكم - محرك البث المائي',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/vaas/providers',
    title: 'لوحة التحكم - مزودو خدمات البث',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/vaas/watermark',
    title: 'لوحة التحكم - قواعد العلامة المائية',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/sessions',
    title: 'لوحة التحكم - الجلسات النشطة',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/sessions/limits',
    title: 'لوحة التحكم - قيود الأجهزة المتزامنة',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/sessions/revocations',
    title: 'لوحة التحكم - سحب وإلغاء الجلسات',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/sessions/alerts',
    title: 'لوحة التحكم - تنبيهات الآي بي IP',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/assets',
    title: 'لوحة التحكم - مستودع الأصول الرقمية',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/assets/bunny',
    title: 'لوحة التحكم - أصول Bunny Stream',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms/entitlements',
    title: 'لوحة التحكم - استحقاقات الطلاب والتراخيص',
    parentLayout: 'admin'
  },
  {
    pattern: '/admin/lms-analytics',
    title: 'لوحة التحكم - تحليلات منصة التعليم',
    parentLayout: 'admin'
  },

  // ==========================================
  // ERROR & STATUS ROUTES
  // ==========================================
  {
    pattern: '/401',
    title: 'تسجيل الدخول مطلوب 401',
    parentLayout: 'error',
    statusCode: 401
  },
  {
    pattern: '/403',
    title: 'حظر أمني 403',
    parentLayout: 'error',
    statusCode: 403
  },
  {
    pattern: '/500',
    title: 'خطأ في الخادم 500',
    parentLayout: 'error',
    statusCode: 500
  },
  {
    pattern: '/503',
    title: 'وضع الصيانة الدورية',
    parentLayout: 'error',
    statusCode: 503
  },
  {
    pattern: '/offline',
    title: 'انقطاع الاتصال بالإنترنت',
    parentLayout: 'error',
    statusCode: 200
  },
  {
    pattern: '*',
    title: 'الصفحة غير موجودة 404',
    parentLayout: 'error',
    statusCode: 404
  }
];

// Helper: Normalize URL pathname
export function normalizePath(path: string): string {
  if (!path) return '/';
  const clean = path.split('?')[0].split('#')[0].trim();
  if (clean === '' || clean === '/') return '/';
  return clean.replace(/\/+$/, '');
}

// Helper: Match a pathname against pattern with parameter extraction
export function matchPattern(pattern: string, pathname: string): { matched: boolean; params: Record<string, string> } {
  if (pattern === '*' || pattern === '/*') {
    return { matched: true, params: {} };
  }

  const patternParts = pattern.split('/').filter(Boolean);
  const pathParts = pathname.split('/').filter(Boolean);

  if (patternParts.length !== pathParts.length) {
    return { matched: false, params: {} };
  }

  const params: Record<string, string> = {};

  for (let i = 0; i < patternParts.length; i++) {
    const p = patternParts[i];
    const actual = pathParts[i];

    if (p.startsWith(':')) {
      const paramName = p.slice(1);
      params[paramName] = decodeURIComponent(actual);
    } else if (p !== actual) {
      return { matched: false, params: {} };
    }
  }

  return { matched: true, params };
}

export interface RouteResolutionOptions {
  siteName?: string;
  customTitle?: string;
  customDescription?: string;
  customKeywords?: string;
  customRobots?: string;
  customOgType?: 'website' | 'article' | 'product' | 'profile';
  context?: any;
}

/**
 * Universal Route Metadata Resolver
 * Works symmetrically in SSR/Node.js environment and CSR/Browser React routing
 */
export function resolveRouteMetadata(
  rawPath: string,
  options: RouteResolutionOptions = {}
): ResolvedRouteMetadata {
  const cleanPath = normalizePath(rawPath);
  const siteName = (options.siteName || 'شركة AZAI').trim();

  // 1. Find best matching route definition
  let matchedConfig: RouteMetadataConfig | null = null;
  let extractedParams: Record<string, string> = {};

  // Exact Match Check
  for (const config of ROUTE_METADATA_REGISTRY) {
    if (!config.pattern.includes(':') && config.pattern !== '*' && config.pattern === cleanPath) {
      matchedConfig = config;
      break;
    }
  }

  // Parameterized Pattern Check
  if (!matchedConfig) {
    for (const config of ROUTE_METADATA_REGISTRY) {
      if (config.pattern.includes(':')) {
        const res = matchPattern(config.pattern, cleanPath);
        if (res.matched) {
          matchedConfig = config;
          extractedParams = res.params;
          break;
        }
      }
    }
  }

  // Hierarchical Prefix Fallback (e.g. /admin/*, /dashboard/*)
  if (!matchedConfig) {
    if (cleanPath.startsWith('/admin')) {
      matchedConfig = {
        pattern: '/admin/*',
        title: 'لوحة الإدارة والتحكم',
        parentLayout: 'admin',
        statusCode: 200
      };
    } else if (cleanPath.startsWith('/dashboard')) {
      matchedConfig = {
        pattern: '/dashboard/*',
        title: 'لوحة التحكم والخدمات',
        parentLayout: 'dashboard',
        statusCode: 200
      };
    } else {
      // 404 Catch-All
      matchedConfig = ROUTE_METADATA_REGISTRY.find(c => c.pattern === '*') || {
        pattern: '*',
        title: 'الصفحة غير موجودة 404',
        parentLayout: 'error',
        statusCode: 404
      };
    }
  }

  const layout = LAYOUT_REGISTRY[matchedConfig.parentLayout || 'public'] || LAYOUT_REGISTRY.public;

  // 2. Resolve Page Title
  let rawPageTitle = options.customTitle;
  if (!rawPageTitle) {
    if (typeof matchedConfig.title === 'function') {
      rawPageTitle = matchedConfig.title(extractedParams, options.context);
    } else {
      rawPageTitle = matchedConfig.title;
    }
  }

  // Format final document title with siteName, ensuring no duplication
  let fullTitle = '';
  if (rawPageTitle) {
    if (rawPageTitle.includes(siteName)) {
      fullTitle = rawPageTitle;
    } else {
      fullTitle = `${rawPageTitle} | ${siteName}`;
    }
  } else {
    fullTitle = siteName;
  }

  // 3. Resolve Description
  let rawDesc = options.customDescription;
  if (!rawDesc) {
    if (typeof matchedConfig.description === 'function') {
      rawDesc = matchedConfig.description(extractedParams, options.context);
    } else {
      rawDesc = matchedConfig.description || layout.descriptionFallback;
    }
  }

  // 4. Resolve Robots & OgType from Layout hierarchy
  const robots = options.customRobots || matchedConfig.robots || layout.defaultRobots;
  const ogType = options.customOgType || matchedConfig.ogType || layout.defaultOgType;
  const keywords = options.customKeywords || matchedConfig.keywords || '';
  const statusCode = matchedConfig.statusCode || (cleanPath === '*' ? 404 : 200);

  return {
    title: fullTitle,
    pageTitle: rawPageTitle || siteName,
    description: rawDesc || layout.descriptionFallback || '',
    keywords,
    ogType,
    robots,
    canonicalPath: cleanPath,
    layout: layout.name,
    isDynamic: Boolean(matchedConfig.isDynamic),
    params: extractedParams,
    statusCode
  };
}
