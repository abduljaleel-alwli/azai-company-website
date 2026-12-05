import React, { useState, useEffect } from "react";
import {
  Video, Film, Youtube, PlayCircle, Link2, CheckCircle2, AlertTriangle,
  Sparkles, Eye, Clock, ShieldCheck, RefreshCw, Layers, FolderGit2, HardDrive
} from "lucide-react";
import { lmsService, BunnyLibraryItem } from "../../services/lmsService";
import { BunnyMediaBrowserModal } from "./BunnyMediaBrowserModal";
import { MediaPickerModal } from "../media/MediaPickerModal";
import { SecureVideoPlayer } from "./SecureVideoPlayer";
import { MediaAsset } from "../../pages/admin/views/lms/assets/assets.types";
import { smartDetectVideoDuration } from "../../utils/durationHelper";

export type VideoProviderKey = "BUNNY_STREAM" | "YOUTUBE" | "VIMEO" | "DIRECT_URL" | "LOCAL_MEDIA" | "LOCAL";

export interface VideoProviderFormData {
  videoProvider: VideoProviderKey;
  videoId: string;
  videoLibraryId?: string;
  durationSeconds: number;
}

interface VideoProviderFormProps {
  value: VideoProviderFormData;
  onChange: (data: VideoProviderFormData) => void;
  lessonTitle?: string;
  disabled?: boolean;
}

