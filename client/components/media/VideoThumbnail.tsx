import React, { useState, useEffect } from "react";
import { Film, Play, Clock } from "lucide-react";

export interface VideoThumbnailProps {
  src?: string | null;
  thumbnailUrl?: string | null;
  videoId?: string | null;
  guid?: string | null;
  libraryId?: string | number | null;
  provider?: string | null;
  providerKey?: string | null;
  title?: string;
  alt?: string;
  className?: string;
  aspectRatio?: "video" | "square" | "auto";
  showPlayButton?: boolean;
  showDuration?: boolean;
  durationSeconds?: number | null;
  hoverPreview?: boolean;
  onClick?: () => void;
}

/**
 * Universal Video Thumbnail Component with Intelligent Multi-Tier Fallback Chaining.
 * Ensures video thumbnails are ALWAYS cleanly rendered across Bunny VaaS, YouTube, Vimeo, and local media.
 */
export const VideoThumbnail: React.FC<VideoThumbnailProps> = ({
  src,
  thumbnailUrl,
  videoId,
  guid,
  libraryId,
  provider,
  providerKey,
  title = "فيديو",
  alt,
  className = "",
  aspectRatio = "video",
  showPlayButton = false,
  showDuration = false,
  durationSeconds,
  hoverPreview = false,
  onClick,
}) => {
  const [candidateIndex, setCandidateIndex] = useState<number>(0);
  const [hasFailedAll, setHasFailedAll] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);

  let cleanGuid = (videoId || guid || "").trim();
  let cleanLibId = libraryId ? String(libraryId).trim() : "";
  const prov = (provider || providerKey || "BUNNY_STREAM").toUpperCase();

  const initialUrl = (src || thumbnailUrl || "").trim();

  // Extract libraryId and videoId if present in initialUrl
  if (initialUrl) {
    try {
      const parsedUrl = new URL(initialUrl.startsWith('http') ? initialUrl : `https://dummy.org/${initialUrl.replace(/^\/+/, '')}`);
      const pathSegments = parsedUrl.pathname.split('/').filter(Boolean);
      const embedOrPlayIdx = pathSegments.findIndex((s) => s.toLowerCase() === 'embed' || s.toLowerCase() === 'play');
      if (embedOrPlayIdx !== -1 && pathSegments.length > embedOrPlayIdx + 2) {
        if (!cleanLibId) cleanLibId = pathSegments[embedOrPlayIdx + 1];
        if (!cleanGuid) cleanGuid = pathSegments[embedOrPlayIdx + 2];
      }
    } catch {
      // not a valid URL
    }
  }

  // Build candidate URLs in order of preference
  const candidates: string[] = [];

  // 1. Direct Image URL if provided and looks like an image file
  if (initialUrl) {
    const imageExtensions = ['.jpeg', '.jpg', '.gif', '.png', '.webp', '.svg', '.avif'];
    const pathOnly = initialUrl.split('?')[0].toLowerCase();
    const isImageFile = imageExtensions.some((ext) => pathOnly.endsWith(ext));
    if (isImageFile) {
      candidates.push(initialUrl);
    } else if (
      initialUrl.includes("iframe.mediadelivery.net") ||
      initialUrl.includes("video.bunnycdn.com") ||
      initialUrl.includes("b-cdn.net")
    ) {
      // It's a Bunny stream URL
      const cleanBase = initialUrl
        .replace(/\/+$/, "")
        .replace(/\/thumbnail\.jpg$/i, "")
        .replace(/\/preview\.webp$/i, "");
      if (cleanBase.includes("/embed/")) {
        const playBase = cleanBase.replace("/embed/", "/play/");
        candidates.push(`${playBase}/thumbnail.jpg`);
        candidates.push(`${playBase}/preview.webp`);
      } else if (cleanBase.includes("/play/")) {
        candidates.push(`${cleanBase}/thumbnail.jpg`);
        candidates.push(`${cleanBase}/preview.webp`);
      } else {
        candidates.push(initialUrl);
      }
    } else {
      candidates.push(initialUrl);
    }
  }

  // 2. Bunny Stream Candidate Endpoints
  if (cleanGuid) {
    const libToUse = cleanLibId || "1001";
    
    // Server Proxy (100% reliable with AccessKey backend fetch)
    const proxyCandidate = `/api/admin/vaas/bunny/thumbnail/${libToUse}/${cleanGuid}`;
    if (!candidates.includes(proxyCandidate)) candidates.unshift(proxyCandidate);

    const bunny1 = `https://video.bunnycdn.com/play/${libToUse}/${cleanGuid}/thumbnail.jpg`;
    if (!candidates.includes(bunny1)) candidates.push(bunny1);

    const bunny2 = `https://iframe.mediadelivery.net/play/${libToUse}/${cleanGuid}/thumbnail.jpg`;
    if (!candidates.includes(bunny2)) candidates.push(bunny2);

    const bunny3 = `https://iframe.mediadelivery.net/play/${libToUse}/${cleanGuid}/preview.webp`;
    if (!candidates.includes(bunny3)) candidates.push(bunny3);

    const bunny4 = `https://video.bunnycdn.com/play/${libToUse}/${cleanGuid}/preview.webp`;
    if (!candidates.includes(bunny4)) candidates.push(bunny4);
  }

  // 3. YouTube Candidates
  if (prov.includes("YOUTUBE") || (cleanGuid && cleanGuid.length === 11 && !cleanGuid.includes("-"))) {
    const ytHq = `https://img.youtube.com/vi/${cleanGuid}/hqdefault.jpg`;
    if (!candidates.includes(ytHq)) candidates.push(ytHq);
    const ytMq = `https://img.youtube.com/vi/${cleanGuid}/mqdefault.jpg`;
    if (!candidates.includes(ytMq)) candidates.push(ytMq);
  }

  // 4. Vimeo Candidates
  if (prov.includes("VIMEO")) {
    const vimeoImg = `https://vumbnail.com/${cleanGuid}.jpg`;
    if (!candidates.includes(vimeoImg)) candidates.push(vimeoImg);
  }

  // Reset candidate state on prop changes
  useEffect(() => {
    setCandidateIndex(0);
    setHasFailedAll(false);
  }, [initialUrl, cleanGuid, cleanLibId, prov]);

  const activeCandidate = candidates[candidateIndex] || null;

  const handleError = () => {
    if (candidateIndex < candidates.length - 1) {
      setCandidateIndex((prev) => prev + 1);
    } else {
      setHasFailedAll(true);
    }
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const aspectClass =
    aspectRatio === "square"
      ? "aspect-square"
      : aspectRatio === "auto"
      ? "h-full w-full"
      : "aspect-video";

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative overflow-hidden bg-slate-900 group select-none ${aspectClass} ${className}`}
    >
      {/* Active Candidate Image */}
      {activeCandidate && !hasFailedAll ? (
        <img
          src={
            hoverPreview && isHovered && candidates.find((c) => c.endsWith(".webp"))
              ? candidates.find((c) => c.endsWith(".webp"))!
              : activeCandidate
          }
          alt={alt || title}
          onError={handleError}
          referrerPolicy="no-referrer-when-downgrade"
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        /* Fallback Backdrop */
        <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/40 text-slate-300 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.08)_0,transparent_70%)]" />
          <div className="relative z-10 flex flex-col items-center gap-1.5">
            <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-sm">
              <Film className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-bold text-slate-300 line-clamp-1 max-w-[90%]" title={title}>
              {title}
            </span>
          </div>
        </div>
      )}

      {/* Optional Play Button Overlay */}
      {showPlayButton && (
        <div className="absolute inset-0 bg-slate-950/30 group-hover:bg-slate-950/50 transition-colors flex items-center justify-center pointer-events-none">
          <div className="w-10 h-10 rounded-full bg-amber-500/90 text-slate-950 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform border border-amber-300/40">
            <Play className="w-5 h-5 fill-current mr-0.5" />
          </div>
        </div>
      )}

      {/* Optional Duration Badge Overlay */}
      {showDuration && durationSeconds !== undefined && durationSeconds !== null && durationSeconds > 0 && (
        <div className="absolute bottom-2 left-2 z-10 bg-slate-950/85 backdrop-blur-md text-amber-400 font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-md flex items-center gap-1 border border-slate-800 shadow-sm pointer-events-none">
          <Clock className="w-3 h-3 text-amber-400" />
          <span>{formatDuration(durationSeconds)}</span>
        </div>
      )}
    </div>
  );
};

