import crypto from "crypto";
import validator from "validator";
import prisma from "../../models/prisma.js";

export interface PlaybackTokenParams {
  userId: string;
  userEmail: string;
  userRole: string;
  lessonId: string;
  videoId: string;
  videoLibraryId?: string | null;
  videoProvider: string; // 'BUNNY_STREAM' | 'YOUTUBE' | 'VIMEO' | 'DIRECT_URL'
  clientIp: string;
  userAgent: string;
  expiresInSeconds?: number;
  customWatermark?: Partial<DynamicWatermarkConfig>;
  disableWatermark?: boolean;
  isGuestPreview?: boolean;
}

export interface DynamicWatermarkConfig {
  text: string;
  secondaryText: string;
  opacity: number;
  fontSize: number;
  color: string;
  positionIntervalMs: number;
}

export interface PlaybackTokenResult {
  provider: string;
  videoId: string;
  playbackUrl?: string;
  token: string;
  expiresAt: string;
  watermark?: DynamicWatermarkConfig;
  drmInfo?: {
    mode: string;
    licenseServerUrl?: string;
    certificateUrl?: string;
  };
}

export interface UploadDelegationParams {
  userId: string;
  title: string;
  videoProvider: string;
  libraryId?: string | null;
}

export interface UploadDelegationResult {
  provider: string;
  uploadUrl: string;
  videoId: string;
  libraryId?: string;
  headers?: Record<string, string>;
  expiresAt: string;
}

export interface IVaasProvider {
  generatePlaybackToken(params: PlaybackTokenParams, dbConfig?: any): Promise<PlaybackTokenResult>;
  verifyWebhookSignature(signature: string, rawBody: string, secret: string): boolean;
  generateUploadDelegationToken(params: UploadDelegationParams, dbConfig?: any): Promise<UploadDelegationResult>;
}

export function resolveLibraryId(paramLibId?: string | null, dbLibId?: string | null, defaultFallback = "1001"): string {
  // 1. Check if paramLibId is provided and NOT generic dummy fallback "1001"
  if (paramLibId && paramLibId.trim() && paramLibId.trim() !== "1001") {
    const trimmed = paramLibId.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const def = parsed.find((item: any) => item.isDefault) || parsed[0];
          if (def?.id && String(def.id).trim()) return String(def.id).trim();
        }
      } catch (e) {
        // Fallback below
      }
    } else {
      return trimmed;
    }
  }

  // 2. Check if central database config (dbLibId) is available
  if (dbLibId && dbLibId.trim()) {
    const trimmed = dbLibId.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const def = parsed.find((item: any) => item.isDefault) || parsed[0];
          if (def?.id && String(def.id).trim()) return String(def.id).trim();
        }
      } catch (e) {
        // Fallback below
      }
    } else {
      return trimmed;
    }
  }

  // 3. Fallback to paramLibId if non-empty or default fallback
  if (paramLibId && paramLibId.trim()) {
    return paramLibId.trim();
  }

  return defaultFallback;
}

/**
 * Checks whether an API key or token is masked (e.g. contains bullet points '•' char code 8226)
 * or contains non-ASCII characters that would cause ByteString header conversion errors in fetch.
 */
export function isMaskedOrInvalidKey(key: string | null | undefined): boolean {
  if (!key || typeof key !== "string") return true;
  const trimmed = key.trim();
  if (!trimmed || trimmed === "bunny_api_key_default" || trimmed === "bunny_secret_signing_key_default") return true;
  // Check for masking bullets or common non-standard bullet characters
  const bulletChars = ['\u2022', '\u2023', '\u25E6', '\u2043', '\u2219', '•', '*'];
  if (bulletChars.some(ch => trimmed.includes(ch)) && trimmed.length <= 16) {
    return true;
  }
  if (trimmed.includes("•") || trimmed.includes("\u2022")) return true;
  // Non-ASCII check (> 127) to prevent ByteString conversion TypeError in HTTP headers
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed.charCodeAt(i) > 127) return true;
  }
  return false;
}

