import React, { useState, useEffect } from "react";
import { 
  X, Upload, Search, Image as ImageIcon, Video, FileText, Music, 
  Check, Sparkles, FolderGit2, Film, Clock, AlertTriangle, Loader2, Lock
} from "lucide-react";
import { MediaAsset, FileTypeCategory, BunnyLibraryItem, BunnyVideoItem } from "../../pages/admin/views/lms/assets/assets.types";
import { 
  fetchMediaAssets, fetchBunnyLibraries, fetchBunnyVideos, syncBunnyVideoToLibrary 
} from "../../pages/admin/views/lms/assets/assets.service";
import { DigitalAssetUploadCenter } from "./DigitalAssetUploadCenter";
import { VideoThumbnail } from "./VideoThumbnail";
import { useUi } from "@client/context/UiContext";
import { Portal } from "../Portal";

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
  allowedTypes?: ("IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT")[];
  defaultTab?: "library" | "bunny" | "upload";
  title?: string;
  initialLibraryId?: string;
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  allowedTypes,
  defaultTab = "library",
  title = "مستودع الأصول الرقمية والميديا الشاملة",
  initialLibraryId,
}) => {
  const { toast } = useUi();

  // Smart restriction flags
  const isBunnyAllowed = !allowedTypes || allowedTypes.includes("VIDEO");
  const isImageOnly = Boolean(allowedTypes && allowedTypes.length > 0 && !allowedTypes.includes("VIDEO") && allowedTypes.includes("IMAGE"));
  const isVideoOnly = Boolean(allowedTypes && allowedTypes.length > 0 && !allowedTypes.includes("IMAGE") && allowedTypes.includes("VIDEO"));

  const [activeTab, setActiveTab] = useState<"library" | "bunny" | "upload">(
    !isBunnyAllowed && defaultTab === "bunny" ? "library" : defaultTab
  );
  
  // Platform Library State
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedType, setSelectedType] = useState<FileTypeCategory>(
    isImageOnly ? "IMAGE" : isVideoOnly ? "VIDEO" : "ALL"
  );
  const [selectedFolder, setSelectedFolder] = useState<string>("ALL");
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null);

  // Bunny VaaS Tab State
  const [libraries, setLibraries] = useState<BunnyLibraryItem[]>([]);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string>(initialLibraryId || "");
  const [loadingLibraries, setLoadingLibraries] = useState(false);
  const [videos, setVideos] = useState<BunnyVideoItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [bunnyError, setBunnyError] = useState<string | null>(null);
  const [syncingGuid, setSyncingGuid] = useState<string | null>(null);

  // Bunny pagination & search
  const [page, setPage] = useState<number>(1);
  const [perPage] = useState<number>(12);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [bunnySearch, setBunnySearch] = useState<string>("");
  const [debouncedBunnySearch, setDebouncedBunnySearch] = useState<string>("");

  const formatBytes = (bytes?: number) => {
    if (!bytes || bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Debounce search input for Bunny tab
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedBunnySearch(bunnySearch);
      setPage(1);
    }, 400);
    return () => clearTimeout(handler);
  }, [bunnySearch]);

  // Sync tab & type filters with props when opened
  useEffect(() => {
    if (isOpen) {
      const initialTab = (!isBunnyAllowed && defaultTab === "bunny") ? "library" : defaultTab;
      setActiveTab(initialTab);
      setSelectedAsset(null);
      if (isImageOnly) setSelectedType("IMAGE");
      else if (isVideoOnly) setSelectedType("VIDEO");
      else setSelectedType("ALL");

      if (initialLibraryId) {
        setSelectedLibraryId(initialLibraryId);
      }
      loadLibrary();
      if (isBunnyAllowed) {
        loadBunnyLibraries();
      }
    }
  }, [isOpen, defaultTab, initialLibraryId, isBunnyAllowed, isImageOnly, isVideoOnly]);

  // Guard tab if Bunny tab becomes forbidden
  useEffect(() => {
    if (!isBunnyAllowed && activeTab === "bunny") {
      setActiveTab("library");
      toast("مكتبة Bunny Stream VaaS مخصصة للفيديو فقط! تم توجيهك إلى أصول المنصة المحلية.", "error");
    }
  }, [isBunnyAllowed, activeTab]);

  useEffect(() => {
    if (isOpen && activeTab === "library") {
      loadLibrary();
    }
  }, [isOpen, activeTab, selectedType, selectedFolder]);

  useEffect(() => {
    if (isOpen && activeTab === "bunny" && selectedLibraryId && isBunnyAllowed) {
      loadBunnyVideos(selectedLibraryId, page, perPage, debouncedBunnySearch);
    }
  }, [isOpen, activeTab, selectedLibraryId, page, perPage, debouncedBunnySearch, isBunnyAllowed]);

  const loadLibrary = async () => {
    try {
      setLoading(true);
      const res = await fetchMediaAssets({
        search: searchTerm,
        fileType: selectedType,
        folder: selectedFolder,
        limit: 80,
      });
      setAssets(res.assets || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadBunnyLibraries = async () => {
    if (!isBunnyAllowed) return;
    try {
      setLoadingLibraries(true);
      setBunnyError(null);
      const res = await fetchBunnyLibraries();
      if (res.error) {
        setBunnyError(res.error);
        setLibraries([]);
        return;
      }
      const libs = res.libraries || [];
      setLibraries(libs);

      if (libs.length > 0) {
        const matchedInitial = initialLibraryId
          ? libs.find((l) => String(l.id || l.Id) === String(initialLibraryId))
          : null;
        const matchedCurrent = selectedLibraryId
          ? libs.find((l) => String(l.id || l.Id) === String(selectedLibraryId))
          : null;
        const defaultLib = libs.find((l) => l.isDefault) || libs[0];

        const targetLib = matchedInitial || matchedCurrent || defaultLib;
        const targetId = String(targetLib.id || targetLib.Id);
        setSelectedLibraryId(targetId);
      }
    } catch (err: any) {
      console.error("Failed to load Bunny libraries:", err);
      setBunnyError(err?.message || "فشل في اتصال وكيل Bunny VaaS.");
    } finally {
      setLoadingLibraries(false);
    }
  };

  const loadBunnyVideos = async (libId: string, pageNum: number, limit: number, search: string) => {
    if (!isBunnyAllowed) return;
    try {
      setLoadingVideos(true);
      setBunnyError(null);
      const res = await fetchBunnyVideos(libId);
      if (res.error) {
        setBunnyError(res.error);
        setVideos([]);
        setTotalItems(0);
        setTotalPages(1);
        return;
      }
      let list = res.videos || [];
      if (search) {
        const q = search.toLowerCase();
        list = list.filter((v: any) => (v.title || "").toLowerCase().includes(q) || (v.guid || "").toLowerCase().includes(q));
      }
      setVideos(list);
      setTotalItems(list.length);
      setTotalPages(Math.ceil(list.length / limit) || 1);
    } catch (err: any) {
      console.error("Failed to load Bunny videos:", err);
      setBunnyError(err?.message || "حدث خطأ أثناء تحميل فيديوهات المكتبة السحابية.");
      setVideos([]);
    } finally {
      setLoadingVideos(false);
    }
  };

  // Zero-Trust Asset Selection Handler
  const handleSelectAsset = (asset: MediaAsset) => {
    if (allowedTypes && allowedTypes.length > 0) {
      if (!allowedTypes.includes(asset.fileType as any)) {
        toast(`عذراً! لا يمكن اختيار هذا الأصل (${asset.fileType}) لأن الحقل يتطلب: [${allowedTypes.join(", ")}] فقط.`, "error");
        return;
      }
    }
    setSelectedAsset(asset);
  };

  // --- STAGING QUEUE HANDLERS FOR CENTRAL UPLOAD CENTER ---
  const handleSelectBunnyVideo = async (vid: BunnyVideoItem) => {
    if (!isBunnyAllowed) {
      toast("مكتبة Bunny مخصصة للفيديوهات فقط! الحقل الحالي يتطلب صوراً.", "error");
      return;
    }

    try {
      setSyncingGuid(vid.guid);
      const asset: MediaAsset = await syncBunnyVideoToLibrary({
        title: vid.title,
        guid: vid.guid,
        libraryId: selectedLibraryId,
        durationSeconds: vid.durationSeconds || vid.length || 0,
        resolution: `${vid.width || 1920}x${vid.height || 1080}`,
        thumbnailUrl: vid.thumbnailUrl,
      });

      handleSelectAsset(asset);
    } catch (err) {
      console.error("Failed to sync video asset:", err);
      const fallbackAsset: MediaAsset = {
        id: `bunny_${vid.guid}`,
        title: vid.title,
        fileType: "VIDEO",
        fileSize: 0,
        providerKey: "BUNNY_STREAM",
        externalMediaId: vid.guid,
        libraryId: selectedLibraryId,
        durationSeconds: vid.durationSeconds || vid.length || 0,
        resolution: "1080p",
        thumbnailUrl: vid.thumbnailUrl,
        playbackUrl: `https://iframe.mediadelivery.net/embed/${selectedLibraryId}/${vid.guid}`,
        url: `https://iframe.mediadelivery.net/embed/${selectedLibraryId}/${vid.guid}`,
        folder: "bunny_videos",
        status: "READY",
        createdAt: new Date().toISOString(),
      };
      handleSelectAsset(fallbackAsset);
    } finally {
      setSyncingGuid(null);
    }
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return "00:00";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const pad = (n: number) => String(n).padStart(2, "0");
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  };

  if (!isOpen) return null;

  const filteredAssets = assets.filter(asset => {
    // 1. Strict allowedTypes check
    if (allowedTypes && allowedTypes.length > 0) {
      if (!allowedTypes.includes(asset.fileType as any)) return false;
    }
    // 2. SelectedType check if not ALL
    if (selectedType !== "ALL" && asset.fileType !== selectedType) {
      return false;
    }
    // 3. Search query check
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const name = (asset.title || asset.filename || "").toLowerCase();
      return name.includes(q) || (asset.tags || "").toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <Portal>
      <div className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 dir-rtl font-sans text-slate-900">
      <div className="bg-white rounded-3xl w-full max-w-5xl h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Top Accent line */}
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-purple-600 to-indigo-600" />

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center shadow-xs">
              <FolderGit2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-base">{title}</h3>
                
                {/* Dynamic Smart Mode Badge */}
                {isImageOnly ? (
                  <span className="text-[10px] font-black text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1 shadow-2xs">
                    <ImageIcon className="w-3 h-3 text-emerald-600" />
                    <span>نمط مقيد: صور فقط</span>
                  </span>
                ) : isVideoOnly ? (
                  <span className="text-[10px] font-black text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-300 flex items-center gap-1 shadow-2xs">
                    <Video className="w-3 h-3 text-amber-600" />
                    <span>نمط مقيد: فيديو فقط</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-extrabold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-600" />
                    <span>Central Asset Repository</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                تصفح واختر من بين أصول المنصة المحلية أو مكتبات Bunny Stream السحابية المشفرة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            className="p-2 hover:bg-slate-200/60 rounded-xl text-slate-400 hover:text-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector & Search Toolbar */}
        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setActiveTab("library");
              }}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "library" ? "bg-white text-purple-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FolderGit2 className="w-4 h-4" />
              <span>أصول المنصة ({filteredAssets.length})</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isBunnyAllowed) {
                  toast("مكتبة Bunny Stream VaaS مخصصة للفيديو فقط! الحقل الحالي يطلب صوراً فقط وتم حظر الوصول للفيديوهات.", "error");
                  return;
                }
                setActiveTab("bunny");
              }}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
                !isBunnyAllowed
                  ? "opacity-50 cursor-not-allowed bg-slate-200 text-slate-500"
                  : activeTab === "bunny"
                  ? "bg-amber-500 text-white shadow-xs font-black cursor-pointer"
                  : "text-amber-700 hover:bg-amber-50 cursor-pointer"
              }`}
            >
              {!isBunnyAllowed ? (
                <Lock className="w-4 h-4 text-slate-400" />
              ) : (
                <Film className="w-4 h-4" />
              )}
              <span>{isBunnyAllowed ? "Bunny Stream VaaS" : "Bunny Stream (مغلق للصور)"}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setActiveTab("upload");
              }}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "upload" ? "bg-purple-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>رفع جديد</span>
            </button>
          </div>

          {/* Contextual Toolbar Controls */}
          {activeTab === "library" && (
            <div className="flex items-center gap-2 flex-grow max-w-md">
              <div className="relative flex-grow">
                <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="بحث في الأصول المتاحة..."
                  className="w-full text-xs pr-9 pl-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <select
                value={selectedType}
                onChange={e => setSelectedType(e.target.value as FileTypeCategory)}
                disabled={isImageOnly || isVideoOnly}
                className={`text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 outline-none font-bold ${
                  isImageOnly || isVideoOnly ? "opacity-80 cursor-not-allowed text-purple-900 bg-purple-50 border-purple-200" : "text-slate-700"
                }`}
              >
                {(!allowedTypes || allowedTypes.length > 1) && <option value="ALL">الكل</option>}
                {(!allowedTypes || allowedTypes.includes("IMAGE")) && <option value="IMAGE">الصور</option>}
                {(!allowedTypes || allowedTypes.includes("VIDEO")) && <option value="VIDEO">الفيديو</option>}
                {(!allowedTypes || allowedTypes.includes("AUDIO")) && <option value="AUDIO">الصوت</option>}
                {(!allowedTypes || allowedTypes.includes("DOCUMENT")) && <option value="DOCUMENT">المستندات</option>}
              </select>
            </div>
          )}

          {activeTab === "bunny" && isBunnyAllowed && (
            <div className="flex items-center gap-3 flex-grow max-w-lg justify-end">
              <div className="flex items-center gap-2 min-w-[220px]">
                <label className="text-xs font-bold text-slate-600 shrink-0">المكتبة:</label>
                <select
                  value={selectedLibraryId}
                  onChange={(e) => {
                    setSelectedLibraryId(e.target.value);
                    setPage(1);
                  }}
                  disabled={loadingLibraries || libraries.length === 0}
                  className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                >
                  {libraries.length === 0 ? (
                    <option value="">جاري التحميل...</option>
                  ) : (
                    libraries.map((lib) => {
                      const libId = String(lib.id || lib.Id);
                      const isDef = Boolean(lib.isDefault);
                      const libName = lib.name || lib.Name || `مكتبة (${libId})`;
                      return (
                        <option key={libId} value={libId}>
                          {isDef ? `★ ${libName} (رئيسية - ID: ${libId})` : `${libName} (ID: ${libId})`}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div className="relative flex-grow">
                <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={bunnySearch}
                  onChange={(e) => setBunnySearch(e.target.value)}
                  placeholder="بحث بـ GUID أو عنوان الفيديو..."
                  className="w-full text-xs pr-9 pl-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-grow overflow-y-auto p-5 bg-slate-50/50">
          
          {/* TAB 1: Platform Assets */}
          {activeTab === "library" && (
            loading ? (
              <div className="h-full flex flex-col items-center justify-center text-purple-600 space-y-2">
                <Loader2 className="w-8 h-8 animate-spin" />
                <p className="text-xs font-bold text-slate-500">جاري تحميل الأصول الرقمية...</p>
              </div>
            ) : filteredAssets.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 py-12">
                <FolderGit2 className="w-12 h-12 mb-2 text-slate-300" />
                <p className="text-sm font-bold">لا توجد أصول مطابقة في المكتبة حالياً</p>
                {allowedTypes && allowedTypes.length > 0 && (
                  <p className="text-xs text-purple-600 font-medium mt-1">
                    (تنبيه: تم تفعيل تصفية نوع الوسائط إلى: {allowedTypes.join(", ")})
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {filteredAssets.map(asset => {
                  const isSelected = Boolean(
                    (selectedAsset?.id && asset.id && selectedAsset.id === asset.id) ||
                    (selectedAsset?.externalMediaId && asset.externalMediaId && selectedAsset.externalMediaId === asset.externalMediaId)
                  );
                  const isImage = asset.fileType === "IMAGE" && (asset.url || asset.thumbnailUrl);
                  const isVideo = asset.fileType === "VIDEO";
                  const isDoc = asset.fileType === "DOCUMENT";
                  const isAudio = asset.fileType === "AUDIO";

                  return (
                    <div
                      key={asset.id}
                      onClick={() => handleSelectAsset(asset)}
                      className={`group relative bg-white rounded-2xl border-2 p-2 cursor-pointer transition-all flex flex-col items-center text-center ${
                        isSelected
                          ? "border-purple-600 ring-2 ring-purple-500/20 shadow-md"
                          : "border-slate-200/80 hover:border-purple-300 shadow-2xs"
                      }`}
                    >
                      {isSelected && (
                        <div className="absolute top-2 left-2 z-10 w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-xs">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}

                      <div className="w-full h-28 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center mb-2 relative">
                        {isImage ? (
                          <img
                            src={asset.url || asset.thumbnailUrl!}
                            alt={asset.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : isVideo ? (
                          <VideoThumbnail
                            src={asset.thumbnailUrl || asset.url}
                            videoId={asset.externalMediaId}
                            libraryId={asset.libraryId}
                            providerKey={asset.providerKey}
                            title={asset.title}
                            durationSeconds={asset.durationSeconds}
                            showDuration
                            className="w-full h-full"
                          />
                        ) : isAudio ? (
                          <div className="flex flex-col items-center justify-center text-amber-600">
                            <Music className="w-8 h-8 mb-1" />
                            <span className="text-[9px] font-extrabold uppercase bg-amber-100 px-1.5 py-0.5 rounded text-amber-800">Audio</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center text-sky-600">
                            <FileText className="w-8 h-8 mb-1" />
                            <span className="text-[9px] font-extrabold uppercase bg-sky-100 px-1.5 py-0.5 rounded text-sky-800">Doc</span>
                          </div>
                        )}
                      </div>

                      <div className="w-full truncate px-1 text-right">
                        <p className="text-xs font-bold text-slate-800 truncate">{asset.title}</p>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {asset.durationSeconds ? formatDuration(asset.durationSeconds) : asset.fileSize ? `${(asset.fileSize / 1024).toFixed(0)} KB` : asset.fileType}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* TAB 2: Bunny Stream VaaS Cloud Library */}
          {activeTab === "bunny" && isBunnyAllowed && (
            bunnyError ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                  <span>{bunnyError}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    loadBunnyVideos(selectedLibraryId, page, perPage, debouncedBunnySearch);
                  }}
                  className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-bold"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : loadingVideos ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs animate-pulse space-y-3">
                    <div className="w-full aspect-video bg-slate-200 rounded-xl" />
                    <div className="h-4 bg-slate-200 rounded w-3/4" />
                    <div className="h-3 bg-slate-200 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : videos.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center my-6 bg-white rounded-3xl border border-dashed border-slate-300">
                <Film className="w-12 h-12 text-slate-300 mb-2" />
                <h4 className="text-base font-bold text-slate-800">لا توجد فيديوهات في هذه المكتبة</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  تأكد من اختيار المكتبة المناسبة أو رفع فيديوهات في حساب Bunny.net
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {videos.map((vid) => {
                  const isSelected = Boolean(
                    (selectedAsset?.externalMediaId && selectedAsset.externalMediaId === vid.guid) ||
                    (selectedAsset?.id && selectedAsset.id === `bunny_${vid.guid}`)
                  );
                  const isSyncing = syncingGuid === vid.guid;

                  return (
                    <div
                      key={vid.guid}
                      onClick={() => handleSelectBunnyVideo(vid)}
                      className={`bg-white rounded-2xl border-2 hover:shadow-lg transition-all duration-200 flex flex-col overflow-hidden cursor-pointer group ${
                        isSelected ? "border-amber-500 ring-2 ring-amber-500/20" : "border-slate-200/90 hover:border-amber-400/80"
                      }`}
                    >
                      <div className="relative aspect-video bg-slate-900 overflow-hidden">
                        <VideoThumbnail
                          src={vid.thumbnailUrl}
                          videoId={vid.guid}
                          libraryId={selectedLibraryId}
                          provider="BUNNY_STREAM"
                          title={vid.title}
                          hoverPreview
                          className="w-full h-full"
                        />

                        <div className="absolute bottom-2 left-2 z-10 bg-slate-950/80 text-white px-2 py-0.5 rounded-md text-[10px] font-mono flex items-center gap-1 border border-white/20">
                          <Clock className="w-3 h-3 text-amber-400" />
                          <span>{formatDuration(vid.durationSeconds || vid.length || 0)}</span>
                        </div>

                        {isSelected && (
                          <div className="absolute top-2 left-2 z-10 w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                        <div>
                          <h4 className="font-bold text-xs text-slate-900 line-clamp-2 leading-snug group-hover:text-amber-700 transition-colors">
                            {vid.title}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-400 block mt-1 truncate" title={vid.guid}>
                            GUID: {vid.guid}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isSyncing}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 ${
                            isSelected
                              ? "bg-amber-500 text-white"
                              : "bg-slate-100 hover:bg-amber-500 hover:text-white text-slate-700"
                          }`}
                        >
                          {isSyncing ? (
                            <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                          <span>{isSelected ? "تم اختيار هذا الفيديو" : "تحديد الفيديو"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* TAB 3: Central Digital Assets Upload Center */}
          {activeTab === "upload" && (
            <DigitalAssetUploadCenter
              allowedTypes={allowedTypes}
              onUploadComplete={(newAsset) => {
                loadLibrary();
                if (newAsset) {
                  handleSelectAsset(newAsset);
                  setActiveTab("library");
                }
              }}
            />
          )}

        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between">
          <div className="text-xs text-slate-600 font-medium">
            {selectedAsset ? (
              <span className="text-purple-800 font-bold flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>المحدد حالياً: </span>
                <span className="bg-purple-50 text-purple-700 px-2.5 py-1 rounded-lg border border-purple-200 font-mono">
                  {selectedAsset.title} ({selectedAsset.providerKey || selectedAsset.fileType})
                </span>
              </span>
            ) : (
              <span>
                {allowedTypes && allowedTypes.length > 0
                  ? `يرجى اختيار أصل مطابق لنوع: [${allowedTypes.join(", ")}]`
                  : "يرجى انقر على أي أصل رقمي أو فيديو لتحديده"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={!selectedAsset}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (selectedAsset) {
                  if (allowedTypes && allowedTypes.length > 0 && !allowedTypes.includes(selectedAsset.fileType as any)) {
                    toast(`خطأ أمني: الملف المحدد (${selectedAsset.fileType}) غير مطابقة لنوع الوسائط المطلوبة (${allowedTypes.join(", ")})!`, "error");
                    return;
                  }
                  onSelect(selectedAsset);
                  onClose();
                }
              }}
              className={`px-6 py-2 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 ${
                selectedAsset
                  ? "bg-purple-600 hover:bg-purple-700 cursor-pointer"
                  : "bg-slate-300 cursor-not-allowed"
              }`}
            >
              <Check className="w-4 h-4" />
              <span>تأكيد واستيراد الأصل</span>
            </button>
          </div>
        </div>

      </div>
    </div>
    </Portal>
  );
};

