import { VaasDAO } from "./vaas.dao.js";
import { VaasConfigDTO, UploadDelegationDTO } from "./vaas.dto.js";
import { VaasProviderFactory } from "../../../services/lms/vaasProvider.js";

export class VaasService {
  public static async getAllProviderConfigs() {
    return VaasDAO.getConfigs();
  }

  public static async updateProviderConfig(dto: VaasConfigDTO) {
    return VaasDAO.upsertConfig(dto);
  }

  public static async generateUploadDelegationToken(userId: string, dto: UploadDelegationDTO) {
    const { provider, dbConfig } = await VaasProviderFactory.getProviderWithDbConfig(dto.providerKey);

    const delegation = await provider.generateUploadDelegationToken(
      {
        userId,
        title: dto.title || "New Video Asset",
        videoProvider: dto.providerKey,
        libraryId: dto.libraryId,
      },
      dbConfig
    );

    return delegation;
  }
}
