import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertOctagon,
  ArrowLeftRight,
  RefreshCw,
  Search,
  X,
  Copy,
  Check,
  Globe,
  Clock,
  Zap,
  ShieldAlert,
  UserX,
  Users,
  Navigation,
  List,
  LayoutGrid,
  Info,
  ChevronLeft,
  ChevronRight,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  MapPin,
  TrendingUp,
} from "lucide-react";
import Portal from "../../../../../../components/Portal";
import { IpShiftAlert } from "../sessions.types";
import { useIpShiftAlerts } from "../sessions.service";

export const IpAlertsPage: React.FC = () => {
  // Filter & Layout Presentation States
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [severityFilter, setSeverityFilter] = useState<"ALL" | "CRITICAL" | "HIGH" | "MEDIUM">("ALL");
  const [viewMode, setViewMode] = useState<"journey" | "table">("journey");
  const [autoRefresh, setAutoRefresh] = useState<boolean>(false);
  const [selectedAlert, setSelectedAlert] = useState<IpShiftAlert | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "info"; text: string } | null>(null);

  // Search Debouncing (300ms) - Only update if changed
  useEffect(() => {
    if (searchTerm === debouncedSearch) return;
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm, debouncedSearch]);

  // SWR Hook with auto-refresh support
  const {
    alerts,
    pagination,
    kpis,
    isLoading: loading,
    mutate: reloadAlerts,
  } = useIpShiftAlerts(
    {
      page: currentPage,
      limit: pageSize,
      search: debouncedSearch,
      severity: severityFilter,
    },
    autoRefresh ? 12000 : 0
  );

  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    setCurrentPage(1);
  };

  const handleSeverityChange = (sev: "ALL" | "CRITICAL" | "HIGH" | "MEDIUM") => {
    setSeverityFilter(sev);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  const showToast = (text: string, type: "success" | "info" = "success") => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(label);
    showToast("تم نسخ البيانات إلى الحافظة بنجاح!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return "تنبيه حديث";
    try {
      const d = new Date(isoString);
      return d.toLocaleString("ar-EG", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch (e) {
      return isoString;
    }
  };

  const getSeverityBadge = (severity: "CRITICAL" | "HIGH" | "MEDIUM") => {
    switch (severity) {
      case "CRITICAL":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-rose-50 text-rose-700 border border-rose-200/80 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
            <span>خطورة حرجة (CRITICAL)</span>
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-200/80">
            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
            <span>خطورة عالية (HIGH)</span>
          </span>
        );
      case "MEDIUM":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-slate-100 text-slate-700 border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
            <span>خطورة متوسطة (MEDIUM)</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 dir-rtl text-slate-800 font-sans px-2 sm:px-0" id="ip-alerts-page">
      {/* Executive Hero Banner Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 border border-slate-200/90 shadow-xs relative overflow-hidden">
        {/* Top Gradient Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-amber-500 to-indigo-600 absolute top-0 right-0 left-0" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 relative z-10">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] sm:text-xs font-black border border-rose-200/70 shadow-2xs">
                <AlertOctagon className="w-3.5 h-3.5 text-rose-600 animate-pulse shrink-0" />
                <span>Impossible Travel & Geo-Hopping Guard</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] sm:text-xs font-extrabold border border-indigo-200/70">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>الرقابة الجغرافية وتتبع القفز المستحيل</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight leading-tight">
              رصد القفز الجغرافي السريع بين عناوين IP والدول
            </h1>

            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-medium">
              نظام إنذار مبكر لرصد تسجيلات الدخول المشبوهة من مواقع متباعدة جغرافياً في فترات زمنية مستحيلة لحماية أصول الفيديوهات والمحتوى التعليمي ضد مشاركة الحسابات.
            </p>
          </div>

          {/* Refresh & Auto Poll Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 self-start lg:self-center w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl sm:rounded-2xl border text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                autoRefresh
                  ? "bg-rose-50 border-rose-300 text-rose-700 shadow-2xs"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
              title="تفعيل/تعطيل التحديث التلقائي كل 12 ثانية"
            >
              <Radio className={`w-3.5 h-3.5 shrink-0 ${autoRefresh ? "text-rose-600 animate-pulse" : "text-slate-400"}`} />
              <span>تحديث تلقائي: {autoRefresh ? "مُفعل" : "معطل"}</span>
            </button>

            <button
              type="button"
              onClick={() => reloadAlerts()}
              disabled={loading}
              id="refresh-ip-alerts-btn"
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl sm:rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition-all shadow-md shadow-slate-900/10 active:scale-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              title="تحديث البيانات الآن"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث البيانات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating System Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            className="p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-between gap-3 border shadow-md bg-emerald-50 border-emerald-200 text-emerald-900 shadow-emerald-500/5"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{toastMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="p-1 rounded-lg hover:bg-black/5 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Telemetry Key Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Total Shift Alerts */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-rose-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>إجمالي تنبيهات القفز</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 shrink-0">
              <AlertOctagon className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{kpis.total}</span>
            <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200/60">
              قفز جغرافي
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">تسجيلات دخول متتابعة في زمن مستحيل</p>
        </div>

        {/* KPI 2: Critical Severity Alerts */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-rose-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>القفزات الحرجة (Critical)</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center border border-rose-200 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className={`text-2xl sm:text-3xl font-black ${kpis.criticalCount > 0 ? "text-rose-600" : "text-slate-900"}`}>
              {kpis.criticalCount}
            </span>
            <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200/60">
              خطر مرتفع
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">انتقال دولي بين قارتين في أقل من دقيقة</p>
        </div>

        {/* KPI 3: Impacted Unique Accounts */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>الحسابات المستهدفة</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{kpis.uniqueUsers}</span>
            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200/60">
              طالب فريد
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">مستخدمون رُصدت بحساباتهم مشاركة</p>
        </div>

        {/* KPI 4: Minimum Time Gap */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>أسرع قفز جغرافي</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">{kpis.minTimeSec}s</span>
            <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/60">
              قياسي
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">أقل زمن فاصل بين تسجيلين متتاليين</p>
        </div>
      </div>

      {/* Filter, Search & Layout View Control Bar */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="بحث باسم الطالب، البريد الإلكتروني، عنوان IP، الدولة أو المدينة..."
              className="w-full text-xs sm:text-sm pr-10 pl-9 py-2.5 rounded-xl sm:rounded-2xl border border-slate-200/90 bg-slate-50/70 text-slate-900 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 outline-none transition-all font-medium"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            {/* Severity Tabs */}
            <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl sm:rounded-2xl border border-slate-200/80 overflow-x-auto w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleSeverityChange("ALL")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  severityFilter === "ALL"
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                كافة التنبيهات ({kpis.total})
              </button>

              <button
                type="button"
                onClick={() => handleSeverityChange("CRITICAL")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center flex items-center justify-center gap-1.5 ${
                  severityFilter === "CRITICAL"
                    ? "bg-rose-600 text-white shadow-2xs"
                    : "text-slate-600 hover:text-rose-700"
                }`}
              >
                <span>حرجة</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${severityFilter === "CRITICAL" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                  {kpis.criticalCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSeverityChange("HIGH")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center flex items-center justify-center gap-1.5 ${
                  severityFilter === "HIGH"
                    ? "bg-amber-500 text-white shadow-2xs"
                    : "text-slate-600 hover:text-amber-700"
                }`}
              >
                <span>عالية</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${severityFilter === "HIGH" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                  {kpis.highCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSeverityChange("MEDIUM")}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  severityFilter === "MEDIUM"
                    ? "bg-indigo-600 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                متوسطة ({kpis.mediumCount})
              </button>
            </div>

            {/* Layout Mode Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100/80 rounded-xl sm:rounded-2xl border border-slate-200/80 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("journey")}
                className={`p-2 rounded-lg sm:rounded-xl transition-all cursor-pointer flex items-center gap-1 text-xs font-bold ${
                  viewMode === "journey" ? "bg-white text-rose-600 shadow-2xs" : "text-slate-500 hover:text-slate-800"
                }`}
                title="عرض مسار القفز الجغرافي التفاعلي"
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden sm:inline">مسارات القفز</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`p-2 rounded-lg sm:rounded-xl transition-all cursor-pointer flex items-center gap-1 text-xs font-bold ${
                  viewMode === "table" ? "bg-white text-rose-600 shadow-2xs" : "text-slate-500 hover:text-slate-800"
                }`}
                title="عرض الجدول الجنائي"
              >
                <List className="w-4 h-4" />
                <span className="hidden sm:inline">جدول التدقيق</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="p-8 sm:p-12 text-center text-slate-500 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-3">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto text-rose-500" />
          <p className="text-xs sm:text-sm font-bold text-slate-800">جاري جلب تنبيهات القفز الجغرافي وخلل الـ IP...</p>
        </div>
      ) : alerts.length === 0 ? (
        <div className="p-8 sm:p-12 text-center text-slate-500 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
          <div className="w-14 h-14 rounded-3xl bg-slate-50 text-slate-400 mx-auto flex items-center justify-center border border-slate-200">
            <AlertOctagon className="w-7 h-7 text-slate-300" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-extrabold text-slate-900 text-base">لا توجد تنبيهات قفز جغرافي حالياً</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {searchTerm || severityFilter !== "ALL"
                ? "لم نجد أية نتائج مطابقة لمعايير التصفية المحددة. جرّب تعديل كلمة البحث أو درجة الخطورة."
                : "جميع عمليات الدخول المسجلة تتم بانتظام ولا توجد تغييرات جغرافية مستحيلة مرصودة."}
            </p>
          </div>
          {(searchTerm || severityFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                handleSearchChange("");
                handleSeverityChange("ALL");
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all cursor-pointer"
            >
              إعادة ضبط الفلاتر
            </button>
          )}
        </div>
      ) : viewMode === "journey" ? (
        /* View Mode 1: Interactive Journey Route Cards */
        <div className="space-y-4">
          {alerts.map((alert) => {
            const isCritical = alert.severity === "CRITICAL";
            const isHigh = alert.severity === "HIGH";

            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border shadow-2xs space-y-4 transition-all hover:shadow-md relative overflow-hidden group ${
                  isCritical
                    ? "border-rose-200/90 hover:border-rose-400"
                    : isHigh
                    ? "border-amber-200/90 hover:border-amber-400"
                    : "border-slate-200/90 hover:border-indigo-300"
                }`}
              >
                {/* Accent Status Line */}
                <div
                  className={`h-1 w-full absolute top-0 right-0 left-0 ${
                    isCritical
                      ? "bg-gradient-to-r from-rose-500 via-rose-600 to-amber-500"
                      : isHigh
                      ? "bg-gradient-to-r from-amber-400 to-amber-600"
                      : "bg-slate-300"
                  }`}
                />

                {/* Card Top: Student Profile Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 shadow-2xs ${
                        isCritical
                          ? "bg-rose-50 border-rose-200 text-rose-600"
                          : isHigh
                          ? "bg-amber-50 border-amber-200 text-amber-700"
                          : "bg-indigo-50 border-indigo-200 text-indigo-600"
                      }`}
                    >
                      <UserX className="w-5 h-5" />
                    </div>

                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-black text-sm text-slate-900">{alert.userName}</h3>
                        {getSeverityBadge(alert.severity)}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                        <span>{alert.userEmail}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(alert.userId || alert.userEmail, `usr-${alert.id}`)}
                          className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5 cursor-pointer"
                          title="نسخ معرف الطالب"
                        >
                          {copiedId === `usr-${alert.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Date & Time difference summary badge */}
                  <div className="flex items-center gap-2 text-xs self-start sm:self-center">
                    <span className="font-mono text-slate-500 bg-slate-50 px-3 py-1 rounded-xl border border-slate-200/80 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>توقيت الرصد: {formatDate(alert.timestamp)}</span>
                    </span>
                  </div>
                </div>

                {/* Card Middle: Visual Impossible Travel Journey Route Diagram */}
                <div className="bg-slate-50/80 p-4 sm:p-5 rounded-2xl border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between text-xs font-black text-slate-600 border-b border-slate-200/60 pb-2">
                    <span className="flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-rose-600" />
                      <span>مسار التغير الجغرافي المكتشف (Shift Geo Route):</span>
                    </span>

                    <span className="font-mono text-[11px] text-rose-700 font-black bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                      الزمان الفاصل: {alert.timeDifferenceSeconds} ثانية فقط!
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-center text-xs">
                    {/* Origin Box (Previous Location) */}
                    <div className="lg:col-span-5 bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 space-y-2 shadow-2xs">
                      <span className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">
                        1. الموقع والشبكة القديمة (Previous Origin):
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="text-xl shrink-0">{alert.previousFlag || "🌐"}</span>
                        <div>
                          <p className="font-black text-slate-900 text-sm">{alert.previousCountry}</p>
                          {alert.previousCity && (
                            <p className="text-slate-500 text-xs font-medium flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              <span>{alert.previousCity}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-1 flex items-center justify-between border-t border-slate-100">
                        <span className="text-[10px] font-extrabold text-slate-400 font-mono">IP address:</span>
                        <div className="inline-flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-800 font-mono font-bold text-[11px]">
                          <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>{alert.previousIp}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(alert.previousIp, `ip1-${alert.id}`)}
                            className="text-slate-400 hover:text-indigo-600 p-0.5 cursor-pointer ml-1"
                            title="نسخ IP القديم"
                          >
                            {copiedId === `ip1-${alert.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Middle Jump Connector Icon */}
                    <div className="lg:col-span-1 flex flex-col items-center justify-center gap-1 my-1 lg:my-0">
                      <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 border border-rose-200/90 flex items-center justify-center shadow-2xs shrink-0">
                        <ArrowLeftRight className="w-5 h-5 animate-pulse" />
                      </div>
                      <span className="text-[9px] font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                        {alert.timeDifferenceSeconds}s
                      </span>
                    </div>

                    {/* Destination Box (New Location) */}
                    <div className="lg:col-span-5 bg-rose-50/50 p-3.5 sm:p-4 rounded-xl border border-rose-200/80 space-y-2 shadow-2xs">
                      <span className="text-[10px] font-black text-rose-600 block uppercase tracking-wider">
                        2. الموقع والشبكة الجديدة (New Target):
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="text-xl shrink-0">{alert.newFlag || "🌐"}</span>
                        <div>
                          <p className="font-black text-rose-900 text-sm">{alert.newCountry}</p>
                          {alert.newCity && (
                            <p className="text-rose-700/80 text-xs font-medium flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-rose-500" />
                              <span>{alert.newCity}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-1 flex items-center justify-between border-t border-rose-100">
                        <span className="text-[10px] font-extrabold text-rose-600 font-mono">IP address:</span>
                        <div className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-rose-200 text-rose-800 font-mono font-bold text-[11px]">
                          <Globe className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span>{alert.newIp}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(alert.newIp, `ip2-${alert.id}`)}
                            className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer ml-1"
                            title="نسخ IP الجديد"
                          >
                            {copiedId === `ip2-${alert.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Bottom: Actions */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedAlert(alert)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs active:scale-95"
                  >
                    <FileText className="w-4 h-4 text-rose-400" />
                    <span>عرض التقرير الجنائي الكامل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `IP Shift Alert: ${alert.userName} (${alert.userEmail}) shifted from ${alert.previousCountry} (${alert.previousIp}) to ${alert.newCountry} (${alert.newIp}) in ${alert.timeDifferenceSeconds}s`,
                        `report-${alert.id}`
                      )
                    }
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>نسخ التلخيص</span>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* View Mode 2: Executive Forensic Table View */
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 overflow-hidden shadow-2xs">
          {/* Desktop & Tablet Table (md and up) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[768px]">
              <thead className="bg-slate-50/90 text-slate-700 font-extrabold border-b border-slate-200/80">
                <tr>
                  <th className="p-3.5 sm:p-4 pr-6">الطالب المستهدف (Student)</th>
                  <th className="p-3.5 sm:p-4">الموقع السابق (Previous Geo IP)</th>
                  <th className="p-3.5 sm:p-4">الموقع الجديد (New Geo IP)</th>
                  <th className="p-3.5 sm:p-4">الفارق الزمني (Jump Gap)</th>
                  <th className="p-3.5 sm:p-4">درجة الخطورة</th>
                  <th className="p-3.5 sm:p-4 pl-6 text-left">التفاصيل الجنائية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alerts.map((alert) => (
                  <tr
                    key={alert.id}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    onClick={() => setSelectedAlert(alert)}
                  >
                    {/* Student Column */}
                    <td className="p-3.5 sm:p-4 pr-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center shrink-0">
                          <UserX className="w-4 h-4 text-rose-600" />
                        </div>
                        <div>
                          <p className="font-extrabold text-slate-900 text-xs">{alert.userName}</p>
                          <p className="text-[10px] text-slate-500 font-mono mt-0.5">{alert.userEmail}</p>
                        </div>
                      </div>
                    </td>

                    {/* Previous Geo IP */}
                    <td className="p-3.5 sm:p-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                          <span>{alert.previousFlag || "🌐"}</span>
                          <span>{alert.previousCountry}</span>
                          {alert.previousCity && <span className="text-slate-400 text-[10px]">({alert.previousCity})</span>}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 inline-block">
                          {alert.previousIp}
                        </div>
                      </div>
                    </td>

                    {/* New Geo IP */}
                    <td className="p-3.5 sm:p-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-rose-800">
                          <span>{alert.newFlag || "🌐"}</span>
                          <span>{alert.newCountry}</span>
                          {alert.newCity && <span className="text-rose-600/70 text-[10px]">({alert.newCity})</span>}
                        </div>
                        <div className="text-[11px] font-mono text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 inline-block">
                          {alert.newIp}
                        </div>
                      </div>
                    </td>

                    {/* Time Gap */}
                    <td className="p-3.5 sm:p-4">
                      <span className="font-mono text-xs font-black text-rose-700 bg-rose-50 px-2.5 py-1 rounded-xl border border-rose-200 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-rose-500" />
                        <span>{alert.timeDifferenceSeconds} ثانية</span>
                      </span>
                    </td>

                    {/* Severity */}
                    <td className="p-3.5 sm:p-4">{getSeverityBadge(alert.severity)}</td>

                    {/* Actions */}
                    <td className="p-3.5 sm:p-4 pl-6 text-left" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSelectedAlert(alert)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 font-bold text-[11px] transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>عرض السجل</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked View (below md) */}
          <div className="block md:hidden divide-y divide-slate-100">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="p-4 space-y-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
                onClick={() => setSelectedAlert(alert)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 flex items-center justify-center shrink-0">
                      <UserX className="w-4 h-4 text-rose-600" />
                    </div>
                    <div>
                      <p className="font-extrabold text-slate-900 text-xs">{alert.userName}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{alert.userEmail}</p>
                    </div>
                  </div>

                  {getSeverityBadge(alert.severity)}
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/70 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-slate-400">القفز الجغرافي:</span>
                    <span className="font-mono font-bold text-rose-600">{alert.timeDifferenceSeconds} ثانية</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="bg-white p-2 rounded-xl border border-slate-200">
                      <p className="text-[9px] font-extrabold text-slate-400 uppercase">الموقع القديم:</p>
                      <p className="font-bold text-slate-800">{alert.previousFlag} {alert.previousCountry}</p>
                      <p className="text-[10px] font-mono text-slate-500">{alert.previousIp}</p>
                    </div>

                    <div className="bg-rose-50 p-2 rounded-xl border border-rose-200">
                      <p className="text-[9px] font-extrabold text-rose-600 uppercase">الموقع الجديد:</p>
                      <p className="font-bold text-rose-900">{alert.newFlag} {alert.newCountry}</p>
                      <p className="text-[10px] font-mono text-rose-700">{alert.newIp}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <span className="font-mono text-[10px]">{formatDate(alert.timestamp)}</span>

                  <button
                    type="button"
                    onClick={() => setSelectedAlert(alert)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Info className="w-3 h-3 text-indigo-600" />
                    <span>التفاصيل الكاملة</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Server-Side Pagination Controls */}
      {pagination.totalItems > 0 && (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          {/* Display Range & Page Size */}
          <div className="flex flex-wrap items-center gap-3 text-slate-600 font-medium">
            <span>
              عرض <strong className="font-extrabold text-slate-900 font-mono">{(pagination.currentPage - 1) * pagination.pageSize + 1}</strong> إلى{" "}
              <strong className="font-extrabold text-slate-900 font-mono">{Math.min(pagination.currentPage * pagination.pageSize, pagination.totalItems)}</strong> من إجمالي{" "}
              <strong className="font-extrabold text-rose-600 font-mono">{pagination.totalItems}</strong> تنبيه
            </span>

            {/* Page Size Selector */}
            <div className="flex items-center gap-1.5 mr-2 pr-3 border-r border-slate-200">
              <span className="text-slate-500 font-bold">التنبيهات بالصفحة:</span>
              <select
                value={pageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 font-bold font-mono text-slate-800 outline-none focus:border-rose-500 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          {/* Page Navigation Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={!pagination.hasPrevPage || loading}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-extrabold disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>

            {/* Render Page Number Buttons */}
            <div className="flex items-center gap-1">
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter((page) => {
                  return (
                    page === 1 ||
                    page === pagination.totalPages ||
                    Math.abs(page - pagination.currentPage) <= 1
                  );
                })
                .map((page, idx, arr) => {
                  const showEllipsis = idx > 0 && page - arr[idx - 1] > 1;
                  return (
                    <React.Fragment key={page}>
                      {showEllipsis && <span className="px-1 text-slate-400 font-bold">...</span>}
                      <button
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        disabled={loading}
                        className={`w-8 h-8 rounded-xl font-mono font-extrabold text-xs transition-all cursor-pointer ${
                          currentPage === page
                            ? "bg-slate-900 text-white shadow-2xs"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        {page}
                      </button>
                    </React.Fragment>
                  );
                })}
            </div>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={!pagination.hasNextPage || loading}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-extrabold disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Forensic Detail Modal Drawer */}
      <Portal>
        <AnimatePresence>
          {selectedAlert && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="bg-white rounded-2xl sm:rounded-3xl max-w-xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 space-y-4 sm:space-y-5 dir-rtl max-h-[90vh] overflow-y-auto relative"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 shrink-0">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-900">تقرير التدقيق الجنائي للقفز الجغرافي</h3>
                      <p className="text-[11px] text-slate-500 font-mono">Alert ID: {selectedAlert.id}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedAlert(null)}
                    className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="space-y-3 text-xs">
                  {/* Student info */}
                  <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase">بيانات الحساب المرصود:</span>
                    <div className="font-bold text-slate-900 text-sm">{selectedAlert.userName}</div>
                    <div className="text-[11px] font-mono text-indigo-600">{selectedAlert.userEmail}</div>
                    <div className="text-[10px] font-mono text-slate-400">User ID: {selectedAlert.userId}</div>
                  </div>

                  {/* Impossible Travel Velocity Explanation Card */}
                  <div className="bg-rose-50/60 p-4 rounded-2xl border border-rose-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-rose-700 uppercase flex items-center gap-1.5">
                        <Zap className="w-4 h-4 text-rose-600" />
                        <span>تحليل السرعة الجغرافية المستحيلة (Impossible Velocity):</span>
                      </span>
                      {getSeverityBadge(selectedAlert.severity)}
                    </div>

                    <p className="text-xs text-rose-950 leading-relaxed font-medium">
                      انتقل المستخدم بين دولة <strong className="font-black">{selectedAlert.previousCountry}</strong> ودولة{" "}
                      <strong className="font-black">{selectedAlert.newCountry}</strong> خلال فترة زمنية تبلغ{" "}
                      <span className="font-mono font-black text-rose-700 bg-white px-2 py-0.5 rounded border border-rose-200">
                        {selectedAlert.timeDifferenceSeconds} ثانية
                      </span>{" "}
                      فقط. هذه السرعة مستحيلة بالطيران الفعلي وتؤكد بيع/مشاركة الحساب أو التبديل اللحظي بين شبكات VPN/Proxies.
                    </p>
                  </div>

                  {/* Side by side comparison */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Origin */}
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase block">الموقع والشبكة الأولى:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{selectedAlert.previousFlag || "🌐"}</span>
                        <div>
                          <p className="font-black text-slate-900">{selectedAlert.previousCountry}</p>
                          {selectedAlert.previousCity && <p className="text-slate-500 text-[11px]">{selectedAlert.previousCity}</p>}
                        </div>
                      </div>
                      <div className="pt-2 border-t border-slate-200 font-mono text-[11px] text-slate-700">
                        IP: {selectedAlert.previousIp}
                      </div>
                    </div>

                    {/* Destination */}
                    <div className="bg-rose-50/60 p-3.5 rounded-2xl border border-rose-200/80 space-y-2">
                      <span className="text-[10px] font-extrabold text-rose-600 uppercase block">الموقع والشبكة الثانية:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{selectedAlert.newFlag || "🌐"}</span>
                        <div>
                          <p className="font-black text-rose-900">{selectedAlert.newCountry}</p>
                          {selectedAlert.newCity && <p className="text-rose-700 text-[11px]">{selectedAlert.newCity}</p>}
                        </div>
                      </div>
                      <div className="pt-2 border-t border-rose-200 font-mono text-[11px] text-rose-800">
                        IP: {selectedAlert.newIp}
                      </div>
                    </div>
                  </div>

                  {/* Timestamp */}
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 flex items-center justify-between text-xs">
                    <span className="font-extrabold text-slate-500">توقيت تسجيل التنبيه:</span>
                    <span className="font-mono font-bold text-slate-900">{formatDate(selectedAlert.timestamp)}</span>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(JSON.stringify(selectedAlert, null, 2), "alert-json")}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === "alert-json" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === "alert-json" ? "تم نسخ البيانات" : "نسخ التقرير كـ JSON"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedAlert(null)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white font-extrabold text-xs transition-all cursor-pointer"
                  >
                    إغلاق النافذة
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

export default IpAlertsPage;

