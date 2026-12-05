import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldAlert,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Monitor,
  Globe,
  UserCheck,
  XCircle,
  Search,
  UserX,
  ShieldCheck,
  Activity,
  Users,
  Radio,
  Clock,
  Copy,
  Check,
  LayoutGrid,
  List,
  Info,
  Sparkles,
  Smartphone,
  Laptop,
  X,
  Shield,
  Zap,
  ChevronLeft,
  ExternalLink,
} from "lucide-react";
import { ActivePlaybackSession } from "./sessions.types.js";
import { useActiveSessions, revokeSession, revokeAllUserSessions } from "./sessions.service.js";
import { useUi } from "@client/context/UiContext";
import Portal from "@client/components/Portal";

export const SessionsControlView: React.FC = () => {
  const { confirm, toast } = useUi();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingUser, setRevokingUser] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Pagination & Server Query State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // UI state
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [filterTab, setFilterTab] = useState<"PLAYBACK" | "WEB" | "ALL" | "MULTI" | "RECENT">("PLAYBACK");
  const [autoRefresh, setAutoRefresh] = useState<boolean>(false);
  const [selectedSession, setSelectedSession] = useState<ActivePlaybackSession | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Debounce search input to eliminate duplicate rapid API calls on keystrokes
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Reset page when debounced search or filter tab changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterTab]);

  // SWR Hook with auto-refresh interval and server query params
  const {
    sessions,
    pagination,
    kpis,
    userSessionCounts,
    isLoading: loading,
    mutate: reloadSessions,
  } = useActiveSessions(
    { page, limit: pageSize, search: debouncedSearch, filterTab },
    autoRefresh ? 12000 : 0
  );

  const handleRevoke = async (sessionId: string) => {
    if (!(await confirm("هل أنت متأكد من إنهاء جلسة البث الحالية وتفريغ المستخدم فوراً؟"))) return;
    try {
      setRevokingId(sessionId);
      setMsg(null);
      await revokeSession(sessionId);
      toast("تم إنهاء الجلسة وإبطال التوكن بنجاح!", "success");
      await reloadSessions();
      if (selectedSession?.id === sessionId) setSelectedSession(null);
    } catch (err: any) {
      toast(err.message || "فشل إنهاء الجلسة", "error");
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllUser = async (userKey: string, fallbackSessionId?: string) => {
    if (!(await confirm(`هل أنت متأكد من إنهاء وحظر جميع الجلسات النشطة لهذا الطالب (${userKey}) دفعة واحدة؟`))) return;
    try {
      setRevokingUser(userKey);
      setMsg(null);
      await revokeAllUserSessions(userKey);
      toast(`تم إنهاء كافة جلسات وتوكنات البث للمستخدم (${userKey}) بنجاح!`, "success");
      await reloadSessions();
      if (selectedSession?.userId === userKey || selectedSession?.userEmail === userKey || selectedSession?.id === fallbackSessionId) {
        setSelectedSession(null);
      }
    } catch (err: any) {
      toast(err.message || "فشل إنهاء جلسات المستخدم", "error");
    } finally {
      setRevokingUser(null);
    }
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(label);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Extract server-computed KPIs
  const playbackCount = kpis?.playbackCount || 0;
  const webCount = kpis?.webCount || 0;
  const uniqueUsersCount = kpis?.uniqueUsersCount || 0;
  const uniqueIpsCount = kpis?.uniqueIpsCount || 0;
  const multiSessionUsersCount = kpis?.multiSessionUsersCount || 0;
  const totalSessionsCount = kpis?.totalSessions || 0;

  // Render direct sessions from server pagination
  const filteredSessions = sessions;

  const getDeviceIcon = (ua?: string) => {
    if (!ua) return <Monitor className="w-4 h-4 text-slate-400" />;
    const lower = ua.toLowerCase();
    if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone")) {
      return <Smartphone className="w-4 h-4 text-amber-500" />;
    }
    if (lower.includes("mac") || lower.includes("windows") || lower.includes("linux")) {
      return <Laptop className="w-4 h-4 text-indigo-500" />;
    }
    return <Monitor className="w-4 h-4 text-slate-400" />;
  };

  const formatHeartbeatTime = (dateStr?: string) => {
    if (!dateStr) return "نشط الآن";
    try {
      const d = new Date(dateStr);
      const diffSec = Math.floor((new Date().getTime() - d.getTime()) / 1000);
      if (diffSec < 8) return "نشط الآن";
      if (diffSec < 60) return `قبل ${diffSec} ثانية`;
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `قبل ${diffMin} دقيقة`;
      return d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return dateStr;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 dir-rtl text-slate-800 font-sans px-2 sm:px-0" id="sessions-control-view">
      {/* Executive Hero Banner Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 border border-slate-200/90 shadow-xs relative overflow-hidden">
        {/* Subtle Accent Glow Top Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-rose-500 to-amber-500 absolute top-0 right-0 left-0" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 relative z-10">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] sm:text-xs font-black border border-rose-200/70 shadow-2xs">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600 animate-pulse shrink-0" />
                <span>Zero-Trust Session Security Control</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs font-extrabold border border-emerald-200/70">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
                <span>مراقبة الاتصالات اللحظية نشطة</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight leading-tight">
              إدارة الجلسات اللحظية وإلغاء التصاريح المشبوهة
            </h1>

            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-medium">
              تتيح لك هذه اللوحة مراقبة اتصالات الطلاب النشطة بخصائص حظر الحسابات المتزامنة (Account Sharing Mitigation)، ومنع القفز الجغرافي أو تكرار بصمات الأجهزة اللحظية لحماية أصول الفيديو والمحتوى التعليمي.
            </p>
          </div>

          {/* Quick Refresh & Auto Poll Trigger */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 self-start lg:self-center w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`flex-1 sm:flex-none px-3 py-2.5 rounded-xl sm:rounded-2xl border text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                autoRefresh
                  ? "bg-indigo-50 border-indigo-300 text-indigo-700 shadow-2xs"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
              title="تفعيل/تعطيل التحديث التلقائي كل 12 ثانية"
            >
              <Radio className={`w-3.5 h-3.5 shrink-0 ${autoRefresh ? "text-indigo-600 animate-pulse" : "text-slate-400"}`} />
              <span>تحديث تلقائي: {autoRefresh ? "مُفعل" : "معطل"}</span>
            </button>

            <button
              type="button"
              onClick={() => reloadSessions()}
              id="refresh-sessions-btn"
              disabled={loading}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl sm:rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition-all shadow-md shadow-slate-900/10 active:scale-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              title="إعادة جلب الجلسات الآن"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث البيانات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating System Notification Toast */}
      <AnimatePresence>
        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-between gap-3 border shadow-md ${
              msg.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900 shadow-emerald-500/5"
                : "bg-rose-50 border-rose-200 text-rose-900 shadow-rose-500/5"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {msg.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span className="leading-snug">{msg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMsg(null)}
              className="p-1 rounded-lg hover:bg-black/5 text-slate-500 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Executive Key Metrics & Telemetry Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Active Sessions */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>إجمالي الجلسات النشطة</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 shrink-0">
              <Radio className="w-4 h-4 animate-pulse" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{totalSessionsCount || sessions.length}</span>
            <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200/60">
              بث مباشر
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">اتصالات نشطة داخل مشغل الفيديوهات</p>
        </div>

        {/* KPI 2: Connected Unique Students */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>الطلاب الفريدون المباشرون</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{uniqueUsersCount}</span>
            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200/60">
              طالب متصل
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">حسابات مستخدمين ذات جلسة نشطة</p>
        </div>

        {/* KPI 3: Unique IP Addresses */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>عناوين الشبكة (IP Addresses)</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{uniqueIpsCount}</span>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
              عنوان IP
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">شبكات اتصال موثقة ومراقبة</p>
        </div>

        {/* KPI 4: Multi-Session Alerts */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>تنبيهات الجلسات المتعددة</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-2xl sm:text-3xl font-black ${multiSessionUsersCount > 0 ? "text-amber-600" : "text-slate-900"}`}>
              {multiSessionUsersCount}
            </span>
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                multiSessionUsersCount > 0
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {multiSessionUsersCount > 0 ? "تنبيه مشاركة" : "آمن تماماً"}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">طلاب يتصلون بأكثر من جهاز متزامن</p>
        </div>
      </div>

      {/* Filter, Search & Layout View Control Bar */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute right-3.5 top-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث باسم الطالب، معرف ID، عنوان IP، أو اسم الدرس والدورة..."
              className="w-full text-xs sm:text-sm pr-10 pl-9 py-2.5 rounded-xl sm:rounded-2xl border border-slate-200/90 bg-slate-50/70 text-slate-900 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all font-medium"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute left-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            {/* Quick Filter Tabs */}
            <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl sm:rounded-2xl border border-slate-200/80 overflow-x-auto w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setFilterTab("PLAYBACK")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  filterTab === "PLAYBACK"
                    ? "bg-rose-600 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>بث مباشر (مشاهدة)</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${filterTab === "PLAYBACK" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                  {playbackCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilterTab("WEB")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  filterTab === "WEB"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>جلسات الويب</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${filterTab === "WEB" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                  {webCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilterTab("MULTI")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                  filterTab === "MULTI"
                    ? "bg-amber-500 text-white shadow-2xs"
                    : "text-slate-600 hover:text-amber-700"
                }`}
              >
                <span>تنبيهات المشاركة</span>
                {multiSessionUsersCount > 0 && (
                  <span className="bg-amber-900/30 text-white px-1.5 py-0.5 rounded-full text-[10px] font-mono">
                    {multiSessionUsersCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setFilterTab("ALL")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  filterTab === "ALL"
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                كافة الاتصالات ({totalSessionsCount || sessions.length})
              </button>

              <button
                type="button"
                onClick={() => setFilterTab("RECENT")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  filterTab === "RECENT"
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                الجديدة (ساعة)
              </button>
            </div>

            {/* Layout View Mode Switcher (Visible on mobile and desktop) */}
            <div className="flex items-center gap-1 p-1 bg-slate-100/80 rounded-xl sm:rounded-2xl border border-slate-200/80 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`p-2 rounded-lg sm:rounded-xl transition-all cursor-pointer ${
                  viewMode === "table" ? "bg-white text-indigo-600 shadow-2xs font-bold" : "text-slate-500 hover:text-slate-800"
                }`}
                title="عرض الجدول المتقدم"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg sm:rounded-xl transition-all cursor-pointer ${
                  viewMode === "grid" ? "bg-white text-indigo-600 shadow-2xs font-bold" : "text-slate-500 hover:text-slate-800"
                }`}
                title="عرض البطاقات التفاعلية"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Sessions Content */}
      {loading ? (
        /* Loading Skeleton Grid */
        <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-2xs text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 mx-auto flex items-center justify-center border border-indigo-100 animate-bounce">
            <RefreshCw className="w-6 h-6 animate-spin" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-900">جاري فحص وتحديث الجلسات المباشرة...</h3>
            <p className="text-xs text-slate-500 mt-1">يتم التحقق من توكنات البث وبصمات الشبكة في قاعدة البيانات</p>
          </div>
        </div>
      ) : filteredSessions.length === 0 ? (
        /* Empty State Card */
        <div className="bg-white rounded-3xl p-10 border border-slate-200/80 shadow-2xs text-center space-y-4">
          <div className="w-14 h-14 rounded-3xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center border border-slate-200">
            <ShieldCheck className="w-7 h-7 text-emerald-500" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-extrabold text-slate-900 text-base">لا توجد جلسات بث نشطة حالياً مطابقة للشروط</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              جميع الاتصالات الحالية آمنة، أو أنه لا توجد جلسات مفتوحة مطابقة لمعايير البحث المحددة.
            </p>
          </div>
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all cursor-pointer"
            >
              إلغاء تصفية البحث
            </button>
          )}
        </div>
      ) : viewMode === "table" ? (
        /* Mode 1: Executive Professional Responsive Table View */
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 overflow-hidden shadow-2xs">
          {/* Desktop & Tablet Full Table (Visible on md screens and up) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[768px]">
              <thead className="bg-slate-50/90 text-slate-700 font-extrabold border-b border-slate-200/80">
                <tr>
                  <th className="p-3.5 sm:p-4 pr-6">الطالب والمعرف (Student)</th>
                  <th className="p-3.5 sm:p-4">الدرس والدورة (Context)</th>
                  <th className="p-3.5 sm:p-4">عنوان IP والشبكة</th>
                  <th className="p-3.5 sm:p-4">الجهاز والنظام (Fingerprint)</th>
                  <th className="p-3.5 sm:p-4">آخر نبضة (Heartbeat)</th>
                  <th className="p-3.5 sm:p-4 pl-6 text-left">إجراءات الحظر والإنهاء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSessions.map((session) => {
                  const userKey = session.userId || session.userEmail || session.ipAddress || "guest";
                  const isMultiUser = (userSessionCounts[userKey] || 0) > 1;
                  const displayLesson = session.lesson?.title || session.lessonTitle || "جلسة بث / عرض عام";
                  const displayCourse = session.lesson?.module?.course?.title || session.courseTitle || "المنصة التعليمية";

                  return (
                    <tr
                      key={session.id}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                      onClick={() => setSelectedSession(session)}
                    >
                      {/* Student Column */}
                      <td className="p-3.5 sm:p-4 pr-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                            <UserCheck className="w-5 h-5 text-indigo-600" />
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-900 text-xs hover:text-indigo-600 transition-colors">
                                {session.userName || session.userId || "طالب"}
                              </span>
                              {session.type === "WEB" ? (
                                <span className="bg-blue-50 text-blue-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-blue-200/80 shrink-0">
                                  جلسة متصفح
                                </span>
                              ) : (
                                <span className="bg-rose-50 text-rose-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-rose-200/80 shrink-0">
                                  بث مباشر
                                </span>
                              )}
                              {isMultiUser && (
                                <span className="bg-amber-100 text-amber-800 font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-amber-300/80 shrink-0">
                                  {userSessionCounts[userKey]} جلسات
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono">
                              <span className="truncate max-w-[160px]">{session.userEmail || session.userId}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopy(session.userId || session.userEmail, `id-${session.id}`);
                                }}
                                className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5 shrink-0"
                                title="نسخ معرف الطالب"
                              >
                                {copiedId === `id-${session.id}` ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Course / Lesson Column */}
                      <td className="p-3.5 sm:p-4 max-w-xs">
                        <p className="font-extrabold text-slate-900 text-xs truncate" title={displayLesson}>
                          {displayLesson}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5 font-medium" title={displayCourse}>
                          {displayCourse}
                        </p>
                      </td>

                      {/* IP Column */}
                      <td className="p-3.5 sm:p-4">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100/90 text-slate-800 font-mono font-bold text-[11px] border border-slate-200/70">
                          <Globe className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>{session.ipAddress || "127.0.0.1"}</span>
                          {(session.flag || session.country) && (
                            <span className="text-[10px] bg-white px-2 py-0.5 rounded-md text-slate-700 border border-slate-200 font-sans flex items-center gap-1">
                              <span>{session.flag || "🌐"}</span>
                              <span>{session.country}</span>
                              {session.city && <span className="text-slate-400">({session.city})</span>}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Device & UA Column */}
                      <td className="p-3.5 sm:p-4 max-w-xs">
                        <div className="flex items-center gap-2">
                          {getDeviceIcon(session.userAgent)}
                          <div className="truncate">
                            <span
                              className="font-mono text-[11px] text-slate-700 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200/60 block truncate max-w-[140px]"
                              title={session.deviceFingerprint || "مجهول"}
                            >
                              {session.deviceFingerprint || "بصمة غير محددة"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Heartbeat Column */}
                      <td className="p-3.5 sm:p-4">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                          <span className="font-extrabold text-slate-800 text-[11px]">
                            {formatHeartbeatTime(session.lastHeartbeatAt || session.lastHeartbeat)}
                          </span>
                        </div>
                      </td>

                      {/* Action Triggers */}
                      <td className="p-3.5 sm:p-4 pl-6 text-left" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2 justify-end">
                          {/* Revoke Single Session Button */}
                          <button
                            type="button"
                            onClick={() => handleRevoke(session.id)}
                            disabled={revokingId === session.id}
                            id={`revoke-session-${session.id}`}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white font-extrabold text-[11px] border border-rose-200/80 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-95 disabled:opacity-50 shrink-0"
                            title="إنهاء هذه الجلسة وتفريغ التوكن فوراً"
                          >
                            {revokingId === session.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            <span>إنهاء الجلسة</span>
                          </button>

                          {/* Revoke All User Sessions Button */}
                          <button
                            type="button"
                            onClick={() => handleRevokeAllUser(session.userId || session.userEmail || session.id, session.id)}
                            disabled={revokingUser === (session.userId || session.userEmail || session.id)}
                            id={`revoke-user-${session.id}`}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white font-extrabold text-[11px] transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 disabled:opacity-50 shrink-0"
                            title="إنهاء كافة جلسات هذا الطالب من جميع الأجهزة والمشغلات"
                          >
                            {revokingUser === (session.userId || session.userEmail || session.id) ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <UserX className="w-3.5 h-3.5 text-rose-400" />
                            )}
                            <span>حظر الكل</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Responsive Rows View (Visible on screens below md) */}
          <div className="block md:hidden divide-y divide-slate-100">
            {filteredSessions.map((session) => {
              const isMultiUser = (userSessionCounts[session.userId] || 0) > 1;
              const displayLesson = session.lesson?.title || session.lessonTitle || "جلسة بث / عرض عام";
              const displayCourse = session.lesson?.module?.course?.title || session.courseTitle || "المنصة التعليمية";

              return (
                <div
                  key={session.id}
                  className="p-4 space-y-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
                  onClick={() => setSelectedSession(session)}
                >
                  {/* Top Row: User Avatar, Name, Email, Copy & Multi-Session Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center shrink-0">
                        <UserCheck className="w-4 h-4 text-indigo-600" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-slate-900 text-xs">
                            {session.userName || session.userId}
                          </span>
                          {isMultiUser && (
                            <span className="bg-amber-100 text-amber-800 font-mono text-[9px] font-black px-2 py-0.5 rounded-full border border-amber-300/80">
                              {userSessionCounts[session.userId]} جلسات
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                          <span className="truncate max-w-[150px]">{session.userEmail || session.userId}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(session.userId, `id-${session.id}`);
                            }}
                            className="text-slate-400 hover:text-indigo-600 p-0.5 shrink-0"
                          >
                            {copiedId === `id-${session.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200/60 flex items-center gap-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      {formatHeartbeatTime(session.lastHeartbeatAt || session.lastHeartbeat)}
                    </span>
                  </div>

                  {/* Middle Info Block */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                    <div>
                      <span className="text-[9px] font-extrabold text-slate-400 block uppercase">الدرس / الدورة:</span>
                      <p className="font-bold text-slate-800 truncate" title={displayLesson}>
                        {displayLesson}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{displayCourse}</p>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-1 text-slate-700 font-mono">
                        <Globe className="w-3 h-3 text-indigo-500 shrink-0" />
                        <span className="font-bold">{session.ipAddress || "127.0.0.1"}</span>
                        {session.country && (
                          <span className="text-[9px] bg-white px-1 rounded text-slate-500 border border-slate-200">
                            {session.country}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-slate-600 font-mono text-[10px]">
                        {getDeviceIcon(session.userAgent)}
                        <span className="truncate">{session.deviceFingerprint || "بصمة غير محددة"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Actions Row */}
                  <div className="flex items-center justify-between gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setSelectedSession(session)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Info className="w-3.5 h-3.5 text-indigo-600" />
                      <span>التفاصيل</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRevoke(session.id)}
                        disabled={revokingId === session.id}
                        id={`revoke-session-m-${session.id}`}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white font-extrabold text-[11px] border border-rose-200/80 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        {revokingId === session.id ? "جاري..." : "إنهاء الجلسة"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRevokeAllUser(session.userId)}
                        disabled={revokingUser === session.userId}
                        id={`revoke-user-m-${session.userId}`}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white font-extrabold text-[11px] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        {revokingUser === session.userId ? "جاري..." : "حظر الكل"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Mode 2: Interactive Grid Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSessions.map((session) => {
            const isMultiUser = (userSessionCounts[session.userId] || 0) > 1;
            const displayLesson = session.lesson?.title || session.lessonTitle || "جلسة بث / عرض عام";
            const displayCourse = session.lesson?.module?.course?.title || session.courseTitle || "المنصة التعليمية";

            return (
              <motion.div
                key={session.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-2xs space-y-4 hover:border-indigo-300 transition-all flex flex-col justify-between relative group"
              >
                <div className="space-y-3">
                  {/* Top Card Header */}
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold border border-indigo-100 shrink-0">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-xs text-slate-900">{session.userName || session.userId}</h4>
                        <p className="text-[11px] text-slate-500 font-mono">{session.userEmail || session.userId}</p>
                      </div>
                    </div>

                    {isMultiUser && (
                      <span className="bg-amber-100 text-amber-800 text-[10px] font-black px-2.5 py-1 rounded-full border border-amber-300/80">
                        {userSessionCounts[session.userId]} جلسات متزامنة
                      </span>
                    )}
                  </div>

                  {/* Course & Lesson Info */}
                  <div className="space-y-1 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
                      محتوى البث النشط:
                    </span>
                    <p className="font-extrabold text-xs text-slate-900 truncate">{displayLesson}</p>
                    <p className="text-[11px] text-slate-500 truncate">{displayCourse}</p>
                  </div>

                  {/* Technical Telemetry Badges */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200/60 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate text-slate-800 font-bold">{session.ipAddress || "127.0.0.1"}</span>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200/60 flex items-center gap-1.5">
                      {getDeviceIcon(session.userAgent)}
                      <span className="truncate text-slate-700" title={session.deviceFingerprint}>
                        {session.deviceFingerprint ? session.deviceFingerprint.slice(0, 10) + "..." : "غير محدد"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>آخر نبضة اتصلت:</span>
                    <span className="font-extrabold text-emerald-600 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      {formatHeartbeatTime(session.lastHeartbeatAt || session.lastHeartbeat)}
                    </span>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSession(session)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Info className="w-3.5 h-3.5 text-indigo-600" />
                    <span>التفاصيل</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRevoke(session.id)}
                      disabled={revokingId === session.id}
                      id={`revoke-session-${session.id}`}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white font-extrabold text-[11px] border border-rose-200/80 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                    >
                      إنهاء
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRevokeAllUser(session.userId)}
                      disabled={revokingUser === session.userId}
                      id={`revoke-user-${session.userId}`}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white font-extrabold text-[11px] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                    >
                      حظر الكل
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modern Server-Side Pagination Controls */}
      {pagination && pagination.totalItems > 0 && (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-sans">
          {/* Items Counter Info */}
          <div className="flex flex-wrap items-center gap-1.5 text-slate-600 font-bold">
            <span>عرض العناصر من</span>
            <span className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
              {(pagination.currentPage - 1) * pagination.pageSize + 1}
            </span>
            <span>إلى</span>
            <span className="font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
              {Math.min(pagination.currentPage * pagination.pageSize, pagination.totalItems)}
            </span>
            <span>من أصل</span>
            <span className="font-mono text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-200/80 font-black">
              {pagination.totalItems}
            </span>
            <span>جلسة نشطة</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Page Size Selector */}
            <div className="flex items-center gap-1.5 text-slate-500">
              <span className="font-bold">حجم الصفحة:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-slate-50 border border-slate-200/90 rounded-xl px-2.5 py-1.5 text-slate-900 font-bold outline-none focus:border-indigo-500 transition-all cursor-pointer"
              >
                <option value={5}>5 عناصر</option>
                <option value={10}>10 عناصر</option>
                <option value={20}>20 عنصر</option>
                <option value={50}>50 عنصر</option>
                <option value={100}>100 عنصر</option>
              </select>
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!pagination.hasPrevPage || loading}
                onClick={() => setPage(1)}
                className="p-1.5 rounded-xl border border-slate-200/90 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-slate-50 transition-all cursor-pointer font-bold text-slate-700"
                title="الصفحة الأولى"
              >
                «
              </button>

              <button
                type="button"
                disabled={!pagination.hasPrevPage || loading}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-slate-50 transition-all cursor-pointer font-bold text-slate-700 flex items-center gap-1"
              >
                <span>السابق</span>
              </button>

              <span className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-extrabold shadow-2xs font-mono text-xs">
                {pagination.currentPage} / {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={!pagination.hasNextPage || loading}
                onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-slate-50 transition-all cursor-pointer font-bold text-slate-700 flex items-center gap-1"
              >
                <span>التالي</span>
              </button>

              <button
                type="button"
                disabled={!pagination.hasNextPage || loading}
                onClick={() => setPage(pagination.totalPages)}
                className="p-1.5 rounded-xl border border-slate-200/90 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-slate-50 transition-all cursor-pointer font-bold text-slate-700"
                title="الصفحة الأخيرة"
              >
                »
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Metadata Drawer Modal */}
      <Portal>
        <AnimatePresence>
          {selectedSession && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl border border-slate-200 space-y-4 sm:space-y-5 dir-rtl max-h-[90vh] overflow-y-auto relative"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-900">تفاصيل جلسة الاتصال الأمنية</h3>
                      <p className="text-[11px] sm:text-xs text-slate-500 font-mono">Session ID: {selectedSession.id}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedSession(null)}
                    className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Detailed Technical Fields */}
                <div className="space-y-3 text-xs">
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase">معلومات الطالب:</span>
                    <div className="font-bold text-slate-900">{selectedSession.userName || selectedSession.userId}</div>
                    <div className="text-slate-500 font-mono break-all">{selectedSession.userEmail || selectedSession.userId}</div>
                    <div className="text-[10px] font-mono text-indigo-600">ID: {selectedSession.userId}</div>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase">المحتوى المعروض:</span>
                    <div className="font-bold text-slate-900">{selectedSession.lesson?.title || selectedSession.lessonTitle || "عرض عام"}</div>
                    <div className="text-slate-500">{selectedSession.lesson?.module?.course?.title || selectedSession.courseTitle || "المنصة"}</div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono">
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase font-sans">عنوان الشبكة IP:</span>
                      <div className="font-bold text-slate-900">{selectedSession.ipAddress || "127.0.0.1"}</div>
                      <div className="text-[10px] text-slate-500">{selectedSession.country || "غير محدد"}</div>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase font-sans">بصمة الجهاز:</span>
                      <div className="font-bold text-slate-900 truncate" title={selectedSession.deviceFingerprint}>
                        {selectedSession.deviceFingerprint || "غير محددة"}
                      </div>
                    </div>
                  </div>

                  {selectedSession.userAgent && (
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase">User-Agent Browser Header:</span>
                      <p className="font-mono text-[11px] text-slate-600 break-all leading-relaxed">{selectedSession.userAgent}</p>
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap sm:flex-nowrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleRevoke(selectedSession.id)}
                    disabled={revokingId === selectedSession.id}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl sm:rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs transition-all shadow-md cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    إنهاء هذه الجلسة
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRevokeAllUser(selectedSession.userId)}
                    disabled={revokingUser === selectedSession.userId}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl sm:rounded-2xl bg-slate-900 hover:bg-black text-white font-extrabold text-xs transition-all shadow-md cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    حظر جميع جلسات الطالب
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>
    </div>
  );
};

export default SessionsControlView;
