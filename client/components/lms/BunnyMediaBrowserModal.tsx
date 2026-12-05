import React from "react";
import { MediaPickerModal } from "../media/MediaPickerModal";
import { MediaAsset } from "../../pages/admin/views/lms/assets/assets.types";

export interface BunnyMediaBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectVideo?: (selected: {
    guid: string;
    title: string;
    durationSeconds: number;
    videoLibraryId: string;
    thumbnailUrl: string;
  }) => void;
  onSelectAsset?: (asset: MediaAsset) => void;
  allowedTypes?: ("IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT")[];
  defaultTab?: "library" | "bunny" | "upload";
  title?: string;
  initialLibraryId?: string;
}

/**
 * BunnyMediaBrowserModal wrapper component with intelligent media enforcement.
 * Redirects all media selection flow to the platform's unified MediaPickerModal engine.
 */
export const BunnyMediaBrowserModal: React.FC<BunnyMediaBrowserModalProps> = ({
  isOpen,
  onClose,
  onSelectVideo,
  onSelectAsset,
  allowedTypes,
  defaultTab,
  title = "متصفح وسائط Bunny Stream السحابية (مستودع الأصول)",
  initialLibraryId,
}) => {
  // Determine effective allowed types
  const effectiveAllowedTypes = allowedTypes || (onSelectVideo ? ["VIDEO"] : undefined);

  // If VIDEO is not allowed (e.g. image-only mode), Bunny Stream tab must not be default
  const isVideoAllowed = !effectiveAllowedTypes || effectiveAllowedTypes.includes("VIDEO");
  const effectiveDefaultTab = defaultTab || (isVideoAllowed ? "bunny" : "library");

  return (
    <MediaPickerModal
      isOpen={isOpen}
      onClose={onClose}
      defaultTab={effectiveDefaultTab}
      allowedTypes={effectiveAllowedTypes}
      initialLibraryId={initialLibraryId}
      title={title}
      onSelect={(asset) => {
        if (onSelectAsset) {
          onSelectAsset(asset);
        }
        if (onSelectVideo) {
          onSelectVideo({
            guid: asset.externalMediaId || asset.id,
            title: asset.title,
            durationSeconds: asset.durationSeconds || 0,
            videoLibraryId: asset.libraryId || "",
            thumbnailUrl: asset.thumbnailUrl || asset.url || "",
          });
        }
      }}
    />
  );
};