export const VideoProviderForm: React.FC<VideoProviderFormProps> = ({
  value,
  onChange,
  lessonTitle = "درس جديد",
  disabled = false,
}) => {
  const [isBrowserOpen, setIsBrowserOpen] = useState<boolean>(false);
  const [isLocalMediaModalOpen, setIsLocalMediaModalOpen] = useState<boolean>(false);
  const [libraries, setLibraries] = useState<BunnyLibraryItem[]>([]);
  const [loadingLibraries, setLoadingLibraries] = useState<boolean>(false);
  const [showLivePreview, setShowLivePreview] = useState<boolean>(true);

  // Validation state
  const [validating, setValidating] = useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<{
    isValid: boolean;
    extractedId?: string;
    error?: string;
  } | null>(null);

  // Smart duration state
  const [detectingDuration, setDetectingDuration] = useState<boolean>(false);
  const [durationNotice, setDurationNotice] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Helper inputs for duration (minutes + seconds)
  const [durationMins, setDurationMins] = useState<number>(
    Math.floor((value.durationSeconds || 0) / 60)
  );
  const [durationSecs, setDurationSecs] = useState<number>(
    (value.durationSeconds || 0) % 60
  );

  // Sync internal duration state when external props change
  useEffect(() => {
    setDurationMins(Math.floor((value.durationSeconds || 0) / 60));
    setDurationSecs((value.durationSeconds || 0) % 60);
  }, [value.durationSeconds]);

  // Load Bunny Libraries if provider is BUNNY_STREAM
  useEffect(() => {
    if (value.videoProvider === "BUNNY_STREAM" && libraries.length === 0) {
      loadLibraries();
    }
  }, [value.videoProvider]);

  // Real-time source validation with debouncing + Smart Auto-duration
  useEffect(() => {
    if (!value.videoId || value.videoId.trim() === "") {
      setValidationResult(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setValidating(true);
        const res = await lmsService.validateVideoSource(value.videoProvider, value.videoId);
        setValidationResult({
          isValid: res.isValid,
          extractedId: res.extractedId,
          error: res.error,
        });

        // Auto-normalize extracted ID if different and valid
        const finalVid = res.isValid && res.extractedId ? res.extractedId : value.videoId;
        if (res.isValid && res.extractedId && res.extractedId !== value.videoId) {
          onChange({
            ...value,
            videoId: res.extractedId,
          });
        }

        // Auto trigger smart duration if duration is 0 or unassigned
        if (res.isValid && (!value.durationSeconds || value.durationSeconds === 0)) {
          handleSmartDetectDuration(finalVid, value.videoProvider);
        }
      } catch (e: any) {
        setValidationResult({
          isValid: false,
          error: "حدث خطأ أثناء فحص المصدر عبر الخادم Proxy",
        });
      } finally {
        setValidating(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [value.videoProvider, value.videoId]);

  const loadLibraries = async () => {
    try {
      setLoadingLibraries(true);
      const res = await lmsService.getBunnyLibraries();
      setLibraries(res.libraries || []);
      if (res.libraries && res.libraries.length > 0 && !value.videoLibraryId) {
        onChange({
          ...value,
          videoLibraryId: res.libraries[0].id,
        });
      }
    } catch (err) {
      console.warn("Failed to load libraries in VideoProviderForm:", err);
    } finally {
      setLoadingLibraries(false);
    }
  };

  const handleSmartDetectDuration = async (customVid?: string, customProv?: VideoProviderKey) => {
    const targetVid = customVid || value.videoId;
    const targetProv = customProv || value.videoProvider;

    if (!targetVid || !targetVid.trim()) {
      setDurationNotice({
        type: "info",
        message: "يرجى إدخال رابط أو معرف الفيديو أولاً لحساب المدة تلقائياً.",
      });
      return;
    }

    try {
      setDetectingDuration(true);
      setDurationNotice(null);
      const result = await smartDetectVideoDuration(targetProv, targetVid, value.videoLibraryId);

      if (result.success && result.durationSeconds && result.durationSeconds > 0) {
        const totalSecs = result.durationSeconds;
        const m = Math.floor(totalSecs / 60);
        const s = totalSecs % 60;
        setDurationMins(m);
        setDurationSecs(s);

        onChange({
          ...value,
          videoId: targetVid,
          videoProvider: targetProv,
          durationSeconds: totalSecs,
        });

        setDurationNotice({
          type: "success",
          message: `تم حساب مدة الفيديو بنجاح (${result.source}): ${m} دقيقة و ${s} ثانية`,
        });
      } else {
        setDurationNotice({
          type: "error",
          message: result.error || "تعذر تحديد مدة الفيديو تلقائياً، يمكنك إدخالها يدوياً.",
        });
      }
    } catch {
      setDurationNotice({
        type: "error",
        message: "حدث خطأ غير متوقع أثناء الفحص الذكي لمحتوى الفيديو.",
      });
    } finally {
      setDetectingDuration(false);
    }
  };

  const updateDuration = (mins: number, secs: number) => {
    const total = Math.max(0, mins * 60 + secs);
    onChange({
      ...value,
      durationSeconds: total,
    });
  };

  const providers: {
    key: VideoProviderKey;
    label: string;
    description: string;
    icon: React.ReactNode;
    colorClass: string;
    badge?: string;
  }[] = [
    {
      key: "BUNNY_STREAM",
      label: "Bunny.net Stream",
      description: "بث سحابي مشفر وحماية عالية ضد التحميل",
      icon: <Film className="w-5 h-5 text-amber-500" />,
      colorClass: "border-amber-500 bg-amber-50/50 text-amber-900",
      badge: "مستحسن ⚡",
    },
    {
      key: "LOCAL_MEDIA",
      label: "مكتبة الوسائط المحلية",
      description: "فيديو مرفوع على المستودع المحلي السريع",
      icon: <FolderGit2 className="w-5 h-5 text-purple-600" />,
      colorClass: "border-purple-500 bg-purple-50/50 text-purple-900",
      badge: "محلي 📁",
    },
    {
      key: "YOUTUBE",
      label: "YouTube Video",
      description: "فيديو عام أو غير مدرج مستضاف على يوتيوب",
      icon: <Youtube className="w-5 h-5 text-rose-500" />,
      colorClass: "border-rose-500 bg-rose-50/50 text-rose-900",
    },
    {
      key: "VIMEO",
      label: "Vimeo Video",
      description: "فيديو بريميوم مستضاف على منشأة فيميو",
      icon: <PlayCircle className="w-5 h-5 text-sky-500" />,
      colorClass: "border-sky-500 bg-sky-50/50 text-sky-900",
    },
    {
      key: "DIRECT_URL",
      label: "Direct Video URL",
      description: "رابط فيديو مباشر (.mp4 / .m3u8 / CDN)",
      icon: <Link2 className="w-5 h-5 text-emerald-500" />,
      colorClass: "border-emerald-500 bg-emerald-50/50 text-emerald-900",
    },
  ];

  return (
    <div className="space-y-6 font-sans dir-rtl text-slate-900">
      
      {/* Provider Selector Cards */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-amber-600" />
            <span>مزود خدمة البث (Video Provider Architecture):</span>
          </label>
          <span className="text-[11px] font-medium text-slate-500">
            نمط الـ Strategy Pattern المتعدد المزودين
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {providers.map((p) => {
            const isSelected = value.videoProvider === p.key;
            return (
              <button
                key={p.key}
                type="button"
                disabled={disabled}
                onClick={() => {
                  onChange({
                    ...value,
                    videoProvider: p.key,
                  });
                }}
                className={`relative p-3.5 rounded-2xl border text-right transition-all duration-200 flex flex-col justify-between ${
                  isSelected
                    ? `${p.colorClass} shadow-md ring-2 ring-amber-500/30`
                    : "border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                }`}
              >
                {p.badge && (
                  <span className="absolute top-2 left-2 text-[9px] font-extrabold bg-amber-500 text-white px-2 py-0.5 rounded-full shadow-2xs">
                    {p.badge}
                  </span>
                )}

                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center">
                    {p.icon}
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-slate-900">{p.label}</h5>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">{p.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Provider Form Inputs */}
      <div className="bg-slate-50/90 border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
        
        {/* Dynamic Form Behavior for Bunny Stream */}
        {value.videoProvider === "BUNNY_STREAM" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/80 border border-amber-200/80 p-3.5 rounded-xl">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <div>
                  <h5 className="text-xs font-bold text-amber-950">متصفح وسائط Bunny Stream</h5>
                  <p className="text-[11px] text-amber-800">
                    يمكنك اختيار فيديو جاهز مباشرة من ممتلكات حساب Bunny عبر الوكيل الآمن
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => setIsBrowserOpen(true)}
                className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 flex-shrink-0"
              >
                <Film className="w-4 h-4" />
                <span>تصفح واختيار فيديو Bunny</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              {/* Library Selection Dropdown */}
              <div className="sm:col-span-5 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  رقم مكتبة البث (Library ID):
                </label>
                <div className="relative">
                  <select
                    disabled={disabled || loadingLibraries}
                    value={value.videoLibraryId || ""}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        videoLibraryId: e.target.value,
                      })
                    }
                    className="w-full text-xs font-bold px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none shadow-2xs"
                  >
                    {libraries.length === 0 ? (
                      <option value={value.videoLibraryId || ""}>
                        {value.videoLibraryId ? `مكتبة [${value.videoLibraryId}]` : "جاري فحص المكتبات..."}
                      </option>
                    ) : (
                      libraries.map((lib) => (
                        <option key={lib.id} value={lib.id}>
                          [{lib.id}] {lib.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Video GUID Input */}
              <div className="sm:col-span-7 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  معرف الفيديو (Bunny Video GUID):
                </label>
                <input
                  type="text"
                  disabled={disabled}
                  value={value.videoId || ""}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      videoId: e.target.value.trim(),
                    })
                  }
                  placeholder="مثال: 5a89f921-2a4e-4e89-9a21-998b12345678"
                  className="w-full text-xs font-mono pr-3 pl-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none shadow-2xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Form Behavior for Local Media Storage */}
        {(value.videoProvider === "LOCAL_MEDIA" || value.videoProvider === "LOCAL") && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-purple-50/90 border border-purple-200 p-3.5 rounded-xl">
              <div className="flex items-center gap-2.5">
                <FolderGit2 className="w-5 h-5 text-purple-600 flex-shrink-0" />
                <div>
                  <h5 className="text-xs font-bold text-purple-950">مستودع الوسائط الرقمية المحلية (Local File Storage)</h5>
                  <p className="text-[11px] text-purple-800">
                    يمكنك اختيار فيديو مرفوع سابقاً أو رفع فيديو جديد مباشرة إلى القرص المحلي السريع
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => setIsLocalMediaModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 flex-shrink-0"
              >
                <FolderGit2 className="w-4 h-4" />
                <span>تصفح المستودع المحلي واختيار فيديو</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                مسار أو رابط الفيديو المحلي (Local Video File Path / URL):
              </label>
              <input
                type="text"
                disabled={disabled}
                value={value.videoId || ""}
                onChange={(e) =>
                  onChange({
                    ...value,
                    videoId: e.target.value.trim(),
                  })
                }
                placeholder="/uploads/1722683921_course_lesson.mp4"
                className="w-full text-xs font-mono px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none shadow-2xs"
              />
              <span className="text-[10px] text-slate-400 font-mono block">
                يتم تخزين المقطع على القرص المحلي السريع مع تفعيل الحماية والعلامة المائية التكيفية لاسم الطالب.
              </span>
            </div>
          </div>
        )}

        {/* Dynamic Form Behavior for YouTube / Vimeo / Direct URL */}
        {value.videoProvider !== "BUNNY_STREAM" && value.videoProvider !== "LOCAL_MEDIA" && value.videoProvider !== "LOCAL" && (
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 block">
              {value.videoProvider === "YOUTUBE"
                ? "رابط أو معرف فيديو YouTube:"
                : value.videoProvider === "VIMEO"
                ? "رابط أو معرف فيديو Vimeo:"
                : "رابط البث المباشر (Direct Video URL .mp4 / .m3u8):"}
            </label>
            <input
              type="text"
              disabled={disabled}
              value={value.videoId || ""}
              onChange={(e) =>
                onChange({
                  ...value,
                  videoId: e.target.value.trim(),
                })
              }
              placeholder={
                value.videoProvider === "YOUTUBE"
                  ? "https://www.youtube.com/watch?v=dQw4w9WgXcQ أو dQw4w9WgXcQ"
                  : value.videoProvider === "VIMEO"
                  ? "https://vimeo.com/148751763 أو 148751763"
                  : "https://example.com/videos/lesson1.mp4"
              }
              className="w-full text-xs font-mono px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none shadow-2xs"
            />
          </div>
        )}

        {/* Validation Feedback Banner */}
        {validating && (
          <div className="text-xs text-amber-700 flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>جاري التحقق من صحة المصدر وأمان الرابط...</span>
          </div>
        )}

        {validationResult && !validating && (
          <div
            className={`text-xs px-3 py-2 rounded-xl border flex items-center justify-between ${
              validationResult.isValid
                ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                : "bg-rose-50 text-rose-900 border-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {validationResult.isValid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              )}
              <span>
                {validationResult.isValid
                  ? `مصدر فيديو صالح للمزود (${value.videoProvider}) | Extracted ID: ${validationResult.extractedId}`
                  : validationResult.error || "مصدر فيديو غير صالح"}
              </span>
            </div>
            {validationResult.isValid && (
              <span className="text-[10px] font-bold bg-emerald-200/60 text-emerald-900 px-2 py-0.5 rounded-full">
                Zero-Trust Checked
              </span>
            )}
          </div>
        )}

        {/* Duration Controls & Smart Duration Detection */}
        <div className="space-y-3 pt-3 border-t border-slate-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>مدة الفيديو الكلية (Video Duration):</span>
            </label>

            <button
              type="button"
              disabled={disabled || detectingDuration || !value.videoId}
              onClick={() => handleSmartDetectDuration()}
              className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-teal-600 hover:from-amber-600 hover:to-teal-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 self-start sm:self-auto"
            >
              {detectingDuration ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{detectingDuration ? "جاري الحساب الذكي..." : "حساب المدة تلقائياً 🪄"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center bg-white p-3 rounded-xl border border-slate-200">
            <div className="sm:col-span-8 flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="999"
                  disabled={disabled}
                  value={durationMins}
                  onChange={(e) => {
                    const m = Math.max(0, parseInt(e.target.value, 10) || 0);
                    setDurationMins(m);
                    updateDuration(m, durationSecs);
                  }}
                  className="w-16 text-xs text-center font-bold py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white outline-none"
                />
                <span className="text-xs font-medium text-slate-600">دقيقة</span>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="59"
                  disabled={disabled}
                  value={durationSecs}
                  onChange={(e) => {
                    const s = Math.min(59, Math.max(0, parseInt(e.target.value, 10) || 0));
                    setDurationSecs(s);
                    updateDuration(durationMins, s);
                  }}
                  className="w-16 text-xs text-center font-bold py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white outline-none"
                />
                <span className="text-xs font-medium text-slate-600">ثانية</span>
              </div>

              <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg">
                الإجمالي: {value.durationSeconds || 0} ثانية
              </span>
            </div>

            <div className="sm:col-span-4 text-[11px] text-slate-500 text-left dir-ltr">
              {value.durationSeconds ? `${Math.floor(value.durationSeconds / 60)}m ${value.durationSeconds % 60}s` : "0s"}
            </div>
          </div>

          {/* Smart Duration Notice Banner */}
          {durationNotice && (
            <div
              className={`text-xs p-3 rounded-xl border flex items-center justify-between transition-all ${
                durationNotice.type === "success"
                  ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                  : durationNotice.type === "error"
                  ? "bg-amber-50 text-amber-900 border-amber-200"
                  : "bg-blue-50 text-blue-900 border-blue-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{durationNotice.message}</span>
              </div>
              <span className="text-[10px] font-bold bg-white/80 px-2 py-0.5 rounded-md border border-slate-200">
                AI Duration Engine
              </span>
            </div>
          )}
        </div>

        {/* Live Preview Toggle & Drawer */}
        <div className="pt-2 border-t border-slate-200/80">
          <button
            type="button"
            onClick={() => setShowLivePreview(!showLivePreview)}
            className="text-xs font-bold text-slate-800 hover:text-amber-600 transition-colors flex items-center gap-2 mb-3"
          >
            <Eye className="w-4 h-4 text-amber-600" />
            <span>{showLivePreview ? "إخفاء شاشة المعاينة الحية" : "عرض شاشة المعاينة الحية"}</span>
          </button>

          {showLivePreview && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-100/80 p-2.5 rounded-xl border border-slate-200/80">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-amber-600" />
                  <span>المكون الموحد لمشغل الفيديو السحابي LMS (Unified Video Player)</span>
                </span>
                <span className="flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>معاينة حية ومباشرة للمشغل الموحد</span>
                </span>
              </div>

              <div className="max-w-2xl mx-auto overflow-hidden rounded-2xl border border-slate-300 shadow-lg bg-black">
                <SecureVideoPlayer
                  lessonTitle={lessonTitle}
                  videoId={value.videoId}
                  videoProvider={value.videoProvider}
                  videoLibraryId={value.videoLibraryId}
                  disablePreviewWatermark={false}
                />
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Bunny Stream Media Browser Modal */}
      <BunnyMediaBrowserModal
        isOpen={isBrowserOpen}
        onClose={() => setIsBrowserOpen(false)}
        initialLibraryId={value.videoLibraryId}
        onSelectVideo={(selected) => {
          onChange({
            videoProvider: "BUNNY_STREAM",
            videoId: selected.guid,
            videoLibraryId: selected.videoLibraryId,
            durationSeconds: selected.durationSeconds || value.durationSeconds,
          });
        }}
      />

      {/* Local Media Storage Picker Modal */}
      <MediaPickerModal
        isOpen={isLocalMediaModalOpen}
        onClose={() => setIsLocalMediaModalOpen(false)}
        allowedTypes={["VIDEO"]}
        title="مستودع الوسائط والأصول الرقمية المحلية"
        onSelect={(asset: MediaAsset) => {
          const videoPath = asset.url || asset.filename || asset.id;
          onChange({
            videoProvider: "LOCAL_MEDIA",
            videoId: videoPath,
            videoLibraryId: undefined,
            durationSeconds: asset.durationSeconds || value.durationSeconds,
          });
          setIsLocalMediaModalOpen(false);
        }}
      />
    </div>
  );
};
