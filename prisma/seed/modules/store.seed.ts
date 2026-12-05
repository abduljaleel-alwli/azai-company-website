import { prisma, assertArabicQuality } from "../utils.js";

export interface SeededStoreContext {
  rootCategories: any[];
  subCategories: any[];
  products: any[];
  portfolios: any[];
}

const ROOT_CATEGORIES = [
  {
    name: "منتجات وقوالب التيرازو",
    description: "قوالب سيليكون احترافية، بودرة تيرازو فائقة الصلابة، صبغات مائية، وأطقم صب متكاملة.",
    image: "fa-solid fa-shapes",
    sortOrder: 1,
  },
  {
    name: "الشموع المعطرة ومستلزماتها",
    description: "شموع الصويا والنحل الطبيعي، زيوت عطرية مركزة، وفتائل خشبية وقطنية عالية الثبات.",
    image: "fa-solid fa-fire-flame-curved",
    sortOrder: 2,
  },
  {
    name: "الكتب والدلائل التعليمية",
    description: "إصدارات ومراجع عملية شاملة لتعلم صب التيرازو وصناعة الشموع وإطلاق المشاريع الحرفية.",
    image: "fa-solid fa-book-open",
    sortOrder: 3,
  },
  {
    name: "أدوات ومعدات التشكيل",
    description: "أدوات القياس والموازين الرقمية الدقيقة وأدوات الصقل والتلميع المائي.",
    image: "fa-solid fa-screwdriver-wrench",
    sortOrder: 4,
  },
  {
    name: "الدورات والورش التدريبية",
    description: "برامج تدريبية معتمدة وورش عمل تطبيقية لتطوير المهارات الحرفية والتسويقية.",
    image: "fa-solid fa-graduation-cap",
    sortOrder: 5,
  },
];

const PRODUCTS_DATA = [
  {
    sku: "AZAI-TRZ-001",
    name: "طقم صب التيرازو الشامل للمبتدئين",
    description:
      "طقم متكامل يحتوي على 3 كجم بودرة تيرازو فائقة الصلابة، 3 قوالب سيليكون متنوعة، 4 صبغات مائية مركزة، ومادة عزل ضد السوائل مع كتيب إرشادات عملي.",
    rootCategoryName: "منتجات وقوالب التيرازو",
    stock: 42,
    cost: 125,
    price: 280,
    image: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
    isFeatured: true,
    isOffer: true,
    isFeaturedOffer: true,
    offerPrice: 235,
  },
  {
    sku: "AZAI-TRZ-002",
    name: "قالب سيليكون تيرازو — صينية تقديم دائرية 30 سم",
    description:
      "قالب سيليكون مرن ومقاوم للتمزق مخصص لصب الصواني الدائرية وحوامل الديكور المنزلي بسطح أملس وسهل الفك.",
    rootCategoryName: "منتجات وقوالب التيرازو",
    stock: 65,
    cost: 38,
    price: 85,
    image: "https://images.unsplash.com/photo-1590736704728-f4730bb30770?auto=format&fit=crop&w=800&q=80",
    isFeatured: false,
    isOffer: false,
    isFeaturedOffer: false,
    offerPrice: null,
  },
  {
    sku: "AZAI-TRZ-003",
    name: "بودرة تيرازو فائقة الصلابة والسلاسة — 5 كجم",
    description:
      "خليط بودرة تيرازو معدني عالي الكثافة مصمم للصب الدقيق الخالي من الفقاعات لصناعة التحف والأواني الديكورية.",
    rootCategoryName: "منتجات وقوالب التيرازو",
    stock: 80,
    cost: 54,
    price: 120,
    image: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=800&q=80",
    isFeatured: true,
    isOffer: false,
    isFeaturedOffer: false,
    offerPrice: null,
  },
  {
    sku: "AZAI-TRZ-004",
    name: "مجموعة صبغات مائية مركزة للتيرازو (8 ألوان)",
    description:
      "ثمانية ألوان معدنية مركزة تمنح ثباتاً لونياً ممتازاً داخل خلطات التيرازو والجبس دون التأثير على زمن الجفاف أو الصلابة.",
    rootCategoryName: "منتجات وقوالب التيرازو",
    stock: 55,
    cost: 40,
    price: 95,
    image: "https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=800&q=80",
    isFeatured: false,
    isOffer: true,
    isFeaturedOffer: false,
    offerPrice: 75,
  },
  {
    sku: "AZAI-CND-001",
    name: "شمعة صويا معطرة برائحة اللافندر والمسك الأبيض",
    description:
      "شمعة مصبوبة يدوياً من شمع الصويا الطبيعي 100% مع فتيلة خشبية هادئة تدوم حتى 45 ساعة اشتعال نظيف.",
    rootCategoryName: "الشموع المعطرة ومستلزماتها",
    stock: 48,
    cost: 36,
    price: 90,
    image: "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80",
    isFeatured: true,
    isOffer: true,
    isFeaturedOffer: true,
    offerPrice: 72,
  },
  {
    sku: "AZAI-CND-002",
    name: "رقائق شمع الصويا الطبيعي النقي — 1 كجم",
    description:
      "رقائق شمع صويا نباتي خالٍ من البارافين، يتميز بانصهار متجانس وقدرة عالية على حمل الزيوت العطرية.",
    rootCategoryName: "الشموع المعطرة ومستلزماتها",
    stock: 110,
    cost: 22,
    price: 55,
    image: "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80",
    isFeatured: false,
    isOffer: false,
    isFeaturedOffer: false,
    offerPrice: null,
  },
  {
    sku: "AZAI-CND-003",
    name: "مجموعة الزيوت العطرية الفاخرة للشموع (عود، فانيليا، ورد جوري)",
    description:
      "ثلاث عبوات زجاجية معتمة من الزيوت العطرية المركزة الآمنة للاشتعال والمعتمدة لصناعة الشموع الفاخرة.",
    rootCategoryName: "الشموع المعطرة ومستلزماتها",
    stock: 60,
    cost: 46,
    price: 110,
    image: "https://images.unsplash.com/photo-1615397349754-cfa2066a298e?auto=format&fit=crop&w=800&q=80",
    isFeatured: true,
    isOffer: true,
    isFeaturedOffer: true,
    offerPrice: 88,
  },
  {
    sku: "AZAI-BOK-001",
    name: "كتاب: دليل الاحتراف الشامل في صناعة الشموع الطبيعية",
    description:
      "مرجع عربي مطبوع يغطي أنواع الشموع النباتية، حساب النسب العطرية، درجات الحرارة القياسية، ومعالجة عيوب الصب.",
    rootCategoryName: "الكتب والدلائل التعليمية",
    stock: 35,
    cost: 34,
    price: 85,
    image: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80",
    isFeatured: true,
    isOffer: false,
    isFeaturedOffer: false,
    offerPrice: null,
  },
  {
    sku: "AZAI-BOK-002",
    name: "كتاب: فن التيرازو الحديث — تقنيات الصب والتلوين والعزل",
    description:
      "دليل مصور يشرح مراحل تحضير القوالب، دمج الرخام الملون، الصنفرة المائية، وتسعير المنتجات الحرفية للسوق المحلي.",
    rootCategoryName: "الكتب والدلائل التعليمية",
    stock: 40,
    cost: 38,
    price: 95,
    image: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80",
    isFeatured: true,
    isOffer: true,
    isFeaturedOffer: false,
    offerPrice: 75,
  },
  {
    sku: "AZAI-TLS-001",
    name: "ميزان حرارة رقمي بالأشعة تحت الحمراء وميزان دقيق 0.1 جم",
    description:
      "أداة قياس مزدوجة الدقة لضبط درجات انصهار الشمع وصب العطور في الدرجة المثالية دون تلامس مباشر.",
    rootCategoryName: "أدوات ومعدات التشكيل",
    stock: 28,
    cost: 48,
    price: 115,
    image: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80",
    isFeatured: false,
    isOffer: true,
    isFeaturedOffer: false,
    offerPrice: 89,
  },
];