/**
 * Resolves the effective valid unmasked API key from input, DB config, or environment variables.
 */
export function getEffectiveApiKey(
  inputApiKey: string | null | undefined,
  dbApiKey: string | null | undefined,
  envApiKey?: string | null
): string {
  if (!isMaskedOrInvalidKey(inputApiKey)) {
    return (inputApiKey as string).trim();
  }
  if (!isMaskedOrInvalidKey(dbApiKey)) {
    return (dbApiKey as string).trim();
  }
  if (!isMaskedOrInvalidKey(envApiKey)) {
    return (envApiKey as string).trim();
  }
  const fallbackEnv = process.env.BUNNY_STREAM_API_KEY || process.env.BUNNY_STREAM_ACCESS_KEY;
  if (!isMaskedOrInvalidKey(fallbackEnv)) {
    return (fallbackEnv as string).trim();
  }
  return "";
}

/**
 * Resolves the specific Library AccessKey for Bunny Stream operations.
 * Bunny Stream has two API key types:
 * 1. Global Account API Key (used for https://api.bunny.net/...)
 * 2. Library-specific AccessKey (used for https://video.bunnycdn.com/library/{id}/...)
 */
export async function resolveBunnyLibraryKey(
  libraryId: string,
  globalApiKey: string,
  storedLibrariesJson?: string | null
): Promise<string> {
  const libIdStr = String(libraryId).trim();
  const trimmedGlobalKey = getEffectiveApiKey(globalApiKey, null, process.env.BUNNY_API_KEY);

  // 1. Check stored libraries JSON first
  if (storedLibrariesJson && storedLibrariesJson.startsWith("[")) {
    try {
      const parsed = JSON.parse(storedLibrariesJson);
      if (Array.isArray(parsed)) {
        const found = parsed.find((l: any) => String(l.id).trim() === libIdStr);
        if (found && found.apiKey && typeof found.apiKey === "string" && !isMaskedOrInvalidKey(found.apiKey)) {
          return found.apiKey.trim();
        }
      }
    } catch {}
  }

  if (isMaskedOrInvalidKey(trimmedGlobalKey)) return "";

  // 2. Query Bunny Account API by library ID: https://api.bunny.net/videolibrary/{id}
  try {
    const accRes = await fetch(`https://api.bunny.net/videolibrary/${libIdStr}`, {
      headers: { AccessKey: trimmedGlobalKey, Accept: "application/json" },
    });
    if (accRes.ok) {
      const data = await accRes.json();
      const resolvedKey = data.ApiKey || data.apiKey || data.ApiAccessKey;
      if (resolvedKey && typeof resolvedKey === "string" && !isMaskedOrInvalidKey(resolvedKey)) {
        return resolvedKey.trim();
      }
    }
  } catch (e: any) {
    console.warn(`[VaaS Key Resolver] Account API endpoint by ID failed for lib ${libIdStr}:`, e?.message || e);
  }

  // 3. Query Bunny Account API library list: https://api.bunny.net/videolibrary
  try {
    const accListRes = await fetch("https://api.bunny.net/videolibrary?page=1&perPage=100", {
      headers: { AccessKey: trimmedGlobalKey, Accept: "application/json" },
    });
    if (accListRes.ok) {
      const data = await accListRes.json();
      const rawList: any[] = Array.isArray(data) ? data : (data?.Items || []);
      const match = rawList.find((item: any) => String(item.Id || item.id).trim() === libIdStr);
      if (match) {
        const resolvedKey = match.ApiKey || match.apiKey || match.ApiAccessKey;
        if (resolvedKey && typeof resolvedKey === "string" && !isMaskedOrInvalidKey(resolvedKey)) {
          return resolvedKey.trim();
        }
      }
    }
  } catch (e: any) {
    console.warn(`[VaaS Key Resolver] Account API list failed for lib ${libIdStr}:`, e?.message || e);
  }

  // 4. Fallback to globalApiKey (if valid)
  return isMaskedOrInvalidKey(trimmedGlobalKey) ? "" : trimmedGlobalKey;
}

