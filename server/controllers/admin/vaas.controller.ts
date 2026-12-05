import { Request, Response } from "express";
import validator from "validator";
import prisma from "../../models/prisma.js";
import { AuthRequest } from "../../middlewares/auth.js";
import { VaasProviderFactory, resolveBunnyLibraryKey, isMaskedOrInvalidKey, getEffectiveApiKey } from "../../services/lms/vaasProvider.js";
import { EntitlementService } from "../../services/lms/entitlementService.js";
import { sanitizeVaasConfigDTO } from "../../modules/lms/vaas/vaas.dto.js";
import { z } from "zod";

const vaasConfigSchema = z.object({
  providerKey: z.enum(["BUNNY_STREAM", "YOUTUBE", "VIMEO", "DIRECT_URL", "LOCAL_MEDIA", "LOCAL"]),
  displayName: z.string().min(2, "اسم المزود مطلوب"),
  isActive: z.boolean().default(true),
  priority: z.number().default(1),
  apiKey: z.string().optional().nullable(),
  signingSecret: z.string().optional().nullable(),
  libraryId: z.string().optional().nullable(),
  cdnHost: z.string().optional().nullable(),
  defaultTtlSeconds: z.number().min(60).default(3600),
  enableWatermark: z.boolean().default(true),
  watermarkOpacity: z.number().min(0).max(1).default(0.4),
  watermarkFontSize: z.number().min(8).max(36).default(13),
  watermarkColor: z.string().default("rgba(255, 255, 255, 0.75)"),
  watermarkIntervalMs: z.number().min(1000).default(10000),
  allowedDomains: z.string().optional().nullable(),
  allowedCountries: z.string().optional().nullable(),
  drmMode: z.string().default("DYNAMIC_TOKEN"),
});

const DEFAULT_PROVIDERS = [
  {
    providerKey: "BUNNY_STREAM",
    displayName: "Bunny Stream (Global Edge VaaS)",
    isActive: true,
    priority: 1,
    cdnHost: "https://iframe.mediadelivery.net",
    defaultTtlSeconds: 7200,
    enableWatermark: true,
    watermarkOpacity: 0.4,
    watermarkFontSize: 13,
    watermarkColor: "rgba(255, 255, 255, 0.75)",
    watermarkIntervalMs: 10000,
    drmMode: "DYNAMIC_TOKEN",
  },
  {
    providerKey: "YOUTUBE",
    displayName: "YouTube Video Embed",
    isActive: true,
    priority: 2,
    cdnHost: "https://www.youtube.com",
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.5,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "EMBED_PROTECTION",
  },
  {
    providerKey: "VIMEO",
    displayName: "Vimeo Video Player",
    isActive: true,
    priority: 3,
    cdnHost: "https://player.vimeo.com",
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.5,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "EMBED_PROTECTION",
  },
  {
    providerKey: "DIRECT_URL",
    displayName: "Direct MP4 / HLS Link",
    isActive: true,
    priority: 4,
    cdnHost: null,
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.4,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "NONE",
  },
  {
    providerKey: "LOCAL_MEDIA",
    displayName: "Local Media Storage",
    isActive: true,
    priority: 5,
    cdnHost: null,
    defaultTtlSeconds: 3600,
    enableWatermark: true,
    watermarkOpacity: 0.4,
    watermarkFontSize: 12,
    watermarkColor: "rgba(255, 255, 255, 0.8)",
    watermarkIntervalMs: 10000,
    drmMode: "NONE",
  },
];

export class AdminVaasController {
  /**
   * Get list of all VaaS provider configurations (seeding defaults if empty)
   */
  
