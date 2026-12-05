export type FileTypeCategory = "ALL" | "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT" | "OTHER";

export interface MediaAsset {
  id: string;
  title: string;
  description?: string | null;
  filename?: string | null;
  mimeType?: string | null;
  fileType: "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT" | "OTHER";
  fileSize: number;
  url?: string | null;
  folder?: string | null;
  tags?: string | null;
  altText?: string | null;
  providerKey?: string | null;
  externalMediaId?: string | null;
  libraryId?: string | null;
  durationSeconds: number;
  resolution?: string | null;
  status: string;
  playbackUrl?: string | null;
  hlsUrl?: string | null;
  thumbnailUrl?: string | null;
  createdAt: string;
  updatedAt?: string;
  _count?: {
    lessons: number;
  };
}

export interface MediaAssetStats {
  totalCount: number;
  totalSizeBytes: number;
  imageCount: number;
  videoCount: number;
  documentCount: number;
  audioCount: number;
}

export interface BunnyLibraryItem {
  Id?: number;
  id?: number | string;
  Name?: string;
  name?: string;
  ApiKey?: string;
  VideoCount?: number;
  StorageUsage?: number;
  isDefault?: boolean;
}

export interface BunnyLibraryStats {
  libraryId: string;
  libraryName: string;
  videoCount: number;
  storageUsage: number;
  storageSizeBytes?: number;
  bandwidthUsed: number;
  trafficUsage?: number;
  totalViews: number;
  totalDurationSeconds: number;
  totalWatchTimeSeconds?: number;
  averageWatchTimeSeconds?: number;
  statusBreakdown?: {
    finished: number;
    processing: number;
    uploading?: number;
    created?: number;
    error: number;
  };
  resolutionBreakdown?: Record<string, number>;
  security?: {
    playerTokenAuthEnabled?: boolean;
    hasWatermark?: boolean;
    watermarkUrl?: string;
    allowedReferrersCount?: number;
    allowedReferrers?: string[];
    blockedCountriesCount?: number;
  };
  replicationRegions?: string[];
  dateCreated?: string;
  pullZoneId?: number | string;
  cdnUrl?: string;
}

export interface BunnyVideoItem {
  guid: string;
  title: string;
  videoLibraryId?: number | string;
  length: number;
  durationSeconds?: number;
  views?: number;
  status?: number;
  statusName?: string;
  statusTextAr?: string;
  framerate?: number;
  width?: number;
  height?: number;
  storageSize?: number;
  availableResolutions?: string;
  thumbnailUrl?: string;
  dateUploaded?: string;
  encodeProgress?: number;
  hasMP4Fallback?: boolean;
  captions?: Array<{ srclang?: string; label?: string }>;
  averageWatchTime?: number;
  totalWatchTime?: number;
  category?: string;
  isPublic?: boolean;
  metaTags?: Array<{ property?: string; value?: string }> | string[];
  transcodingMessages?: string[];
  directPlayUrl?: string;
  hlsUrl?: string;
  embedCode?: string;
}
