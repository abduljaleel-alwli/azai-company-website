import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CalendarDays, ChevronRight, ChevronLeft, Palette, Video, 
  Megaphone, Users, Clock, Sparkles, Filter, Search, 
  CheckCircle2, AlertCircle, ShieldCheck, Printer, RefreshCw, 
  ExternalLink, User, FolderKanban, Info, Layers, Check, 
  Plus, X, Edit3, Trash2, Calendar as CalendarIcon, SlidersHorizontal,
  ChevronDown, Lock
} from 'lucide-react';
import { adminService } from '@client/services/adminService';
import { MonthlyMatrixResponse, CustomerContentType, MonthlyMatrixClientRow, MonthlyMatrixDay } from '@shared/types';
import { cn } from '@client/lib/utils';
import { Link } from 'react-router-dom';
import { useUi } from '@client/context/UiContext';
import { useAuth } from '@client/context/AuthContext';
import { Portal } from '@client/components/Portal';

interface MonthlyScheduleMatrixViewProps {
  initialYear?: number;
  initialMonth?: number;
  showTitleHeader?: boolean;
  readOnlyMode?: boolean;
  fixedRoleMode?: boolean;
  initialRoleFilter?: 'ALL' | 'DESIGNER' | 'VIDEO_EDITOR' | 'ADS_SPECIALIST' | 'CONTENT_WRITER';
  onClientSelect?: (clientId: string) => void;
}

const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

interface QuickDayEditorState {
  isOpen: boolean;
  row: MonthlyMatrixClientRow | null;
  day: MonthlyMatrixDay | null;
  hasDesign: boolean;
  hasReel: boolean;
  hasAd: boolean;
  customTitle?: string;
  customNotes?: string;
}

