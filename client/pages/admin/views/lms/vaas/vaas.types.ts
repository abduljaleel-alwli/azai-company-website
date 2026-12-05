export interface ConfiguredLibrary {
  id: string;
  name: string;
  isDefault?: boolean;
}

export interface VaasProviderConfig {
  id: string;
  providerKey: string;
  displayName: string;
  isActive: boolean;
  apiKey?: string | null;
  signingSecret?: string | null;
  hasApiKey?: boolean;
  apiKeyMasked?: string;
  hasSigningSecret?: boolean;
  signingSecretMasked?: string;
  libraryId?: string | null;
  cdnHost?: string | null;
  defaultTtlSeconds: number;
  enableWatermark: boolean;
  watermarkOpacity: number;
  watermarkIntervalMs: number;
  watermarkFontSize?: number;
  watermarkColor?: string;
  drmMode: "HARDWARE_DRM" | "DYNAMIC_HMAC" | "AES_128" | "NONE" | string;
  configuredLibraries?: ConfiguredLibrary[];
}

export interface WatermarkRule {
  id: string;
  name: string;
  textPattern: string; // e.g. "{USER_NAME} - {IP_ADDRESS} - {DATE}"
  fontSize: number;
  color: string;
  opacity: number;
  positionMode: "RANDOM_JUMP" | "CORNER_PINGPONG" | "CENTER_WATERMARK";
  intervalSeconds: number;
  isEnabled: boolean;
}
