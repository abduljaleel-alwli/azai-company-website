/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Universal SWR Hydration & SSR Data-Flow Engine
 * Eliminates duplicate network requests across all public pages on initial page load
 * by bridging window.__INITIAL_DATA__ into SWR's global fallback cache.
 */

import { SWRConfiguration, unstable_serialize } from 'swr';
import { SsrInitialData } from '@shared/ssrTypes';
import { swrKeys } from './swrKeys';

export function getInitialSsrData(): SsrInitialData | undefined {
  if (typeof window !== 'undefined' && (window as any).__INITIAL_DATA__) {
    return (window as any).__INITIAL_DATA__;
  }
  return undefined;
}

export function buildSsrFallbackMap(initialData?: SsrInitialData): Record<string, any> {
  const fallback: Record<string, any> = {};
  if (!initialData) return fallback;

  // 1. Global Settings
  if (initialData.settings) {
    fallback[swrKeys.settings()] = initialData.settings;
    fallback['/api/store/settings'] = initialData.settings;
    fallback['/store/settings'] = initialData.settings;
  }

  // 2. Categories
  if (initialData.categories && initialData.categories.length > 0) {
    fallback[swrKeys.categories()] = initialData.categories;
    fallback['/api/store/categories'] = initialData.categories;
    fallback['/store/categories'] = initialData.categories;
  }

  // 3. Home Featured Courses
  if (initialData.homeFeaturedCourses && initialData.homeFeaturedCourses.length > 0) {
    const payload = {
      courses: initialData.homeFeaturedCourses,
      pagination: {
        totalItems: initialData.homeFeaturedCourses.length,
        totalPages: 1,
        currentPage: 1,
        pageSize: 4,
        limit: 4,
        hasNextPage: false,
        hasPrevPage: false,
        nextPage: null,
        prevPage: null
      }
    };
    fallback[swrKeys.homeFeaturedCourses(1, 4)] = payload;
    fallback['/lms/courses/featured?page=1&limit=4'] = payload;
  }

  // 4. Home Featured Products
  if (initialData.homeFeaturedProducts && initialData.homeFeaturedProducts.length > 0) {
    const payload = {
      data: initialData.homeFeaturedProducts,
      pagination: {
        totalItems: initialData.homeFeaturedProducts.length,
        totalPages: 1,
        currentPage: 1,
        pageSize: 8,
        limit: 8,
        hasNextPage: false,
        hasPrevPage: false
      }
    };
    fallback[swrKeys.homeFeaturedProducts(1, 8)] = payload;
    fallback['/store/products/home-featured?page=1&limit=8'] = payload;
    fallback['/api/store/products?page=1&limit=8&isFeatured=true'] = payload;
  }

  // 5. Courses Catalog
  if (initialData.coursesCatalog) {
    const defaultCatalogKey9 = unstable_serialize(swrKeys.coursesCatalog({ page: 1, limit: 9 }));
    const defaultCatalogKey12 = unstable_serialize(swrKeys.coursesCatalog({ page: 1, limit: 12 }));
    fallback[defaultCatalogKey9] = initialData.coursesCatalog;
    fallback[defaultCatalogKey12] = initialData.coursesCatalog;
    fallback['/lms/courses?limit=9&page=1&sortBy=NEWEST'] = initialData.coursesCatalog;
    fallback['/lms/courses?limit=12&page=1&sortBy=NEWEST'] = initialData.coursesCatalog;
  }

  // 6. Course Detail
  if (initialData.courseDetail) {
    const c = initialData.courseDetail;
    const coursePayload = { course: c };
    if (c.slug) {
      fallback[unstable_serialize(swrKeys.courseDetail(c.slug))] = coursePayload;
      fallback[unstable_serialize(['/lms/courses', c.slug])] = coursePayload;
      fallback[unstable_serialize(['/lms/courses/by-id', c.slug])] = coursePayload;
      fallback[`/lms/courses/${c.slug}`] = coursePayload;
    }
    if (c.id) {
      fallback[unstable_serialize(swrKeys.courseDetail(c.id))] = coursePayload;
      fallback[unstable_serialize(['/lms/courses', c.id])] = coursePayload;
      fallback[unstable_serialize(['/lms/courses/by-id', c.id])] = coursePayload;
      fallback[`/lms/courses/${c.id}`] = coursePayload;
    }
  }

  // 7. Shop Catalog
  if (initialData.shopCatalog) {
    const defaultShopKey12 = swrKeys.shopCatalog({
      categoryId: 'all',
      inStock: '',
      limit: 12,
      maxPrice: '',
      page: 1,
      search: '',
      sortBy: 'newest'
    });
    fallback[defaultShopKey12] = initialData.shopCatalog;
    fallback['/store/products/search?limit=12&page=1&sortBy=newest'] = initialData.shopCatalog;
    fallback['/store/products/search?categoryId=all&limit=12&page=1&sortBy=newest'] = initialData.shopCatalog;
    fallback['/store/products/search?limit=24&page=1&sort=newest'] = initialData.shopCatalog;
  }

  // 8. Product Detail
  if (initialData.productDetail) {
    const p = initialData.productDetail;
    if (p.id) {
      fallback[swrKeys.productDetail(p.id)] = p;
      fallback[unstable_serialize(['/store/products', p.id])] = p;
      fallback[`/api/store/products/${p.id}`] = p;
    }
    if ((p as any).sku) {
      fallback[swrKeys.productDetail((p as any).sku)] = p;
      fallback[unstable_serialize(['/store/products', (p as any).sku])] = p;
      fallback[`/api/store/products/${(p as any).sku}`] = p;
    }
  }

  // 9. Offers
  if (initialData.offers && initialData.offers.length > 0) {
    const payload = {
      data: initialData.offers,
      total: initialData.offers.length
    };
    fallback[unstable_serialize(swrKeys.offers('guest', 'CLIENT'))] = payload;
    fallback[unstable_serialize(['/api/store/offers', 'guest', 'CLIENT'])] = payload;
    fallback[unstable_serialize(['/api/store/offers', undefined, undefined])] = payload;
    fallback['/api/store/offers?limit=50'] = payload;
    fallback['/api/store/offers'] = payload;
  }

  // 10. Portfolio
  if (initialData.portfolio) {
    fallback[unstable_serialize(swrKeys.portfolioItems('all', 'first'))] = initialData.portfolio;
    fallback[unstable_serialize(['/api/store/portfolio', '{"limit":"8"}'])] = [initialData.portfolio];
    fallback[unstable_serialize(['/api/store/portfolio', 'all', undefined])] = [initialData.portfolio];
  }
  if (initialData.portfolioCategories && initialData.portfolioCategories.length > 0) {
    fallback[swrKeys.portfolioCategories()] = initialData.portfolioCategories;
    fallback['/api/store/portfolio/categories'] = initialData.portfolioCategories;
  }

  // 11. Verify Certificate
  if (initialData.certificateData) {
    const cert = initialData.certificateData;
    if (cert.serialNumber) {
      fallback[swrKeys.certificate(cert.serialNumber)] = cert;
    }
    if (cert.verificationHash) {
      fallback[swrKeys.certificate(cert.verificationHash)] = cert;
    }
    if (cert.id) {
      fallback[swrKeys.certificate(cert.id)] = cert;
    }
  }

  return fallback;
}

export const initialSsrFallback = buildSsrFallbackMap(getInitialSsrData());

export const globalSWRConfiguration: SWRConfiguration = {
  fallback: initialSsrFallback,
  revalidateIfStale: false,
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  dedupingInterval: 60000,
  keepPreviousData: true
};
