import React, { useEffect } from "react";
import { useStore } from "@client/context/StoreContext";

export interface SeoHeadProps {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  type?: "website" | "article" | "product";
  canonicalUrl?: string;
  robots?: string;
  jsonLd?: Record<string, any> | Record<string, any>[];
  exactTitle?: boolean;
}

export const SeoHead: React.FC<SeoHeadProps> = ({
  title,
  description,
  keywords,
  image,
  type = "website",
  canonicalUrl,
  robots = "index, follow",
  jsonLd,
  exactTitle = false,
}) => {
  const { settings } = useStore();

  useEffect(() => {
    const siteName = settings?.siteName || "المنصة";
    
    // Resolve final document title with zero duplicate siteName risk
    let finalTitle = "";
    if (exactTitle && title) {
      finalTitle = title;
    } else if (title) {
      finalTitle = title.includes(siteName) ? title : `${title} | ${siteName}`;
    } else {
      // Preserve SSR server-rendered title if available, otherwise fallback to siteName
      finalTitle = (typeof document !== 'undefined' && document.title && document.title.trim())
        ? document.title
        : siteName;
    }

    const finalDesc = description || settings?.metaDescription || (settings?.siteName ? `${settings.siteName} - المنصة الرائدة للتدريب المتخصص والمنتجات الحرفية والحلول المتكاملة.` : "المنصة الرائدة للتدريب المتخصص والمنتجات الحرفية والحلول المتكاملة.");
    const finalKeywords = keywords || settings?.metaKeywords || "";
    const currentUrl = canonicalUrl || (typeof window !== 'undefined' ? window.location.href.split("?")[0] : "");
    const defaultImage = settings?.logo || (typeof window !== 'undefined' ? `${window.location.origin}/favicon.ico` : "");
    const finalImage = image || defaultImage;

    // 1. Update Document Title
    if (finalTitle) {
      document.title = finalTitle;
    }

    // 2. Helper to set or update meta tag
    const setMetaTag = (attrName: "name" | "property", attrValue: string, content: string) => {
      let element = document.querySelector(`meta[${attrName}="${attrValue}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attrName, attrValue);
        document.head.appendChild(element);
      }
      element.setAttribute("content", content);
    };

    // Standard Meta
    setMetaTag("name", "description", finalDesc);
    if (finalKeywords) setMetaTag("name", "keywords", finalKeywords);
    setMetaTag("name", "robots", robots);

    // OpenGraph
    setMetaTag("property", "og:title", finalTitle);
    setMetaTag("property", "og:description", finalDesc);
    setMetaTag("property", "og:type", type);
    if (currentUrl) setMetaTag("property", "og:url", currentUrl);
    if (finalImage) setMetaTag("property", "og:image", finalImage);
    setMetaTag("property", "og:site_name", siteName);
    setMetaTag("property", "og:locale", "ar_AR");

    // Twitter
    setMetaTag("name", "twitter:card", "summary_large_image");
    setMetaTag("name", "twitter:title", finalTitle);
    setMetaTag("name", "twitter:description", finalDesc);
    if (finalImage) setMetaTag("name", "twitter:image", finalImage);

    // Canonical Link
    if (currentUrl) {
      let canonicalLink = document.querySelector('link[rel="canonical"]');
      if (!canonicalLink) {
        canonicalLink = document.createElement("link");
        canonicalLink.setAttribute("rel", "canonical");
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute("href", currentUrl);
    }

    // 3. Dynamic JSON-LD Structured Data
    let scriptTag = document.getElementById("client-json-ld") as HTMLScriptElement | null;
    if (jsonLd) {
      if (!scriptTag) {
        scriptTag = document.createElement("script");
        scriptTag.id = "client-json-ld";
        scriptTag.type = "application/ld+json";
        document.head.appendChild(scriptTag);
      }
      const dataArray = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
      scriptTag.textContent = JSON.stringify(dataArray);
    } else if (scriptTag) {
      scriptTag.remove();
    }
  }, [title, description, keywords, image, type, canonicalUrl, robots, jsonLd, exactTitle, settings]);

  return null;
};
