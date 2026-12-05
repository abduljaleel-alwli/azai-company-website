import { prisma, assertArabicQuality } from "../utils.js";

export interface SeededLmsContext {
  defaultTemplate: any;
  executiveTemplate: any;
  mediaAssets: any[];
  courses: any[];
  lessonsByCourseSlug: Record<string, any[]>;
  tracks: any[];
}

export async function seedLms(instructorId: string): Promise<SeededLmsContext> {
  // 1. Certificate Templates
  const defaultTemplate = await prisma.certificateTemplate.upsert({
    where: { id: "seed-cert-tpl-default" },
    update: {
      name: "قالب الاعتماد الرسمي — شركة AZAI",
      description: "القالب الأساسي المعتمد لشهادات إتمام الدورات المهنية والحرفية في شركة AZAI.",
      accentColor: "#fbd700",
      secondaryColor: "#0f172a",
      fontFamily: "Tajawal",
      signatureName: "د. رائد خليل أبو عيشة",
      signatureTitle: "المدير التنفيذي والاعتماد الأكاديمي",
      accreditationTitle: "أكاديمية شركة AZAI للتدريب والتطوير المهني",
      isDefault: true,
      layoutConfigJson: JSON.stringify({
        orientation: "landscape",
        showQrVerification: true,
        showGradeBadge: true,
        borderStyle: "double-gold",
      }),
    },
    create: {
      id: "seed-cert-tpl-default",
      name: "قالب الاعتماد الرسمي — شركة AZAI",
      description: "القالب الأساسي المعتمد لشهادات إتمام الدورات المهنية والحرفية في شركة AZAI.",
      accentColor: "#fbd700",
      secondaryColor: "#0f172a",
      fontFamily: "Tajawal",
      signatureName: "د. رائد خليل أبو عيشة",
      signatureTitle: "المدير التنفيذي والاعتماد الأكاديمي",
      accreditationTitle: "أكاديمية شركة AZAI للتدريب والتطوير المهني",
      isDefault: true,
      layoutConfigJson: JSON.stringify({
        orientation: "landscape",
        showQrVerification: true,
        showGradeBadge: true,
        borderStyle: "double-gold",
      }),
    },
  });

  const executiveTemplate = await prisma.certificateTemplate.upsert({
    where: { id: "seed-cert-tpl-executive" },
    update: {
      name: "قالب الدبلوم التنفيذي والتسويق الرقمي",
      description: "قالب مخصص لبرامج التسويق الرقمي وإدارة الحملات الإعلانية الممولة.",
      accentColor: "#10b981",
      secondaryColor: "#111827",
      fontFamily: "Tajawal",
      signatureName: "أ. ليلى حسن منصور",
      signatureTitle: "مديرة برامج التدريب الرقمي",
      accreditationTitle: "شركة AZAI — قطاع التدريب الرقمي",
      isDefault: false,
      layoutConfigJson: JSON.stringify({
        orientation: "landscape",
        showQrVerification: true,
        showGradeBadge: true,
        borderStyle: "modern-emerald",
      }),
    },
    create: {
      id: "seed-cert-tpl-executive",
      name: "قالب الدبلوم التنفيذي والتسويق الرقمي",
      description: "قالب مخصص لبرامج التسويق الرقمي وإدارة الحملات الإعلانية الممولة.",
      accentColor: "#10b981",
      secondaryColor: "#111827",
      fontFamily: "Tajawal",
      signatureName: "أ. ليلى حسن منصور",
      signatureTitle: "مديرة برامج التدريب الرقمي",
      accreditationTitle: "شركة AZAI — قطاع التدريب الرقمي",
      isDefault: false,
      layoutConfigJson: JSON.stringify({
        orientation: "landscape",
        showQrVerification: true,
        showGradeBadge: true,
        borderStyle: "modern-emerald",
      }),
    },
  });

  // 2. Media Assets (Linked to VaasProviderConfig)
  const mediaAssetsData = [
    {
      id: "seed-media-candle-01",
      title: "مقدمة كيمياء الشمع الطبيعي والزيوت العطرية",
      description: "فيديو تعريفي يشرح خصائص شمع الصويا والنحل ونسب العطور الآمنة.",
      filename: "candle-chemistry-intro.mp4",
      mimeType: "video/mp4",
      fileType: "VIDEO",
      fileSize: 48_500_000,
      folder: "courses/candles",
      tags: "شموع, صويا, أساسيات",
      altText: "درس كيمياء الشمع الطبيعي",
      providerKey: "BUNNY_STREAM",
      externalMediaId: "azai-candle-01",
      durationSeconds: 540,
      resolution: "1080p",
      status: "READY",
      thumbnailUrl: "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "seed-media-candle-02",
      title: "معايرة درجات حرارة الصب وتثبيت الفتائل الخشبية",
      description: "شرح عملي لضبط الحرارة ومنع التقعر والفقاعات في القوالب الزجاجية.",
      filename: "candle-pouring-temp.mp4",
      mimeType: "video/mp4",
      fileType: "VIDEO",
      fileSize: 64_200_000,
      folder: "courses/candles",
      tags: "صب, فتائل, حرارة",
      altText: "درس معايرة حرارة الصب",
      providerKey: "BUNNY_STREAM",
      externalMediaId: "azai-candle-02",
      durationSeconds: 780,
      resolution: "1080p",
      status: "READY",
      thumbnailUrl: "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "seed-media-terrazzo-01",
      title: "أدوات صب التيرازو ومعادلات الخلط الهندسية",
      description: "تعرف على الموازين، الصبغات المعدنية، وقوالب السيليكون الاحترافية.",
      filename: "terrazzo-tools-ratios.mp4",
      mimeType: "video/mp4",
      fileType: "VIDEO",
      fileSize: 55_000_000,
      folder: "courses/terrazzo",
      tags: "تيرازو, قوالب, خلط",
      altText: "درس أدوات صب التيرازو",
      providerKey: "BUNNY_STREAM",
      externalMediaId: "azai-terrazzo-01",
      durationSeconds: 620,
      resolution: "1080p",
      status: "READY",
      thumbnailUrl: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "seed-media-terrazzo-02",
      title: "الصقل المائي وإظهار حبيبات الرخام والعزل",
      description: "الخطوات التطبيقية للصنفرة المائية المتدرجة وعزل القطع ضد الماء والزيوت.",
      filename: "terrazzo-sanding-sealing.mp4",
      mimeType: "video/mp4",
      fileType: "VIDEO",
      fileSize: 72_400_000,
      folder: "courses/terrazzo",
      tags: "صقل, عزل, رخام",
      altText: "درس الصقل والعزل للتيرازو",
      providerKey: "BUNNY_STREAM",
      externalMediaId: "azai-terrazzo-02",
      durationSeconds: 960,
      resolution: "1080p",
      status: "READY",
      thumbnailUrl: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "seed-media-mkt-01",
      title: "تخطيط الحملات الإعلانية الممولة للمشاريع الحرفية",
      description: "بناء قمع المبيعات وتحديد الجمهور المستهدف على ميتا وتيك توك في السوق المحلي.",
      filename: "azai-ads-funnel-01.mp4",
      mimeType: "video/mp4",
      fileType: "VIDEO",
      fileSize: 58_100_000,
      folder: "courses/marketing",
      tags: "إعلانات, ميتا, تسويق",
      altText: "درس تخطيط الحملات الممولة",
      providerKey: "BUNNY_STREAM",
      externalMediaId: "azai-mkt-01",
      durationSeconds: 840,
      resolution: "1080p",
      status: "READY",
      thumbnailUrl: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "seed-media-guide-pdf",
      title: "كتيب المعادلات والقياسات المعتمد — AZAI",
      description: "ملف مرجعي شامل لجداول حساب العطور والصبغات ومقاسات القوالب.",
      filename: "azai-craft-formulas-guide.pdf",
      mimeType: "application/pdf",
      fileType: "DOCUMENT",
      fileSize: 3_250_000,
      url: "/assets/guides/azai-formulas-reference.pdf",
      folder: "courses/documents",
      tags: "مرجع, معادلات, PDF",
      altText: "كتيب المعادلات المعتمد",
      providerKey: "LOCAL_MEDIA",
      durationSeconds: 0,
      resolution: null,
      status: "READY",
    },
  ];

  const mediaAssets: any[] = [];
  for (const asset of mediaAssetsData) {
    assertArabicQuality(asset.title, `MediaAsset(${asset.id}).title`);
    const record = await prisma.mediaAsset.upsert({
      where: { id: asset.id },
      update: asset,
      create: asset,
    });
    mediaAssets.push(record);
  }

  // 3. Courses, Modules & Lessons
  const coursesSpec = [
    {
      id: "seed-course-candles",
      title: "احتراف صناعة الشموع المعطرة والفتائل الخشبية (المستوى المتقدم)",
      slug: "azai-pro-candle-making",
      description:
        "برنامج تدريبي متكامل يشرح صهر شمع الصويا والنحل الطبيعي، حساب النسب العطرية بدقة، وتفادي عيوب الصب مع إطلاق خط إنتاج تجاري متكامل.",
      thumbnail: "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80",
      price: 290,
      isPublished: true,
      isFeatured: true,
      level: "ADVANCED",
      accessDurationType: "LIFETIME",
      templateId: defaultTemplate.id,
      accreditationBadgeEnabled: true,
      accreditationTitle: "شهادة اعتماد مهني من شركة AZAI",
      completionCriteriaJson: JSON.stringify({
        require100PercentLessons: true,
        requireSurveyCompletion: false,
        minWatchTimePercent: 80,
      }),
      modules: [
        {
          id: "seed-mod-candles-1",
          title: "الوحدة الأولى: كيمياء الشمع والزيوت العطرية",
          description: "تصنيف أنواع الشمع النباتي والطبيعي ونقاط الانصهار والحمولات العطرية.",
          sortOrder: 1,
          lessons: [
            {
              id: "seed-les-candles-1-1",
              title: "الدرس 1: مقدمة في أنواع الشمع الطبيعي ونسب المزج",
              description: "تحليل عملي للفرق بين شمع الصويا وجوز الهند وشمع النحل.",
              durationSeconds: 540,
              sortOrder: 1,
              isPreview: true,
              videoProvider: "BUNNY_STREAM",
              videoId: "azai-candle-01",
              mediaAssetId: "seed-media-candle-01",
            },
            {
              id: "seed-les-candles-1-2",
              title: "الدرس 2: حساب النسبة العطرية المثالية وحرارة الصب",
              description: "تطبيق المعادلات الدقيقة لاختيار الفتيل ومعدل فوحان العطر.",
              durationSeconds: 780,
              sortOrder: 2,
              isPreview: false,
              videoProvider: "BUNNY_STREAM",
              videoId: "azai-candle-02",
              mediaAssetId: "seed-media-candle-02",
            },
          ],
        },
        {
          id: "seed-mod-candles-2",
          title: "الوحدة الثانية: معالجة العيوب والتجهيز التجاري",
          description: "اختبارات الاحتراق، التغليف الآمن، وتسعير الشموع للسوق.",
          sortOrder: 2,
          lessons: [
            {
              id: "seed-les-candles-2-1",
              title: "الدرس 3: معايرة الفتائل الخشبية واختبار لهب الاشتعال",
              description: "مراقبة ثبات اللهب وتفادي الدخان الأسود وضمان احتراق متوازن.",
              durationSeconds: 690,
              sortOrder: 1,
              isPreview: false,
              videoProvider: "BUNNY_STREAM",
              videoId: "azai-candle-03",
              mediaAssetId: "seed-media-candle-02",
            },
          ],
        },
      ],
    },
    {
      id: "seed-course-terrazzo",
      title: "دبلوم صب وتشكيل منتجات التيرازو وقوالب السيليكون",
      slug: "azai-terrazzo-craft-diploma",
      description:
        "دورة تطبيقية لإتقان خلط بودرة التيرازو عالية الصلابة، دمج كسر الرخام الملون، الصنفرة المائية الاحترافية، والعزل الكامل ضد السوائل.",
      thumbnail: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
      price: 360,
      isPublished: true,
      isFeatured: true,
      level: "INTERMEDIATE",
      accessDurationType: "LIFETIME",
      templateId: defaultTemplate.id,
      accreditationBadgeEnabled: true,
      accreditationTitle: "دبلوم الحرف الديكورية المعتمد — AZAI",
      completionCriteriaJson: JSON.stringify({
        require100PercentLessons: true,
        requireSurveyCompletion: false,
        minWatchTimePercent: 80,
      }),
      modules: [
        {
          id: "seed-mod-terrazzo-1",
          title: "الوحدة الأولى: تجهيز الخلطة الأساسية وحساب الألوان",
          description: "موازنة نسب البودرة والماء والصبغات المعدنية للوصول لأعلى صلابة.",
          sortOrder: 1,
          lessons: [
            {
              id: "seed-les-terrazzo-1-1",
              title: "الدرس 1: نظرة شاملة على أدوات وقوالب صب التيرازو",
              description: "التعرف على الموازين، الخفاقات، وقوالب السيليكون المناسبة.",
              durationSeconds: 620,
              sortOrder: 1,
              isPreview: true,
              videoProvider: "BUNNY_STREAM",
              videoId: "azai-terrazzo-01",
              mediaAssetId: "seed-media-terrazzo-01",
            },
            {
              id: "seed-les-terrazzo-1-2",
              title: "الدرس 2: تقنيات الصقل والتنعيم بالصنفرة المائية والعزل",
              description: "إبراز حبيبات الرخام الملونة وحماية السطح بطبقة عازلة غير لامعة.",
              durationSeconds: 960,
              sortOrder: 2,
              isPreview: false,
              videoProvider: "BUNNY_STREAM",
              videoId: "azai-terrazzo-02",
              mediaAssetId: "seed-media-terrazzo-02",
            },
          ],
        },
      ],
    },
    {
      id: "seed-course-marketing",
      title: "التسويق الرقمي وإدارة الحملات الممولة للمشاريع الناشئة",
      slug: "azai-digital-marketing-pro",
      description:
        "منهج عملي يربط صناعة المحتوى البصري والريلز بإدارة الحملات الإعلانية الممولة وتحليل العائد على الإنفاق الإعلاني.",
      thumbnail: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=800&q=80",
      price: 320,
      isPublished: true,
      isFeatured: false,
      level: "BEGINNER",
      accessDurationType: "YEAR_1",
      accessDurationDays: 365,
      templateId: executiveTemplate.id,
      accreditationBadgeEnabled: true,
      accreditationTitle: "برنامج النمو التسويقي — AZAI",
      completionCriteriaJson: JSON.stringify({
        require100PercentLessons: true,
        requireSurveyCompletion: false,
        minWatchTimePercent: 75,
      }),
      modules: [
        {
          id: "seed-mod-mkt-1",
          title: "الوحدة الأولى: استراتيجية المحتوى والإعلانات الممولة",
          description: "تحويل الجمهور المتفاعل إلى عملاء فعليين عبر خطط نشر أسبوعية.",
          sortOrder: 1,
          lessons: [
            {
              id: "seed-les-mkt-1-1",
              title: "الدرس 1: بناء قمع المبيعات وجدولة المحتوى الشهرية",
              description: "توزيع المنشورات والريلز والحملات المدفوعة حسب أهداف المبيعات.",
              durationSeconds: 840,
              sortOrder: 1,
              isPreview: true,
              videoProvider: "BUNNY_STREAM",
              videoId: "azai-mkt-01",
              mediaAssetId: "seed-media-mkt-01",
            },
          ],
        },
      ],
    },
  ];

  const courses: any[] = [];
  const lessonsByCourseSlug: Record<string, any[]> = {};

  for (const cSpec of coursesSpec) {
    assertArabicQuality(cSpec.title, `Course(${cSpec.slug}).title`);
    assertArabicQuality(cSpec.description, `Course(${cSpec.slug}).description`);

    const course = await prisma.course.upsert({
      where: { slug: cSpec.slug },
      update: {
        title: cSpec.title,
        description: cSpec.description,
        thumbnail: cSpec.thumbnail,
        price: cSpec.price,
        isPublished: cSpec.isPublished,
        isFeatured: cSpec.isFeatured,
        level: cSpec.level,
        accessDurationType: cSpec.accessDurationType,
        accessDurationDays: cSpec.accessDurationDays ?? null,
        instructorId,
        isCertificateEnabled: true,
        certificateTemplateId: cSpec.templateId,
        accreditationBadgeEnabled: cSpec.accreditationBadgeEnabled,
        accreditationTitle: cSpec.accreditationTitle,
        completionCriteriaJson: cSpec.completionCriteriaJson,
      },
      create: {
        id: cSpec.id,
        title: cSpec.title,
        slug: cSpec.slug,
        description: cSpec.description,
        thumbnail: cSpec.thumbnail,
        price: cSpec.price,
        isPublished: cSpec.isPublished,
        isFeatured: cSpec.isFeatured,
        level: cSpec.level,
        accessDurationType: cSpec.accessDurationType,
        accessDurationDays: cSpec.accessDurationDays ?? null,
        instructorId,
        isCertificateEnabled: true,
        certificateTemplateId: cSpec.templateId,
        accreditationBadgeEnabled: cSpec.accreditationBadgeEnabled,
        accreditationTitle: cSpec.accreditationTitle,
        completionCriteriaJson: cSpec.completionCriteriaJson,
      },
    });
    courses.push(course);
    lessonsByCourseSlug[cSpec.slug] = [];

    for (const mSpec of cSpec.modules) {
      assertArabicQuality(mSpec.title, `Module(${mSpec.id}).title`);
      const mod = await prisma.module.upsert({
        where: { id: mSpec.id },
        update: {
          courseId: course.id,
          title: mSpec.title,
          description: mSpec.description,
          sortOrder: mSpec.sortOrder,
        },
        create: {
          id: mSpec.id,
          courseId: course.id,
          title: mSpec.title,
          description: mSpec.description,
          sortOrder: mSpec.sortOrder,
        },
      });

      for (const lSpec of mSpec.lessons) {
        assertArabicQuality(lSpec.title, `Lesson(${lSpec.id}).title`);
        const lesson = await prisma.lesson.upsert({
          where: { id: lSpec.id },
          update: {
            moduleId: mod.id,
            title: lSpec.title,
            description: lSpec.description,
            durationSeconds: lSpec.durationSeconds,
            sortOrder: lSpec.sortOrder,
            isPreview: lSpec.isPreview,
            videoProvider: lSpec.videoProvider,
            videoId: lSpec.videoId,
            mediaAssetId: lSpec.mediaAssetId,
          },
          create: {
            id: lSpec.id,
            moduleId: mod.id,
            title: lSpec.title,
            description: lSpec.description,
            durationSeconds: lSpec.durationSeconds,
            sortOrder: lSpec.sortOrder,
            isPreview: lSpec.isPreview,
            videoProvider: lSpec.videoProvider,
            videoId: lSpec.videoId,
            mediaAssetId: lSpec.mediaAssetId,
          },
        });
        lessonsByCourseSlug[cSpec.slug].push(lesson);
      }
    }
  }

  // 4. Learning Tracks
  const track = await prisma.learningTrack.upsert({
    where: { slug: "azai-master-crafts-business-track" },
    update: {
      title: "المسار الشامل لريادة الأعمال الحرفية والتسويق الرقمي",
      description:
        "مسار تدريبي متكامل يأخذ المتدرب من أساسيات صناعة الشموع والتيرازو إلى تسويق المنتجات وإدارة الحملات الإعلانية.",
      estimatedHours: 36,
      level: "INTERMEDIATE",
      isPublished: true,
    },
    create: {
      id: "seed-track-master",
      title: "المسار الشامل لريادة الأعمال الحرفية والتسويق الرقمي",
      slug: "azai-master-crafts-business-track",
      description:
        "مسار تدريبي متكامل يأخذ المتدرب من أساسيات صناعة الشموع والتيرازو إلى تسويق المنتجات وإدارة الحملات الإعلانية.",
      estimatedHours: 36,
      level: "INTERMEDIATE",
      isPublished: true,
    },
  });

  for (let idx = 0; idx < courses.length; idx++) {
    await prisma.learningTrackCourse.upsert({
      where: {
        trackId_courseId: {
          trackId: track.id,
          courseId: courses[idx].id,
        },
      },
      update: { sortOrder: idx + 1 },
      create: {
        trackId: track.id,
        courseId: courses[idx].id,
        sortOrder: idx + 1,
      },
    });
  }

  return {
    defaultTemplate,
    executiveTemplate,
    mediaAssets,
    courses,
    lessonsByCourseSlug,
    tracks: [track],
  };
}
