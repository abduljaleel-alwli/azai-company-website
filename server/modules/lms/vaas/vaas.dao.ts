import prisma from "../../../models/prisma.js";
import { VaasConfigDTO, sanitizeVaasConfigDTO } from "./vaas.dto.js";

const DEFAULT_PROVIDERS = [
  {
    providerKey: "BUNNY_STREAM",
    displayName: "Bunny Stream (Global Edge VaaS)",
    isActive: true,
    priority: 1,
    cdnHost: "https://video.bunnycdn.com",
    defaultTtlSeconds: 7200,
    enableWatermark: true,
    watermarkOpacity: 0.4,
    watermarkFontSize: 13,
    watermarkColor: "rgba(255, 255, 255, 0.75)",
    watermarkIntervalMs: 10000,
    drmMode: "DYNAMIC_TOKEN",
  },
];

export class VaasDAO {
  public static async getConfigs() {
    let configs = await prisma.vaasProviderConfig.findMany({
      orderBy: { priority: "asc" },
    });

    if (configs.length === 0) {
      for (const prov of DEFAULT_PROVIDERS) {
        await prisma.vaasProviderConfig.create({ data: prov });
      }
      configs = await prisma.vaasProviderConfig.findMany({
        orderBy: { priority: "asc" },
      });
    }

    return configs.map(sanitizeVaasConfigDTO);
  }

  public static async upsertConfig(data: VaasConfigDTO) {
    const existing = await prisma.vaasProviderConfig.findUnique({
      where: { providerKey: data.providerKey },
    });

    const updateData: any = { ...data };
    if (existing) {
      if (!updateData.apiKey || updateData.apiKey.includes("••••")) {
        delete updateData.apiKey;
      }
      if (!updateData.signingSecret || updateData.signingSecret.includes("••••")) {
        delete updateData.signingSecret;
      }
    } else {
      if (updateData.apiKey && updateData.apiKey.includes("••••")) {
        delete updateData.apiKey;
      }
      if (updateData.signingSecret && updateData.signingSecret.includes("••••")) {
        delete updateData.signingSecret;
      }
    }

    const res = await prisma.vaasProviderConfig.upsert({
      where: { providerKey: data.providerKey },
      update: updateData,
      create: updateData,
    });

    return sanitizeVaasConfigDTO(res);
  }

  public static async findByKey(providerKey: string) {
    return prisma.vaasProviderConfig.findUnique({
      where: { providerKey },
    });
  }
}
