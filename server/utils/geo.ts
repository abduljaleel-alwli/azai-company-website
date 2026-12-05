import geoip from "geoip-lite";
import validator from "validator";

export interface GeoLocationResult {
  ip: string;
  country: string;
  countryCode: string;
  city: string;
  region: string;
  isp?: string;
  flag: string;
  isLocal: boolean;
  formattedLocation: string;
}

function isPrivateIp(ip: string): boolean {
  if (!validator.isIP(ip)) return false;

  if (validator.isIP(ip, 4)) {
    const parts = ip.split('.').map(p => parseInt(p, 10));
    if (parts.length === 4) {
      if (parts[0] === 10) return true;
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
      if (parts[0] === 192 && parts[1] === 168) return true;
      if (parts[0] === 127) return true;
      if (parts[0] === 169 && parts[1] === 254) return true;
    }
    return false;
  }

  const lower = ip.toLowerCase();
  return lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
}

// Native ECMAScript standard API for localized region/country names in Arabic
const regionNamesAr = new Intl.DisplayNames(["ar"], { type: "region" });

/**
 * Returns localized country name in Arabic using standard ECMAScript Intl.DisplayNames
 */
export function getArabicCountryName(countryCode?: string | null): string {
  if (!countryCode || countryCode.length !== 2) return "موقع غير محدد";
  const upperCode = countryCode.toUpperCase();
  try {
    return regionNamesAr.of(upperCode) || upperCode;
  } catch {
    return upperCode;
  }
}

/**
 * Convert ISO 2-letter country code to flag emoji
 */
export function getCountryFlag(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return "🌐";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

// In-memory cache for fast sub-millisecond IP resolution
const geoCache = new Map<string, GeoLocationResult>();

/**
 * Synchronous local IP lookup using standard Intl API & geoip-lite fallback
 */
export function lookupIpLocation(ipAddress?: string | null): GeoLocationResult {
  const cleanIp = (ipAddress || "").trim().replace(/^::ffff:/, "");

  if (!cleanIp || cleanIp === "127.0.0.1" || cleanIp === "::1" || cleanIp === "localhost") {
    return {
      ip: cleanIp || "127.0.0.1",
      country: "محلي (Localhost)",
      countryCode: "LOCAL",
      city: "شبكة التطوير المحلية",
      region: "Internal",
      flag: "🖥️",
      isLocal: true,
      formattedLocation: "🖥️ شبكة خادم محلي (Localhost)",
    };
  }

  // Check private IP ranges
  const isPrivate = isPrivateIp(cleanIp);

  if (isPrivate) {
    return {
      ip: cleanIp,
      country: "شبكة داخلية (Private Network)",
      countryCode: "LAN",
      city: "شبكة محلية خاصة",
      region: "LAN",
      flag: "🛡️",
      isLocal: true,
      formattedLocation: "🛡️ شبكة خاصة مغلقة (Private LAN)",
    };
  }

  // Check memory cache first
  if (geoCache.has(cleanIp)) {
    return geoCache.get(cleanIp)!;
  }

  try {
    const geo = geoip.lookup(cleanIp);

    if (!geo || !geo.country) {
      const fallbackResult: GeoLocationResult = {
        ip: cleanIp,
        country: "موقع غير محدد",
        countryCode: "UNKN",
        city: "مدينة غير معروفة",
        region: "Unknown",
        flag: "🌐",
        isLocal: false,
        formattedLocation: `🌐 غير محدد (${cleanIp})`,
      };
      geoCache.set(cleanIp, fallbackResult);
      return fallbackResult;
    }

    const countryCode = geo.country.toUpperCase();
    const arabicCountry = getArabicCountryName(countryCode);
    const flag = getCountryFlag(countryCode);
    const city = geo.city ? geo.city : "مدينة غير محددة";
    const region = geo.region || "";

    const formattedLocation = `${flag} ${arabicCountry}${geo.city ? ` - ${geo.city}` : ""}`;

    const result: GeoLocationResult = {
      ip: cleanIp,
      country: arabicCountry,
      countryCode,
      city,
      region,
      flag,
      isLocal: false,
      formattedLocation,
    };

    geoCache.set(cleanIp, result);
    return result;
  } catch (err) {
    const errResult: GeoLocationResult = {
      ip: cleanIp,
      country: "خطأ في النطاق الجغرافي",
      countryCode: "ERR",
      city: "غير متاح",
      region: "N/A",
      flag: "⚠️",
      isLocal: false,
      formattedLocation: `⚠️ موقع غير متاح (${cleanIp})`,
    };
    return errResult;
  }
}

/**
 * Asynchronous high-precision GeoIP lookup (Real-time WHOIS/BGP Online APIs + Native Intl Translation + Local Fallback)
 */
export async function lookupIpLocationAsync(ipAddress?: string | null): Promise<GeoLocationResult> {
  const cleanIp = (ipAddress || "").trim().replace(/^::ffff:/, "");

  if (geoCache.has(cleanIp)) {
    return geoCache.get(cleanIp)!;
  }

  const localRes = lookupIpLocation(cleanIp);
  if (localRes.isLocal) return localRes;

  // Primary Online Provider: ipwho.is (HTTPS, live BGP routing and ISP data)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const resp = await fetch(`https://ipwho.is/${cleanIp}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (resp.ok) {
      const data = await resp.json();
      if (data && data.success) {
        const countryCode = (data.country_code || "").toUpperCase();
        const arabicCountry = getArabicCountryName(countryCode);
        const flag = getCountryFlag(countryCode);
        const city = data.city || localRes.city;
        const isp = data.connection?.isp || data.connection?.org || "";

        const result: GeoLocationResult = {
          ip: cleanIp,
          country: arabicCountry,
          countryCode,
          city,
          region: data.region || localRes.region,
          isp,
          flag,
          isLocal: false,
          formattedLocation: `${flag} ${arabicCountry} (${city})${isp ? ` - ${isp}` : ""}`,
        };

        geoCache.set(cleanIp, result);
        return result;
      }
    }
  } catch {
    // Failover to secondary provider
  }

  // Secondary Online Provider: ip-api.com
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const resp = await fetch(`http://ip-api.com/json/${cleanIp}?fields=status,country,countryCode,regionName,city,isp,org`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (resp.ok) {
      const data = await resp.json();
      if (data && data.status === "success") {
        const countryCode = (data.countryCode || "").toUpperCase();
        const arabicCountry = getArabicCountryName(countryCode);
        const flag = getCountryFlag(countryCode);
        const city = data.city || localRes.city;
        const isp = data.isp || data.org || "";

        const result: GeoLocationResult = {
          ip: cleanIp,
          country: arabicCountry,
          countryCode,
          city,
          region: data.regionName || localRes.region,
          isp,
          flag,
          isLocal: false,
          formattedLocation: `${flag} ${arabicCountry} (${city})${isp ? ` - ${isp}` : ""}`,
        };

        geoCache.set(cleanIp, result);
        return result;
      }
    }
  } catch {
    // Failover to local geoip-lite
  }

  return localRes;
}


