import "dotenv/config";
import "./models/prisma.js";
import { SECURITY_CONFIG } from "./config/security.config.js";

if (!process.env.DATABASE_URL) {
  console.warn("WARNING: Environment variable DATABASE_URL is missing from configuration.");
}

import express from "express";
import compression from "compression";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin.js";
import storeRoutes from "./routes/store.js";
import clientAccountRoutes from "./routes/client/accountRoutes.js";
import clientOrdersRoutes from "./routes/client/ordersRoutes.js";
import { clientScheduleRouter } from "./routes/client/scheduleRoutes.js";
import paymentRoutes from "./routes/payment.js";
import lmsRoutes from "./routes/lms.routes.js";
import seoRoutes from "./routes/seo.routes.js";
import { SeoService } from "./services/seo.service.js";
import { SsrService } from "./services/ssr.service.js";
import prisma from "./models/prisma.js";

import { initSettingsCache } from "./services/settingsCache.js";
import { ensurePortalAccountsExist } from "./services/bootstrapUsers.js";
import { maintenanceModeMiddleware } from "./middlewares/securityControls.js";
import { contextSecurityMiddleware } from "./middlewares/contextRateLimiter.js";
import { runSessionCleanup } from "./services/sessionCleanup.js";

async function startServer() {
  initSettingsCache().catch((err) => {
    console.warn("Notice: Initial settings cache deferred:", err?.message || err);
  });
  ensurePortalAccountsExist().catch((err) => {
    console.warn("Notice: Portal accounts bootstrap deferred:", err?.message || err);
  });
  if (process.env.NODE_ENV === 'production') {
    // Disable debug logs in production
    console.log = () => {};
    console.info = () => {};
    console.debug = () => {};
  }

  const app = express();
  app.set("trust proxy", 1);
  const PORT = Number(process.env.PORT) || 3000;
  
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "img-src": [
          "'self'", 
          "data:", 
          "blob:",
          "https:",
          "http:"
        ],
        "media-src": [
          "'self'",
          "blob:",
          "data:",
          "https:",
          "http:"
        ],
        "connect-src": [
          "'self'",
          "wss:",
          "ws:",
          "https:",
          "http:",
          "https://*.cybersource.com",
          "https://testup.cybersource.com",
          "https://up.cybersource.com",
          "https://testflex.cybersource.com",
          "https://flex.cybersource.com",
          "https://jstest.cybersource.com",
          "https://js.cybersource.com",
          "https://*.cardinalcommerce.com",
          "https://*.modirum.com",
          "https://*.visa.com",
          "https://vasdemos.visa.com"
        ],
        "script-src": [
          "'self'",
          "'unsafe-inline'",
          "'unsafe-eval'",
          "https://cdn.jsdelivr.net",
          "https://www.paypal.com",
          "https://*.paypal.com",
          "https://*.paypalobjects.com",
          "https://*.cybersource.com",
          "https://testup.cybersource.com",
          "https://up.cybersource.com",
          "https://testflex.cybersource.com",
          "https://flex.cybersource.com",
          "https://jstest.cybersource.com",
          "https://js.cybersource.com",
          "https://testsecureacceptance.cybersource.com",
          "https://secureacceptance.cybersource.com",
          "https://*.cardinalcommerce.com",
          "https://*.modirum.com",
          "https://*.visa.com",
          "https://vasdemos.visa.com",
          "https://pay.google.com",
          "https://applepay.cdn-apple.com",
          "https://player.vdocipher.com",
          "https://iframe.mediadelivery.net",
          "https://*.cloudflarestream.com",
          "https://www.youtube.com",
          "https://s.ytimg.com",
          "https://player.vimeo.com"
        ],
        "form-action": [
          "'self'",
          "https://*.cybersource.com",
          "https://testup.cybersource.com",
          "https://up.cybersource.com",
          "https://testsecureacceptance.cybersource.com",
          "https://secureacceptance.cybersource.com",
          "https://*.cardinalcommerce.com",
          "https://*.modirum.com",
          "https://*.visa.com",
          "https://www.paypal.com",
          "https://*.paypal.com"
        ],
        "frame-src": [
          "'self'",
          "https://www.paypal.com",
          "https://*.paypal.com",
          "https://*.cybersource.com",
          "https://testup.cybersource.com",
          "https://up.cybersource.com",
          "https://testflex.cybersource.com",
          "https://flex.cybersource.com",
          "https://jstest.cybersource.com",
          "https://js.cybersource.com",
          "https://testsecureacceptance.cybersource.com",
          "https://secureacceptance.cybersource.com",
          "https://*.cardinalcommerce.com",
          "https://*.modirum.com",
          "https://*.visa.com",
          "https://vasdemos.visa.com",
          "https://pay.google.com",
          "https://video.bunnycdn.com",
          "https://iframe.mediadelivery.net",
          "https://*.mediadelivery.net",
          "https://*.cloudflarestream.com",
          "https://iframe.videodelivery.net",
          "https://*.videodelivery.net",
          "https://player.vdocipher.com",
          "https://*.vdocipher.com",
          "https://www.youtube.com",
          "https://www.youtube-nocookie.com",
          "https://player.vimeo.com",
          "https:",
          "http:"
        ],
        "frame-ancestors": ["*"]
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: false,
    frameguard: false,
  }));

  // Restrict CORS using ALLOWED_ORIGINS with dynamic allowlist for known preview/app hosts
  const explicitOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
    : [];
  const allowAllOrigins = explicitOrigins.includes('*');
  const configuredOrigins = new Set<string>([
    ...explicitOrigins.filter(o => o !== '*'),
    ...(process.env.APP_URL ? [process.env.APP_URL.trim()] : []),
  ]);

  const corsOptions = {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true);
      if (allowAllOrigins || configuredOrigins.has(origin)) {
        return callback(null, true);
      }
      try {
        const parsedOrigin = new URL(origin);
        const host = parsedOrigin.hostname.toLowerCase();
        if (
          host === 'localhost' ||
          host === '127.0.0.1' ||
          host.endsWith('.run.app') ||
          host.endsWith('.web.app') ||
          host.endsWith('.firebaseapp.com') ||
          host.endsWith('.aistudio.google.com')
        ) {
          return callback(null, true);
        }
      } catch {
        return callback(new Error('Invalid CORS origin'));
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Idempotency-Key', 'X-Idempotency-Key', 'x-sudo-token']
  };
  app.use(cors(corsOptions));

  app.use(compression());
  app.use(express.json({ limit: "5mb", verify: (req: any, res, buf) => { req.rawBody = buf.toString(); } }));
  app.use(express.urlencoded({ limit: "5mb", extended: true }));
  
  // Enterprise Context-Aware Firewall: Detects repeated violations & quenches abusive IPs
  app.use(contextSecurityMiddleware);

  // Global API rate limiting
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 3000, // High limit for rich full-stack SPA and media asset workflows
    message: { error: "Too many requests from this IP, please try again later" },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req: any) => {
      return req.user?.id ? `user_${req.user.id}` : (req.ip || "127.0.0.1");
    },
    skip: (req: any) => {
      // Exclude preflight CORS and direct video uploads/asset operations from standard API throttling
      if (req.method === "OPTIONS") return true;
      if (req.path.includes("/direct-upload") || req.path.includes("/lms/assets") || req.path.includes("/upload")) return true;
      return false;
    },
  });
  app.use("/api/", apiLimiter);

  app.use(maintenanceModeMiddleware);

  const uploadsRootDir = path.resolve(process.cwd(), "uploads");
  app.use("/uploads", (req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    const ext = path.extname(req.path || "").toLowerCase();
    if (ext === ".svg" || ext === ".html" || ext === ".htm" || ext === ".xhtml" || ext === ".xml") {
      res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }
    next();
  }, express.static(uploadsRootDir));

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/store", storeRoutes);
  app.use("/api/payment", paymentRoutes);
  app.use("/api/client/account", clientAccountRoutes);
  app.use("/api/client/orders", clientOrdersRoutes);
  app.use("/api/client/publishing", clientScheduleRouter);
  app.use("/api/lms", lmsRoutes);

  // Enterprise Cybersecurity Protocols & Header Enforcement
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (process.env.NODE_ENV === "production") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    }
    next();
  });

  // Dynamic Sitemap & Robots.txt Routes
  app.use(seoRoutes);

  // Dynamic Browser Favicon Direct Request Handler (Cached via SeoService settings cache)
  app.get("/favicon.ico", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "public, max-age=3600");
      const siteSettings = await SeoService.getCachedSiteSettings();
      if (siteSettings?.favicon) {
        const fav = siteSettings.favicon;
        if (fav.startsWith("http://") || fav.startsWith("https://")) {
          return res.redirect(302, fav);
        }
        if (fav.startsWith("/uploads/")) {
          const safeRel = fav.replace(/^\/+/, "");
          const filePath = path.resolve(process.cwd(), safeRel);
          if (filePath.startsWith(uploadsRootDir + path.sep) && fs.existsSync(filePath)) {
            return res.sendFile(filePath);
          }
        }
        if (fav.startsWith("/")) {
          const distRootDir = path.resolve(process.cwd(), "dist");
          const safeRel = fav.replace(/^\/+/, "");
          const clientDistPath = path.resolve(distRootDir, safeRel);
          if (clientDistPath.startsWith(distRootDir + path.sep) && fs.existsSync(clientDistPath)) {
            return res.sendFile(clientDistPath);
          }
        }
      }
      const defaultFav = path.join(process.cwd(), "dist", "favicon.ico");
      if (fs.existsSync(defaultFav)) {
        return res.sendFile(defaultFav);
      }
      return res.status(204).end();
    } catch {
      return res.status(204).end();
    }
  });

  // Fallback 404 handler for unmatched API routes
  app.all("/api/*", (req, res) => {
    res.status(404).json({
      error: "مسار طلب API غير موجود أو تم تحريكه",
      code: "API_NOT_FOUND",
      path: req.path
    });
  });

  // Universal SSR / SEO Pre-render HTML Transformation Handler
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { port: 24678 }
      },
      appType: "custom",
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      // Ignore static uploads or API calls
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        return next();
      }
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const rawTemplate = await fs.promises.readFile(templatePath, 'utf-8');

        // Run Vite transform, SEO resolution, and SSR hydration data pre-fetch in parallel
        const [template, seoMetadata, ssrResult] = await Promise.all([
          vite.transformIndexHtml(url, rawTemplate),
          SeoService.resolveMetadata(req.path, req),
          SsrService.renderRouteHtml(req.path, req, { dataOnly: true })
        ]);

        // Inject Pre-rendered State and SEO Payload
        const serializedDataScript = SsrService.serializeInitialData(ssrResult.initialData);
        const renderedTemplate = template.replace('</body>', `  ${serializedDataScript}\n  </body>`);
        const finalHtml = SeoService.injectSeoIntoHtml(renderedTemplate, seoMetadata);
        const statusCode = ssrResult.statusCode || seoMetadata.statusCode || 200;
        res.status(statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    const templatePath = path.join(distPath, 'index.html');
    let cachedProdTemplate: string | null = fs.existsSync(templatePath)
      ? fs.readFileSync(templatePath, 'utf-8')
      : null;

    // Serve static assets from dist
    app.use(express.static(distPath, { index: false, maxAge: "1d" }));

    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        return next();
      }
      try {
        if (!cachedProdTemplate) {
          if (!fs.existsSync(templatePath)) {
            return res.status(404).send('Application build not found.');
          }
          cachedProdTemplate = await fs.promises.readFile(templatePath, 'utf-8');
        }

        // Run SEO resolution and SSR hydration data pre-fetch concurrently
        const [seoMetadata, ssrResult] = await Promise.all([
          SeoService.resolveMetadata(req.path, req),
          SsrService.renderRouteHtml(req.path, req, { dataOnly: true })
        ]);

        const serializedDataScript = SsrService.serializeInitialData(ssrResult.initialData);
        const renderedTemplate = cachedProdTemplate.replace('</body>', `  ${serializedDataScript}\n  </body>`);
        const finalHtml = SeoService.injectSeoIntoHtml(renderedTemplate, seoMetadata);
        const statusCode = ssrResult.statusCode || seoMetadata.statusCode || 200;
        res.status(statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
      } catch (e) {
        next(e);
      }
    });
  }

  // Global Error Handler for zero-trust security
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(`[Error] ${req.method} ${req.url}:`, err);
    fs.promises.appendFile("server-error.log", `${new Date().toISOString()} ${req.method} ${req.url}: ${err?.stack || String(err)}\n`).catch(() => {});
    
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: "حجم الطلب كبير جداً. يرجى تقليل حجم البيانات المرفقة." });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: "البيانات المرسلة غير صالحة." });
    }
    
    if (err.name === 'ZodError') {
      return res.status(400).json({ 
        error: "بيانات الإدخال غير صالحة",
        issues: err.errors
      });
    }
    
    const APP_DEBUG = process.env.APP_DEBUG === 'true';
    
    if (APP_DEBUG) {
      res.status(500).json({ 
        error: err.message || "Internal Server Error",
        stack: err.stack,
        path: req.path
      });
    } else {
      res.status(500).json({ error: "500 Internal Server Error - Something went wrong" });
    }
  });

  app.listen(PORT, "0.0.0.0", () => {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`Server running on http://localhost:${PORT}`);
    }

    // Start Abandoned Cart Janitor
    setInterval(async () => {
      try {
        const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
        const deleted = await prisma.order.deleteMany({
          where: {
            status: 'PENDING',
            paymentStatus: 'PENDING',
            createdAt: {
              lt: thirtyMinutesAgo
            }
          }
        });
        if (deleted.count > 0 && process.env.NODE_ENV !== 'production') {
          console.log(`🧹 Abandoned Cart Janitor: Cleared ${deleted.count} stale PENDING orders.`);
        }
      } catch (e) {
        console.error("Janitor Error:", e);
      }
    }, 15 * 60 * 1000); // Run every 15 minutes

    // Start Native DB Session & Security Cleanup Worker
    setInterval(async () => {
      try {
        const result = await runSessionCleanup();
        if ((result.prunedUserSessions > 0 || result.prunedPlaybackSessions > 0) && process.env.NODE_ENV !== 'production') {
          console.log(`🔒 Session Janitor: Pruned ${result.prunedUserSessions} web sessions & ${result.prunedPlaybackSessions} playback sessions.`);
        }
      } catch (e) {
        console.error("Session Janitor Error:", e);
      }
    }, 10 * 60 * 1000); // Run every 10 minutes
  });
}

startServer().catch((err) => {
  console.error("Fatal error during server startup:", err);
});
 