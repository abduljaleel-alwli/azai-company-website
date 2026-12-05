import { initSettingsCache } from "./settingsCache.js";
import { clearSettingsCache, clearCategoriesCache, clearProductsCache, portfolioCacheManager } from "../routes/store.js";
import { clearOverviewCache } from "../routes/admin.js";
import { invalidateTaxSettingsCache } from "./tax.service.js";
import { clearSeoCache } from "./seo.service.js";
import { clearSsrCache } from "./ssr.service.js";

/**
 * Global System Cache Purge Manager
 * Invalidate and purges all server-side in-memory caches, DB setting caches, 
 * analytics caches, category mappings, and tax calculations.
 */
export async function purgeAllSystemCaches(): Promise<{ cleared: string[]; timestamp: number }> {
  const cleared: string[] = [];

  try {
    // 1. Clear Store Public & Private Settings Cache
    clearSettingsCache();
    cleared.push("store_settings");
  } catch (err) {
    console.error("Error clearing store settings cache:", err);
  }

  try {
    // 2. Re-initialize Global In-Memory Settings Cache from Database
    await initSettingsCache();
    cleared.push("global_settings_cache");
  } catch (err) {
    console.error("Error re-initializing global settings cache:", err);
  }

  try {
    // 3. Clear Categories Cache
    clearCategoriesCache();
    cleared.push("categories_cache");
  } catch (err) {
    console.error("Error clearing categories cache:", err);
  }

  try {
    // 4. Clear Products & Offers Cache
    clearProductsCache();
    cleared.push("products_and_offers_cache");
  } catch (err) {
    console.error("Error clearing products cache:", err);
  }

  try {
    // 5. Clear Admin Analytics Overview Cache
    clearOverviewCache();
    cleared.push("admin_overview_analytics_cache");
  } catch (err) {
    console.error("Error clearing admin overview cache:", err);
  }

  try {
    // 6. Clear Tax Calculation & Configuration Cache
    invalidateTaxSettingsCache();
    cleared.push("tax_settings_cache");
  } catch (err) {
    console.error("Error invalidating tax settings cache:", err);
  }

  try {
    // 7. Clear Portfolio, SEO & SSR Route Caches
    portfolioCacheManager.clearCache();
    clearSeoCache();
    clearSsrCache();
    cleared.push("portfolio_seo_ssr_caches");
  } catch (err) {
    console.error("Error clearing SEO/SSR/Portfolio caches:", err);
  }

  return {
    cleared,
    timestamp: Date.now()
  };
}
