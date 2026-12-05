/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Universal SWR Key Standardization Utility
 * Single source of truth for all SWR cache keys across the entire application.
 * Ensures 100% key parity between SSR fallback map generation and client useSWR hooks.
 */

export interface CoursesQueryParams {
  search?: string;
  level?: string;
  enrollment?: string;
  certificateOnly?: boolean;
  sortBy?: string;
  page?: number;
  limit?: number;
}

export interface ShopQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  maxPrice?: number | string;
  inStock?: string | boolean;
  sortBy?: string;
}

export const swrKeys = {
  // Global Settings & Navigation
  settings: () => '/store/settings',
  categories: () => '/store/categories',

  // Home Featured Sections
  homeFeaturedCourses: (page = 1, limit = 4) => `/lms/courses/featured?page=${page}&limit=${limit}`,
  homeFeaturedProducts: (page = 1, limit = 8) => `/store/products/home-featured?page=${page}&limit=${limit}`,

  // LMS Courses Catalog
  coursesCatalog: (params: CoursesQueryParams = {}) => {
    const search = params.search || '';
    const level = params.level || 'ALL';
    const enrollment = params.enrollment || 'ALL';
    const certificateOnly = Boolean(params.certificateOnly);
    const sortBy = params.sortBy || 'NEWEST';
    const page = params.page || 1;
    const limit = params.limit || 12;
    return ['/lms/courses', search, level, enrollment, certificateOnly, sortBy, page, limit] as const;
  },

  // LMS Course Detail
  courseDetail: (slugOrId: string) => ['/lms/courses/detail', slugOrId] as const,

  // Store / Shop Catalog
  shopCatalog: (params: ShopQueryParams = {}) => {
    const searchParams = new URLSearchParams();
    const sortedKeys = Object.keys(params).sort();
    for (const k of sortedKeys) {
      const v = (params as any)[k];
      if (v !== undefined && v !== null && v !== '') {
        searchParams.append(k, String(v));
      }
    }
    const queryString = searchParams.toString();
    return `/store/products/search?${queryString}`;
  },

  // Store Product Detail
  productDetail: (idOrSku: string) => `/store/products/${idOrSku}`,

  // Offers Page
  offers: (userId = 'guest', userRole = 'CLIENT') => ['/api/store/offers', userId, userRole] as const,

  // Portfolio Page
  portfolioCategories: () => '/api/store/portfolio/categories',
  portfolioItems: (category = 'all', cursor?: string | null) => ['/api/store/portfolio', category, cursor || 'first'] as const,

  // Certificate Verification
  certificate: (code: string) => `/api/lms/certificates/verify/${encodeURIComponent(code.trim())}`
};
