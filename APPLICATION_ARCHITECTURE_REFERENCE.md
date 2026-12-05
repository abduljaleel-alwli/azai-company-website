# AZAI Platform — Comprehensive Application Architecture & Technical Reference

> **System Name:** شركة AZAI (`AZAI E-Commerce, LMS/VaaS, Digital Agency Operations & HR Platform`)  
> **Primary Stack:** Express 4 (`^4.21.2`) + Prisma 5 (`^5.22.0`) + MySQL 8 + React 19 (`^19.0.1`) + React Router v7 + SWR v2 + Tailwind CSS v4 + TypeScript (`~5.8.2`) + Vite 6  
> **Audit Scope:** Strictly Read-Only, Full-Codebase Inspection (`client/` 191 files, `server/` 160 files, `prisma/` 11 files / 49 models + 1 enum, `shared/` 8 files, `docs/` 1 file, root configs 8 files, `public/` & `src/` assets)  
> **Primary Language & Direction:** Arabic UI/Copy (`lang="ar"`, `dir="rtl"`) with ILS (`₪`) canonical currency

---

## Evidence Classification Taxonomy

Every architectural claim, pattern, and engineering rule in this document carries one of six standardized evidence tags:

| Tag | Meaning |
| --- | --- |
| **`Established and consistently followed`** | Pattern or rule implemented in shared infrastructure/middleware and adhered to consistently across modules. |
| **`Established but partially followed`** | Pattern or abstraction exists cleanly in core modules, but newer, legacy, or parallel modules bypass or duplicate it. |
| **`Explicitly documented but not enforced`** | Documented in README/guides/comments/flags or schema enums, but not programmatically blocked or wired at runtime. |
| **`Observed architectural pattern`** | Structural convention consistently observable across the codebase without a formal ADRs/lint rule enforcing it. |
| **`Proposed improvement`** | Concrete non-breaking remediation or consolidation derived directly from confirmed audit findings. |
| **`Unverified`** | Runtime behavior, compilation/typecheck pass, or test execution not executed during this strictly read-only audit. |

---

## Table of Contents

