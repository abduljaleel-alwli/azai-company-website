/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Enterprise SSR Payload & Hydration Types
 */

import { Product, Category, SiteSettings } from './types';

export interface SsrInitialData {
  routePath: string;
  timestamp: number;
  settings?: SiteSettings | null;
  categories?: Category[];
  products?: Product[];
  homeFeaturedCourses?: any[];
  homeFeaturedProducts?: any[];
  coursesCatalog?: {
    courses: any[];
    pagination: {
      totalItems: number;
      totalPages: number;
      currentPage: number;
      pageSize?: number;
      limit?: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
      nextPage?: number | null;
      prevPage?: number | null;
    };
  };
  shopCatalog?: {
    data: Product[];
    total: number;
    page: number;
    limit: number;
  };
  offers?: Product[];
  portfolio?: {
    data: any[];
    nextCursor?: string | null;
    totalCount?: number;
  };
  portfolioCategories?: string[];
  courseDetail?: any | null;
  productDetail?: Product | null;
  portfolioItems?: any[];
  certificateData?: any | null;
  [key: string]: any;
}

declare global {
  interface Window {
    __INITIAL_DATA__?: SsrInitialData;
  }
}