/**
 * Bunny Stream VaaS Provider Implementation
 * Uses SHA256 Token authentication & direct presigned upload API
 */
export class BunnyStreamProvider implements IVaasProvider {
  async generatePlaybackToken(params: PlaybackTokenParams, dbConfig?: any): Promise<PlaybackTokenResult> {
    const signingKey = dbConfig?.signingSecret || process.env.BUNNY_STREAM_TOKEN_KEY || "";
    let pullZoneUrl = (dbConfig?.cdnHost || process.env.BUNNY_STREAM_PULL_ZONE || "https://iframe.mediadelivery.net").replace(/\/+$/, "");
    if (pullZoneUrl === "https://video.bunnycdn.com" || !pullZoneUrl) {
      pullZoneUrl = "https://iframe.mediadelivery.net";
    }
    const libraryId = resolveLibraryId(params.videoLibraryId, dbConfig?.libraryId, process.env.BUNNY_LIBRARY_ID || "1001");
    
    const ttl = params.expiresInSeconds || dbConfig?.defaultTtlSeconds || 3600; // 1 hour token
    const expiresTimestamp = Math.floor(Date.now() / 1000) + ttl;
    
    // Hash token using token_key + video_id + expiration + optional IP lock
    const ipLock = process.env.VaaS_ENFORCE_IP_LOCK === "true" ? params.clientIp : "";
    const embedBase = pullZoneUrl.includes("/embed") ? pullZoneUrl : `${pullZoneUrl}/embed`;

    let token = "direct_preview_token";
    let playbackUrl = `${embedBase}/${libraryId}/${params.videoId}`;

    if (signingKey && signingKey.trim() !== "" && signingKey !== "bunny_secret_signing_key_default") {
      const tokenInput = `${signingKey}${params.videoId}${expiresTimestamp}${ipLock}`;
      token = crypto.createHash("sha256").update(tokenInput).digest("hex");
      playbackUrl += `?token=${token}&expires=${expiresTimestamp}`;
    }

    let watermark: DynamicWatermarkConfig | undefined = undefined;
    if (dbConfig?.enableWatermark !== false && !params.disableWatermark && !params.isGuestPreview) {
      watermark = {
        text: params.customWatermark?.text || `${params.userEmail} (ID: ${params.userId.substring(0, 8)})`,
        secondaryText: params.customWatermark?.secondaryText || `IP: ${params.clientIp} • ${new Date().toISOString().substring(0, 10)}`,
        opacity: dbConfig?.watermarkOpacity ?? params.customWatermark?.opacity ?? 0.4,
        fontSize: dbConfig?.watermarkFontSize ?? params.customWatermark?.fontSize ?? 13,
        color: dbConfig?.watermarkColor || params.customWatermark?.color || "rgba(255, 255, 255, 0.75)",
        positionIntervalMs: dbConfig?.watermarkIntervalMs ?? params.customWatermark?.positionIntervalMs ?? 10000,
      };
    }

    return {
      provider: "BUNNY_STREAM",
      videoId: params.videoId,
      playbackUrl,
      token,
      expiresAt: new Date(expiresTimestamp * 1000).toISOString(),
      watermark,
      drmInfo: {
        mode: dbConfig?.drmMode || "DYNAMIC_TOKEN",
      },
    };
  }