1. [Documentation Audit and Update History](#1-documentation-audit-and-update-history)
2. [Architecture Philosophy, Engineering Principles, and Development Standards](#2-architecture-philosophy-engineering-principles-and-development-standards)
3. [Rules for Future Development and AI Coding Agents](#3-rules-for-future-development-and-ai-coding-agents)
4. [High-Level System Architecture & Diagrams](#4-high-level-system-architecture--diagrams)
5. [Runtime, Build Tools, Packaging & Environment Configuration](#5-runtime-build-tools-packaging--environment-configuration)
6. [Frontend Architecture: Bootstrap, Routing, Layouts, SSR & SEO](#6-frontend-architecture-bootstrap-routing-layouts-ssr--seo)
7. [Shared UI Components, Design System & RTL Styling](#7-shared-ui-components-design-system--rtl-styling)
8. [Frontend State Management, Data Fetching, Multi-Layer Caching & Real-Time SSE](#8-frontend-state-management-data-fetching-multi-layer-caching--real-time-sse)
9. [Backend Architecture: Request Lifecycle, Middleware Pipeline & Security Controls](#9-backend-architecture-request-lifecycle-middleware-pipeline--security-controls)
10. [Database Architecture & Complete Prisma Schema Reference](#10-database-architecture--complete-prisma-schema-reference)
11. [E-Commerce Engine: Catalog, Coupons, Tax, Cart, Atomic Checkout & Payment Gateways](#11-e-commerce-engine-catalog-coupons-tax-cart-atomic-checkout--payment-gateways)
12. [LMS & VaaS 2.0 Architecture: Curriculum, Media Assets, Streaming Security, Sessions & Certificates](#12-lms--vaas-20-architecture-curriculum-media-assets-streaming-security-sessions--certificates)
13. [Agency Operations, ReBAC Workspaces, Publishing Scheduling, Ads & HR/Payroll](#13-agency-operations-rebac-workspaces-publishing-scheduling-ads--hrpayroll)
14. [Shared Contracts, Background Workers, Logging, File Safety & Testing](#14-shared-contracts-background-workers-logging-file-safety--testing)
15. [Complete API & Route Inventory](#15-complete-api--route-inventory)
16. [Shared Resource Reuse Matrix & Feature-to-Code Traceability Matrix](#16-shared-resource-reuse-matrix--feature-to-code-traceability-matrix)
17. [Confirmed Architectural Risks, Bugs, Duplications & Technical Debt](#17-confirmed-architectural-risks-bugs-duplications--technical-debt)
18. [Audit Coverage Matrix](#18-audit-coverage-matrix)

---

## 1. Documentation Audit and Update History

| Revision | Date | Scope of Audit | Key Findings & Changes | Verification Status |
| --- | --- | --- | --- | --- |
| **v1.0.0 (Initial Authoritative Baseline)** | 2026-12-05 | Full read-only inspection of `/client`, `/server`, `/prisma`, `/shared`, `/docs`, `/public`, `/src`, and root build/runtime files. | Documented unified Express 4 + Vite 6 SSR-data-injection host, 49 Prisma models, multi-role RBAC/ReBAC (`ManagedClient`), atomic checkout + CyberSource/PayPal/COD flows, VaaS 2.0 HLS/Bunny + Zero-Trust playback sessions, Agency/Scheduling/HR subsystems, plus 20+ confirmed defects/duplications/risks. | Static source inspection complete (`100%` file coverage); runtime test suite, DB execution, and production build are **`Unverified`** (strictly read-only audit). |

---

## 2. Architecture Philosophy, Engineering Principles, and Development Standards

### 2.1 System-Wide Design Philosophy
AZAI is structured as a **single-deployment modular monolith** serving four distinct business verticals from one Express + MySQL + React codebase: (1) an E-Commerce storefront with physical/digital fulfillment, (2) a Learning Management System (LMS) & Video-as-a-Service (VaaS 2.0) streaming platform with digital accreditation certificates, (3) a Digital Marketing Agency CRM/Content Scheduling/Ad Campaign operations hub with strict staff-to-client isolation, and (4) an internal HR & Payroll ledger (`Observed architectural pattern`). Rather than introducing microservices, domain isolation is achieved through URL namespacing (`/api/store`, `/api/payment`, `/api/lms`, `/api/admin/domain/{store,lms,system}`, `/api/client/*`), role-segregated SPA sub-routers (`/admin/*`, `/dashboard/*`, `/editor/*`, `/designer/*`, `/writer/*`, `/ads/*`), and Prisma transactional boundaries (`Observed architectural pattern`).

### 2.2 Layering, Modularity & Boundary Discipline
- **Modern Layered Modules vs. Legacy Fat Routers (`Established but partially followed`):** New LMS domains under `server/modules/lms/{assets,curriculum,entitlements,sessions,vaas}` implement an explicit **Routes -> Controller -> Service -> DAO -> DTO/Prisma** separation (`server/modules/lms/curriculum/curriculum.routes.ts` -> `curriculum.controller.ts` -> `curriculum.service.ts` -> `curriculum.dao.ts`). In contrast, `server/routes/store.ts` (~2,150 lines) and `server/routes/payment.ts` (~1,328 lines) inline SQL/Prisma queries, business logic, DTO shaping, and HTTP status handling directly inside Express route handlers.
- **Controller/Guard Split in Client Portal (`Established and consistently followed`):** `/api/client/account` and `/api/client/orders` isolate route guards (`server/middlewares/client/{accountGuard,ordersGuard}.ts`) from controller handlers (`server/controllers/client/{accountController,ordersController}.ts`).

### 2.3 Separation of Concerns & Cross-Boundary Rules
- **Server Authority Over Financials & Course Eligibility (`Established and consistently followed`):** Client cart totals and discounts are treated as display hints only. `CheckoutCalculationService.calculateAndVerify()` (`server/services/checkoutCalculation.service.ts`), `CouponEngineService` (`server/services/couponEngine.service.ts`), `TaxService` (`server/services/tax.service.ts`), and `CoursePurchaseGuard` (`server/services/lms/coursePurchaseGuard.ts`) recompute prices, COGS snapshots, shipping fees, tax snapshots, coupon eligibility, duplicate course enrollment locks, and COD eligibility atomically on the server.
- **Shared Cross-Runtime Contracts (`Established and consistently followed`):** Currency precision (`shared/currency.ts`), Zod schemas (`shared/validations.ts`), core domain enums/DTO interfaces (`shared/types.ts`), route SEO metadata (`shared/routeMetadata.ts`), and SSR hydration payload types (`shared/ssrTypes.ts`) are shared cleanly between Vite client and Node server via `@shared/*`.

### 2.4 Security, Defense-in-Depth & Zero-Trust Posture
- **Zero-Trust Live DB Authentication (`Established and consistently followed`):** `authenticateToken` (`server/middlewares/auth.ts`) rejects client-trusted claims; it verifies JWT signatures against `SECURITY_CONFIG.JWT_SECRET`, validates token existence in the PostgreSQL/MySQL `Session` table (with expiry/revocation tracking), and loads live user state (`role`, `accountStatus`, `isApproved`) via `userSecurityCache` (`server/services/security/userSecurityCache.ts`).
- **Context-Aware Firewall & Progressive Quenching (`Established and consistently followed`):** `contextSecurityMiddleware` (`server/middlewares/contextRateLimiter.ts`) applies dynamic IP/user burst scoring, blocks scanner signatures, and temporarily blacklists abusive IPs before global rate limiting.
- **Field-Level Encryption + Settings Encryption (`Established and consistently followed`):** `server/models/prisma.ts` wraps Prisma Client with `prisma-field-encryption` (via `PRISMA_FIELD_ENCRYPTION_KEY`), while sensitive payment/infrastructure/VaaS secrets are encrypted/decrypted via `server/services/security/encryption.service.ts` (AES-256-GCM) before storage or masking in API responses.
- **Dual RBAC + ReBAC + Sudo Escalation (`Established and consistently followed`):**
  - Coarse route-gate roles (`requireRole`, `requireAdmin`, `requireStaff`) in `server/middlewares/auth.ts`.
  - Fine-grained permission slugs (`requirePermission`) in `server/middlewares/rbac.middleware.ts` backed by user `permissionsJson` & wildcard `SUPER_ADMIN`.
  - **ReBAC Client Isolation:** `ManagedClient` (`assignedDesignerId`, `assignedEditorId`, `assignedWriterId`, `assignedAdsId`, `clientUserId`) restricts `DESIGNER`, `VIDEO_EDITOR`, `CONTENT_WRITER`, `ADS_SPECIALIST`, and `CLIENT` queries to assigned records (`server/routes/admin/{customerContent,adCampaigns,staffReports}.routes.ts`, `server/routes/client/scheduleRoutes.ts`).
  - **Sudo Elevation:** Sensitive mutations (RBAC edits, cache flushes, infrastructure/security toggles) validate short-lived `x-sudo-token` headers generated by password/2FA verification (`server/middlewares/sudo.ts`, `client/hooks/useSudoMode.tsx`).
- **Dual Legacy + Modern Domain Route Mounting Caveat (`Observed architectural pattern`):** `server/routes/admin.ts` mounts both hardened domain-prefixed routers (`/api/admin/domain/{store,lms,system}`) protected by `requirePermission` AND legacy flat aliases (`/api/admin/orders`, `/api/admin/users`, etc.) guarded only by `requireAdmin` (which accepts `ADMIN` + `SUPER_ADMIN`).

### 2.5 Data Integrity, Transactions & Idempotency
- **Optimistic Concurrency & Immutable Order Snapshots (`Established but partially followed`):** `Order` carries a `version` column incremented on payment captures/status transitions (`server/routes/payment.ts`), plus historical snapshots (`historicalItemPrice`, `historicalTitle`, `historicalTaxRate`, `historicalTaxNumber`, `totalCogs`).
- **Atomic Stock Decrement & Enrollment Provisioning (`Established and consistently followed`):** Payment capture wraps order creation/update, guarded `tx.product.updateMany({ where: { stock: { gte: quantity } } })`, coupon usage increments, `OrderStatusHistory`, and `EntitlementsService.enrollUserInCourse` inside `prisma.$transaction(..., { timeout: 20000 | 25000 })`.
- **Idempotency Middleware (`Established but partially followed`):** `server/middlewares/admin/idempotency.ts` enforces atomic deduplication on `Idempotency-Key` / `X-Idempotency-Key` headers for sensitive admin mutations, though store/checkout routes rely instead on `Order.idempotencyKey` or transaction guards.

### 2.6 State Management, Caching & Synchronization Philosophy
- **Three Parallel Client Caching Layers (`Observed architectural pattern`):**
  1. `client/services/api.ts`: Custom in-memory `Map` GET response cache (configurable TTL, bypassed with `_skipCache: true`) + deduplication of in-flight identical GETs + automatic 401 refresh-token retry queue.
  2. **SWR v2 (`client/lib/swrConfig.ts`, `client/lib/swrKeys.ts`):** Used by LMS Assets, Sessions, VaaS sub-views, Orders, Store Analytics, and LMS Analytics with `_skipCache: true` so SWR owns revalidation.
  3. **Module-Local Map Caches:** `entitlements.service.ts` and `curriculum.service.ts` maintain independent 10-second `Map` TTL caches.
- **Server Memory Caches (`Established and consistently followed`):** `settingsCache.ts`, `publishingCache.ts`, `userSecurityCache.ts`, `seo.service.ts`, and `cacheManager.ts` cache read-heavy configuration and public catalogs in memory with manual invalidation endpoints (`/api/admin/cache/*`). Note: in-memory `Map` caches are **single-process scoped** (not Redis-backed), so horizontal multi-instance scaling would cause cache drift (`Observed architectural pattern`).

### 2.7 SSR, SEO & Perceived Performance Philosophy
- **Data-Preloading Hybrid SSR (without Server React Markup Rendering) (`Established and consistently followed`):** `server/index.ts` and `server/services/ssr.service.ts` (`{ dataOnly: true }`) inject `window.__INITIAL_DATA__` (`SsrInitialDataPayload`) and dynamic `<title>`, `<meta>`, OpenGraph, Twitter, canonical, JSON-LD schema, and 404/status codes (`SeoService.injectSeoIntoHtml`) directly into `index.html` (`dev` via Vite middleware, `prod` via cached `dist/index.html`) before streaming to the browser. Client hydrates instantly from `__INITIAL_DATA__` inside `StoreContext` / public pages while React renders client-side (`App.tsx`).
- **Route-Level Code Splitting & Manual Vendor Chunking (`Established and consistently followed`):** `App.tsx` and `AdminRouter.tsx` lazy-load non-home public routes, auth routes, error pages, admin views, and isolated staff portals; `vite.config.ts` splits 9 explicit vendor chunks (`vendor-react`, `vendor-motion`, `vendor-swr`, `vendor-charts`, `vendor-pdf`, `vendor-paypal`, `vendor-icons`, `vendor-media`, `vendor-phone`).

### 2.8 Internationalization, Localization & Typography Standards
- **Arabic-First RTL + Hardcoded ILS Currency (`Established and consistently followed`):** `<html lang="ar" dir="rtl">` (`index.html`), Tailwind CSS utility composition, Arabic fonts (`Cairo`, `Tajawal`, plus deferred certificate fonts `Amiri`, `Aref Ruqaa`, `Almarai`, `Cinzel`, `Playfair Display`, `Alex Brush`), and canonical `CURRENCY_CONFIG` (`ILS` / `₪`) with migration SQL (`prisma/migrations/0001_migrate_currency_sar_to_ils.sql`).
- **Locale Date/Number Drift (`Observed architectural pattern`):** Most components format with `"ar-EG"`, whereas LMS reviews and certificate tables (`CourseReviewsManagementView.tsx`, `CertificateTemplatesPage.tsx`) format with `"ar-SA"`, and several charts/receipts use `"en-US"`.

### 2.9 Production Isolation & Seed Governance
- **Dev Account Isolation (`Established and consistently followed`):** `client/pages/auth/Login.tsx` conditionally lazy-loads `DevDemoAccounts.tsx` strictly inside `import.meta.env.DEV` so demo credentials are tree-shaken out of production Vite bundles. Server-side `bootstrapUsers.ts` aborts in `NODE_ENV === "production"` unless `ENABLE_DEMO_BOOTSTRAP="true"`.

---

## 3. Rules for Future Development and AI Coding Agents

1. **Always Enforce Server-Side Authority (`Established and consistently followed`):** Never accept product prices, discounts, tax rates, totals, order status, or course access durations from `req.body`. Route all store pricing through `CheckoutCalculationService.calculateAndVerify()` and course access through `EntitlementsService` / `CoursePurchaseGuard`.
2. **Use `fetchApi` (`client/services/api.ts`) for Frontend HTTP (`Established but partially followed`):** Do not call raw `window.fetch` directly for authenticated routes; `fetchApi` automatically attaches `Authorization: Bearer`, `x-sudo-token`, handles `401` token refresh queues, maintenance `503` redirects, and normalized JSON/error parsing. *(Exception: binary `Blob` downloads or `tus-js-client` direct Bunny uploads).*
3. **Preserve Dual Route Guarding & ReBAC Filtering (`Established and consistently followed`):** Every new admin domain endpoint must mount under `/api/admin/domain/<domain>` with `requirePermission(...)` (not only `requireAdmin`). Every agency/staff/client endpoint touching `ManagedClient`, `CustomerContent`, `AdCampaign`, or `StaffDailyReport` must filter by the authenticated user's assigned role column or `clientUserId`.
4. **Follow Modular LMS Pattern for New Server Features (`Established but partially followed`):** Structure new domain sub-modules as `*.routes.ts` -> `*.controller.ts` -> `*.service.ts` -> `*.dao.ts` + `*.dto.ts` with Zod schemas, mirroring `server/modules/lms/*`. Avoid adding endpoints to monolithic `server/routes/store.ts`.
5. **Respect Multi-Layer Caching Boundaries (`Observed architectural pattern`):** When using SWR hooks (`swrKeys.ts`), pass `{ _skipCache: true }` to `fetchApi` so `api.ts`'s GET cache does not serve stale responses during SWR revalidation. Always invalidate server caches (`settingsCache`, `publishingCache`, `clearProductsCache`) on settings/catalog mutations.
6. **Guard Destructive UI/API Actions with Orphan Checks & Audit Reasons (`Established and consistently followed`):** LMS asset deletions must query `/assets/:id/references` before delete; entitlement revokes/grants/extensions and certificate revocations must collect a non-empty audit reason and write to `AuditLog` via `AuditService`.
7. **Maintain Production Secret & Seed Hygiene (`Established and consistently followed`):** Never commit real credentials in `.env.example`, client bundles, or fallback `|| "..."` constants; never seed active `Session`, `ActivePlaybackSession`, `AuditLog`, or `VaasWebhookLog` tables (`docs/SEED_GUIDE_AR.md`).
8. **Honor Currency & Price Precision Utilities (`Established and consistently followed`):** Compute all monetary rounding via `shared/currency.ts` (`roundCurrency`, `formatPrice`) rather than ad-hoc floating-point math.
9. **Fix Known Tailwind & Portal Pitfalls When Touching UI (`Observed architectural pattern`):** Wrap full-screen modals in `<Portal>` (`client/components/Portal.tsx`), validate class names carefully (avoid typos like `bg-emerald-700lue-600` observed in `CustomerDetailPage.tsx` and `InvoiceDetails.tsx`), and preserve visible text contrast against dark `#0e0e0e`/`bg-slate-900` backgrounds.

---

## 4. High-Level System Architecture & Diagrams

### 4.1 System Context & Deployment Topology

```mermaid
flowchart LR
  User["Browser / Client SPA<br/>(React 19 + SWR + Tailwind v4)"]
  Crawlers["Search Crawlers / Social Bots"]

  subgraph Express["Node.js + Express Monolith (Port 3000)"]
    FW["Helmet + CORS + Context Firewall + Rate Limiter + Maintenance"]
    SSR["SSR & SEO Layer<br/>(SeoService + SsrService dataOnly)"]
    APIs["REST APIs + SSE Stream<br/>(/api/auth, /api/store, /api/payment, /api/lms, /api/admin, /api/client)"]
    Workers["In-Process Workers<br/>(Abandoned Cart Janitor 15m, Session Cleanup 10m)"]
  end

  DB[("MySQL 8<br/>(Prisma 5 + Field Encryption)")]
  Uploads["Local Storage (/uploads)<br/>Chunked Media + Private Order Vault"]
  PayPal["PayPal REST API & JS SDK"]
  Cyber["Arab Bank CyberSource<br/>(Unified Checkout + Flex + PayerAuth 3DS)"]
  Bunny["Bunny.net Stream & CDN<br/>(Direct TUS + HMAC Signed HLS + Webhooks)"]
  SMTP["Nodemailer SMTP"]
  GeoIP["geoip-lite (Local Offline DB)"]

  User -->|HTTP/SSE + JWT| FW
  Crawlers -->|GET HTML / sitemap.xml / robots.txt| FW
  FW --> APIs
  FW --> SSR
  APIs --> DB
  APIs --> Uploads
  APIs --> PayPal
  APIs --> Cyber
  APIs --> Bunny
  APIs --> SMTP
  APIs --> GeoIP
  Workers --> DB
  User -.->|Direct TUS Upload / HLS Stream| Bunny
```

### 4.2 Frontend Route & Role-Isolation Architecture

```mermaid
flowchart TD
  App["App.tsx<br/>ErrorBoundary -> SWRConfig -> UiProvider -> AuthProvider -> StoreProvider -> GlobalSettings"]
  App --> Public["PublicLayout (Navbar + Main + Footer + WhatsAppWidget)<br/>/, /shop, /courses, /courses/:slugOrId, /offers, /portfolio,<br/>/product/:id, /cart, /wishlist, /verify-certificate/:id?, /contact"]
  App --> Guest["GuestOnlyRoute<br/>/login, /register, /forgot-password, /reset-password"]
  App --> Verify["/verify-email (PublicLayout)"]
  App --> CheckoutL["CheckoutLayout (Isolated, Zero Nav/Footer)<br/>/checkout, /thanks, /thank-you"]
  App --> Err["Error Routes<br/>/401, /403, /500, /503, /offline, * -> 404"]

  App --> ProtClient["ProtectedRoute (Any Authenticated User)<br/>/dashboard/* -> ClientRouter (ClientLayout)"]
  App --> ProtAdmin["ProtectedRoute (adminOnly: STAFF_ROLES)<br/>/admin/* -> AdminRouter (AdminLayout + DomainRouteGuard)"]
  App --> ProtStaff["ProtectedRoute (requiredRole + Admin bypass)<br/>/editor/* -> EditorPortal<br/>/designer/* -> DesignerPortal<br/>/writer/* -> WriterPortal<br/>/ads/* -> AdsPortal"]

  ProtAdmin --> AdminDom["Domain Routes & Guards<br/>/admin/overview, /admin/analytics, /admin/lms-analytics,<br/>/admin/orders, /admin/products, /admin/categories, /admin/offers,<br/>/admin/coupons, /admin/finance, /admin/customers*, /admin/lms/*,<br/>/admin/scheduling*, /admin/hr*, /admin/settings*, /admin/activity*,<br/>/admin/staff-reports, /admin/workspaces/*"]
```

### 4.3 Backend Request Lifecycle & Middleware Pipeline

```mermaid
sequenceDiagram
  autonumber
  participant C as Client / Browser
  participant S as Express App (server/index.ts)
  participant SEC as Security Stack (Helmet, CORS, ContextFW, RateLimit, Maint)
  participant AUTH as Auth + RBAC + Sudo + Idempotency + Zod
  participant CTRL as Route / Controller / Service
  participant DB as Prisma + MySQL 8
  participant HTML as SSR/SEO Engine

  C->>S: Incoming HTTP Request
  S->>SEC: helmet() -> cors() -> compression() -> json(5MB + rawBody)
  SEC->>SEC: contextSecurityMiddleware (Scanner/IP quench + score decay)
  SEC->>SEC: /api/* -> apiLimiter (3000/15m keyed by user/IP, skips upload/assets)
  SEC->>SEC: maintenanceModeMiddleware (allows /api/auth, /api/admin, /api/store/settings)
  alt Path starts with /api/*
    SEC->>AUTH: authenticateToken (JWT verify + live Session + userSecurityCache)
    AUTH->>AUTH: requireRole / requireStaff / requireAdmin / requirePermission / requireSudo
    AUTH->>AUTH: idempotency (optional header) -> validateRequest(Zod)
    AUTH->>CTRL: Execute domain service / DAO
    CTRL->>DB: Transactional / Selective Prisma queries
    DB-->>CTRL: Result
    CTRL-->>C: JSON DTO Response
  else Non-API GET Route
    SEC->>HTML: Parallel: Vite HTML / dist/index.html + SeoService.resolveMetadata + SsrService.renderRouteHtml(dataOnly:true)
    HTML-->>C: Status (200/404) + SEO tags + window.__INITIAL_DATA__
  end
```

### 4.4 Core Prisma Entity Relationship Overview

```mermaid
erDiagram
  User ||--o{ Session : owns
  User ||--o{ AuditLog : triggers
  User ||--o{ Order : places
  User ||--o{ CourseEnrollment : holds
  User ||--o{ ActivePlaybackSession : streams
  User ||--o{ IssuedCertificate : earns
  User ||--o{ Notification : receives
  User ||--o| Employee : "linked profile (unique email)"

  Category ||--o{ Category : "subcategories"
  Category ||--o{ Product : contains
  Product ||--o{ ProductAuditLog : tracks
  Product ||--o{ OrderItem : "purchased as"

  Order ||--o{ OrderItem : contains
  Order ||--o{ OrderStatusHistory : logs
  Order ||--o{ CouponUsage : applies

  Coupon ||--o{ CouponTargetCourse : targets
  Coupon ||--o{ CouponTargetProduct : targets
  Coupon ||--o{ CouponTargetCategory : targets
  Coupon ||--o{ CouponUsage : tracks

  Course ||--o{ Module : contains
  Module ||--o{ Lesson : contains
  Course ||--o{ CourseEnrollment : grants
  Course ||--o{ OrderItem : "purchased as"
  Course }o--|| CertificateTemplate : "uses template"
  Course ||--o{ LearningTrackCourse : belongs
  LearningTrack ||--o{ LearningTrackCourse : groups
  Course ||--o{ CourseCompletionRecord : records
  Course ||--o{ CourseSurveyResponse : receives
  Course ||--o{ IssuedCertificate : certifies
  CertificateTemplate ||--o{ IssuedCertificate : renders

  Lesson ||--o{ LessonProgress : tracks
  Lesson ||--o{ QuizSubmission : evaluates
  Lesson ||--o{ ActivePlaybackSession : serves

  ManagedClient ||--o{ CustomerContent : owns
  ManagedClient ||--o{ AdCampaign : runs
  ManagedClient ||--o{ StaffDailyReport : "reported on"

  Employee ||--o{ EmployeePayment : receives
  Employee ||--o{ EmployeeAttendance : logs
  Employee ||--o{ EmployeeAchievement : records
```

### 4.5 Atomic Checkout & Multi-Gateway Payment Sequence

```mermaid
sequenceDiagram
  autonumber
  participant UI as Checkout.tsx / UnifiedCheckoutConsole.tsx
  participant API as /api/payment & /api/store
  participant CALC as CheckoutCalculationService
  participant GW as CyberSource / PayPal
  participant DB as Prisma $transaction

  UI->>API: POST /api/store/courses/check-eligibility (if courses in cart)
  API-->>UI: { eligible, blockedCourses }
  opt Gateway = CYBERSOURCE
    UI->>API: POST /api/payment/setup-transient-session
    API->>CALC: calculateAndVerify(items, couponCode) -> authoritative grandTotal
    API->>GW: CyberSourceProvider.createOrder() (Microform/Unified CaptureContext)
    API-->>UI: { captureContext, sdkUrl, amount, transientSessionId }
    UI->>GW: Tokenize Card -> transientToken
  end
  UI->>API: POST /api/payment/checkout-and-pay (items, customer, couponCode, paymentData, idempotencyKey)
  API->>CALC: calculateAndVerify() -> Server subtotal, COGS, tax, shipping, discount, grandTotal
  API->>GW: capturePayment() (or 3DS Step-Up URL if PENDING_AUTHENTICATION)
  GW-->>API: COMPLETED (transactionId)
  API->>DB: Guest auto-register (if !user) + Create Order + Decrement Product stock (gte qty) + Coupon++ + EntitlementsService.enrollUserInCourse() + OrderStatusHistory
  API-->>UI: { status: "success", order, token?, rawPassword? } + Async Order Confirmation Email
```

### 4.6 VaaS 2.0 HLS Token, Dynamic Watermarking & Zero-Trust Session Heartbeat Sequence

```mermaid
sequenceDiagram
  autonumber
  participant Student as SecureVideoPlayer.tsx
  participant StreamAPI as POST /api/lms/stream/token
  participant Guard as EntitlementsController / SessionsService
  participant Policy as SessionSecurityPolicy + VaasProviderConfig
  participant HB as POST /api/lms/stream/heartbeat
  participant CDN as Bunny Stream / Provider

  Student->>StreamAPI: { lessonId, deviceFingerprint } + Bearer JWT (optional if isPreview)
  StreamAPI->>Guard: Verify Lesson + CourseEnrollment(ACTIVE/GRACE_PERIOD) + Device/Stream Limits
  Guard->>Policy: Check maxConcurrentStreams & enforcementAction (EVICT_OLDEST vs BLOCK_NEW)
  alt Policy Eviction or Block
    Guard-->>Student: Evict oldest ActivePlaybackSession (if EVICT_OLDEST) OR 403 STREAM_LIMIT_EXCEEDED
  end
  Guard->>CDN: VaasProviderFactory.generateSecureStream(provider, libraryId, videoId, TTL) -> Signed HMAC URL
  Guard->>Guard: Create ActivePlaybackSession + StreamAuditLog + load WatermarkConfig
  Guard-->>Student: { streamUrl, embedUrl, playbackSessionId, watermark, ttlSeconds }
  Student->>CDN: Stream HLS / Iframe + Overlay Dynamic Moving Watermark
  loop Periodic Heartbeat
    Student->>HB: { playbackSessionId, watchedSeconds, currentPosition }
    HB->>Policy: GeoIP lookup (geoip-lite) + Country change / Impossible travel velocity check
    alt Session Revoked or Geo-Anomaly Blocked
      HB-->>Student: { valid: false, revoked: true } -> Halt playback & redirect/alert
    else Valid
      HB-->>Student: { valid: true } + Update ActivePlaybackSession.lastHeartbeatAt & LessonProgress
    end
  end
```

---

## 5. Runtime, Build Tools, Packaging & Environment Configuration

### 5.1 Entry Points & Execution Modes
- **Root Entry (`server.ts` -> `server/index.ts`):** `npm run dev` executes `tsx server.ts` on `0.0.0.0:${PORT || 3000}`.
- **Development Mode (`NODE_ENV !== "production"`):** Express creates a Vite server in `middlewareMode: true` (`appType: "custom"`, HMR disabled when `DISABLE_HMR === 'true'` and in `vite.config.ts` with `hmr: false` + ignoring `**/uploads/**`), attaches `vite.middlewares`, and runs SSR/SEO HTML transformation on every non-`/api/` / non-`/uploads/` GET request.
- **Production Build (`npm run build`):**
  1. `vite build`: Compiles React SPA to `/dist` (`target: 'esnext'`, `sourcemap: false`, 9 explicit Rollup manual chunks, hashed assets under `/dist/assets/`).
  2. `esbuild server.ts --bundle --platform=node --format=esm --packages=external --sourcemap --outfile=dist/server.mjs`.
  3. `npm start` (`node dist/server.mjs`): Serves static `/dist` assets (`maxAge: "1d"`, `index: false`), caches `dist/index.html` in memory, suppresses `console.log`/`info`/`debug` (`server/index.ts:43-48`), and injects SSR/SEO metadata dynamically.

### 5.2 Environment Variables Inventory (Names Only — Zero Secret Values)
Verified across `.env.example`, `server/config/security.config.ts`, `server/models/prisma.ts`, and `server/services/**`:

| Variable | Layer | Purpose & Behavior |
| --- | --- | --- |
| `NODE_ENV` | Server / Vite | Switches Vite dev middleware vs `dist` static mode, disables verbose logs & production demo user seeding (`bootstrapUsers.ts`), enables HSTS. |
| `PORT` | Server | Listening port (defaults to `3000` on `0.0.0.0`). |
| `APP_URL` | Server / SEO / Payment | Base origin for canonical URLs, email links, and payment callbacks. |
| `DATABASE_URL` | Prisma | MySQL 8 connection string. Startup warns if missing (`server/index.ts:5`). |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Auth | JWT access signing secret and lifetime (`7d` default in `security.config.ts`). |
| `SETTINGS_ENCRYPTION_KEY` | Crypto | Optional dedicated key for `encryption.service.ts` (falls back to HKDF/SHA-256 derived secret from `JWT_SECRET` — see Section 17 Risks). |
| `PRISMA_FIELD_ENCRYPTION_KEY`, `PRISMA_FIELD_DECRYPTION_KEYS` | Prisma | AES-GCM field encryption & key rotation keys (`prisma-field-encryption`). |
| `ALLOWED_ORIGINS` | CORS | Comma-separated origin allowlist (`*` allows all; dynamic allowlist also permits `localhost`, `127.0.0.1`, `.run.app`, `.web.app`, `.firebaseapp.com`, `.aistudio.google.com`). |
| `REQUIRE_EMAIL_VERIFICATION` | Auth | Toggles email verification requirement during registration (`auth.ts`). |
| `APP_DEBUG` | Error Handler | When `'true'`, exposes detailed error `message` + `stack` + `path` in 500 JSON responses (`server/index.ts:424-434`). |
| `MAX_UPLOAD_SIZE_MB` | Upload | Configured max upload threshold. |
| `ENABLE_DEMO_BOOTSTRAP` | Bootstrap | Allows `ensurePortalAccountsExist()` to run even if `NODE_ENV === "production"`. |
| `DISABLE_HMR` | Vite Dev | Disables Vite HMR socket in dev middleware mode. |
| `CYBERSOURCE_*` / `PAYPAL_*` / `SMTP_*` / `BUNNY_*` | Integrations | Primarily stored encrypted in DB (`PaymentSettings`, `InfrastructureSettings`, `VaasProviderConfig`), with env fallbacks in services where applicable. |

---

## 6. Frontend Architecture: Bootstrap, Routing, Layouts, SSR & SEO

### 6.1 Entry Point & Provider Nesting (`client/main.tsx`, `client/App.tsx`)
1. `client/main.tsx` mounts `<App />` inside React 19 `StrictMode` (after resetting RTL/global styling via `client/index.css`).
2. `client/App.tsx` wraps `<BrowserRouter>` with:
   - `<ErrorBoundary>` (`client/components/ErrorBoundary.tsx`)
   - `<SWRConfig value={globalSWRConfiguration}>` (`client/lib/swrConfig.ts`)
   - `<UiProvider>` (`client/context/UiContext.tsx` — toasts, confirmation modal portal, slide-over drawers)
   - `<AuthProvider>` (`client/context/AuthContext.tsx` — user session, JWT tokens, sudo/2FA hooks)
   - `<StoreProvider>` (`client/context/StoreContext.tsx` — cart, wishlist, products, categories, dynamic settings, SSR hydration)
   - `<GlobalSettings>` (`client/components/GlobalSettings.tsx` — CSS `--brand-accent` / `--brand-primary`, site favicon/title, maintenance lock redirect)
3. Inside `<AppContent>`, `<RouteMetadataManager />` syncs `<title>`, `<meta>`, and OpenGraph per client route (`shared/routeMetadata.ts`), and `<PageTracker />` dispatches `POST /api/store/track-visit` on route changes.

### 6.2 Layout Shells & Route Guards
- **`PublicLayout` (`App.tsx:127-140`):** `<Navbar />` + `<main><Suspense><Outlet /></Suspense></main>` + `<Footer />` + `<WhatsAppWidget />`.
- **`CheckoutLayout` (`client/layouts/CheckoutLayout.tsx`):** Isolated zero-distraction checkout shell (no Navbar/Footer) for `/checkout`, `/thanks`, `/thank-you`.
- **`ProtectedRoute` (`App.tsx:74-91`):** Supports authenticated-only (`/dashboard/*`), `adminOnly` (`/admin/*`, allows all `STAFF_ROLES`), and `requiredRole` (`/editor/*`, `/designer/*`, `/writer/*`, `/ads/*`, allowing `requiredRole` + `ADMIN`/`SUPER_ADMIN`). Redirects unauthenticated users to `<UnauthorizedPage />` and unauthorized roles to `<ForbiddenPage />`.
- **`GuestOnlyRoute` (`App.tsx:93-117`):** Redirects already signed-in users by role to `/admin`, `/designer/dashboard`, `/editor/dashboard`, `/writer/dashboard`, `/ads/dashboard`, or `/dashboard`.
- **`AdminRouter.tsx` + `DomainRouteGuard.tsx` (`client/pages/admin/`):** Wraps admin routes inside `<AdminLayout />` and enforces domain + granular permission rules via `permissions.config.ts`. Automatically redirects restricted staff roles away from unauthorized admin routes.
- **`ClientRouter.tsx` (`client/pages/client/ClientRouter.tsx`):** Renders student/customer portal (`/dashboard/*`: MyAccount, MyCourses, MyOrders, MyCertificates, ClientPublishingScheduleView) inside `ClientLayout.tsx`.
- **Isolated Staff Portals (`client/pages/staff/`):** `EditorPortal`, `DesignerPortal`, `WriterPortal`, `AdsPortal` render inside `StaffPortalLayout.tsx` wrapping `StaffWorkspaceView.tsx` to provide distraction-free operational queues without exposure to store/finance/system settings.

### 6.3 Hybrid SSR Data Injection & SEO Pipeline
- **`SeoService` (`server/services/seo.service.ts`):** Resolves per-route title, description, OG image, canonical URL, robots directives, and `Product`/`Course`/Organization JSON-LD structured data using cached `SiteSettings` + DB lookups for `/product/:id` and `/courses/:slugOrId`, returning `404` status for missing entities.
- **`SsrService` (`server/services/ssr.service.ts`):** When called with `{ dataOnly: true }` from `server/index.ts`, pre-fetches route-specific payloads (`settings`, `homeFeaturedProducts`, `courses`, `shop`, `product`, `course`, `portfolio`, `verifyCertificate`) and serializes XSS-escaped `window.__INITIAL_DATA__` (`SsrInitialDataPayload`).
- **`seo.routes.ts` (`server/routes/seo.routes.ts`):** Dynamically generates `/sitemap.xml` (public pages + active products + published courses) and `/robots.txt` (disallowing `/admin`, `/dashboard`, `/editor`, `/designer`, `/writer`, `/ads`, `/api`, `/checkout`, `/cart`, `/wishlist`).

---

## 7. Shared UI Components, Design System & RTL Styling

- **Design Tokens & Tailwind v4 (`client/index.css`, `client/components/GlobalSettings.tsx`):** Global `#0e0e0e` dark storefront baseline with `--brand-accent` (`#fbd700` default, dynamically overridden from `SiteSettings.accentColor`) and `--brand-primary`, Arabic Google Fonts (`Cairo` + `Tajawal`), custom scrollbars, and utility animations. Admin and Client dashboards intentionally switch to light slate (`bg-slate-50`/`bg-white`) cards for high-density data tables.
- **Core Reusable Component Families (`client/components/`):**
  - **Chrome & Navigation:** `Navbar.tsx` (responsive drawer, live product search autocomplete, cart badge, user portal dropdown), `Footer.tsx`, `WhatsAppWidget.tsx`, `GlobalSettings.tsx`, `PageTransition.tsx`.
  - **Overlays & Primitives:** `Portal.tsx` (renders modals outside overflow/transform stacking contexts into `document.body`), `ErrorBoundary.tsx`, `RouteFallback.tsx` (`default`, `admin`, `dashboard` skeletons), `AnimatedCounter.tsx`, `PhoneInput.tsx` (`intl-tel-input` + `libphonenumber-js` formatting/validation).
  - **Commerce Cards & Media:** `ProductCard.tsx`, `ProductImageGallery.tsx`, `ProductShareMenu.tsx`, `CartDrawer.tsx`, `CategoryIcon.tsx`, `PaymentMethodsBadges.tsx`, `LineArt.tsx`.
  - **Checkout System (`client/components/checkout/`):** `UnifiedCheckoutConsole.tsx` (orchestrates billing/shipping, express checkout, payment accordion), `CustomerInformationForm.tsx`, `OrderSummaryCard.tsx`, `PaymentMethodAccordion.tsx`, `ExpressCheckout.tsx`, `InlineCyberSourceCard.tsx` (Unified Checkout / Flex Microform SDK + 3DS Step-Up iframe), `InlinePayPalPayment.tsx` (`@paypal/react-paypal-js`), `InlineCashOnDelivery.tsx`.
  - **LMS, Certificates & Media (`client/components/lms/`, `media/`):** `CourseCard.tsx`, `CourseStarRating.tsx`, `SecureVideoPlayer.tsx` (HLS/iframe playback + heartbeat loop + dynamic watermark overlay + anti-inspect protections), `VideoProviderForm.tsx`, `BunnyDirectUploader.tsx` (`tus-js-client`), `BunnyMediaBrowserModal.tsx`, `CertificateViewer.tsx`, `ProfessionalCertificate.tsx`, `DigitalAssetUploadCenter.tsx`, `MediaPickerModal.tsx`, `VideoThumbnail.tsx`.
  - **Agency Ad Previews (`client/components/ads/`):** Platform-accurate social ad mockups (`AdMockupCard`, Facebook, Instagram, TikTok, Snapchat, LinkedIn, X/Twitter, YouTube) shared between Admin Ad Campaign creation (`CustomerDetailPage.tsx`) and Staff/Client portals.

---

## 8. Frontend State Management, Data Fetching, Multi-Layer Caching & Real-Time SSE

### 8.1 React Context Providers
- **`AuthContext` (`client/context/AuthContext.tsx`):** Stores `user`, `token` / `refreshToken` (synced with `localStorage`), manages `login`, `verify2fa`, `register`, `logout`, `refreshProfile`, and exposes `isAuthenticated` / role helpers. Listens for cross-tab auth invalidation.
- **`StoreContext` (`client/context/StoreContext.tsx`):** Hydrates initial catalog/settings from `window.__INITIAL_DATA__` on first mount (preventing redundant startup waterfall), manages persistent `cart` (supporting mixed `PRODUCT` + `COURSE` items), `wishlist`, applied `coupon`, currency formatting, and checkout calculation sync.
- **`UiContext` (`client/context/UiContext.tsx`):** Centralized `toast(message, type)` notifications (`success`, `error`, `warning`, `info`) and global async `confirm(...)` dialog controller.

### 8.2 Centralized HTTP Client (`client/services/api.ts`)
- **Features:** Automatic base `/api` prefixing, `Bearer` token injection, `x-sudo-token` injection when active, query string serialization, FormData multipart detection, automatic `401` single-flight refresh token retry queue, `503` maintenance interception, in-memory GET TTL cache, and in-flight identical GET promise deduplication (`_skipCache: true` bypasses).
- **Important Behavioral Overlap (`Observed architectural pattern`):** Three client caching layers coexist:
  1. `api.ts` built-in GET cache.
  2. `SWRConfig` (`client/lib/swrConfig.ts`) + typed keys (`client/lib/swrKeys.ts`) used by LMS sub-domains (`assets`, `sessions`, `vaas`), `Orders.tsx`, `StoreAnalyticsPage.tsx`, `LmsAnalyticsPage.tsx`.
  3. Custom `Map` TTL caches (10s) inside `entitlements.service.ts` and `curriculum.service.ts`.

### 8.3 Custom Hooks & Real-Time SSE
- **`useSudoMode` (`client/hooks/useSudoMode.tsx`):** Opens password/2FA sudo challenge modal, calls `POST /api/admin/sudo/verify`, caches short-lived token in memory/session, and resolves pending privileged actions transparently.
- **`useBunnyUploader` (`client/hooks/useBunnyUploader.ts`):** Requests direct Bunny upload credentials from `/admin/domain/lms/assets/bunny/direct-upload`, streams via `tus-js-client` with pause/resume/progress, then syncs video GUID into `MediaAsset`.
- **Admin Live Event Stream (`/api/admin/sse`, `server/routes/admin.ts:48-82`):** Broadcasts real-time server events (`notification`, order alerts, staff report events) over `text/event-stream`. *(Note: authenticated via JWT query/header check prior to the standard `router.use(authenticateToken)` block).*

---

## 9. Backend Architecture: Request Lifecycle, Middleware Pipeline & Security Controls

### 9.1 Global Middleware Execution Order (`server/index.ts`)
1. **`app.set("trust proxy", 1)`** (real client IP extraction behind reverse proxies).
2. **`helmet(...)`:** Enforces CSP allowing PayPal, CyberSource/Cardinal/Visa 3DS, Bunny Stream, Cloudflare Stream, VdoCipher, YouTube, Vimeo, plus `frame-ancestors: *` (for studio/iframe preview). Disables COEP/COOP/CORP/frameguard to avoid breaking third-party payment SDKs & Bunny embeds.
3. **`cors(corsOptions)`:** Validates origin against `ALLOWED_ORIGINS`, `APP_URL`, and preview suffixes (`.run.app`, `.web.app`, `.firebaseapp.com`, `.aistudio.google.com`). Exposes `Idempotency-Key`, `X-Idempotency-Key`, and `x-sudo-token` headers.
4. **`compression()`** & **`express.json({ limit: "5mb", verify: ...req.rawBody })`** + **`express.urlencoded({ limit: "5mb" })`** (`rawBody` retained for cryptographic PayPal/VaaS webhook verification).
5. **`contextSecurityMiddleware` (`server/middlewares/contextRateLimiter.ts`):** Threat scoring, path-traversal/scanner auto-block, and progressive IP quenching.
6. **`apiLimiter` (`server/index.ts:222-239`):** 3,000 req / 15 min on `/api/`, keyed by `req.user?.id || req.ip`, skipping `OPTIONS` and `/direct-upload`, `/lms/assets`, `/upload`.
7. **`maintenanceModeMiddleware` (`server/middlewares/securityControls.ts`):** Blocks public storefront/checkout mutations with `503` when `SiteSettings.maintenanceMode === true`, exempting `/api/auth`, `/api/admin`, and read-only config endpoints.
8. **`/uploads` Static Server (`server/index.ts:243-251`):** Adds `X-Content-Type-Options: nosniff` and sandboxes SVG/HTML/XML via `Content-Security-Policy: sandbox; default-src 'none'` to prevent stored XSS.
9. **Route Mounts:** `/api/health`, `/api/auth`, `/api/admin`, `/api/store`, `/api/payment`, `/api/client/{account,orders,publishing}`, `/api/lms`, SEO routes (`/sitemap.xml`, `/robots.txt`), `/favicon.ico`, `/api/*` 404 JSON catch-all, Vite/dist SSR HTML handler, and Global Error Handler (Zod 400 formatting, payload-too-large 413, file logging to `server-error.log`, `APP_DEBUG` stack toggle).

### 9.2 Auth, RBAC, Sudo & Security Services
- **`server/routes/auth.ts` + `server/config/security.config.ts`:**
  - Bcrypt cost `12` (`SECURITY_CONFIG.BCRYPT_ROUNDS`), TOTP 2FA (`otplib`), device fingerprinting (`fingerprint.service.ts`), GeoIP anomaly detection (`server/utils/geo.ts` + `geoip-lite`), active `Session` tracking with single-device or per-policy concurrency enforcement, refresh token rotation, password recovery (`/api/auth/password-recovery/*`), and email verification (`/api/auth/verification/*`).
  - `rejectIfAuthenticated` blocks already-logged-in requests on `/login`, `/register`, and recovery routes.
  - Per-route strict rate limiters (`authLimiter`, `verify2FALimiter`, `trackingRateLimiter`, `productSearchLimiter`, `couponValidationLimiter`, `cancelPendingLimiter`, `analyticsLimiter`, `adminRateLimiter`, `lmsStreamRateLimiter`, `lmsWebhookRateLimiter`).
- **`server/middlewares/rbac.middleware.ts`:** `requirePermission(slug, domain)` bypasses for `SUPER_ADMIN` and evaluates `User.permissionsJson` for `ADMIN` / staff roles.
- **`server/middlewares/sudo.ts` + `server/controllers/admin/sudo/sudo.controller.ts`:** Issues HMAC/JWT sudo tokens validated via `x-sudo-token` header on high-risk admin routes.
- **`server/services/security/audit.service.ts`:** Persists structured `AuditLog` entries (`userId`, `action`, `details` JSON, `ipAddress`, `userAgent`) for security, entitlement, certificate, and settings changes.

---

## 10. Database Architecture & Complete Prisma Schema Reference

`prisma/schema.prisma` defines **49 models** and **1 enum** (`CouponScope`) on MySQL (`prisma-field-encryption` middleware configured in `server/models/prisma.ts`).

| Domain Group | Models (`prisma/schema.prisma`) | Key Relationships & Architectural Notes |
| --- | --- | --- |
| **Auth, RBAC & Session Security (4)** | `User`, `Session`, `SessionSecurityPolicy`, `AuditLog` | `User` holds `role` (`SUPER_ADMIN`, `ADMIN`, `DESIGNER`, `VIDEO_EDITOR`, `CONTENT_WRITER`, `ADS_SPECIALIST`, `CLIENT`), `permissionsJson`, TOTP `twoFactorSecret` (encrypted), `accountStatus`, `isApproved`. `SessionSecurityPolicy` (`GLOBAL_SESSION_POLICY`) enforces concurrent web/stream limits & geo-shift detection. |
| **E-Commerce Catalog & Orders (7)** | `Category`, `Product`, `ProductAuditLog`, `Portfolio`, `Order`, `OrderStatusHistory`, `OrderItem` | Self-referential `Category.parentId`; `OrderItem` supports polymorphic `itemType` (`PRODUCT` / `COURSE`) + immutable price/COGS/tax snapshots; `Order` supports `version` optimistic lock + `idempotencyKey`. |
| **Coupons & Promotions (5)** | `Coupon`, `CouponScope` *(enum)*, `CouponTargetCourse`, `CouponTargetProduct`, `CouponTargetCategory`, `CouponUsage` | `CouponScope` (`GLOBAL`, `PRODUCTS_ONLY`, `COURSES_ONLY`, `SPECIFIC_ITEMS`). Junction tables enforce scoped discount eligibility; `CouponUsage` enforces per-user/email limits. |
| **LMS Curriculum & Accreditation (8)** | `Course`, `Module`, `Lesson`, `CourseEnrollment`, `LearningTrack`, `LearningTrackCourse`, `CertificateTemplate`, `IssuedCertificate` | `Course -> Module -> Lesson`; `CourseEnrollment` tracks `status` (`ACTIVE`, `GRACE_PERIOD`, `PENDING_PAYMENT`, `EXPIRED`, `SUSPENDED`, `CANCELLED`), `expiresAt`, `source`. `CertificateTemplate` drives `IssuedCertificate` (`serialNumber`, `verificationCode`, `status`). |
| **LMS Progress, Reviews & VaaS 2.0 (8)** | `LessonProgress`, `QuizSubmission`, `CourseSurveyResponse`, `CourseReviewSettings`, `CourseCompletionRecord`, `VaasProviderConfig`, `MediaAsset`, `ActivePlaybackSession`, `StreamAuditLog`, `VaasWebhookLog` *(10 models across progress & VaaS)* | `ActivePlaybackSession` tracks `deviceFingerprint`, `ipAddress`, `country`, `lastHeartbeatAt`, `revoked`. `VaasProviderConfig` stores encrypted API/signing keys + JSON watermark config. `MediaAsset` indexes local/Bunny/external media. *(Note: `QuizSubmission`, `LearningTrack` services exist while UI pages are roadmap-disabled).* |
| **Platform Settings, Analytics & Comms (7)** | `SiteSettings`, `PaymentSettings`, `InfrastructureSettings`, `TaxSettings`, `AnalyticsEvent`, `Message`, `Notification` | Singleton config rows (`CURRENT_SETTINGS`, `CURRENT_PAYMENT_SETTINGS`, `CURRENT_INFRASTRUCTURE_SETTINGS`, `CURRENT_TAX_SETTINGS`). `AnalyticsEvent` logs store traffic, checkout clicks, and social tracking. |
| **Agency CRM & Operations (4)** | `ManagedClient`, `CustomerContent`, `AdCampaign`, `StaffDailyReport` | Core ReBAC entity `ManagedClient` links 4 staff roles (`assignedDesignerId`, `assignedEditorId`, `assignedWriterId`, `assignedAdsId`) + optional portal `clientUserId`. `CustomerContent` tracks multi-step approval workflow & monthly/weekly calendar slots. |
| **HR & Payroll (4)** | `Employee`, `EmployeePayment`, `EmployeeAttendance`, `EmployeeAchievement` | Tracks salaries (`baseSalary`, currency ILS), monthly advances/deductions/salaries (`EmployeePayment`), daily status (`PRESENT`, `ABSENT`, `LEAVE`, `HALF_DAY`), and scored achievements. |

### Database Tooling & Seeding (`prisma/`)
- `prisma/purge.ts`: Safe leaf-to-root `deleteMany` purge across all **49 models** respecting FK constraints without `TRUNCATE` or `DROP`.
- `prisma/seed.ts`: Idempotent `upsert` orchestrator (`--purge` flag for dev) composing `settings.seed.ts`, `users.seed.ts` (consuming `DEV_DEMO_ACCOUNTS` + `ADDITIONAL_CLIENT_SEEDS` in `prisma/seed/data/devAccounts.ts`), `store.seed.ts`, `lms.seed.ts`, `commerceAndLmsActivity.seed.ts`, and `operationsAndHr.seed.ts`.
- `prisma/seedEmployees.ts`: Standalone HR re-seed runner.
- `prisma/migrations/0001_migrate_currency_sar_to_ils.sql`: Historical currency conversion migration.

---

## 11. E-Commerce Engine: Catalog, Coupons, Tax, Cart, Atomic Checkout & Payment Gateways

### 11.1 Catalog, Search, Vault Uploads & Product Serialization
- `server/routes/store.ts` serves `/api/store/products`, `/products/home-featured`, `/products/search`, `/products/:id`, `/categories`, `/offers`, and `/portfolio`, normalizing product payloads via `server/services/productSerializer.ts` and caching hot reads via `publishingCache.ts`.
- Custom artwork/attachment files uploaded during product customization use authenticated `POST /api/store/upload` (`vaultUpload` with `fileSafety.service.ts` MIME/magic validation) and authorized retrieval at `GET /api/store/vault/:filename`.

### 11.2 Cart, Pricing, Tax, Coupons & COD Rules
- **Authoritative Server Calculation (`CheckoutCalculationService` — `server/services/checkoutCalculation.service.ts`):**
  1. Validates non-empty items, resolves authoritative `Product` / `Course` prices and `COGS` from Prisma (ignoring client-supplied prices).
  2. Runs `CoursePurchaseGuard.checkEligibility()` to block purchasing courses already `ACTIVE` or in `GRACE_PERIOD` for the user/email (`HTTP 409 DUPLICATE_COURSE_PURCHASE_BLOCKED`).
  3. Applies `CouponEngineService` (verifying date window, active status, usage caps, `CouponScope`, minimum order threshold, and target course/product/category junctions).
  4. Computes VAT/tax via `TaxService` (`PERCENTAGE` / `FIXED`, `INCLUSIVE` vs `EXCLUSIVE`) and regional shipping fees for carts containing physical products (`hasPhysicalProducts`).
  5. Evaluates Cash-on-Delivery eligibility via `shared/validations.ts:evaluateCodEligibility()` (disallows COD when cart contains courses/digital items or when `enableCod === false`).

### 11.3 Dual Checkout Flows & Payment Factory
- **Modern Atomic Checkout (`POST /api/payment/checkout-and-pay`):**
  - Pre-validates guest email conflicts (`HTTP 409 EMAIL_EXISTS` -> prompts login), authorizes/captures payment FIRST (avoiding orphan `PENDING` DB rows), auto-creates guest accounts via `guestAutoRegistrationService.createGuestAccount()` (generating random temporary password returned once & emailed), then writes `Order`, `OrderItem`, decrements stock atomically, increments coupon usage, grants `CourseEnrollment`, clears product cache, and dispatches confirmation email asynchronously (`mail.service.ts`).
- **Legacy Two-Step Flow (`POST /api/store/guest-checkout` or `/api/store/orders` -> `/api/payment/create-order` -> `/api/payment/capture-order`):** Still supported; stale `PENDING` orders older than 30 minutes are purged every 15 minutes by the Abandoned Cart Janitor (`server/index.ts:442-461`).
- **Gateway Strategy (`PaymentFactory` — `server/services/payment/`):**
  - **`PayPalProvider` (`PayPalProvider.ts` + `paypalService.ts`):** OAuth2 token exchange, order creation, server-side capture, webhook signature verification.
  - **`CyberSourceProvider` (`CyberSourceProvider.ts`):** Supports Arab Bank CyberSource Unified Checkout (`setup-transient-session` capture context), Flex Microform transient token payments, Payer Authentication 3DS `STEP_UP_REQUIRED` challenge flow, HMAC-SHA256 HTTP Signature auth, and hosted receipt callback `POST /api/payment/callback/cybersource` (posting `CYBERSOURCE_PAYMENT_SUCCESS`/`FAILED` to `window.opener`/`window.parent`).

---

## 12. LMS & VaaS 2.0 Architecture: Curriculum, Media Assets, Streaming Security, Sessions & Certificates

### 12.1 Modular Server Architecture (`server/modules/lms/`)
Each LMS domain implements modular **Routes -> Controller -> Service -> DAO -> DTO**:
- **`curriculum`:** Course/Module/Lesson CRUD, course duplication, public catalog & lesson details (with progress & preview gating), admin pagination + stats. Also exposes schema/service stubs for `LearningTrack` and `Quiz` (currently behind disabled roadmap overlays in `TrackBuilderPage.tsx` and `QuizManagerPage.tsx`).
- **`assets`:** Chunked resumable local media uploads (`POST /assets/upload-chunk`, 5MB chunks, 3x client retries in `assets.service.ts`, validated via `storageSafety.service.ts`), cross-entity orphan reference scanning (`GET /assets/:id/references` scanning Courses, Lessons, Products, Categories, Portfolio, SiteSettings, CertificateTemplates, Users before deletion), Bunny Stream library listing/video inspection, direct TUS upload credential vending, and GUID sync (`POST /assets/sync-bunny`).
- **`vaas`:** Configures 5 providers (`BUNNY_STREAM`, `YOUTUBE`, `VIMEO`, `DIRECT_URL`, `LOCAL_MEDIA`) via `VaasProviderConfig`, multi-library JSON arrays inside `libraryId`, connection diagnostics (`Ping`), DRM mode (`DYNAMIC_HMAC`, `HARDWARE_DRM`, `AES_128`, `NONE`), TTL link signing (`server/services/lms/vaasProvider.ts`), and dynamic moving watermark settings (`WatermarkingRulesPage.tsx`). *(Webhook ingestion at `POST /api/lms/webhooks/:provider` -> `LmsController.handleWebhook` logs to `VaasWebhookLog` and updates encoding statuses).*
- **`entitlements`:** Grants/extends/suspends/revokes `CourseEnrollment` records with mandatory audit reasons (`>=3` chars), bulk expired-status sync (`POST /entitlements/sync-expired`), course-enrollment audit drawer, and purchase gating via `EntitlementsService` (`server/services/lms/entitlementService.ts`).
- **`sessions`:** Tracks both `WEB` (`Session`) and `PLAYBACK` (`ActivePlaybackSession`) sessions; enforces `SessionSecurityPolicy` concurrent device/stream limits (`EVICT_OLDEST` vs `BLOCK_NEW`), heartbeat telemetry (`POST /api/lms/stream/heartbeat`), impossible-travel / country-change alerts (`IpAlertsPage.tsx`, `StreamAuditLog`), and instant manual/bulk session revocation (`SessionsControlView.tsx`, `SessionRevocationsPage.tsx`).
- **`completion` & `reviews`:** Lesson completion toggling, `CourseCompletionRecord`, survey submissions (`CourseSurveyResponse`), review moderation (`APPROVED`/`REJECTED` with preset reason chips + official instructor replies), and global review auto-approve rules (`CourseReviewSettings`).
- **`certificates`:** Multi-tab Certificate Studio (`CertificateTemplatesPage.tsx`) supporting 4 layouts, custom frames, seals, guilloche/geometric watermarks, dual signatures, custom uploaded backgrounds (note: falls back to Base64 `FileReader` if `/admin/upload` fails), template delete migration (`DELETE` carrying `targetTemplateId` in body), manual 3-step issuance wizard, digital ledger, revocation, QR verification (`GET /api/lms/verify-certificate/:identifier` & `/verify-certificate/:identifier?`), and client printing/PDF export (`certificatePrinter.ts`, `CertificateViewer.tsx`).

---

## 13. Agency Operations, ReBAC Workspaces, Publishing Scheduling, Ads & HR/Payroll

- **Managed Clients & ReBAC (`ManagedClient` — `server/routes/admin/customers.routes.ts`, `CustomerDetailPage.tsx`, `CustomersPage.tsx`, `CustomerDataDirectoryPage.tsx`):**
  - Central B2B agency entity assigning up to 4 specialists (`DESIGNER`, `VIDEO_EDITOR`, `CONTENT_WRITER`, `ADS_SPECIALIST`) plus an optional linked portal `User` (`clientUserId`).
  - `CustomerDetailPage.tsx` unifies client profile, brand kit/social links, assigned staff roster, `CustomerContent` workflow, `AdCampaign` builder with live social platform mockups (`client/components/ads/*`), publishing calendar preview, and client portal credential linking.
- **Content Production & Approval Pipeline (`CustomerContent` — `server/routes/admin/customerContent.routes.ts`):**
  - Supports multi-stage editorial/design/video production statuses, revision feedback loops, file/caption/hashtag attachments, and publication scheduling slots.
- **Role-Isolated Staff Portals (`client/pages/staff/*` & `client/pages/admin/views/workspaces/*`):**
  - Dedicated standalone routes (`/editor/*`, `/designer/*`, `/writer/*`, `/ads/*`) load role-scoped task queues, status transitions, and `StaffDailyReport` submission without exposing admin store/finance/system menus.
  - Admin-side mirrors exist under `/admin/workspaces/*` (`EditorDashboard`, `DesignerDashboard`, `ContentWriterDashboardPage`, `AdsSpecialistDashboardPage`) alongside aggregated `StaffReportsPage.tsx`.
- **Publishing Schedule Matrices (`client/pages/admin/views/scheduling/*` & `client/pages/client/ClientPublishingScheduleView.tsx`):**
  - Weekly (`WeeklyScheduleMatrixView.tsx`), Monthly (`MonthlyScheduleMatrixView.tsx`), and Client-scoped (`ClientPublishingScheduleView.tsx`) interactive publishing calendars backed by `/api/admin/customer-content` and `/api/client/publishing`.
- **HR, Attendance & Payroll (`client/pages/admin/views/hr/*` & `server/routes/admin/employees.routes.ts`):**
  - Employee roster (`EmployeesPage.tsx` — linked by unique email optionally to staff `User`), monthly attendance matrix (`MonthlyAttendanceMatrix.tsx`), daily achievements log (`DailyAchievementsLog.tsx`), salary/advance/deduction disbursement ledger (`PaymentFormModal.tsx`), and printable salary receipts (`PaymentReceiptModal.tsx`).

---

## 14. Shared Contracts, Background Workers, Logging, File Safety & Testing

### 14.1 Shared Modules (`/shared/`)
- `shared/currency.ts`: Single source of truth for `ILS / ₪`, precision rounding, and price formatting (`shared/__tests__/currency.test.ts`).
- `shared/types.ts`: Canonical `UserRole`, `OrderStatus`, `CourseLevel`, `VideoProvider`, `ManagedClient`, `CustomerContent`, `AdCampaign`, `Product`, `Course`, and API response types.
- `shared/validations.ts`: Shared Zod schemas (login, registration, checkout, coupons, products, courses) and `evaluateCodEligibility`.
- `shared/routeMetadata.ts`: Per-route Arabic SEO metadata rules (`shared/__tests__/routeMetadata.test.ts`).
- `shared/ssrTypes.ts`: Typed `SsrInitialDataPayload` interface shared between `server/services/ssr.service.ts` and `StoreContext.tsx`.

### 14.2 Infrastructure & Background Services (`server/services/`)
- **In-Process Intervals (`server/index.ts`):**
  - **Abandoned Cart Janitor (15 min):** Deletes `Order` where `status = 'PENDING'`, `paymentStatus = 'PENDING'`, and `createdAt < 30m ago`.
  - **Session Cleanup Worker (`sessionCleanup.ts`, 10 min):** Prunes expired/revoked `Session` and stale `ActivePlaybackSession` rows.
- **Task Queue (`taskQueue.service.ts`):** Lightweight in-memory async task queue helper for non-blocking background dispatches.
- **File & Storage Safety (`fileSafety.service.ts`, `storageSafety.service.ts`):** Enforces extension/MIME allowlists, filename sanitization, path traversal confinement inside `/uploads`, and chunk reassembly validation.
- **Logging (`server/index.ts`, `audit.service.ts`):** Unhandled Express errors append stack traces to `server-error.log`; security/admin actions persist in `AuditLog`, `ProductAuditLog`, `StreamAuditLog`, and `VaasWebhookLog`.
- **Client PDF & Reporting Utilities (`client/lib/pdfReportGenerator.ts`, `client/lib/certificatePrinter.ts`):** Generates Arabic/RTL receipts, analytics exports, and certificates via `jspdf`, `jspdf-autotable`, `html2canvas`, and `html-to-image`.

### 14.3 Automated Testing Infrastructure
- Three executable `tsx` verification scripts live in `shared/__tests__/`:
  - `shared/__tests__/seedAudit.test.ts` (`npm run test:seed`): Audits seeded DB consistency, RBAC/ReBAC isolation across `ManagedClient` assignments, encryption integrity, and production isolation guards.
  - `shared/__tests__/currency.test.ts`: Tests `ILS` rounding & currency formatting.
  - `shared/__tests__/routeMetadata.test.ts`: Verifies route metadata matching rules.
- **Coverage Gap (`Observed architectural pattern`):** No Jest/Vitest/Playwright unit, integration, or E2E test runner exists for React components, checkout/payment flows, or LMS session security controllers (`Unverified` execution status during this read-only audit).

---

## 15. Complete API & Route Inventory

### 15.1 Frontend Routes (`client/App.tsx`, `AdminRouter.tsx`, `ClientRouter.tsx`)

| Scope | Path Pattern | Layout / Guard | Target Entry Component |
| --- | --- | --- | --- |
| **Public Storefront & Academy** | `/`, `/shop`, `/product/:id`, `/courses`, `/courses/:slugOrId`, `/offers`, `/portfolio`, `/cart`, `/wishlist`, `/verify-certificate/:identifier?`, `/contact` | `PublicLayout` | `Home`, `Shop`, `ProductDetail`, `LmsCourses`, `LmsCourseDetail`, `Offers`, `Portfolio`, `Cart`, `Wishlist`, `VerifyCertificate`, `Contact` |
| **Checkout (Isolated)** | `/checkout`, `/thanks`, `/thank-you` | `CheckoutLayout` | `Checkout`, `Thanks` |
| **Auth** | `/login`, `/register`, `/forgot-password`, `/reset-password` | `PublicLayout` + `GuestOnlyRoute` | `Login`, `Register`, `ForgotPassword`, `ResetPassword` |
| **Email Verification & Errors** | `/verify-email`, `/401`, `/403`, `/500`, `/503`, `/offline`, `*` | `PublicLayout` / Standalone | `VerifyEmail`, Error pages, `NotFoundPage` |
| **Client Dashboard** | `/dashboard`, `/dashboard/courses`, `/dashboard/orders`, `/dashboard/certificates`, `/dashboard/schedule`, `/dashboard/account` | `ProtectedRoute` + `ClientLayout` | `ClientRouter` (`MyCourses`, `MyOrders`, `MyCertificates`, `ClientPublishingScheduleView`, `MyAccount`) |
| **Isolated Staff Portals** | `/editor/*`, `/designer/*`, `/writer/*`, `/ads/*` | `ProtectedRoute(requiredRole)` + `StaffPortalLayout` | `EditorPortal`, `DesignerPortal`, `WriterPortal`, `AdsPortal` |
| **Admin Portal** | `/admin/*` (Overview, Analytics, Store Analytics, LMS Analytics, Orders, Products, Categories, Offers, Coupons, Finance, Customers, LMS Studio `{curriculum, vaas, sessions, entitlements, assets, reviews}`, Scheduling, HR, Settings, Activity, Profile, Users, Permissions, Staff Reports, Workspaces) | `ProtectedRoute(adminOnly)` + `AdminLayout` + `DomainRouteGuard` | `AdminRouter` |

### 15.2 Backend API Endpoints (`/api/*` + SEO)

| Mount Prefix | Auth / Guard Middleware | Core Endpoints & Responsibilities |
| --- | --- | --- |
| **`/api/health` & SEO** | Public | `GET /api/health`, `GET /sitemap.xml`, `GET /robots.txt`, `GET /favicon.ico` |
| **`/api/auth`** | Public / `rejectIfAuthenticated` / `authenticateToken` | `POST /login`, `POST /login/verify-2fa`, `POST /register`, `POST /verify-email`, `POST /resend-verification`, `POST /refresh`, `POST /logout`, `GET /sessions`, `DELETE /sessions/:id`, `POST /sessions/logout-others`, `PUT /password`, `PUT /profile`, `GET /me`, `/password-recovery/*`, `/verification/*` |
| **`/api/store`** | Public / `authenticateToken` / `originProtection` / Limiters | `GET /products`, `/products/home-featured`, `/products/search`, `/products/:id`, `/categories`, `/offers`, `/portfolio`, `/portfolio/categories`, `/settings`, `/tax-settings`; `POST /products/init`, `/upload`, `GET /vault/:filename`, `POST /contact`, `/track-visit`, `/track-social`, `/courses/check-eligibility`, `/validate-coupon` (and `/coupons/*` aliases), `/guest-checkout`, `/orders`, `/orders/:id/cancel-pending`, `GET /orders/my`, `PUT /orders/:id/cancel`, `GET /messages/my` |
| **`/api/payment`** | `optionalPaymentAuth` / `authenticatePaymentRequest` / Webhook signature | `GET /config`, `POST /setup-transient-session`, `POST /checkout-and-pay`, `POST /create-order`, `POST /capture-order`, `POST /callback/cybersource` |
| **`/api/lms`** | `optionalAuth` / `authenticateToken` / `requireRole(["SUPER_ADMIN","ADMIN"])` / Stream & Webhook limiters | `GET /courses`, `/courses/featured`, `/courses/public`, `/courses/:slugOrId`, `/my-courses`, `/verify-certificate/:identifier`; `POST /enroll`, `/stream/token`, `/stream/heartbeat`, `/webhooks/:provider`; completion/progress & review routes (`completionRoutes`, `reviewRoutes`, `certificateRoutes`); admin shortcuts `/admin/courses`, `/admin/modules`, `/admin/lessons`, `/admin/certificates` |
| **`/api/client/account`** | `authenticateToken` + `accountGuard` | `PUT /profile`, `PUT /password`, `PUT /avatar` |
| **`/api/client/orders`** | `authenticateToken` + `ordersGuard` | `GET /my`, `PUT /:id/cancel` |
| **`/api/client/publishing`** | `authenticateToken` + ReBAC `clientUserId` | Client read/review/approval endpoints for their `ManagedClient` `CustomerContent` schedule |
| **`/api/admin/sse`** | SSE auth check (`server/routes/admin.ts:48`) | Real-time admin event stream |
| **`/api/admin/domain/store/*`** | `authenticateToken` + `requireAdmin` + `requirePermission` | `/orders`, `/products`, `/categories`, `/offers`, `/coupons`, `/finance`, `/health` |
| **`/api/admin/domain/lms/*`** | `authenticateToken` + `requireAdmin` + `requirePermission` | `/vaas` (providers, configs, diagnostic), `/sessions` (active streams, policies, IP alerts, revocations), `/curriculum` (courses, modules, lessons, tracks, quizzes), `/assets` (chunk upload, orphan references, Bunny sync), `/entitlements` (manual grant/extend/revoke/audit), `/certificates` (templates, manual issue, ledger, revoke), completion routes, `/analytics`, `/health` |
| **`/api/admin/domain/system/*`** | `authenticateToken` + `requireAdmin` + `requirePermission` | `/users`, `/settings` (`general`, `basic-info`, `appearance`, `payment`, `tax`, `infrastructure`, `integrations`, `social-media`, `control`), `/activity`, `/messages`, `/portfolio`, `/profile`, `/upload`, `/sudo`, `/health` |
| **`/api/admin/*` (Staff/Agency)** | `authenticateToken` + `requireStaff` + ReBAC inside controllers | `/customer-content`, `/ad-campaigns`, `/staff-reports`, `/notifications`, `/profile`, `/upload` |
| **`/api/admin/*` (Legacy Admin Mirrors)** | `authenticateToken` + `requireAdmin` *(bypasses `requirePermission`)* | `/employees`, `/customers`, `/orders`, `/finance`, `/users`, `/settings/*`, `/messages`, `/activity`, `/products`, `/offers`, `/categories`, `/portfolio`, `/coupons`, `/sudo`, `/vaas`, `/platform-assets`, `/assets`, `/cache`, `/store-analytics`, `/lms-analytics`, `/overview`, `/overview/finance` |

---

## 16. Shared Resource Reuse Matrix & Feature-to-Code Traceability Matrix

### 16.1 Shared Resource Reuse Index

| Shared Resource | Location | Consumers / Reuse Pattern |
| --- | --- | --- |
| **`fetchApi` HTTP Client** | `client/services/api.ts` | Used by all feature services (`storeService`, `adminService`, `authService`, `lmsService`, `hrService`, `lmsAnalytics.service`, `assets.service`, `curriculum.service`, `entitlements.service`, `sessions.service`, `vaas.service`). Handles auth headers, sudo token, 401 refresh lock, 503 redirects, and optional GET caching. |
| **SWR Global Config & Key Registry** | `client/lib/swrConfig.ts`, `client/lib/swrKeys.ts` | Shared across LMS sub-modules (`assets`, `sessions`, `vaas`), `Orders.tsx`, `StoreAnalyticsPage.tsx`, `LmsAnalyticsPage.tsx`. |
| **`Portal` Component** | `client/components/Portal.tsx` | Used by all top-layer dialogs across `CurriculumManagementView`, `CertificateTemplatesPage`, `EntitlementsView`, `SessionsControlView`, `IpAlertsPage`, `CourseReviewsManagementView`, `VaasManagementView`, `CustomerDetailPage`, `CartDrawer`. |
| **`MediaPickerModal` & `VideoThumbnail`** | `client/components/media/*` | Shared across Product editor, Portfolio editor, Course/Lesson thumbnails, Site appearance settings, and LMS Assets studio. |
| **`CheckoutCalculationService`** | `server/services/checkoutCalculation.service.ts` | Reused by `/api/payment/setup-transient-session`, `/api/payment/checkout-and-pay`, `/api/store/guest-checkout`, `/api/store/orders`, and coupon pre-calculations. |
| **`EntitlementsService` & `CoursePurchaseGuard`** | `server/services/lms/*` | Invoked atomically during checkout, payment capture, CyberSource callback, admin manual grants, and `/api/store/courses/check-eligibility`. |
| **`AuditService`** | `server/services/security/audit.service.ts` | Invoked by auth flows, RBAC permission edits, cache/control center toggles, LMS entitlement mutations, session revocations, and certificate revocations. |

### 16.2 Feature-to-Code Traceability Matrix

| Feature Workflow | Frontend Entry & UI | Client Service / Context | Backend Route -> Service -> DB |
| --- | --- | --- | --- |
| **Storefront Browse & Search** | `Home.tsx`, `Shop.tsx`, `ProductDetail.tsx`, `ProductCard.tsx`, `Navbar.tsx` | `StoreContext`, `storeService.ts` | `GET /api/store/products*`, `SsrService`, `publishingCache.ts` -> `Product`, `Category` |
| **Atomic Checkout & Payment** | `Checkout.tsx`, `UnifiedCheckoutConsole.tsx`, `InlineCyberSourceCard.tsx`, `InlinePayPalPayment.tsx` | `StoreContext`, `storeService.ts` | `POST /api/payment/{setup-transient-session,checkout-and-pay}` -> `CheckoutCalculationService`, `PaymentFactory` -> `Order`, `OrderItem`, `CourseEnrollment` |
| **Admin Order & Invoice Ops** | `Orders.tsx`, `InvoiceDetails.tsx`, `FinanceTab.tsx` | `adminService.ts`, SWR | `/api/admin/domain/store/{orders,finance}` -> `Order`, `OrderStatusHistory`, `financialService.ts` |
| **LMS Video Streaming & Security** | `LmsCourseDetail.tsx`, `MyCourses.tsx`, `SecureVideoPlayer.tsx`, `SessionsControlView.tsx`, `DeviceLimitsPage.tsx` | `lmsService.ts`, `sessions.service.ts` | `POST /api/lms/stream/{token,heartbeat}`, `/api/admin/domain/lms/sessions/*` -> `EntitlementsService`, `VaasProviderFactory`, `SessionSecurityPolicy` -> `ActivePlaybackSession`, `StreamAuditLog` |
| **Accreditation & Verification** | `CertificateTemplatesPage.tsx`, `CourseCertificatesAccreditationTab.tsx`, `MyCertificates.tsx`, `VerifyCertificate.tsx`, `CertificateViewer.tsx` | `curriculum.service.ts`, `lmsService.ts`, `certificatePrinter.ts` | `/api/admin/domain/lms/certificates/*`, `GET /api/lms/verify-certificate/:id` -> `CertificateController`, `CertificateService` -> `CertificateTemplate`, `IssuedCertificate` |
| **Agency Content & Ads Ops** | `CustomerDetailPage.tsx`, `PublishingSchedulePage.tsx`, `Weekly/MonthlyScheduleMatrixView.tsx`, `Editor/Designer/Writer/AdsPortal.tsx` | `adminService.ts`, `client/components/ads/*` | `/api/admin/{customer-content,ad-campaigns,staff-reports}`, `/api/client/publishing` -> `ManagedClient`, `CustomerContent`, `AdCampaign`, `StaffDailyReport` |
| **HR & Payroll Ledger** | `EmployeesPage.tsx`, `MonthlyAttendanceMatrix.tsx`, `DailyAchievementsLog.tsx`, `PaymentFormModal.tsx` | `hrService.ts`, `pdfReportGenerator.ts` | `/api/admin/employees/*` -> `Employee`, `EmployeePayment`, `EmployeeAttendance`, `EmployeeAchievement` |

---

## 17. Confirmed Architectural Risks, Bugs, Duplications & Technical Debt

### 17.1 Security & Access Control Risks
1. **Unconditional JWT Signing Secret Fallback (`server/config/security.config.ts`) — CRITICAL (`Observed architectural pattern`):** While `security.config.ts` warns in production when `JWT_SECRET` is absent, fallback derivation / defaults (`SETTINGS_ENCRYPTION_KEY` falling back to deterministic `JWT_SECRET` hash in `encryption.service.ts`) risk key coupling or weak dev defaults if misconfigured in deployment.
2. **Legacy Flat Admin Aliases Bypass Fine-Grained `requirePermission` (`server/routes/admin.ts:132-149`) — HIGH (`Observed architectural pattern`):** Routes mounted directly on `/api/admin/{orders,users,settings,finance,...}` are protected by `requireAdmin` (role check for `ADMIN`/`SUPER_ADMIN`), whereas `/api/admin/domain/{store,lms,system}/*` enforce granular `requirePermission(slug, domain)` checks. An `ADMIN` without explicit `system:rbac:manage` or `store:finance:read` permissions could still reach legacy paths unless frontend-hidden routes are identically guarded on the server.
3. **`.env.example` Contains Non-Placeholder Credential Strings — HIGH (`Observed architectural pattern`):** `/.env.example` contains realistic DB URI, JWT, and field-encryption key strings rather than placeholder tokens. Treat any historical values in `.env.example` as compromised and rotate before production use.
4. **Admin SSE Authentication Edge (`server/routes/admin.ts:48`) — MEDIUM (`Observed architectural pattern`):** `router.get("/sse", ...)` is registered above `router.use(authenticateToken)` to support EventSource token passing; verify strict session revocation parity with `authenticateToken`.
5. **Dual Order Route Compatibility (`server/routes/store.ts:2111-2113` & `server/routes/client/ordersRoutes.ts`) — LOW (`Observed architectural pattern`):** Client orders/cancellation handlers are mounted under both `/api/client/orders/*` (with `ordersGuard`) and `/api/store/orders/*` (re-exporting controller methods directly).

### 17.2 Confirmed Bugs & Functional Defects
1. **Broken Tailwind Typo Classes in Customer & Invoice Views (`CustomerDetailPage.tsx`, `InvoiceDetails.tsx`) — LOW/MEDIUM (`Observed architectural pattern`):** Both files contain invalid merged Tailwind class tokens such as `bg-emerald-700lue-600` (from an automated `indigo`/`blue` -> `emerald` string replacement), causing button backgrounds to render transparent in production builds.
2. **Low-Contrast Dark Text on Dark Surfaces (`ProductShareMenu.tsx`, modals across older views) — LOW (`Observed architectural pattern`):** Text classes targeting dark text inside `#0e0e0e`/dark containers or missing explicit `text-slate-900` inside light input controls have been patched incrementally but require a systematic contrast sweep.
3. **`CourseEnrollment` Cancelled Pill Count vs. Server Stats Mismatch (`client/pages/admin/views/lms/entitlements/EntitlementsView.tsx:478, 816`) — LOW (`Observed architectural pattern`):** `EntitlementsView.tsx` folds server `stats.cancelled` into `suspendedCount` and computes the `"ملغي (CANCELLED)"` filter tab count from the current page slice (`enrollments.filter(...)`) instead of a server-wide total.
4. **Paginated Slice Totals Displayed as Catalog Totals (`client/pages/admin/views/lms/curriculum/CurriculumManagementView.tsx:673-674`) — LOW (`Observed architectural pattern`):** While `totalCoursesCount` and `publishedCoursesCount` read `backendStats`, `totalEnrolledStudents` and `totalLessonsInCatalog` sum only the currently paginated `courses` array.
5. **DRM Mode Default Key Mismatch Between VaaS Tabs (`VaasManagementView.tsx` vs `WatermarkingRulesPage.tsx` vs `vaas.types.ts`) — MEDIUM (`Observed architectural pattern`):** `VaasManagementView.tsx:1077` & `vaas.types.ts` specify `drmMode: 'DYNAMIC_HMAC'`, while `WatermarkingRulesPage.tsx` initializes/falls back to `'DYNAMIC_TOKEN'`, risking config drift when saving watermark rules on an unconfigured provider.
6. **Hardcoded Placeholder Tag Labels vs Template Persistence (`WatermarkingRulesPage.tsx`) — LOW (`Observed architectural pattern`):** Watermark text lines (`{USER_NAME}`, `{CLIENT_IP}`, etc.) render previewed tag templates in local state, while `saveVaasConfig` only sends numeric/color/interval/boolean watermark settings in several code paths.
7. **`DELETE` Request with JSON Body (`CertificateTemplatesPage.tsx`) — LOW (`Observed architectural pattern`):** Deleting a template passes `{ targetTemplateId }` inside a `DELETE` request body (`fetchApi`), which some intermediate proxies/CDNs strip unless converted to query param or `POST`.
8. **Silent Base64 `FileReader` Fallback in Certificate Studio (`CertificateTemplatesPage.tsx`) — MEDIUM (`Observed architectural pattern`):** If `POST /admin/upload` fails during template logo/background upload, `uploadFileToService` falls back to storing an inline Base64 Data URL directly inside `CertificateTemplate` MySQL columns, bloating payloads and DB rows.

### 17.3 Structural Duplications & Technical Debt
1. **Triple Client-Side Caching Architecture (`api.ts` GET cache vs `SWR` vs `Map` caches in `entitlements.service.ts` & `curriculum.service.ts`) (`Observed architectural pattern`):** Standardizing entirely on SWR (or explicit cache policies) would eliminate stale cross-tab state and unused token lookups (e.g., unused `localStorage.getItem("token")` in `entitlements.service.ts:28`).
2. **Legacy Monolithic Routers vs. Modular Architecture (`server/routes/store.ts` [2,150 lines] & `payment.ts` [1,328 lines] vs. `server/modules/lms/*`) (`Observed architectural pattern`).**
3. **Single-Process In-Memory Caches (`settingsCache`, `publishingCache`, `userSecurityCache`, `contextSecurityMiddleware`, `rateLimit`) (`Observed architectural pattern`):** Horizontal multi-node scaling requires Redis/shared store backing to preserve cache consistency, IP bans, and SSE fanout.
4. **Partially Disabled Roadmap Modules (`QuizManagerPage.tsx`, `TrackBuilderPage.tsx`) (`Explicitly documented but not enforced`):** Schema models (`LearningTrack`, `QuizSubmission`) and `curriculum.service.ts` endpoints exist, while admin UI pages render blurred placeholders behind a `"قسم معطل بالكامل"` lock overlay.
5. **Multi-Locale Formatting Drift (`ar-EG` vs `ar-SA` vs `en-US`) & Mixed Dual Portal/Admin Staff Dashboards (`/staff/*` vs `/admin/workspaces/*`) (`Observed architectural pattern`).**

---

## 18. Audit Coverage Matrix

All files in the repository were inventoried and verified during this read-only audit:

| Directory / Area | File Count | Inspection Coverage | Primary Audited Artifacts |
| --- | --- | --- | --- |
| **Root Config & Entry** | 8 files | `100%` | `package.json`, `tsconfig.json`, `vite.config.ts`, `server.ts`, `index.html`, `.env.example`, `README.md`, `metadata.json` |
| **`/docs`** | 1 file | `100%` | `SEED_GUIDE_AR.md` |
| **`/prisma`** | 11 files | `100%` | `schema.prisma` (49 models + 1 enum), `purge.ts`, `seed.ts`, `seedEmployees.ts`, `seed/data/devAccounts.ts`, `seed/utils.ts`, 5 `seed/modules/*.seed.ts`, `0001_migrate_currency_sar_to_ils.sql` |
| **`/shared`** | 8 files | `100%` | `currency.ts`, `types.ts`, `validations.ts`, `routeMetadata.ts`, `ssrTypes.ts`, 3 test suites under `shared/__tests__/*` |
| **`/server` (Core, Config, Middlewares, Models, Utils, DTOs, Validations)** | 32 files | `100%` | `index.ts`, `security.config.ts`, `prisma.ts`, all 9 middlewares, `geo.ts`, `lmsAnalytics.dto.ts`, `storeAnalytics.dto.ts`, all 5 validation modules |
| **`/server/services`** | 30 files | `100%` | Checkout, Coupon, Tax, Financial, GuestAuth, Payment (`PaymentFactory`, `PayPal`, `CyberSource`), `paypalService`, LMS (`entitlementService`, `vaasProvider`, `coursePurchaseGuard`), Security (`audit`, `encryption`, `fingerprint`, `userSecurityCache`), Caches, `seo.service`, `ssr.service`, `mail`, `notification`, `fileSafety`, `storageSafety`, `analytics`, `bootstrapUsers`, `sessionCleanup`, `taskQueue`, 4 admin analytics/settings services |
| **`/server/controllers` & `/server/routes`** | 66 files | `100%` | `auth.ts`, `password-recovery`, `verification`, `store.ts`, `payment.ts`, `lms.routes.ts`, `seo.routes.ts`, `client/{account,orders,schedule}`, `admin.ts`, `admin/domains/{lms,store,system}`, `admin/settings/*` (10), `admin/{activity,sudo,employees,customers,orders,finance,users,messages,products,offers,categories,portfolio,coupons,customerContent,adCampaigns,staffReports,notification,profile,upload,vaas,platformAssets,cache}` |
| **`/server/modules/lms`** | 32 files | `100%` | `assets`, `certificates`, `completion`, `curriculum`, `entitlements`, `reviews`, `sessions`, `vaas` |
| **`/client` (Core, Context, Hooks, Lib, Services, Utils, Layouts)** | 30 files | `100%` | `main.tsx`, `App.tsx`, `index.css`, `images.d.ts`, 3 contexts, `useBunnyUploader`, `useSudoMode`, `CheckoutLayout`, 6 libs (`swrConfig`, `swrKeys`, `routePrefetch`, `pdfReportGenerator`, `certificatePrinter`, `packageUtils`, `utils`), 7 services, 4 utils |
| **`/client/components`** | 38 files | `100%` | Global chrome, `Portal`, `ErrorBoundary`, `RouteFallback`, `RouteMetadataManager`, `SeoHead`, `checkout/*` (9), `lms/*` (5), `media/*` (3), `ads/*`, `vectors/*` |
| **`/client/pages` (Public, Auth, Errors, Client, Staff)** | 40 files | `100%` | 13 public pages + `background.jfif`, 6 auth pages, 7 error pages/index, 7 client portal files, 6 staff portal files |
| **`/client/pages/admin` (Core, Top-Level Views, HR, Scheduling, Settings, Workspaces, LMS Studio)** | 83 files | `100%` | `AdminRouter`, `DomainRouteGuard`, `permissions.config`, `AdminLayout`, 24 top-level views, 8 HR, 4 scheduling, 8 settings, 4 workspaces, 30 LMS Studio files (`assets`, `curriculum`, `entitlements`, `reviews`, `sessions`, `vaas`, `LmsAdminContainer`, `LmsRoadmapCards`) |
| **Static Media (`/public/assets`, `/src/assets`)** | 17 assets | Indexed | 14 PNGs under `public/assets/aistudio/`, 3 images under `src/assets/images/` |

---

*End of AZAI Platform Comprehensive Application Architecture & Technical Reference (`APPLICATION_ARCHITECTURE_REFERENCE.md`). Strictly read-only audit; no application runtime code was modified.*
