/**
 * Route Prefetching & Dynamic Module Loader
 * Provides programmatic preloading of route chunks to eliminate navigation latency.
 */

// Route chunk loaders map
export const routeLoaders = {
  home: () => import('@client/pages/public/Home'),
  shop: () => import('@client/pages/public/Shop'),
  courses: () => import('@client/pages/public/LmsCourses'),
  courseDetail: () => import('@client/pages/public/LmsCourseDetail'),
  offers: () => import('@client/pages/public/Offers'),
  portfolio: () => import('@client/pages/public/Portfolio'),
  cart: () => import('@client/pages/public/Cart'),
  checkout: () => import('@client/pages/public/Checkout'),
  wishlist: () => import('@client/pages/public/Wishlist'),
  contact: () => import('@client/pages/public/Contact'),
  login: () => import('@client/pages/auth/Login'),
  register: () => import('@client/pages/auth/Register'),
  verifyCertificate: () => import('@client/pages/public/VerifyCertificate'),
  admin: () => import('@client/pages/admin/AdminRouter'),
  dashboard: () => import('@client/pages/client/ClientRouter'),
};

const prefetchedRoutes = new Set<string>();

/**
 * Prefetch a route by name or path
 */
export function prefetchRoute(routeNameOrPath: string): void {
  if (typeof window === 'undefined') return;

  const normalized = routeNameOrPath.replace(/^\//, '').split('/')[0] || 'home';
  if (prefetchedRoutes.has(normalized)) return;

  const loader = routeLoaders[normalized as keyof typeof routeLoaders];
  if (loader) {
    prefetchedRoutes.add(normalized);
    // Execute loader in idle or microtask
    if ('requestIdleCallback' in window) {
      (window as any).requestIdleCallback(() => {
        loader().catch(() => {
          prefetchedRoutes.delete(normalized);
        });
      });
    } else {
      setTimeout(() => {
        loader().catch(() => {
          prefetchedRoutes.delete(normalized);
        });
      }, 50);
    }
  }
}
