import React, { useEffect, useState } from 'react';
import useSWR from 'swr';
import {
  FileText,
  SendHorizontal,
  CheckCircle2,
  Clock,
  CalendarDays,
  Users,
  Search,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Check,
  Palette,
  Clapperboard,
  PenTool,
  Megaphone,
  BarChart3,
  FolderOpen,
  X,
  ChevronLeft,
  ChevronRight,
  Timer,
  CalendarCheck2,
} from 'lucide-react';
import { adminService } from '@client/services/adminService';
import { SeoHead } from '@client/components/SeoHead';
import { Portal } from '@client/components/Portal';
import { useUi } from '@client/context/UiContext';
import { cn } from '@client/lib/utils';

interface WeeklyDayEntry {
  dateString: string;
  dayName: string;
}

interface WeeklyStaffSummaryRow {
  userId: string;
  userName: string;
  userRole: string;
  reportsCount: number;
  approvedCount: number;
  totalCompleted: number;
  totalInProgress: number;
  totalHours: number;
  daysSubmitted: string[];
  dayEntries?: WeeklyDayEntry[];
  latestDateString: string;
}

interface DaySummaryStaffMember {
  userId: string;
  userName: string;
  userRole: string;
  reportsCount: number;
}

interface DaySummaryItem {
  dateString: string;
  dayName: string;
  isToday: boolean;
  reportsCount: number;
  staffCount: number;
  approvedCount: number;
  totalCompleted: number;
  totalInProgress: number;
  totalHours: number;
  staffMembers: DaySummaryStaffMember[];
}

interface SelectedEmployeeTarget {
  userId: string;
  userName: string;
  userRole: string;
  userEmail?: string | null;
}