  verifyWebhookSignature(signature: string, rawBody: string, secret: string): boolean {
    if (!signature || !rawBody) return false;
    const computed = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(computed));
  }

  async generateUploadDelegationToken(params: UploadDelegationParams, dbConfig?: any): Promise<UploadDelegationResult> {
    const rawLib = params.libraryId || dbConfig?.libraryId || process.env.BUNNY_LIBRARY_ID || "1001";
    const libraryId = resolveLibraryId(rawLib, dbConfig?.libraryId, "1001");
    const globalApiKey = getEffectiveApiKey(undefined, dbConfig?.apiKey, process.env.BUNNY_API_KEY);
    const apiKey = await resolveBunnyLibraryKey(libraryId, globalApiKey, dbConfig?.libraryId);

    if (!apiKey || isMaskedOrInvalidKey(apiKey)) {
      throw new Error("لم يتم العثور على مفتاح Bunny Stream API Key صالح. يرجى إدخال مفتاح API للمكتبة في إعدادات VaaS.");
    }

    let generatedVideoId: string = "";

    // Create official video placeholder on Bunny Stream API
    try {
      const createRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos`, {
        method: "POST",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ title: params.title || "New Video Asset" }),
      });

      if (!createRes.ok) {
        const errText = await createRes.text().catch(() => "");
        console.error(`[Bunny Stream] Video creation failed with status ${createRes.status}: ${errText}`);
        throw new Error(`فشل إنشاء سجل الفيديو لدى Bunny Stream (رمز الاستجابة ${createRes.status}). يرجى التحقق من صحة مفتاح API ورقم المكتبة ${libraryId}.`);
      }

      const createData = await createRes.json();
      if (createData.guid || createData.id) {
        generatedVideoId = String(createData.guid || createData.id);
      } else {
        throw new Error("لم يرجع سيرفر Bunny Stream معرف الفيديو (GUID)");
      }
    } catch (e: any) {
      console.error("[Bunny Stream] Direct Video Creation Error:", e);
      throw new Error(e.message || "حدث خطأ أثناء التواصل مع سيرفرات Bunny Stream لإنشاء فيديو جديد");
    }

    const expiresTimestamp = Math.floor(Date.now() / 1000) + 86400; // 24 hours validity
    const authSignature = crypto.createHash("sha256").update(`${libraryId}${apiKey}${expiresTimestamp}${generatedVideoId}`).digest("hex");

    return {
      provider: "BUNNY_STREAM",
      uploadUrl: "https://video.bunnycdn.com/tusupload",
      videoId: generatedVideoId,
      libraryId,
      headers: {
        AuthorizationSignature: authSignature,
        AuthorizationExpire: expiresTimestamp.toString(),
        AuthorizationExpiration: expiresTimestamp.toString(),
        VideoId: generatedVideoId,
        LibraryId: String(libraryId),
      },
      expiresAt: new Date(expiresTimestamp * 1000).toISOString(),
    };
  }

  async fetchVideoStatus(libraryId: string, videoId: string, dbConfig?: any): Promise<{
    guid: string;
    status: number;
    statusName: "UPLOADING" | "PROCESSING" | "READY" | "ERROR";
    length: number;
    width: number;
    height: number;
    storageSize: number;
    thumbnailUrl: string;
  } | null> {
    try {
      const globalApiKey = getEffectiveApiKey(undefined, dbConfig?.apiKey, process.env.BUNNY_API_KEY);
      const apiKey = await resolveBunnyLibraryKey(libraryId, globalApiKey, dbConfig?.libraryId);

      if (!apiKey || isMaskedOrInvalidKey(apiKey)) return null;

      const res = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos/${videoId}`, {
        headers: { AccessKey: apiKey, Accept: "application/json" },
      });

      if (!res.ok) return null;

      const item = await res.json();
      const statusNum = item.status ?? item.Status ?? 0;
      let statusName: "UPLOADING" | "PROCESSING" | "READY" | "ERROR" = "PROCESSING";
      if (statusNum === 4) statusName = "READY";
      else if (statusNum === 3) statusName = "PROCESSING";
      else if (statusNum === 5) statusName = "ERROR";

      const thumbFile = item.thumbnailFileName || item.ThumbnailFileName;
      const thumbnailUrl = thumbFile 
        ? `/api/admin/vaas/bunny/thumbnail/${libraryId}/${videoId}`
        : `https://iframe.mediadelivery.net/play/${libraryId}/${videoId}/thumbnail.jpg`;

      return {
        guid: item.guid || videoId,
        status: statusNum,
        statusName,
        length: item.length || item.Length || item.duration || 0,
        width: item.width || 1920,
        height: item.height || 1080,
        storageSize: item.storageSize || item.StorageSize || 0,
        thumbnailUrl,
      };
    } catch (e) {
      console.error("[Bunny Stream] fetchVideoStatus error:", e);
      return null;
    }
  }
}

