import React, { useState, useEffect, useRef } from "react";
import {
  UploadCloud,
  Film,
  Play,
  Pause,
  XCircle,
  CheckCircle2,
  Loader2,
  Zap,
  Clock,
  HardDrive,
  Folder,
  Tag,
  Video,
  AlertTriangle,
  RefreshCw
} from "lucide-react";
import { useBunnyUploader } from "../../hooks/useBunnyUploader";
import { fetchBunnyLibraries, syncBunnyVideoToLibrary } from "../../pages/admin/views/lms/assets/assets.service";
import { BunnyLibraryItem } from "../../pages/admin/views/lms/assets/assets.types";
import { useUi } from "@client/context/UiContext";

interface BunnyDirectUploaderProps {
  onUploadComplete?: (asset: any) => void;
  defaultTags?: string;
}

export const BunnyDirectUploader: React.FC<BunnyDirectUploaderProps> = ({
  onUploadComplete,
  defaultTags = "",
}) => {
  const { toast } = useUi();
  const {
    isUploading,
    isPaused,
    progress,
    bytesUploaded,
    bytesTotal,
    speedMbps,
    etaSeconds,
    status,
    error,
    asset,
    videoId,
    libraryId,
    startUpload,
    pauseUpload,
    resumeUpload,
    cancelUpload,
    reset,
  } = useBunnyUploader();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoTitle, setVideoTitle] = useState("");
  const [tags, setTags] = useState(defaultTags);
  const [libraries, setLibraries] = useState<BunnyLibraryItem[]>([]);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string>("");
  const [loadingLibs, setLoadingLibs] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [isSyncingToDb, setIsSyncingToDb] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load available Bunny Stream Libraries
  useEffect(() => {
    let isMounted = true;
    async function loadLibs() {
      try {
        setLoadingLibs(true);
        const res = await fetchBunnyLibraries();
        const libs = res.libraries || [];
        if (isMounted && libs.length > 0) {
          setLibraries(libs);
          const defaultLib = libs.find((l) => l.isDefault) || libs[0];
          if (defaultLib) setSelectedLibraryId(String(defaultLib.id));
        }
      } catch (err) {
        console.warn("Failed to load Bunny libraries:", err);
      } finally {
        if (isMounted) setLoadingLibs(false);
      }
    }
    loadLibs();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleFileSelect = (file: File) => {
    const videoExtensions = ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt = videoExtensions.some((ext) => lowerName.endsWith(ext));
    if (!file.type.startsWith("video/") && !hasValidExt) {
      toast("يرجى اختيار ملف فيديو صالح (MP4, MOV, MKV, WebM, AVI)", "error");
      return;
    }
    setSelectedFile(file);
    if (!videoTitle) {
      const lastDotIndex = file.name.lastIndexOf('.');
      const cleanName = lastDotIndex !== -1 ? file.name.substring(0, lastDotIndex) : file.name;
      setVideoTitle(cleanName);
    }
  };

  const handleStartUploadSubmit = (e?: React.FormEvent | React.MouseEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!selectedFile) return;

    setSyncSuccess(false);
    startUpload(selectedFile, {
      title: videoTitle || selectedFile.name,
      tags,
      libraryId: selectedLibraryId,
    });
  };

  const handleSyncToLocalDb = async () => {
    if (!videoId) return;
    try {
      setIsSyncingToDb(true);
      const importedAsset = await syncBunnyVideoToLibrary({
        title: videoTitle || selectedFile?.name || "فيديو مرفوع حديثاً",
        guid: videoId,
        libraryId: libraryId || selectedLibraryId || "1001",
      });
      setSyncSuccess(true);
      if (onUploadComplete) {
        onUploadComplete(importedAsset);
      }
    } catch (err: any) {
      toast(err.message || "فشل استيراد الفيديو لقاعدة البيانات المحلية", "error");
    } finally {
      setIsSyncingToDb(false);
    }
  };

  useEffect(() => {
    if (status === "completed" && asset && onUploadComplete) {
      onUploadComplete(asset);
    }
  }, [status, asset, onUploadComplete]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 MB";
    const mb = bytes / (1024 * 1024);
    if (mb >= 1000) {
      return `${(mb / 1024).toFixed(2)} GB`;
    }
    return `${mb.toFixed(1)} MB`;
  };

  const formatEta = (seconds: number) => {
    if (!seconds || seconds <= 0 || !isFinite(seconds)) return "--:--";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* HEADER BANNER */}
      <div className="bg-gradient-to-r from-purple-900/90 via-indigo-900/90 to-slate-900 text-white rounded-2xl p-4 shadow-lg border border-purple-500/20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-purple-300 animate-pulse" />
          </div>
          <div>
            <h4 className="font-black text-sm text-white flex items-center gap-2">
              <span>الرفع المباشر السريع (TUS Resumable Protocol)</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/30 text-purple-200 border border-purple-400/30 font-bold">
                Bunny Stream VaaS
              </span>
            </h4>
            <p className="text-[11px] text-purple-200/80 mt-0.5">
              يتم نقل أجزاء الفيديو من متصفحك مباشرة إلى سيرفرات Bunny Edge بدون المرور بالسيرفر الرئيسي، مما يمنع انقطاع الرفع.
            </p>
          </div>
        </div>
      </div>

      {/* FILE SELECTION & FORM (IDLE OR ERROR) */}
      {(status === "idle" || status === "error") && (
        <div className="space-y-4">
          {/* DRAG AND DROP ZONE */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleFileSelect(e.dataTransfer.files[0]);
              }
            }}
            className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
              dragOver
                ? "border-purple-600 bg-purple-500/10 shadow-inner"
                : selectedFile
                ? "border-purple-500/50 bg-purple-50/5"
                : "border-slate-300 hover:border-purple-400 bg-slate-50/50"
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              className="hidden"
            />

            {selectedFile ? (
              <div className="flex items-center justify-center gap-3 py-2">
                <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-md">
                  <Film className="w-6 h-6" />
                </div>
                <div className="text-right">
                  <p className="font-bold text-xs text-slate-900 dark:text-white dir-ltr text-right truncate max-w-xs">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    الحجم: <span className="font-semibold">{formatBytes(selectedFile.size)}</span> | النوع: {selectedFile.type || "فيديو"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-4">
                <UploadCloud className="w-10 h-10 mx-auto text-purple-600 mb-2" />
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">اسحب واسقط ملف الفيديو هنا، أو انقر للاستعراض</p>
                <p className="text-[11px] text-slate-500 mt-1">يدعم الصيغ: MP4, MOV, MKV, WebM حتى حجم عدة جيجابايت</p>
              </div>
            )}
          </div>

          {/* METADATA FIELDS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-purple-600" />
                <span>عنوان الفيديو في المكتبة:</span>
              </label>
              <input
                type="text"
                required
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="أدخل عنواناً واضحاً للفيديو..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-purple-600" />
                <span>مكتبة Bunny المستهدفة:</span>
              </label>
              <select
                value={selectedLibraryId}
                onChange={(e) => setSelectedLibraryId(e.target.value)}
                disabled={loadingLibs}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold outline-none focus:border-purple-500"
              >
                {libraries.length > 0 ? (
                  libraries.map((lib) => (
                    <option key={lib.id} value={lib.id}>
                      {lib.name} (ID: {lib.id}) {lib.isDefault ? "★ الإفتراضية" : ""}
                    </option>
                  ))
                ) : (
                  <option value="">{loadingLibs ? "جاري جلب المكتبات..." : "المكتبة الرئيسية (Default Library)"}</option>
                )}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-purple-600" />
                <span>الكلمات المفتاحية (Tags):</span>
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="مثال: lesson, course, intro"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:border-purple-500"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleStartUploadSubmit}
              disabled={!selectedFile}
              className={`px-6 py-2.5 rounded-xl text-white font-bold text-xs shadow-lg transition-all flex items-center gap-2 ${
                selectedFile
                  ? "bg-purple-600 hover:bg-purple-700 cursor-pointer shadow-purple-500/20"
                  : "bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
              }`}
            >
              <UploadCloud className="w-4 h-4" />
              <span>بدء الرفع المباشر فوراً</span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE UPLOADING & PROGRESS MONITOR */}
      {(status === "initiating" || status === "uploading" || status === "paused" || status === "processing" || status === "completed") && (
        <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 space-y-4 shadow-xl">
          {/* TOP SUMMARY BAR */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
                {status === "processing" || status === "initiating" ? (
                  <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
                ) : status === "completed" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : (
                  <Film className="w-5 h-5" />
                )}
              </div>
              <div>
                <h5 className="font-bold text-xs text-white truncate max-w-xs">{videoTitle || selectedFile?.name}</h5>
                <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                  <span>الحجم الإجمالي: {formatBytes(bytesTotal || selectedFile?.size || 0)}</span>
                  <span>•</span>
                  <span>
                    المنقول: <strong className="text-purple-300">{formatBytes(bytesUploaded)}</strong>
                  </span>
                </p>
              </div>
            </div>

            {/* STATUS BADGE */}
            <div>
              {status === "initiating" && (
                <span className="px-3 py-1 bg-amber-500/20 text-amber-300 text-[11px] font-bold rounded-full border border-amber-500/30 flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>توليد التوقيع...</span>
                </span>
              )}
              {status === "uploading" && (
                <span className="px-3 py-1 bg-purple-500/20 text-purple-300 text-[11px] font-bold rounded-full border border-purple-500/30 flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-purple-400 animate-pulse" />
                  <span>جاري نقل الأجزاء (TUS)...</span>
                </span>
              )}
              {status === "paused" && (
                <span className="px-3 py-1 bg-slate-700 text-slate-300 text-[11px] font-bold rounded-full border border-slate-600 flex items-center gap-1.5">
                  <Pause className="w-3 h-3" />
                  <span>متوقف مؤقتاً</span>
                </span>
              )}
              {status === "processing" && (
                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-[11px] font-bold rounded-full border border-blue-500/30 flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>معالجة الترميز (Bunny Edge)...</span>
                </span>
              )}
              {status === "completed" && (
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 text-[11px] font-bold rounded-full border border-emerald-500/30 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>تم الرفع بنجاح</span>
                </span>
              )}
            </div>
          </div>

          {/* PROGRESS BAR & PERCENTAGE */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">نسبة تقدم النقل:</span>
              <span className="text-purple-400 font-mono text-sm">{progress}%</span>
            </div>
            <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  status === "completed"
                    ? "bg-emerald-500"
                    : status === "paused"
                    ? "bg-amber-500"
                    : "bg-gradient-to-r from-purple-600 via-indigo-500 to-purple-400"
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* SPEED & ETA METERS */}
          {status === "uploading" && (
            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex items-center gap-2">
                <Zap className="w-4 h-4 text-purple-400" />
                <div>
                  <div className="text-slate-400">سرعة الرفع:</div>
                  <div className="font-bold text-white font-mono">{speedMbps > 0 ? `${speedMbps} MB/s` : "حساب..."}</div>
                </div>
              </div>

              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-400" />
                <div>
                  <div className="text-slate-400">الوقت المتبقي:</div>
                  <div className="font-bold text-white font-mono">{formatEta(etaSeconds)}</div>
                </div>
              </div>

              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="text-slate-400">حجم الجزئية:</div>
                  <div className="font-bold text-white font-mono">5 MB (Chunk)</div>
                </div>
              </div>
            </div>
          )}

          {/* ACTION BUTTONS (PAUSE, RESUME, CANCEL, RESET) */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              {status === "uploading" && (
                <button
                  type="button"
                  onClick={pauseUpload}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>إيقاف مؤقت</span>
                </button>
              )}

              {status === "paused" && (
                <button
                  type="button"
                  onClick={resumeUpload}
                  className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>استئناف الرفع</span>
                </button>
              )}

              {(status === "uploading" || status === "paused" || status === "initiating") && (
                <button
                  type="button"
                  onClick={cancelUpload}
                  className="px-3.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs rounded-xl transition-all border border-rose-500/30 flex items-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>إلغاء</span>
                </button>
              )}
            </div>

            {status === "completed" && (
              <div className="flex items-center gap-2">
                {!syncSuccess ? (
                  <button
                    type="button"
                    onClick={handleSyncToLocalDb}
                    disabled={isSyncingToDb}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSyncingToDb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>استيراد لقاعدة البيانات المحلية (اختياري)</span>
                  </button>
                ) : (
                  <span className="px-3 py-1.5 bg-emerald-500/20 text-emerald-300 font-bold text-xs rounded-xl border border-emerald-500/30 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تم الاستيراد للمكتبة المحلية</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setSelectedFile(null);
                    setVideoTitle("");
                    setSyncSuccess(false);
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>رفع فيديو جديد</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
