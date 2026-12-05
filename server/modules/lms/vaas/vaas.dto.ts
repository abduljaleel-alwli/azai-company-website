import { z } from "zod";

export const vaasConfigSchema = z.object({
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

export function sanitizeVaasConfigDTO(config: any) {
  if (!config) return null;

  const maskSecret = (sec: string | null | undefined) => {
    if (!sec || sec.trim() === "") return "";
    if (sec.length <= 8) return "••••••••";
    return `${sec.slice(0, 4)}••••••••${sec.slice(-4)}`;
  };

  const hasApiKey = Boolean(config.apiKey && config.apiKey.trim() !== "");
  const hasSigningSecret = Boolean(config.signingSecret && config.signingSecret.trim() !== "");
  const apiKeyMasked = maskSecret(config.apiKey);
  const signingSecretMasked = maskSecret(config.signingSecret);

  return {
    id: config.id,
    providerKey: config.providerKey,
    displayName: config.displayName,
    isActive: config.isActive,
    priority: config.priority,
    libraryId: config.libraryId,
    cdnHost: config.cdnHost,
    defaultTtlSeconds: config.defaultTtlSeconds,
    enableWatermark: config.enableWatermark,
    watermarkOpacity: config.watermarkOpacity,
    watermarkFontSize: config.watermarkFontSize,
    watermarkColor: config.watermarkColor,
    watermarkIntervalMs: config.watermarkIntervalMs,
    allowedDomains: config.allowedDomains,
    allowedCountries: config.allowedCountries,
    drmMode: config.drmMode,
    hasApiKey,
    apiKeyMasked,
    hasSigningSecret,
    signingSecretMasked,
    apiKey: apiKeyMasked,
    signingSecret: signingSecretMasked,
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  };
}

export const uploadDelegationSchema = z.object({
  providerKey: z.string().min(1, "اسم المزود مطلوب"),
  title: z.string().optional().default("New Video Asset"),
  libraryId: z.string().optional(),
});

export type VaasConfigDTO = z.infer<typeof vaasConfigSchema>;
export type UploadDelegationDTO = z.infer<typeof uploadDelegationSchema>;
