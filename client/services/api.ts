const BASE_URL = '/api';

let isRefreshing = false;
let failedQueue: Array<{ resolve: (value?: unknown) => void; reject: (reason?: any) => void }> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// In-flight GET request deduplication and micro-cache maps
const inFlightGetRequests = new Map<string, Promise<any>>();
const getResponseCache = new Map<string, { data: any; expiresAt: number }>();
const CACHE_TTL_MS = 60000; // 60 seconds TTL for hydrated/cached GET data

/**
 * Universal SSR Initial Data Resolver
 * Instantly maps any API GET endpoint to pre-rendered server state in window.__INITIAL_DATA__
 * to guarantee 0 redundant network calls during client hydration.
 */
function resolveSsrInitialData(endpoint: string): any | undefined {
  if (typeof window === 'undefined' || !(window as any).__INITIAL_DATA__) {
    return undefined;
  }
  const ssr = (window as any).__INITIAL_DATA__;
  const cleanEndpoint = endpoint.startsWith('/api') ? endpoint.replace('/api', '') : endpoint;
  const [pathname, queryString] = cleanEndpoint.split('?');
  const params = new URLSearchParams(queryString || '');

  // 1. Global Settings
  if (pathname === '/store/settings' && ssr.settings) {
    return ssr.settings;
  }

  // 2. Categories
  if (pathname === '/store/categories' && ssr.categories) {
    return ssr.categories;
  }

  // 3. Home Featured Courses
  if (pathname === '/lms/courses/featured' && ssr.homeFeaturedCourses && ssr.homeFeaturedCourses.length > 0) {
    const page = parseInt(params.get('page') || '1', 10);
    if (page === 1) {
      return {
        courses: ssr.homeFeaturedCourses,
        pagination: {
          totalItems: ssr.homeFeaturedCourses.length,
          totalPages: 1,
          currentPage: 1,
          limit: 4,
          pageSize: 4,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null,
          prevPage: null
        }
      };
    }
  }

  // 4. Home Featured Products
  if (
    (pathname === '/store/products/home-featured' || (pathname === '/store/products' && params.get('isFeatured') === 'true')) &&
    ssr.homeFeaturedProducts && ssr.homeFeaturedProducts.length > 0
  ) {
    const page = parseInt(params.get('page') || '1', 10);
    if (page === 1) {
      return {
        data: ssr.homeFeaturedProducts,
        pagination: {
          totalItems: ssr.homeFeaturedProducts.length,
          totalPages: 1,
          currentPage: 1,
          pageSize: 8,
          limit: 8,
          hasNextPage: false,
          hasPrevPage: false
        }
      };
    }
  }

  // 5. LMS Courses Catalog
  if (pathname === '/lms/courses' && ssr.coursesCatalog) {
    const search = params.get('search') || '';
    const level = params.get('levelFilter') || params.get('level') || 'ALL';
    const enrollment = params.get('enrollmentFilter') || params.get('enrollment') || 'ALL';
    const page = parseInt(params.get('page') || '1', 10);
    if (!search && level === 'ALL' && enrollment === 'ALL' && page === 1) {
      return ssr.coursesCatalog;
    }
  }

  // 6. LMS Course Detail
  if (pathname.startsWith('/lms/courses/') && ssr.courseDetail) {
    const slugOrId = pathname.replace('/lms/courses/', '').split('/')[0];
    if (slugOrId && (ssr.courseDetail.slug === slugOrId || ssr.courseDetail.id === slugOrId)) {
      return { course: ssr.courseDetail };
    }
  }

  // 7. Store / Shop Catalog
  if (pathname === '/store/products/search' && ssr.shopCatalog) {
    const page = parseInt(params.get('page') || '1', 10);
    const search = params.get('search') || '';
    const categoryId = params.get('categoryId') || 'all';
    if (page === 1 && !search && (categoryId === 'all' || !categoryId)) {
      return ssr.shopCatalog;
    }
  }

  // 8. Store Product Detail
  if (pathname.startsWith('/store/products/') && ssr.productDetail) {
    const idOrSku = pathname.replace('/store/products/', '').split('/')[0];
    if (idOrSku && (ssr.productDetail.id === idOrSku || ssr.productDetail.sku === idOrSku)) {
      return ssr.productDetail;
    }
  }

  // 9. Offers
  if (pathname === '/store/offers' && ssr.offers && ssr.offers.length > 0) {
    return { data: ssr.offers, total: ssr.offers.length };
  }

  // 10. Portfolio Categories & Items
  if (pathname === '/store/portfolio/categories' && ssr.portfolioCategories) {
    return ssr.portfolioCategories;
  }
  if (pathname === '/store/portfolio' && ssr.portfolio) {
    const category = params.get('category') || 'all';
    if (category === 'all') {
      return ssr.portfolio;
    }
  }

  // 11. Certificate Verification
  if (pathname.startsWith('/lms/certificates/verify/') && ssr.certificateData) {
    const code = decodeURIComponent(pathname.replace('/lms/certificates/verify/', '').split('/')[0] || '');
    const cert = ssr.certificateData;
    if (cert && (cert.serialNumber === code || cert.verificationHash === code || cert.id === code)) {
      return {
        isAuthentic: cert.status === 'VALID',
        status: cert.status || 'VALID',
        message: cert.status === 'VALID' ? 'تم التحقق بنجاح من صحة ومصداقية الشهادة' : 'الشهادة ملغاة أو غير صالحة',
        certificate: cert
      };
    }
  }

  return undefined;
}

