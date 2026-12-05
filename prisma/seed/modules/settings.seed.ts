import { prisma, assertArabicQuality } from "../utils.js";

const SOCIAL_LINKS_SEED = [
  {
    id: "social-instagram",
    platform: "إنستقرام",
    url: "https://instagram.com/azai.company",
    isActive: true,
    isCustom: false,
    icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>`,
  },
  {
    id: "social-facebook",
    platform: "فيسبوك",
    url: "https://facebook.com/azai.company",
    isActive: true,
    isCustom: false,
    icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`,
  },
  {
    id: "social-tiktok",
    platform: "تيك توك",
    url: "https://tiktok.com/@azai.company",
    isActive: true,
    isCustom: false,
    icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>`,
  },
  {
    id: "social-youtube",
    platform: "يوتيوب",
    url: "https://youtube.com/@azaicompany",
    isActive: true,
    isCustom: false,
    icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.1C2.5 7.1 2.5 7.1 2.5 7.1C2.7 6.1 3.5 5.3 4.5 5.1C6.2 4.7 12 4.7 12 4.7S17.8 4.7 19.5 5.1C20.5 5.3 21.3 6.1 21.5 7.1C21.9 8.8 21.9 12 21.9 12S21.9 15.2 21.5 16.9C21.3 17.9 20.5 18.7 19.5 18.9C17.8 19.3 12 19.3 12 19.3S6.2 19.3 4.5 18.9C3.5 18.7 2.7 17.9 2.5 16.9C2.1 15.2 2.1 12 2.1 12S2.1 8.8 2.5 7.1Z"/><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"/></svg>`,
  },
  {
    id: "social-whatsapp",
    platform: "واتساب",
    url: "https://wa.me/970599000000",
    isActive: true,
    isCustom: false,
    icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  },
];

const VAAS_PROVIDERS_SEED = [
  {
    providerKey: "BUNNY_STREAM",
    displayName: "منصة Bunny Stream السحابية (VaaS Edge)",
    isActive: true,
    priority: 1,
    cdnHost: "https://iframe.mediadelivery.net",
    defaultTtlSeconds: 7200,
    enableWatermark: true,
    watermarkOpacity: 0.4,
    watermarkFontSize: 13,
    watermarkColor: "rgba(255, 255, 255, 0.75)",
    watermarkIntervalMs: 10000,
    drmMode: "DYNAMIC_TOKEN",
  },
  {
    providerKey: "YOUTUBE",
    displayName: "مُشغل YouTube المدمج (Embed)",
    isActive: true,
    priority: 2,
    cdnHost: "https://www.youtube.com",
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.5,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "EMBED_PROTECTION",
  },
  {
    providerKey: "VIMEO",
    displayName: "مُشغل Vimeo الاحترافي",
    isActive: true,
    priority: 3,
    cdnHost: "https://player.vimeo.com",
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.5,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "EMBED_PROTECTION",
  },
  {
    providerKey: "DIRECT_URL",
    displayName: "بث مباشر عبر رابط MP4 / HLS",
    isActive: true,
    priority: 4,
    cdnHost: null,
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.4,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "NONE",
  },
  {
    providerKey: "LOCAL_MEDIA",
    displayName: "مكتبة الوسائط المحلية الآمنة",
    isActive: true,
    priority: 5,
    cdnHost: null,
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.4,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "NONE",
  },
];

