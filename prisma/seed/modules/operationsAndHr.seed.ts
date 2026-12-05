import { prisma, daysOffsetDate, toDateString, ARABIC_DAYS, ARABIC_MONTHS, assertArabicQuality } from "../utils.js";
import { serializePackageDetails } from "../../../server/routes/admin/customerContent.routes.js";
import { SeededUsersContext } from "./users.seed.js";

const EMPLOYEES_DATA = [
  {
    id: "seed-emp-01",
    fullName: "ليلى حسن منصور",
    nationalId: "401234561",
    phone: "0599000006",
    contractDate: new Date("2024-02-01T12:00:00.000Z"),
    jobTitle: "مديرة العمليات والإشراف الإداري",
    department: "الإدارة والعمليات",
    monthlySalary: 6800.0,
    status: "ACTIVE",
    email: "manager@azai.com",
    address: "رام الله والبيرة — حي الماصيون",
    bankName: "بنك فلسطين",
    bankAccountNumber: "0450-1122334-001",
    iban: "PS92PALS045000001122334001001",
    notes: "تشرف على توزيع باقات العملاء ومتابعة تقارير الأداء اليومية للفريق.",
  },
  {
    id: "seed-emp-02",
    fullName: "سلمى خالد أبو عيشة",
    nationalId: "402345672",
    phone: "0599000002",
    contractDate: new Date("2024-04-15T12:00:00.000Z"),
    jobTitle: "مصممة جرافيك والهوية البصرية",
    department: "التصميم الإبداعي",
    monthlySalary: 4600.0,
    status: "ACTIVE",
    email: "designer@azai.com",
    address: "رام الله والبيرة — شارع الإرسال",
    bankName: "البنك العربي",
    bankAccountNumber: "0110-5544332-002",
    iban: "PS61ARAB011000005544332002001",
    notes: "مسؤولة عن تصاميم الهوية البصرية ومنشورات منصات التواصل لعملاء AZAI.",
  },
  {
    id: "seed-emp-03",
    fullName: "طارق محمود الشوا",
    nationalId: "403456783",
    phone: "0599000003",
    contractDate: new Date("2024-06-01T12:00:00.000Z"),
    jobTitle: "مختص المونتاج والإنتاج المرئي (Reels)",
    department: "الإنتاج المرئي",
    monthlySalary: 4900.0,
    status: "ACTIVE",
    email: "editor@azai.com",
    address: "نابلس — شارع فيصل",
    bankName: "بنك القدس",
    bankAccountNumber: "0220-7788991-003",
    iban: "PS44QUDS022000007788991003001",
    notes: "إنتاج ومونتاج مقاطع الريلز الترويجية وفيديوهات الدورات التعليمية.",
  },
  {
    id: "seed-emp-04",
    fullName: "هديل يوسف البرغوثي",
    nationalId: "404567894",
    phone: "0599000004",
    contractDate: new Date("2024-08-10T12:00:00.000Z"),
    jobTitle: "كاتبة المحتوى الإبداعي والتسويقي",
    department: "صناعة المحتوى",
    monthlySalary: 4200.0,
    status: "ACTIVE",
    email: "writer@azai.com",
    address: "بيت لحم — شارع المهد",
    bankName: "بنك فلسطين",
    bankAccountNumber: "0450-8877665-004",
    iban: "PS78PALS045000008877665004001",
    notes: "صياغة النصوص الإعلانية وسيناريوهات الريلز والكابشن الشهري للعملاء.",
  },
  {
    id: "seed-emp-05",
    fullName: "رامي نضال الخطيب",
    nationalId: "405678905",
    phone: "0599000005",
    contractDate: new Date("2025-01-05T12:00:00.000Z"),
    jobTitle: "مختص الحملات الإعلانية الممولة",
    department: "النمو والإعلانات",
    monthlySalary: 5200.0,
    status: "ACTIVE",
    email: "ads@azai.com",
    address: "الخليل — شارع عين سارة",
    bankName: "البنك الإسلامي الفلسطيني",
    bankAccountNumber: "0330-9911223-005",
    iban: "PS29PIBC033000009911223005001",
    notes: "إدارة ميزانيات الإعلانات الممولة وتحسين تكلفة التحويل على ميتا وتيك توك.",
  },
];

