import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CalendarDays, Sparkles, Palette, Video, Megaphone, 
  PenTool, Users, Clock, ShieldCheck, RefreshCw, 
  Search, Filter, ExternalLink, Plus, Eye, ChevronRight, 
  ChevronLeft, ArrowUpRight, CheckCircle2, AlertCircle, 
  Layers, Printer, Download, FolderKanban, Lock
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminService } from '@client/services/adminService';
import { 
  PublishingCalendarResponse, CustomerContentItem, 
  CustomerWithContentCounts, CustomerContentType 
} from '@shared/types';
import { WeeklyScheduleMatrixView } from './WeeklyScheduleMatrixView';
import { MonthlyScheduleMatrixView } from './MonthlyScheduleMatrixView';
import { SeoHead } from '@client/components/SeoHead';
import { cn } from '@client/lib/utils';
import { useUi } from '@client/context/UiContext';
import { useAuth } from '@client/context/AuthContext';
import { Portal } from '@client/components/Portal';

const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export const PublishingSchedulePage: React.FC = () => {
  const { toast } = useUi();
  const { user } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const now = new Date();

  // Active Main Tab: 'MONTHLY' | 'WEEKLY' | 'CALENDAR' | 'CLIENTS'
  const [activeTab, setActiveTab] = useState<'MONTHLY' | 'WEEKLY' | 'CALENDAR' | 'CLIENTS'>('MONTHLY');

  // Calendar State
  const [calViewMode, setCalViewMode] = useState<'MONTH' | 'RANGE'>('MONTH');
  const [calYear, setCalYear] = useState<number>(now.getFullYear());
  const [calMonth, setCalMonth] = useState<number>(now.getMonth() + 1);
  const [rangeStart, setRangeStart] = useState<string>(() => {
    const s = new Date();
    return s.toISOString().split('T')[0];
  });
  const [rangeEnd, setRangeEnd] = useState<string>(() => {
    const e = new Date();
    e.setDate(e.getDate() + 29);
    return e.toISOString().split('T')[0];
  });
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>('ALL');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('ALL');

  // Single Day Selected Drawer/Modal State
  const [activeDayModal, setActiveDayModal] = useState<{
    dateStr: string;
    dayNum: number;
    tasks: CustomerContentItem[];
  } | null>(null);

  // Fetch Calendar Data
  const { data: calendarData, isLoading: isCalLoading, mutate: mutateCal } = useSWR<PublishingCalendarResponse>(
    activeTab === 'CALENDAR' && user?.id
      ? ['/admin/customer-content/calendar', user.id, user.role, calYear, calMonth, selectedClientFilter, selectedTypeFilter]
      : null,
    () => adminService.getPublishingCalendar({
      year: calYear,
      month: calMonth,
      clientId: selectedClientFilter !== 'ALL' ? selectedClientFilter : undefined,
      contentType: selectedTypeFilter !== 'ALL' ? selectedTypeFilter : undefined,
    }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  // Fetch Directory Clients for filter
  const { data: directoryData } = useSWR(
    user?.id ? ['/admin/customer-content/directory', user.id, user.role] : null,
    () => adminService.getCustomerContentDirectory(),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const directory: CustomerWithContentCounts[] = directoryData?.directory || [];
  const calendarItems = calendarData?.items || [];
  const stats = calendarData?.stats || {
    total: 0,
    designs: 0,
    reels: 0,
    ads: 0,
    completed: 0,
    inProgress: 0,
  };

  // Calendar Grid Days for Month or Range View
  const calendarDays = useMemo(() => {
    if (calViewMode === 'RANGE' && rangeStart && rangeEnd) {
      const days = [];
      const curr = new Date(rangeStart + 'T00:00:00');
      const end = new Date(rangeEnd + 'T23:59:59');

      while (curr <= end) {
        const y = curr.getFullYear();
        const m = curr.getMonth() + 1;
        const dayNum = curr.getDate();
        const dayOfWeek = curr.getDay();
        const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        const isFriday = dayOfWeek === 5;

        const dayTasks = calendarItems.filter(item => {
          if (!item.scheduledDate) return false;
          return item.scheduledDate.startsWith(dateStr);
        });

        days.push({
          dayNum,
          dayOfWeek,
          dateStr,
          monthName: ARABIC_MONTHS[m - 1],
          isFriday,
          tasks: dayTasks,
        });

        curr.setDate(curr.getDate() + 1);
      }
      return days;
    }

    // Default Month View
    const totalDays = new Date(calYear, calMonth, 0).getDate();
    return Array.from({ length: totalDays }, (_, i) => {
      const dayNum = i + 1;
      const d = new Date(calYear, calMonth - 1, dayNum);
      const dayOfWeek = d.getDay(); // 0: Sun, ... 5: Fri, 6: Sat
      const dateStr = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const isFriday = dayOfWeek === 5;

      const dayTasks = calendarItems.filter(item => {
        if (!item.scheduledDate) return false;
        return item.scheduledDate.startsWith(dateStr);
      });

      return {
        dayNum,
        dayOfWeek,
        dateStr,
        monthName: ARABIC_MONTHS[calMonth - 1],
        isFriday,
        tasks: dayTasks,
      };
    });
  }, [calViewMode, rangeStart, rangeEnd, calYear, calMonth, calendarItems]);

  const handlePrevCalMonth = () => {
    if (calMonth === 1) {
      setCalMonth(12);
      setCalYear(y => y - 1);
    } else {
      setCalMonth(m => m - 1);
    }
  };

  const handleNextCalMonth = () => {
    if (calMonth === 12) {
      setCalMonth(1);
      setCalYear(y => y + 1);
    } else {
      setCalMonth(m => m + 1);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-400 pb-16" dir="rtl">
      <SeoHead title="نظام الجدولة الآلية والتوزيع الذكي لمواعيد النشر - AZAI" robots="noindex, nofollow" />

      {/* ========================================================
          1. ENTERPRISE HERO HEADER
          ======================================================== */}
      <div className="bg-gradient-to-l from-slate-950 via-slate-900 to-[#121626] text-white p-7 sm:p-9 rounded-[2.5rem] border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-amber-400/10 rounded-full blur-[130px] pointer-events-none" />
        <div className="absolute bottom-0 left-12 w-[350px] h-[350px] bg-sky-500/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-xl shadow-amber-950/40">
              <CalendarDays className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="px-3 py-0.5 bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black rounded-full">
                  ⚡ Smart Publishing & Task Scheduling Engine
                </span>
                <span className="px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  استبعاد إلزامي ليوم الجمعة (عطلة رسمية)
                </span>
                {!isAdmin && (
                  <span className="px-2.5 py-0.5 bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-black rounded-full flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    للقراءة فقط — التعديل محصور بالإدارة
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                نظام الجدولة الآلية والتوزيع الذكي لمواعيد النشر والمهام
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm font-medium mt-1 max-w-2xl leading-relaxed">
                توزيع كميات الباقات والاشتراكات بالتساوي والتوازن على مدار الشهر لكل عميل، ومتابعة الجدول الأسبوعي للمصمم والمونتير وأخصائي الإعلانات وكاتب المحتوى.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto flex-wrap">
            <button
              onClick={() => setActiveTab('MONTHLY')}
              className={cn(
                "px-5 py-3 font-black rounded-xl text-xs flex items-center gap-2 shadow-lg transition transform hover:-translate-y-0.5 cursor-pointer",
                activeTab === 'MONTHLY'
                  ? "bg-[#fbd700] text-slate-950 ring-2 ring-[#fbd700]/50"
                  : "bg-amber-400/20 text-[#fbd700] border border-amber-400/40 hover:bg-[#fbd700] hover:text-slate-950"
              )}
            >
              <Sparkles className="w-4 h-4" />
              <span>خطة النشر على مدار الشهر (Full Month Plan)</span>
            </button>

            <Link
              to="/admin/customer-data"
              className="px-4 py-3 bg-white/10 hover:bg-white/15 text-white font-bold rounded-xl text-xs flex items-center gap-2 border border-white/10 transition cursor-pointer"
            >
              <FolderKanban className="w-4 h-4 text-amber-400" />
              <span>دليل العملاء</span>
            </Link>
          </div>
        </div>

        {/* 4 Main View Tabs */}
        <div className="mt-8 pt-5 border-t border-slate-800 flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab('MONTHLY')}
            className={cn(
              "px-5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
              activeTab === 'MONTHLY'
                ? "bg-amber-400 text-slate-950 shadow-md font-black ring-2 ring-amber-400/40"
                : "bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white"
            )}
          >
            <CalendarDays className="w-4 h-4" />
            <span>خطة الشهر الشاملة وتوزيع الخدمات (Monthly Matrix)</span>
          </button>

          <button
            onClick={() => setActiveTab('WEEKLY')}
            className={cn(
              "px-5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
              activeTab === 'WEEKLY'
                ? "bg-amber-400 text-slate-950 shadow-md font-black ring-2 ring-amber-400/40"
                : "bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white"
            )}
          >
            <Clock className="w-4 h-4" />
            <span>الجدول الأسبوعي للفرق (Weekly Dispatcher)</span>
          </button>

          <button
            onClick={() => setActiveTab('CALENDAR')}
            className={cn(
              "px-5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
              activeTab === 'CALENDAR'
                ? "bg-amber-400 text-slate-950 shadow-md font-black ring-2 ring-amber-400/40"
                : "bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white"
            )}
          >
            <CalendarDays className="w-4 h-4" />
            <span>التقويم الشهري (Master Calendar)</span>
          </button>

          <button
            onClick={() => setActiveTab('CLIENTS')}
            className={cn(
              "px-5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
              activeTab === 'CLIENTS'
                ? "bg-amber-400 text-slate-950 shadow-md font-black ring-2 ring-amber-400/40"
                : "bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white"
            )}
          >
            <Users className="w-4 h-4" />
            <span>باقات العملاء والجدولة الذكية ({directory.length})</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          TAB 0: MONTHLY FULL-MONTH MATRIX (DESIGNS / REELS / ADS)
          ======================================================== */}
      {activeTab === 'MONTHLY' && (
        <MonthlyScheduleMatrixView showTitleHeader={false} readOnlyMode={!isAdmin} />
      )}

      {/* ========================================================
          TAB 1: WEEKLY ROLE-BASED DISPATCHER MATRIX
          ======================================================== */}
      {activeTab === 'WEEKLY' && (
        <WeeklyScheduleMatrixView showTitleHeader={false} readOnlyMode={!isAdmin} />
      )}

      {/* ========================================================
          TAB 2: MASTER MONTHLY CALENDAR
          ======================================================== */}
      {activeTab === 'CALENDAR' && (
        <div className="space-y-6">
          {/* Calendar Toolbar */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
            {/* Left Side: View Mode Switcher and Controls */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Mode Toggle Buttons */}
              <div className="flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setCalViewMode('MONTH')}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5",
                    calViewMode === 'MONTH'
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <CalendarDays className="w-3.5 h-3.5 text-amber-500" />
                  حسب الشهر
                </button>

                <button
                  type="button"
                  onClick={() => setCalViewMode('RANGE')}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5",
                    calViewMode === 'RANGE'
                      ? "bg-slate-950 text-[#fbd700] shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Filter className="w-3.5 h-3.5 text-amber-400" />
                  فلترة الأيام (من - إلى)
                </button>
              </div>

              {/* MONTH MODE CONTROLS */}
              {calViewMode === 'MONTH' && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
                    <button
                      onClick={handlePrevCalMonth}
                      className="p-2 hover:bg-white rounded-xl text-slate-700 transition cursor-pointer"
                      title="الشهر السابق"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="px-4 py-1 text-center min-w-[140px]">
                      <span className="text-sm font-black text-slate-900 block">
                        {ARABIC_MONTHS[calMonth - 1]} {calYear}
                      </span>
                    </div>
                    <button
                      onClick={handleNextCalMonth}
                      className="p-2 hover:bg-white rounded-xl text-slate-700 transition cursor-pointer"
                      title="الشهر التالي"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      setCalYear(now.getFullYear());
                      setCalMonth(now.getMonth() + 1);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    الشهر الحالي
                  </button>

                  <button
                    onClick={() => setCalViewMode('RANGE')}
                    title="تفعيل الفلترة المخصصة بالتاريخ من - إلى لرؤية توزيع الأيام"
                    className="px-4 py-2 rounded-xl text-xs font-black border-2 border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-md flex items-center gap-2 transition cursor-pointer active:scale-95"
                  >
                    <Filter className="w-4 h-4 text-slate-950" />
                    <span>فلترة الأيام (من - إلى)</span>
                  </button>
                </div>
              )}

              {/* RANGE MODE CONTROLS (من - إلى) */}
              {calViewMode === 'RANGE' && (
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
                      onClick={() => setCalViewMode('MONTH')}
                      className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                    >
                      إلغاء والعودة للشهر
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Side: Filters */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Client Filter */}
              <select
                value={selectedClientFilter}
                onChange={(e) => setSelectedClientFilter(e.target.value)}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
                style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
              >
                <option value="ALL">كافة العملاء</option>
                {directory.map(c => (
                  <option key={`opt-c-${c.id}`} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {/* Type Filter */}
              <select
                value={selectedTypeFilter}
                onChange={(e) => setSelectedTypeFilter(e.target.value)}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
                style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
              >
                <option value="ALL">كافة أنواع المحتوى</option>
                <option value="DESIGN">تصاميم الجرافيك فقط</option>
                <option value="REEL">فيديوهات الريلز فقط</option>
                <option value="AD_CAMPAIGN">الإعلانات الممولة فقط</option>
              </select>

              <button
                onClick={() => mutateCal()}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                title="تحديث البيانات"
              >
                <RefreshCw className={cn("w-4 h-4", isCalLoading && "animate-spin text-amber-500")} />
              </button>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-500 block">إجمالي مهام الشهر</span>
              <span className="text-xl font-black text-slate-950 mt-0.5 block">{stats.total} مهمة</span>
            </div>
            <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200 shadow-2xs">
              <span className="text-[11px] font-bold text-amber-800 block">تصاميم الجرافيك</span>
              <span className="text-xl font-black text-amber-950 mt-0.5 block">{stats.designs} تصميم</span>
            </div>
            <div className="p-3.5 bg-sky-50/70 rounded-2xl border border-sky-200 shadow-2xs">
              <span className="text-[11px] font-bold text-sky-800 block">فيديوهات وريلز</span>
              <span className="text-xl font-black text-sky-950 mt-0.5 block">{stats.reels} فيديو</span>
            </div>
            <div className="p-3.5 bg-purple-50/70 rounded-2xl border border-purple-200 shadow-2xs">
              <span className="text-[11px] font-bold text-purple-800 block">حملات إعلانات ممولة</span>
              <span className="text-xl font-black text-purple-950 mt-0.5 block">{stats.ads} حملة</span>
            </div>
          </div>

          {/* Calendar Grid View */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            {/* Header row */}
            <div className="grid grid-cols-7 text-center border-b border-slate-200 bg-slate-50 text-xs font-black text-slate-700 py-3">
              <div>السبت</div>
              <div>الأحد</div>
              <div>الإثنين</div>
              <div>الثلاثاء</div>
              <div>الأربعاء</div>
              <div>الخميس</div>
              <div className="text-rose-600 font-black">الجمعة (إجازة رسمية)</div>
            </div>

            {/* Days */}
            <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100">
              {calendarDays.map((d) => (
                <div
                  key={`all-cal-day-${d.dateStr}`}
                  onClick={() => {
                    if (d.tasks.length > 0) {
                      setActiveDayModal({
                        dateStr: d.dateStr,
                        dayNum: d.dayNum,
                        tasks: d.tasks,
                      });
                    }
                  }}
                  className={cn(
                    "min-h-[110px] p-2 transition relative flex flex-col justify-between cursor-pointer",
                    d.isFriday ? "bg-rose-50/20" : "bg-white hover:bg-slate-50/80"
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1">
                      <span className={cn(
                        "w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center",
                        d.isFriday ? "bg-rose-100 text-rose-800 font-black" : "text-slate-700"
                      )}>
                        {d.dayNum}
                      </span>
                      {calViewMode === 'RANGE' && (
                        <span className="text-[10px] text-slate-500 font-bold bg-slate-100 px-1 py-0.5 rounded">
                          {d.monthName}
                        </span>
                      )}
                    </div>
                    {d.isFriday && (
                      <span className="text-[9px] font-black text-rose-500 bg-rose-50 px-1 py-0.5 rounded border border-rose-200">
                        عطلة
                      </span>
                    )}
                    {d.tasks.length > 0 && (
                      <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-1.5 py-0.2 rounded-full">
                        {d.tasks.length} مهام
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 flex-1">
                    {d.tasks.slice(0, 3).map((task) => (
                      <div
                        key={`all-t-${task.id}`}
                        className={cn(
                          "p-1 rounded-lg text-[10px] font-bold truncate border",
                          task.contentType === 'DESIGN' && "bg-amber-50 text-amber-950 border-amber-200",
                          task.contentType === 'REEL' && "bg-sky-50 text-sky-950 border-sky-200",
                          task.contentType === 'AD_CAMPAIGN' && "bg-purple-50 text-purple-950 border-purple-200"
                        )}
                      >
                        <span className="font-black text-slate-800 ml-1">
                          {task.client?.name?.split(' ')[0]}:
                        </span>
                        <span>{task.title}</span>
                      </div>
                    ))}

                    {d.tasks.length > 3 && (
                      <div className="text-[9px] font-bold text-slate-400 text-center">
                        + {d.tasks.length - 3} مهام إضافية
                      </div>
                    )}

                    {d.isFriday && (
                      <div className="h-full flex items-center justify-center text-[10px] text-rose-400 font-bold">
                        مستبعد
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 3: CLIENT PACKAGES DIRECTORY & ENGINE
          ======================================================== */}
      {activeTab === 'CLIENTS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {directory.map((client) => {
              const pkg = client.packageDetails || {
                packageName: client.service || 'باقة مخصصة',
                designsCount: 12,
                reelsCount: 6,
                adsCount: 2,
              };

              return (
                <div
                  key={`pkg-card-${client.id}`}
                  className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/admin/customer-data/${client.id}`}
                          className="font-black text-slate-900 text-base hover:text-amber-600 transition flex items-center gap-1 group"
                        >
                          <span>{client.name}</span>
                          <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-amber-500" />
                        </Link>
                        <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200 inline-block mt-1">
                          {pkg.packageName || client.service}
                        </span>
                      </div>
                      <span className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded-full border",
                        client.status === 'جاري' && "bg-emerald-50 text-emerald-700 border-emerald-200",
                        client.status === 'متوقف' && "bg-rose-50 text-rose-700 border-rose-200",
                        client.status === 'مجدد' && "bg-blue-50 text-blue-700 border-blue-200"
                      )}>
                        {client.status}
                      </span>
                    </div>

                    {/* Quantities breakdown */}
                    <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-100">
                      <div className="p-2 bg-amber-50/60 rounded-xl border border-amber-200/60">
                        <span className="text-[10px] text-amber-800 font-bold block">تصاميم</span>
                        <span className="text-sm font-black text-amber-950 mt-0.5 block">{pkg.designsCount || 0}</span>
                      </div>
                      <div className="p-2 bg-sky-50/60 rounded-xl border border-sky-200/60">
                        <span className="text-[10px] text-sky-800 font-bold block">ريلز</span>
                        <span className="text-sm font-black text-sky-950 mt-0.5 block">{pkg.reelsCount || 0}</span>
                      </div>
                      <div className="p-2 bg-purple-50/60 rounded-xl border border-purple-200/60">
                        <span className="text-[10px] text-purple-800 font-bold block">إعلانات</span>
                        <span className="text-sm font-black text-purple-950 mt-0.5 block">{pkg.adsCount || 0}</span>
                      </div>
                    </div>

                    {/* Assigned Staff */}
                    <div className="text-[11px] text-slate-500 font-medium space-y-1 pt-1">
                      <div className="flex items-center justify-between">
                        <span>المصمم:</span>
                        <span className="font-bold text-slate-800">{client.designer || 'غير محدد'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>المونتير:</span>
                        <span className="font-bold text-slate-800">{client.videoEditor || 'غير محدد'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>كاتب المحتوى:</span>
                        <span className="font-bold text-slate-800">{client.contentWriter || 'غير محدد'}</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    to={`/admin/customer-data/${client.id}`}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs text-center transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <CalendarDays className="w-4 h-4 text-amber-400" />
                    <span>فتح جدول وجدولة العميل</span>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================
          DAY DETAILS MODAL LIGHTBOX
          ======================================================== */}
      <Portal>
        <AnimatePresence>
          {activeDayModal && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden text-slate-900 p-6 space-y-4 max-h-[85vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-amber-100 text-amber-900 rounded-xl font-bold">
                      <CalendarDays className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-900">
                        مهام ومواعيد نشر يوم: {activeDayModal.dateStr}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        إجمالي المهام المجدولة لهذا اليوم: {activeDayModal.tasks.length}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveDayModal(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-2.5">
                  {activeDayModal.tasks.map((task) => (
                    <div
                      key={`modal-t-${task.id}`}
                      className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "px-2 py-0.5 rounded-md font-bold text-[10px]",
                            task.contentType === 'DESIGN' && "bg-amber-100 text-amber-900",
                            task.contentType === 'REEL' && "bg-sky-100 text-sky-900",
                            task.contentType === 'AD_CAMPAIGN' && "bg-purple-100 text-purple-900"
                          )}>
                            {task.contentType === 'DESIGN' ? 'تصميم' : task.contentType === 'REEL' ? 'ريلز' : 'حملة إعلانية'}
                          </span>
                          <span className="font-black text-slate-900">
                            العميل: {task.client?.name}
                          </span>
                        </div>
                        <p className="text-slate-700 font-bold">{task.title}</p>
                        {task.creatorName && (
                          <span className="text-[11px] text-slate-400 block font-medium">
                            المسؤول: {task.creatorName}
                          </span>
                        )}
                      </div>

                      <span className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0",
                        task.status === 'تم النشر' && "bg-emerald-50 text-emerald-700 border-emerald-200",
                        task.status === 'معتمد' && "bg-blue-50 text-blue-700 border-blue-200",
                        task.status === 'قيد التنفيذ' && "bg-amber-50 text-amber-800 border-amber-200"
                      )}>
                        {task.status}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    onClick={() => setActiveDayModal(null)}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 cursor-pointer"
                  >
                    إغلاق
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
