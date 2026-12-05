import React, { useState, useEffect } from "react";
import { 
  Zap, RefreshCw, CheckCircle2, AlertTriangle, Search, 
  Video, Play, Loader2, X, Eye, Check, Copy, Code, Info, UploadCloud,
  Grid, List, Filter, Server, HardDrive, BarChart2, ShieldCheck, Clock,
  ChevronRight, ChevronLeft
} from "lucide-react";
import { MediaAsset, BunnyLibraryItem, BunnyVideoItem, BunnyLibraryStats } from "./assets.types";
import { 
  fetchMediaAssets, useBunnyLibraries, useBunnyVideos, 
  fetchBunnyLibraryStats, syncBunnyVideoToLibrary 
} from "./assets.service";
import useSWR from "swr";
import { BunnyDirectUploader } from "../../../../../components/lms/BunnyDirectUploader";
import { VideoThumbnail } from "../../../../../components/media/VideoThumbnail";
import { Portal } from "../../../../../components/Portal";
import { fetchApi } from "@client/services/api";

export const BunnyStreamAssetsView: React.FC = () => {
  // Local synced assets list (for checking if a video is already synced to platform)
  const [platformAssets, setPlatformAssets] = useState<MediaAsset[]>([]);

  // Bunny Libraries (SWR with Automatic Caching & Deduplication)
  const { libraries: bunnyLibraries, isLoading: loadingLibraries, error: librariesError, mutate: mutateLibraries } = useBunnyLibraries();
  const [selectedBunnyLibraryId, setSelectedBunnyLibraryId] = useState<string | number>("");

  // Select first library once loaded
  useEffect(() => {
    if (bunnyLibraries.length > 0 && !selectedBunnyLibraryId) {
      setSelectedBunnyLibraryId(bunnyLibraries[0].Id || bunnyLibraries[0].id);
    }
  }, [bunnyLibraries, selectedBunnyLibraryId]);

  // Server-Side Search, Pagination & Sort Controls
  const [bunnySearchTerm, setBunnySearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [bunnySyncFilter, setBunnySyncFilter] = useState<"ALL" | "SYNCED" | "NOT_SYNCED">("ALL");
  const [bunnySortBy, setBunnySortBy] = useState<"NEWEST" | "DURATION" | "TITLE">("NEWEST");
  const [bunnyViewMode, setBunnyViewMode] = useState<"grid" | "list">("grid");

  // Debounce search input -> resets pagination to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(bunnySearchTerm.trim());
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [bunnySearchTerm]);

  // Map UI sort options to server-side orderBy field
  const mapSortToOrderBy = (sort: "NEWEST" | "DURATION" | "TITLE") => {
    if (sort === "DURATION") return "length";
    if (sort === "TITLE") return "title";
    return "dateUploaded";
  };

  // Bunny Stream Videos (SWR Hook with Server-Side Search & Pagination)
  const {
    videos: rawBunnyVideos,
    pagination,
    isLoading: loadingVideos,
    isValidating: validatingVideos,
    error: videosError,
    mutate: revalidateVideos,
  } = useBunnyVideos(selectedBunnyLibraryId, {
    page: currentPage,
    perPage: 12,
    search: debouncedSearch,
    orderBy: mapSortToOrderBy(bunnySortBy),
  });

  // Library Stats (SWR with Automatic Caching & Deduplication)
  const { data: bunnyStats, mutate: revalidateStats } = useSWR(
    selectedBunnyLibraryId ? `/api/admin/domain/lms/vaas/bunny/libraries/${selectedBunnyLibraryId}/stats` : null,
    async (url: string) => {
      try {
        return await fetchApi(url.replace(/^\/api/, ""), { _skipCache: true });
      } catch {
        return null;
      }
    },
    { dedupingInterval: 5000, revalidateOnFocus: false }
  );

  const [showLibrarySpecs, setShowLibrarySpecs] = useState(false);
  const [syncingGuid, setSyncingGuid] = useState<string | null>(null);

  // Modals
  const [activeBunnyInspectorVideo, setActiveBunnyInspectorVideo] = useState<BunnyVideoItem | null>(null);
  const [showBunnyUploadModal, setShowBunnyUploadModal] = useState(false);
  const [showPlayerModal, setShowPlayerModal] = useState<string | null>(null);

  // Messages & Toasts
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    loadPlatformAssets();
  }, []);

  const loadPlatformAssets = async () => {
    try {
      const res = await fetchMediaAssets({ limit: 500 });
      setPlatformAssets(res.assets || []);
    } catch (e) {
      // Non-blocking
    }
  };

  const handleSyncBunnyVideo = async (video: BunnyVideoItem) => {
    try {
      setSyncingGuid(video.guid);
      await syncBunnyVideoToLibrary({
        libraryId: selectedBunnyLibraryId,
        guid: video.guid,
        title: video.title,
      });

      setMsg({ type: "success", text: `تمت مزامنة الفيديو "${video.title}" مع المنصة بنجاح!` });
      loadPlatformAssets();
      revalidateVideos();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشلت عملية المزامنة مع المنصة" });
    } finally {
      setSyncingGuid(null);
    }
  };

  const handleRefreshAll = () => {
    mutateLibraries();
    revalidateVideos();
    revalidateStats();
    loadPlatformAssets();
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const formatVideoDuration = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return "00:00";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${mins < 10 ? "0" : ""}${mins}:${secs < 10 ? "0" : ""}${secs}`;
    }
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const getBunnyEmbedCode = (libId: string | number, guid: string) => {
    return `<iframe src="https://iframe.mediadelivery.net/embed/${libId}/${guid}?autoplay=false&loop=false&muted=false&preload=true&responsive=true" loading="lazy" style="border:0;position:absolute;top:0;height:100%;width:100%;" allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;" allowfullscreen="true"></iframe>`;
  };

  // Sync Status Filter against Platform Assets
  const filteredBunnyVideos = rawBunnyVideos.filter((video) => {
    const isSynced = platformAssets.some(
      (a) => a.externalMediaId === video.guid || a.id === `bunny_${video.guid}`
    );
    if (bunnySyncFilter === "SYNCED" && !isSynced) return false;
    if (bunnySyncFilter === "NOT_SYNCED" && isSynced) return false;
    return true;
  });

  const selectedLibrary = bunnyLibraries.find(l => String(l.Id || l.id) === String(selectedBunnyLibraryId));
  const isLoading = loadingLibraries || loadingVideos;
  const displayError = librariesError?.message || videosError?.message;

  return (
    <div className="space-y-6 dir-rtl font-sans text-slate-800" id="bunny-stream-domain">
      
      {/* Toast Alert Banner */}
      {msg && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between shadow-md transition-all animate-in fade-in slide-in-from-top-2 duration-300 ${
          msg.type === "success" 
            ? "bg-emerald-50 border-emerald-200 text-emerald-900" 
            : "bg-rose-50 border-rose-200 text-rose-900"
        }`}>
          <div className="flex items-center gap-3">
            {msg.type === "success" ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />}
            <span className="text-xs font-bold">{msg.text}</span>
          </div>
          <button onClick={() => setMsg(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* BUNNY STREAM HERO HEADER & STATS CARD */}
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 md:p-8 shadow-2xl border border-slate-800/80 relative overflow-hidden space-y-6">
        {/* Background Ambient Glow */}
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-800/80 pb-6">
          <div className="flex items-start gap-4">
            <div className="p-3.5 bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 rounded-2xl shadow-lg shadow-amber-500/20 shrink-0">
              <Zap className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl md:text-2xl font-black text-white">سحابة فيديو Bunny.net VaaS Stream</h2>
                <span className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1.5 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>متصل بالخدمة السحابية 2.0 VaaS</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                إدارة ومزامنة الفيديوهات التعليمية المشفرة عبر شبكة Bunny CDN مع دعم الرفع المباشر السريع TUS والتجزئة على مستوى الخادم.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setShowBunnyUploadModal(true)}
              className="px-5 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <UploadCloud className="w-4 h-4" />
              <span>رفع فيديو جديد TUS Direct</span>
            </button>

            <button
              onClick={handleRefreshAll}
              className="p-3 bg-slate-800/80 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700/80 transition-colors cursor-pointer"
              title="تحديث البيانات من الخادم"
            >
              <RefreshCw className={`w-4 h-4 ${validatingVideos ? "animate-spin text-amber-400" : ""}`} />
            </button>
          </div>
        </div>

        {/* LIBRARY SELECTOR & SPECS SUMMARY BAR */}
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/90 p-4 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
              <Server className="w-4 h-4 text-amber-400" />
              <span>المكتبة النشطة:</span>
            </span>

            {bunnyLibraries.length > 0 ? (
              <select
                value={selectedBunnyLibraryId}
                onChange={(e) => {
                  setSelectedBunnyLibraryId(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-slate-950 text-amber-400 text-xs font-black px-4 py-2 rounded-xl border border-amber-500/30 outline-none focus:border-amber-400 cursor-pointer shadow-inner"
              >
                {bunnyLibraries.map((lib) => (
                  <option key={lib.Id || lib.id} value={lib.Id || lib.id}>
                    {lib.Name || lib.name} (ID: {lib.Id || lib.id})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-slate-400 font-mono">
                {loadingLibraries ? "جاري جلب المكتبات..." : "لا توجد مكتبات معرفة"}
              </span>
            )}
          </div>

          {selectedLibrary && (
            <div className="flex items-center gap-4 text-xs font-mono text-slate-300 overflow-x-auto">
              <div className="flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-amber-400" />
                <span>{selectedLibrary.VideoCount || pagination.totalItems} فيديو</span>
              </div>
              <div className="h-3 w-px bg-slate-800" />
              <div className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
                <span>{formatBytes(selectedLibrary.StorageUsage || bunnyStats?.storageSizeBytes || 0)}</span>
              </div>
              <div className="h-3 w-px bg-slate-800" />
              <button
                onClick={() => setShowLibrarySpecs(!showLibrarySpecs)}
                className="text-[11px] font-sans font-bold text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{showLibrarySpecs ? "إخفاء التفاصيل" : "مواصفات المكتبة"}</span>
              </button>
            </div>
          )}
        </div>

        {/* LIBRARY ADVANCED SPECS PANEL */}
        {showLibrarySpecs && selectedLibrary && (
          <div className="relative z-10 bg-slate-900/60 p-4 rounded-2xl border border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs animate-in fade-in duration-200">
            <div>
              <span className="text-slate-500 text-[10px] block font-bold">مفتاح API الخاص بالرفع</span>
              <span className="font-mono text-amber-300 truncate block">{selectedLibrary.ApiKey ? "••••••••" + selectedLibrary.ApiKey.slice(-6) : "محمي بالحساب السحابي"}</span>
            </div>
            <div>
              <span className="text-slate-500 text-[10px] block font-bold">استهلاك الباندويث الشهر الحالي</span>
              <span className="font-mono text-emerald-400 font-bold block">{formatBytes(bunnyStats?.trafficUsageBytes || 0)}</span>
            </div>
            <div>
              <span className="text-slate-500 text-[10px] block font-bold">طراز التشفير والحماية DRM</span>
              <span className="text-sky-400 font-bold block">Token Authentication + Watermark</span>
            </div>
            <div>
              <span className="text-slate-500 text-[10px] block font-bold">نطاق CDN المخصص</span>
              <span className="font-mono text-slate-300 block truncate">{(selectedLibrary as any).CdnUrl || "iframe.mediadelivery.net"}</span>
            </div>
          </div>
        )}

        {/* STATS TILES GRID */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
            <div className="text-[10px] text-slate-400 font-bold flex items-center justify-between">
              <span>إجمالي بالفهرس</span>
              <Video className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-base font-black text-white">{pagination.totalItems}</div>
            <div className="text-[10px] text-amber-400">{rawBunnyVideos.filter(v => v.status === 1 || v.status === 4).length} جاهز • {rawBunnyVideos.filter(v => v.status === 2).length} معالجة</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
            <div className="text-[10px] text-slate-400 font-bold flex items-center justify-between">
              <span>حجم التخزين</span>
              <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="text-base font-black text-indigo-300">
              {formatBytes(rawBunnyVideos.reduce((acc, v) => acc + (v.storageSize || 0), 0))}
            </div>
            <div className="text-[10px] text-slate-400">سعة هذه الصفحة</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
            <div className="text-[10px] text-slate-400 font-bold flex items-center justify-between">
              <span>استهلاك الباندويث</span>
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-base font-black text-emerald-300">
              {formatBytes(bunnyStats?.trafficUsageBytes || 0)}
            </div>
            <div className="text-[10px] text-slate-400">نقل البيانات الإجمالي</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
            <div className="text-[10px] text-slate-400 font-bold flex items-center justify-between">
              <span>إجمالي المشاهدات</span>
              <BarChart2 className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <div className="text-base font-black text-sky-300">
              {rawBunnyVideos.reduce((acc, v) => acc + (v.views || 0), 0).toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">مشاهدات الصفحة</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
            <div className="text-[10px] text-slate-400 font-bold flex items-center justify-between">
              <span>إجمالي زمن المشاهدة</span>
              <Clock className="w-3.5 h-3.5 text-purple-400" />
            </div>
            <div className="text-base font-black text-purple-300">
              {formatVideoDuration(rawBunnyVideos.reduce((acc, v) => acc + (v.totalWatchTime || 0), 0))}
            </div>
            <div className="text-[10px] text-slate-400">وقت التشغيل</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
            <div className="text-[10px] text-slate-400 font-bold flex items-center justify-between">
              <span>المستورد بالمنصة</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-base font-black text-emerald-300">
              {rawBunnyVideos.filter(v => platformAssets.some(a => a.externalMediaId === v.guid || a.id === `bunny_${v.guid}`)).length} / {rawBunnyVideos.length}
            </div>
            <div className="text-[10px] text-slate-400">مسجل كـ MediaAsset</div>
          </div>
        </div>
      </div>

      {/* BUNNY VIDEOS FILTERS & CONTROL TOOLBAR */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Search Input (Server-Side Debounced) */}
        <div className="relative flex-1 w-full md:w-auto">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
          <input
            type="text"
            placeholder="ابحث بعنوان الفيديو، معرف GUID (بحث خادم)..."
            value={bunnySearchTerm}
            onChange={(e) => setBunnySearchTerm(e.target.value)}
            className="w-full pr-9 pl-8 py-2 bg-slate-100/80 focus:bg-white rounded-xl border border-slate-200 text-xs font-medium outline-none focus:border-amber-500 transition-all"
          />
          {bunnySearchTerm && (
            <button
              type="button"
              onClick={() => {
                setBunnySearchTerm("");
                setDebouncedSearch("");
                setCurrentPage(1);
              }}
              className="absolute left-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Sync Status Filter */}
        <div className="flex items-center gap-2 text-xs font-bold w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <span className="text-slate-400 text-[11px] whitespace-nowrap">الحالة:</span>
          {[
            { id: "ALL", label: "الكل" },
            { id: "SYNCED", label: "مُتزامَن مع المنصة" },
            { id: "NOT_SYNCED", label: "غير مُتزامَن" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setBunnySyncFilter(item.id as any)}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                bunnySyncFilter === item.id
                  ? "bg-slate-900 text-amber-400 shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Sort & View Modes (Server-Side Sort) */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
          <select
            value={bunnySortBy}
            onChange={(e) => {
              setBunnySortBy(e.target.value as any);
              setCurrentPage(1);
            }}
            className="px-3 py-2 bg-slate-100/80 rounded-xl border border-slate-200 text-xs font-bold outline-none text-slate-700 cursor-pointer"
          >
            <option value="NEWEST">الأحدث رفعاً (Server Sort)</option>
            <option value="DURATION">الأطول مدة (Server Sort)</option>
            <option value="TITLE">أبجدياً العنوان (Server Sort)</option>
          </select>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            <button
              onClick={() => setBunnyViewMode("grid")}
              className={`p-1.5 rounded-lg cursor-pointer transition-all ${bunnyViewMode === "grid" ? "bg-white text-amber-600 shadow-xs" : "text-slate-500"}`}
              title="عرض الشبكة"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setBunnyViewMode("list")}
              className={`p-1.5 rounded-lg cursor-pointer transition-all ${bunnyViewMode === "list" ? "bg-white text-amber-600 shadow-xs" : "text-slate-500"}`}
              title="عرض القائمة"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* BUNNY VIDEOS CONTENT */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-12 border border-slate-200/80 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500">جاري تحميل الفيديوهات من السيرفر بصيغة التجزئة والفلترة...</p>
        </div>
      ) : displayError ? (
        <div className="bg-rose-50 rounded-3xl p-8 border border-rose-200 text-rose-900 space-y-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0" />
            <div>
              <h4 className="font-bold text-sm">خطأ في الاتصال بسحابة Bunny Stream</h4>
              <p className="text-xs text-rose-700 mt-0.5">{displayError}</p>
            </div>
          </div>
        </div>
      ) : filteredBunnyVideos.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-slate-200/80 text-center space-y-4">
          <div className="p-4 bg-amber-50 text-amber-600 rounded-2xl w-max mx-auto">
            <Video className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="font-black text-slate-900 text-base">لا توجد فيديوهات مطابقة</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              لم يتم العثور على أي فيديوهات بمكتبة Bunny الحالية تطابق شروط البحث والفلترة.
            </p>
          </div>
          <button
            onClick={() => setShowBunnyUploadModal(true)}
            className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold rounded-xl shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>رفع فيديو جديد TUS Direct</span>
          </button>
        </div>
      ) : bunnyViewMode === "grid" ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredBunnyVideos.map((video) => {
            const isSynced = platformAssets.some(
              (a) => a.externalMediaId === video.guid || a.id === `bunny_${video.guid}`
            );
            const isProcessing = video.status === 2 || (video.encodeProgress !== undefined && video.encodeProgress < 100);
            const isError = video.status === 3;

            return (
              <div
                key={video.guid}
                className="group bg-white rounded-2xl border border-slate-200/80 hover:border-amber-400/80 transition-all duration-200 overflow-hidden flex flex-col justify-between hover:shadow-lg"
              >
                {/* Thumbnail / Preview Header */}
                <div className="aspect-video bg-slate-950 relative overflow-hidden flex items-center justify-center">
                  <VideoThumbnail
                    libraryId={selectedBunnyLibraryId}
                    videoGuid={video.guid}
                    title={video.title}
                    className="w-full h-full"
                  />

                  {/* Duration Badge */}
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/80 backdrop-blur-xs text-amber-400 font-mono text-[10px] font-bold border border-slate-800">
                    {formatVideoDuration(video.length)}
                  </div>

                  {/* Sync Status Badge */}
                  <div className="absolute top-2 right-2">
                    {isSynced ? (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500/90 text-white shadow-xs flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>مُتزامَن</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-slate-900/80 text-slate-300 shadow-xs border border-slate-700">
                        غير مُتزامَن
                      </span>
                    )}
                  </div>

                  {/* Play Action Overlay */}
                  <button
                    onClick={() => setShowPlayerModal(`https://iframe.mediadelivery.net/embed/${selectedBunnyLibraryId}/${video.guid}`)}
                    className="absolute inset-0 bg-slate-950/30 group-hover:bg-slate-950/10 flex items-center justify-center text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <div className="p-3 rounded-full bg-amber-500 text-slate-950 shadow-xl transform scale-90 group-hover:scale-100 transition-transform">
                      <Play className="w-5 h-5 fill-current" />
                    </div>
                  </button>
                </div>

                {/* Video Info Body */}
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <h4 className="font-bold text-xs text-slate-900 line-clamp-2 leading-snug" title={video.title}>
                      {video.title}
                    </h4>
                    <p className="text-[10px] font-mono text-slate-400 truncate">GUID: {video.guid}</p>
                  </div>

                  {/* Resolutions & Stats */}
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-2 border-t border-slate-100">
                    <span>{video.availableResolutions || "1080p,720p"}</span>
                    <span>{video.views || 0} مشاهدة</span>
                  </div>

                  {/* Action Bar */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => setActiveBunnyInspectorVideo(video)}
                      className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex-1 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      title="فحص التفاصيل والأكواد"
                    >
                      <Code className="w-3.5 h-3.5" />
                      <span>الأكواد</span>
                    </button>

                    <button
                      disabled={isSynced || syncingGuid === video.guid}
                      onClick={() => handleSyncBunnyVideo(video)}
                      className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                        isSynced
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                          : "bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs"
                      }`}
                    >
                      {syncingGuid === video.guid ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isSynced ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Zap className="w-3.5 h-3.5" />
                      )}
                      <span>{isSynced ? "مُسجل" : "مزامنة"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold text-[11px]">
                  <th className="p-3.5">الفيديو والمعاينة</th>
                  <th className="p-3.5">الحالة والإحصائيات</th>
                  <th className="p-3.5">المدة والأبعاد</th>
                  <th className="p-3.5">المزامنة مع المنصة</th>
                  <th className="p-3.5 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBunnyVideos.map((video) => {
                  const isSynced = platformAssets.some(
                    (a) => a.externalMediaId === video.guid || a.id === `bunny_${video.guid}`
                  );
                  const isProcessing = video.status === 2 || (video.encodeProgress !== undefined && video.encodeProgress < 100);
                  const isError = video.status === 3;

                  return (
                    <tr key={video.guid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-16 h-10 rounded-lg bg-slate-950 overflow-hidden shrink-0 relative">
                            <VideoThumbnail
                              libraryId={selectedBunnyLibraryId}
                              videoGuid={video.guid}
                              title={video.title}
                              className="w-full h-full"
                            />
                            <button
                              onClick={() => setShowPlayerModal(`https://iframe.mediadelivery.net/embed/${selectedBunnyLibraryId}/${video.guid}`)}
                              className="absolute inset-0 bg-slate-950/40 hover:bg-slate-950/20 flex items-center justify-center text-amber-400 cursor-pointer"
                            >
                              <Play className="w-4 h-4 fill-current" />
                            </button>
                          </div>
                          <div className="max-w-xs space-y-0.5">
                            <span className="font-bold text-slate-900 block truncate" title={video.title}>{video.title}</span>
                            <span className="text-[10px] font-mono text-slate-400 block truncate">GUID: {video.guid}</span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              isError
                                ? "bg-rose-100 text-rose-800 border-rose-200"
                                : isProcessing
                                ? "bg-amber-100 text-amber-800 border-amber-200"
                                : "bg-emerald-100 text-emerald-800 border-emerald-200"
                            }`}
                          >
                            <span>{video.statusTextAr || "جاهز"}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono block">
                            {video.views || 0} مشاهدة • {formatBytes(video.storageSize || 0)}
                          </span>
                        </div>
                      </td>

                      <td className="p-3.5 font-mono text-slate-600">
                        <div>{formatVideoDuration(video.length)}</div>
                        <div className="text-[10px] text-slate-400">{video.width}x{video.height} px</div>
                      </td>

                      <td className="p-3.5">
                        {isSynced ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-xs">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>مستورد بالمكتبة</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">غير مسجل بالمنصة</span>
                        )}
                      </td>

                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setActiveBunnyInspectorVideo(video)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                            title="فحص الأكواد والتفاصيل"
                          >
                            <Code className="w-4 h-4" />
                          </button>

                          <button
                            disabled={isSynced || syncingGuid === video.guid}
                            onClick={() => handleSyncBunnyVideo(video)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              isSynced
                                ? "bg-slate-100 text-slate-400 cursor-default"
                                : "bg-amber-500 hover:bg-amber-600 text-slate-950"
                            }`}
                          >
                            {syncingGuid === video.guid ? "جاري..." : isSynced ? "تمت المزامنة" : "مزامنة الآن"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SERVER-SIDE PAGINATION BAR */}
      {!isLoading && pagination.totalPages > 1 && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 flex items-center justify-between flex-wrap gap-4 text-xs font-bold text-slate-700 shadow-2xs">
          <div className="text-slate-500">
            إجمالي السحابة: <span className="text-slate-900 font-extrabold">{pagination.totalItems}</span> فيديو • عرض الصفحة <span className="text-amber-600 font-extrabold">{pagination.currentPage}</span> من <span className="text-slate-900 font-extrabold">{pagination.totalPages}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={!pagination.hasPrevPage || currentPage <= 1}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1.5 text-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>

            <div className="flex items-center gap-1.5 px-2">
              {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                let p = i + 1;
                if (pagination.totalPages > 5 && currentPage > 3) {
                  p = currentPage - 2 + i;
                  if (p > pagination.totalPages) p = pagination.totalPages - (4 - i);
                }
                if (p <= 0) return null;
                return (
                  <button
                    key={p}
                    onClick={() => setCurrentPage(p)}
                    className={`w-8 h-8 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      currentPage === p
                        ? "bg-slate-900 text-amber-400 shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            <button
              disabled={!pagination.hasNextPage || currentPage >= pagination.totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1.5 text-slate-800"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* INSPECTOR & CODES MODAL */}
      <Portal>
        {activeBunnyInspectorVideo && (
          <div className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200 dir-rtl">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
              
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-2xl">
                    <Code className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 text-base line-clamp-1">{activeBunnyInspectorVideo.title}</h3>
                    <p className="text-xs font-mono text-slate-400">GUID: {activeBunnyInspectorVideo.guid}</p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveBunnyInspectorVideo(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Embed Preview */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 block">معاينة التضمين (Embed Live Player)</span>
                <div className="w-full aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                  <iframe
                    src={`https://iframe.mediadelivery.net/embed/${selectedBunnyLibraryId}/${activeBunnyInspectorVideo.guid}`}
                    className="w-full h-full border-0"
                    allowFullScreen
                  />
                </div>
              </div>

              {/* Video Specs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                <div>
                  <span className="text-slate-400 text-[10px] font-bold block">مكتبة الفيديو</span>
                  <span className="font-mono text-slate-900 font-bold block">{selectedBunnyLibraryId}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold block">الجودة المتاحة</span>
                  <span className="font-mono text-slate-900 font-bold block">{activeBunnyInspectorVideo.availableResolutions || "1080p,720p"}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold block">المدة الزمنية</span>
                  <span className="font-mono text-slate-900 font-bold block">{formatVideoDuration(activeBunnyInspectorVideo.length)}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold block">حجم التخزين</span>
                  <span className="font-mono text-slate-900 font-bold block">{formatBytes(activeBunnyInspectorVideo.storageSize || 0)}</span>
                </div>
              </div>

              {/* Embed Code Copy Area */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">كود التضمين في منصات العرض (Iframe Embed)</span>
                  <button
                    onClick={() => copyToClipboard(getBunnyEmbedCode(selectedBunnyLibraryId, activeBunnyInspectorVideo.guid), "insp_embed")}
                    className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "insp_embed" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "insp_embed" ? "تم النسخ!" : "نسخ الكود"}</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  value={getBunnyEmbedCode(selectedBunnyLibraryId, activeBunnyInspectorVideo.guid)}
                  className="w-full h-20 p-3 bg-slate-950 text-amber-400 font-mono text-[11px] rounded-xl border border-slate-800 outline-none resize-none dir-ltr"
                />
              </div>

              {/* Direct Links */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 block">رابط التشغيل M3U8 HLS</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`https://video.bunnycdn.com/play/${selectedBunnyLibraryId}/${activeBunnyInspectorVideo.guid}/playlist.m3u8`}
                    className="flex-1 p-2.5 bg-slate-100 text-slate-800 font-mono text-xs rounded-xl border border-slate-200 outline-none dir-ltr"
                  />
                  <button
                    onClick={() => copyToClipboard(`https://video.bunnycdn.com/play/${selectedBunnyLibraryId}/${activeBunnyInspectorVideo.guid}/playlist.m3u8`, "hls_link")}
                    className="p-2.5 bg-slate-900 hover:bg-slate-800 text-amber-400 rounded-xl cursor-pointer"
                    title="نسخ رابط HLS"
                  >
                    {copiedKey === "hls_link" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  onClick={() => setActiveBunnyInspectorVideo(null)}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        )}
      </Portal>

      {/* DIRECT TUS BUNNY UPLOAD MODAL */}
      <Portal>
        {showBunnyUploadModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200 dir-rtl">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-2xl">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 text-base">رفع فيديو جديد مباشر (TUS Direct Upload)</h3>
                    <p className="text-xs text-slate-400">الرفع السريع إلى سحابة Bunny.net والمزامنة الفورية</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowBunnyUploadModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <BunnyDirectUploader
                defaultTags="bunny_stream,lms_video"
                onUploadComplete={() => {
                  setShowBunnyUploadModal(false);
                  setMsg({ type: "success", text: "تم رفع الفيديو إلى سحابة Bunny.net ومزامنته مع المنصة بنجاح!" });
                  handleRefreshAll();
                }}
              />
            </div>
          </div>
        )}
      </Portal>

      {/* VIDEO PREVIEW MODAL */}
      <Portal>
        {showPlayerModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-slate-950 rounded-2xl max-w-3xl w-full p-4 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-white border-b border-slate-800 pb-2">
                <span className="text-xs font-bold">معاينة فيديو Bunny Stream Live</span>
                <button onClick={() => setShowPlayerModal(null)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black">
                <iframe src={showPlayerModal} className="w-full h-full border-0" allowFullScreen />
              </div>
            </div>
          </div>
        )}
      </Portal>

    </div>
  );
};

export default BunnyStreamAssetsView;
