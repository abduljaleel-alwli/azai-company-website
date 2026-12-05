import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldAlert,
  RefreshCw,
  Search,
  UserX,
  ShieldCheck,
  Clock,
  User,
  Copy,
  Check,
  List,
  LayoutGrid,
  X,
  Info,
  FileText,
  Sparkles,
  Globe,
  Activity,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { SessionRevocationLog } from "../sessions.types";
import Portal from "../../../../../../components/Portal";
import { useRevocationHistory } from "../sessions.service";

export const SessionRevocationsPage: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [filterType, setFilterType] = useState<"ALL" | "SYSTEM" | "ADMIN" | "RECENT">("ALL");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedLog, setSelectedLog] = useState<SessionRevocationLog | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Search Debouncing (300ms)
  useEffect(() => {
    if (searchTerm === debouncedSearch) return;
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm, debouncedSearch]);

  // SWR Powered Data Fetching
  const {
    revocations: logs,
    pagination,
    kpis,
    isLoading: loading,
    mutate: reloadLogs,
  } = useRevocationHistory({
    page: currentPage,
    limit: pageSize,
    search: debouncedSearch,
    filterType: filterType,
  });

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(label);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Helper to format date nicely in Arabic
  const formatDate = (isoString?: string) => {
    if (!isoString) return "غير محدد";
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

  return (
    <div className="space-y-4 sm:space-y-6 dir-rtl text-slate-800 font-sans px-2 sm:px-0" id="session-revocations-page">
      {/* Executive Forensic Banner Header */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 border border-slate-200/90 shadow-xs relative overflow-hidden">
        {/* Subtle Accent Top Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-amber-500 to-indigo-600 absolute top-0 right-0 left-0" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 relative z-10">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] sm:text-xs font-black border border-rose-200/70 shadow-2xs">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Forensic Security Audit & Revocation Logs</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] sm:text-xs font-extrabold border border-slate-200">
                <Activity className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>تتبع الجرائم الإلكترونية ومشاركة الحسابات</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight leading-tight">
              سجل وإلغاء الجلسات المشبوهة والتدقيق الجنائي
            </h1>

            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-medium">
              يوفر هذا السجل رؤية جنائية كاملة لكافة عمليات إنهاء الجلسات وإلغاء التصاريح المشبوهة، مع توضيح الجهة المنفذة وسبب الإلغاء وتوقيت العملية بالتفصيل.
            </p>
          </div>

          {/* Quick Action Button */}
          <div className="flex items-center gap-2 shrink-0 self-start lg:self-center w-full sm:w-auto">
            <button
              type="button"
              onClick={() => reloadLogs()}
              disabled={loading}
              id="refresh-revocations-btn"
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl sm:rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition-all shadow-md shadow-slate-900/10 active:scale-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              title="تحديث السجل الجنائي"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث السجل</span>
            </button>
          </div>
        </div>
      </div>

      {/* Telemetry Statistics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Total Revocation Logs */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-rose-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>إجمالي الجلسات الملغاة</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 shrink-0">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{kpis.total}</span>
            <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200/60">
              عملية إلغاء
            </span>
          </div>
        </div>

        {/* KPI 2: Impacted Unique Students */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>الطلاب المتأثرون بالفصل</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
              <User className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{kpis.uniqueUsers}</span>
            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200/60">
              طالب فريد
            </span>
          </div>
        </div>

        {/* KPI 3: System Auto-Evictions */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>طرد النظام التلقائي (Auto)</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{kpis.systemEvictions}</span>
            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/60">
              طرد آلي
            </span>
          </div>
        </div>

        {/* KPI 4: Admin Manual Revocations */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden group hover:border-emerald-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>إلغاء المشرفين اليدوي</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{kpis.adminRevocations}</span>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
              تدخل إداري
            </span>
          </div>
        </div>
      </div>

      {/* Filter, Search & View Control Bar */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Field */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالبريد الإلكتروني للطالب، معرف ID، سبب الإلغاء، أو اسم المشرف..."
              className="w-full text-xs sm:text-sm pr-10 pl-9 py-2.5 rounded-xl sm:rounded-2xl border border-slate-200/90 bg-slate-50/70 text-slate-900 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 outline-none transition-all font-medium"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            {/* Quick Filter Tabs */}
            <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl sm:rounded-2xl border border-slate-200/80 overflow-x-auto w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setFilterType("ALL");
                  setCurrentPage(1);
                }}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  filterType === "ALL"
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                كافة السجلات ({kpis.total})
              </button>

              <button
                type="button"
                onClick={() => {
                  setFilterType("SYSTEM");
                  setCurrentPage(1);
                }}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  filterType === "SYSTEM"
                    ? "bg-amber-500 text-white shadow-2xs"
                    : "text-slate-600 hover:text-amber-700"
                }`}
              >
                إلغاء النظام ({kpis.systemEvictions})
              </button>

              <button
                type="button"
                onClick={() => {
                  setFilterType("ADMIN");
                  setCurrentPage(1);
                }}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  filterType === "ADMIN"
                    ? "bg-rose-600 text-white shadow-2xs"
                    : "text-slate-600 hover:text-rose-700"
                }`}
              >
                إلغاء المشرفين ({kpis.adminRevocations})
              </button>

              <button
                type="button"
                onClick={() => {
                  setFilterType("RECENT");
                  setCurrentPage(1);
                }}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg sm:rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                  filterType === "RECENT"
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                آخر 24 ساعة
              </button>
            </div>

            {/* Layout View Mode Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100/80 rounded-xl sm:rounded-2xl border border-slate-200/80 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`p-2 rounded-lg sm:rounded-xl transition-all cursor-pointer ${
                  viewMode === "table" ? "bg-white text-rose-600 shadow-2xs font-bold" : "text-slate-500 hover:text-slate-800"
                }`}
                title="عرض الجدول المتقدم"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg sm:rounded-xl transition-all cursor-pointer ${
                  viewMode === "grid" ? "bg-white text-rose-600 shadow-2xs font-bold" : "text-slate-500 hover:text-slate-800"
                }`}
                title="عرض البطاقات التفاعلية"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="p-8 sm:p-12 text-center text-slate-500 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-3">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto text-rose-500" />
          <p className="text-xs sm:text-sm font-bold text-slate-800">جاري جلب سجل الإلغاء الجنائي من السيرفر...</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="p-8 sm:p-12 text-center text-slate-500 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-3">
          <div className="w-14 h-14 rounded-3xl bg-slate-50 text-slate-400 mx-auto flex items-center justify-center border border-slate-200/80">
            <ShieldCheck className="w-7 h-7 text-emerald-500" />
          </div>
          <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">لا توجد سجلات إلغاء تطابق خيارات البحث</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {searchTerm || filterType !== "ALL"
              ? "جرّب إعادة ضبط خيارات تصفية السجل أو كلمة البحث لاستعراض نتائج أخرى"
              : "لم يتم تسليط أية عقوبات أو عمليات فصل للجلسات حتى الآن."}
          </p>
        </div>
      ) : viewMode === "table" ? (
        /* View Mode 1: Responsive Table */
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 overflow-hidden shadow-2xs">
          {/* Desktop & Tablet View (md and up) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[700px]">
              <thead className="bg-slate-50/90 text-slate-700 font-extrabold border-b border-slate-200/80">
                <tr>
                  <th className="p-3.5 sm:p-4 pr-6">الطالب المستهدف (Student)</th>
                  <th className="p-3.5 sm:p-4">سبب الإلغاء وتفاصيل الانتهاك</th>
                  <th className="p-3.5 sm:p-4">عنوان IP والموقع الجغرافي</th>
                  <th className="p-3.5 sm:p-4">منفذ الإجراء (Authority)</th>
                  <th className="p-3.5 sm:p-4">التوقيت الزمني (Timestamp)</th>
                  <th className="p-3.5 sm:p-4 pl-6 text-left">التفاصيل الجنائية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const isSystem =
                    log.revokedBy?.toLowerCase().includes("system") ||
                    log.revokedBy?.toLowerCase().includes("auto") ||
                    log.revokedBy?.toLowerCase().includes("evict");

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                      onClick={() => setSelectedLog(log)}
                    >
                      {/* Student Column */}
                      <td className="p-3.5 sm:p-4 pr-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center shrink-0">
                            <UserX className="w-4 h-4 text-rose-600" />
                          </div>
                          <div>
                            <p className="font-extrabold text-slate-900 text-xs">
                              {log.userEmail || log.userId || "طالب غير محدد"}
                            </p>
                            <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono mt-0.5">
                              <span>ID: {log.userId || "غير متاح"}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopy(log.userId || log.userEmail, `usr-${log.id}`);
                                }}
                                className="text-slate-400 hover:text-rose-600 transition-colors p-0.5 shrink-0"
                                title="نسخ المعرف"
                              >
                                {copiedId === `usr-${log.id}` ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Reason Column */}
                      <td className="p-3.5 sm:p-4 max-w-xs">
                        <p className="font-bold text-slate-900 text-xs leading-snug line-clamp-2">
                          {log.reason || "إلغاء الجلسة بقرار أمني"}
                        </p>
                        {log.sessionId && (
                          <span className="font-mono text-[10px] text-slate-400 block mt-0.5 truncate">
                            S-ID: {log.sessionId}
                          </span>
                        )}
                      </td>

                      {/* IP & Geolocation Column */}
                      <td className="p-3.5 sm:p-4">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100/90 text-slate-800 font-mono font-bold text-[11px] border border-slate-200/70">
                          <Globe className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>{log.ipAddress || "127.0.0.1"}</span>
                          {(log.flag || log.country) && (
                            <span className="text-[10px] bg-white px-2 py-0.5 rounded-md text-slate-700 border border-slate-200 font-sans flex items-center gap-1">
                              <span>{log.flag || "🌐"}</span>
                              <span>{log.country}</span>
                              {log.city && <span className="text-slate-400">({log.city})</span>}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Authority Column */}
                      <td className="p-3.5 sm:p-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border ${
                            isSystem
                              ? "bg-amber-50 text-amber-800 border-amber-200/80"
                              : "bg-rose-50 text-rose-800 border-rose-200/80"
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          <span>{log.revokedBy || "النظام الأمني"}</span>
                        </span>
                      </td>

                      {/* Timestamp Column */}
                      <td className="p-3.5 sm:p-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-slate-800 font-bold text-[11px]">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{formatDate(log.timestamp)}</span>
                          </div>
                        </div>
                      </td>

                      {/* Actions Column */}
                      <td className="p-3.5 sm:p-4 pl-6 text-left" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 font-bold text-[11px] transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>عرض السجل</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Rows View (below md) */}
          <div className="block md:hidden divide-y divide-slate-100">
            {logs.map((log) => {
              const isSystem =
                log.revokedBy?.toLowerCase().includes("system") ||
                log.revokedBy?.toLowerCase().includes("auto") ||
                log.revokedBy?.toLowerCase().includes("evict");

              return (
                <div
                  key={log.id}
                  className="p-4 space-y-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
                  onClick={() => setSelectedLog(log)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 flex items-center justify-center shrink-0">
                        <UserX className="w-4 h-4 text-rose-600" />
                      </div>
                      <div>
                        <p className="font-extrabold text-slate-900 text-xs">{log.userEmail || log.userId}</p>
                        <p className="text-[10px] text-slate-400 font-mono">ID: {log.userId || "غير متاح"}</p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black border shrink-0 ${
                        isSystem
                          ? "bg-amber-50 text-amber-800 border-amber-200/80"
                          : "bg-rose-50 text-rose-800 border-rose-200/80"
                      }`}
                    >
                      {log.revokedBy}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/70 text-xs space-y-1">
                    <span className="text-[9px] font-extrabold text-slate-400 block uppercase">سبب الإلغاء:</span>
                    <p className="font-bold text-slate-800 leading-snug">{log.reason || "إلغاء الجلسة بقرار أمني"}</p>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <div className="flex items-center gap-1 font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{formatDate(log.timestamp)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Info className="w-3 h-3 text-indigo-600" />
                      <span>التفاصيل</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* View Mode 2: Interactive Grid Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {logs.map((log) => {
            const isSystem =
              log.revokedBy?.toLowerCase().includes("system") ||
              log.revokedBy?.toLowerCase().includes("auto") ||
              log.revokedBy?.toLowerCase().includes("evict");

            return (
              <div
                key={log.id}
                onClick={() => setSelectedLog(log)}
                className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs hover:border-rose-300 transition-all cursor-pointer space-y-3 relative group"
              >
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center shrink-0">
                      <UserX className="w-5 h-5 text-rose-600" />
                    </div>
                    <div className="overflow-hidden">
                      <p className="font-extrabold text-slate-900 text-xs truncate" title={log.userEmail}>
                        {log.userEmail || log.userId}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono truncate">ID: {log.userId || "غير متاح"}</p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-black border shrink-0 ${
                      isSystem
                        ? "bg-amber-50 text-amber-800 border-amber-200/80"
                        : "bg-rose-50 text-rose-800 border-rose-200/80"
                    }`}
                  >
                    {log.revokedBy}
                  </span>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                  <span className="text-[9px] font-extrabold text-slate-400 block uppercase">سبب الإلغاء:</span>
                  <p className="font-bold text-slate-800 text-xs leading-relaxed">{log.reason || "إلغاء الجلسة بقرار أمني"}</p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <div className="flex items-center gap-1 font-mono text-[10px]">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatDate(log.timestamp)}</span>
                  </div>

                  <span className="text-indigo-600 font-bold text-xs group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    <span>عرض السجل</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Server-Side Pagination Bar */}
      {pagination.totalPages > 0 && (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-medium">
            <span>
              عرض <span className="font-extrabold text-slate-900">{pagination.totalItems > 0 ? (pagination.currentPage - 1) * pagination.pageSize + 1 : 0}</span> - <span className="font-extrabold text-slate-900">{Math.min(pagination.currentPage * pagination.pageSize, pagination.totalItems)}</span> من أصل <span className="font-extrabold text-rose-600">{pagination.totalItems}</span> سجل إلغاء
            </span>

            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200">
              <span className="text-[11px] text-slate-400 font-bold">العناصر لكل صفحة:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-slate-100/80 border border-slate-200 text-slate-900 text-xs font-bold rounded-lg px-2 py-1 outline-none focus:border-rose-500 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 dir-ltr">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={!pagination.hasPrevPage || loading}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed font-extrabold text-xs transition-all flex items-center gap-1 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>

            <div className="flex items-center gap-1 px-2 font-mono text-xs font-black text-slate-800">
              <span>{pagination.currentPage}</span>
              <span className="text-slate-400">/</span>
              <span>{pagination.totalPages}</span>
            </div>

            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(pagination.totalPages, prev + 1))}
              disabled={!pagination.hasNextPage || loading}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed font-extrabold text-xs transition-all flex items-center gap-1 cursor-pointer"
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
          {selectedLog && (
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
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 shrink-0">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-900">تفاصيل السجل الجنائي لإلغاء الجلسة</h3>
                      <p className="text-[11px] text-slate-500 font-mono">Log ID: {selectedLog.id}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedLog(null)}
                    className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="space-y-3 text-xs">
                  {/* Student Info */}
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase">بيانات الطالب المستهدف:</span>
                    <div className="font-bold text-slate-900">{selectedLog.userEmail}</div>
                    <div className="text-[10px] font-mono text-indigo-600">ID: {selectedLog.userId}</div>
                  </div>

                  {/* IP & Geolocation info */}
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1 font-sans">
                      <Globe className="w-3.5 h-3.5 text-indigo-500" />
                      <span>عنوان IP والموقع الجغرافي المسجل:</span>
                    </span>
                    <div className="font-bold text-slate-900 font-mono flex items-center gap-2">
                      <span>{selectedLog.ipAddress || "127.0.0.1"}</span>
                      {selectedLog.flag && <span className="text-sm">{selectedLog.flag}</span>}
                    </div>
                    <div className="text-[11px] text-indigo-700 font-extrabold">
                      {selectedLog.formattedLocation || selectedLog.country || "شبكة محلي/غير محدد"}
                    </div>
                  </div>

                  {/* Reason */}
                  <div className="bg-rose-50/60 p-3 rounded-2xl border border-rose-200/80 space-y-1">
                    <span className="text-[10px] font-extrabold text-rose-700 uppercase">سبب الإلغاء والانتهاك الأمني:</span>
                    <p className="font-bold text-rose-950 text-xs leading-relaxed">{selectedLog.reason}</p>
                  </div>

                  {/* Authority & Session ID */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono">
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase font-sans">الجهة المنفذة:</span>
                      <div className="font-bold text-slate-900">{selectedLog.revokedBy}</div>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase font-sans">معرف الجلسة (Session ID):</span>
                      <div className="font-bold text-slate-900 truncate">{selectedLog.sessionId || "غير مسجل"}</div>
                    </div>
                  </div>

                  {/* Timestamp */}
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase">توقيت العملية:</span>
                    <div className="font-bold text-slate-900 font-mono">{formatDate(selectedLog.timestamp)}</div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(JSON.stringify(selectedLog, null, 2), "json-log")}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === "json-log" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === "json-log" ? "تم نسخ JSON" : "نسخ السجل كـ JSON"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedLog(null)}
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

export default SessionRevocationsPage;