export interface FetchApiOptions extends RequestInit {
  _skipCache?: boolean;
  _networkRetried?: boolean;
}

export function clearApiCache(endpointPrefix?: string) {
  if (!endpointPrefix) {
    getResponseCache.clear();
    return;
  }
  for (const key of getResponseCache.keys()) {
    if (key.includes(endpointPrefix)) {
      getResponseCache.delete(key);
    }
  }
}

export async function fetchApi(endpoint: string, options: FetchApiOptions = {}): Promise<any> {
  const method = (options.method || 'GET').toUpperCase();

  // Invalidate cache on mutations (POST, PUT, DELETE, PATCH)
  if (method !== 'GET') {
    clearApiCache();
  }

  // Handle GET Request Deduplication, SSR Hydration, and Caching
  if (method === 'GET' && !options.body) {
    const token = localStorage.getItem('token') || 'guest';
    const cacheKey = `${token}:${endpoint}`;
    const now = Date.now();

    // 1. Return cached response if valid and not force-bypassed
    if (!(options as any)._skipCache && getResponseCache.has(cacheKey)) {
      const cached = getResponseCache.get(cacheKey)!;
      if (now < cached.expiresAt) {
        return Promise.resolve(cached.data);
      } else {
        getResponseCache.delete(cacheKey);
      }
    }

    // 2. Check SSR Initial Data Resolution (Zero redundant network call on first load)
    if (!(options as any)._skipCache) {
      const ssrMatch = resolveSsrInitialData(endpoint);
      if (ssrMatch !== undefined) {
        getResponseCache.set(cacheKey, { data: ssrMatch, expiresAt: Date.now() + CACHE_TTL_MS });
        return Promise.resolve(ssrMatch);
      }
    }

    // 3. Reuse in-flight GET Promise if identical request is pending
    if (inFlightGetRequests.has(cacheKey)) {
      return inFlightGetRequests.get(cacheKey)!;
    }

    // 4. Initiate request and deduplicate
    const promise = executeFetch(endpoint, options)
      .then((data) => {
        getResponseCache.set(cacheKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
        return data;
      })
      .finally(() => {
        inFlightGetRequests.delete(cacheKey);
      });

    inFlightGetRequests.set(cacheKey, promise);
    return promise;
  }

  return executeFetch(endpoint, options);
}

export async function fetchBlobApi(endpoint: string, options: FetchApiOptions = {}): Promise<Blob> {
  return executeFetch(endpoint, options, 'blob');
}

async function executeFetch(
  endpoint: string,
  options: RequestInit = {},
  responseType: 'json' | 'blob' = 'json'
): Promise<any> {
  const token = localStorage.getItem('token');
  const headers = new Headers(options.headers || {});
  
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response;
  const retryCount = (options as any)._networkRetryCount || 0;
  try {
    response = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError' || err?.message?.includes('aborted') || options.signal?.aborted) {
      throw err;
    }
    if (retryCount < 2) {
      await new Promise(r => setTimeout(r, (retryCount + 1) * 500));
      return executeFetch(endpoint, { ...options, _networkRetryCount: retryCount + 1 } as any, responseType);
    }
    console.warn(`API Fetch warning on ${endpoint}:`, err?.message || err);
    throw new Error(`خطأ في الشبكة أو تعذر الاتصال بالخادم.`);
  }

  if (!response.ok) {
    const rawText = await response.text().catch(() => '');
    let errorData: any = {};
    let isHtmlResponse = false;

    if (rawText) {
      const trimmed = rawText.trim().toLowerCase();
      if (trimmed.startsWith('<!doctype html>') || trimmed.startsWith('<html')) {
        isHtmlResponse = true;
      } else {
        try {
          errorData = JSON.parse(rawText);
        } catch {
          errorData = {};
        }
      }
    }

    // Critical: If the user is banned or suspended, instant eviction
    if ((response.status === 401 || response.status === 403) && errorData.isBanned) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login?banned=true';
        return Promise.reject(new Error(errorData.error || 'Your account has been suspended'));
    }

    // Only refresh on 401 (Unauthorized/Expired), never on 403 (Forbidden)
    if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/refresh' && !(options as any)._retry) {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        if (isRefreshing) {
          return new Promise(function(resolve, reject) {
            failedQueue.push({ resolve, reject });
          }).then(newToken => {
            const retryHeaders = new Headers(options.headers || {});
            retryHeaders.set('Authorization', 'Bearer ' + newToken);
            return executeFetch(endpoint, { ...options, headers: retryHeaders, _retry: true } as any, responseType);
          }).catch(err => {
            return Promise.reject(err);
          });
        }

        isRefreshing = true;
        (options as any)._retry = true;

        try {
          const res = await fetch(`${BASE_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken })
          });
          
          if (res.ok) {
            const data = await res.json();
            localStorage.setItem('token', data.token);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('rasees:token-updated', { detail: { token: data.token } }));
            }
            processQueue(null, data.token);
            const retryHeaders = new Headers(options.headers || {});
            retryHeaders.set('Authorization', 'Bearer ' + data.token);
            return executeFetch(endpoint, { ...options, headers: retryHeaders, _retry: true } as any, responseType);
          } else {
            processQueue(new Error('Refresh failed'), null);
            localStorage.removeItem('token');
            localStorage.removeItem('refreshToken');
            
            // Redirect using location to force a complete re-render and cleanup
            const isPublicRoute = ['/courses', '/shop', '/product', '/offers', '/portfolio', '/cart', '/checkout', '/contact', '/verify-certificate', '/'].some(p => p === '/' ? window.location.pathname === '/' : window.location.pathname.startsWith(p));
            const skipRedirect = (options as any)?._skipRedirectOn401 || isPublicRoute;

            if (window.location.pathname !== '/login' && !skipRedirect) {
                window.location.href = '/login';
            }
            return Promise.reject(new Error('Session expired'));
          }
        } catch (e) {
          processQueue(e as Error, null);
        } finally {
          isRefreshing = false;
        }
      } else {
        localStorage.removeItem('token');
        const isPublicRoute = ['/courses', '/shop', '/product', '/offers', '/portfolio', '/cart', '/checkout', '/contact', '/verify-certificate', '/'].some(p => p === '/' ? window.location.pathname === '/' : window.location.pathname.startsWith(p));
        const skipRedirect = (options as any)?._skipRedirectOn401 || isPublicRoute;

        if (endpoint !== '/auth/me' && window.location.pathname !== '/login' && !skipRedirect) {
           window.location.href = '/login';
        }
      }
    }

    if (
      response.status === 403 &&
      typeof window !== 'undefined' &&
      (isHtmlResponse ||
        errorData.code === 'FORBIDDEN_SCOPE' ||
        errorData.code === 'FORBIDDEN_DOMAIN_ACCESS' ||
        errorData.isUnapproved)
    ) {
      window.dispatchEvent(
        new CustomEvent('rasees:auth-resync', {
          detail: { status: 403, endpoint, code: errorData.code }
        })
      );
    }

    if (response.status === 422 && errorData.errors) {
      // Pass the complete error object so form resolvers can map it.
      const error = new Error(errorData.message || 'فشل التحقق من صحة البيانات');
      (error as any).validationErrors = errorData.errors;
      (error as any).response = { data: errorData, status: response.status };
      (error as any).issues = errorData.issues;
      (error as any).fieldErrors = errorData.fieldErrors;
      throw error;
    }
    
    const fallbackMsg =
      response.status === 403 && isHtmlResponse
        ? 'تعذر تنفيذ العملية (403): ليس لديك الصلاحية أو تم تبديل الحساب في تبويب آخر.'
        : `Request failed with status ${response.status}`;
    const errorMsg = errorData.error || errorData.message || fallbackMsg;
    const error = new Error(errorMsg);
    (error as any).response = { data: errorData, status: response.status };
    (error as any).issues = errorData.issues;
    (error as any).fieldErrors = errorData.fieldErrors;
    throw error;
  }

  if (responseType === 'blob') {
    return await response.blob();
  }

  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    if (text.trim().toLowerCase().startsWith('<!doctype html>') || text.trim().toLowerCase().startsWith('<html')) {
      throw new Error(`The server returned an HTML page instead of data. The server might be restarting or the endpoint was not found. (${response.status}) from endpoint: ${endpoint}`);
    }
    console.error(`Failed to parse JSON. Response text snippet: ${text.substring(0, 150)}`);
    throw new Error(`Invalid JSON received from server. (${response.status}) from endpoint: ${endpoint}`);
  }
}