export async function seedEmployeesOnly(): Promise<void> {
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
  const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
  const currentMonthName = ARABIC_MONTHS[currentMonth - 1] || "الشهر الحالي";
  const prevMonthName = ARABIC_MONTHS[prevMonth - 1] || "الشهر السابق";

  for (let idx = 0; idx < EMPLOYEES_DATA.length; idx++) {
    const empData = EMPLOYEES_DATA[idx];
    assertArabicQuality(empData.fullName, `Employee(${empData.nationalId}).fullName`);
    assertArabicQuality(empData.jobTitle, `Employee(${empData.nationalId}).jobTitle`);

    const emp = await prisma.employee.upsert({
      where: { nationalId: empData.nationalId },
      update: {
        fullName: empData.fullName,
        phone: empData.phone,
        contractDate: empData.contractDate,
        jobTitle: empData.jobTitle,
        department: empData.department,
        monthlySalary: empData.monthlySalary,
        status: empData.status,
        email: empData.email,
        address: empData.address,
        bankName: empData.bankName,
        bankAccountNumber: empData.bankAccountNumber,
        iban: empData.iban,
        notes: empData.notes,
      },
      create: empData,
    });

    // Previous month full salary payment
    await prisma.employeePayment.upsert({
      where: { id: `${empData.id}-pay-prev` },
      update: {
        employeeId: emp.id,
        month: prevMonth,
        year: prevYear,
        monthName: `راتب شهر ${prevMonthName} ${prevYear}`,
        baseSalary: empData.monthlySalary,
        amountPaid: empData.monthlySalary,
        bonusAmount: 250.0,
        deductionAmount: 0.0,
        remainingAmount: 0.0,
        paymentDate: daysOffsetDate(-30),
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: `AZAI-PAY-${prevYear}-${String(prevMonth).padStart(2, "0")}-${idx + 1}`,
        status: "PAID",
        notes: "تحويل الراتب الشهري كاملاً بالشيكل شامل حافز الالتزام.",
        recordedBy: "الإدارة المالية — AZAI",
      },
      create: {
        id: `${empData.id}-pay-prev`,
        employeeId: emp.id,
        month: prevMonth,
        year: prevYear,
        monthName: `راتب شهر ${prevMonthName} ${prevYear}`,
        baseSalary: empData.monthlySalary,
        amountPaid: empData.monthlySalary,
        bonusAmount: 250.0,
        deductionAmount: 0.0,
        remainingAmount: 0.0,
        paymentDate: daysOffsetDate(-30),
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: `AZAI-PAY-${prevYear}-${String(prevMonth).padStart(2, "0")}-${idx + 1}`,
        status: "PAID",
        notes: "تحويل الراتب الشهري كاملاً بالشيكل شامل حافز الالتزام.",
        recordedBy: "الإدارة المالية — AZAI",
      },
    });

    // Current month payment (alternate PAID vs PARTIAL deterministically)
    const isFull = idx % 2 === 0;
    const paidAmount = isFull ? empData.monthlySalary : Math.round(empData.monthlySalary * 0.6);
    const remainingAmount = Number((empData.monthlySalary - paidAmount).toFixed(2));

    await prisma.employeePayment.upsert({
      where: { id: `${empData.id}-pay-curr` },
      update: {
        employeeId: emp.id,
        month: currentMonth,
        year: currentYear,
        monthName: `راتب شهر ${currentMonthName} ${currentYear}`,
        baseSalary: empData.monthlySalary,
        amountPaid: paidAmount,
        bonusAmount: 0.0,
        deductionAmount: 0.0,
        remainingAmount,
        paymentDate: daysOffsetDate(-2),
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: `AZAI-PAY-${currentYear}-${String(currentMonth).padStart(2, "0")}-${idx + 1}`,
        status: remainingAmount === 0 ? "PAID" : "PARTIAL",
        notes: remainingAmount === 0 ? "سداد كامل مستحقات الشهر الحالي." : "دفعة أولى تحت التسوية في نهاية الشهر.",
        recordedBy: "الإدارة المالية — AZAI",
      },
      create: {
        id: `${empData.id}-pay-curr`,
        employeeId: emp.id,
        month: currentMonth,
        year: currentYear,
        monthName: `راتب شهر ${currentMonthName} ${currentYear}`,
        baseSalary: empData.monthlySalary,
        amountPaid: paidAmount,
        bonusAmount: 0.0,
        deductionAmount: 0.0,
        remainingAmount,
        paymentDate: daysOffsetDate(-2),
        paymentMethod: "BANK_TRANSFER",
        referenceNumber: `AZAI-PAY-${currentYear}-${String(currentMonth).padStart(2, "0")}-${idx + 1}`,
        status: remainingAmount === 0 ? "PAID" : "PARTIAL",
        notes: remainingAmount === 0 ? "سداد كامل مستحقات الشهر الحالي." : "دفعة أولى تحت التسوية في نهاية الشهر.",
        recordedBy: "الإدارة المالية — AZAI",
      },
    });

    // Deterministic 10-day recent attendance records (composite unique employeeId_dateString)
    for (let offset = 9; offset >= 0; offset--) {
      const targetDate = daysOffsetDate(-offset);
      const dateString = toDateString(targetDate);
      const dayOfWeek = targetDate.getUTCDay();

      let attStatus: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" = "PRESENT";
      if (dayOfWeek === 5 || dayOfWeek === 6) {
        attStatus = "EXCUSED";
      } else if (offset === 4 && idx === 1) {
        attStatus = "LATE";
      } else if (offset === 6 && idx === 3) {
        attStatus = "ABSENT";
      }

      await prisma.employeeAttendance.upsert({
        where: {
          employeeId_dateString: { employeeId: emp.id, dateString },
        },
        update: {
          date: targetDate,
          status: attStatus,
          checkInTime: attStatus === "PRESENT" ? "08:30" : attStatus === "LATE" ? "09:20" : null,
          checkOutTime: attStatus === "PRESENT" || attStatus === "LATE" ? "16:30" : null,
          notes:
            attStatus === "EXCUSED"
              ? "عطلة نهاية الأسبوع الرسمية"
              : attStatus === "LATE"
                ? "تأخير بعذر مروري مسبق"
                : attStatus === "ABSENT"
                  ? "إجازة طارئة ليوم واحد"
                  : "دوام مكتبي منتظم",
          recordedBy: "نظام المتابعة الإداري",
        },
        create: {
          employeeId: emp.id,
          date: targetDate,
          dateString,
          status: attStatus,
          checkInTime: attStatus === "PRESENT" ? "08:30" : attStatus === "LATE" ? "09:20" : null,
          checkOutTime: attStatus === "PRESENT" || attStatus === "LATE" ? "16:30" : null,
          notes:
            attStatus === "EXCUSED"
              ? "عطلة نهاية الأسبوع الرسمية"
              : attStatus === "LATE"
                ? "تأخير بعذر مروري مسبق"
                : attStatus === "ABSENT"
                  ? "إجازة طارئة ليوم واحد"
                  : "دوام مكتبي منتظم",
          recordedBy: "نظام المتابعة الإداري",
        },
      });
    }

    // 2 deterministic achievements per employee
    const achDate1 = daysOffsetDate(-1);
    const achDate2 = daysOffsetDate(-3);

    await prisma.employeeAchievement.upsert({
      where: { id: `${empData.id}-ach-1` },
      update: {
        employeeId: emp.id,
        date: achDate1,
        dateString: toDateString(achDate1),
        title: "تسليم مخرجات خطة العمل الأسبوعية ضمن الجدول الزمني",
        description: "إنجاز كافة المهام المسندة بدقة وجودة متوافقة مع معايير شركة AZAI ومراجعتها مع مدير القسم.",
        efficiency: "EXCELLENT",
        rating: 5,
        status: "COMPLETED",
        managerNotes: "أداء مميز والتزام عالٍ بالمواعيد.",
        loggedBy: "الإدارة العليا — AZAI",
      },
      create: {
        id: `${empData.id}-ach-1`,
        employeeId: emp.id,
        date: achDate1,
        dateString: toDateString(achDate1),
        title: "تسليم مخرجات خطة العمل الأسبوعية ضمن الجدول الزمني",
        description: "إنجاز كافة المهام المسندة بدقة وجودة متوافقة مع معايير شركة AZAI ومراجعتها مع مدير القسم.",
        efficiency: "EXCELLENT",
        rating: 5,
        status: "COMPLETED",
        managerNotes: "أداء مميز والتزام عالٍ بالمواعيد.",
        loggedBy: "الإدارة العليا — AZAI",
      },
    });

    await prisma.employeeAchievement.upsert({
      where: { id: `${empData.id}-ach-2` },
      update: {
        employeeId: emp.id,
        date: achDate2,
        dateString: toDateString(achDate2),
        title: "التنسيق المباشر مع العملاء وتحديث ملاحظات الجودة",
        description: "معالجة جميع التعديلات المطلوبة بسرعة استجابة عالية وتوثيق الملاحظات داخل بوابة الإدارة.",
        efficiency: "VERY_GOOD",
        rating: 4,
        status: "REVIEWED",
        managerNotes: "تعاون بناء مع بقية أعضاء الفريق.",
        loggedBy: "ليلى حسن منصور",
      },
      create: {
        id: `${empData.id}-ach-2`,
        employeeId: emp.id,
        date: achDate2,
        dateString: toDateString(achDate2),
        title: "التنسيق المباشر مع العملاء وتحديث ملاحظات الجودة",
        description: "معالجة جميع التعديلات المطلوبة بسرعة استجابة عالية وتوثيق الملاحظات داخل بوابة الإدارة.",
        efficiency: "VERY_GOOD",
        rating: 4,
        status: "REVIEWED",
        managerNotes: "تعاون بناء مع بقية أعضاء الفريق.",
        loggedBy: "ليلى حسن منصور",
      },
    });
  }
}

