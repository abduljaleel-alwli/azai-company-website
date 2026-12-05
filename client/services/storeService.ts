import { fetchApi } from './api';
import { Product, Category, Message, Order } from '@shared/types';

const inFlightInitPromises = new Map<string, Promise<any>>();
const inFlightSearchPromises = new Map<string, Promise<any>>();
const searchCacheMap = new Map<string, { data: any; timestamp: number }>();
const SEARCH_CACHE_TTL_MS = 30 * 1000; // 30 seconds cache TTL

const inFlightPortfolioPromises = new Map<string, Promise<any>>();
let inFlightPortfolioCategoriesPromise: Promise<any> | null = null;
const portfolioCacheMap = new Map<string, { data: any; timestamp: number }>();
let cachedPortfolioCategoriesData: { data: any; timestamp: number } | null = null;
const PORTFOLIO_CACHE_TTL_MS = 60 * 1000; // 60 seconds

let inFlightSettingsPromise: Promise<any> | null = null;
let cachedSettingsData: { data: any; timestamp: number } | null = null;
let inFlightPaymentConfigPromise: Promise<any> | null = null;
let cachedPaymentConfigData: { data: any; timestamp: number } | null = null;
let inFlightCategoriesPromise: Promise<any> | null = null;
let cachedCategoriesData: { data: any; timestamp: number } | null = null;
const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const CATEGORIES_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export const clearSettingsClientCache = () => {
  inFlightSettingsPromise = null;
  cachedSettingsData = null;
  inFlightPaymentConfigPromise = null;
  cachedPaymentConfigData = null;
};

export const clearAllClientCache = () => {
  inFlightInitPromises.clear();
  inFlightSearchPromises.clear();
  searchCacheMap.clear();
  inFlightPortfolioPromises.clear();
  inFlightPortfolioCategoriesPromise = null;
  portfolioCacheMap.clear();
  cachedPortfolioCategoriesData = null;
  inFlightSettingsPromise = null;
  cachedSettingsData = null;
  inFlightPaymentConfigPromise = null;
  cachedPaymentConfigData = null;
  inFlightCategoriesPromise = null;
  cachedCategoriesData = null;
};

if (typeof window !== 'undefined') {
  window.addEventListener('global-cache-cleared', clearAllClientCache);
  window.addEventListener('payment-settings-updated', clearSettingsClientCache);
}

