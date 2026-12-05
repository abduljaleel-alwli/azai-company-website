import { Router, Request, Response } from "express";
import prisma from "../models/prisma.js";

const router = Router();

function getBaseUrl(req: Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, "");
  }
  const host = req.get("x-forwarded-host") || req.get("host") || "localhost:3000";
  const protocol = req.get("x-forwarded-proto") || req.protocol || "https";
  return `${protocol}://${host}`.replace(/\/+$/, "");
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return new Date().toISOString().split("T")[0];
  try {
    return new Date(date).toISOString().split("T")[0];
  } catch (e) {
    return new Date().toISOString().split("T")[0];
  }
}

// 1. Dynamic Sitemap Generator (XML)
router.get("/sitemap.xml", async (req: Request, res: Response) => {
  try {
    const baseUrl = getBaseUrl(req);

    // Fetch live courses, products, and portfolio items
    const [courses, products, portfolios] = await Promise.all([
      prisma.course.findMany({
        where: { isPublished: true },
        select: { id: true, slug: true, updatedAt: true }
      }),
      prisma.product.findMany({
        where: { isArchived: false },
        select: { id: true, updatedAt: true }
      }),
      prisma.portfolio.findMany({
        where: { status: "PUBLISHED" },
        select: { id: true, updatedAt: true }
      })
    ]);

    const staticRoutes = [
      { path: "", priority: "1.0", changefreq: "daily" },
      { path: "/shop", priority: "0.9", changefreq: "daily" },
      { path: "/courses", priority: "0.9", changefreq: "daily" },
      { path: "/offers", priority: "0.8", changefreq: "weekly" },
      { path: "/portfolio", priority: "0.8", changefreq: "weekly" },
      { path: "/verify-certificate", priority: "0.7", changefreq: "monthly" },
      { path: "/contact", priority: "0.7", changefreq: "monthly" },
    ];

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

    // Static Pages
    for (const route of staticRoutes) {
      xml += `  <url>\n`;
      xml += `    <loc>${baseUrl}${route.path}</loc>\n`;
      xml += `    <lastmod>${formatDate(new Date())}</lastmod>\n`;
      xml += `    <changefreq>${route.changefreq}</changefreq>\n`;
      xml += `    <priority>${route.priority}</priority>\n`;
      xml += `  </url>\n`;
    }

    // Dynamic Courses
    for (const course of courses) {
      const courseUrl = `${baseUrl}/courses/${course.slug || course.id}`;
      xml += `  <url>\n`;
      xml += `    <loc>${courseUrl}</loc>\n`;
      xml += `    <lastmod>${formatDate(course.updatedAt)}</lastmod>\n`;
      xml += `    <changefreq>weekly</changefreq>\n`;
      xml += `    <priority>0.85</priority>\n`;
      xml += `  </url>\n`;
    }

    // Dynamic Products
    for (const product of products) {
      const productUrl = `${baseUrl}/product/${product.id}`;
      xml += `  <url>\n`;
      xml += `    <loc>${productUrl}</loc>\n`;
      xml += `    <lastmod>${formatDate(product.updatedAt)}</lastmod>\n`;
      xml += `    <changefreq>weekly</changefreq>\n`;
      xml += `    <priority>0.80</priority>\n`;
      xml += `  </url>\n`;
    }

    xml += `</urlset>`;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=14400"); // Cache for 1 hour
    res.setHeader("X-Robots-Tag", "noindex"); // Do not index the sitemap file itself as search results
    return res.send(xml);
  } catch (error) {
    console.error("Error generating sitemap.xml:", error);
    return res.status(500).send("Error generating sitemap");
  }
});

// 2. Dynamic Robots.txt Generator
router.get("/robots.txt", async (req: Request, res: Response) => {
  try {
    const baseUrl = getBaseUrl(req);
    
    // Check if site is under global maintenance
    const siteSettings = await prisma.siteSettings.findUnique({
      where: { id: "CURRENT_SITE_SETTINGS" }
    });

    let robots = "";
    if (siteSettings?.maintenanceMode) {
      robots = `# Global Maintenance Mode Active\nUser-agent: *\nDisallow: /\n`;
    } else {
      robots = `# Production Robots Configuration\nUser-agent: *\n`;
      robots += `Allow: /\n`;
      robots += `Allow: /shop\n`;
      robots += `Allow: /courses\n`;
      robots += `Allow: /product/\n`;
      robots += `Allow: /courses/\n`;
      robots += `Allow: /offers\n`;
      robots += `Allow: /portfolio\n`;
      robots += `Allow: /contact\n`;
      robots += `Allow: /verify-certificate\n`;
      robots += `\n# Disallow Private & Admin Areas\n`;
      robots += `Disallow: /admin/\n`;
      robots += `Disallow: /dashboard/\n`;
      robots += `Disallow: /api/\n`;
      robots += `Disallow: /checkout\n`;
      robots += `Disallow: /cart\n`;
      robots += `Disallow: /wishlist\n`;
      robots += `Disallow: /login\n`;
      robots += `Disallow: /register\n`;
      robots += `Disallow: /forgot-password\n`;
      robots += `Disallow: /reset-password\n`;
      robots += `Disallow: /verify-email\n`;
      robots += `Disallow: /uploads/temp/\n`;
      robots += `\n# Host & Dynamic Sitemap\n`;
      robots += `Sitemap: ${baseUrl}/sitemap.xml\n`;
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=86400"); // Cache for 24h
    return res.send(robots);
  } catch (error) {
    console.error("Error generating robots.txt:", error);
    return res.status(500).send("User-agent: *\nAllow: /\n");
  }
});

export default router;