/**
 * YouTube Provider Implementation
 */
export class YouTubeProvider implements IVaasProvider {
  async generatePlaybackToken(params: PlaybackTokenParams, dbConfig?: any): Promise<PlaybackTokenResult> {
    let videoId = params.videoId || "";
    try {
      const urlObj = new URL(videoId);
      if (urlObj.hostname === 'youtu.be') {
        videoId = urlObj.pathname.slice(1).split('/')[0];
      } else if (urlObj.hostname.includes('youtube.com')) {
        videoId = urlObj.searchParams.get('v') || (urlObj.pathname.startsWith('/embed/') ? urlObj.pathname.slice(7).split('/')[0] : (urlObj.pathname.startsWith('/v/') ? urlObj.pathname.slice(3).split('/')[0] : videoId));
      }
    } catch {
      // not a URL
    }
    const playbackUrl = videoId.startsWith("http://") || videoId.startsWith("https://") 
      ? videoId 
      : `https://www.youtube.com/embed/${videoId}?autoplay=0&rel=0&modestbranding=1`;

    let watermark: DynamicWatermarkConfig | undefined = undefined;
    if (dbConfig?.enableWatermark !== false && !params.disableWatermark && !params.isGuestPreview) {
      watermark = {
        text: params.customWatermark?.text || `${params.userEmail} (ID: ${params.userId.substring(0, 8)})`,
        secondaryText: params.customWatermark?.secondaryText || `IP: ${params.clientIp} • YouTube Stream`,
        opacity: dbConfig?.watermarkOpacity ?? params.customWatermark?.opacity ?? 0.5,
        fontSize: dbConfig?.watermarkFontSize ?? params.customWatermark?.fontSize ?? 12,
        color: dbConfig?.watermarkColor || params.customWatermark?.color || "rgba(255, 255, 255, 0.8)",
        positionIntervalMs: dbConfig?.watermarkIntervalMs ?? params.customWatermark?.positionIntervalMs ?? 10000,
      };
    }

    return {
      provider: "YOUTUBE",
      videoId,
      playbackUrl,
      token: "youtube_token",
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
      watermark,
    };
  }

  verifyWebhookSignature(): boolean { return true; }
  async generateUploadDelegationToken(): Promise<any> { throw new Error("YouTube direct upload delegated via YouTube API"); }
}

/**
 * Vimeo Provider Implementation
 */
export class VimeoProvider implements IVaasProvider {
  async generatePlaybackToken(params: PlaybackTokenParams, dbConfig?: any): Promise<PlaybackTokenResult> {
    let videoId = params.videoId || "";
    try {
      const urlObj = new URL(videoId);
      if (urlObj.hostname.includes('vimeo.com')) {
        const parts = urlObj.pathname.split('/').filter(Boolean);
        const candidate = parts[parts.length - 1];
        if (candidate && validator.isNumeric(candidate)) {
          videoId = candidate;
        }
      }
    } catch {
      // not a URL
    }
    const playbackUrl = videoId.startsWith("http://") || videoId.startsWith("https://")
      ? videoId
      : `https://player.vimeo.com/video/${videoId}`;

    let watermark: DynamicWatermarkConfig | undefined = undefined;
    if (dbConfig?.enableWatermark !== false && !params.disableWatermark && !params.isGuestPreview) {
      watermark = {
        text: params.customWatermark?.text || `${params.userEmail} (ID: ${params.userId.substring(0, 8)})`,
        secondaryText: params.customWatermark?.secondaryText || `IP: ${params.clientIp} • Vimeo Stream`,
        opacity: dbConfig?.watermarkOpacity ?? params.customWatermark?.opacity ?? 0.5,
        fontSize: dbConfig?.watermarkFontSize ?? params.customWatermark?.fontSize ?? 12,
        color: dbConfig?.watermarkColor || params.customWatermark?.color || "rgba(255, 255, 255, 0.8)",
        positionIntervalMs: dbConfig?.watermarkIntervalMs ?? params.customWatermark?.positionIntervalMs ?? 10000,
      };
    }

    return {
      provider: "VIMEO",
      videoId,
      playbackUrl,
      token: "vimeo_token",
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
      watermark,
    };
  }

