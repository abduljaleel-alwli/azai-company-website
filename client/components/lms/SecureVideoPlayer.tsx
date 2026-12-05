import React, { useState, useEffect, useRef } from "react";
import { Play, ShieldAlert, ShieldCheck, Lock, RefreshCw, AlertTriangle, MonitorX, Eye, Sparkles } from "lucide-react";
import { lmsService, PlaybackTokenResponse } from "../../services/lmsService";
import { computeLiveVaasPreviewUrl } from "../../utils/vaasHelper";
import { VideoThumbnail } from "../media/VideoThumbnail";
import { useAuth } from "../../context/AuthContext";
import { formatPrice } from "../../utils/priceUtils";

interface SecureVideoPlayerProps {
  lessonId?: string;
  lessonTitle?: string;
  videoId?: string;
  videoProvider?: string;
  videoLibraryId?: string;
  thumbnailUrl?: string;
  customPlaybackUrl?: string;
  onSessionEnded?: () => void;
  disablePreviewWatermark?: boolean;
  isGuestPreview?: boolean;
  isLocked?: boolean;
  isEnrolled?: boolean;
  onEnroll?: () => void;
  price?: number;
  customWatermarkConfig?: {
    text?: string;
    secondaryText?: string;
    opacity?: number;
    fontSize?: number;
    color?: string;
    positionIntervalMs?: number;
  };
}

