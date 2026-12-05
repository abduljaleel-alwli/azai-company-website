import { z } from "zod";

export const createAssetDTOSchema = z.object({
  title: z.string().min(1, "عنوان الأصل مطلوب"),
  description: z.string().optional().nullable(),
  filename: z.string().optional().nullable(),
  mimeType: z.string().optional().nullable(),
  fileType: z.enum(["IMAGE", "VIDEO", "AUDIO", "DOCUMENT", "OTHER"]).default("IMAGE"),
  fileSize: z.number().optional().default(0),
  url: z.string().optional().nullable(),
  folder: z.string().optional().default("general"),
  tags: z.string().optional().nullable(),
  altText: z.string().optional().nullable(),
  providerKey: z.string().default("LOCAL"),
  externalMediaId: z.string().optional().nullable(),
  libraryId: z.string().optional().nullable(),
  durationSeconds: z.union([z.number(), z.string()]).transform(v => typeof v === 'string' ? parseInt(v, 10) || 0 : v).default(0),
  resolution: z.string().optional().default("1080p"),
  status: z.string().optional().default("READY"),
  playbackUrl: z.string().optional().nullable(),
  hlsUrl: z.string().optional().nullable(),
  thumbnailUrl: z.string().optional().nullable(),
});

export const updateAssetDTOSchema = createAssetDTOSchema.partial();

export type CreateAssetDTO = z.infer<typeof createAssetDTOSchema>;
export type UpdateAssetDTO = z.infer<typeof updateAssetDTOSchema>;