  verifyWebhookSignature(): boolean { return true; }
  async generateUploadDelegationToken(): Promise<any> { throw new Error("Vimeo direct upload delegated via Vimeo API"); }
}

/**
 * Direct URL / Media File Provider Implementation
 */
export class DirectUrlProvider implements IVaasProvider {
  async generatePlaybackToken(params: PlaybackTokenParams, dbConfig?: any): Promise<PlaybackTokenResult> {
    const playbackUrl = params.videoId;
    let watermark: DynamicWatermarkConfig | undefined = undefined;
    if (dbConfig?.enableWatermark !== false && !params.disableWatermark && !params.isGuestPreview) {
      watermark = {
        text: params.customWatermark?.text || `${params.userEmail} (ID: ${params.userId.substring(0, 8)})`,
        secondaryText: params.customWatermark?.secondaryText || `IP: ${params.clientIp} • Direct Stream`,
        opacity: dbConfig?.watermarkOpacity ?? params.customWatermark?.opacity ?? 0.4,
        fontSize: dbConfig?.watermarkFontSize ?? params.customWatermark?.fontSize ?? 12,
        color: dbConfig?.watermarkColor || params.customWatermark?.color || "rgba(255, 255, 255, 0.8)",
        positionIntervalMs: dbConfig?.watermarkIntervalMs ?? params.customWatermark?.positionIntervalMs ?? 10000,
      };
    }

    return {
      provider: "DIRECT_URL",
      videoId: params.videoId,
      playbackUrl,
      token: "direct_token",
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
      watermark,
    };
  }

  verifyWebhookSignature(): boolean { return true; }
  async generateUploadDelegationToken(): Promise<any> { throw new Error("Direct upload handled via media manager"); }
}

/**
 * Modular Dynamic Provider Factory with DB Config Resolution
 */
export class VaasProviderFactory {
  private static providers: Record<string, IVaasProvider> = {
    BUNNY_STREAM: new BunnyStreamProvider(),
    YOUTUBE: new YouTubeProvider(),
    VIMEO: new VimeoProvider(),
    DIRECT_URL: new DirectUrlProvider(),
    LOCAL_MEDIA: new DirectUrlProvider(),
    LOCAL: new DirectUrlProvider(),
    MP4: new DirectUrlProvider(),
    HLS: new DirectUrlProvider(),
  };

  public static getProvider(providerName: string): IVaasProvider {
    const normalized = (providerName || "BUNNY_STREAM").toUpperCase();
    
    const provider = this.providers[normalized];
    if (!provider) {
      return this.providers["BUNNY_STREAM"];
    }
    return provider;
  }

  public static async getProviderWithDbConfig(providerName: string) {
    const normalized = (providerName || "BUNNY_STREAM").toUpperCase();
    const provider = this.getProvider(normalized);

    let dbConfig = null;
    try {
      dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: normalized },
      });
    } catch (e: any) {
      console.error(`[SECURITY_ALERT] Database error during VaaS Provider config lookup (${normalized}):`, e?.message || e);
    }

    return {
      provider,
      dbConfig,
    };
  }
}