export async function seedOperationsAndHr(usersCtx: SeededUsersContext): Promise<void> {
  const { byRole, clients } = usersCtx;
  const adminMgr = byRole.ADMIN;
  const designer = byRole.DESIGNER;
  const videoEditor = byRole.VIDEO_EDITOR;
  const contentWriter = byRole.CONTENT_WRITER;
  const adsSpecialist = byRole.ADS_SPECIALIST;
  const primaryClient = clients[0];

  // 1. ManagedClients (strictly structured for RBAC + ReBAC isolation & client /my-schedule matching)
  const managedClientsSpec = [
    {
      id: "seed-mc-01",
      name: "متجر زهرة القدس للورود والهدايا",
      phone: primaryClient.phone || "0599112233",
      service: "الباقة الذهبية المتكاملة للتسويق وإدارة المحتوى",
      paidAmount: 2200.0,
      remainingAmount: 300.0,
      packageBudget: 2500.0,
      adsBudget: 1200.0,
      startDate: daysOffsetDate(-15),
      endDate: daysOffsetDate(45),
      employee: adminMgr.name,
      designer: designer.name,
      designerId: designer.id,
      videoEditor: videoEditor.name,
      videoEditorId: videoEditor.id,
      contentWriter: contentWriter.name,
      contentWriterId: contentWriter.id,
      adsSpecialist: adsSpecialist.name,
      adsSpecialistId: adsSpecialist.id,
      clientUserId: primaryClient.id,
      clientEmail: primaryClient.email,
      status: "جاري",
      notes: serializePackageDetails({
        packageName: "الباقة الذهبية المتكاملة",
        designsCount: 12,
        reelsCount: 4,
        adsCount: 3,
        userNotes: "التركيز على موسم الهدايا والورود الطبيعية مع إبراز طابع الهوية القدسية الدافئ.",
      }),
    },
    {
      id: "seed-mc-02",
      name: "عيادات الشفاء التخصصية — رام الله",
      phone: clients[1].phone || "0599223344",
      service: "باقة التصميم والمحتوى الطبي التوعوي",
      paidAmount: 1800.0,
      remainingAmount: 0.0,
      packageBudget: 1800.0,
      adsBudget: 0.0,
      startDate: daysOffsetDate(-20),
      endDate: daysOffsetDate(40),
      employee: adminMgr.name,
      designer: designer.name,
      designerId: designer.id,
      videoEditor: null,
      videoEditorId: null,
      contentWriter: contentWriter.name,
      contentWriterId: contentWriter.id,
      adsSpecialist: null,
      adsSpecialistId: null,
      clientUserId: clients[1].id,
      clientEmail: clients[1].email,
      status: "مجدد",
      notes: serializePackageDetails({
        packageName: "باقة المحتوى والتصميم الاحترافي",
        designsCount: 10,
        reelsCount: 0,
        adsCount: 0,
        userNotes: "تصاميم توعوية طبية ونصائح يومية باللغة العربية الفصحى المبسطة.",
      }),
    },
    {
      id: "seed-mc-03",
      name: "مطعم ومقهى الياسمين الدمشقي — نابلس",
      phone: clients[2].phone || "0599334455",
      service: "باقة إنتاج الريلز والحملات الإعلانية الممولة",
      paidAmount: 1500.0,
      remainingAmount: 700.0,
      packageBudget: 2200.0,
      adsBudget: 950.0,
      startDate: daysOffsetDate(-10),
      endDate: daysOffsetDate(50),
      employee: adminMgr.name,
      designer: null,
      designerId: null,
      videoEditor: videoEditor.name,
      videoEditorId: videoEditor.id,
      contentWriter: null,
      contentWriterId: null,
      adsSpecialist: adsSpecialist.name,
      adsSpecialistId: adsSpecialist.id,
      clientUserId: clients[2].id,
      clientEmail: clients[2].email,
      status: "جاري",
      notes: serializePackageDetails({
        packageName: "باقة الريلز والنمو الإعلاني",
        designsCount: 0,
        reelsCount: 6,
        adsCount: 2,
        userNotes: "التركيز على وجبات الغداء والعروض العائلية في مدينة نابلس.",
      }),
    },
    {
      id: "seed-mc-04",
      name: "مؤسسة النخبة للتطوير العقاري — الخليل",
      phone: clients[3].phone || "0599445566",
      service: "استشارات استراتيجية وإدارة حسابات (إشراف إداري)",
      paidAmount: 900.0,
      remainingAmount: 0.0,
      packageBudget: 900.0,
      adsBudget: 0.0,
      startDate: daysOffsetDate(-35),
      endDate: daysOffsetDate(-5),
      employee: adminMgr.name,
      designer: null,
      designerId: null,
      videoEditor: null,
      videoEditorId: null,
      contentWriter: null,
      contentWriterId: null,
      adsSpecialist: null,
      adsSpecialistId: null,
      clientUserId: clients[3].id,
      clientEmail: clients[3].email,
      status: "متوقف",
      notes: serializePackageDetails({
        packageName: "باقة الاستشارات الإدارية",
        designsCount: 4,
        reelsCount: 0,
        adsCount: 0,
        userNotes: "حساب عميل متوقف مؤقتاً تحت إشراف الإدارة فقط لاختبار عزل صلاحيات الموظفين.",
      }),
    },
  ];

  for (const mc of managedClientsSpec) {
    assertArabicQuality(mc.name, `ManagedClient(${mc.id}).name`);
    assertArabicQuality(mc.service, `ManagedClient(${mc.id}).service`);
    await prisma.managedClient.upsert({
      where: { id: mc.id },
      update: mc,
      create: mc,
    });
  }

  // 2. CustomerContent (Design, Reel, Ad Campaign tasks distributed cleanly — 1 task/day per client)
  const contentsSpec = [
    {
      id: "seed-cc-01",
      clientId: "seed-mc-01",
      serialNumber: 1,
      contentType: "DESIGN",
      title: "تصميم باقة الورود الملكية — عرض بداية الأسبوع",
      description: "منشور إنستقرام مربع يبرز تنسيقات التوليب والورد الجوري مع كابشن ترحيبي.",
      status: "تم النشر",
      platform: "إنستقرام",
      dimensions: "1080x1080",
      scheduledDate: daysOffsetDate(-5),
      creatorName: designer.name,
      notes: "معتمد من العميل وتم النشر وفق جدول النشر الأسبوعي.",
    },
    {
      id: "seed-cc-02",
      clientId: "seed-mc-01",
      serialNumber: 2,
      contentType: "REEL",
      title: "ريلز كواليس تجهيز وتغليف باقات الهدايا",
      description: "مقطع قصير مدته 25 ثانية بموسيقى هادئة وانتقالات سريعة لخطوات التغليف.",
      status: "معتمد",
      platform: "تيك توك",
      dimensions: "1080x1920",
      scheduledDate: daysOffsetDate(-2),
      creatorName: videoEditor.name,
      notes: "تمت إضافة الترجمة العربية وشعار المتجر.",
    },
    {
      id: "seed-cc-03",
      clientId: "seed-mc-01",
      serialNumber: 3,
      contentType: "DESIGN",
      title: "تصميم كاروسيل نصائح العناية بالورود الطبيعية",
      description: "سلسلة من 4 شرائح تعليمية لزيادة التفاعل وحفظ المنشور.",
      status: "جاهز للمراجعة",
      platform: "إنستقرام",
      dimensions: "1080x1350",
      scheduledDate: daysOffsetDate(1),
      creatorName: designer.name,
      notes: "بانتظار الاعتماد النهائي على النصوص من كاتب المحتوى.",
    },
    {
      id: "seed-cc-04",
      clientId: "seed-mc-01",
      serialNumber: 4,
      contentType: "AD_CAMPAIGN",
      title: "إعلان ممول — باقات المناسبات والتوصيل الفوري في القدس",
      description: "حملة رسائل ومبيعات مباشرة تستهدف الفئة العمرية 22-45 سنة.",
      status: "قيد التنفيذ",
      platform: "فيسبوك وإنستقرام",
      dimensions: "1080x1080",
      scheduledDate: daysOffsetDate(3),
      creatorName: adsSpecialist.name,
      notes: "ربط التصميم مع بكسل المتجر وتتبع التحويلات.",
    },
    {
      id: "seed-cc-05",
      clientId: "seed-mc-02",
      serialNumber: 1,
      contentType: "DESIGN",
      title: "إنفوجرافيك الوقاية والعناية بصحة الأسنان للأطفال",
      description: "تصميم طبي مبسط بألوان هادئة مع شعار عيادات الشفاء.",
      status: "تم النشر",
      platform: "فيسبوك",
      dimensions: "1080x1080",
      scheduledDate: daysOffsetDate(-3),
      creatorName: designer.name,
      notes: "تمت مراجعة النص الطبي من كاتب المحتوى.",
    },
    {
      id: "seed-cc-06",
      clientId: "seed-mc-02",
      serialNumber: 2,
      contentType: "DESIGN",
      title: "منشور التعريف بأطباء قسم الباطنية والأطفال",
      description: "قالب تعريفي رسمي يبرز ساعات الدوام وأرقام الحجز المباشر.",
      status: "قيد التنفيذ",
      platform: "إنستقرام",
      dimensions: "1080x1350",
      scheduledDate: daysOffsetDate(2),
      creatorName: contentWriter.name,
      notes: "تجهيز الكابشن التعريفي وربطه بالتصميم.",
    },
    {
      id: "seed-cc-07",
      clientId: "seed-mc-03",
      serialNumber: 1,
      contentType: "REEL",
      title: "ريلز تجهيز أطباق الغداء العائلية الطازجة",
      description: "تصوير قريب لطريقة التقديم مع مؤثرات صوتية جذابة.",
      status: "معتمد",
      platform: "إنستقرام ريلز",
      dimensions: "1080x1920",
      scheduledDate: daysOffsetDate(-1),
      creatorName: videoEditor.name,
      notes: "جاهز للربط بالحملة الإعلانية المحلية في نابلس.",
    },
    {
      id: "seed-cc-08",
      clientId: "seed-mc-03",
      serialNumber: 2,
      contentType: "AD_CAMPAIGN",
      title: "حملة ممولة لعروض نهاية الأسبوع العائلية",
      description: "حملة وعي ووصول محلي بنطاق 15 كم حول مدينة نابلس.",
      status: "قيد التنفيذ",
      platform: "إنستقرام وتيك توك",
      dimensions: "1080x1920",
      scheduledDate: daysOffsetDate(4),
      creatorName: adsSpecialist.name,
      notes: "تفعيل تتبع النقرات على زر الحجز عبر واتساب.",
    },
  ];

  for (const cc of contentsSpec) {
    assertArabicQuality(cc.title, `CustomerContent(${cc.id}).title`);
    await prisma.customerContent.upsert({
      where: { id: cc.id },
      update: cc,
      create: cc,
    });
  }

  // 3. AdCampaigns (Strictly respecting adsBudget limits)
  const adCampaignsSpec = [
    {
      id: "seed-ad-01",
      clientId: "seed-mc-01",
      serialNumber: 1,
      title: "حملة باقات الورود والمناسبات — القدس ورام الله",
      platform: "إنستقرام وفيسبوك",
      budgetSpent: 450.0,
      startDate: daysOffsetDate(-12),
      endDate: daysOffsetDate(-2),
      status: "مكتمل",
      notes: "حققت الحملة 38 طلباً مباشراً بتكلفة 11.8 شيكل للطلب.",
      createdBy: adsSpecialist.name,
    },
    {
      id: "seed-ad-02",
      clientId: "seed-mc-01",
      serialNumber: 2,
      title: "حملة ريلز تغليف الهدايا الفاخرة — تيك توك",
      platform: "تيك توك",
      budgetSpent: 320.0,
      startDate: daysOffsetDate(-1),
      endDate: daysOffsetDate(14),
      status: "نشط",
      notes: "الرصيد الإجمالي المصروف 770 شيكل من أصل 1200 شيكل.",
      createdBy: adsSpecialist.name,
    },
    {
      id: "seed-ad-03",
      clientId: "seed-mc-03",
      serialNumber: 1,
      title: "حملة عروض وجبات الغداء العائلية — نابلس",
      platform: "ميتا (إنستقرام)",
      budgetSpent: 410.0,
      startDate: daysOffsetDate(-7),
      endDate: daysOffsetDate(7),
      status: "نشط",
      notes: "نتائج تفاعل قوية ومعدل نقر CTR بلغ 3.4%.",
      createdBy: adsSpecialist.name,
    },
  ];

  for (const ad of adCampaignsSpec) {
    assertArabicQuality(ad.title, `AdCampaign(${ad.id}).title`);
    await prisma.adCampaign.upsert({
      where: { id: ad.id },
      update: ad,
      create: ad,
    });
  }

  // 4. StaffDailyReports across all 4 staff operational roles
  const reportsSpec = [
    {
      id: "seed-report-designer-01",
      user: designer,
      offsetDays: -1,
      tasksSummary: "إنجاز تصميم كاروسيل العناية بالورود وإنفوجرافيك عيادات الشفاء ومراجعة تناسق الألوان.",
      completedCount: 4,
      inProgressCount: 2,
      challenges: "بانتظار اعتماد بعض الصور عالية الدقة من العميل.",
      hoursWorked: 8,
      status: "APPROVED",
      managerFeedback: "مجهود ممتاز وجودة بصرية متسقة مع هوية كل عميل.",
    },
    {
      id: "seed-report-editor-01",
      user: videoEditor,
      offsetDays: -1,
      tasksSummary: "مونتاج وتلوين ريلز متجر زهرة القدس وريلز مطعم الياسمين وتصدير نسخ 1080x1920.",
      completedCount: 3,
      inProgressCount: 1,
      challenges: "لا توجد معوقات، تم رفع الملفات على الأرشيف.",
      hoursWorked: 8,
      status: "REVIEWED",
      managerFeedback: "تسليم في الموعد، يرجى رفع النسخة النهائية دون علامة مائية للعميل.",
    },
    {
      id: "seed-report-writer-01",
      user: contentWriter,
      offsetDays: 0,
      tasksSummary: "كتابة 6 نصوص تسويقية لكابشن المنشورات وصياغة سيناريو ريلز تعريفي جديد.",
      completedCount: 5,
      inProgressCount: 2,
      challenges: "الحاجة لمراجعة المصطلحات الطبية لمنشور العيادات.",
      hoursWorked: 7.5,
      status: "SUBMITTED",
      managerFeedback: null,
    },
    {
      id: "seed-report-ads-01",
      user: adsSpecialist,
      offsetDays: 0,
      tasksSummary: "مراقبة ميزانيات الحملات النشطة لمتجر زهرة القدس ومطعم الياسمين وتحديث تقارير العائد.",
      completedCount: 3,
      inProgressCount: 2,
      challenges: "تحديث استهداف المناطق الجغرافية القريبة لخفض تكلفة النقرة.",
      hoursWorked: 8,
      status: "SUBMITTED",
      managerFeedback: null,
    },
  ];

  for (const r of reportsSpec) {
    const reportDate = daysOffsetDate(r.offsetDays);
    const dateString = toDateString(reportDate);
    const dayName = ARABIC_DAYS[reportDate.getUTCDay()] || "اليوم";
    assertArabicQuality(r.tasksSummary, `StaffDailyReport(${r.id}).tasksSummary`);

    await prisma.staffDailyReport.upsert({
      where: { id: r.id },
      update: {
        userId: r.user.id,
        userName: r.user.name,
        userRole: r.user.role,
        userEmail: r.user.email,
        reportDate,
        dateString,
        dayName,
        tasksSummary: r.tasksSummary,
        completedCount: r.completedCount,
        inProgressCount: r.inProgressCount,
        challenges: r.challenges,
        hoursWorked: r.hoursWorked,
        status: r.status,
        managerFeedback: r.managerFeedback,
      },
      create: {
        id: r.id,
        userId: r.user.id,
        userName: r.user.name,
        userRole: r.user.role,
        userEmail: r.user.email,
        reportDate,
        dateString,
        dayName,
        tasksSummary: r.tasksSummary,
        completedCount: r.completedCount,
        inProgressCount: r.inProgressCount,
        challenges: r.challenges,
        hoursWorked: r.hoursWorked,
        status: r.status,
        managerFeedback: r.managerFeedback,
      },
    });
  }

  // 5. Employees, Payroll, Attendance, Achievements
  await seedEmployeesOnly();
}