const PORTFOLIOS_DATA = [
  {
    id: "seed-portfolio-01",
    title: "تنفيذ وتوريد تشكيلة ديكورات تيرازو لفندق الأقواس — القدس",
    description:
      "تصميم وإنتاج 220 قطعة ديكورية وصوانٍ فندقية من التيرازو المعزول بلمسات معمارية تراثية مستوحاة من حجر القدس.",
    image: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
    images: JSON.stringify([
      "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=800&q=80",
    ]),
    status: "PUBLISHED",
    category: "منتجات التيرازو",
    clientName: "فندق الأقواس السياحي",
    completionDate: "2026-02-15",
    projectDuration: "4 أسابيع",
    displayOrder: 1,
  },
  {
    id: "seed-portfolio-02",
    title: "ورشة العمل التفاعلية لصناعة الشموع الطبيعية — رام الله",
    description:
      "تدريب أكثر من 150 رائدة أعمال ومتدرباً على أسرار دمج شمع الصويا بالزيوت العطرية وتصميم التغليف التجاري.",
    image: "https://images.unsplash.com/photo-1517686469429-8bdb88b9f907?auto=format&fit=crop&w=800&q=80",
    images: JSON.stringify([
      "https://images.unsplash.com/photo-1517686469429-8bdb88b9f907?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80",
    ]),
    status: "PUBLISHED",
    category: "التدريب وورش العمل",
    clientName: "مركز إبداع الشبابي - رام الله",
    completionDate: "2026-03-20",
    projectDuration: "3 أيام تدريبية",
    displayOrder: 2,
  },
  {
    id: "seed-portfolio-03",
    title: "إطلاق كتاب دليل صناعة الشموع في معرض فلسطين الدولي للكتاب",
    description:
      "إطلاق وتوقيع الإصدار التعليمي الأول من شركة AZAI وتوفيره للمهتمين بالمشاريع الحرفية الصغيرة والمتوسطة.",
    image: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80",
    images: JSON.stringify([
      "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80",
    ]),
    status: "PUBLISHED",
    category: "الإصدارات التعليمية",
    clientName: "جناح AZAI الثقافي",
    completionDate: "2026-04-10",
    projectDuration: "أسبوعان",
    displayOrder: 3,
  },
  {
    id: "seed-portfolio-04",
    title: "حملة إطلاق الهوية البصرية والمحتوى الرقمي لمتجر زهرة القدس",
    description:
      "بناء الهوية البصرية المتكاملة وتصوير 12 تصميماً و4 مقاطع ريلز ترويجية حققت نمواً في الطلبات بنسبة 140%.",
    image: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=800&q=80",
    images: JSON.stringify([
      "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=800&q=80",
    ]),
    status: "PUBLISHED",
    category: "التسويق والإنتاج الإبداعي",
    clientName: "متجر زهرة القدس للهدايا",
    completionDate: "2026-05-01",
    projectDuration: "شهر واحد",
    displayOrder: 4,
  },
];

