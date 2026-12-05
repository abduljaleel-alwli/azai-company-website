import { lmsService } from "../services/lmsService";
import validator from "validator";

export interface DurationDetectionResult {
  success: boolean;
  durationSeconds?: number;
  source?: string;
  error?: string;
}

/**
 * Smartly detects video duration across multiple VaaS providers:
 * - Bunny.net Stream (via API / library list / metadata)
 * - Vimeo (via public oEmbed API)
 * - YouTube (via oEmbed & iframe API)
 * - Direct MP4 / Local Media / Local Files (via HTML5 video element metadata)
 */
export async function smartDetectVideoDuration(
  provider: string,
  videoId: string,
  libraryId?: string
): Promise<DurationDetectionResult> {
  if (!videoId || !videoId.trim()) {
    return { success: false, error: "لم يتم تحديد رابط أو معرف الفيديو." };
  }

  const rawId = videoId.trim();
  const provUpper = (provider || "BUNNY_STREAM").toUpperCase();

  // 1. Direct Video / Local Storage / MP4 / WebM
  if (
    provUpper === "DIRECT_URL" ||
    provUpper === "LOCAL_MEDIA" ||
    provUpper === "LOCAL" ||
    rawId.endsWith(".mp4") ||
    rawId.endsWith(".webm") ||
    rawId.startsWith("/uploads/") ||
    rawId.startsWith("http://") ||
    rawId.startsWith("https://")
  ) {
    // If YouTube URL passed to DIRECT_URL, redirect to YouTube logic
    if (rawId.includes("youtube.com") || rawId.includes("youtu.be")) {
      return detectYouTubeDuration(rawId);
    }
    // If Vimeo URL passed to DIRECT_URL, redirect to Vimeo logic
    if (rawId.includes("vimeo.com")) {
      return detectVimeoDuration(rawId);
    }

    // Attempt HTML5 Video Metadata Loading
    try {
      const urlToTest = rawId.startsWith("/") && !rawId.startsWith("//")
        ? `${window.location.origin}${rawId}`
        : rawId;

      const duration = await detectHtml5VideoDuration(urlToTest);
      if (duration && duration > 0) {
        return {
          success: true,
          durationSeconds: duration,
          source: "HTML5 Video Metadata Engine",
        };
      }
    } catch {
      // Fall through to other checks
    }
  }

  // 2. Bunny Stream
  if (provUpper === "BUNNY_STREAM") {
    try {
      let cleanGuid = rawId;
      if (rawId.includes('/')) {
        const parts = rawId.split('/').filter(Boolean);
        const last = parts[parts.length - 1];
        if (validator.isUUID(last)) {
          cleanGuid = last;
        }
      }
      const targetLibId = libraryId?.trim() || "1001";

      const res = await lmsService.getBunnyVideos(targetLibId, 1, 50, cleanGuid);
      if (res && res.videos && res.videos.length > 0) {
        const matching = res.videos.find(
          (v) => v.guid.toLowerCase() === cleanGuid.toLowerCase()
        ) || res.videos[0];

        if (matching && matching.durationSeconds && matching.durationSeconds > 0) {
          return {
            success: true,
            durationSeconds: Math.round(matching.durationSeconds),
            source: `Bunny Stream (${matching.title || cleanGuid})`,
          };
        }
      }
    } catch (err) {
      console.warn("Bunny Stream duration detection fallback:", err);
    }
  }

  // 3. Vimeo
  if (provUpper === "VIMEO" || rawId.includes("vimeo.com")) {
    return detectVimeoDuration(rawId);
  }

  // 4. YouTube
  if (provUpper === "YOUTUBE" || rawId.includes("youtube.com") || rawId.includes("youtu.be")) {
    return detectYouTubeDuration(rawId);
  }

  // Final fallback: Try HTML5 video element on rawId if it's a URL
  if (rawId.startsWith("http://") || rawId.startsWith("https://") || rawId.startsWith("/")) {
    try {
      const duration = await detectHtml5VideoDuration(rawId);
      if (duration && duration > 0) {
        return {
          success: true,
          durationSeconds: duration,
          source: "Direct Media Engine",
        };
      }
    } catch {
      // ignore
    }
  }

  return {
    success: false,
    error: "تعذر احتساب مدة الفيديو تلقائياً لهذا المزود. يمكنك إدخال المدة يدوياً.",
  };
}

/**
 * Detects duration from direct HTML5 video stream URL using in-memory Video element
 */
