import validator from "validator";

export interface VaasPreviewInfo {
  embedUrl: string;
  isDirectVideo: boolean;
  providerLabel: string;
}

function extractYouTubeId(urlOrId: string): string | null {
  const str = urlOrId.trim();
  try {
    const urlObj = new URL(str);
    if (urlObj.hostname === 'youtu.be') {
      const id = urlObj.pathname.slice(1).split('/')[0];
      if (id && id.length === 11) return id;
    }
    if (urlObj.hostname.includes('youtube.com')) {
      const v = urlObj.searchParams.get('v');
      if (v && v.length === 11) return v;
      if (urlObj.pathname.startsWith('/embed/')) {
        const id = urlObj.pathname.slice(7).split('/')[0];
        if (id && id.length === 11) return id;
      }
      if (urlObj.pathname.startsWith('/v/')) {
        const id = urlObj.pathname.slice(3).split('/')[0];
        if (id && id.length === 11) return id;
      }
    }
  } catch {
    if (str.length === 11 && validator.isAlphanumeric(str, undefined, { ignore: '_-' })) {
      return str;
    }
  }
  return null;
}

function extractVimeoId(urlOrId: string): string | null {
  const str = urlOrId.trim();
  try {
    const urlObj = new URL(str);
    if (urlObj.hostname.includes('vimeo.com')) {
      const parts = urlObj.pathname.split('/').filter(Boolean);
      const candidate = parts[parts.length - 1];
      if (candidate && validator.isNumeric(candidate)) {
        return candidate;
      }
    }
  } catch {
    if (validator.isNumeric(str)) {
      return str;
    }
  }
  return null;
}

export function computeLiveVaasPreviewUrl(
  provider: string,
  videoId: string,
  libraryId?: string
): VaasPreviewInfo {
  if (!videoId || !videoId.trim()) {
    return { embedUrl: "", isDirectVideo: false, providerLabel: provider || "BUNNY_STREAM" };
  }

  const trimmedId = videoId.trim();

  // 1. Handle Full HTTP / HTTPS URLs directly
  if (trimmedId.startsWith("http://") || trimmedId.startsWith("https://")) {
    // Check for YouTube
    const ytId = extractYouTubeId(trimmedId);
    if (ytId) {
      return {
        embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=0&rel=0&modestbranding=1`,
        isDirectVideo: false,
        providerLabel: "YouTube",
      };
    }
    // Check for Vimeo
    const vimeoId = extractVimeoId(trimmedId);
    if (vimeoId) {
      return {
        embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
        isDirectVideo: false,
        providerLabel: "Vimeo",
      };
    }
    // Check for Direct MP4 / WebM / HLS stream link
    if (
      trimmedId.endsWith(".mp4") ||
      trimmedId.endsWith(".webm") ||
      trimmedId.endsWith(".ogg") ||
      trimmedId.endsWith(".m3u8") ||
      trimmedId.includes(".mp4?") ||
      trimmedId.includes(".m3u8?")
    ) {
      return {
        embedUrl: trimmedId,
        isDirectVideo: true,
        providerLabel: "فيديو مباشر (Direct File / Stream)",
      };
    }
    // General embed URL
    return {
      embedUrl: trimmedId,
      isDirectVideo: false,
      providerLabel: provider || "مزود بث خارجي",
    };
  }

  const libId = libraryId?.trim() || "1001";
  const p = (provider || "BUNNY_STREAM").toUpperCase();

  switch (p) {
    case "BUNNY_STREAM":
      return {
        embedUrl: `https://iframe.mediadelivery.net/embed/${libId}/${trimmedId}`,
        isDirectVideo: false,
        providerLabel: "Bunny Stream (Global Edge VaaS)",
      };
    case "YOUTUBE": {
      const yId = extractYouTubeId(trimmedId) || trimmedId;
      return {
        embedUrl: `https://www.youtube.com/embed/${yId}?autoplay=0&rel=0&modestbranding=1`,
        isDirectVideo: false,
        providerLabel: "YouTube",
      };
    }
    case "VIMEO": {
      const vId = extractVimeoId(trimmedId) || trimmedId;
      return {
        embedUrl: `https://player.vimeo.com/video/${vId}`,
        isDirectVideo: false,
        providerLabel: "Vimeo",
      };
    }
    case "DIRECT_URL":
    case "LOCAL_MEDIA":
    case "LOCAL":
    case "MP4":
    case "HLS":
      return {
        embedUrl: trimmedId.startsWith("/") || trimmedId.startsWith("http")
          ? trimmedId 
          : `/uploads/${trimmedId}`,
        isDirectVideo: true,
        providerLabel: p === "LOCAL_MEDIA" || p === "LOCAL" 
          ? "مكتبة الوسائط المحلية (Local File Storage)" 
          : "رابط فيديو مباشر (Direct Stream)",
      };
    default:
      return {
        embedUrl: `https://iframe.mediadelivery.net/embed/${libId}/${trimmedId}`,
        isDirectVideo: false,
        providerLabel: provider,
      };
  }
}
