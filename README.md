# شركة AZAI

منصة متكاملة للتجارة الإلكترونية، إدارة العملاء والمحتوى التسويقي والحملات الإعلانية، نظام التعلم الإلكتروني (LMS) والشهادات المعتمدة، وشؤون الموظفين والرواتب (HR)، مبنية بتقنيات **Express + Prisma + MySQL 8 + React 19 + Vite + TypeScript**.

---

## إدارة وتطهير وزراعة قاعدة البيانات (Database Purge & Seed)

تمت إعادة بناء منظومة الـ Seed بالكامل بصيغة معيارية باللغة العربية ومتوافقة 100% مع `prisma/schema.prisma` وسلوك الخادم الفعلي:

| الأمر | الوظيفة |
| --- | --- |
| `npx tsx prisma/purge.ts` | تطهير وتنظيف كافة جداول قاعدة البيانات الـ 49 بترتيب آمن يحترم القيود المرجعية (FK) مع إبقاء البنية والفهارس. |
| `npx tsx prisma/seed.ts` | تشغيل الزراعة الآمنة المتكررة (`Idempotent Upsert`) دون مسح البيانات القائمة. |
| `npx tsx prisma/seed.ts --purge` | تطهير قاعدة البيانات بالكامل ثم إعادة زرعها بالبيانات العربية المعتمدة (للتطوير فقط). |
| `npx tsx prisma/seedEmployees.ts` | زرع بيانات الموظفين والرواتب والحضور والإنجازات اليومية بشكل مستقل وآمن. |
| `npm run test:seed` | تشغيل حزمة التحقق الآلية الشاملة للبيانات، الصلاحيات (RBAC/ReBAC)، التشفير، وعزل الإنتاج. |

---

## حسابات التطوير التجريبية (Dev Only)

> **تنبيه أمني:** هذه الحسابات مخصصة لبيئة التطوير والاختبار فقط (`NODE_ENV !== "production"`). أزرار التعبئة السريعة في `/login` معزولة خلف `import.meta.env.DEV` ولا تدخل نهائياً في حزمة الإنتاج (`dist/assets`).

| الدور (`UserRole`) | البريد الإلكتروني | اسم الدخول المختصر | كلمة المرور التجريبية |
| --- | --- | --- | --- |
| `SUPER_ADMIN` | `admin@azai.com` | `admin` | `Password123!` |
| `ADMIN` | `manager@azai.com` | `manager` | `Password123!` |
| `DESIGNER` | `designer@azai.com` | `designer` | `Password123!` |
| `VIDEO_EDITOR` | `editor@azai.com` | `editor` | `Password123!` |
| `CONTENT_WRITER` | `writer@azai.com` | `writer` | `Password123!` |
| `ADS_SPECIALIST` | `ads@azai.com` | `ads` | `Password123!` |
| `CLIENT` | `client@azai.com` | `client` | `Password123!` |

راجع [دليل منظومة الـ Seed والتدقيق المعماري](./docs/SEED_GUIDE_AR.md) للتفاصيل الكاملة حول مصفوفة الصلاحيات والعلاقات والجداول المستثناة.