function detectHtml5VideoDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";

    const cleanup = () => {
      video.removeAttribute("src");
      video.load();
      video.remove();
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Timeout loading video metadata"));
    }, 8000);

    video.onloadedmetadata = () => {
      clearTimeout(timer);
      const d = video.duration;
      cleanup();
      if (d && !isNaN(d) && isFinite(d) && d > 0) {
        resolve(Math.round(d));
      } else {
        reject(new Error("Invalid duration in metadata"));
      }
    };

    video.onerror = () => {
      clearTimeout(timer);
      cleanup();
      reject(new Error("Failed to load video file"));
    };

    video.src = url;
  });
}

/**
 * Detects Vimeo video duration via Vimeo public oEmbed API
 */
async function detectVimeoDuration(urlOrId: string): Promise<DurationDetectionResult> {
  try {
    let vimeoId = urlOrId.trim();
    try {
      const urlObj = new URL(vimeoId);
      if (urlObj.hostname.includes('vimeo.com')) {
        const parts = urlObj.pathname.split('/').filter(Boolean);
        const candidate = parts[parts.length - 1];
        if (candidate && validator.isNumeric(candidate)) {
          vimeoId = candidate;
        }
      }
    } catch {
      // not a URL
    }
    if (!vimeoId || !validator.isNumeric(vimeoId)) {
      return { success: false, error: "معرف فيديو Vimeo غير صالح." };
    }

    const response = await fetch(`https://vimeo.com/api/oembed.json?url=https://vimeo.com/${vimeoId}`);
    if (!response.ok) {
      throw new Error(`Vimeo API returned status ${response.status}`);
    }

    const data = await response.json();
    if (data && typeof data.duration === "number" && data.duration > 0) {
      return {
        success: true,
        durationSeconds: Math.round(data.duration),
        source: `Vimeo Pro (${data.title || vimeoId})`,
      };
    }
    return { success: false, error: "لم تُرجع خدمة Vimeo مدة الفيديو." };
  } catch (err: any) {
    return {
      success: false,
      error: `فشل جلب مدة فيديو Vimeo: ${err?.message || "خطأ غير معروف"}`,
    };
  }
}

/**
 * Detects YouTube video duration via official YouTube IFrame API, public APIs, and oEmbed fallbacks
 */
async function detectYouTubeDuration(urlOrId: string): Promise<DurationDetectionResult> {
  try {
    let ytId = urlOrId.trim();
    try {
      const urlObj = new URL(ytId);
      if (urlObj.hostname === 'youtu.be') {
        ytId = urlObj.pathname.slice(1).split('/')[0];
      } else if (urlObj.hostname.includes('youtube.com')) {
        ytId = urlObj.searchParams.get('v') || (urlObj.pathname.startsWith('/embed/') ? urlObj.pathname.slice(7).split('/')[0] : (urlObj.pathname.startsWith('/v/') ? urlObj.pathname.slice(3).split('/')[0] : ytId));
      }
    } catch {
      // not a URL
    }
    if (!ytId || ytId.length !== 11 || !validator.isAlphanumeric(ytId, undefined, { ignore: '_-' })) {
      return { success: false, error: "معرف فيديو YouTube غير صالح (يجب أن يتكون من 11 رمزاً)." };
    }

    let videoTitle = "";
    try {
      const oembedUrl = `https://noembed.com/embed?url=https://www.youtube.com/watch?v=${ytId}`;
      const res = await fetch(oembedUrl);
      if (res.ok) {
        const data = await res.json();
        if (data && data.title) {
          videoTitle = data.title;
        }
      }
    } catch {
      // ignore title fetch error
    }

    // Method 1: YouTube Official IFrame Player API (Direct YT.Player getDuration())
    let duration = await fetchYouTubeDurationViaYTApi(ytId);

    // Method 2: Public API Fallbacks (Piped / Invidious stream endpoints)
    if (!duration || duration <= 0) {
      duration = await fetchYouTubeDurationViaPublicApis(ytId);
    }

    // Method 3: PostMessage iframe listener fallback
    if (!duration || duration <= 0) {
      duration = await fetchYouTubeDurationViaIframeOrApi(ytId);
    }

    if (duration && duration > 0) {
      return {
        success: true,
        durationSeconds: duration,
        source: `YouTube (${videoTitle || ytId})`,
      };
    }

    return {
      success: false,
      error: "تعذر استخراج المدة الزمنية لفيديو يوتيوب تلقائياً. يمكنك إدخال المدة يدوياً.",
    };
  } catch (err: any) {
    return {
      success: false,
      error: `خطأ في استخراج مدة يوتيوب: ${err?.message || "خطأ غير معروف"}`,
    };
  }
}

/**
 * Method 1: Helper to get YouTube duration using YT.Player IFrame API
 */