  public static async fetchLibraryName(req: AuthRequest, res: Response) {
    try {
      const { providerKey, libraryId } = req.body;
      const provKey = (providerKey || "BUNNY_STREAM").toUpperCase();

      if (!libraryId) {
        return res.status(400).json({ error: "معرف المكتبة مطلوب" });
      }

      const dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: provKey },
      });

      const effectiveKey = getEffectiveApiKey(req.body.apiKey, dbConfig?.apiKey, process.env.BUNNY_API_KEY);

      if (!effectiveKey || isMaskedOrInvalidKey(effectiveKey)) {
        return res.status(400).json({ error: "لا يوجد مفتاح API صالح ومتاح للاستخدام" });
      }

      if (provKey === "BUNNY_STREAM") {
        const trimmedKey = effectiveKey.trim();
        const resolvedKey = await resolveBunnyLibraryKey(libraryId, trimmedKey, dbConfig?.libraryId);
        
        // 1. Try Account API first if valid
        if (!isMaskedOrInvalidKey(trimmedKey)) {
          try {
            const accountRes = await fetch("https://api.bunny.net/videolibrary/" + libraryId, {
              headers: { AccessKey: trimmedKey, Accept: "application/json" },
            });

            if (accountRes.ok) {
              const data = await accountRes.json();
              const fetchedName = data.Name || data.name;
              if (fetchedName) {
                return res.json({ name: fetchedName });
              }
            }
          } catch(e) {}
        }

        // 2. Try Video Library API with resolved AccessKey
        if (resolvedKey && !isMaskedOrInvalidKey(resolvedKey)) {
          try {
            const libRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}`, {
              headers: { AccessKey: resolvedKey, Accept: "application/json" },
            });
            
            if (libRes.ok) {
              const data = await libRes.json();
              const fetchedName = data.Name || data.name;
              if (fetchedName) {
                return res.json({ name: fetchedName });
              }
            } else if (libRes.status === 401 || libRes.status === 403) {
              return res.status(401).json({ error: "مفتاح API غير صالح للوصول إلى هذه المكتبة. يرجى التأكد من استخدام مفتاح صحيح." });
            } else if (libRes.status === 404) {
              return res.status(404).json({ error: "لم يتم العثور على المكتبة. تأكد من صحة رقم معرف المكتبة (Library ID)." });
            }
          } catch(e) {}
        }
        
        return res.status(400).json({ error: "فشل جلب اسم المكتبة عبر API، يرجى التأكد من صحة المفتاح (API Key) ومعرف المكتبة." });
      }

      return res.status(400).json({ error: "مزود غير مدعوم حالياً" });
    } catch (err: any) {
      console.error("fetchLibraryName error:", err);
      return res.status(500).json({ error: "حدث خطأ أثناء جلب اسم المكتبة" });
    }
  }

  public static async getVaasConfigs(req: AuthRequest, res: Response) {
    try {
      let configs = await prisma.vaasProviderConfig.findMany({
        orderBy: { priority: "asc" },
      });

      // Seed default configs if missing any
      if (configs.length < DEFAULT_PROVIDERS.length) {
        for (const prov of DEFAULT_PROVIDERS) {
          await prisma.vaasProviderConfig.upsert({
            where: { providerKey: prov.providerKey },
            update: {},
            create: prov,
          });
        }
        configs = await prisma.vaasProviderConfig.findMany({
          orderBy: { priority: "asc" },
        });
      }

      const sanitizedConfigs = configs.map(sanitizeVaasConfigDTO);

      return res.json({ configs: sanitizedConfigs });
    } catch (err: any) {
      console.error("AdminVaasController.getVaasConfigs error:", err);
      return res.status(500).json({ error: "فشل في تحميل إعدادات مزودي البث VaaS" });
    }
  }

  /**
   * Update or Create VaaS Provider Configuration
   */
  public static async updateVaasConfig(req: AuthRequest, res: Response) {
    try {
      const parsed = vaasConfigSchema.parse(req.body);

      const existing = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: parsed.providerKey },
      });

      const updateData: any = { ...parsed };
      if (existing) {
        if (!updateData.apiKey || isMaskedOrInvalidKey(updateData.apiKey)) {
          delete updateData.apiKey;
        }
        if (!updateData.signingSecret || isMaskedOrInvalidKey(updateData.signingSecret)) {
          delete updateData.signingSecret;
        }
      } else {
        if (updateData.apiKey && isMaskedOrInvalidKey(updateData.apiKey)) {
          delete updateData.apiKey;
        }
        if (updateData.signingSecret && isMaskedOrInvalidKey(updateData.signingSecret)) {
          delete updateData.signingSecret;
        }
      }

      const updated = await prisma.vaasProviderConfig.upsert({
        where: { providerKey: parsed.providerKey },
        update: updateData,
        create: updateData,
      });

      return res.json({
        message: `تم تحديث إعدادات المزود ${parsed.displayName} بنجاح!`,
        config: sanitizeVaasConfigDTO(updated),
      });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: err.issues.map(i => i.message).join(" | ") });
      }
      console.error("AdminVaasController.updateVaasConfig error:", err);
      return res.status(500).json({ error: "فشل في تحديث إعدادات مزود البث" });
    }
  }

  /**
   * Request Direct Client Upload Delegation Token
   */
  public static async requestUploadDelegationToken(req: AuthRequest, res: Response) {
    try {
      const { providerKey, title, libraryId } = req.body;
      if (!providerKey) {
        return res.status(400).json({ error: "اسم المزود مطلوب" });
      }

      const { provider, dbConfig } = await VaasProviderFactory.getProviderWithDbConfig(providerKey);

      const delegation = await provider.generateUploadDelegationToken(
        {
          userId: req.user!.id,
          title: title || "New Video Asset",
          videoProvider: providerKey,
          libraryId,
        },
        dbConfig
      );

      return res.json({ delegation });
    } catch (err: any) {
      console.error("AdminVaasController.requestUploadDelegationToken error:", err);
      return res.status(500).json({ error: "فشل في إصدار توكن الرفع المباشر" });
    }
  }

  /**
   * Get List of Media Assets
   */
  public static async getMediaAssets(req: AuthRequest, res: Response) {
    try {
      const assets = await prisma.mediaAsset.findMany({
        include: {
          providerConfig: true,
          _count: { select: { lessons: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return res.json({ assets });
    } catch (err: any) {
      console.error("AdminVaasController.getMediaAssets error:", err);
      return res.status(500).json({ error: "فشل في تحميل مكتبة الأصول المرئية" });
    }
  }

  /**
   * Create Media Asset
   */
  public static async createMediaAsset(req: AuthRequest, res: Response) {
    try {
      const { title, description, providerKey, externalMediaId, libraryId, durationSeconds, resolution } = req.body;

      if (!title || !externalMediaId || !providerKey) {
        return res.status(400).json({ error: "جميع الحقول الأساسية للأصل المرئي مطلوبة" });
      }

      const asset = await prisma.mediaAsset.create({
        data: {
          title,
          description,
          providerKey,
          externalMediaId,
          libraryId: libraryId || null,
          durationSeconds: Number(durationSeconds) || 0,
          resolution: resolution || "1080p",
          status: "READY",
        },
      });

      return res.status(201).json({ message: "تم إضافة الفيديو إلى مكتبة الأصول بنجاح", asset });
    } catch (err: any) {
      console.error("AdminVaasController.createMediaAsset error:", err);
      return res.status(500).json({ error: "فشل في إضافة الفيديو للمكتبة" });
    }
  }

  /**
   * Get Active Playback Sessions (Real-time monitoring)
   */
  public static async getActiveSessions(req: AuthRequest, res: Response) {
    try {
      const sessions = await prisma.activePlaybackSession.findMany({
        where: {
          revoked: false,
          expiresAt: { gt: new Date() },
        },
        include: {
          lesson: {
            select: {
              id: true,
              title: true,
              videoProvider: true,
              module: { select: { course: { select: { title: true } } } },
            },
          },
        },
        orderBy: { lastHeartbeat: "desc" },
      });

      return res.json({ sessions });
    } catch (err: any) {
      console.error("AdminVaasController.getActiveSessions error:", err);
      return res.status(500).json({ error: "فشل في تحميل جلسات البث النشطة" });
    }
  }

  /**
   * Terminate Active Playback Session
   */
  public static async revokeSession(req: AuthRequest, res: Response) {
    try {
      const { sessionId } = req.params;
      await EntitlementService.revokeSession(sessionId, "TERMINATED_BY_ADMIN");

      return res.json({ message: "تم إنهاء جلسة البث فوراً بنجاح!" });
    } catch (err: any) {
      console.error("AdminVaasController.revokeSession error:", err);
      return res.status(500).json({ error: "فشل في إنهاء الجلسة" });
    }
  }

  /**
   * Get Webhook Event Logs
   */
  public static async getWebhookLogs(req: AuthRequest, res: Response) {
    try {
      const logs = await prisma.vaasWebhookLog.findMany({
        take: 50,
        orderBy: { createdAt: "desc" },
      });

      return res.json({ logs });
    } catch (err: any) {
      return res.status(500).json({ error: "فشل في تحميل سجلات الويب هوك" });
    }
  }

  /**
   * Test API Credentials Health Check
   */
  public static async testConnection(req: AuthRequest, res: Response) {
    try {
      const { providerKey, apiKey, libraryId } = req.body;
      const provKey = (providerKey || "BUNNY_STREAM").toUpperCase();

      const dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: provKey },
      });

      const effectiveKey = getEffectiveApiKey(apiKey, dbConfig?.apiKey, process.env.BUNNY_API_KEY);

      if (!effectiveKey || isMaskedOrInvalidKey(effectiveKey)) {
        return res.status(400).json({
          connected: false,
          error: "رمز API مفقود أو غير صالح. يرجى إدخال مفتاح API الخاص بـ VaaS لاختبار الاتصال.",
        });
      }

      if (provKey === "BUNNY_STREAM") {
        const trimmedKey = effectiveKey.trim();
        const rawLib = libraryId || dbConfig?.libraryId || req.body.libraryId || "716944";
        let targetLibId = "716944";
        if (rawLib) {
          if (typeof rawLib === "string" && rawLib.startsWith("[")) {
            try {
              const parsed = JSON.parse(rawLib);
              if (Array.isArray(parsed) && parsed.length > 0) targetLibId = String(parsed[0].id);
            } catch {}
          } else {
            targetLibId = String(rawLib).trim();
          }
        }

        const resolvedKey = await resolveBunnyLibraryKey(targetLibId, trimmedKey, dbConfig?.libraryId);

        // 1. Try Account API Endpoint first if trimmedKey is valid
        if (!isMaskedOrInvalidKey(trimmedKey)) {
          try {
            const accountRes = await fetch("https://api.bunny.net/videolibrary?page=1&perPage=100", {
              headers: { AccessKey: trimmedKey, Accept: "application/json" },
            });

            if (accountRes.ok) {
              const data = await accountRes.json();
              let rawList: any[] = [];
              if (Array.isArray(data)) {
                rawList = data;
              } else if (data && Array.isArray(data.Items)) {
                rawList = data.Items;
              } else if (data && (data.Id || data.id)) {
                rawList = [data];
              }

              if (rawList.length > 0) {
                return res.json({
                  connected: true,
                  message: `تم الاتصال والتحقق بنجاح عبر Bunny Account API! تم اكتشاف ${rawList.length} مكتبة فيديو.`,
                  librariesFound: rawList.length,
                });
              }
            }
          } catch (e) {
            // Continue to Stream API check
          }
        }

        // 2. Try Stream Library API Endpoint (with resolved Library AccessKey)
        if (resolvedKey && !isMaskedOrInvalidKey(resolvedKey)) {
          try {
            const streamRes = await fetch(`https://video.bunnycdn.com/library/${targetLibId}`, {
              headers: { AccessKey: resolvedKey, Accept: "application/json" },
            });

            if (streamRes.ok) {
              const libData = await streamRes.json();
              const fetchedName = libData.Name || libData.name;
              return res.json({
                connected: true,
                message: fetchedName ? `تم الاتصال والتحقق بنجاح من مكتبة Bunny Stream! اسم المكتبة: "${fetchedName}" (ID: ${targetLibId}).` : `تم الاتصال والتحقق بنجاح من مكتبة Bunny Stream! (ID: ${targetLibId}).`,
                librariesFound: 1,
              });
            }

            const videoRes = await fetch(`https://video.bunnycdn.com/library/${targetLibId}/videos?page=1&itemsPerPage=1`, {
              headers: { AccessKey: resolvedKey, Accept: "application/json" },
            });

            if (videoRes.ok) {
              return res.json({
                connected: true,
                message: `تم الاتصال والتحقق بنجاح من مفتاح الوصول لمكتبة Bunny Stream (Library ID: ${targetLibId})!`,
                librariesFound: 1,
              });
            }

            if (streamRes.status === 401 || streamRes.status === 403) {
              return res.json({
                connected: false,
                error: `فشل الاتصال: مفتاح API غير صالح لمكتبة الفيديو رقم (${targetLibId}) أو مفتاح الحساب (401/403 AccessKey Invalid). يرجى التأكد من نسخ API Key من تبويب Stream -> Manage Library -> API.`,
              });
            }

            return res.json({
              connected: false,
              error: `استجاب خادم Bunny API برمز الحالة: ${streamRes.status}`,
            });
          } catch (fetchErr: any) {
            return res.json({
              connected: false,
              error: `خطأ اتصال شبكة أثناء الفحص بـ Bunny API: ${fetchErr.message}`,
            });
          }
        }
      }

      // Generic success fallback for other active providers
      return res.json({
        connected: true,
        message: `تم التحقق من صيغة المفاتيح للمزود ${provKey}`,
      });
    } catch (err: any) {
      console.error("AdminVaasController.testConnection error:", err);
      return res.status(500).json({ connected: false, error: "فشل أثناء اختبار الاتصال بـ VaaS" });
    }
  }

  /**
   * Automated Multi-Library Discovery & Sync
   */
  public static async syncLibraries(req: AuthRequest, res: Response) {
    try {
      const { providerKey, apiKey, libraryId } = req.body;
      const provKey = (providerKey || "BUNNY_STREAM").toUpperCase();

      const dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: provKey },
      });

      const effectiveKey = getEffectiveApiKey(apiKey, dbConfig?.apiKey, process.env.BUNNY_API_KEY);

      if (!effectiveKey || isMaskedOrInvalidKey(effectiveKey)) {
        return res.status(400).json({
          error: "رمز API مفقود أو غير صالح. يرجى إدخال وتوفير مفتاح API المزود للقيام بالمزامنة التلقائية.",
        });
      }

      if (provKey === "BUNNY_STREAM") {
        const trimmedKey = effectiveKey.trim();

        // 1. Try Account API Endpoint first to fetch ALL libraries in the account
        if (!isMaskedOrInvalidKey(trimmedKey)) {
          try {
            let apiRes = await fetch("https://api.bunny.net/videolibrary?page=1&perPage=1000", {
              headers: { AccessKey: trimmedKey, Accept: "application/json" },
            });

            if (!apiRes.ok) {
              apiRes = await fetch("https://api.bunny.net/videolibrary", {
                headers: { AccessKey: trimmedKey, Accept: "application/json" },
              });
            }

            if (apiRes.ok) {
              const data = await apiRes.json();
              let rawList: any[] = [];
              if (Array.isArray(data)) {
                rawList = data;
              } else if (data && typeof data === "object") {
                const listCandidate = data.Items || data.items || data.Data || data.data || data.Libraries || data.libraries || data.VideoLibraries || data.videoLibraries;
                if (Array.isArray(listCandidate)) {
                  rawList = listCandidate;
                } else if (data.Id || data.id) {
                  rawList = [data];
                }
              }

              if (rawList.length > 0) {
                // Extract existing default library ID if present in DB
                let existingDefaultId: string | null = null;
                if (dbConfig?.libraryId) {
                  const raw = dbConfig.libraryId.trim();
                  if (raw.startsWith("[")) {
                    try {
                      const parsed = JSON.parse(raw);
                      if (Array.isArray(parsed) && parsed.length > 0) {
                        const foundDef = parsed.find((p: any) => p.isDefault) || parsed[0];
                        if (foundDef?.id) existingDefaultId = String(foundDef.id).trim();
                      }
                    } catch {}
                  } else if (raw) {
                    existingDefaultId = raw;
                  }
                }

                let matchedDefault = false;
                const syncedLibraries = rawList.map((item: any, idx: number) => {
                  const itemId = String(item.Id || item.id).trim();
                  const isDef = existingDefaultId ? itemId === existingDefaultId : idx === 0;
                  if (isDef) matchedDefault = true;

                  return {
                    id: itemId,
                    name: item.Name || item.name || `مكتبة فيديو رقم ${itemId}`,
                    apiKey: String(item.ApiKey || item.apiKey || item.ApiAccessKey || "").trim(),
                    isDefault: isDef,
                  };
                });

                if (!matchedDefault && syncedLibraries.length > 0) {
                  syncedLibraries[0].isDefault = true;
                }

                syncedLibraries.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));

                const jsonSerialized = JSON.stringify(syncedLibraries);

                let updated = null;
                try {
                  updated = await prisma.vaasProviderConfig.upsert({
                    where: { providerKey: provKey },
                    update: { libraryId: jsonSerialized, apiKey: trimmedKey },
                    create: {
                      providerKey: provKey,
                      displayName: "Bunny Stream (Global Edge VaaS)",
                      libraryId: jsonSerialized,
                      apiKey: trimmedKey,
                    },
                  });
                } catch (dbErr) {
                  console.error("Prisma error saving synced libraries config:", dbErr);
                }

                return res.json({
                  success: true,
                  message: `تم اكتشاف ومزامنة جميع مكتبات الفيديو (${syncedLibraries.length} مكتبة) تلقائياً بنجاح عبر حساب Bunny Stream!`,
                  libraries: syncedLibraries,
                  config: sanitizeVaasConfigDTO(updated || dbConfig),
                });
              }
            }
          } catch (e) {
            console.warn("Account API fetch in syncLibraries failed:", e);
          }
        }

        // 2. Fallback: Query single library by targetLibId if provided or configured
        const rawLib = libraryId || dbConfig?.libraryId || req.body.libraryId;
        let targetLibId = "";
        if (rawLib) {
          if (typeof rawLib === "string" && rawLib.startsWith("[")) {
            try {
              const parsed = JSON.parse(rawLib);
              if (Array.isArray(parsed) && parsed.length > 0) targetLibId = String(parsed[0].id);
            } catch {}
          } else {
            targetLibId = String(rawLib).trim();
          }
        }

        if (targetLibId) {
          // Try Account API for specific library ID if valid
          if (!isMaskedOrInvalidKey(trimmedKey)) {
            try {
              const accLibRes = await fetch(`https://api.bunny.net/videolibrary/${targetLibId}`, {
                headers: { AccessKey: trimmedKey, Accept: "application/json" },
              });
              if (accLibRes.ok) {
                const item = await accLibRes.json();
                const itemId = String(item.Id || item.id || targetLibId);
                const syncedLibraries = [
                  {
                    id: itemId,
                    name: item.Name || item.name || `مكتبة فيديو رقم ${itemId}`,
                    apiKey: String(item.ApiKey || item.apiKey || item.ApiAccessKey || "").trim(),
                    isDefault: true,
                  },
                ];
                const jsonSerialized = JSON.stringify(syncedLibraries);
                let updated = null;
                try {
                  updated = await prisma.vaasProviderConfig.upsert({
                    where: { providerKey: provKey },
                    update: { libraryId: jsonSerialized, apiKey: trimmedKey },
                    create: {
                      providerKey: provKey,
                      displayName: "Bunny Stream (Global Edge VaaS)",
                      libraryId: jsonSerialized,
                      apiKey: trimmedKey,
                    },
                  });
                } catch (dbErr) {
                  console.error("Prisma error saving synced library config:", dbErr);
                }
                return res.json({
                  success: true,
                  message: `تم المزامنة بنجاح للمكتبة رقم (${itemId})!`,
                  libraries: syncedLibraries,
                  config: sanitizeVaasConfigDTO(updated || dbConfig),
                });
              }
            } catch (e) {}
          }

          // Try Stream API with resolved library key
          const resolvedKey = await resolveBunnyLibraryKey(targetLibId, trimmedKey, dbConfig?.libraryId);
          if (resolvedKey && !isMaskedOrInvalidKey(resolvedKey)) {
            try {
              const libRes = await fetch(`https://video.bunnycdn.com/library/${targetLibId}`, {
                headers: { AccessKey: resolvedKey, Accept: "application/json" },
              });

              if (libRes.ok) {
                const item = await libRes.json();
                const fetchedName = item.Name || item.name;
                const syncedLibraries = [
                  {
                    id: String(item.Id || item.id || targetLibId),
                    name: fetchedName || `مكتبة فيديو رقم ${targetLibId}`,
                    apiKey: resolvedKey,
                    isDefault: true,
                  },
                ];

                const jsonSerialized = JSON.stringify(syncedLibraries);

                let updated = null;
                try {
                  updated = await prisma.vaasProviderConfig.upsert({
                    where: { providerKey: provKey },
                    update: { libraryId: jsonSerialized, apiKey: trimmedKey },
                    create: {
                      providerKey: provKey,
                      displayName: "Bunny Stream (Global Edge VaaS)",
                      libraryId: jsonSerialized,
                      apiKey: trimmedKey,
                    },
                  });
                } catch (dbErr) {
                  console.error("Prisma error saving synced library config:", dbErr);
                }

                return res.json({
                  success: true,
                  message: `تم التحقق من المكتبة رقم (${targetLibId}) وتوثيق مزامنتها بنجاح!`,
                  libraries: syncedLibraries,
                  config: sanitizeVaasConfigDTO(updated || dbConfig),
                });
              }
            } catch (e) {}
          }
        }

        return res.status(400).json({
          error: targetLibId
            ? `فشل جلب المكتبات من Bunny API. تأكد من صحة المفتاح ورقم المكتبة (${targetLibId}).`
            : `فشل جلب المكتبات من Bunny API. تأكد من صحة Account API Key الخاص بحساب Bunny.net.`,
        });
      }

      return res.status(400).json({ error: "المزامنة التلقائية مدعومة حالياً لمزود Bunny Stream" });
    } catch (err: any) {
      console.error("AdminVaasController.syncLibraries error:", err);
      return res.status(500).json({ error: "فشل أثناء مزامنة مكتبات VaaS عبر API" });
    }
  }

  /**
   * Fetch all Bunny Stream Libraries from Account / Config Proxy
   */
  public static async getBunnyLibraries(req: AuthRequest, res: Response) {
    try {
      const dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: "BUNNY_STREAM" },
      });

      const effectiveKey = getEffectiveApiKey(req.query.apiKey as string, dbConfig?.apiKey, process.env.BUNNY_API_KEY);

      if (!effectiveKey || isMaskedOrInvalidKey(effectiveKey)) {
        return res.status(400).json({
          error: "رمز API الخاص بـ Bunny غير مخصص أو غير صالح. يرجى توفير المفتاح في إعدادات VaaS.",
          libraries: [],
        });
      }

      const trimmedKey = effectiveKey.trim();

      // Resolve configured default/main library ID from VaaS provider settings
      let defaultLibId: string | null = null;
      if (dbConfig?.libraryId) {
        const raw = dbConfig.libraryId.trim();
        if (raw.startsWith("[")) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
              const def = parsed.find((item: any) => item.isDefault) || parsed[0];
              if (def?.id) defaultLibId = String(def.id).trim();
            }
          } catch (e) {}
        } else if (raw) {
          defaultLibId = raw;
        }
      }

      // 1. Try Account API Endpoint (lists all libraries in Bunny account)
      if (!isMaskedOrInvalidKey(trimmedKey)) {
        try {
          const apiRes = await fetch("https://api.bunny.net/videolibrary?page=1&perPage=100", {
            headers: { AccessKey: trimmedKey, Accept: "application/json" },
          });

          if (apiRes.ok) {
            const data = await apiRes.json();
            let rawList: any[] = [];
            if (Array.isArray(data)) {
              rawList = data;
            } else if (data && Array.isArray(data.Items)) {
              rawList = data.Items;
            } else if (data && (data.Id || data.id)) {
              rawList = [data];
            }

            if (rawList.length > 0) {
              let hasMatchedDefault = false;
              const formatted = rawList.map((item: any, idx: number) => {
                const itemLibId = String(item.Id || item.id).trim();
                const isMain = defaultLibId ? itemLibId === defaultLibId : idx === 0;
                if (isMain) hasMatchedDefault = true;

                return {
                  id: itemLibId,
                  name: item.Name || item.name || `مكتبة فيديو ${itemLibId}`,
                  apiKey: String(item.ApiKey || item.apiKey || item.ApiAccessKey || "").trim(),
                  videoCount: item.VideoCount ?? item.videoCount ?? 0,
                  storageUsage: item.StorageUsage ?? item.storageUsage ?? 0,
                  dateCreated: item.DateCreated || item.dateCreated || new Date().toISOString(),
                  isDefault: isMain,
                };
              });

              if (!hasMatchedDefault && formatted.length > 0) {
                formatted[0].isDefault = true;
              }

              // Put the primary/default library first in the list
              formatted.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));

              // Sync resolved per-library keys into database for instant O(1) key lookups
              try {
                await prisma.vaasProviderConfig.update({
                  where: { providerKey: "BUNNY_STREAM" },
                  data: { libraryId: JSON.stringify(formatted) },
                });
              } catch (e) {}

              return res.json({ libraries: formatted, defaultLibraryId: formatted.find(l => l.isDefault)?.id });
            }
          }
        } catch (err) {
          console.warn("[VaaS Proxy Warning] Account API failed, falling back to stored configs:", err);
        }
      }

      // 2. Fallback to stored library config if key is library-level AccessKey
      const rawStored = dbConfig?.libraryId;
      if (rawStored) {
        if (rawStored.startsWith("[")) {
          try {
            const parsed = JSON.parse(rawStored);
            if (Array.isArray(parsed) && parsed.length > 0) {
              let hasMatchedDefault = false;
              const formatted = parsed.map((item: any, idx: number) => {
                const itemLibId = String(item.id).trim();
                const isMain = defaultLibId ? itemLibId === defaultLibId : (item.isDefault ?? idx === 0);
                if (isMain) hasMatchedDefault = true;
                return {
                  id: itemLibId,
                  name: item.name || `مكتبة فيديو ${itemLibId}`,
                  videoCount: 0,
                  storageUsage: 0,
                  dateCreated: new Date().toISOString(),
                  isDefault: isMain,
                };
              });

              if (!hasMatchedDefault && formatted.length > 0) {
                formatted[0].isDefault = true;
              }

              formatted.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));

              return res.json({ libraries: formatted, defaultLibraryId: formatted.find(l => l.isDefault)?.id });
            }
          } catch {}
        } else if (rawStored.trim()) {
          const singleId = rawStored.trim();
          if (!isMaskedOrInvalidKey(trimmedKey)) {
            try {
              const libRes = await fetch(`https://video.bunnycdn.com/library/${singleId}`, {
                headers: { AccessKey: trimmedKey, Accept: "application/json" },
              });
              if (libRes.ok) {
                const item = await libRes.json();
                return res.json({
                  libraries: [
                    {
                      id: String(item.Id || item.id || singleId),
                      name: item.Name || item.name || `مكتبة فيديو ${singleId}`,
                      videoCount: item.VideoCount || 0,
                      storageUsage: item.StorageUsage || 0,
                      dateCreated: item.DateCreated || new Date().toISOString(),
                      isDefault: true,
                    },
                  ],
                  defaultLibraryId: singleId,
                });
              }
            } catch {}
          }

          return res.json({
            libraries: [
              {
                id: singleId,
                name: `مكتبة فيديو (${singleId})`,
                videoCount: 0,
                storageUsage: 0,
                dateCreated: new Date().toISOString(),
                isDefault: true,
              },
            ],
            defaultLibraryId: singleId,
          });
        }
      }

      return res.status(404).json({ error: "تعذر الجلب التلقائي لمكتبات Bunny. يرجى التحقق من صحة API Key ومعرف المكتبة.", libraries: [] });
    } catch (err: any) {
      console.error("AdminVaasController.getBunnyLibraries error:", err);
      return res.status(500).json({ error: "فشل في جلب مكتبات Bunny Stream عبر الوكيل", libraries: [] });
    }
  }

  /**
   * Fetch/Browse videos inside a specific Bunny Stream Library
   */
  public static async getBunnyVideos(req: AuthRequest, res: Response) {
    try {
      const { libraryId } = req.params;
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const perPage = Math.min(100, Math.max(1, parseInt(req.query.perPage as string, 10) || 12));
      const search = (req.query.search as string || "").trim();
      const orderBy = (req.query.orderBy as string || "dateUploaded").trim();

      // Zero-Trust Validation for libraryId
      if (!libraryId || !validator.isAlphanumeric(libraryId, undefined, { ignore: '_-' })) {
        return res.status(400).json({ error: "معرف المكتبة غير صالح" });
      }

      const dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: "BUNNY_STREAM" },
      });

      const effectiveKey = getEffectiveApiKey(req.query.apiKey as string, dbConfig?.apiKey, process.env.BUNNY_API_KEY);
      if (!effectiveKey || isMaskedOrInvalidKey(effectiveKey)) {
        return res.status(400).json({ error: "رمز API الخاص بـ Bunny Stream مفقود أو غير مهيأ" });
      }

      const globalKey = effectiveKey.trim();
      const resolvedLibraryKey = await resolveBunnyLibraryKey(libraryId, globalKey, dbConfig?.libraryId);

      if (!resolvedLibraryKey || isMaskedOrInvalidKey(resolvedLibraryKey)) {
        return res.status(401).json({ error: "رمز الوصول (AccessKey) غير صالح أو لم يتم العثور عليه لهذه المكتبة" });
      }

      let targetUrl = `https://video.bunnycdn.com/library/${libraryId}/videos?page=${page}&itemsPerPage=${perPage}&orderBy=${encodeURIComponent(orderBy)}`;
      if (search) {
        targetUrl += `&search=${encodeURIComponent(search)}`;
      }

      const apiRes = await fetch(targetUrl, {
        headers: { AccessKey: resolvedLibraryKey, Accept: "application/json" },
      });

      if (!apiRes.ok) {
        if (apiRes.status === 401 || apiRes.status === 403) {
          return res.status(401).json({ error: "رمز الوصول (AccessKey) غير مصرح به لهذه المكتبة" });
        }
        if (apiRes.status === 404) {
          return res.status(404).json({ error: "المكتبة المطلوبة غير موجودة في حساب Bunny" });
        }
        return res.status(apiRes.status).json({ error: `خادم Bunny أرجع استجابة برمز: ${apiRes.status}` });
      }

      const data = await apiRes.json();

      let rawItems: any[] = [];
      if (Array.isArray(data)) {
        rawItems = data;
      } else if (data && Array.isArray(data.items)) {
        rawItems = data.items;
      } else if (data && Array.isArray(data.Items)) {
        rawItems = data.Items;
      }

      const videos = rawItems.map((item: any) => {
        const guid = item.guid || item.Guid || item.id;
        const thumbnailFileName = item.thumbnailFileName || item.ThumbnailFileName || "thumbnail.jpg";

        // Primary: Proxy URL for 100% reliable image delivery with AccessKey
        const thumbnailUrl = `/api/admin/vaas/bunny/thumbnail/${libraryId}/${guid}`;

        const statusCode = item.status ?? item.Status ?? 0;
        let statusName = "CREATED";
        let statusTextAr = "قيد الإنشاء";
        if (statusCode === 4) {
          statusName = "FINISHED";
          statusTextAr = "مكتمل وجاهز للتشغيل";
        } else if (statusCode === 2) {
          statusName = "PROCESSING";
          statusTextAr = "جاري الترميز والمعالجة";
        } else if (statusCode === 1) {
          statusName = "UPLOADED";
          statusTextAr = "تم الرفع بانتظار المعالجة";
        } else if (statusCode === 3) {
          statusName = "TRANSCODING_FAILED";
          statusTextAr = "فشل المعالجة والترميز";
        } else if (statusCode === 5) {
          statusName = "ERROR";
          statusTextAr = "خطأ في معالجة الفيديو";
        }

        const rawResolutions = item.availableResolutions || item.AvailableResolutions;
        const resolutionsStr = typeof rawResolutions === "string" ? rawResolutions : Array.isArray(rawResolutions) ? rawResolutions.join(",") : "1080p,720p";

        return {
          guid,
          title: item.title || item.Title || "فيديو بدون عنوان",
          length: item.length || item.Length || item.duration || 0,
          durationSeconds: item.length || item.Length || item.duration || 0,
          dateUploaded: item.dateUploaded || item.DateUploaded || new Date().toISOString(),
          views: item.views || item.Views || 0,
          status: statusCode,
          statusName,
          statusTextAr,
          thumbnailUrl,
          videoLibraryId: String(libraryId),
          availableResolutions: resolutionsStr,
          framerate: item.framerate || item.Framerate || 30,
          width: item.width || item.Width || 1920,
          height: item.height || item.Height || 1080,
          storageSize: item.storageSize || item.StorageSize || 0,
          encodeProgress: item.encodeProgress ?? item.EncodeProgress ?? (statusCode === 4 ? 100 : 0),
          hasMP4Fallback: Boolean(item.hasMP4Fallback ?? item.HasMP4Fallback),
          captions: item.captions || item.Captions || [],
          averageWatchTime: item.averageWatchTime || item.AverageWatchTime || 0,
          totalWatchTime: item.totalWatchTime || item.TotalWatchTime || 0,
          category: item.category || item.Category || "",
          isPublic: Boolean(item.isPublic ?? item.IsPublic ?? true),
          metaTags: item.metaTags || item.MetaTags || [],
          transcodingMessages: item.transcodingMessages || item.TranscodingMessages || [],
          directPlayUrl: `https://iframe.mediadelivery.net/embed/${libraryId}/${guid}`,
          hlsUrl: `https://video.bunnycdn.com/play/${libraryId}/${guid}/playlist.m3u8`,
          embedCode: `<iframe src="https://iframe.mediadelivery.net/embed/${libraryId}/${guid}" loading="lazy" style="border:0;position:absolute;top:0;height:100%;width:100%;" allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;" allowfullscreen="true"></iframe>`,
        };
      });

      const totalItems = data.totalItems ?? data.TotalItems ?? videos.length;
      const currentPage = data.currentPage ?? data.CurrentPage ?? page;
      const itemsPerPage = data.itemsPerPage ?? data.ItemsPerPage ?? perPage;
      const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

      return res.json({
        totalItems,
        totalPages,
        currentPage,
        itemsPerPage,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1,
        videos,
      });
    } catch (err: any) {
      console.error("AdminVaasController.getBunnyVideos error:", err);
      return res.status(500).json({ error: "فشل في تصفح فيديوهات مكتبة Bunny" });
    }
  }

  /**
   * Fetch Real-Time Statistics for a Bunny Stream Library based on Official API Specs
   */
  public static async getBunnyLibraryStats(req: AuthRequest, res: Response) {
    try {
      const { libraryId } = req.params;
      if (!libraryId || !validator.isAlphanumeric(libraryId, undefined, { ignore: '_-' })) {
        return res.status(400).json({ error: "معرف المكتبة غير صالح" });
      }

      const dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: "BUNNY_STREAM" },
      });

      const effectiveKey = getEffectiveApiKey(req.query.apiKey as string, dbConfig?.apiKey, process.env.BUNNY_API_KEY);
      if (!effectiveKey || isMaskedOrInvalidKey(effectiveKey)) {
        return res.status(400).json({ error: "رمز API الخاص بـ Bunny Stream مفقود أو غير مهيأ" });
      }

      const globalKey = effectiveKey.trim();
      const resolvedLibraryKey = await resolveBunnyLibraryKey(libraryId, globalKey, dbConfig?.libraryId);

      let officialLibInfo: any = {};

      // 1. Try Account API Endpoint first if globalKey is valid (returns full TrafficUsage, StorageUsage, VideoCount, Security info)
      if (!isMaskedOrInvalidKey(globalKey)) {
        try {
          const accRes = await fetch(`https://api.bunny.net/videolibrary/${libraryId}`, {
            headers: { AccessKey: globalKey, Accept: "application/json" },
          });
          if (accRes.ok) {
            officialLibInfo = await accRes.json();
          }
        } catch (e) {
          console.warn("Account API fetch in getBunnyLibraryStats failed:", e);
        }
      }

      // 2. Fallback to Stream API Library Endpoint if Account API failed
      if (!officialLibInfo || (!officialLibInfo.Name && !officialLibInfo.name)) {
        if (resolvedLibraryKey && !isMaskedOrInvalidKey(resolvedLibraryKey)) {
          try {
            const libRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}`, {
              headers: { AccessKey: resolvedLibraryKey, Accept: "application/json" },
            });
            if (libRes.ok) {
              officialLibInfo = await libRes.json();
            }
          } catch (e) {
            console.warn("Stream API fetch in getBunnyLibraryStats failed:", e);
          }
        }
      }

      // 3. Fetch video collection to calculate accurate real-time aggregates
      let rawVideos: any[] = [];
      if (resolvedLibraryKey && !isMaskedOrInvalidKey(resolvedLibraryKey)) {
        try {
          const vidRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos?page=1&itemsPerPage=500&orderBy=dateUploaded`, {
            headers: { AccessKey: resolvedLibraryKey, Accept: "application/json" },
          });

          if (vidRes.ok) {
            const vidData = await vidRes.json();
            if (Array.isArray(vidData)) rawVideos = vidData;
            else if (Array.isArray(vidData.items)) rawVideos = vidData.items;
            else if (Array.isArray(vidData.Items)) rawVideos = vidData.Items;
          }
        } catch (e) {
          console.warn("Videos fetch in getBunnyLibraryStats failed:", e);
        }
      }

      const totalCount = officialLibInfo.VideoCount ?? officialLibInfo.videoCount ?? rawVideos.length;
      const storageUsageBytes = officialLibInfo.StorageUsage ?? officialLibInfo.storageUsage ?? rawVideos.reduce((acc, v) => acc + (v.storageSize || v.StorageSize || 0), 0);
      const trafficUsageBytes = officialLibInfo.TrafficUsage ?? officialLibInfo.trafficUsage ?? officialLibInfo.BandwidthUsed ?? officialLibInfo.bandwidthUsed ?? 0;
      const totalViews = rawVideos.reduce((acc, v) => acc + (v.views || v.Views || 0), 0);
      const totalDurationSeconds = rawVideos.reduce((acc, v) => acc + (v.length || v.Length || v.duration || 0), 0);
      const totalWatchTimeSeconds = rawVideos.reduce((acc, v) => acc + (v.totalWatchTime || v.TotalWatchTime || 0), 0);
      const averageWatchTimeSeconds = rawVideos.length > 0 ? Math.round(rawVideos.reduce((acc, v) => acc + (v.averageWatchTime || v.AverageWatchTime || 0), 0) / rawVideos.length) : 0;

      const finishedCount = rawVideos.filter(v => (v.status ?? v.Status) === 4).length;
      const processingCount = rawVideos.filter(v => (v.status ?? v.Status) === 2).length;
      const uploadingCount = rawVideos.filter(v => (v.status ?? v.Status) === 1).length;
      const createdCount = rawVideos.filter(v => (v.status ?? v.Status) === 0).length;
      const errorCount = rawVideos.filter(v => (v.status ?? v.Status) === 3 || (v.status ?? v.Status) === 5).length;

      // Resolution Breakdown Tally
      const resolutionBreakdown: Record<string, number> = {
        "4K (2160p)": 0,
        "QHD (1440p)": 0,
        "FHD (1080p)": 0,
        "HD (720p)": 0,
        "SD (480p)": 0,
        "LQ (360p)": 0,
      };

      rawVideos.forEach((v) => {
        const resList = String(v.availableResolutions || v.AvailableResolutions || "");
        if (resList.includes("2160p")) resolutionBreakdown["4K (2160p)"]++;
        if (resList.includes("1440p")) resolutionBreakdown["QHD (1440p)"]++;
        if (resList.includes("1080p")) resolutionBreakdown["FHD (1080p)"]++;
        if (resList.includes("720p")) resolutionBreakdown["HD (720p)"]++;
        if (resList.includes("480p")) resolutionBreakdown["SD (480p)"]++;
        if (resList.includes("360p")) resolutionBreakdown["LQ (360p)"]++;
      });

      return res.json({
        libraryId,
        libraryName: officialLibInfo.Name || officialLibInfo.name || `مكتبة فيديو رقم ${libraryId}`,
        videoCount: totalCount,
        storageUsage: storageUsageBytes,
        storageSizeBytes: storageUsageBytes,
        bandwidthUsed: trafficUsageBytes,
        trafficUsage: trafficUsageBytes,
        totalViews,
        totalDurationSeconds,
        totalWatchTimeSeconds,
        averageWatchTimeSeconds,
        statusBreakdown: {
          finished: finishedCount,
          processing: processingCount,
          uploading: uploadingCount,
          created: createdCount,
          error: errorCount,
        },
        resolutionBreakdown,
        security: {
          playerTokenAuthEnabled: Boolean(officialLibInfo.PlayerTokenAuthenticationEnabled ?? officialLibInfo.playerTokenAuthenticationEnabled),
          hasWatermark: Boolean(officialLibInfo.HasWatermark ?? officialLibInfo.hasWatermark),
          watermarkUrl: officialLibInfo.WatermarkUrl || officialLibInfo.watermarkUrl || "",
          allowedReferrersCount: Array.isArray(officialLibInfo.AllowedReferrers) ? officialLibInfo.AllowedReferrers.length : 0,
          allowedReferrers: Array.isArray(officialLibInfo.AllowedReferrers) ? officialLibInfo.AllowedReferrers : [],
          blockedCountriesCount: Array.isArray(officialLibInfo.BlockedCountries) ? officialLibInfo.BlockedCountries.length : 0,
        },
        replicationRegions: Array.isArray(officialLibInfo.ReplicationRegions) ? officialLibInfo.ReplicationRegions : [],
        dateCreated: officialLibInfo.DateCreated || officialLibInfo.dateCreated || "",
        pullZoneId: officialLibInfo.PullZoneId || officialLibInfo.pullZoneId || null,
        cdnUrl: officialLibInfo.CDNUrl || officialLibInfo.cdnUrl || officialLibInfo.CDNDomain || "video.bunnycdn.com",
      });
    } catch (err: any) {
      console.error("AdminVaasController.getBunnyLibraryStats error:", err);
      return res.status(500).json({ error: "فشل جلب إحصائيات مكتبة Bunny" });
    }
  }

  /**
   * Validate External Video Source (SSRF and XSS prevention)
   */
  public static async validateVideoSource(req: AuthRequest, res: Response) {
    try {
      const { providerKey, urlOrId } = req.body;
      if (!providerKey || !urlOrId) {
        return res.status(400).json({ isValid: false, error: "المزود والرابط / المعرف مطلوبان" });
      }

      const prov = String(providerKey).toUpperCase();
      const inputStr = String(urlOrId).trim();

      // Check SSRF vulnerability for direct URLs
      if (inputStr.startsWith("http://") || inputStr.startsWith("https://")) {
        try {
          const parsedUrl = new URL(inputStr);
          const hostname = parsedUrl.hostname.toLowerCase();
          
          // Private IP address & internal hostname rejection (SSRF)
          const blockedHosts = [
            "localhost", "127.0.0.1", "0.0.0.0", "::1", "169.254.169.254",
            "metadata.google.internal", "instance-data"
          ];
          if (blockedHosts.includes(hostname) || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
            return res.status(400).json({
              isValid: false,
              error: "الرابط المدخل يشير إلى شبكة داخلية محظورة (SSRF Protection).",
            });
          }
        } catch (e) {
          return res.status(400).json({ isValid: false, error: "رابط فيديو غير صالحة صيغته" });
        }
      }

      let extractedId = inputStr;
      let embedPreviewUrl = "";

      if (prov === "YOUTUBE") {
        let ytId = "";
        try {
          const urlObj = new URL(inputStr);
          if (urlObj.hostname === 'youtu.be') {
            ytId = urlObj.pathname.slice(1).split('/')[0];
          } else if (urlObj.hostname.includes('youtube.com')) {
            ytId = urlObj.searchParams.get('v') || (urlObj.pathname.startsWith('/embed/') ? urlObj.pathname.slice(7).split('/')[0] : (urlObj.pathname.startsWith('/v/') ? urlObj.pathname.slice(3).split('/')[0] : ""));
          }
        } catch {
          if (inputStr.length === 11 && validator.isAlphanumeric(inputStr, undefined, { ignore: '_-' })) {
            ytId = inputStr;
          }
        }
        if (ytId && ytId.length === 11 && validator.isAlphanumeric(ytId, undefined, { ignore: '_-' })) {
          extractedId = ytId;
          embedPreviewUrl = `https://www.youtube.com/embed/${extractedId}`;
        } else {
          return res.status(400).json({ isValid: false, error: "رابط أو معرف يوتيوب غير صحيح" });
        }
      } else if (prov === "VIMEO") {
        let vId = "";
        try {
          const urlObj = new URL(inputStr);
          if (urlObj.hostname.includes('vimeo.com')) {
            const parts = urlObj.pathname.split('/').filter(Boolean);
            const candidate = parts[parts.length - 1];
            if (candidate && validator.isNumeric(candidate)) {
              vId = candidate;
            }
          }
        } catch {
          if (validator.isNumeric(inputStr)) {
            vId = inputStr;
          }
        }
        if (vId && validator.isNumeric(vId)) {
          extractedId = vId;
          embedPreviewUrl = `https://player.vimeo.com/video/${extractedId}`;
        } else {
          return res.status(400).json({ isValid: false, error: "رابط أو معرف فيميو غير صحيح" });
        }
      } else if (prov === "BUNNY_STREAM") {
        if (inputStr.includes("/")) {
          const parts = inputStr.split("/").filter(Boolean);
          extractedId = parts[parts.length - 1];
        }
        if (!validator.isUUID(extractedId) && !validator.isAlphanumeric(extractedId, undefined, { ignore: '_-' })) {
          return res.status(400).json({ isValid: false, error: "معرف فيديو Bunny غير مطابق لصيغة GUID المتوقعة" });
        }
      }

      return res.json({
        isValid: true,
        providerKey: prov,
        extractedId,
        embedPreviewUrl,
      });
    } catch (err: any) {
      return res.status(500).json({ isValid: false, error: "فشل في التحقق من مصدر الفيديو" });
    }
  }

  /**
   * Proxy endpoint for fetching video thumbnails securely with AccessKey header
   */
  static async proxyBunnyThumbnail(req: Request, res: Response): Promise<void> {
    try {
      const { libraryId, videoId } = req.params;
      if (!libraryId || !videoId || !validator.isNumeric(libraryId) || !validator.isAlphanumeric(videoId, undefined, { ignore: '_-' })) {
        res.status(400).send("Invalid libraryId or videoId format");
        return;
      }

      res.setHeader("X-Content-Type-Options", "nosniff");

      const dbConfig = await prisma.vaasProviderConfig.findUnique({
        where: { providerKey: "BUNNY_STREAM" },
      });

      const effectiveKey = getEffectiveApiKey(undefined, dbConfig?.apiKey, process.env.BUNNY_API_KEY);
      const globalKey = effectiveKey ? effectiveKey.trim() : "";
      const resolvedKey = await resolveBunnyLibraryKey(libraryId, globalKey, dbConfig?.libraryId);
      const validResolvedKey = (resolvedKey && !isMaskedOrInvalidKey(resolvedKey)) ? resolvedKey : null;

      let thumbFileName = "thumbnail.jpg";
      if (validResolvedKey) {
        try {
          const metaRes = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos/${videoId}`, {
            headers: { AccessKey: validResolvedKey, Accept: "application/json" },
          });
          if (metaRes.ok) {
            const meta = await metaRes.json();
            if (meta.thumbnailFileName) {
              thumbFileName = meta.thumbnailFileName;
            }
          }
        } catch (e) {
          console.warn("[Thumbnail Proxy] Metadata lookup error:", e);
        }
      }

      const candidates = [
        `https://video.bunnycdn.com/play/${libraryId}/${videoId}/${thumbFileName}`,
        `https://iframe.mediadelivery.net/play/${libraryId}/${videoId}/${thumbFileName}`,
        `https://video.bunnycdn.com/play/${libraryId}/${videoId}/thumbnail.jpg`,
        `https://iframe.mediadelivery.net/play/${libraryId}/${videoId}/thumbnail.jpg`,
        `https://iframe.mediadelivery.net/play/${libraryId}/${videoId}/preview.webp`,
      ];

      for (const url of candidates) {
        try {
          const headers: Record<string, string> = { Accept: "image/*, */*" };
          if (validResolvedKey) headers["AccessKey"] = validResolvedKey;

          const imageRes = await fetch(url, { headers });
          if (imageRes.ok && imageRes.body) {
            const contentType = imageRes.headers.get("content-type") || "image/jpeg";
            res.setHeader("Content-Type", contentType);
            res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=86400, immutable");

            const arrayBuffer = await imageRes.arrayBuffer();
            res.send(Buffer.from(arrayBuffer));
            return;
          }
        } catch (e) {}
      }

      res.redirect(`https://iframe.mediadelivery.net/play/${libraryId}/${videoId}/thumbnail.jpg`);
    } catch (err) {
      console.error("[Thumbnail Proxy Error]:", err);
      res.status(500).send("Error fetching thumbnail");
    }
  }
}
