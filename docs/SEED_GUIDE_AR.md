# دليل منظومة الـ Seed والتدقيق المعماري — شركة AZAI

يوضح هذا المستند البنية المعيارية المحدثة لملفات الزراعة (`prisma/seed`) وطريقة تطابقها مع نموذج البيانات في `prisma/schema.prisma` وقواعد الصلاحيات (RBAC / ReBAC) في خادم Express.

---

## 1. البنية المعيارية لملفات الزراعة

| الملف | المسؤولية |
| --- | --- |
| `prisma/purge.ts` | تنظيف كافة الجداول الـ 49 بترتيب آمن من الجداول الفرعية إلى الرئيسية (`Leaf-to-Root`) دون استخدام `TRUNCATE` أو `DROP TABLE`. |
| `prisma/seed.ts` | المنسق الرئيسي للزراعة؛ يدعم خيار `--purge` للتطوير ويعمل بشكل افتراضي عبر `upsert` القابل للتكرار الآمن. |
| `prisma/seed/data/devAccounts.ts` | مصدر الحقيقة الموحد لحسابات التطوير الـ 7 (`DEV_DEMO_ACCOUNTS`) والعملاء الإضافيين (`ADDITIONAL_CLIENT_SEEDS`). |
| `prisma/seed/utils.ts` | أدوات التواريخ العربية، التشفير عبر `bcryptjs` بتكلفة `SECURITY_CONFIG.BCRYPT_ROUNDS` (12)، وفحص جودة النص العربي `assertArabicQuality`. |
| `prisma/seed/modules/settings.seed.ts` | إعدادات الموقع (`ILS / ₪`، `#fbd700`)، الضرائب (`16%`)، الدفع، البنية التحتية، سياسة الجلسات، تقييم الدورات، ومزودي البث الـ 5 (`VaasProviderConfig`). |
| `prisma/seed/modules/users.seed.ts` | زرع حسابات الأدوار الـ 7 + 6 عملاء مع التفعيل المسبق في بيئة التطوير (`isApproved`, `isEmailVerified`, `accountStatus: ACTIVE`). |
| `prisma/seed/modules/store.seed.ts` | زرع 11 تصنيفاً (5 رئيسية + 6 فرعية)، 10 منتجات برموز `AZAI-*` بالشيكل، و4 أعمال معرض منشورة. |
| `prisma/seed/modules/lms.seed.ts` | زرع قوالب الشهادات (2)، أصول الوسائط (6)، الدورات والوحدات والدروس (3 دورات، 4 وحدات، 6 دروس)، ومسار تعليمي متكامل (1). |
| `prisma/seed/modules/commerceAndLmsActivity.seed.ts` | زرع الكوبونات والربط المستهدف (4)، الطلبات وسجل حالاتها (7)، التسجيلات وتقدم الدروس والاختبارات والشهادات (5 تسجيلات، شهادة واحدة)، الاستبيانات، الرسائل، والإشعارات. |
| `prisma/seed/modules/operationsAndHr.seed.ts` | زرع العملاء المدارين (`ManagedClient` 4)، المحتوى الإبداعي (`CustomerContent` 8)، الحملات الإعلانية (`AdCampaign` 3)، التقارير اليومية (4)، الموظفين والرواتب والحضور والإنجازات (HR). |
| `prisma/seedEmployees.ts` | نقطة تشغيل مستقلة لإعادة زرع قسم الموارد البشرية فقط عبر `seedEmployeesOnly()`. |

---

## 2. نموذج عزل العملاء بالصلاحيات (ReBAC Scope)

تم تصميم العملاء المدارين (`ManagedClient`) بحيث يغطون اختبار الوصول الإيجابي والسلبي لجميع الأدوار التشغيلية:

- **`seed-mc-01` (متجر زهرة القدس للهدايا):** معيّن عليه جميع المختصين الأربعة (`DESIGNER`, `VIDEO_EDITOR`, `CONTENT_WRITER`, `ADS_SPECIALIST`) ومربوط بالعميل `client@azai.com` عبر `clientUserId`.
- **`seed-mc-02` (عيادات الشفاء التخصصية):** معيّن عليه `DESIGNER` و `CONTENT_WRITER` فقط (محجوب عن `VIDEO_EDITOR` و `ADS_SPECIALIST`).
- **`seed-mc-03` (مطعم وكافيه الياسمين):** معيّن عليه `VIDEO_EDITOR` و `ADS_SPECIALIST` فقط (محجوب عن `DESIGNER` و `CONTENT_WRITER`).
- **`seed-mc-04` (مركز الريادة للتدريب المهني):** عميل متوقف دون تعيين أي مختص (`SUPER_ADMIN` و `ADMIN` فقط يمكنهما الوصول إليه).

---

## 3. الحماية من أخطاء الإنتاج وتسريب البيانات

1. **`client/pages/auth/Login.tsx`**: تم حذف أي تعبئة تلقائية لكلمات المرور أو البريد الإلكتروني الافتراضي. يتم تحميل `DevDemoAccounts.tsx` حصراً عبر `import.meta.env.DEV ? React.lazy(...) : null` بحيث يستبعده Vite بالكامل من حزمة الإنتاج (`dist/assets`).
2. **`server/services/bootstrapUsers.ts`**: يتوقف تلقائياً في بيئة الإنتاج (`NODE_ENV === "production"`) ما لم يُفعّل المتغير الصريح `ENABLE_DEMO_BOOTSTRAP="true"`.
3. **الجداول المستثناة عمداً (تبدأ بـ 0 صفوف)**: الجلسات النشطة وسجلات المراقبة والتدقيق (`Session`, `AuditLog`, `ProductAuditLog`, `ActivePlaybackSession`, `StreamAuditLog`, `VaasWebhookLog`, `AnalyticsEvent`) تبقى فارغة ليتم توليدها عضوياً أثناء التفاعل الفعلي مع النظام.

---

## 4. أوامر التحقق والاختبار

```bash
# 1. تشغيل حزمة التحقق الشاملة لبيانات الزراعة وعزل ReBAC
npm run test:seed

# 2. التحقق من دقة الحسابات المالية وعملة الشيكل
npx tsx shared/__tests__/currency.test.ts

# 3. التحقق من Metadata المسارات
npx tsx shared/__tests__/routeMetadata.test.ts

# 4. فحص الأنواع وبناء الإنتاج
npm run lint
npm run build
```