function fetchYouTubeDurationViaYTApi(youtubeId: string): Promise<number> {
  return new Promise((resolve) => {
    const container = document.createElement("div");
    container.id = `yt-player-temp-${Math.random().toString(36).substring(2, 9)}`;
    container.style.position = "absolute";
    container.style.top = "-9999px";
    container.style.left = "-9999px";
    container.style.width = "1px";
    container.style.height = "1px";
    document.body.appendChild(container);

    let player: any = null;
    let resolved = false;

    const cleanup = () => {
      if (resolved) return;
      resolved = true;
      try {
        if (player && typeof player.destroy === "function") {
          player.destroy();
        }
      } catch {}
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    };

    const timer = setTimeout(() => {
      cleanup();
      resolve(0);
    }, 6000);

    const initPlayer = () => {
      try {
        if (resolved) return;
        player = new (window as any).YT.Player(container.id, {
          height: "1",
          width: "1",
          videoId: youtubeId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            rel: 0,
          },
          events: {
            onReady: (event: any) => {
              try {
                const dur = Math.round(event.target.getDuration() || 0);
                clearTimeout(timer);
                cleanup();
                resolve(dur);
              } catch {
                clearTimeout(timer);
                cleanup();
                resolve(0);
              }
            },
            onError: () => {
              clearTimeout(timer);
              cleanup();
              resolve(0);
            },
          },
        });
      } catch {
        clearTimeout(timer);
        cleanup();
        resolve(0);
      }
    };

    if ((window as any).YT && (window as any).YT.Player) {
      initPlayer();
    } else {
      const existingScript = document.getElementById("youtube-iframe-api-script");
      if (!existingScript) {
        const tag = document.createElement("script");
        tag.id = "youtube-iframe-api-script";
        tag.src = "https://www.youtube.com/iframe_api";
        const firstScriptTag = document.getElementsByTagName("script")[0];
        if (firstScriptTag && firstScriptTag.parentNode) {
          firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
        } else {
          document.head.appendChild(tag);
        }
      }

      const prevOnReady = (window as any).onYouTubeIframeAPIReady;
      (window as any).onYouTubeIframeAPIReady = () => {
        if (typeof prevOnReady === "function") prevOnReady();
        initPlayer();
      };

      const pollInterval = setInterval(() => {
        if ((window as any).YT && (window as any).YT.Player) {
          clearInterval(pollInterval);
          initPlayer();
        }
      }, 200);

      setTimeout(() => clearInterval(pollInterval), 5500);
    }
  });
}

/**
 * Method 2: Fallback querying public video info endpoints
 */
async function fetchYouTubeDurationViaPublicApis(ytId: string): Promise<number> {
  const apis = [
    `https://pipedapi.kavin.rocks/streams/${ytId}`,
    `https://api.invidious.io/api/v1/videos/${ytId}`,
    `https://vid.puffyan.us/api/v1/videos/${ytId}`,
    `https://invidious.nerdvpn.de/api/v1/videos/${ytId}`,
  ];

  for (const apiUrl of apis) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(apiUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const duration = data.duration || data.lengthSeconds;
        if (typeof duration === "number" && duration > 0) {
          return Math.round(duration);
        }
        if (typeof duration === "string" && !isNaN(parseInt(duration, 10))) {
          const parsed = parseInt(duration, 10);
          if (parsed > 0) return parsed;
        }
      }
    } catch {
      // try next fallback
    }
  }
  return 0;
}

/**
 * Method 3: Helper to get YouTube duration using invisible iframe listener
 */
function fetchYouTubeDurationViaIframeOrApi(youtubeId: string): Promise<number> {
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.src = `https://www.youtube.com/embed/${youtubeId}?enablejsapi=1`;

    const timer = setTimeout(() => {
      window.removeEventListener("message", handleMessage);
      iframe.remove();
      resolve(0);
    }, 6000);

    const handleMessage = (event: MessageEvent) => {
      try {
        if (typeof event.data === "string") {
          const parsed = JSON.parse(event.data);
          if (parsed.event === "infoDelivery" && parsed.info && parsed.info.duration) {
            const dur = Math.round(parsed.info.duration);
            if (dur > 0) {
              clearTimeout(timer);
              window.removeEventListener("message", handleMessage);
              iframe.remove();
              resolve(dur);
            }
          }
        }
      } catch {
        // ignore JSON parse error
      }
    };

    window.addEventListener("message", handleMessage);
    document.body.appendChild(iframe);

    iframe.onload = () => {
      try {
        iframe.contentWindow?.postMessage(
          JSON.stringify({ event: "listening", id: 1 }),
          "*"
        );
      } catch {
        // ignore
      }
    };
  });
}