export const StaffReportsPage: React.FC = () => {
  const { toast } = useUi();
  const [rangeFilter, setRangeFilter] = useState<'today' | 'week' | 'month' | 'all'>('today');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [managerFeedback, setManagerFeedback] = useState<string>('');
  const [isApproving, setIsApproving] = useState<boolean>(false);

  // Employee Full Archive Modal State
  const [selectedArchiveEmployee, setSelectedArchiveEmployee] = useState<SelectedEmployeeTarget | null>(null);
  const [archiveDateFilter, setArchiveDateFilter] = useState<string>('');
  const [archiveSearch, setArchiveSearch] = useState<string>('');
  const [archiveReviewingId, setArchiveReviewingId] = useState<string | null>(null);
  const [archiveFeedback, setArchiveFeedback] = useState<string>('');
  const [isArchiveApproving, setIsArchiveApproving] = useState<boolean>(false);

  const { data, isLoading, mutate } = useSWR(
    ['/admin/staff-reports', rangeFilter, roleFilter, dateFilter, search, page],
    () =>
      adminService.getStaffReports({
        range: rangeFilter,
        role: roleFilter !== 'ALL' ? roleFilter : undefined,
        date: dateFilter || undefined,
        search: search.trim() || undefined,
        page,
        limit: 30,
      }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const {
    data: archiveData,
    isLoading: isArchiveLoading,
    mutate: mutateArchive,
  } = useSWR(
    selectedArchiveEmployee
      ? ['/admin/staff-reports/employee-archive', selectedArchiveEmployee.userId, archiveDateFilter, archiveSearch]
      : null,
    () =>
      adminService.getStaffReports({
        staffId: selectedArchiveEmployee!.userId,
        range: 'all',
        date: archiveDateFilter || undefined,
        search: archiveSearch.trim() || undefined,
        page: 1,
        limit: 200,
      }),
    { revalidateOnFocus: false, revalidateOnMount: true }
  );

  useEffect(() => {
    if (!selectedArchiveEmployee) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedArchiveEmployee(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedArchiveEmployee]);

  const reports = data?.reports || [];
  const weeklySummary: WeeklyStaffSummaryRow[] = data?.weeklySummary || [];
  const daysSummary: DaySummaryItem[] = data?.daysSummary || [];
  const pagination = data?.pagination || { page: 1, limit: 30, total: 0, totalPages: 1 };
  const stats = data?.stats || {
    totalReports: 0,
    todayReportsCount: 0,
    todayCompletedTasks: 0,
    todayDateString: '',
  };

  const activeDayString = dateFilter || (rangeFilter === 'today' ? stats.todayDateString : '');
  const selectedDayInfo = activeDayString
    ? daysSummary.find((d) => d.dateString === activeDayString) || null
    : null;

  const openEmployeeArchive = (emp: SelectedEmployeeTarget) => {
    setSelectedArchiveEmployee(emp);
    setArchiveDateFilter('');
    setArchiveSearch('');
    setArchiveReviewingId(null);
    setArchiveFeedback('');
  };

  const handleSelectDay = (targetDate: string) => {
    setDateFilter(targetDate);
    setPage(1);
    const el = document.getElementById('reports-day-results');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleClearDaySelection = () => {
    setDateFilter('');
    if (rangeFilter === 'today') {
      setRangeFilter('all');
    }
    setPage(1);
  };

  const handleApproveReport = async (reportId: string, fromArchive = false) => {
    const feedbackText = fromArchive ? archiveFeedback : managerFeedback;
    try {
      if (fromArchive) {
        setIsArchiveApproving(true);
      } else {
        setIsApproving(true);
      }
      await adminService.reviewStaffReport(reportId, {
        status: 'APPROVED',
        managerFeedback: feedbackText.trim() || 'تمت المراجعة والاعتماد من قبل الإدارة',
      });
      toast('تم اعتماد التقرير بنجاح وتوثيقه', 'success');
      if (fromArchive) {
        setArchiveReviewingId(null);
        setArchiveFeedback('');
        await Promise.all([mutateArchive(), mutate()]);
      } else {
        setReviewingId(null);
        setManagerFeedback('');
        await mutate();
      }
    } catch (err: any) {
      toast('فشل اعتماد التقرير: ' + (err.message || 'خطأ غير متوقع'), 'error');
    } finally {
      setIsApproving(false);
      setIsArchiveApproving(false);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'CONTENT_WRITER':
        return {
          label: 'كاتب المحتوى',
          badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          icon: PenTool,
        };
      case 'DESIGNER':
        return {
          label: 'مصمم جرافيك',
          badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
          icon: Palette,
        };
      case 'VIDEO_EDITOR':
        return {
          label: 'مختص المونتاج والريلز',
          badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
          icon: Clapperboard,
        };
      case 'ADS_SPECIALIST':
        return {
          label: 'مختص الإعلانات',
          badgeClass: 'bg-purple-50 text-purple-900 border-purple-200',
          icon: Megaphone,
        };
      default:
        return {
          label: role,
          badgeClass: 'bg-slate-100 text-slate-800 border-slate-200',
          icon: Users,
        };
    }
  };

  const formatDateDisplay = (dateStr?: string | null) => {
    if (!dateStr) return 'اليوم';
    return dateStr;
  };

  const archiveReports = archiveData?.reports || [];
  const archiveDays: DaySummaryItem[] = archiveData?.daysSummary || [];
  const employeeSummary = archiveData?.employeeSummary || null;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16" dir="rtl">
      <SeoHead title="قسم تقارير أداء الموظفين اليومية والأسبوعية - AZAI" robots="noindex, nofollow" />

      {/* ========================================================
          1. ENTERPRISE HERO HEADER
          ======================================================== */}
      <div className="bg-gradient-to-l from-slate-950 via-slate-900 to-[#121626] text-white p-6 sm:p-8 rounded-[2rem] border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[450px] h-[450px] bg-amber-400/10 rounded-full blur-[130px] pointer-events-none" />
        <div className="absolute bottom-0 left-8 w-[350px] h-[350px] bg-emerald-500/10 rounded-full blur-[110px] pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#fbd700] text-slate-950 flex items-center justify-center shadow-xl shadow-amber-950/40 shrink-0">
              <SendHorizontal className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap mb-1">
                <span className="px-3 py-0.5 rounded-full text-[11px] font-black bg-[#fbd700] text-slate-950">
                  توثيق فوري باليوم والتاريخ
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  تقارير يومية وأسبوعية متكاملة
                </span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight">
                قسم تقارير أداء الموظفين اليومية والأسبوعية
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 font-medium mt-1 max-w-2xl leading-relaxed">
                اضغط على أي يوم لاستعراض تقارير جميع الموظفين في ذلك اليوم، أو اضغط على اسم أي موظف لفتح أرشيف تقاريره الكامل.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => mutate()}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-2 transition cursor-pointer shrink-0"
          >
            <RefreshCw className={cn('w-4 h-4 text-[#fbd700]', isLoading && 'animate-spin')} />
            <span>تحديث التقارير</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          2. KPI STATS CARDS (LIGHT CRISP ELEVATED SURFACES)
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">تقارير وردت اليوم</span>
            <span className="text-2xl font-black text-slate-950 tabular-nums">
              {stats.todayReportsCount}
            </span>
            <span className="text-[11px] text-amber-700 font-bold block mt-1 tabular-nums">
              تاريخ اليوم: {formatDateDisplay(stats.todayDateString)}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <CalendarDays className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">مهام أنجزت اليوم</span>
            <span className="text-2xl font-black text-emerald-700 tabular-nums">
              {stats.todayCompletedTasks}
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">
              تصاميم، ريلزات، محتوى وحملات
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">التقارير ضمن النطاق</span>
            <span className="text-2xl font-black text-slate-950 tabular-nums">
              {stats.totalReports}
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">سجل التوثيق الفعلي</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">موظفون نشطون أسبوعياً</span>
            <span className="text-2xl font-black text-slate-950 tabular-nums">
              {weeklySummary.length}
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">خلال آخر 7 أيام</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
            <BarChart3 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ========================================================
          3. WEEKLY PERFORMANCE SUMMARY TABLE (LAST 7 DAYS)
          ======================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-950 text-[#fbd700] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-950">
                ملخص الأداء الأسبوعي للموظفين (آخر 7 أيام)
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                اضغط على اسم الموظف لفتح أرشيفه الكامل، أو اضغط على أي يوم في عمود التوثيق لاستعراض تقارير ذلك اليوم
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setDateFilter('');
              setRangeFilter('week');
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-xs font-black transition cursor-pointer shrink-0"
          >
            عرض كل تقارير الأسبوع
          </button>
        </div>

        {weeklySummary.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-xs font-bold">
            لا توجد تقارير مرسلة خلال آخر 7 أيام حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-white border-b border-slate-800 text-[11px] font-black">
                  <th className="py-3.5 px-4 text-[#fbd700]">الموظف والقسم</th>
                  <th className="py-3.5 px-4 text-center">التقارير المرسلة</th>
                  <th className="py-3.5 px-4">أيام التوثيق</th>
                  <th className="py-3.5 px-4 text-center">مهام منجزة</th>
                  <th className="py-3.5 px-4 text-center">قيد العمل</th>
                  <th className="py-3.5 px-4 text-center">ساعات العمل</th>
                  <th className="py-3.5 px-4 text-center">الاعتماد الإداري</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {weeklySummary.map((row) => {
                  const roleInfo = getRoleBadge(row.userRole);
                  const RoleIcon = roleInfo.icon;
                  const approvalRatio =
                    row.reportsCount > 0 ? Math.round((row.approvedCount / row.reportsCount) * 100) : 0;

                  return (
                    <tr key={row.userId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() =>
                            openEmployeeArchive({
                              userId: row.userId,
                              userName: row.userName,
                              userRole: row.userRole,
                            })
                          }
                          className="group flex items-center gap-2.5 text-right cursor-pointer"
                          title="عرض أرشيف تقارير الموظف بالكامل"
                        >
                          <div className="w-8 h-8 rounded-xl bg-slate-900 group-hover:bg-[#fbd700] text-[#fbd700] group-hover:text-slate-950 flex items-center justify-center font-black text-xs shrink-0 transition-colors">
                            {row.userName ? row.userName[0] : 'U'}
                          </div>
                          <div>
                            <div className="font-black text-slate-900 group-hover:text-amber-700 flex items-center gap-1.5 transition-colors">
                              <span>{row.userName}</span>
                              <FolderOpen className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 transition-colors" />
                            </div>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border mt-0.5',
                                roleInfo.badgeClass
                              )}
                            >
                              <RoleIcon className="w-3 h-3" />
                              <span>{roleInfo.label}</span>
                            </span>
                          </div>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-center font-black text-slate-900 tabular-nums">
                        {row.reportsCount} تقارير
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.dayEntries && row.dayEntries.length > 0
                            ? row.dayEntries.slice(0, 7).map((entry) => (
                                <button
                                  key={`${row.userId}-${entry.dateString}`}
                                  type="button"
                                  onClick={() => handleSelectDay(entry.dateString)}
                                  title={`عرض تقارير يوم ${entry.dayName} (${entry.dateString})`}
                                  className={cn(
                                    'px-2.5 py-0.5 rounded-md border text-[10px] font-bold transition cursor-pointer',
                                    activeDayString === entry.dateString
                                      ? 'bg-slate-950 text-[#fbd700] border-slate-950'
                                      : 'bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-900 border-slate-200 hover:border-amber-300'
                                  )}
                                >
                                  {entry.dayName}
                                </button>
                              ))
                            : row.daysSubmitted.slice(0, 6).map((dayName, idx) => (
                                <span
                                  key={`${row.userId}-d-${idx}`}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold"
                                >
                                  {dayName}
                                </span>
                              ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-black tabular-nums">
                          {row.totalCompleted}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold tabular-nums">
                          {row.totalInProgress}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-800 tabular-nums">
                        {row.totalHours} س
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-[11px] font-black border tabular-nums',
                            approvalRatio === 100
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          )}
                        >
                          {row.approvedCount}/{row.reportsCount} ({approvalRatio}%)
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================
          4. FILTER & RANGE CONTROLS
          ======================================================== */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          {/* Time range selector */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200 w-full lg:w-fit overflow-x-auto">
            {[
              { key: 'today', label: '📅 تقارير اليوم' },
              { key: 'week', label: '📊 تقارير الأسبوع' },
              { key: 'month', label: '🗓️ تقارير الشهر' },
              { key: 'all', label: '📂 كافة الأرشيف' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setRangeFilter(tab.key as any);
                  setPage(1);
                }}
                className={cn(
                  'px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap',
                  !dateFilter && rangeFilter === tab.key
                    ? 'bg-slate-950 text-[#fbd700] shadow-xs'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-white/70'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search and Date filter */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder="بحث بالموظف، الإنجاز، أو اليوم..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-3 pr-10 py-2 bg-white border border-slate-300 text-slate-900 placeholder-slate-400 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#fbd700]"
              />
            </div>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-white border border-slate-300 text-slate-900 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#fbd700]"
              title="فلترة بيوم محدد"
            />

            {dateFilter && (
              <button
                type="button"
                onClick={handleClearDaySelection}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                مسح تحديد اليوم
              </button>
            )}
          </div>
        </div>

        {/* Role Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pt-3 border-t border-slate-100">
          <span className="text-xs font-bold text-slate-500 shrink-0">الأقسام:</span>
          {[
            { key: 'ALL', label: 'كافة الموظفين' },
            { key: 'CONTENT_WRITER', label: '✍️ كتاب المحتوى' },
            { key: 'DESIGNER', label: '🎨 المصممون' },
            { key: 'VIDEO_EDITOR', label: '🎬 المونتاج والريلز' },
            { key: 'ADS_SPECIALIST', label: '📢 مختصو الإعلانات' },
          ].map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => {
                setRoleFilter(r.key);
                setPage(1);
              }}
              className={cn(
                'px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap border',
                roleFilter === r.key
                  ? 'bg-slate-950 text-[#fbd700] border-slate-950 font-black shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================
          5. DAYS BROWSER (CLICK ANY DAY TO VIEW ALL STAFF & REPORTS)
          ======================================================== */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-950">
                تصفح التقارير حسب الأيام
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                اختر أي يوم لعرض جميع الموظفين وتقاريرهم الموثقة في ذلك اليوم فوراً
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeDayString && (
              <button
                type="button"
                onClick={handleClearDaySelection}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-black transition cursor-pointer"
              >
                عرض جميع الأيام بدون تحديد
              </button>
            )}
          </div>
        </div>

        {daysSummary.length === 0 ? (
          <div className="py-6 text-center text-xs font-bold text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            لا توجد أيام مسجلة بالتقارير ضمن الفلتر الحالي.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {daysSummary.map((day) => {
              const isSelected = activeDayString === day.dateString;
              return (
                <button
                  key={day.dateString}
                  type="button"
                  onClick={() => handleSelectDay(day.dateString)}
                  className={cn(
                    'text-right p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5',
                    isSelected
                      ? 'bg-slate-950 text-white border-slate-950 ring-2 ring-[#fbd700] shadow-lg'
                      : 'bg-slate-50/80 hover:bg-amber-50/70 text-slate-900 border-slate-200 hover:border-amber-300'
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={cn(
                        'text-sm font-black truncate',
                        isSelected ? 'text-[#fbd700]' : 'text-slate-950'
                      )}
                    >
                      {day.dayName}
                    </span>
                    {day.isToday && (
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md text-[10px] font-black shrink-0',
                          isSelected
                            ? 'bg-[#fbd700] text-slate-950'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        )}
                      >
                        اليوم
                      </span>
                    )}
                  </div>

                  <div
                    className={cn(
                      'text-[11px] font-mono font-bold tabular-nums',
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    )}
                  >
                    {day.dateString}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-current/10 text-[11px] font-bold">
                    <span className="flex items-center gap-1 tabular-nums">
                      <Users className={cn('w-3.5 h-3.5', isSelected ? 'text-[#fbd700]' : 'text-slate-500')} />
                      <span>{day.staffCount} موظف</span>
                    </span>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[10px] font-black tabular-nums',
                        isSelected
                          ? 'bg-white/15 text-white'
                          : 'bg-white text-slate-800 border border-slate-200'
                      )}
                    >
                      {day.reportsCount} تقرير
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================
          6. SELECTED DAY EMPLOYEES & REPORTS BANNER
          ======================================================== */}
      <div id="reports-day-results" className="space-y-4">
        {activeDayString && (
          <div className="bg-gradient-to-l from-slate-950 to-slate-900 text-white rounded-3xl p-5 sm:p-6 border border-slate-800 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#fbd700] text-slate-950 flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2 flex-wrap">
                    <span>
                      تقارير يوم {selectedDayInfo?.dayName || ''} ({activeDayString})
                    </span>
                    {selectedDayInfo?.isToday && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#fbd700] text-slate-950">
                        تاريخ اليوم
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-300 font-medium mt-0.5">
                    {selectedDayInfo
                      ? `${selectedDayInfo.staffCount} موظف رفعوا ${selectedDayInfo.reportsCount} تقرير • ${selectedDayInfo.totalCompleted} مهمة منجزة • ${selectedDayInfo.totalHours} ساعة عمل`
                      : 'عرض كافة الموظفين وتقاريرهم المسجلة في هذا اليوم'}
                  </p>
                </div>
              </div>

              {dateFilter && (
                <button
                  type="button"
                  onClick={handleClearDaySelection}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer transition shrink-0"
                >
                  إلغاء تحديد اليوم
                </button>
              )}
            </div>

            {selectedDayInfo && selectedDayInfo.staffMembers.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <span className="text-[11px] font-bold text-slate-300 block">
                  الموظفون المشاركون في هذا اليوم (اضغط على اسم الموظف لفتح أرشيف تقاريره الكامل):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedDayInfo.staffMembers.map((member) => {
                    const roleInfo = getRoleBadge(member.userRole);
                    return (
                      <button
                        key={`${selectedDayInfo.dateString}-${member.userId}`}
                        type="button"
                        onClick={() =>
                          openEmployeeArchive({
                            userId: member.userId,
                            userName: member.userName,
                            userRole: member.userRole,
                          })
                        }
                        className="group px-3 py-1.5 rounded-xl bg-white/10 hover:bg-[#fbd700] text-white hover:text-slate-950 border border-white/15 hover:border-[#fbd700] text-xs font-black flex items-center gap-2 transition cursor-pointer"
                      >
                        <span>{member.userName}</span>
                        <span className="text-[10px] font-bold opacity-80 group-hover:opacity-100">
                          ({roleInfo.label})
                        </span>
                        {member.reportsCount > 1 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white/15 group-hover:bg-slate-950/15 text-[10px] tabular-nums">
                            {member.reportsCount}
                          </span>
                        )}
                        <FolderOpen className="w-3.5 h-3.5 opacity-75 group-hover:opacity-100" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            7. CHRONOLOGICAL REPORTS LIST
            ======================================================== */}
        {isLoading ? (
          <div className="py-20 text-center text-slate-500 font-bold bg-white rounded-3xl border border-slate-200">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-amber-500" />
            جاري استرجاع التقارير اليومية والأسبوعية...
          </div>
        ) : reports.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-3xl border border-dashed border-slate-300 p-8 space-y-3">
            <SendHorizontal className="w-12 h-12 text-slate-400 mx-auto mb-2" />
            <h3 className="text-base font-black text-slate-900">لا توجد تقارير مطابقة للفترة أو اليوم المحدد</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              اختر يوماً آخر من قائمة الأيام أعلاه أو استعرض كافة التقارير.
            </p>
            {daysSummary.length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleSelectDay(daysSummary[0].dateString)}
                  className="px-4 py-2 rounded-xl bg-slate-950 text-[#fbd700] text-xs font-black cursor-pointer hover:bg-slate-900 transition"
                >
                  عرض أحدث يوم متاح ({daysSummary[0].dayName} - {daysSummary[0].dateString})
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report: any) => {
              const roleInfo = getRoleBadge(report.userRole);
              const RoleIcon = roleInfo.icon;
              const isApproved = report.status === 'APPROVED';

              return (
                <div
                  key={report.id}
                  className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs hover:border-slate-300 transition space-y-4"
                >
                  {/* Report Card Header */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          openEmployeeArchive({
                            userId: report.userId,
                            userName: report.userName,
                            userRole: report.userRole,
                            userEmail: report.userEmail,
                          })
                        }
                        className="w-11 h-11 rounded-2xl bg-slate-950 hover:bg-[#fbd700] text-[#fbd700] hover:text-slate-950 flex items-center justify-center font-black shrink-0 shadow-xs transition-colors cursor-pointer"
                        title="عرض كل أرشيف تقارير الموظف"
                      >
                        {report.userName ? report.userName[0] : 'U'}
                      </button>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() =>
                              openEmployeeArchive({
                                userId: report.userId,
                                userName: report.userName,
                                userRole: report.userRole,
                                userEmail: report.userEmail,
                              })
                            }
                            className="group text-sm sm:text-base font-black text-slate-950 hover:text-amber-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="اضغط لعرض كل أرشيف تقارير الموظف"
                          >
                            <span>{report.userName}</span>
                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 group-hover:bg-amber-100 text-slate-600 group-hover:text-amber-900 text-[10px] font-bold flex items-center gap-1 transition-colors">
                              <FolderOpen className="w-3 h-3" />
                              <span>أرشيف الموظف</span>
                            </span>
                          </button>
                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1',
                              roleInfo.badgeClass
                            )}
                          >
                            <RoleIcon className="w-3 h-3" />
                            <span>{roleInfo.label}</span>
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                          {report.userEmail || 'عضو الفريق المعتمد'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleSelectDay(report.dateString)}
                        className="text-right text-xs bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 px-3 py-1.5 rounded-xl transition cursor-pointer"
                        title="عرض تقارير هذا اليوم لجميع الموظفين"
                      >
                        <span className="font-black text-slate-900 block tabular-nums">
                          {report.dayName}، {report.dateString}
                        </span>
                        <span className="text-[10px] text-slate-500 block tabular-nums">
                          وقت التوثيق:{' '}
                          {new Date(report.createdAt).toLocaleTimeString('ar-EG', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </button>

                      <span
                        className={cn(
                          'px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5',
                          isApproved
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-900 border-amber-200'
                        )}
                      >
                        {isApproved ? <Check className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                        <span>{isApproved ? 'معتمد من الإدارة' : 'قيد المراجعة'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Productivity Badges */}
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold flex items-center gap-1.5 tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>المهام المنجزة: {report.completedCount}</span>
                    </span>

                    {report.inProgressCount > 0 && (
                      <span className="px-3 py-1 rounded-xl bg-sky-50 text-sky-900 border border-sky-200 font-bold flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-sky-600" />
                        <span>مهام جارية: {report.inProgressCount}</span>
                      </span>
                    )}

                    {report.hoursWorked !== undefined && report.hoursWorked !== null && (
                      <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 font-bold tabular-nums">
                        ساعات العمل: {report.hoursWorked} س
                      </span>
                    )}
                  </div>

                  {/* Accomplishment Summary */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1.5">
                    <span className="text-[11px] text-amber-800 font-black flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>ملخص الإنجاز والعمل الموثق:</span>
                    </span>
                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-medium">
                      {report.tasksSummary}
                    </p>
                  </div>

                  {/* Challenges & Obstacles (if any) */}
                  {report.challenges && (
                    <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 text-xs text-rose-900 space-y-1">
                      <span className="text-[11px] text-rose-700 font-black flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                        <span>التحديات والمعوقات المرفوعة للإدارة:</span>
                      </span>
                      <p className="leading-relaxed">{report.challenges}</p>
                    </div>
                  )}

                  {/* Manager Feedback Section */}
                  {report.managerFeedback && (
                    <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
                      <span className="text-[11px] text-emerald-800 font-black block">
                        ملاحظات واعتماد الإدارة:
                      </span>
                      <p className="leading-relaxed font-semibold">{report.managerFeedback}</p>
                    </div>
                  )}

                  {/* Actions Footer */}
                  <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                    <span className="text-[11px] text-slate-400 font-mono">
                      معرف التقرير: #{report.id.slice(-6)}
                    </span>

                    <div className="flex items-center gap-2 flex-wrap">
                      {reviewingId === report.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="ملاحظات الإدارة للموظف (اختياري)..."
                            value={managerFeedback}
                            onChange={(e) => setManagerFeedback(e.target.value)}
                            className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#fbd700] w-64"
                          />
                          <button
                            type="button"
                            disabled={isApproving}
                            onClick={() => handleApproveReport(report.id, false)}
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isApproving ? 'جاري الاعتماد...' : 'تأكيد الاعتماد'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewingId(null)}
                            className="px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        !isApproved && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingId(report.id);
                              setManagerFeedback('');
                            }}
                            className="px-4 py-2 bg-[#fbd700] hover:bg-[#e5c400] text-slate-950 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>اعتماد التقرير وملاحظات الإدارة</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-black text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer flex items-center gap-1"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
                <span className="px-4 py-2 rounded-xl bg-slate-950 text-[#fbd700] text-xs font-black tabular-nums">
                  صفحة {pagination.page} من {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-black text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer flex items-center gap-1"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================
          8. EMPLOYEE FULL REPORTS ARCHIVE MODAL
          ======================================================== */}
      {selectedArchiveEmployee && (
        <Portal>
          <div
            className="fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
            dir="rtl"
            onClick={() => setSelectedArchiveEmployee(null)}
          >
            <div
              className="bg-slate-50 w-full max-w-4xl max-h-[90vh] rounded-[2rem] border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Hero Header */}
              <div className="bg-gradient-to-l from-slate-950 via-slate-900 to-[#121626] text-white p-5 sm:p-6 border-b border-slate-800 flex items-start sm:items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#fbd700] text-slate-950 flex items-center justify-center font-black text-lg sm:text-xl shrink-0 shadow-lg">
                    {(employeeSummary?.userName || selectedArchiveEmployee.userName || 'U')[0]}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg sm:text-xl font-black text-white">
                        أرشيف تقارير: {employeeSummary?.userName || selectedArchiveEmployee.userName}
                      </h3>
                      {(() => {
                        const rInfo = getRoleBadge(employeeSummary?.userRole || selectedArchiveEmployee.userRole);
                        const RIcon = rInfo.icon;
                        return (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-white/10 text-[#fbd700] border border-white/15 flex items-center gap-1">
                            <RIcon className="w-3 h-3" />
                            <span>{rInfo.label}</span>
                          </span>
                        );
                      })()}
                    </div>
                    <div className="flex items-center gap-3 flex-wrap text-xs text-slate-300 mt-1">
                      <span>
                        {employeeSummary?.userEmail || selectedArchiveEmployee.userEmail || 'سجل التقارير الكامل للموظف'}
                      </span>
                      {employeeSummary?.firstDateString && employeeSummary?.latestDateString && (
                        <span className="text-[#fbd700] font-bold tabular-nums">
                          نطاق الأرشيف: {employeeSummary.firstDateString} ← {employeeSummary.latestDateString}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedArchiveEmployee(null)}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white flex items-center justify-center transition cursor-pointer shrink-0"
                  aria-label="إغلاق الأرشيف"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Archive Body */}
              <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                {/* Employee All-Time KPI Summary */}
                {employeeSummary && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                      <span className="text-[11px] font-bold text-slate-500 block">إجمالي التقارير</span>
                      <span className="text-xl font-black text-slate-950 tabular-nums mt-0.5 block">
                        {employeeSummary.totalReports}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                      <span className="text-[11px] font-bold text-slate-500 block">أيام التوثيق</span>
                      <span className="text-xl font-black text-amber-700 tabular-nums mt-0.5 block">
                        {employeeSummary.activeDaysCount} يوم
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                      <span className="text-[11px] font-bold text-slate-500 block">مهام منجزة</span>
                      <span className="text-xl font-black text-emerald-700 tabular-nums mt-0.5 block">
                        {employeeSummary.totalCompleted}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                      <span className="text-[11px] font-bold text-slate-500 block">ساعات العمل</span>
                      <span className="text-xl font-black text-slate-950 tabular-nums mt-0.5 flex items-center gap-1">
                        <Timer className="w-4 h-4 text-slate-500" />
                        <span>{employeeSummary.totalHours} س</span>
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs col-span-2 sm:col-span-1">
                      <span className="text-[11px] font-bold text-slate-500 block">نسبة الاعتماد</span>
                      <span className="text-xl font-black text-sky-700 tabular-nums mt-0.5 block">
                        {employeeSummary.approvedCount}/{employeeSummary.totalReports}
                      </span>
                    </div>
                  </div>
                )}

                {/* Archive Search & Recorded Days Strip */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="بحث في أرشيف تقارير هذا الموظف..."
                        value={archiveSearch}
                        onChange={(e) => setArchiveSearch(e.target.value)}
                        className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#fbd700]"
                      />
                    </div>
                    {archiveDateFilter && (
                      <button
                        type="button"
                        onClick={() => setArchiveDateFilter('')}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-black cursor-pointer shrink-0"
                      >
                        عرض كل أيام الموظف
                      </button>
                    )}
                  </div>

                  {archiveDays.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setArchiveDateFilter('')}
                        className={cn(
                          'px-3 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer whitespace-nowrap border',
                          !archiveDateFilter
                            ? 'bg-slate-950 text-[#fbd700] border-slate-950'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        )}
                      >
                        كافة الأيام ({employeeSummary?.totalReports ?? archiveReports.length})
                      </button>
                      {archiveDays.map((d) => (
                        <button
                          key={`arch-day-${d.dateString}`}
                          type="button"
                          onClick={() => setArchiveDateFilter(d.dateString)}
                          className={cn(
                            'px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer whitespace-nowrap border tabular-nums',
                            archiveDateFilter === d.dateString
                              ? 'bg-slate-950 text-[#fbd700] border-slate-950 font-black'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50 hover:border-amber-300'
                          )}
                        >
                          {d.dayName} • {d.dateString} ({d.reportsCount})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Employee Chronological Archive List */}
                {isArchiveLoading ? (
                  <div className="py-16 text-center text-slate-500 font-bold bg-white rounded-2xl border border-slate-200">
                    <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2.5 text-amber-500" />
                    جاري تحميل أرشيف تقارير الموظف...
                  </div>
                ) : archiveReports.length === 0 ? (
                  <div className="py-14 text-center bg-white rounded-2xl border border-dashed border-slate-300 space-y-2">
                    <FolderOpen className="w-10 h-10 text-slate-400 mx-auto" />
                    <p className="text-sm font-black text-slate-800">لا توجد تقارير مطابقة في أرشيف هذا الموظف</p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {archiveReports.map((report: any) => {
                      const isApproved = report.status === 'APPROVED';
                      return (
                        <div
                          key={`arch-${report.id}`}
                          className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="px-3 py-1 rounded-xl bg-slate-950 text-[#fbd700] text-xs font-black tabular-nums">
                                {report.dayName}، {report.dateString}
                              </span>
                              <span className="text-[11px] text-slate-500 font-medium tabular-nums">
                                وقت التوثيق:{' '}
                                {new Date(report.createdAt).toLocaleTimeString('ar-EG', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            <span
                              className={cn(
                                'px-3 py-1 rounded-xl text-[11px] font-black border flex items-center gap-1.5',
                                isApproved
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-900 border-amber-200'
                              )}
                            >
                              {isApproved ? <Check className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                              <span>{isApproved ? 'معتمد من الإدارة' : 'قيد المراجعة'}</span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold tabular-nums">
                              المهام المنجزة: {report.completedCount}
                            </span>
                            {report.inProgressCount > 0 && (
                              <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 border border-sky-200 font-bold tabular-nums">
                                مهام جارية: {report.inProgressCount}
                              </span>
                            )}
                            {report.hoursWorked !== undefined && report.hoursWorked !== null && (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 font-bold tabular-nums">
                                ساعات العمل: {report.hoursWorked} س
                              </span>
                            )}
                          </div>

                          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                            <span className="text-[11px] text-amber-800 font-black flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                              <span>ملخص الإنجاز والعمل الموثق:</span>
                            </span>
                            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-medium">
                              {report.tasksSummary}
                            </p>
                          </div>

                          {report.challenges && (
                            <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-900 space-y-1">
                              <span className="text-[11px] text-rose-700 font-black flex items-center gap-1.5">
                                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                                <span>التحديات والمعوقات:</span>
                              </span>
                              <p className="leading-relaxed">{report.challenges}</p>
                            </div>
                          )}

                          {report.managerFeedback && (
                            <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
                              <span className="text-[11px] text-emerald-800 font-black block">
                                ملاحظات واعتماد الإدارة:
                              </span>
                              <p className="leading-relaxed font-semibold">{report.managerFeedback}</p>
                            </div>
                          )}

                          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                            <span className="text-[11px] text-slate-400 font-mono">
                              #{report.id.slice(-6)}
                            </span>
                            {archiveReviewingId === report.id ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  placeholder="ملاحظات الإدارة للموظف (اختياري)..."
                                  value={archiveFeedback}
                                  onChange={(e) => setArchiveFeedback(e.target.value)}
                                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#fbd700] w-56"
                                />
                                <button
                                  type="button"
                                  disabled={isArchiveApproving}
                                  onClick={() => handleApproveReport(report.id, true)}
                                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{isArchiveApproving ? 'جاري الاعتماد...' : 'تأكيد الاعتماد'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setArchiveReviewingId(null)}
                                  className="px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl text-xs font-bold cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              !isApproved && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setArchiveReviewingId(report.id);
                                    setArchiveFeedback('');
                                  }}
                                  className="px-3.5 py-1.5 bg-[#fbd700] hover:bg-[#e5c400] text-slate-950 rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 shadow-xs"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>اعتماد التقرير</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
};
