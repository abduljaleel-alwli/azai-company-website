import prisma from "../../../models/prisma.js";
import { CreateAssetDTO, UpdateAssetDTO } from "./assets.dto.js";

export interface AssetQueryOptions {
  search?: string;
  fileType?: string;
  folder?: string;
  providerKey?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
}

export class AssetsDAO {
  public static async findAll(options: AssetQueryOptions = {}) {
    const { search, fileType, folder, providerKey, sortBy, page = 1, limit = 24 } = options;
    const skip = (Math.max(1, page) - 1) * limit;

    const conditions: any[] = [];

    if (fileType && fileType !== "ALL") {
      conditions.push({ fileType });
    }

    if (folder && folder !== "ALL") {
      conditions.push({ folder });
    }

    if (providerKey && providerKey !== "ALL") {
      if (providerKey === "LOCAL") {
        conditions.push({ OR: [{ providerKey: null }, { providerKey: "LOCAL" }] });
      } else {
        conditions.push({ providerKey });
      }
    }

    if (search && search.trim() !== "") {
      const q = search.trim();
      conditions.push({
        OR: [
          { title: { contains: q } },
          { filename: { contains: q } },
          { tags: { contains: q } },
          { description: { contains: q } },
          { externalMediaId: { contains: q } },
        ],
      });
    }

    const where = conditions.length > 0 ? { AND: conditions } : {};

    let orderBy: any = { createdAt: "desc" };
    if (sortBy === "oldest") orderBy = { createdAt: "asc" };
    else if (sortBy === "size_desc") orderBy = { fileSize: "desc" };
    else if (sortBy === "size_asc") orderBy = { fileSize: "asc" };
    else if (sortBy === "title_asc") orderBy = { title: "asc" };

    const [assets, totalItems] = await Promise.all([
      prisma.mediaAsset.findMany({
        where,
        select: {
          id: true,
          title: true,
          description: true,
          filename: true,
          mimeType: true,
          fileType: true,
          fileSize: true,
          url: true,
          folder: true,
          tags: true,
          altText: true,
          providerKey: true,
          externalMediaId: true,
          libraryId: true,
          durationSeconds: true,
          resolution: true,
          status: true,
          playbackUrl: true,
          hlsUrl: true,
          thumbnailUrl: true,
          createdAt: true,
          updatedAt: true,
          providerConfig: {
            select: {
              id: true,
              providerKey: true,
              displayName: true,
              cdnHost: true,
              libraryId: true,
              enableWatermark: true,
            },
          },
          _count: { select: { lessons: true } },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.mediaAsset.count({ where }),
    ]);

    const totalPages = Math.ceil(totalItems / limit) || 1;
    const currentPage = Math.min(Math.max(1, page), totalPages);

    return {
      assets,
      pagination: {
        totalItems,
        page: currentPage,
        limit,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1,
      },
    };
  }

  public static async findById(id: string) {
    return prisma.mediaAsset.findUnique({
      where: { id },
      include: {
        providerConfig: true,
        _count: { select: { lessons: true } },
      },
    });
  }

  public static async findByExternalId(externalMediaId: string) {
    if (!externalMediaId) return null;
    return prisma.mediaAsset.findFirst({
      where: { externalMediaId },
      include: {
        providerConfig: true,
        _count: { select: { lessons: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  public static async create(data: CreateAssetDTO) {
    let validProviderKey: string | null = null;
    if (data.providerKey && data.providerKey !== "LOCAL") {
      try {
        const config = await prisma.vaasProviderConfig.findUnique({
          where: { providerKey: data.providerKey },
        });
        if (config) {
          validProviderKey = data.providerKey;
        }
      } catch (e) {
        validProviderKey = null;
      }
    }

    return prisma.mediaAsset.create({
      data: {
        title: data.title,
        description: data.description || null,
        filename: data.filename || null,
        mimeType: data.mimeType || null,
        fileType: data.fileType || "IMAGE",
        fileSize: data.fileSize || 0,
        url: data.url || null,
        folder: data.folder || "general",
        tags: data.tags || null,
        altText: data.altText || null,
        providerKey: validProviderKey,
        externalMediaId: data.externalMediaId || null,
        libraryId: data.libraryId || null,
        durationSeconds: data.durationSeconds || 0,
        resolution: data.resolution || "1080p",
        status: data.status || "READY",
        playbackUrl: data.playbackUrl || null,
        hlsUrl: data.hlsUrl || null,
        thumbnailUrl: data.thumbnailUrl || null,
      },
    });
  }

  public static async update(id: string, data: UpdateAssetDTO) {
    return prisma.mediaAsset.update({
      where: { id },
      data,
    });
  }

  public static async delete(id: string) {
    return prisma.mediaAsset.delete({ where: { id } });
  }

  public static async deleteMany(ids: string[]) {
    return prisma.mediaAsset.deleteMany({
      where: { id: { in: ids } },
    });
  }

  public static async getStats() {
    const [totalCount, totalSizeBytes, imageCount, videoCount, documentCount, audioCount] = await Promise.all([
      prisma.mediaAsset.count(),
      prisma.mediaAsset.aggregate({ _sum: { fileSize: true } }),
      prisma.mediaAsset.count({ where: { fileType: "IMAGE" } }),
      prisma.mediaAsset.count({ where: { fileType: "VIDEO" } }),
      prisma.mediaAsset.count({ where: { fileType: "DOCUMENT" } }),
      prisma.mediaAsset.count({ where: { fileType: "AUDIO" } }),
    ]);

    return {
      totalCount,
      totalSizeBytes: totalSizeBytes._sum.fileSize || 0,
      imageCount,
      videoCount,
      documentCount,
      audioCount,
    };
  }
}