export async function seedStore(): Promise<SeededStoreContext> {
  const rootMap = new Map<string, any>();
  const rootCategories: any[] = [];

  for (const cat of ROOT_CATEGORIES) {
    assertArabicQuality(cat.name, "Category.name");
    assertArabicQuality(cat.description, "Category.description");

    const record = await prisma.category.upsert({
      where: { name: cat.name },
      update: {
        description: cat.description,
        image: cat.image,
        sortOrder: cat.sortOrder,
        isActive: true,
        parentId: null,
      },
      create: {
        name: cat.name,
        description: cat.description,
        image: cat.image,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    rootMap.set(cat.name, record);
    rootCategories.push(record);
  }

  const subCatDefinitions = [
    { name: "قوالب سيليكون للتيرازو", parentName: "منتجات وقوالب التيرازو", image: "fa-solid fa-shapes", sortOrder: 1 },
    { name: "أطقم صب التيرازو للمبتدئين", parentName: "منتجات وقوالب التيرازو", image: "fa-solid fa-boxes-stacked", sortOrder: 2 },
    { name: "شموع الصويا والنحل الطبيعي", parentName: "الشموع المعطرة ومستلزماتها", image: "fa-solid fa-fire", sortOrder: 1 },
    { name: "زيوت عطرية وفتائل", parentName: "الشموع المعطرة ومستلزماتها", image: "fa-solid fa-droplet", sortOrder: 2 },
    { name: "كتب احتراف الشموع والتيرازو", parentName: "الكتب والدلائل التعليمية", image: "fa-solid fa-book", sortOrder: 1 },
    { name: "دورات وورش عمل أونلاين", parentName: "الدورات والورش التدريبية", image: "fa-solid fa-chalkboard-user", sortOrder: 1 },
  ];

  const subCategories: any[] = [];
  for (const sub of subCatDefinitions) {
    assertArabicQuality(sub.name, "SubCategory.name");
    const parent = rootMap.get(sub.parentName);
    const record = await prisma.category.upsert({
      where: { name: sub.name },
      update: {
        parentId: parent.id,
        description: `تصنيف فرعي متخصص ضمن ${sub.parentName}`,
        image: sub.image,
        sortOrder: sub.sortOrder,
        isActive: true,
      },
      create: {
        name: sub.name,
        parentId: parent.id,
        description: `تصنيف فرعي متخصص ضمن ${sub.parentName}`,
        image: sub.image,
        sortOrder: sub.sortOrder,
        isActive: true,
      },
    });
    subCategories.push(record);
  }

  const products: any[] = [];
  for (const item of PRODUCTS_DATA) {
    assertArabicQuality(item.name, `Product(${item.sku}).name`);
    assertArabicQuality(item.description, `Product(${item.sku}).description`);
    const cat = rootMap.get(item.rootCategoryName);
    const record = await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        description: item.description,
        categoryId: cat.id,
        stock: item.stock,
        cost: item.cost,
        price: item.price,
        image: item.image,
        isFeatured: item.isFeatured,
        isOffer: item.isOffer,
        isFeaturedOffer: item.isFeaturedOffer,
        offerPrice: item.offerPrice,
        isArchived: false,
      },
      create: {
        sku: item.sku,
        name: item.name,
        description: item.description,
        categoryId: cat.id,
        stock: item.stock,
        cost: item.cost,
        price: item.price,
        image: item.image,
        isFeatured: item.isFeatured,
        isOffer: item.isOffer,
        isFeaturedOffer: item.isFeaturedOffer,
        offerPrice: item.offerPrice,
        isArchived: false,
      },
    });
    products.push(record);
  }

  const portfolios: any[] = [];
  for (const port of PORTFOLIOS_DATA) {
    assertArabicQuality(port.title, `Portfolio(${port.id}).title`);
    assertArabicQuality(port.description, `Portfolio(${port.id}).description`);
    const record = await prisma.portfolio.upsert({
      where: { id: port.id },
      update: {
        title: port.title,
        description: port.description,
        image: port.image,
        images: port.images,
        status: port.status,
        category: port.category,
        clientName: port.clientName,
        completionDate: port.completionDate,
        projectDuration: port.projectDuration,
        displayOrder: port.displayOrder,
      },
      create: port,
    });
    portfolios.push(record);
  }

  return { rootCategories, subCategories, products, portfolios };
}