export const SecureVideoPlayer: React.FC<SecureVideoPlayerProps> = ({
  lessonId,
  lessonTitle = "معاينة درس الفيديو",
  videoId,
  videoProvider,
  videoLibraryId,
  thumbnailUrl,
  customPlaybackUrl,
  onSessionEnded,
  disablePreviewWatermark,
  isGuestPreview,
  isLocked,
  isEnrolled,
  onEnroll,
  price,
  customWatermarkConfig,
}) => {
  let authUser = null;
  try {
    const auth = useAuth();
    authUser = auth?.user || null;
  } catch (e) {
    authUser = null;
  }

  // Determine if viewing as guest/unregistered user
  const isGuestUser = !authUser || isGuestPreview || disablePreviewWatermark;

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isLockedContent, setIsLockedContent] = useState<boolean>(false);
  const [lockReason, setLockReason] = useState<string>("");
  const [tokenData, setTokenData] = useState<PlaybackTokenResponse | null>(null);
  const [sessionEvicted, setSessionEvicted] = useState<boolean>(false);
  const [evictionReason, setEvictionReason] = useState<string>("");

  // Watermark positioning state
  const [watermarkPos, setWatermarkPos] = useState<{ top: number; left: number }>({
    top: 20,
    left: 20,
  });

  const heartbeatRef = useRef<NodeJS.Timeout | null>(null);
  const watermarkTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize playback token or direct preview URL
  const initPlayer = async () => {
    setLoading(true);
    setError(null);
    setIsLockedContent(false);
    setLockReason("");
    setSessionEvicted(false);

    // If explicitly marked locked via props, prevent stream fetch request and display Lock overlay directly
    if (isLocked) {
      setIsLockedContent(true);
      setLockReason("هذا الدرس محمي ومخصص للمشتركين في هذه الدورة. اشترك الآن لمشاهدة جميع الدروس والمحتويات.");
      setLoading(false);
      return;
    }

    // Mode 1: Direct Video / Admin Form Live Preview (via props without lessonId)
    if (customPlaybackUrl || (videoId && videoProvider && !lessonId)) {
      const liveInfo = computeLiveVaasPreviewUrl(videoProvider || "BUNNY_STREAM", videoId || "", videoLibraryId);
      const urlToUse = customPlaybackUrl || liveInfo.embedUrl;
      if (!urlToUse) {
        setError("يرجى إدخال معرف الفيديو (Video ID / GUID / URL) لمعاينة البث المباشر.");
        setLoading(false);
        return;
      }

      const watermarkObj = isGuestUser
        ? undefined
        : {
            text: customWatermarkConfig?.text || `${liveInfo.providerLabel || videoProvider || "VaaS Stream"} • البث المباشر`,
            secondaryText: customWatermarkConfig?.secondaryText || `ID: ${videoId || "live-preview"}`,
            opacity: customWatermarkConfig?.opacity ?? 0.5,
            fontSize: customWatermarkConfig?.fontSize ?? 12,
            color: customWatermarkConfig?.color || "#ffffff",
            positionIntervalMs: customWatermarkConfig?.positionIntervalMs ?? 10000,
          };

      setTokenData({
        allowed: true,
        playbackInfo: {
          provider: liveInfo.providerLabel || videoProvider || "VaaS Stream",
          videoId: videoId || "live-preview",
          playbackUrl: urlToUse,
          token: "preview_token",
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
          watermark: watermarkObj,
        },
      });
      setLoading(false);
      if (!isGuestUser && watermarkObj) {
        startWatermarkAnimation(watermarkObj.positionIntervalMs);
      }
      return;
    }

    // Mode 2: Saved Lesson ID via Backend Stream API
    if (lessonId) {
      try {
        const response = await lmsService.requestStreamToken(lessonId);
        if (!response.allowed || !response.playbackInfo) {
          setIsLockedContent(true);
          setLockReason(response.reason || "غير مصرح لك بمشاهدة هذا الدرس. يرجى الاشتراك في الدورة.");
          setLoading(false);
          return;
        }

        if (isGuestUser && response.playbackInfo) {
          response.playbackInfo.watermark = undefined;
        }

        setTokenData(response);
        setLoading(false);

        // Start Heartbeat interval (30s)
        if (response.sessionToken) {
          startHeartbeat(response.sessionToken);
        }

        // Start Dynamic Watermark position animator
        if (!isGuestUser && response.playbackInfo.watermark) {
          startWatermarkAnimation(response.playbackInfo.watermark.positionIntervalMs || 12000);
        }
      } catch (err: any) {
        console.error("Video player token error:", err);
        const errorMsg = err?.response?.data?.error || err.message || "";
        const isForbiddenOrLocked =
          err?.response?.status === 403 ||
          errorMsg.includes("غير مصرح") ||
          errorMsg.includes("التسجيل") ||
          errorMsg.includes("اشتراك") ||
          errorMsg.includes("Forbidden");

        if (isForbiddenOrLocked) {
          setIsLockedContent(true);
          setLockReason(errorMsg || "هذا الدرس محمي ومخصص للمشتركين فقط. يرجى الاشتراك للوصول إلى كافة الدروس.");
        } else {
          setError(errorMsg || "حدث خطأ أثناء تحميل مشغل الفيديو الأمن.");
        }
        setLoading(false);
      }
      return;
    }

    setError("لم يتم تحديد درس أو فيديو للمعاينة.");
    setLoading(false);
  };

  const startHeartbeat = (sessionToken: string) => {
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);

    const performCheck = async () => {
      try {
        const res = await lmsService.sendHeartbeat(sessionToken);
        if (res.sessionRevoked || res.error || (res as any).status === "REVOKED") {
          stopPlaybackAndEvict(res.error || "تم إنهاء الجلسة أمنياً من قِبل الإدارة أو فتح البث من جهاز آخر.");
        }
      } catch (e: any) {
        const errorData = e?.response?.data || {};
        if (
          errorData.sessionRevoked ||
          e?.response?.status === 401 ||
          e?.response?.status === 403 ||
          (errorData.error && (errorData.error.includes("إنهاء") || errorData.error.includes("إلغاء") || errorData.error.includes("غير صالحة") || errorData.error.includes("حظر")))
        ) {
          stopPlaybackAndEvict(
            errorData.error || e.message || "تم إلغاء الجلسة وحظر الاتصال لحماية المحتوى."
          );
        }
      }
    };

    // Perform check every 8 seconds for rapid security enforcement
    heartbeatRef.current = setInterval(performCheck, 8000);
  };

  const startWatermarkAnimation = (intervalMs: number) => {
    if (watermarkTimerRef.current) clearInterval(watermarkTimerRef.current);

    watermarkTimerRef.current = setInterval(() => {
      const newTop = Math.floor(Math.random() * 65) + 10;
      const newLeft = Math.floor(Math.random() * 65) + 10;
      setWatermarkPos({ top: newTop, left: newLeft });
    }, intervalMs);
  };

  const stopPlaybackAndEvict = (reason: string) => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
    if (watermarkTimerRef.current) {
      clearInterval(watermarkTimerRef.current);
      watermarkTimerRef.current = null;
    }

    // Force instant DOM unmount of video/iframe player
    setTokenData(null);
    setSessionEvicted(true);
    setEvictionReason(reason);
    if (onSessionEnded) onSessionEnded();
  };

  // Instant Heartbeat Check on Window Focus or Tab Visibility
  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible" && tokenData?.sessionToken) {
        lmsService.sendHeartbeat(tokenData.sessionToken).then((res) => {
          if (res.sessionRevoked || res.error) {
            stopPlaybackAndEvict(res.error || "تم إنهاء الجلسة أمنياً.");
          }
        }).catch((e: any) => {
          const errorData = e?.response?.data || {};
          if (errorData.sessionRevoked || e?.response?.status === 401 || e?.response?.status === 403) {
            stopPlaybackAndEvict(errorData.error || "تم إلغاء الجلسة من قِبل النظام.");
          }
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [tokenData?.sessionToken]);

  useEffect(() => {
    initPlayer();

    return () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      if (watermarkTimerRef.current) {
        clearInterval(watermarkTimerRef.current);
        watermarkTimerRef.current = null;
      }
    };
  }, [lessonId, videoId, videoProvider, videoLibraryId, customPlaybackUrl, JSON.stringify(customWatermarkConfig)]);

  const playback = tokenData?.playbackInfo;

  // Helper to determine if URL is a direct media file (.mp4, .webm, .m3u8) vs iframe
  const isDirectMediaFile = (url: string) => {
    if (!url) return false;
    const lower = url.toLowerCase();
    return (
      lower.endsWith(".mp4") ||
      lower.endsWith(".webm") ||
      lower.endsWith(".ogg") ||
      lower.endsWith(".m3u8") ||
      lower.includes(".mp4?") ||
      lower.includes(".m3u8?") ||
      lower.startsWith("/uploads/") ||
      lower.includes("/uploads/") ||
      lower.includes("/api/lms/media/")
    );
  };

  return (
    <div
      className="relative w-full aspect-video bg-slate-950 rounded-2xl overflow-hidden shadow-lg border border-slate-800 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Background Poster Thumbnail */}
      {(thumbnailUrl || playback?.thumbnailUrl || videoId) && (
        <div className="absolute inset-0 pointer-events-none opacity-30">
          <VideoThumbnail
            src={thumbnailUrl || playback?.thumbnailUrl}
            videoId={videoId || playback?.videoId}
            libraryId={videoLibraryId}
            provider={videoProvider || playback?.provider}
            title={lessonTitle}
            className="w-full h-full"
          />
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-md text-white p-4 text-center">
          <RefreshCw className="w-10 h-10 animate-spin text-emerald-500 mb-3" />
          <p className="text-sm font-medium text-slate-200 animate-pulse">
            جاري تهيئة وتحميل فيديو الدرس...
          </p>
          <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400 bg-slate-800/80 px-3.5 py-1.5 rounded-full border border-emerald-500/30">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>بث عالي الجودة ومحمي</span>
          </div>
        </div>
      )}

      {/* Locked Content / Subscription Required State */}
      {!loading && isLockedContent && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 bg-slate-950/90 backdrop-blur-md text-white text-center dir-rtl">
          {(thumbnailUrl || playback?.thumbnailUrl) && (
            <div className="absolute inset-0 pointer-events-none opacity-20">
              <VideoThumbnail
                src={thumbnailUrl || playback?.thumbnailUrl}
                title={lessonTitle}
                className="w-full h-full object-cover filter blur-xs"
              />
            </div>
          )}
          <div className="relative z-10 flex flex-col items-center space-y-3.5 max-w-md mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shadow-xl backdrop-blur-md">
              <Lock className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-500/20 border border-rose-500/30 text-rose-300 rounded-full text-xs font-extrabold">
                <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
                <span>محتوى تعليمي حصري للمشتركين</span>
              </div>
              <h3 className="text-lg font-black text-white">{lessonTitle}</h3>
              <p className="text-xs text-slate-300 leading-relaxed font-medium">
                {lockReason || "هذا الدرس محمي ومتاح فقط للمشتركين. اشترك الآن في الدورة التدريبية لمشاهدة كافة الدروس والمحتوى الحصري."}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {onEnroll && (
                <button
                  onClick={onEnroll}
                  className="px-6 py-2.5 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white rounded-xl text-xs font-black shadow-lg transition-all flex items-center gap-2 transform active:scale-95 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>
                    {price === 0 ? "اشترك مجاناً في الدورة" : typeof price === 'number' ? `اشترك في الدورة الآن (${formatPrice(price)})` : "اشترك في الدورة الآن"}
                  </span>
                </button>
              )}
              {!authUser && (
                <a
                  href="/login"
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-xl text-xs font-bold transition-all"
                >
                  تسجيل الدخول
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && !isLockedContent && error && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 bg-slate-900 text-white text-center">
          <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4">
            <Lock className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold mb-2 text-slate-100">فشل في تشغيل البث</h3>
          <p className="text-xs text-slate-400 max-w-md mb-6">{error}</p>
          <button
            onClick={initPlayer}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 shadow-sm"
          >
            <RefreshCw className="w-4 h-4" />
            <span>إعادة التحقق والتشغيل</span>
          </button>
        </div>
      )}

      {/* Session Evicted State */}
      {sessionEvicted && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center p-6 bg-slate-950/95 backdrop-blur-lg text-white text-center">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4 animate-bounce">
            <MonitorX className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-amber-400 mb-2">تم إنهاء البث التلقائي</h3>
          <p className="text-xs text-slate-300 max-w-md mb-6 leading-relaxed">
            {evictionReason || "تم تشغيل هذا الفيديو في نافذة أو جهاز آخر."}
          </p>
          <button
            onClick={initPlayer}
            className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold transition-all shadow-sm"
          >
            استعادة البث على هذا الجهاز
          </button>
        </div>
      )}

      {/* Active Video Player */}
      {!loading && playback && (
        <div className="relative w-full h-full bg-black">
          {playback.playbackUrl ? (
            isDirectMediaFile(playback.playbackUrl) ? (
              <video
                src={playback.playbackUrl}
                controls
                controlsList="nodownload"
                className="w-full h-full object-contain bg-black"
                playsInline
              />
            ) : (
              <iframe
                src={playback.playbackUrl}
                className="w-full h-full border-0 bg-black"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                title={lessonTitle}
              />
            )
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-white p-6">
              <Play className="w-12 h-12 text-emerald-500 mb-2 animate-pulse" />
              <p className="text-xs text-slate-400 font-mono">معرف البث: {playback.videoId}</p>
            </div>
          )}

          {/* Dynamic Watermark Overlay */}
          {playback.watermark && !isGuestUser && (
            <div
              className="absolute z-20 pointer-events-none select-none transition-all duration-1000 ease-in-out font-mono p-2 rounded-lg bg-black/60 border border-white/20 backdrop-blur-xs shadow-xl"
              style={{
                top: `${watermarkPos.top}%`,
                left: `${watermarkPos.left}%`,
                opacity: playback.watermark.opacity || 0.6,
                fontSize: `${playback.watermark.fontSize || 12}px`,
                color: playback.watermark.color || "rgba(255, 255, 255, 0.75)",
              }}
            >
              <div className="flex items-center gap-1.5 font-bold tracking-tight">
                <Eye className="w-3 h-3 text-emerald-400 opacity-80" />
                <span>{playback.watermark.text}</span>
              </div>
              <div
                className="mt-0.5 opacity-90"
                style={{ fontSize: `${Math.max(10, (playback.watermark.fontSize || 12) - 2)}px` }}
              >
                {playback.watermark.secondaryText}
              </div>
            </div>
          )}

          {/* Security Header Badge */}
          <div className="absolute top-3 right-3 z-10 pointer-events-none flex items-center gap-1.5 bg-slate-900/90 text-slate-200 backdrop-blur-md px-3 py-1 rounded-full border border-slate-700 text-[11px] shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>بث محمي • {playback.provider}</span>
          </div>
        </div>
      )}
    </div>
  );
};