export const MonthlyScheduleMatrixView: React.FC<MonthlyScheduleMatrixViewProps> = ({
  initialYear,
  initialMonth,
  showTitleHeader = true,
  readOnlyMode = false,
  fixedRoleMode = false,
  initialRoleFilter = 'ALL',
  onClientSelect,
}) => {
  const { toast, confirm } = useUi();
  const { user } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const effectiveReadOnly = readOnlyMode || !isAdmin;
  const now = new Date();

  // Selected Month & Year
  const [selectedYear, setSelectedYear] = useState<number>(initialYear || now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth || (now.getMonth() + 1));

  // Filter Mode: 'MONTH' (by calendar month) or 'RANGE' (custom from - to)
  const [filterMode, setFilterMode] = useState<'MONTH' | 'RANGE'>('MONTH');

  // Custom date range (From - To)
  const defaultRangeStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const defaultRangeEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()}`;
  const [rangeStart, setRangeStart] = useState<string>(defaultRangeStart);
  const [rangeEnd, setRangeEnd] = useState<string>(defaultRangeEnd);

  // Filters & Search
  const [search, setSearch] = useState<string>('');
  const [teamMemberFilter, setTeamMemberFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>(initialRoleFilter || 'ALL');

  // Batch Auto-Schedule Loading State
  const [isAutoDistributing, setIsAutoDistributing] = useState<boolean>(false);

  // Quick Day Cell Interactive Modal State
  const [editorState, setEditorState] = useState<QuickDayEditorState>({
    isOpen: false,
    row: null,
    day: null,
    hasDesign: false,
    hasReel: false,
    hasAd: false,
  });
  const [isSavingDay, setIsSavingDay] = useState(false);

  // Fetch Matrix Data (supports both monthly and custom date range, strictly scoped by user)
  const { data, isLoading, mutate } = useSWR<MonthlyMatrixResponse>(
    user?.id
      ? [
          '/admin/customer-content/monthly-matrix',
          user.id,
          user.role,
          filterMode,
          filterMode === 'MONTH' ? selectedYear : rangeStart,
          filterMode === 'MONTH' ? selectedMonth : rangeEnd,
          search,
          teamMemberFilter,
          statusFilter,
          roleFilter,
        ]
      : null,
    () => adminService.getMonthlyScheduleMatrix({
      year: filterMode === 'MONTH' ? selectedYear : undefined,
      month: filterMode === 'MONTH' ? selectedMonth : undefined,
      startDate: filterMode === 'RANGE' ? rangeStart : undefined,
      endDate: filterMode === 'RANGE' ? rangeEnd : undefined,
      search: search.trim() || undefined,
      teamMember: teamMemberFilter !== 'ALL' ? teamMemberFilter : undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
      roleFilter: roleFilter !== 'ALL' ? roleFilter : undefined,
    }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const daysInMonth = data?.daysInMonth || [];
  const clientRows = data?.clientRows || [];
  const dailyTotals = data?.dailyTotals || {};
  const monthStats = data?.monthStats || {
    totalClients: 0,
    totalScheduledTasks: 0,
    totalDesigns: 0,
    totalReels: 0,
    totalAds: 0,
    singleTaskCompliantCount: 0,
    totalViolationsCount: 0,
    isFullyCompliant: true,
  };
  const singleTaskViolations = data?.singleTaskViolations || [];

  // Extract dynamic unique team members from current data
  const availableTeamMembers = useMemo(() => {
    const set = new Set<string>();
    clientRows.forEach(r => {
      if (r.client.designer) set.add(r.client.designer);
      if (r.client.videoEditor) set.add(r.client.videoEditor);
      if (r.client.contentWriter) set.add(r.client.contentWriter);
      if (r.client.employee) set.add(r.client.employee);
    });
    return Array.from(set).sort();
  }, [clientRows]);

  // Month navigation
  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(y => y - 1);
    } else {
      setSelectedMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(y => y + 1);
    } else {
      setSelectedMonth(m => m + 1);
    }
  };

  const handleGoCurrentMonth = () => {
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth() + 1);
  };

  // Run Batch Auto Distribution for all clients this month
  const handleBatchAutoScheduleAll = async () => {
    const isConfirmed = await confirm({
      title: `⚡ خوارزمية التوزيع الذكي والتوازن التشغيلي - ${ARABIC_MONTHS[selectedMonth - 1]} ${selectedYear}`,
      message: `سيقوم النظام بإعادة هندسة وتوزيع المهام لكافة العملاء وفق القواعد الصارمة التالية:\n\n1️⃣ قاعدة النشر اليومي الفردي: نشاط واحد فقط في اليوم لكل عميل (تصميم أو ريلز) دون تكدس، لضمان استمرارية النشر اليومي.\n2️⃣ خوارزمية التوازن التشغيلي: توزيع المهام بالتساوي على أيام الشهر لتفادي أيام الضغط العالي وتكافؤ الحمل بين المصممين والمونتيرين.\n3️⃣ الاستبعاد التام ليوم الجمعة كعطلة رسمية (0 مهام).\n\nهل ترغب في متابعة التوزيع الذكي الآن؟`,
      confirmLabel: 'نعم، تشغيل محرك التوزيع المتوازن',
      cancelLabel: 'إلغاء',
    });

    if (!isConfirmed) return;

    try {
      setIsAutoDistributing(true);
      const res = await adminService.batchAutoSchedule({
        year: selectedYear,
        month: selectedMonth,
        clearExisting: true,
      });

      toast(res.message || 'تم التوزيع الآلي المتوازن بنجاح وفق القواعد الذكية!', 'success');
      mutate();
    } catch (err: any) {
      toast(err?.message || 'فشل التوزيع الآلي', 'error');
    } finally {
      setIsAutoDistributing(false);
    }
  };

  // Run Single Client Auto Schedule
  const handleClientAutoSchedule = async (row: MonthlyMatrixClientRow) => {
    try {
      setIsAutoDistributing(true);
      const pkg = row.client.packageDetails;
      const res = await adminService.autoScheduleCustomerContent(row.client.id, {
        packageName: pkg?.packageName || row.client.service,
        designsCount: row.designsQuota,
        reelsCount: row.reelsQuota,
        adsCount: row.adsQuota,
        clearExisting: true,
      });

      toast(res.message || `تمت جدولة وتوزيع خطة العميل ${row.client.name} بنجاح`, 'success');
      mutate();
    } catch (err: any) {
      toast(err?.message || 'فشل التوزيع للعميل', 'error');
    } finally {
      setIsAutoDistributing(false);
    }
  };

  // Open Quick Day Cell Editor
  const handleOpenDayEditor = (row: MonthlyMatrixClientRow, day: MonthlyMatrixDay) => {
    const tasks = row.days[day.dateStr] || [];
    const hasDesign = tasks.some(t => t.contentType === 'DESIGN');
    const hasReel = tasks.some(t => t.contentType === 'REEL');
    const hasAd = tasks.some(t => t.contentType === 'AD_CAMPAIGN');

    setEditorState({
      isOpen: true,
      row,
      day,
      hasDesign,
      hasReel,
      hasAd,
      customTitle: '',
      customNotes: '',
    });
  };

  // Toggle single item on a specific day
  const handleToggleDayContent = async (contentType: CustomerContentType, currentActive: boolean) => {
    if (!editorState.row || !editorState.day) return;
    const clientId = editorState.row.client.id;
    const dateStr = editorState.day.dateStr;

    try {
      setIsSavingDay(true);
      const res = await adminService.toggleDayItem({
        clientId,
        dateStr,
        contentType,
        active: !currentActive,
        title: editorState.customTitle?.trim() || undefined,
        notes: editorState.customNotes?.trim() || undefined,
      });

      toast(res.message, 'success');

      // Update local editor state
      if (contentType === 'DESIGN') setEditorState(prev => ({ ...prev, hasDesign: !currentActive }));
      if (contentType === 'REEL') setEditorState(prev => ({ ...prev, hasReel: !currentActive }));
      if (contentType === 'AD_CAMPAIGN') setEditorState(prev => ({ ...prev, hasAd: !currentActive }));

      mutate();
    } catch (err: any) {
      toast(err?.message || 'فشل تعديل حالة النشر', 'error');
    } finally {
      setIsSavingDay(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full min-w-0" dir="rtl">
      {/* ========================================================
          1. HEADER & CONTROLS TOOLBAR
          ======================================================== */}
      {showTitleHeader && (
        <div className="bg-white p-4 sm:p-6 md:p-7 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="p-1.5 bg-amber-400 text-slate-950 rounded-xl font-bold shadow-xs shrink-0">
                <CalendarDays className="w-4 h-4" />
              </span>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                جدول توزيع الخطة الشهرية لمواعيد النشر والخدمات
              </h2>
              <span className="text-xs px-3 py-0.5 rounded-full bg-amber-50 text-amber-900 font-bold border border-amber-300">
                شهر {ARABIC_MONTHS[selectedMonth - 1]} {selectedYear}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium max-w-2xl">
              عرض شامل لتوزيع مخرجات كل عميل على مدار أيام الشهر (تصاميم، ريلزات، إعلانات ممولة) مع التوزيع الآلي والتعديل اليدوي الفوري بالنقر المباشر على أي يوم.
            </p>
          </div>

          {/* Action Buttons: Batch Auto Schedule, Print, Refresh */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {!effectiveReadOnly ? (
              <button
                onClick={handleBatchAutoScheduleAll}
                disabled={isAutoDistributing}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-950 hover:bg-slate-900 text-[#fbd700] text-xs font-black rounded-xl shadow-md border border-[#fbd700]/30 transition transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer disabled:opacity-60"
                title="توزيع آلي ذكي لجميع العملاء لشهر كامل بالتساوي مع استبعاد الجمعة"
              >
                <Sparkles className={cn("w-4 h-4", isAutoDistributing && "animate-spin text-amber-400")} />
                <span>{isAutoDistributing ? 'جاري التوزيع الآلي...' : '⚡ توزيع آلي ذكي للخطة الشهرية لجميع العملاء'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#eef4e2] text-[#2e3f16] border border-[#c7d8a7] text-xs font-black">
                <Lock className="w-3.5 h-3.5 text-[#5c7a29]" />
                <span>للقراءة فقط — التعديل محصور بالإدارة</span>
              </span>
            )}

            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
              title="طباعة الخطة الشهرية"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>طباعة</span>
            </button>

            <button
              onClick={() => mutate()}
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin text-amber-500")} />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          2. MONTH NAVIGATOR, FILTERS & DISTINCT COLOR LEGEND
          ======================================================== */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          {/* View Mode & Date Selection */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Mode Switcher Tabs */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => setFilterMode('MONTH')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5",
                  filterMode === 'MONTH'
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <CalendarDays className="w-3.5 h-3.5 text-amber-500" />
                حسب الشهر
              </button>

              <button
                type="button"
                onClick={() => setFilterMode('RANGE')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5",
                  filterMode === 'RANGE'
                    ? "bg-slate-950 text-[#fbd700] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Filter className="w-3.5 h-3.5 text-amber-400" />
                فلترة (من - إلى)
              </button>
            </div>

            {/* MONTH MODE CONTROLS */}
            {filterMode === 'MONTH' && (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
                  <button
                    onClick={handlePrevMonth}
                    title="الشهر السابق"
                    className="p-2 hover:bg-white rounded-xl text-slate-700 transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <div className="px-5 py-1 text-center min-w-[150px]">
                    <span className="text-sm font-black text-slate-900 block">
                      {ARABIC_MONTHS[selectedMonth - 1]} {selectedYear}
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      {daysInMonth.length} يوم في هذا الشهر
                    </span>
                  </div>
                  <button
                    onClick={handleNextMonth}
                    title="الشهر التالي"
                    className="p-2 hover:bg-white rounded-xl text-slate-700 transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={handleGoCurrentMonth}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shadow-2xs"
                >
                  الشهر الحالي
                </button>

                <button
                  onClick={() => setFilterMode('RANGE')}
                  title="تفعيل الفلترة المخصصة بالتاريخ من - إلى"
                  className="px-3 py-2 rounded-xl text-xs font-bold border border-amber-300/80 bg-amber-50 hover:bg-amber-100 text-amber-900 cursor-pointer flex items-center gap-1.5 transition"
                >
                  <Filter className="w-3.5 h-3.5 text-amber-600" />
                  فلترة من - إلى
                </button>
              </div>
            )}

            {/* RANGE MODE CONTROLS (من - إلى) */}
            {filterMode === 'RANGE' && (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
                  <div className="flex items-center gap-1 px-2">
                    <span className="text-xs font-black text-slate-700">من:</span>
                    <input
                      type="date"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(e.target.value)}
                      className="text-xs font-bold px-2 py-1 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </div>

                  <div className="flex items-center gap-1 px-2 border-r border-slate-200">
                    <span className="text-xs font-black text-slate-700">إلى:</span>
                    <input
                      type="date"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(e.target.value)}
                      className="text-xs font-bold px-2 py-1 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </div>
                </div>

                {/* Range Presets */}
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const s = new Date();
                      const e = new Date();
                      e.setDate(e.getDate() + 29);
                      setRangeStart(s.toISOString().split('T')[0]);
                      setRangeEnd(e.toISOString().split('T')[0]);
                    }}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                  >
                    30 يوماً
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const s = new Date();
                      const e = new Date();
                      e.setDate(e.getDate() + 13);
                      setRangeStart(s.toISOString().split('T')[0]);
                      setRangeEnd(e.toISOString().split('T')[0]);
                    }}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                  >
                    14 يوماً
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('MONTH')}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                  >
                    الرجوع للشهري
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Search & Team Filter */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Quick Search */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder="بحث باسم العميل أو الخدمة..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pr-9 pl-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute left-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Dynamic Team Member Filter */}
            <select
              value={teamMemberFilter}
              onChange={(e) => setTeamMemberFilter(e.target.value)}
              className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
              style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
            >
              <option value="ALL">جميع أعضاء الفريق (الكل)</option>
              {availableTeamMembers.map((member) => (
                <option key={`team-opt-${member}`} value={member}>
                  {member}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
              style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
            >
              <option value="ALL">جميع الحالات</option>
              <option value="جاري">🟢 جاري</option>
              <option value="متوقف">🔴 متوقف</option>
              <option value="مجدد">🔵 مجدد</option>
            </select>
          </div>
        </div>

        {/* SMART SCHEDULING & WORKLOAD BALANCING STATUS BAR */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Rule 1: One Task Per Day Badge */}
            <div className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border transition shadow-2xs",
              monthStats.totalViolationsCount === 0
                ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                : "bg-amber-50 border-amber-300 text-amber-950"
            )}>
              <ShieldCheck className={cn("w-4 h-4", monthStats.totalViolationsCount === 0 ? "text-emerald-600" : "text-amber-600")} />
              <span>قاعدة النشر اليومي الفردي:</span>
              <strong className={monthStats.totalViolationsCount === 0 ? "text-emerald-700" : "text-amber-800"}>
                {monthStats.totalViolationsCount === 0 ? "نشاط واحد يومياً لكل عميل (متوافق 100%)" : `${monthStats.totalViolationsCount} يوم بتكليف متعدد`}
              </strong>
            </div>

            {/* Rule 2: Friday Off Official Holiday */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-rose-50 border border-rose-200 text-rose-950 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-rose-500"></span>
              <span>استبعاد يوم الجمعة:</span>
              <strong className="text-rose-700">عطلة رسمية (0 مهام)</strong>
            </div>

            {/* Rule 3: Workload Level Indicators */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-slate-50 border border-slate-200 text-slate-800 shadow-2xs text-[11px]">
              <span className="text-slate-500">مستويات ضغط الفريق:</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black">🟢 متوازن (1-5)</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-black">🟡 معتدل (6-9)</span>
              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 font-black">🔴 ذروة (10+)</span>
            </div>
          </div>

          {/* Service Color Legend & Quick Metrics */}
          <div className="flex items-center gap-3 flex-wrap text-xs">
            {/* Design: Amber */}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 font-black text-[11px]">
              <span className="w-3.5 h-3.5 rounded bg-amber-400 text-slate-950 flex items-center justify-center font-bold text-[9px]">✓</span>
              <span>تصاميم</span>
            </div>

            {/* Reel: Sky */}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-300 text-sky-950 font-black text-[11px]">
              <span className="w-3.5 h-3.5 rounded bg-sky-500 text-white flex items-center justify-center font-bold text-[9px]">✓</span>
              <span>ريلزات</span>
            </div>

            {/* Ads: Purple */}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-300 text-purple-950 font-black text-[11px]">
              <span className="w-3.5 h-3.5 rounded bg-purple-600 text-white flex items-center justify-center font-bold text-[9px]">✓</span>
              <span>إعلانات</span>
            </div>

            {/* Quick Metrics Bar */}
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 border-r border-slate-200 pr-2 mr-1">
              <span className="px-2 py-0.5 bg-slate-100 rounded-md">
                العملاء: <strong className="text-slate-900">{clientRows.length}</strong>
              </span>
              <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded-md">
                التصاميم: <strong>{monthStats.totalDesigns}</strong>
              </span>
              <span className="px-2 py-0.5 bg-sky-100 text-sky-900 rounded-md">
                الريلزات: <strong>{monthStats.totalReels}</strong>
              </span>
              <span className="px-2 py-0.5 bg-purple-100 text-purple-900 rounded-md">
                الإعلانات: <strong>{monthStats.totalAds}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          3. MASTER MONTHLY MATRIX DATA TABLE
          ======================================================== */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar min-h-[360px]">
          <table className="w-full text-right border-collapse text-xs select-none">
            {/* Table Header: Sticky Columns + Days 1 to 31 */}
            <thead>
              <tr className="bg-[#253214] text-white border-b border-[#3a4d20] text-[11px] font-black uppercase tracking-wider">
                {/* 1. Client Info (Sticky Right) */}
                <th className="p-3 sm:p-3.5 sticky right-0 bg-[#1e290f] z-30 min-w-[145px] sm:min-w-[200px] border-l border-[#3a4d20] shadow-[2px_0_5px_rgba(0,0,0,0.25)] text-[#fbd700]">
                  <div className="flex items-center justify-between">
                    <span>العميل / الخدمة</span>
                    <Users className="w-3.5 h-3.5 text-[#fbd700]" />
                  </div>
                </th>

                {/* 2. Quota Column: Designs (عمود التصاميم) */}
                <th className="p-3 text-center bg-[#253214] z-20 min-w-[70px] border-l border-[#3a4d20] text-amber-300">
                  <div className="flex flex-col items-center justify-center">
                    <Palette className="w-3.5 h-3.5 mb-0.5 text-amber-400" />
                    <span>التصاميم</span>
                  </div>
                </th>

                {/* 3. Quota Column: Reels (عمود الريلزات) */}
                <th className="p-3 text-center bg-[#253214] z-20 min-w-[70px] border-l border-[#3a4d20] text-sky-300">
                  <div className="flex flex-col items-center justify-center">
                    <Video className="w-3.5 h-3.5 mb-0.5 text-sky-400" />
                    <span>الريلزات</span>
                  </div>
                </th>

                {/* 4. Quota Column: Ads (عمود الإعلانات) */}
                <th className="p-3 text-center bg-[#253214] z-20 min-w-[70px] border-l border-[#3a4d20] text-purple-300">
                  <div className="flex flex-col items-center justify-center">
                    <Megaphone className="w-3.5 h-3.5 mb-0.5 text-purple-400" />
                    <span>الإعلانات</span>
                  </div>
                </th>

                {/* 5. Quick Actions for Client (Admin only) */}
                {!effectiveReadOnly && (
                  <th className="p-3 text-center bg-[#253214] z-20 min-w-[85px] border-l border-[#3a4d20] text-slate-200">
                    <span>إجراءات</span>
                  </th>
                )}

                {/* 6. Days of the Month with Workload Level Indicators */}
                {daysInMonth.map((d) => {
                  const dayStat = dailyTotals[d.dateStr] || { total: 0, designs: 0, reels: 0, ads: 0 };
                  const isHigh = dayStat.total >= 10;
                  const isModerate = dayStat.total >= 6 && dayStat.total < 10;
                  const isOptimal = dayStat.total > 0 && dayStat.total <= 5;

                  return (
                    <th
                      key={`th-day-${d.dateStr}`}
                      className={cn(
                        "p-2 text-center border-l border-slate-800 font-black min-w-[52px] transition-colors",
                        d.isFriday ? "bg-rose-950/70 text-rose-300" : d.isToday ? "bg-amber-400/20 text-amber-300" : "bg-slate-900 text-slate-200"
                      )}
                      title={d.isFriday ? "الجمعة: عطلة أسبوعية رسمية (0 مهام)" : `إجمالي مهام هذا اليوم: ${dayStat.total} (تصاميم: ${dayStat.designs}، ريلز: ${dayStat.reels}، إعلانات: ${dayStat.ads})`}
                    >
                      <div className="flex flex-col items-center justify-center gap-0.5">
                        <span className={cn(
                          "text-xs font-black",
                          d.isToday && "px-1.5 py-0.5 bg-amber-400 text-slate-950 rounded-full"
                        )}>
                          {d.dayNumber}
                        </span>
                        <span className={cn(
                          "text-[9px] font-bold",
                          d.isFriday ? "text-rose-400" : "text-slate-400"
                        )}>
                          {d.dayName.slice(0, 4)}
                        </span>

                        {/* Daily Workload Level Badge */}
                        {d.isFriday ? (
                          <span className="text-[8px] px-1 py-0.2 rounded bg-rose-500/20 text-rose-300 font-bold">عطلة</span>
                        ) : dayStat.total > 0 ? (
                          <span className={cn(
                            "text-[8px] px-1 py-0.2 rounded font-black",
                            isOptimal && "bg-emerald-500/20 text-emerald-300",
                            isModerate && "bg-amber-500/30 text-amber-300",
                            isHigh && "bg-rose-500/40 text-rose-200"
                          )}>
                            {dayStat.total}م
                          </span>
                        ) : (
                          <span className="text-[8px] text-slate-600">—</span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            {/* Table Body: Each row is a Client */}
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={(effectiveReadOnly ? 4 : 5) + daysInMonth.length} className="p-16 text-center text-slate-500 font-bold">
                    <RefreshCw className="w-8 h-8 text-amber-400 animate-spin mx-auto mb-2" />
                    <span>جاري تحميل جدول الخطة الشهرية الشاملة...</span>
                  </td>
                </tr>
              ) : clientRows.length === 0 ? (
                <tr>
                  <td colSpan={(effectiveReadOnly ? 4 : 5) + daysInMonth.length} className="p-16 text-center text-slate-400 font-bold">
                    <CalendarDays className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    <span>لم يتم العثور على أي عملاء مسجلين أو مطابقة لخيارات التصفية.</span>
                  </td>
                </tr>
              ) : (
                clientRows.map((row) => (
                  <tr key={`client-row-${row.client.id}`} className="hover:bg-[#f7faef] transition-colors group">
                    {/* 1. Client Info (Sticky Right) */}
                    <td className="p-3 sticky right-0 bg-white group-hover:bg-[#f7faef] z-10 border-l border-[#e9efe0] shadow-[2px_0_5px_rgba(0,0,0,0.03)]">
                      <div className="space-y-1">
                        {effectiveReadOnly ? (
                          onClientSelect ? (
                            <button
                              type="button"
                              onClick={() => onClientSelect(row.client.id)}
                              className="font-black text-[#18220b] hover:text-[#5c7a29] transition flex items-center gap-1.5 cursor-pointer text-right"
                            >
                              <div className="w-6 h-6 rounded-md bg-[#eef4e2] text-[#2b3b14] flex items-center justify-center font-black text-[11px] shrink-0 border border-[#c7d8a7]">
                                {row.client.name.slice(0, 1)}
                              </div>
                              <span className="truncate max-w-[130px] font-extrabold">{row.client.name}</span>
                              <ExternalLink className="w-3 h-3 text-[#7a8f54] shrink-0" />
                            </button>
                          ) : (
                            <div className="font-black text-[#18220b] flex items-center gap-1.5">
                              <div className="w-6 h-6 rounded-md bg-[#eef4e2] text-[#2b3b14] flex items-center justify-center font-black text-[11px] shrink-0 border border-[#c7d8a7]">
                                {row.client.name.slice(0, 1)}
                              </div>
                              <span className="truncate max-w-[130px] font-extrabold">{row.client.name}</span>
                            </div>
                          )
                        ) : (
                          <Link
                            to={`/admin/customer-data/${row.client.id}`}
                            className="font-black text-slate-900 hover:text-amber-600 transition flex items-center gap-1.5"
                          >
                            <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-950 flex items-center justify-center font-black text-[11px] shrink-0 border border-amber-300">
                              {row.client.name.slice(0, 1)}
                            </div>
                            <span className="truncate max-w-[130px] font-extrabold">{row.client.name}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                          </Link>
                        )}
                        <div className="text-[10px] text-slate-400 truncate max-w-[170px]">
                          {row.client.packageDetails?.packageName || row.client.service}
                        </div>
                        {/* Assigned Staff Mini preview */}
                        <div className="flex items-center gap-1.5 text-[9px] text-slate-400 font-semibold truncate">
                          {row.client.designer && <span title={`المصمم: ${row.client.designer}`}>🎨 {row.client.designer.split(' ')[0]}</span>}
                          {row.client.videoEditor && <span title={`المونتير: ${row.client.videoEditor}`}>🎬 {row.client.videoEditor.split(' ')[0]}</span>}
                        </div>
                      </div>
                    </td>

                    {/* 2. عمود التصاميم (Design Quota & Count) */}
                    <td className="p-2 text-center border-l border-slate-100 bg-amber-50/20">
                      <div className="flex flex-col items-center justify-center">
                        <span className="font-black text-xs text-amber-900">
                          {row.scheduledDesigns}
                        </span>
                        <span className="text-[10px] text-amber-700/80 font-bold">
                          / {row.designsQuota}
                        </span>
                      </div>
                    </td>

                    {/* 3. عمود الريلزات (Reels Quota & Count) */}
                    <td className="p-2 text-center border-l border-slate-100 bg-sky-50/20">
                      <div className="flex flex-col items-center justify-center">
                        <span className="font-black text-xs text-sky-900">
                          {row.scheduledReels}
                        </span>
                        <span className="text-[10px] text-sky-700/80 font-bold">
                          / {row.reelsQuota}
                        </span>
                      </div>
                    </td>

                    {/* 4. عمود الإعلانات (Ads Quota & Count) */}
                    <td className="p-2 text-center border-l border-slate-100 bg-purple-50/20">
                      <div className="flex flex-col items-center justify-center">
                        <span className="font-black text-xs text-purple-900">
                          {row.scheduledAds}
                        </span>
                        <span className="text-[10px] text-purple-700/80 font-bold">
                          / {row.adsQuota}
                        </span>
                      </div>
                    </td>

                    {/* 5. Client Quick Actions (Admin only) */}
                    {!effectiveReadOnly && (
                      <td className="p-2 text-center border-l border-slate-100">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleClientAutoSchedule(row)}
                            className="p-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 transition cursor-pointer"
                            title="توزيع آلي ذكي لهذا العميل فقط"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            to={`/admin/customer-data/${row.client.id}`}
                            className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                            title="فتح صفحة تفاصيل العميل"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    )}

                    {/* 6. Days Cells: Small Colored Squares / Checkmarks & Multi-Options */}
                    {daysInMonth.map((d) => {
                      const dayTasks = row.days[d.dateStr] || [];
                      const hasDesign = dayTasks.some(t => t.contentType === 'DESIGN');
                      const hasReel = dayTasks.some(t => t.contentType === 'REEL');
                      const hasAd = dayTasks.some(t => t.contentType === 'AD_CAMPAIGN');
                      const hasAny = hasDesign || hasReel || hasAd;

                      return (
                        <td
                          key={`cell-${row.client.id}-${d.dateStr}`}
                          onClick={() => {
                            if (!effectiveReadOnly) {
                              handleOpenDayEditor(row, d);
                            }
                          }}
                          className={cn(
                            "p-1.5 text-center align-middle border-l border-slate-100 transition-colors relative group/cell",
                            !effectiveReadOnly && "cursor-pointer",
                            d.isFriday ? "bg-rose-50/25" : "",
                            !effectiveReadOnly && (d.isFriday ? "hover:bg-rose-100/50" : "hover:bg-amber-50/50"),
                            hasAny && "bg-slate-50/50"
                          )}
                          title={effectiveReadOnly ? `${d.dayName} ${d.dateStr} (للقراءة فقط)` : `${d.dayName} ${d.dateStr} - انقر لتعديل المهام يدوياً`}
                        >
                          {d.isFriday && !hasAny ? (
                            <span className="text-[9px] text-rose-300 font-bold block select-none">
                              —
                            </span>
                          ) : !hasAny ? (
                            <div className="w-full h-8 flex items-center justify-center">
                              {!effectiveReadOnly ? (
                                <span className="opacity-0 group-hover/cell:opacity-100 text-slate-400 transition-opacity">
                                  <Plus className="w-3.5 h-3.5" />
                                </span>
                              ) : (
                                <span className="text-[9px] text-slate-300 font-bold select-none">—</span>
                              )}
                            </div>
                          ) : (
                            /* COLORED SQUARES / CHECKMARKS IN CELL */
                            <div className="flex flex-wrap items-center justify-center gap-1 min-h-[30px] p-0.5 relative">
                              {/* One Task Per Day conflict indicator dot if >1 task */}
                              {dayTasks.length > 1 && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-rose-500 absolute -top-0.5 -right-0.5"
                                  title={`تنبيه: تم إدراج ${dayTasks.length} مهام لنفس العميل في هذا اليوم`}
                                />
                              )}

                              {/* 🟨 Design indicator: Yellow/Amber square with checkmark */}
                              {hasDesign && (
                                <div
                                  className="w-5 h-5 rounded-md bg-amber-400 text-slate-950 flex items-center justify-center shadow-xs border border-amber-500 font-black text-[10px] transform group-hover/cell:scale-110 transition-transform"
                                  title="تصميم جرافيك مجدول"
                                >
                                  ✓
                                </div>
                              )}

                              {/* 🟦 Reel indicator: Sky Blue square with checkmark */}
                              {hasReel && (
                                <div
                                  className="w-5 h-5 rounded-md bg-sky-500 text-white flex items-center justify-center shadow-xs border border-sky-600 font-black text-[10px] transform group-hover/cell:scale-110 transition-transform"
                                  title="فيديو ريلز مجدول"
                                >
                                  ✓
                                </div>
                              )}

                              {/* 🟪 Ad indicator: Purple square with checkmark */}
                              {hasAd && (
                                <div
                                  className="w-5 h-5 rounded-md bg-purple-600 text-white flex items-center justify-center shadow-xs border border-purple-700 font-black text-[10px] transform group-hover/cell:scale-110 transition-transform"
                                  title="حملة إعلانات ممولة مجدولة"
                                >
                                  ✓
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>

            {/* Bottom Row: Daily Totals Across All Clients with Workload Load-Balancing Feedback */}
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 text-slate-900 font-black">
                <td className="p-3 sticky right-0 bg-slate-100 z-10 border-l border-slate-300 font-black">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-amber-600" />
                    <span>إجمالي مهام اليوم:</span>
                  </div>
                </td>

                <td className="p-2 text-center border-l border-slate-300 bg-amber-100/60 font-black text-amber-950">
                  {monthStats.totalDesigns}
                </td>
                <td className="p-2 text-center border-l border-slate-300 bg-sky-100/60 font-black text-sky-950">
                  {monthStats.totalReels}
                </td>
                <td className="p-2 text-center border-l border-slate-300 bg-purple-100/60 font-black text-purple-950">
                  {monthStats.totalAds}
                </td>
                {!effectiveReadOnly && (
                  <td className="p-2 text-center border-l border-slate-300 text-slate-500 font-bold">
                    —
                  </td>
                )}

                {daysInMonth.map((d) => {
                  const dayStat = dailyTotals[d.dateStr] || { total: 0, designs: 0, reels: 0, ads: 0, loadLevel: 'ZERO', staffBreakdown: {} };
                  const isHighLoad = dayStat.total >= 10;
                  const isModerate = dayStat.total >= 6 && dayStat.total < 10;
                  const isOptimal = dayStat.total > 0 && dayStat.total <= 5;

                  const staffDetails = dayStat.staffBreakdown && Object.keys(dayStat.staffBreakdown).length > 0
                    ? Object.entries(dayStat.staffBreakdown).map(([name, count]) => `${name}: ${count}`).join(' | ')
                    : '';

                  return (
                    <td
                      key={`total-${d.dateStr}`}
                      className={cn(
                        "p-1 text-center border-l border-slate-200 font-bold",
                        d.isFriday && "bg-rose-100/60 text-rose-700",
                        isHighLoad && !d.isFriday && "bg-rose-100/70 text-rose-950",
                        isModerate && !d.isFriday && "bg-amber-100/70 text-amber-950",
                        isOptimal && !d.isFriday && "bg-emerald-50/70 text-emerald-950"
                      )}
                      title={d.isFriday ? "الجمعة: عطلة أسبوعية رسمية (0 مهام)" : `إجمالي مهام اليوم: ${dayStat.total}${staffDetails ? ` (${staffDetails})` : ''}`}
                    >
                      {d.isFriday ? (
                        <span className="text-[10px] text-rose-600 font-black">عطلة</span>
                      ) : dayStat.total === 0 ? (
                        <span className="text-[10px] text-slate-300 font-medium">0</span>
                      ) : (
                        <div className="flex flex-col items-center justify-center">
                          <span className={cn(
                            "text-xs font-black px-1.5 py-0.5 rounded-md",
                            isOptimal && "bg-emerald-200 text-emerald-950",
                            isModerate && "bg-amber-200 text-amber-950",
                            isHighLoad && "bg-rose-200 text-rose-950 font-black"
                          )}>
                            {dayStat.total}
                          </span>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ========================================================
          4. INTERACTIVE QUICK DAY EDITOR MODAL (تعديل يدوي تفاعلي - للإدارة فقط)
          ======================================================== */}
      {!effectiveReadOnly && (
        <Portal>
          <AnimatePresence>
            {editorState.isOpen && editorState.row && editorState.day && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto shadow-2xl border border-slate-200 text-slate-900 p-4 sm:p-6 space-y-5"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                      <CalendarDays className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-900">
                        تعديل جدول النشر: {editorState.row.client.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-bold">
                        يوم {editorState.day.dayName}، {editorState.day.dateStr}
                        {editorState.day.isFriday && ' (عطلة رسمية)'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setEditorState(prev => ({ ...prev, isOpen: false }))}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  {/* One Task Per Day Rule Guidance */}
                  <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-amber-950 font-bold leading-relaxed">
                      <strong>قاعدة النشر اليومي الفردي:</strong> يُنصح بتخصيص نشاط واحد فقط في اليوم للعميل (إما تصميم أو ريلز) لضمان استمرارية النشر اليومي وتفادي التكدس.
                    </div>
                  </div>

                  {editorState.hasDesign && editorState.hasReel && (
                    <div className="p-2.5 bg-rose-50 rounded-xl border border-rose-200 text-rose-950 text-[11px] font-black flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>ملاحظة: تم تفعيل تصميم وريلز معاً في نفس اليوم لهذا العميل (استثناء يدوي).</span>
                    </div>
                  )}

                  <p className="text-xs text-slate-600 font-medium">
                    انقر على أي خيار لتفعيله أو إلغائه مباشرة في هذا اليوم:
                  </p>

                  {/* Option 1: Design (تصميم) */}
                  <div
                    onClick={() => handleToggleDayContent('DESIGN', editorState.hasDesign)}
                    className={cn(
                      "p-3 rounded-2xl border flex items-center justify-between transition cursor-pointer select-none",
                      editorState.hasDesign
                        ? "bg-amber-50 border-amber-400 text-amber-950 ring-2 ring-amber-400/20"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs",
                        editorState.hasDesign ? "bg-amber-400 text-slate-950 shadow-xs" : "bg-slate-200 text-slate-600"
                      )}>
                        {editorState.hasDesign ? '✓' : <Palette className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <span className="font-black text-xs block">محتوى وتصميم جرافيك (Design)</span>
                        <span className="text-[10px] text-slate-500 block">
                          المسؤول: {editorState.row.client.designer || 'فريق التصميم'}
                        </span>
                      </div>
                    </div>
                    <span className={cn(
                      "text-[10px] font-black px-2 py-0.5 rounded-full",
                      editorState.hasDesign ? "bg-amber-200 text-amber-900" : "bg-slate-200 text-slate-600"
                    )}>
                      {editorState.hasDesign ? 'مفعل للنشر' : 'غير مجدول'}
                    </span>
                  </div>

                  {/* Option 2: Reel (ريلز وفيديو) */}
                  <div
                    onClick={() => handleToggleDayContent('REEL', editorState.hasReel)}
                    className={cn(
                      "p-3 rounded-2xl border flex items-center justify-between transition cursor-pointer select-none",
                      editorState.hasReel
                        ? "bg-sky-50 border-sky-400 text-sky-950 ring-2 ring-sky-400/20"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs",
                        editorState.hasReel ? "bg-sky-500 text-white shadow-xs" : "bg-slate-200 text-slate-600"
                      )}>
                        {editorState.hasReel ? '✓' : <Video className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <span className="font-black text-xs block">فيديو ريلز ومونتاج (Reel)</span>
                        <span className="text-[10px] text-slate-500 block">
                          المسؤول: {editorState.row.client.videoEditor || 'فريق المونتاج'}
                        </span>
                      </div>
                    </div>
                    <span className={cn(
                      "text-[10px] font-black px-2 py-0.5 rounded-full",
                      editorState.hasReel ? "bg-sky-200 text-sky-900" : "bg-slate-200 text-slate-600"
                    )}>
                      {editorState.hasReel ? 'مفعل للنشر' : 'غير مجدول'}
                    </span>
                  </div>

                  {/* Option 3: Ad Campaign (إعلان ممول) */}
                  <div
                    onClick={() => handleToggleDayContent('AD_CAMPAIGN', editorState.hasAd)}
                    className={cn(
                      "p-3 rounded-2xl border flex items-center justify-between transition cursor-pointer select-none",
                      editorState.hasAd
                        ? "bg-purple-50 border-purple-400 text-purple-950 ring-2 ring-purple-400/20"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs",
                        editorState.hasAd ? "bg-purple-600 text-white shadow-xs" : "bg-slate-200 text-slate-600"
                      )}>
                        {editorState.hasAd ? '✓' : <Megaphone className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <span className="font-black text-xs block">حملة إعلانات ممولة (Ad Campaign)</span>
                        <span className="text-[10px] text-slate-500 block">
                          المسؤول: {editorState.row.client.employee || 'أخصائي الإعلانات'}
                        </span>
                      </div>
                    </div>
                    <span className={cn(
                      "text-[10px] font-black px-2 py-0.5 rounded-full",
                      editorState.hasAd ? "bg-purple-200 text-purple-900" : "bg-slate-200 text-slate-600"
                    )}>
                      {editorState.hasAd ? 'مفعل للنشر' : 'غير مجدول'}
                    </span>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <Link
                    to={`/admin/customer-data/${editorState.row.client.id}`}
                    className="text-xs font-bold text-slate-600 hover:text-amber-600 flex items-center gap-1"
                  >
                    <span>فتح الملف الكامل للعميل</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  <button
                    onClick={() => setEditorState(prev => ({ ...prev, isOpen: false }))}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 cursor-pointer"
                  >
                    تم والإنهاء
                  </button>
                </div>
              </motion.div>
            </div>
            )}
          </AnimatePresence>
        </Portal>
      )}
    </div>
  );
};