export const storeService = {
  getProducts: () => fetchApi('/store/products'),
  getInitialProducts: (ids: string[]) => {
    const sortedKey = (ids || []).slice().sort().join(',');
    if (inFlightInitPromises.has(sortedKey)) {
      return inFlightInitPromises.get(sortedKey)!;
    }
    const promise = fetchApi('/store/products/init', { 
      method: 'POST', 
      body: JSON.stringify({ ids }) 
    }).finally(() => {
      inFlightInitPromises.delete(sortedKey);
    });
    inFlightInitPromises.set(sortedKey, promise);
    return promise;
  },
  getProduct: (id: string) => fetchApi(`/store/products/${id}`),
  searchProducts: (params: Record<string, any>, forceRefresh = false) => {
    const searchParams = new URLSearchParams();
    const sortedKeys = Object.keys(params).sort();
    for (const k of sortedKeys) {
      const v = params[k];
      if (v !== undefined && v !== null && v !== '') {
        searchParams.append(k, String(v));
      }
    }
    const queryString = searchParams.toString();
    const cacheKey = queryString || 'default';
    const now = Date.now();

    if (!forceRefresh && searchCacheMap.has(cacheKey)) {
      const cached = searchCacheMap.get(cacheKey)!;
      if (now - cached.timestamp < SEARCH_CACHE_TTL_MS) {
        return Promise.resolve(cached.data);
      }
    }

    if (!forceRefresh && inFlightSearchPromises.has(cacheKey)) {
      return inFlightSearchPromises.get(cacheKey)!;
    }

    const promise = fetchApi(`/store/products/search?${queryString}`)
      .then((data) => {
        searchCacheMap.set(cacheKey, { data, timestamp: Date.now() });
        return data;
      })
      .finally(() => {
        inFlightSearchPromises.delete(cacheKey);
      });

    inFlightSearchPromises.set(cacheKey, promise);
    return promise;
  },
  getHomeFeaturedProducts: (params: Record<string, any> = {}, forceRefresh = false) => {
    const searchParams = new URLSearchParams();
    const sortedKeys = Object.keys(params).sort();
    for (const k of sortedKeys) {
      const v = params[k];
      if (v !== undefined && v !== null && v !== '') {
        searchParams.append(k, String(v));
      }
    }
    const queryString = searchParams.toString();
    const cacheKey = `hf_${queryString || 'default'}`;
    const now = Date.now();

    if (!forceRefresh && searchCacheMap.has(cacheKey)) {
      const cached = searchCacheMap.get(cacheKey)!;
      if (now - cached.timestamp < SEARCH_CACHE_TTL_MS) {
        return Promise.resolve(cached.data);
      }
    }

    if (!forceRefresh && inFlightSearchPromises.has(cacheKey)) {
      return inFlightSearchPromises.get(cacheKey)!;
    }

    const promise = fetchApi(`/store/products/home-featured?${queryString}`)
      .then((data) => {
        searchCacheMap.set(cacheKey, { data, timestamp: Date.now() });
        return data;
      })
      .finally(() => {
        inFlightSearchPromises.delete(cacheKey);
      });

    inFlightSearchPromises.set(cacheKey, promise);
    return promise;
  },
  getOffers: (params: Record<string, any> = {}, forceRefresh = false) => {
    const searchParams = new URLSearchParams();
    const sortedKeys = Object.keys(params).sort();
    for (const k of sortedKeys) {
      const v = params[k];
      if (v !== undefined && v !== null && v !== '') {
        searchParams.append(k, String(v));
      }
    }
    const queryString = searchParams.toString();
    const cacheKey = `offers_${queryString || 'default'}`;
    const now = Date.now();

    if (!forceRefresh && searchCacheMap.has(cacheKey)) {
      const cached = searchCacheMap.get(cacheKey)!;
      if (now - cached.timestamp < SEARCH_CACHE_TTL_MS) {
        return Promise.resolve(cached.data);
      }
    }

    if (!forceRefresh && inFlightSearchPromises.has(cacheKey)) {
      return inFlightSearchPromises.get(cacheKey)!;
    }

    const promise = fetchApi(`/store/offers?${queryString}`)
      .then((data) => {
        searchCacheMap.set(cacheKey, { data, timestamp: Date.now() });
        return data;
      })
      .finally(() => {
        inFlightSearchPromises.delete(cacheKey);
      });

    inFlightSearchPromises.set(cacheKey, promise);
    return promise;
  },
  getCategories: (params?: { parentId?: string; includeInactive?: boolean; fields?: string[] }, forceRefresh = false) => {
    const now = Date.now();
    const queryParams = new URLSearchParams();
    if (params?.parentId !== undefined) queryParams.append('parentId', params.parentId);
    if (params?.includeInactive !== undefined) queryParams.append('includeInactive', String(params.includeInactive));
    if (params?.fields && params.fields.length > 0) queryParams.append('fields', params.fields.join(','));
    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';

    if (!queryString && !forceRefresh && cachedCategoriesData && (now - cachedCategoriesData.timestamp < CATEGORIES_CACHE_TTL_MS)) {
      return Promise.resolve(cachedCategoriesData.data);
    }
    if (!queryString && inFlightCategoriesPromise && !forceRefresh) {
      return inFlightCategoriesPromise;
    }

    const promise = fetchApi(`/store/categories${queryString}`)
      .then((data) => {
        if (!queryString) {
          cachedCategoriesData = { data, timestamp: Date.now() };
          inFlightCategoriesPromise = null;
        }
        return data;
      })
      .catch((err) => {
        if (!queryString) {
          inFlightCategoriesPromise = null;
        }
        throw err;
      });

    if (!queryString) {
      inFlightCategoriesPromise = promise;
    }
    return promise;
  },
  getPaymentConfig: (fields?: string[], forceRefresh = false) => {
    const now = Date.now();
    if (!forceRefresh && cachedPaymentConfigData && (now - cachedPaymentConfigData.timestamp < SETTINGS_CACHE_TTL_MS)) {
      return Promise.resolve(cachedPaymentConfigData.data);
    }
    if (inFlightPaymentConfigPromise && !forceRefresh) {
      return inFlightPaymentConfigPromise;
    }
    const query = fields && fields.length > 0 ? `?fields=${fields.join(',')}` : '';
    inFlightPaymentConfigPromise = fetchApi(`/payment/config${query}`)
      .then((data) => {
        cachedPaymentConfigData = { data, timestamp: Date.now() };
        inFlightPaymentConfigPromise = null;
        return data;
      })
      .catch((err) => {
        inFlightPaymentConfigPromise = null;
        throw err;
      });
    return inFlightPaymentConfigPromise;
  },
  contact: (data: any) => fetchApi('/store/contact', { method: 'POST', body: JSON.stringify(data) }),
  placeOrder: (data: any) => fetchApi('/store/orders', { method: 'POST', body: JSON.stringify(data) }),
  getMyOrders: () => fetchApi('/store/orders/my'),
  getSettings: (forceRefresh = false) => {
    const now = Date.now();
    if (!forceRefresh && cachedSettingsData && (now - cachedSettingsData.timestamp < SETTINGS_CACHE_TTL_MS)) {
      return Promise.resolve(cachedSettingsData.data);
    }
    if (inFlightSettingsPromise && !forceRefresh) {
      return inFlightSettingsPromise;
    }
    inFlightSettingsPromise = fetchApi('/store/settings')
      .then((data) => {
        cachedSettingsData = { data, timestamp: Date.now() };
        inFlightSettingsPromise = null;
        return data;
      })
      .catch((err) => {
        inFlightSettingsPromise = null;
        throw err;
      });
    return inFlightSettingsPromise;
  },
  trackVisit: (path: string, referer: string) => fetchApi('/store/track-visit', { 
    method: 'POST', 
    body: JSON.stringify({ path, referer }),
    headers: { 'Content-Type': 'application/json' }
  }).catch(()=>{}),
  trackSocial: () => fetchApi('/store/track-social', { method: 'POST' }).catch(()=>{}),
  getPortfolio: (params: Record<string, any> = {}, forceRefresh = false) => {
    const searchParams = new URLSearchParams();
    const sortedKeys = Object.keys(params).sort();
    for (const k of sortedKeys) {
      const v = params[k];
      if (v !== undefined && v !== null && v !== '') {
        searchParams.append(k, String(v));
      }
    }
    const queryString = searchParams.toString();
    const cacheKey = queryString || 'default';
    const now = Date.now();

    if (!forceRefresh && portfolioCacheMap.has(cacheKey)) {
      const cached = portfolioCacheMap.get(cacheKey)!;
      if (now - cached.timestamp < PORTFOLIO_CACHE_TTL_MS) {
        return Promise.resolve(cached.data);
      }
    }

    if (!forceRefresh && inFlightPortfolioPromises.has(cacheKey)) {
      return inFlightPortfolioPromises.get(cacheKey)!;
    }

    const promise = fetchApi(`/store/portfolio${queryString ? `?${queryString}` : ''}`)
      .then((data) => {
        portfolioCacheMap.set(cacheKey, { data, timestamp: Date.now() });
        return data;
      })
      .finally(() => {
        inFlightPortfolioPromises.delete(cacheKey);
      });

    inFlightPortfolioPromises.set(cacheKey, promise);
    return promise;
  },
  getPortfolioCategories: (forceRefresh = false) => {
    const now = Date.now();
    if (!forceRefresh && cachedPortfolioCategoriesData && (now - cachedPortfolioCategoriesData.timestamp < PORTFOLIO_CACHE_TTL_MS)) {
      return Promise.resolve(cachedPortfolioCategoriesData.data);
    }
    if (inFlightPortfolioCategoriesPromise && !forceRefresh) {
      return inFlightPortfolioCategoriesPromise;
    }

    const promise = fetchApi('/store/portfolio/categories')
      .then((data) => {
        cachedPortfolioCategoriesData = { data, timestamp: Date.now() };
        return data;
      })
      .finally(() => {
        inFlightPortfolioCategoriesPromise = null;
      });

    inFlightPortfolioCategoriesPromise = promise;
    return promise;
  },
};
