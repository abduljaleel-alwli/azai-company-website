import React, { useState, useRef, useEffect } from "react";
import { 
  Upload, Plus, X, ShieldCheck, Folder, Layers, Film, 
  Music, FileText, Loader2, Zap, Lock
} from "lucide-react";
import { MediaAsset } from "../../pages/admin/views/lms/assets/assets.types";
import { uploadMediaFileResumable } from "../../pages/admin/views/lms/assets/assets.service";
import { BunnyDirectUploader } from "../lms/BunnyDirectUploader";
import { useUi } from "@client/context/UiContext";

export interface StagedUploadFile {
  id: string;
  file: File;
  previewUrl: string | null;
  title: string;
  tags: string;
  description: string;
  altText: string;
  folder: string;
  sizeFormatted: string;
  fileType: "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT" | "OTHER";
  progress?: number;
  speedText?: string;
  statusText?: string;
}

export interface DigitalAssetUploadCenterProps {
  onUploadComplete?: (asset?: MediaAsset) => void;
  defaultFolder?: string;
  defaultTags?: string;
  initialMode?: "local" | "bunny_direct";
  className?: string;
  allowedTypes?: ("IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT")[];
}

export const DigitalAssetUploadCenter: React.FC<DigitalAssetUploadCenterProps> = ({
  onUploadComplete,
  defaultFolder = "general",
  defaultTags = "",
  initialMode = "local",
  className = "",
  allowedTypes,
}) => {
  const { toast } = useUi();

  // Determine if Bunny direct video uploader is allowed
  const isBunnyDirectAllowed = !allowedTypes || allowedTypes.includes("VIDEO");

  const [uploadMode, setUploadMode] = useState<"local" | "bunny_direct">(
    isBunnyDirectAllowed ? initialMode : "local"
  );

  useEffect(() => {
    if (!isBunnyDirectAllowed && uploadMode === "bunny_direct") {
      setUploadMode("local");
    }
  }, [isBunnyDirectAllowed, uploadMode]);

  const [stagedFiles, setStagedFiles] = useState<StagedUploadFile[]>([]);
  const [uploadFolder, setUploadFolder] = useState<string>(defaultFolder);
  const [uploadTags, setUploadTags] = useState<string>(defaultTags);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const getAcceptAttribute = () => {
    if (!allowedTypes || allowedTypes.length === 0) return undefined;
    const acceptList: string[] = [];
    if (allowedTypes.includes("IMAGE")) acceptList.push("image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml");
    if (allowedTypes.includes("VIDEO")) acceptList.push("video/mp4", "video/webm", "video/ogg", "video/quicktime");
    if (allowedTypes.includes("AUDIO")) acceptList.push("audio/mpeg", "audio/wav", "audio/ogg");
    if (allowedTypes.includes("DOCUMENT")) acceptList.push(".pdf", ".doc", ".docx", ".xlsx", ".zip", ".txt", "application/pdf");
    return acceptList.join(",");
  };

  const formatBytes = (bytes?: number) => {
    if (!bytes || bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleAddFilesToStaging = (files: FileList | File[]) => {
    if (!files || files.length === 0) return;

    const newStaged: StagedUploadFile[] = [];
    const rejectedFiles: string[] = [];

    Array.from(files).forEach((file) => {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const isImg = file.type.startsWith("image/") || [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"].includes("." + ext);
      const isVid = file.type.startsWith("video/") || [".mp4", ".mov", ".webm", ".m4v", ".mkv", ".avi"].includes("." + ext);
      const isAud = file.type.startsWith("audio/") || [".mp3", ".wav", ".m4a", ".ogg"].includes("." + ext);
      const isDoc = file.type.includes("pdf") || file.type.includes("document") || [".pdf", ".docx", ".xlsx", ".zip", ".txt"].includes("." + ext);

      let fileType: "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT" | "OTHER" = "OTHER";
      if (isImg) fileType = "IMAGE";
      else if (isVid) fileType = "VIDEO";
      else if (isAud) fileType = "AUDIO";
      else if (isDoc) fileType = "DOCUMENT";

      // Security check against allowedTypes constraint
      if (allowedTypes && allowedTypes.length > 0) {
        if (!allowedTypes.includes(fileType as any)) {
          rejectedFiles.push(`${file.name} (${fileType})`);
          return;
        }
      }

      const cleanTitle = file.name.substring(0, file.name.lastIndexOf(".")) || file.name;
      const previewUrl = isImg ? URL.createObjectURL(file) : null;

      newStaged.push({
        id: `staged_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        file,
        previewUrl,
        title: cleanTitle.replace(/[-_]/g, " ").trim(),
        tags: uploadTags || "",
        description: "",
        altText: cleanTitle,
        folder: uploadFolder || "general",
        sizeFormatted: formatBytes(file.size),
        fileType,
      });
    });

    if (rejectedFiles.length > 0) {
      const allowedNames = allowedTypes ? allowedTypes.map(t => t === 'IMAGE' ? 'صور' : t === 'VIDEO' ? 'فيديو' : t === 'AUDIO' ? 'صوت' : 'مستندات').join(' / ') : '';
      toast(`تم حظر ${rejectedFiles.length} ملف(ات) غير مطابقة! هذا الحقل يتطلب: [${allowedNames}] فقط.`, "error");
    }

    if (newStaged.length > 0) {
      setStagedFiles((prev) => [...prev, ...newStaged]);
    }
  };

  const handleRemoveStagedFile = (id: string) => {
    setStagedFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleApplyGlobalToStaged = () => {
    setStagedFiles((prev) =>
      prev.map((item) => ({
        ...item,
        folder: uploadFolder,
        tags: uploadTags,
      }))
    );
  };

  const handleClearStagedFiles = () => {
    stagedFiles.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setStagedFiles([]);
  };

  const handleBatchUploadStagedFiles = async () => {
    if (stagedFiles.length === 0) return;
    try {
      setUploading(true);
      setUploadError(null);
      let lastUploadedAsset: MediaAsset | null = null;

      for (let i = 0; i < stagedFiles.length; i++) {
        const staged = stagedFiles[i];
        setStagedFiles((prev) =>
          prev.map((item) =>
            item.id === staged.id
              ? { ...item, progress: 0, statusText: "جاري التحضير وتهيئة الاتصال...", speedText: "0 MB/s" }
              : item
          )
        );

        try {
          const uploadedAsset = await uploadMediaFileResumable(
            staged.file,
            {
              title: staged.title.trim() || staged.file.name,
              tags: staged.tags.trim() || uploadTags,
              description: staged.description.trim(),
              altText: staged.altText.trim(),
              folder: staged.folder || uploadFolder || "general",
            },
            (percent, speedMbps, statusText) => {
              setStagedFiles((prev) =>
                prev.map((item) =>
                  item.id === staged.id
                    ? { ...item, progress: percent, speedText: speedMbps, statusText }
                    : item
                )
              );
            }
          );

          lastUploadedAsset = uploadedAsset;
          setStagedFiles((prev) =>
            prev.map((item) =>
              item.id === staged.id
                ? { ...item, progress: 100, statusText: "تم الرفع والفحص بنجاح ✓" }
                : item
            )
          );
        } catch (fileErr: any) {
          setStagedFiles((prev) =>
            prev.map((item) =>
              item.id === staged.id
                ? { ...item, statusText: `خطأ: ${fileErr.message || "فشل الرفع"}` }
                : item
            )
          );
        }
      }

      if (onUploadComplete && lastUploadedAsset) {
        onUploadComplete(lastUploadedAsset);
      } else if (onUploadComplete) {
        onUploadComplete();
      }
    } catch (err: any) {
      setUploadError(err.message || "حدث خطأ أثناء معالجة دُفعة الملفات");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={`space-y-5 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-2xs text-right dir-rtl ${className}`}>
      
      {/* Upload Mode Switcher Tabs */}
      <div className="grid grid-cols-2 p-1 bg-slate-100/80 rounded-2xl text-xs font-bold">
        <button
          type="button"
          onClick={() => setUploadMode("local")}
          className={`py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
            uploadMode === "local"
              ? "bg-purple-600 text-white shadow-sm font-extrabold"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>رفع محلي ذكي / مستندات (Resumable Chunked)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isBunnyDirectAllowed) {
              toast("رفع فيديو Bunny المباشر مخصص لملفات الفيديو فقط! الحقل الحالي يتطلب صوراً/مستندات.", "error");
              return;
            }
            setUploadMode("bunny_direct");
          }}
          className={`py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 transition-all ${
            !isBunnyDirectAllowed
              ? "opacity-50 cursor-not-allowed bg-slate-200 text-slate-500"
              : uploadMode === "bunny_direct"
              ? "bg-amber-500 text-white shadow-sm font-extrabold cursor-pointer"
              : "text-amber-800 hover:bg-amber-50 cursor-pointer"
          }`}
        >
          {!isBunnyDirectAllowed ? (
            <Lock className="w-4 h-4 text-slate-400" />
          ) : (
            <Zap className="w-4 h-4 fill-current text-white" />
          )}
          <span>
            {isBunnyDirectAllowed ? "رفع فيديو مباشر (Bunny TUS Stream)" : "رفع فيديو Bunny (مغلق للصور)"}
          </span>
        </button>
      </div>

      {/* Mode 1: Bunny Direct Video Uploader */}
      {uploadMode === "bunny_direct" && isBunnyDirectAllowed && (
        <div className="p-2">
          <BunnyDirectUploader
            defaultTags={uploadTags}
            onUploadComplete={(newAsset) => {
              if (onUploadComplete) {
                onUploadComplete(newAsset);
              }
            }}
          />
        </div>
      )}

      {/* Mode 2: Local Smart Resumable Multi-File Uploader with Staging Queue */}
      {uploadMode === "local" && (
        <div className="space-y-5">
          
          {/* Security Shield Banner */}
          <div className="p-3.5 bg-purple-50/80 rounded-2xl border border-purple-200/80 flex items-center gap-3 text-purple-950 text-xs">
            <ShieldCheck className="w-5 h-5 text-purple-600 shrink-0" />
            <div className="text-[11px] leading-tight">
              <p className="font-extrabold text-purple-950">فحص وتوثيق أمني ثنائي (Magic Bytes & Zero-Trust Verification)</p>
              <p className="text-purple-800 font-medium">
                تتم معالجة الملفات وتقسيمها إلى أجزاء (5MB Chunks) مع فحص البصمة الثنائية الحقيقية لكل ملف لمنع الثغرات والنصوص البرمجية الخبيثة.
              </p>
            </div>
          </div>

          {/* Dropzone Area */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files) handleAddFilesToStaging(e.dataTransfer.files);
            }}
            className={`border-2 border-dashed rounded-3xl p-6 text-center transition-all ${
              dragOver ? "border-purple-600 bg-purple-50" : "border-slate-300 bg-slate-50/50 hover:border-purple-400"
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Upload className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-800 mb-1">اسحب وأسقط الملفات هنا أو اضغط للاختيار</p>
            <p className="text-[10px] text-slate-500 mb-4 max-w-md mx-auto">
              {allowedTypes && allowedTypes.length > 0
                ? `الحقل مقيد حالياً برفع وسائط من نوع: [${allowedTypes.map(t => t === 'IMAGE' ? 'صور' : t === 'VIDEO' ? 'فيديو' : t === 'AUDIO' ? 'صوت' : 'مستندات').join(' / ')}]`
                : "يدعم رفع الملفات الضخمة حتى 1GB (صور، فيديوهات، مستندات PDF/ZIP، ومقاطع صوتية) مع خاصية الاستئناف عند انقطاع الاتصال"}
            </p>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>تحديد الملفات للرفع</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={getAcceptAttribute()}
              onChange={(e) => e.target.files && handleAddFilesToStaging(e.target.files)}
              className="hidden"
            />
          </div>

          {/* Global Batch Metadata Settings */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Folder className="w-4 h-4 text-purple-600" />
                <span>إعدادات المجلد والوسوم للدفعة:</span>
              </span>

              {stagedFiles.length > 0 && (
                <button
                  type="button"
                  onClick={handleApplyGlobalToStaged}
                  className="text-[11px] font-bold text-purple-700 hover:text-purple-900 underline cursor-pointer"
                >
                  تطبيق الإعدادات على كل القائمة
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">المجلد المستهدف:</label>
                <select
                  value={uploadFolder}
                  onChange={(e) => setUploadFolder(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-bold outline-none"
                >
                  <option value="general">عام (general)</option>
                  <option value="courses">الدورات (courses)</option>
                  <option value="products">المنتجات (products)</option>
                  <option value="settings">الإعدادات (settings)</option>
                  <option value="documents">الوثائق والمستندات (documents)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">الكلمات المفتاحية (Tags):</label>
                <input
                  type="text"
                  value={uploadTags}
                  onChange={(e) => setUploadTags(e.target.value)}
                  placeholder="مثال: course_video, pdf, banner"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-medium outline-none"
                />
              </div>
            </div>
          </div>

          {/* STAGING QUEUE LIST */}
          {stagedFiles.length > 0 && (
            <div className="space-y-3 border-t border-slate-200/80 pt-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-purple-600" />
                  <span>قائمة الملفات الجاهزة للرفع والمعالجة ({stagedFiles.length}):</span>
                </h4>
                <button
                  type="button"
                  onClick={handleClearStagedFiles}
                  disabled={uploading}
                  className="text-[11px] text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                >
                  مسح القائمة
                </button>
              </div>

              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {stagedFiles.map((stagedItem) => (
                  <div key={stagedItem.id} className="p-3 bg-white border border-slate-200 rounded-2xl space-y-2 shadow-2xs">
                    <div className="flex items-center gap-3">
                      {stagedItem.previewUrl ? (
                        <img src={stagedItem.previewUrl} alt="" className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center shrink-0 text-purple-600">
                          {stagedItem.fileType === "VIDEO" ? <Film className="w-5 h-5" /> : stagedItem.fileType === "AUDIO" ? <Music className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                        </div>
                      )}

                      <div className="flex-grow min-w-0">
                        <input
                          type="text"
                          value={stagedItem.title}
                          disabled={uploading}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStagedFiles((prev) =>
                              prev.map((item) => (item.id === stagedItem.id ? { ...item, title: val } : item))
                            );
                          }}
                          className="w-full text-xs font-bold text-slate-900 bg-transparent border-b border-dashed border-slate-300 focus:border-purple-600 outline-none pb-0.5"
                        />
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1 font-mono">
                          <span>{stagedItem.sizeFormatted}</span>
                          <span>•</span>
                          <span className="bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-sans font-bold">{stagedItem.folder}</span>
                          {stagedItem.speedText && (
                            <>
                              <span>•</span>
                              <span className="text-purple-700 font-bold">{stagedItem.speedText}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => handleRemoveStagedFile(stagedItem.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Progress bar if uploading */}
                    {stagedItem.progress !== undefined && (
                      <div className="space-y-1 pt-1 border-t border-slate-100">
                        <div className="flex justify-between text-[10px] font-bold">
                          <span className="text-slate-600">{stagedItem.statusText || "جاري الرفع..."}</span>
                          <span className="text-purple-700 font-mono">{stagedItem.progress}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-600 to-indigo-600 transition-all duration-200"
                            style={{ width: `${stagedItem.progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Batch Upload Submit Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleBatchUploadStagedFiles}
                  disabled={uploading}
                  className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري رفع الدُفعة عبر القناة المجزأة وتوثيق الأصول...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>بدء رفع ومعالجة ({stagedFiles.length}) ملف بأعلى أمان</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {uploadError && (
            <p className="text-xs text-rose-600 font-bold bg-rose-50 p-3 rounded-xl border border-rose-200">
              {uploadError}
            </p>
          )}
        </div>
      )}

    </div>
  );
};