export async function seedSettings(): Promise<void> {
  const siteName = "شركة AZAI";
  const address = "فلسطين، القدس / رام الله — شارع الإرسال، مبنى شركة AZAI";
  const metaDescription =
    "منصة شركة AZAI المتكاملة لمنتجات الحرف اليدوية والتيرازو والشموع المعطرة، الأكاديمية التدريبية المعتمدة، وخدمات التسويق الرقمي وإدارة الحملات.";

  assertArabicQuality(siteName, "SiteSettings.siteName");
  assertArabicQuality(address, "SiteSettings.address");
  assertArabicQuality(metaDescription, "SiteSettings.metaDescription");

  await prisma.siteSettings.upsert({
    where: { id: "CURRENT_SITE_SETTINGS" },
    update: {
      siteName,
      phone: "970599000000",
      email: "info@azai.com",
      address,
      socialLinks: JSON.stringify(SOCIAL_LINKS_SEED),
      metaDescription,
      metaKeywords: "شركة AZAI, تيرازو, شموع معطرة, دورات تدريبية, تسويق رقمي, فلسطين, شيكل",
      maintenanceMode: false,
      maintenanceMessage: "نعمل حالياً على تحديث المنصة وتحسين الأداء، سنعود خلال دقائق.",
      allowNewRegistrations: true,
      pauseOrders: false,
      themePrimaryColor: "#fbd700",
      defaultCurrency: "ILS",
      defaultCurrencySymbol: "₪",
      globalShippingFee: 20.0,
      freeShippingThreshold: 300.0,
      isFreeShippingThresholdEnabled: true,
      enableCod: true,
      enablePaypal: true,
    },
    create: {
      id: "CURRENT_SITE_SETTINGS",
      siteName,
      phone: "970599000000",
      email: "info@azai.com",
      address,
      socialLinks: JSON.stringify(SOCIAL_LINKS_SEED),
      visitorsCount: 54820,
      socialClicks: 2340,
      metaDescription,
      metaKeywords: "شركة AZAI, تيرازو, شموع معطرة, دورات تدريبية, تسويق رقمي, فلسطين, شيكل",
      maintenanceMode: false,
      maintenanceMessage: "نعمل حالياً على تحديث المنصة وتحسين الأداء، سنعود خلال دقائق.",
      allowNewRegistrations: true,
      pauseOrders: false,
      themePrimaryColor: "#fbd700",
      defaultCurrency: "ILS",
      defaultCurrencySymbol: "₪",
      globalShippingFee: 20.0,
      freeShippingThreshold: 300.0,
      isFreeShippingThresholdEnabled: true,
      enableCod: true,
      enablePaypal: true,
    },
  });

  await prisma.taxSettings.upsert({
    where: { id: "CURRENT_TAX_SETTINGS" },
    update: {
      taxEnabled: true,
      taxName: "ضريبة القيمة المضافة (VAT)",
      taxRate: 16.0,
      taxType: "PERCENTAGE",
      taxInclusion: "EXCLUSIVE",
      applyToShipping: false,
      taxNumber: "PS-310123456",
    },
    create: {
      id: "CURRENT_TAX_SETTINGS",
      taxEnabled: true,
      taxName: "ضريبة القيمة المضافة (VAT)",
      taxRate: 16.0,
      taxType: "PERCENTAGE",
      taxInclusion: "EXCLUSIVE",
      applyToShipping: false,
      taxNumber: "PS-310123456",
    },
  });

  await prisma.paymentSettings.upsert({
    where: { id: "CURRENT_PAYMENT_SETTINGS" },
    update: {
      enableCod: true,
      enablePaypal: true,
      enableCybersource: false,
      paypalMode: "sandbox",
      cybersourceMode: "test",
    },
    create: {
      id: "CURRENT_PAYMENT_SETTINGS",
      enableCod: true,
      enablePaypal: true,
      enableCybersource: false,
      paypalMode: "sandbox",
      paypalClientId: null,
      paypalClientSecret: null,
      paypalWebhookId: null,
      cybersourceMode: "test",
      cybersourceMerchantId: null,
      cybersourceKeyId: null,
      cybersourceSecretKey: null,
      cybersourceProfileId: null,
    },
  });

  await prisma.infrastructureSettings.upsert({
    where: { id: "CURRENT_INFRASTRUCTURE_SETTINGS" },
    update: {
      storageProvider: "local",
      emailFrom: "noreply@azai.com",
    },
    create: {
      id: "CURRENT_INFRASTRUCTURE_SETTINGS",
      smtpHost: null,
      smtpPort: null,
      smtpUser: null,
      smtpPass: null,
      emailFrom: "noreply@azai.com",
      storageProvider: "local",
      s3Bucket: null,
      s3Region: null,
      s3AccessKey: null,
      s3SecretKey: null,
      webhookUrl: null,
      webhookSecret: null,
    },
  });

  await prisma.sessionSecurityPolicy.upsert({
    where: { id: "GLOBAL_SECURITY_POLICY" },
    update: {
      maxConcurrentWebSessions: 2,
      maxConcurrentStreamSessions: 1,
      actionOnExceed: "EVICT_OLDEST",
      enforceDeviceFingerprint: true,
      strictIpShiftCheck: false,
    },
    create: {
      id: "GLOBAL_SECURITY_POLICY",
      maxConcurrentWebSessions: 2,
      maxConcurrentStreamSessions: 1,
      actionOnExceed: "EVICT_OLDEST",
      enforceDeviceFingerprint: true,
      strictIpShiftCheck: false,
    },
  });

  await prisma.courseReviewSettings.upsert({
    where: { id: "GLOBAL_REVIEW_SETTINGS" },
    update: {
      autoApproveReviews: true,
      minProgressPercentage: 80,
      profanityKeywords: "احتيال, نصاب, سب, قذف, كلمة_مسيئة",
      allowStudentEdits: true,
      requireWrittenFeedback: false,
    },
    create: {
      id: "GLOBAL_REVIEW_SETTINGS",
      autoApproveReviews: true,
      minProgressPercentage: 80,
      profanityKeywords: "احتيال, نصاب, سب, قذف, كلمة_مسيئة",
      allowStudentEdits: true,
      requireWrittenFeedback: false,
    },
  });

  for (const provider of VAAS_PROVIDERS_SEED) {
    await prisma.vaasProviderConfig.upsert({
      where: { providerKey: provider.providerKey },
      update: {
        displayName: provider.displayName,
        isActive: provider.isActive,
        priority: provider.priority,
        cdnHost: provider.cdnHost,
        defaultTtlSeconds: provider.defaultTtlSeconds,
        enableWatermark: provider.enableWatermark,
        watermarkOpacity: provider.watermarkOpacity,
        watermarkFontSize: provider.watermarkFontSize,
        watermarkColor: provider.watermarkColor,
        watermarkIntervalMs: provider.watermarkIntervalMs,
        drmMode: provider.drmMode,
      },
      create: provider,
    });
  }
}
