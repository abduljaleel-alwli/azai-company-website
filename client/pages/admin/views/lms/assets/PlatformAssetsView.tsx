import React, { useState, useEffect, useMemo } from "react";
import { 
  FolderGit2, RefreshCw, Trash2, CheckCircle2, AlertTriangle, Search, 
  HardDrive, Upload, Image as ImageIcon, FileText, Music, Grid, List, 
  Copy, Eye, Check, Tag, Folder, Film, X, Edit3, Loader2,
  ArrowUpDown, ExternalLink, SlidersHorizontal, Layers, Play, FileArchive,
  ShieldCheck, Info, Sparkles, Filter, CheckSquare, Square, ChevronRight, ChevronLeft
} from "lucide-react";
import { MediaAsset, MediaAssetStats, FileTypeCategory } from "./assets.types";
import { 
  fetchMediaStats, updateMediaAsset, 
  deleteMediaAsset, bulkDeleteMediaAssets, useMediaAssets,
  fetchAssetReferences, AssetReferenceInfo
} from "./assets.service";
import { DigitalAssetUploadCenter } from "../../../../../components/media/DigitalAssetUploadCenter";
import { Portal } from "../../../../../components/Portal";

export const PlatformAssetsView: React.FC = () => {
  const [stats, setStats] = useState<MediaAssetStats | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Filter, Search & Server Pagination State
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedType, setSelectedType] = useState<FileTypeCategory>("ALL");
  const [selectedFolder, setSelectedFolder] = useState<string>("ALL");
  const [selectedProvider, setSelectedProvider] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "size_desc" | "size_asc" | "title_asc">("newest");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(24);
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);

  // Debounce search input (300ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedType, selectedFolder, selectedProvider, sortBy]);

  // Fetch Media Assets using SWR with Server-Side Filtering & Pagination
  const {
    assets,
    pagination,
    isLoading: loading,
    error: swrError,
    mutate,
  } = useMediaAssets({
    search: debouncedSearch,
    fileType: selectedType,
    folder: selectedFolder,
    providerKey: selectedProvider,
    sortBy: sortBy,
    page: currentPage,
    limit: pageSize,
  });

  // Modals & Drawers
  const [activeInspectorAsset, setActiveInspectorAsset] = useState<MediaAsset | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"preview" | "edit">("preview");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Deletion Modals State
  const [assetToDelete, setAssetToDelete] = useState<MediaAsset | null>(null);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [refInfo, setRefInfo] = useState<AssetReferenceInfo | null>(null);
  const [isCheckingRefs, setIsCheckingRefs] = useState(false);

  // Edit Asset Form State
  const [editForm, setEditForm] = useState({
    title: "",
    altText: "",
    folder: "general",
    tags: "",
    description: "",
  });

  // Toasts & Copy Notifications
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    loadPlatformStats();
  }, []);

  // Fetch cross-entity references whenever an asset is selected for deletion
  useEffect(() => {
    if (assetToDelete) {
      setIsCheckingRefs(true);
      setRefInfo(null);
      fetchAssetReferences(assetToDelete.id)
        .then((info) => setRefInfo(info))
        .catch((err) => {
          console.warn("Failed to check asset references:", err);
        })
        .finally(() => setIsCheckingRefs(false));
    } else {
      setRefInfo(null);
    }
  }, [assetToDelete]);

  const loadPlatformStats = async () => {
    try {
      const statsRes = await fetchMediaStats();
      setStats(statsRes);
    } catch (err: any) {
      console.warn("Error loading stats:", err);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDebouncedSearch(searchTerm);
    setCurrentPage(1);
  };

  const copyToClipboard = (text: string, key: string) => {
    if (!text) return;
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

  const calculatePercentage = (count: number, total: number) => {
    if (!total || total === 0) return 0;
    return Math.round((count / total) * 100);
  };

  const handleSaveAssetEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInspectorAsset) return;

    try {
      const updated = await updateMediaAsset(activeInspectorAsset.id, editForm);
      await mutate();
      if (activeInspectorAsset.id === updated.id) {
        setActiveInspectorAsset(updated);
      }
      setShowEditModal(false);
      setMsg({ type: "success", text: "تم تحديث بيانات الأصل الرقمي بنجاح" });
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل تحديث البيانات" });
    }
  };

  const confirmDeleteSingle = async (force: boolean = false) => {
    if (!assetToDelete) return;
    try {
      setIsDeleting(true);
      await deleteMediaAsset(assetToDelete.id, { force });
      await mutate();
      loadPlatformStats();
      if (activeInspectorAsset?.id === assetToDelete.id) {
        setActiveInspectorAsset(null);
      }
      setAssetToDelete(null);
      setMsg({ type: "success", text: "تم حذف الأصل الرقمي وملفه بنجاح" });
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل حذف الأصل الرقمي" });
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmBulkDelete = async () => {
    if (selectedAssetIds.length === 0) return;
    try {
      setIsDeleting(true);
      await bulkDeleteMediaAssets(selectedAssetIds, { force: false, skipReferenced: true });
      await mutate();
      loadPlatformStats();
      setSelectedAssetIds([]);
      setShowBulkDeleteModal(false);
      setMsg({ type: "success", text: `تم حذف الأصول المحددة بنجاح` });
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل الحذف الجماعي" });
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleSelectAsset = (id: string) => {
    if (selectedAssetIds.includes(id)) {
      setSelectedAssetIds(selectedAssetIds.filter(i => i !== id));
    } else {
      setSelectedAssetIds([...selectedAssetIds, id]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedAssetIds.length === assets.length && assets.length > 0) {
      setSelectedAssetIds([]);
    } else {
      setSelectedAssetIds(assets.map(a => a.id));
    }
  };

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case "IMAGE":
        return <ImageIcon className="w-5 h-5 text-emerald-500" />;
      case "VIDEO":
        return <Film className="w-5 h-5 text-indigo-500" />;
      case "AUDIO":
        return <Music className="w-5 h-5 text-amber-500" />;
      case "DOCUMENT":
        return <FileText className="w-5 h-5 text-sky-500" />;
      default:
        return <FileArchive className="w-5 h-5 text-slate-500" />;
    }
  };

  const folderOptions = [
    { id: "ALL", label: "جميع المجلدات", icon: Layers },
    { id: "general", label: "عام (general)", icon: Folder },
    { id: "courses", label: "الدورات (courses)", icon: Folder },
    { id: "products", label: "المنتجات (products)", icon: Folder },
    { id: "settings", label: "الإعدادات (settings)", icon: Folder },
    { id: "documents", label: "المستندات (documents)", icon: Folder },
  ];

  return (
    <div className="space-y-6 dir-rtl font-sans text-slate-800 pb-12" id="platform-assets-domain">
      
      {/* Toast Alert Banner */}
      {msg && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between shadow-lg transition-all animate-in fade-in slide-in-from-top-2 duration-300 ${
          msg.type === "success" 
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900" 
            : "bg-rose-500/10 border-rose-500/30 text-rose-900"
        }`}>
          <div className="flex items-center gap-3">
            {msg.type === "success" ? (
              <div className="p-1.5 bg-emerald-500 text-white rounded-xl shadow-xs">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              </div>
            ) : (
              <div className="p-1.5 bg-rose-500 text-white rounded-xl shadow-xs">
                <AlertTriangle className="w-5 h-5 shrink-0" />
              </div>
            )}
            <span className="text-xs font-bold">{msg.text}</span>
          </div>
          <button onClick={() => setMsg(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* EXECUTIVE HEADER BANNER */}
      <div className="relative overflow-hidden bg-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl border border-slate-800">
        {/* Subtle Ambient Background Gradients */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 text-[11px] font-bold">
                <FolderGit2 className="w-3.5 h-3.5" />
                <span>إدارة الوسائط الرقمية والمنصة</span>
              </span>
              {stats && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-mono">
                  <HardDrive className="w-3 h-3 text-emerald-400" />
                  <span>{formatBytes(stats.totalSizeBytes)}</span>
                </span>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
              أصول المنصة العامة (Platform Assets)
            </h1>

            <p className="text-slate-300 text-xs md:text-sm font-medium leading-relaxed">
              المستودع المركزي لإدارة صور الدورات، مقاطع الفيديو، الملفات التعليمية والمستندات العامة الخاصة بنظام المنصة مع دعم الاستئناف والتشفير الأمني.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => setShowUploadModal(true)}
              className="px-5 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold rounded-2xl shadow-lg shadow-violet-600/25 hover:shadow-violet-600/40 transition-all flex items-center gap-2.5 cursor-pointer active:scale-98"
            >
              <Upload className="w-4 h-4" />
              <span>رفع أصول رقمية جديدة</span>
            </button>

            <button
              onClick={() => { mutate(); loadPlatformStats(); }}
              className="p-3 bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white rounded-2xl border border-slate-700 transition-all cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-violet-400" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* STATS & METRICS INTERACTIVE DASHBOARD CARDS */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          {/* Card 1: Total */}
          <div 
            onClick={() => { setSelectedType("ALL"); setCurrentPage(1); }}
            className={`p-4 rounded-2xl border transition-all cursor-pointer group ${
              selectedType === "ALL" 
                ? "bg-slate-900 border-slate-900 text-white shadow-md" 
                : "bg-white border-slate-200/80 hover:border-slate-300 text-slate-800 hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-extrabold ${selectedType === "ALL" ? "text-slate-300" : "text-slate-500"}`}>
                إجمالي الأصول
              </span>
              <div className={`p-2 rounded-xl ${selectedType === "ALL" ? "bg-violet-500/20 text-violet-300" : "bg-violet-50 text-violet-600"}`}>
                <HardDrive className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl font-black">{stats.totalCount}</div>
            <div className={`text-[10px] font-mono mt-1 ${selectedType === "ALL" ? "text-slate-400" : "text-slate-500"}`}>
              {formatBytes(stats.totalSizeBytes)} مستخدمة
            </div>
          </div>

          {/* Card 2: Images */}
          <div 
            onClick={() => setSelectedType("IMAGE")}
            className={`p-4 rounded-2xl border transition-all cursor-pointer group ${
              selectedType === "IMAGE" 
                ? "bg-emerald-900 border-emerald-900 text-white shadow-md" 
                : "bg-white border-slate-200/80 hover:border-emerald-300 text-slate-800 hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-extrabold ${selectedType === "IMAGE" ? "text-emerald-200" : "text-slate-500"}`}>
                الصور
              </span>
              <div className={`p-2 rounded-xl ${selectedType === "IMAGE" ? "bg-emerald-500/20 text-emerald-300" : "bg-emerald-50 text-emerald-600"}`}>
                <ImageIcon className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl font-black">{stats.imageCount}</div>
            <div className={`text-[10px] font-bold mt-1 ${selectedType === "IMAGE" ? "text-emerald-300" : "text-emerald-600"}`}>
              {calculatePercentage(stats.imageCount, stats.totalCount)}% من المكتبة
            </div>
          </div>

          {/* Card 3: Videos */}
          <div 
            onClick={() => setSelectedType("VIDEO")}
            className={`p-4 rounded-2xl border transition-all cursor-pointer group ${
              selectedType === "VIDEO" 
                ? "bg-indigo-900 border-indigo-900 text-white shadow-md" 
                : "bg-white border-slate-200/80 hover:border-indigo-300 text-slate-800 hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-extrabold ${selectedType === "VIDEO" ? "text-indigo-200" : "text-slate-500"}`}>
                الفيديو
              </span>
              <div className={`p-2 rounded-xl ${selectedType === "VIDEO" ? "bg-indigo-500/20 text-indigo-300" : "bg-indigo-50 text-indigo-600"}`}>
                <Film className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl font-black">{stats.videoCount}</div>
            <div className={`text-[10px] font-bold mt-1 ${selectedType === "VIDEO" ? "text-indigo-300" : "text-indigo-600"}`}>
              {calculatePercentage(stats.videoCount, stats.totalCount)}% من المكتبة
            </div>
          </div>

          {/* Card 4: Documents */}
          <div 
            onClick={() => setSelectedType("DOCUMENT")}
            className={`p-4 rounded-2xl border transition-all cursor-pointer group ${
              selectedType === "DOCUMENT" 
                ? "bg-sky-900 border-sky-900 text-white shadow-md" 
                : "bg-white border-slate-200/80 hover:border-sky-300 text-slate-800 hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-extrabold ${selectedType === "DOCUMENT" ? "text-sky-200" : "text-slate-500"}`}>
                المستندات و PDF
              </span>
              <div className={`p-2 rounded-xl ${selectedType === "DOCUMENT" ? "bg-sky-500/20 text-sky-300" : "bg-sky-50 text-sky-600"}`}>
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl font-black">{stats.documentCount}</div>
            <div className={`text-[10px] font-bold mt-1 ${selectedType === "DOCUMENT" ? "text-sky-300" : "text-sky-600"}`}>
              {calculatePercentage(stats.documentCount, stats.totalCount)}% من المكتبة
            </div>
          </div>

          {/* Card 5: Audio */}
          <div 
            onClick={() => setSelectedType("AUDIO")}
            className={`p-4 rounded-2xl border transition-all cursor-pointer group ${
              selectedType === "AUDIO" 
                ? "bg-amber-900 border-amber-900 text-white shadow-md" 
                : "bg-white border-slate-200/80 hover:border-amber-300 text-slate-800 hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-extrabold ${selectedType === "AUDIO" ? "text-amber-200" : "text-slate-500"}`}>
                الصوتيات
              </span>
              <div className={`p-2 rounded-xl ${selectedType === "AUDIO" ? "bg-amber-500/20 text-amber-300" : "bg-amber-50 text-amber-600"}`}>
                <Music className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl font-black">{stats.audioCount}</div>
            <div className={`text-[10px] font-bold mt-1 ${selectedType === "AUDIO" ? "text-amber-300" : "text-amber-600"}`}>
              {calculatePercentage(stats.audioCount, stats.totalCount)}% من المكتبة
            </div>
          </div>
        </div>
      )}

      {/* DIRECTORY FOLDER CHIPS FILTER BAR */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-black text-slate-500 shrink-0 ml-2 flex items-center gap-1.5">
          <Folder className="w-4 h-4 text-violet-600" />
          <span>المجلدات:</span>
        </span>

        <div className="flex items-center gap-1.5">
          {folderOptions.map(folder => {
            const IconComp = folder.icon;
            const isSelected = selectedFolder === folder.id;
            return (
              <button
                key={folder.id}
                onClick={() => setSelectedFolder(folder.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? "bg-violet-600 text-white shadow-xs"
                    : "bg-slate-100/80 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                <IconComp className="w-3.5 h-3.5" />
                <span>{folder.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SEARCH, CATEGORY TABS & ADVANCED TOOLBAR */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs space-y-4">
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* File Type Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 text-xs font-bold">
            {[
              { id: "ALL", label: "الكل", count: stats?.totalCount },
              { id: "IMAGE", label: "الصور", count: stats?.imageCount },
              { id: "VIDEO", label: "الفيديو", count: stats?.videoCount },
              { id: "DOCUMENT", label: "المستندات", count: stats?.documentCount },
              { id: "AUDIO", label: "الصوتيات", count: stats?.audioCount },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setSelectedType(tab.id as FileTypeCategory)}
                className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                  selectedType === tab.id
                    ? "bg-slate-900 text-white shadow-xs font-extrabold"
                    : "bg-slate-100/80 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                    selectedType === tab.id ? "bg-slate-800 text-slate-200" : "bg-slate-200 text-slate-700"
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Search, Sort & Provider Select */}
          <div className="flex flex-wrap items-center gap-3">
            
            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="ابحث بالاسم، المجلد، أو الوسم..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pr-9 pl-8 py-2 bg-slate-100/80 focus:bg-white rounded-xl border border-slate-200 text-xs font-bold outline-none focus:border-violet-500 transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => { setSearchTerm(""); setDebouncedSearch(""); setCurrentPage(1); }}
                  className="absolute left-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* Provider Filter */}
            <select
              value={selectedProvider}
              onChange={e => setSelectedProvider(e.target.value)}
              className="px-3 py-2 bg-slate-100/80 rounded-xl border border-slate-200 text-xs font-bold outline-none text-slate-700 cursor-pointer"
            >
              <option value="ALL">جميع المزودات</option>
              <option value="LOCAL">مستودع محلي (LOCAL)</option>
              <option value="BUNNY">سيرفر Bunny Stream</option>
            </select>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="bg-transparent outline-none cursor-pointer text-slate-800 font-bold"
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="oldest">الأقدم أولاً</option>
                <option value="size_desc">الأكبر حجماً</option>
                <option value="size_asc">الأصغر حجماً</option>
                <option value="title_asc">أبجدي (أ - ي)</option>
              </select>
            </div>

            {/* Grid/List View Toggles */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg cursor-pointer transition-all ${viewMode === "grid" ? "bg-white text-violet-600 shadow-xs" : "text-slate-500"}`}
                title="عرض الشبكة"
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-lg cursor-pointer transition-all ${viewMode === "list" ? "bg-white text-violet-600 shadow-xs" : "text-slate-500"}`}
                title="عرض القائمة"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

          </div>

        </div>

      </div>

      {/* BULK SELECTION FLOATING ACTION BAR */}
      {selectedAssetIds.length > 0 && (
        <div className="bg-slate-900 text-white rounded-2xl p-4 px-6 flex items-center justify-between shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-200 border border-slate-800">
          <div className="flex items-center gap-3 text-xs font-bold">
            <div className="p-2 bg-violet-600/30 text-violet-300 rounded-xl border border-violet-500/30">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-white font-extrabold">تم تحديد {selectedAssetIds.length} أصل رقمي</p>
              <p className="text-[10px] text-slate-400 font-medium">يمكنك إجراء عمليات جماعية مثل الحذف نهائياً</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowBulkDeleteModal(true)}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Trash2 className="w-4 h-4" />
              <span>حذف المحددة</span>
            </button>

            <button
              onClick={() => setSelectedAssetIds([])}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold rounded-xl transition-all cursor-pointer border border-slate-700"
            >
              إلغاء التحديد
            </button>
          </div>
        </div>
      )}

      {/* MAIN ASSETS DISPLAY (GRID / LIST) */}
      {loading ? (
        <div className="bg-white rounded-3xl p-16 border border-slate-200/80 text-center space-y-4 shadow-2xs">
          <Loader2 className="w-10 h-10 text-violet-600 animate-spin mx-auto" />
          <div>
            <p className="text-sm font-black text-slate-900">جاري تحميل أصول المنصة العامة...</p>
            <p className="text-xs text-slate-500 font-medium mt-1">يتم استعلام قاعدة البيانات وفهرسة وسائط المنصة من الخادم</p>
          </div>
        </div>
      ) : assets.length === 0 ? (
        <div className="bg-white rounded-3xl p-16 border border-slate-200/80 text-center space-y-4 shadow-2xs">
          <div className="p-4 bg-violet-50 text-violet-600 rounded-3xl w-max mx-auto shadow-inner">
            <FolderGit2 className="w-10 h-10" />
          </div>
          <div className="space-y-1">
            <h3 className="font-black text-slate-900 text-base">لا توجد أصول رقمية مطابقة</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              لم يتم العثور على أي ملفات أو أصول بالمعايير الحالية ({selectedType !== "ALL" ? `النوع: ${selectedType}` : "جميع الأنواع"} / {selectedFolder !== "ALL" ? `المجلد: ${selectedFolder}` : "جميع المجلدات"}).
            </p>
          </div>
          <button
            onClick={() => setShowUploadModal(true)}
            className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold rounded-xl shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>رفع أصول رقمية جديدة</span>
          </button>
        </div>
      ) : viewMode === "grid" ? (
        /* GRID VIEW */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {assets.map(asset => {
            const isSelected = selectedAssetIds.includes(asset.id);
            return (
              <div
                key={asset.id}
                className={`group bg-white rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col justify-between hover:shadow-lg relative ${
                  isSelected 
                    ? "border-violet-600 ring-2 ring-violet-500/20 bg-violet-50/20" 
                    : "border-slate-200/80 hover:border-violet-300"
                }`}
              >
                {/* Selection Checkbox overlay */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelectAsset(asset.id);
                  }}
                  className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-xl bg-white/90 backdrop-blur-xs border border-slate-200 text-slate-600 hover:text-violet-600 shadow-sm cursor-pointer transition-all"
                  title={isSelected ? "إلغاء تحديد الملف" : "تحديد الملف"}
                >
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-violet-600 fill-violet-50" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 hover:text-slate-600" />
                  )}
                </button>

                {/* File Format Badge */}
                <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-lg bg-slate-900/80 backdrop-blur-xs text-white text-[9px] font-mono font-bold tracking-wider uppercase">
                  {asset.fileType}
                </span>

                {/* Media Preview Box */}
                <div
                  onClick={() => { setActiveInspectorAsset(asset); setInspectorTab("preview"); }}
                  className="aspect-square bg-slate-950 relative overflow-hidden flex items-center justify-center cursor-pointer group-hover:opacity-95 transition-opacity"
                >
                  {asset.fileType === "IMAGE" && asset.url ? (
                    <img 
                      src={asset.url} 
                      alt={asset.title} 
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" 
                      loading="lazy"
                    />
                  ) : asset.fileType === "VIDEO" ? (
                    <div className="text-center text-indigo-400 p-3">
                      {asset.thumbnailUrl ? (
                        <img src={asset.thumbnailUrl} alt="" className="w-full h-full object-cover absolute inset-0 opacity-80" />
                      ) : null}
                      <div className="relative z-10">
                        <div className="w-10 h-10 rounded-full bg-indigo-600/30 border border-indigo-400/40 backdrop-blur-xs flex items-center justify-center mx-auto mb-1.5 shadow-md">
                          <Play className="w-5 h-5 text-indigo-200 fill-indigo-200 mr-0.5" />
                        </div>
                        <span className="text-[10px] font-bold block text-indigo-200 font-mono bg-slate-900/80 px-2 py-0.5 rounded-full backdrop-blur-xs w-max mx-auto">
                          {asset.resolution || "1080p"}
                        </span>
                      </div>
                    </div>
                  ) : asset.fileType === "AUDIO" ? (
                    <div className="text-center text-amber-400 p-3">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center mx-auto mb-1.5">
                        <Music className="w-5 h-5 text-amber-300" />
                      </div>
                      <span className="text-[10px] font-bold block text-amber-300">ملف صوتي</span>
                    </div>
                  ) : (
                    <div className="text-center text-sky-400 p-3">
                      <div className="w-10 h-10 rounded-2xl bg-sky-500/20 border border-sky-500/30 flex items-center justify-center mx-auto mb-1.5">
                        <FileText className="w-5 h-5 text-sky-300" />
                      </div>
                      <span className="text-[10px] font-bold block text-sky-300 truncate max-w-[100px]">
                        {asset.mimeType?.split('/')[1] || "DOC"}
                      </span>
                    </div>
                  )}

                  {/* Hover Overlay Controls */}
                  <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-[2px]">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveInspectorAsset(asset);
                        setInspectorTab("preview");
                      }}
                      className="p-2 bg-white text-slate-900 rounded-xl shadow-lg hover:bg-violet-50 hover:text-violet-700 transition-all cursor-pointer"
                      title="معاينة وتفاصيل"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    {asset.url && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard(asset.url!, `grid_${asset.id}`);
                        }}
                        className="p-2 bg-white text-slate-900 rounded-xl shadow-lg hover:bg-violet-50 hover:text-violet-700 transition-all cursor-pointer"
                        title="نسخ رابط الوصول"
                      >
                        {copiedKey === `grid_${asset.id}` ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setAssetToDelete(asset);
                      }}
                      className="p-2 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white rounded-xl shadow-lg transition-all cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Asset Content Info */}
                <div className="p-3.5 space-y-1.5 bg-white border-t border-slate-100">
                  <h4 
                    onClick={() => { setActiveInspectorAsset(asset); setInspectorTab("preview"); }}
                    className="font-bold text-xs text-slate-900 truncate hover:text-violet-600 cursor-pointer transition-colors" 
                    title={asset.title}
                  >
                    {asset.title}
                  </h4>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>{formatBytes(asset.fileSize)}</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-sans font-bold border border-slate-200">
                      {asset.folder || "general"}
                    </span>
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
                  <th className="p-3.5 w-10">
                    <input
                      type="checkbox"
                      checked={selectedAssetIds.length === assets.length && assets.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                  </th>
                  <th className="p-3.5">الأصل الرقمي</th>
                  <th className="p-3.5">المجلد</th>
                  <th className="p-3.5">النوع والمزود</th>
                  <th className="p-3.5">الحجم</th>
                  <th className="p-3.5">تاريخ الرفع</th>
                  <th className="p-3.5 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map(asset => {
                  const isSelected = selectedAssetIds.includes(asset.id);
                  return (
                    <tr key={asset.id} className={`hover:bg-slate-50/80 transition-colors ${isSelected ? "bg-violet-50/30" : ""}`}>
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectAsset(asset.id)}
                          className="rounded border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
                        />
                      </td>

                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            onClick={() => { setActiveInspectorAsset(asset); setInspectorTab("preview"); }}
                            className="w-10 h-10 rounded-xl bg-slate-900 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer border border-slate-800"
                          >
                            {asset.fileType === "IMAGE" && asset.url ? (
                              <img src={asset.url} alt="" className="w-full h-full object-cover" />
                            ) : (
                              getFileIcon(asset.fileType)
                            )}
                          </div>
                          <div className="min-w-0">
                            <span 
                              onClick={() => { setActiveInspectorAsset(asset); setInspectorTab("preview"); }}
                              className="font-bold text-slate-900 block truncate max-w-xs hover:text-violet-600 cursor-pointer"
                            >
                              {asset.title}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono truncate block max-w-xs">{asset.filename || asset.url}</span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5">
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {asset.folder || "general"}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <div className="space-y-0.5 text-[10px]">
                          <span className="font-bold text-violet-700 block">{asset.fileType}</span>
                          <span className="text-slate-400 font-mono block">{asset.providerKey || "LOCAL"}</span>
                        </div>
                      </td>

                      <td className="p-3.5 font-mono text-[11px] text-slate-700">
                        {formatBytes(asset.fileSize)}
                      </td>

                      <td className="p-3.5 text-[11px] text-slate-500">
                        {new Date(asset.createdAt).toLocaleDateString('ar-EG')}
                      </td>

                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {asset.url && (
                            <button
                              onClick={() => copyToClipboard(asset.url!, `tbl_${asset.id}`)}
                              className="p-1.5 text-slate-500 hover:text-violet-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                              title="نسخ الرابط"
                            >
                              {copiedKey === `tbl_${asset.id}` ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                            </button>
                          )}
                          <button
                            onClick={() => { setActiveInspectorAsset(asset); setInspectorTab("preview"); }}
                            className="p-1.5 text-slate-500 hover:text-violet-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            title="تفاصيل"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setAssetToDelete(asset)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* SERVER-SIDE PAGINATION CONTROLS */}
      {pagination && pagination.totalPages > 0 && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4 dir-rtl">
          <div className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
            <span>الصفحة</span>
            <span className="text-slate-900 font-extrabold font-mono bg-violet-50 text-violet-700 px-2 py-0.5 rounded-lg border border-violet-100">{pagination.page}</span>
            <span>من أصل</span>
            <span className="text-slate-900 font-extrabold font-mono">{pagination.totalPages}</span>
            <span className="text-slate-400 font-medium mr-2">({pagination.totalItems} أصل رقمي)</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Previous Page Button */}
            <button
              disabled={!pagination.hasPrevPage || loading}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>

            {/* Page Number Buttons */}
            <div className="flex items-center gap-1 font-mono text-xs">
              {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                let pageNum = i + 1;
                if (pagination.totalPages > 5) {
                  if (currentPage > 3 && currentPage < pagination.totalPages - 1) {
                    pageNum = currentPage - 2 + i;
                  } else if (currentPage >= pagination.totalPages - 1) {
                    pageNum = pagination.totalPages - 4 + i;
                  }
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded-xl font-bold transition-all cursor-pointer ${
                      currentPage === pageNum
                        ? "bg-violet-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            {/* Next Page Button */}
            <button
              disabled={!pagination.hasNextPage || loading}
              onClick={() => setCurrentPage(prev => Math.min(pagination.totalPages, prev + 1))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* INSPECTOR DRAWER FOR SELECTED ASSET */}
      {activeInspectorAsset && (
        <div className="fixed inset-y-0 left-0 z-50 w-full max-w-lg bg-white border-r border-slate-200 shadow-2xl overflow-y-auto space-y-5 dir-rtl animate-in slide-in-from-left duration-300">
          
          {/* Drawer Header */}
          <div className="sticky top-0 bg-white/90 backdrop-blur-md z-10 p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-violet-50 text-violet-600 rounded-xl">
                <Eye className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-sm">تفاصيل ومعاينة الأصل</h3>
                <p className="text-[10px] text-slate-500 font-mono">{activeInspectorAsset.id}</p>
              </div>
            </div>

            <button 
              onClick={() => setActiveInspectorAsset(null)} 
              className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-5 pt-0">
            {/* Drawer Tabs */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl text-xs font-bold">
              <button
                onClick={() => setInspectorTab("preview")}
                className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  inspectorTab === "preview" ? "bg-white text-slate-900 shadow-xs font-extrabold" : "text-slate-600"
                }`}
              >
                <Eye className="w-4 h-4" />
                <span>المعاينة والروابط</span>
              </button>

              <button
                onClick={() => {
                  setEditForm({
                    title: activeInspectorAsset.title || "",
                    altText: activeInspectorAsset.altText || "",
                    folder: activeInspectorAsset.folder || "general",
                    tags: activeInspectorAsset.tags || "",
                    description: activeInspectorAsset.description || "",
                  });
                  setInspectorTab("edit");
                }}
                className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  inspectorTab === "edit" ? "bg-white text-slate-900 shadow-xs font-extrabold" : "text-slate-600"
                }`}
              >
                <Edit3 className="w-4 h-4" />
                <span>تعديل البيانات</span>
              </button>
            </div>

            {inspectorTab === "preview" ? (
              <div className="space-y-5">
                
                {/* Asset Media Player / Preview */}
                <div className="w-full aspect-video rounded-2xl bg-slate-950 overflow-hidden flex items-center justify-center border border-slate-800 shadow-inner relative">
                  {activeInspectorAsset.fileType === "IMAGE" && activeInspectorAsset.url ? (
                    <img src={activeInspectorAsset.url} alt={activeInspectorAsset.title} className="w-full h-full object-contain" />
                  ) : activeInspectorAsset.fileType === "VIDEO" ? (
                    activeInspectorAsset.playbackUrl ? (
                      <iframe src={activeInspectorAsset.playbackUrl} className="w-full h-full border-0" allowFullScreen />
                    ) : (
                      <div className="text-center text-indigo-400 p-4">
                        <Film className="w-12 h-12 mx-auto mb-2" />
                        <p className="text-xs font-bold">فيديو مسجل ({activeInspectorAsset.resolution || "1080p"})</p>
                      </div>
                    )
                  ) : activeInspectorAsset.fileType === "AUDIO" && activeInspectorAsset.url ? (
                    <div className="p-4 w-full text-center">
                      <Music className="w-10 h-10 text-amber-400 mx-auto mb-2" />
                      <audio controls src={activeInspectorAsset.url} className="w-full mt-2" />
                    </div>
                  ) : (
                    <div className="text-center text-sky-400 p-4">
                      <FileText className="w-12 h-12 mx-auto mb-2" />
                      <p className="text-xs font-bold">{activeInspectorAsset.mimeType || "مستند تعليمي"}</p>
                    </div>
                  )}
                </div>

                {/* Quick Copy Link Bar */}
                {activeInspectorAsset.url && (
                  <div className="space-y-2 bg-violet-50/60 p-3.5 rounded-2xl border border-violet-100">
                    <label className="block text-xs font-extrabold text-violet-950">رابط الوصول الشفاف (Public URL):</label>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={activeInspectorAsset.url}
                        className="flex-grow text-[11px] font-mono px-3 py-2 rounded-xl bg-white border border-violet-200 text-slate-800 outline-none"
                      />
                      <button
                        onClick={() => copyToClipboard(activeInspectorAsset.url!, "drawer_url")}
                        className="px-3.5 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                      >
                        {copiedKey === "drawer_url" ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedKey === "drawer_url" ? "تم" : "نسخ"}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* HLS / Playback Link if Video */}
                {activeInspectorAsset.playbackUrl && (
                  <div className="space-y-2 bg-indigo-50/60 p-3.5 rounded-2xl border border-indigo-100">
                    <label className="block text-xs font-extrabold text-indigo-950">رابط التشغيل المشفر (Playback Embed):</label>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={activeInspectorAsset.playbackUrl}
                        className="flex-grow text-[11px] font-mono px-3 py-2 rounded-xl bg-white border border-indigo-200 text-slate-800 outline-none"
                      />
                      <button
                        onClick={() => copyToClipboard(activeInspectorAsset.playbackUrl!, "drawer_playback")}
                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                      >
                        {copiedKey === "drawer_playback" ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedKey === "drawer_playback" ? "تم" : "نسخ"}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Metadata Summary List */}
                <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 text-xs">
                  <div className="flex justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-slate-500 font-bold">عنوان الأصل:</span>
                    <span className="font-bold text-slate-900">{activeInspectorAsset.title}</span>
                  </div>

                  <div className="flex justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-slate-500 font-bold">اسم الملف بالسيرفر:</span>
                    <span className="font-mono text-slate-700 text-[11px] truncate max-w-[200px] dir-ltr text-right">
                      {activeInspectorAsset.filename || activeInspectorAsset.url || "—"}
                    </span>
                  </div>

                  <div className="flex justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-slate-500 font-bold">الكلمات المفتاحية:</span>
                    {activeInspectorAsset.tags ? (
                      <div className="flex flex-wrap justify-end gap-1">
                        {activeInspectorAsset.tags.split(",").map(t => t.trim()).filter(Boolean).map((tag, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-violet-100 text-violet-800 border border-violet-200"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </div>

                  {activeInspectorAsset.description && (
                    <div className="border-b border-slate-200/60 pb-2 space-y-1">
                      <span className="text-slate-500 font-bold block">الوصف والملاحظات:</span>
                      <p className="text-slate-700 leading-relaxed bg-white p-2.5 rounded-xl border border-slate-200/60 text-[11px]">
                        {activeInspectorAsset.description}
                      </p>
                    </div>
                  )}

                  <div className="flex justify-between border-b border-slate-200/60 pb-2 font-mono">
                    <span className="text-slate-500 font-bold">حجم الملف:</span>
                    <span className="text-slate-800">{formatBytes(activeInspectorAsset.fileSize)}</span>
                  </div>

                  <div className="flex justify-between border-b border-slate-200/60 pb-2 font-mono">
                    <span className="text-slate-500 font-bold">المجلد:</span>
                    <span className="text-slate-800">{activeInspectorAsset.folder || "general"}</span>
                  </div>

                  <div className="flex justify-between border-b border-slate-200/60 pb-2 font-mono">
                    <span className="text-slate-500 font-bold">المزود:</span>
                    <span className="text-violet-700 font-bold">{activeInspectorAsset.providerKey || "LOCAL"}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-500 font-bold">تاريخ الإنشاء:</span>
                    <span className="text-slate-700">{new Date(activeInspectorAsset.createdAt).toLocaleString('ar-EG')}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
                  <button
                    onClick={() => setAssetToDelete(activeInspectorAsset)}
                    className="w-full py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف الأصل الرقمي</span>
                  </button>
                </div>

              </div>
            ) : (
              /* Inline Edit Form in Drawer */
              <form onSubmit={handleSaveAssetEdit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسم/عنوان الأصل الرقمي:</label>
                  <input
                    type="text"
                    required
                    value={editForm.title}
                    onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                    placeholder="عنوان واضح للأصل..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none font-bold focus:border-violet-500 focus:bg-white transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">المجلد الفئوي:</label>
                    <select
                      value={editForm.folder}
                      onChange={e => setEditForm({ ...editForm, folder: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none font-bold"
                    >
                      <option value="general">عام (general)</option>
                      <option value="courses">الدورات (courses)</option>
                      <option value="products">المنتجات (products)</option>
                      <option value="settings">الإعدادات (settings)</option>
                      <option value="documents">الوثائق والمستندات (documents)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">النص البديل (SEO):</label>
                    <input
                      type="text"
                      value={editForm.altText}
                      onChange={e => setEditForm({ ...editForm, altText: e.target.value })}
                      placeholder="وصف الصورة محركات البحث"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">الكلمات المفتاحية (Tags):</label>
                  <input
                    type="text"
                    value={editForm.tags}
                    onChange={e => setEditForm({ ...editForm, tags: e.target.value })}
                    placeholder="مثال: غلاف, تصميم, ai"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">الوصف والملاحظات:</label>
                  <textarea
                    rows={4}
                    value={editForm.description}
                    onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                    placeholder="ملاحظات تفصيلية أو وصف الملف..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none resize-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl shadow-md cursor-pointer transition-all flex items-center justify-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>حفظ التغييرات</span>
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

      {/* ADVANCED UPLOAD MODAL */}
      <Portal>
        {showUploadModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in duration-200 max-h-[90vh] overflow-y-auto">
              
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-violet-50 text-violet-600 rounded-2xl">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 text-base">مركز رفع وإضافة أصول المنصة العامة</h3>
                    <p className="text-[11px] text-slate-500 font-medium">دعم الرفع المباشر والمجزأ للأصول الرقمية</p>
                  </div>
                </div>

                <button onClick={() => setShowUploadModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <DigitalAssetUploadCenter
                onUploadComplete={(newAsset) => {
                  mutate();
                  loadPlatformStats();
                  if (newAsset) {
                    setMsg({ type: "success", text: `تم رفع وتوثيق الأصل الرقمي "${newAsset.title}" بنجاح!` });
                  }
                }}
              />
            </div>
          </div>
        )}
      </Portal>

      {/* EDIT ASSET STANDALONE MODAL */}
      <Portal>
        {showEditModal && activeInspectorAsset && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in duration-200 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                  <Edit3 className="w-5 h-5 text-violet-600" />
                  <span>تعديل وتخصيص بيانات الأصل الرقمي</span>
                </h3>
                <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveAssetEdit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسم/عنوان الأصل الرقمي:</label>
                  <input
                    type="text"
                    required
                    value={editForm.title}
                    onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                    placeholder="مثال: صورة غلاف دورة الذكاء الاصطناعي"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none font-bold focus:border-violet-500 focus:bg-white transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">المجلد الفئوي:</label>
                    <select
                      value={editForm.folder}
                      onChange={e => setEditForm({ ...editForm, folder: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none font-bold"
                    >
                      <option value="general">عام (general)</option>
                      <option value="courses">الدورات (courses)</option>
                      <option value="products">المنتجات (products)</option>
                      <option value="settings">الإعدادات (settings)</option>
                      <option value="documents">الوثائق والمستندات (documents)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">النص البديل (Alt Text - SEO):</label>
                    <input
                      type="text"
                      value={editForm.altText}
                      onChange={e => setEditForm({ ...editForm, altText: e.target.value })}
                      placeholder="وصف الصورة لمحركات البحث"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">الكلمات المفتاحية والعلامات (Tags):</label>
                  <input
                    type="text"
                    value={editForm.tags}
                    onChange={e => setEditForm({ ...editForm, tags: e.target.value })}
                    placeholder="افصل بين الكلمات بفاصلة، مثال: غلاف, تصميم, ai"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">الوصف والملاحظات:</label>
                  <textarea
                    rows={3}
                    value={editForm.description}
                    onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                    placeholder="أضف ملاحظات تفصيلية أو وصفاً أصلياً للملف..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 outline-none resize-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>حفظ وتحديث البيانات</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* SINGLE DELETE CONFIRMATION MODAL */}
      <Portal>
        {assetToDelete && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center gap-3 text-rose-600 pb-2 border-b border-slate-100">
                <div className="p-2.5 bg-rose-50 rounded-2xl">
                  <AlertTriangle className="w-6 h-6 text-rose-600" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">تأكيد حذف الأصل الرقمي</h3>
                  <p className="text-[11px] text-slate-500 font-medium">فحص الأمان والتحقق من الارتباطات في المنصة</p>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 flex items-center gap-3">
                {assetToDelete.fileType === "IMAGE" && assetToDelete.url ? (
                  <img src={assetToDelete.url} alt="" className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-slate-200 flex items-center justify-center shrink-0">
                    <FolderGit2 className="w-6 h-6 text-slate-500" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-xs text-slate-900 truncate">{assetToDelete.title}</p>
                  <p className="text-[10px] text-slate-500 truncate dir-ltr text-right">{assetToDelete.filename || assetToDelete.url}</p>
                </div>
              </div>

              {/* Cross-Entity References Verification Block */}
              {isCheckingRefs ? (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-center gap-2.5 text-xs text-slate-600 font-bold">
                  <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
                  <span>جاري فحص الارتباطات والمراجع النشطة عبر المنصة...</span>
                </div>
              ) : refInfo && refInfo.hasReferences ? (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>تنبيه أمني: الأصل مرتبط حالياً بـ ({refInfo.totalReferences}) عنصر في المنصة</span>
                  </div>

                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {refInfo.references.map((r, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-white/80 p-2 rounded-xl border border-amber-200/60 text-[11px]">
                        <span className="font-bold text-slate-800 truncate max-w-[240px]">{r.title || r.id}</span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                          {r.entityType === "Course"
                            ? "دورة تدريبية"
                            : r.entityType === "Lesson"
                            ? "درس / محاضرة"
                            : r.entityType === "Product"
                            ? "منتج رقمي"
                            : r.entityType === "Category"
                            ? "تصنيف"
                            : r.entityType === "Portfolio"
                            ? "معرض أعمال"
                            : r.entityType === "SiteSettings"
                            ? "إعدادات الموقع"
                            : r.entityType === "CertificateTemplate"
                            ? "نموذج شهادة"
                            : r.entityType === "User"
                            ? "صورة مستخدم"
                            : "عنصر مرتبط"}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-amber-800 font-medium">
                    حذف هذا الملف قد يؤدي لظهور صور مكسورة أو فقدان روابط في العناصر المرتبطة أعلاه.
                  </p>
                </div>
              ) : refInfo && refInfo.isSafeToDelete ? (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-900 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>آمن للحذف: لا توجد أي دورات أو دروس أو عناصر مرتبطة بهذا الأصل حالياً.</span>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setAssetToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all"
                >
                  إلغاء
                </button>

                {refInfo?.hasReferences ? (
                  <button
                    onClick={() => confirmDeleteSingle(true)}
                    disabled={isDeleting || isCheckingRefs}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-2"
                  >
                    {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />}
                    <span>تأكيد الحذف الإجباري</span>
                  </button>
                ) : (
                  <button
                    onClick={() => confirmDeleteSingle(false)}
                    disabled={isDeleting || isCheckingRefs}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-2"
                  >
                    {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    <span>حذف نهائياً</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Portal>

      {/* BULK DELETE CONFIRMATION MODAL */}
      <Portal>
        {showBulkDeleteModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
              <div className="flex items-center gap-3 text-rose-600 pb-2 border-b border-slate-100">
                <div className="p-2.5 bg-rose-50 rounded-2xl">
                  <Trash2 className="w-6 h-6 text-rose-600" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">حذف جماعي للأصول المحددة</h3>
                  <p className="text-[11px] text-slate-500 font-medium">سيتم حذف {selectedAssetIds.length} أصل رقمي محدد</p>
                </div>
              </div>

              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                هل أنت متأكد من رغبتك في حذف <strong className="text-slate-900">{selectedAssetIds.length}</strong> أصل رقمي بشكل نهائي من المكتبة والسيرفر؟
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setShowBulkDeleteModal(false)}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all"
                >
                  إلغاء
                </button>
                <button
                  onClick={confirmBulkDelete}
                  disabled={isDeleting}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-2"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>تأكيد الحذف الجماعي</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Portal>

    </div>
  );
};

export default PlatformAssetsView;
