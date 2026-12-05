/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '@client/context/StoreContext';
import { resolveRouteMetadata } from '@shared/routeMetadata';

/**
 * RouteMetadataManager (Next.js App Router Style)
 * 
 * Provides automated, declarative, server-first route metadata resolution.
 * Automatically synchronizes document title, OpenGraph tags, Twitter cards,
 * canonical links, and crawler indexing rules across all client-side navigations
 * without requiring manual <SeoHead /> wrappers in individual views.
 */
export const RouteMetadataManager: React.FC = () => {
  const location = useLocation();
  const { settings } = useStore();

  useEffect(() => {
    const siteName = settings?.siteName || '';
    const currentPath = location.pathname;

    // Resolve declarative metadata from the shared registry
    const resolved = resolveRouteMetadata(currentPath, {
      siteName,
      customKeywords: settings?.metaKeywords,
      customDescription: currentPath === '/' ? settings?.metaDescription : undefined
    });

    // 1. Update Document Title
    if (resolved.title) {
      document.title = resolved.title;
    }

    // 2. Helper to set or update meta tag
    const setMetaTag = (attrName: 'name' | 'property', attrValue: string, content: string) => {
      let element = document.querySelector(`meta[${attrName}="${attrValue}"]`);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attrName, attrValue);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    const currentUrl = typeof window !== 'undefined' ? window.location.href.split('?')[0] : '';
    const defaultImage = settings?.logo || (typeof window !== 'undefined' ? `${window.location.origin}/favicon.ico` : '');

    // 3. Sync Meta Tags
    setMetaTag('name', 'description', resolved.description);
    if (resolved.keywords) {
      setMetaTag('name', 'keywords', resolved.keywords);
    }
    setMetaTag('name', 'robots', resolved.robots);

    // OpenGraph Tags
    setMetaTag('property', 'og:title', resolved.title);
    setMetaTag('property', 'og:description', resolved.description);
    setMetaTag('property', 'og:type', resolved.ogType);
    if (currentUrl) setMetaTag('property', 'og:url', currentUrl);
    if (defaultImage) setMetaTag('property', 'og:image', defaultImage);
    setMetaTag('property', 'og:site_name', siteName);
    setMetaTag('property', 'og:locale', 'ar_AR');

    // Twitter Card Tags
    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', resolved.title);
    setMetaTag('name', 'twitter:description', resolved.description);
    if (defaultImage) setMetaTag('name', 'twitter:image', defaultImage);

    // Canonical Tag
    if (currentUrl) {
      let canonicalLink = document.querySelector('link[rel="canonical"]');
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute('href', currentUrl);
    }
  }, [location.pathname, settings]);

  return null;
};
