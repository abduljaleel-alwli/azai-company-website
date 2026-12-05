import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar, ChevronRight, ChevronLeft, Search, Filter,
  CheckCircle2, AlertCircle, XCircle, Clock, Star,
  Download, Printer, Sparkles, Plus, Check, X,
  RefreshCw, User, Briefcase, Award, TrendingUp, Info,
  ChevronDown, Flame, FileSpreadsheet, Eye, MoreHorizontal, FileText, CalendarDays
} from 'lucide-react';
import { useUi } from '@client/context/UiContext';
import { 
  hrService, 
  MonthlyMatrixResponse, 
  MonthlyMatrixEmployeeRow,
  AchievementRecord 
} from '@client/services/hrService';
import { Portal } from '@client/components/Portal';
import { DailyAchievementsLog } from './DailyAchievementsLog';
import { exportAttendanceMatrixPdf } from '@client/lib/pdfReportGenerator';

interface MonthlyAttendanceMatrixProps {
  onOpenEmployeeDetail?: (employeeId: string, tab: 'profile' | 'payroll' | 'attendance' | 'achievements') => void;
}

const ARABIC_DAYS_ABBR = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export const MonthlyAttendanceMatrix: React.FC<MonthlyAttendanceMatrixProps> = ({
  onOpenEmployeeDetail,
}) => {
  const { toast, showToast = toast } = useUi();
  const now = new Date();

  // Active Year and Month
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);

  // Calendar popover & PDF export state
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [calendarYear, setCalendarYear] = useState<number>(now.getFullYear());
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('ALL');

  // Matrix Data State
  const [matrixData, setMatrixData] = useState<MonthlyMatrixResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBulkLoading, setIsBulkLoading] = useState(false);

  // Quick Cell Popover State
  const [activeCellPopover, setActiveCellPopover] = useState<{
    employeeId: string;
    employeeName: string;
    dateString: string;
    dayNum: number;
    currentStatus?: string;
    currentNotes?: string;
    existingAchievements?: AchievementRecord[];
    x: number;
    y: number;
  } | null>(null);

  // Quick Achievement Form in Popover or Bottom Drawer
  const [quickAchTitle, setQuickAchTitle] = useState('');
  const [quickAchDesc, setQuickAchDesc] = useState('');
  const [quickAchEfficiency, setQuickAchEfficiency] = useState<'EXCELLENT' | 'VERY_GOOD' | 'GOOD' | 'ACCEPTABLE' | 'NEEDS_IMPROVEMENT'>('EXCELLENT');
  const [quickAchRating, setQuickAchRating] = useState<number>(5);
  const [isSavingAchievement, setIsSavingAchievement] = useState(false);

  // Bottom Achievements Quick Form Modal State
  const [newAchievementModalOpen, setNewAchievementModalOpen] = useState(false);
  const [newAchEmployeeId, setNewAchEmployeeId] = useState<string>('');
  const [newAchDate, setNewAchDate] = useState<string>(now.toISOString().split('T')[0]);

  // Today helper
  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  // Fetch Matrix Data
  const fetchMatrix = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setIsLoading(true);
      const res = await hrService.getMonthlyMatrix(selectedYear, selectedMonth, {
        department: selectedDepartment !== 'ALL' ? selectedDepartment : undefined,
        search: searchQuery.trim() || undefined,
      });

      if (res.success) {
        setMatrixData(res);
      }
    } catch (err: any) {
      showToast('تعذر تحميل كشف الحضور والإنجاز الشهري', 'error');
    } finally {
      if (showSpinner) setIsLoading(false);
    }
  }, [selectedYear, selectedMonth, selectedDepartment, searchQuery, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMatrix(true);
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchMatrix]);

  // Navigate Months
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

  const handleGoToCurrentMonth = () => {
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth() + 1);
  };

  // Get days info for the current selected month
  const daysInfo = useMemo(() => {
    if (!matrixData) {
      const daysCount = new Date(selectedYear, selectedMonth, 0).getDate();
      return Array.from({ length: daysCount }, (_, i) => {
        const day = i + 1;
        const dObj = new Date(selectedYear, selectedMonth - 1, day);
        const dayOfWeek = dObj.getDay();
        const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        return {
          day,
          dayOfWeek,
          dayAbbr: ARABIC_DAYS_ABBR[dayOfWeek],
          dateStr,
          isWeekend: dayOfWeek === 5 || dayOfWeek === 6, // Friday (5) or Saturday (6)
          isToday: dateStr === todayStr,
        };
      });
    }

    return Array.from({ length: matrixData.daysInMonth }, (_, i) => {
      const day = i + 1;
      const dObj = new Date(selectedYear, selectedMonth - 1, day);
      const dayOfWeek = dObj.getDay();
      const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return {
        day,
        dayOfWeek,
        dayAbbr: ARABIC_DAYS_ABBR[dayOfWeek],
        dateStr,
        isWeekend: dayOfWeek === 5 || dayOfWeek === 6,
        isToday: dateStr === todayStr,
      };
    });
  }, [matrixData, selectedYear, selectedMonth, todayStr]);

  // Unique departments for filter dropdown
  const departments = useMemo(() => {
    if (!matrixData?.rows) return [];
    const set = new Set<string>();
    matrixData.rows.forEach(r => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set);
  }, [matrixData]);

  // Fast 1-Click Cell Toggle with Optimistic UI Update
  const handleCellClick = async (employeeId: string, dateStr: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!matrixData) return;

    // Cycle order: undefined/empty -> PRESENT -> ABSENT -> LATE -> EXCUSED -> empty
    const currentRow = matrixData.rows.find(r => r.id === employeeId);
    const currentStatus = currentRow?.attendance[dateStr]?.status;

    let nextStatus: string | undefined = 'PRESENT';
    if (!currentStatus) nextStatus = 'PRESENT';
    else if (currentStatus === 'PRESENT') nextStatus = 'ABSENT';
    else if (currentStatus === 'ABSENT') nextStatus = 'LATE';
    else if (currentStatus === 'LATE') nextStatus = 'EXCUSED';
    else if (currentStatus === 'EXCUSED') nextStatus = undefined;

    // 1. Optimistic Local State Update
    setMatrixData(prev => {
      if (!prev) return prev;
      const nextRows = prev.rows.map(row => {
        if (row.id !== employeeId) return row;

        const updatedAttendance = { ...row.attendance };
        if (nextStatus) {
          updatedAttendance[dateStr] = {
            status: nextStatus as any,
          };
        } else {
          delete updatedAttendance[dateStr];
        }

        // Recalculate stats for this row
        let p = 0, a = 0, l = 0, ex = 0;
        Object.values(updatedAttendance).forEach((att: any) => {
          if (att.status === 'PRESENT') p++;
          else if (att.status === 'ABSENT') a++;
          else if (att.status === 'LATE') l++;
          else if (att.status === 'EXCUSED') ex++;
        });

        const totalTracked = p + a + l + ex;
        const attendanceRate = totalTracked > 0 ? Math.round(((p + l) / totalTracked) * 100) : 100;

        return {
          ...row,
          attendance: updatedAttendance,
          stats: {
            ...row.stats,
            presentCount: p,
            absentCount: a,
            lateCount: l,
            excusedCount: ex,
            totalTracked,
            attendanceRate,
          },
        };
      });

      return {
        ...prev,
        rows: nextRows,
      };
    });

    // 2. Background Server Sync
    try {
      await hrService.toggleCellAttendance({
        employeeId,
        dateString: dateStr,
        targetStatus: nextStatus || 'NONE',
      });
    } catch (err: any) {
      showToast('تعذر حفظ حالة الحضور في الخادم', 'error');
      fetchMatrix(false);
    }
  };

  // Open Popover on Right Click or Detail Icon
  const handleOpenCellPopover = (
    employee: MonthlyMatrixEmployeeRow,
    dayNum: number,
    dateStr: string,
    e: React.MouseEvent
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cellAttendance = employee.attendance[dateStr];
    const cellAchievements = employee.achievements[dateStr] || [];

    setActiveCellPopover({
      employeeId: employee.id,
      employeeName: employee.fullName,
      dateString: dateStr,
      dayNum,
      currentStatus: cellAttendance?.status,
      currentNotes: cellAttendance?.notes,
      existingAchievements: cellAchievements,
      x: Math.min(window.innerWidth - 320, Math.max(10, rect.left - 120)),
      y: Math.min(window.innerHeight - 360, rect.bottom + 8),
    });

    // Reset quick achievement inputs
    setQuickAchTitle('');
    setQuickAchDesc('');
    setQuickAchRating(5);
    setQuickAchEfficiency('EXCELLENT');
  };

  // Set explicit status from popover
  const handleSetExplicitStatus = async (status: string | null) => {
    if (!activeCellPopover) return;
    const { employeeId, dateString } = activeCellPopover;

    // Optimistic update
    setMatrixData(prev => {
      if (!prev) return prev;
      const nextRows = prev.rows.map(row => {
        if (row.id !== employeeId) return row;
        const updatedAttendance = { ...row.attendance };
        if (status) {
          updatedAttendance[dateString] = { status: status as any };
        } else {
          delete updatedAttendance[dateString];
        }

        let p = 0, a = 0, l = 0, ex = 0;
        Object.values(updatedAttendance).forEach((att: any) => {
          if (att.status === 'PRESENT') p++;
          else if (att.status === 'ABSENT') a++;
          else if (att.status === 'LATE') l++;
          else if (att.status === 'EXCUSED') ex++;
        });

        const totalTracked = p + a + l + ex;
        const attendanceRate = totalTracked > 0 ? Math.round(((p + l) / totalTracked) * 100) : 100;

        return {
          ...row,
          attendance: updatedAttendance,
          stats: {
            ...row.stats,
            presentCount: p,
            absentCount: a,
            lateCount: l,
            excusedCount: ex,
            totalTracked,
            attendanceRate,
          },
        };
      });
      return { ...prev, rows: nextRows };
    });

    setActiveCellPopover(null);

    try {
      await hrService.toggleCellAttendance({
        employeeId,
        dateString,
        targetStatus: status || 'NONE',
      });
      showToast('تم تحديث حالة الحضور', 'success');
    } catch (err: any) {
      showToast('فشل في حفظ الحالة', 'error');
      fetchMatrix(false);
    }
  };

  // Add Quick Achievement from Popover (Description only, title auto-derived)
  const handleSaveQuickAchievement = async () => {
    if (!activeCellPopover || !quickAchDesc.trim()) {
      showToast('يرجى كتابة تفاصيل ووصف ما تم إنجازه', 'error');
      return;
    }

    const derivedTitle = quickAchDesc.trim().split('\n')[0].slice(0, 80) || 'مهمة يومية منجزة';

    try {
      setIsSavingAchievement(true);
      await hrService.createAchievement(activeCellPopover.employeeId, {
        dateString: activeCellPopover.dateString,
        title: derivedTitle,
        description: quickAchDesc.trim(),
        efficiency: quickAchEfficiency,
        rating: quickAchRating,
        status: 'COMPLETED',
      });

      showToast('تم تسجيل الإنجاز اليومي بنجاح!', 'success');
      setActiveCellPopover(null);
      setQuickAchDesc('');
      fetchMatrix(false);
    } catch (err: any) {
      showToast('فشل في تسجيل الإنجاز: ' + (err.message || 'خطأ غير متوقع'), 'error');
    } finally {
      setIsSavingAchievement(false);
    }
  };

  // Bulk mark all active employees present today
  const handleBulkMarkToday = async (status: 'PRESENT' | 'ABSENT' = 'PRESENT') => {
    try {
      setIsBulkLoading(true);
      await hrService.bulkMarkAttendance({
        dateString: todayStr,
        status,
      });
      showToast(`تم تسجيل (${status === 'PRESENT' ? 'حضور' : 'غياب'}) كافة الموظفين لليوم بنجاح!`, 'success');
      fetchMatrix(false);
    } catch (err: any) {
      showToast('فشل في التسجيل الجماعي', 'error');
    } finally {
      setIsBulkLoading(false);
    }
  };

  // Export Matrix to Beautiful PDF Report
  const handleExportPdf = async () => {
    if (!matrixData?.rows || matrixData.rows.length === 0) {
      showToast('لا توجد بيانات لتصديرها', 'error');
      return;
    }

    try {
      setIsExportingPdf(true);
      showToast('جاري تجهيز وتنسيق ملف PDF المهني للطباعة والحفظ...', 'info');
      await exportAttendanceMatrixPdf({
        monthName: matrixData.monthName,
        year: matrixData.year,
        daysInfo,
        rows: matrixData.rows,
      });
      showToast('تم تصدير كشف الحضور والغياب بصيغة PDF بنجاح وبتنسيق أنيق!', 'success');
    } catch (err: any) {
      showToast('فشل في تصدير ملف الـ PDF: ' + (err.message || 'خطأ غير متوقع'), 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Open / Advance to New Month
  const handleOpenNewMonth = () => {
    let nextMonth = selectedMonth + 1;
    let nextYear = selectedYear;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setSelectedMonth(nextMonth);
    setSelectedYear(nextYear);
    setShowCalendarPicker(false);
    showToast(`تم فتح سجل شهر ${ARABIC_MONTHS[nextMonth - 1]} ${nextYear} بنجاح!`, 'success');
  };

  // Print Matrix Sheet
  const handlePrintSheet = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Toolbar with Month Navigation, Calendar Picker & PDF Export */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4 relative">
        {/* Left Side: Month Navigator, Calendar Popover & Quick Shortcuts */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 relative">
            <button
              onClick={handlePrevMonth}
              title="الشهر السابق"
              className="p-2 hover:bg-white rounded-xl text-slate-700 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Clickable Month Label triggers Calendar Popover */}
            <button
              onClick={() => {
                setCalendarYear(selectedYear);
                setShowCalendarPicker(prev => !prev);
              }}
              title="انقر لفتح تقويم الشهور واختيار أي شهر أو سنة"
              className="px-4 py-1.5 text-center min-w-[160px] hover:bg-white/80 rounded-xl transition-all cursor-pointer flex flex-col items-center justify-center group"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black text-slate-900 leading-tight">
                  {ARABIC_MONTHS[selectedMonth - 1]} {selectedYear}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-500 group-hover:text-amber-500 transition-colors" />
              </div>
              <span className="text-[11px] font-bold text-slate-500">
                {daysInfo.length} يوماً • تقويم الشهور
              </span>
            </button>

            <button
              onClick={handleNextMonth}
              title="الشهر التالي"
              className="p-2 hover:bg-white rounded-xl text-slate-700 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Interactive Calendar Month & Year Picker Popover */}
            <AnimatePresence>
              {showCalendarPicker && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  className="absolute top-full left-0 mt-2 z-50 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 text-slate-900"
                >
                  {/* Calendar Year Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <button
                      onClick={() => setCalendarYear(y => y - 1)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                      title="السنة السابقة"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-amber-500" />
                      <span className="text-base font-black text-slate-900">{calendarYear}</span>
                    </div>
                    <button
                      onClick={() => setCalendarYear(y => y + 1)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                      title="السنة التالية"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 12 Months Grid */}
                  <div className="grid grid-cols-3 gap-2 my-3">
                    {ARABIC_MONTHS.map((monthName, idx) => {
                      const mNumber = idx + 1;
                      const isSelected = selectedMonth === mNumber && selectedYear === calendarYear;
                      const isCurrent = now.getMonth() + 1 === mNumber && now.getFullYear() === calendarYear;

                      return (
                        <button
                          key={`cal-m-${mNumber}`}
                          onClick={() => {
                            setSelectedMonth(mNumber);
                            setSelectedYear(calendarYear);
                            setShowCalendarPicker(false);
                          }}
                          className={`p-2.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                            isSelected
                              ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                              : isCurrent
                              ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                              : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <span className="block text-[10px] text-slate-400 mb-0.5">{mNumber}</span>
                          <span>{monthName}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Bottom Actions */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={handleGoToCurrentMonth}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer transition-colors"
                    >
                      الشهر الحالي
                    </button>

                    <button
                      onClick={handleOpenNewMonth}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 cursor-pointer transition-colors"
                      title="فتح والانتقال لسجل الشهر القادم"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>فتح شهر جديد</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Quick Mark All Present Today */}
          <button
            onClick={() => handleBulkMarkToday('PRESENT')}
            disabled={isBulkLoading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
            title="تسجيل جميع الموظفين النشطين كحضور لليوم بضغطة زر واحدة"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>تسجيل حضور الكل اليوم</span>
          </button>
        </div>

        {/* Right Side: Search, Filter, PDF Export & Print */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Box with High-Contrast Dark Text */}
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو المسمى..."
              className="w-full text-xs font-semibold pl-3 pr-8 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-slate-400"
              style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
          </div>

          {/* Department Filter with High-Contrast Dark Text */}
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
            style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
          >
            <option value="ALL">كافة الأقسام</option>
            {departments.map(d => (
              <option key={`dept-${d}`} value={d}>{d}</option>
            ))}
          </select>

          {/* Export PDF Button (Replacing Excel Export) */}
          <button
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-800 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            title="تصدير كشف الحضور والغياب والإنجاز كملف PDF عالي الجودة"
          >
            <FileText className="w-4 h-4 text-rose-600" />
            <span>{isExportingPdf ? 'جاري تجهيز الـ PDF...' : 'تصدير ملف PDF'}</span>
          </button>

          {/* Print Button */}
          <button
            onClick={handlePrintSheet}
            className="p-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            title="طباعة كشف الدوام والإنجاز"
          >
            <Printer className="w-4 h-4" />
          </button>

          {/* Refresh Button */}
          <button
            onClick={() => fetchMatrix(true)}
            className="p-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-amber-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. Interactive Status Legend & Quick Instructions Bar */}
      <div className="bg-amber-50/60 border border-amber-200/80 p-3.5 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-black text-slate-800 ml-1">دليل الرموز:</span>
          
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-emerald-300 shadow-2xs font-bold text-emerald-800">
            <span className="w-5 h-5 rounded bg-emerald-500 text-white flex items-center justify-center font-black text-[11px]">ح</span>
            <span>حاضر (أخضر)</span>
          </div>

          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-rose-300 shadow-2xs font-bold text-rose-800">
            <span className="w-5 h-5 rounded bg-rose-500 text-white flex items-center justify-center font-black text-[11px]">غ</span>
            <span>غائب (أحمر)</span>
          </div>

          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-amber-300 shadow-2xs font-bold text-amber-800">
            <span className="w-5 h-5 rounded bg-amber-400 text-slate-950 flex items-center justify-center font-black text-[11px]">ت</span>
            <span>متأخر (أصفر)</span>
          </div>

          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-sky-300 shadow-2xs font-bold text-sky-800">
            <span className="w-5 h-5 rounded bg-sky-500 text-white flex items-center justify-center font-black text-[11px]">إ</span>
            <span>إجازة / عذر (أزرق)</span>
          </div>

          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-amber-400 shadow-2xs font-bold text-amber-900">
            <span className="text-amber-500 font-black">⭐</span>
            <span>إنجاز موثق</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-amber-900 font-extrabold text-[11px]">
          <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>سهولة فائقة في الإدخال: اضغط مباشرة على المربع للتغيير الفوري السريع أو زر الماوس الأيمن لكتابة إنجاز اليوم!</span>
        </div>
      </div>

      {/* 3. The Core Excel Spreadsheet Matrix Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        {isLoading && !matrixData ? (
          <div className="py-24 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto mb-2" />
            <span className="font-bold text-sm">جاري تحضير جدول المصفوفة الشهرية...</span>
          </div>
        ) : !matrixData || matrixData.rows.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <User className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="font-bold text-base text-slate-700">لم يتم العثور على موظفين</p>
            <p className="text-xs text-slate-400 mt-1">تأكد من شروط البحث أو الفلترة</p>
          </div>
        ) : (
          <div className="overflow-x-auto max-w-full">
            <table className="w-full text-right border-collapse text-xs select-none">
              {/* Table Header: Days of the Month */}
              <thead className="bg-slate-100 text-slate-700 font-black border-b border-slate-200 sticky top-0 z-20">
                <tr>
                  {/* Sticky Column: Employee Info */}
                  <th className="py-3 px-4 bg-slate-100 sticky right-0 z-30 min-w-[210px] border-l border-slate-200 shadow-2xs">
                    الموظف / الكادر
                  </th>

                  {/* Summary Metric Header Columns */}
                  <th className="py-2 px-2 text-center bg-slate-100 min-w-[45px] text-emerald-800 border-l border-slate-200" title="إجمالي أيام الحضور">
                    حاضر
                  </th>
                  <th className="py-2 px-2 text-center bg-slate-100 min-w-[45px] text-rose-800 border-l border-slate-200" title="إجمالي أيام الغياب">
                    غائب
                  </th>
                  <th className="py-2 px-2 text-center bg-slate-100 min-w-[45px] text-amber-800 border-l border-slate-200" title="إجمالي أيام التأخير">
                    تأخير
                  </th>
                  <th className="py-2 px-2 text-center bg-slate-100 min-w-[45px] text-sky-800 border-l border-slate-200" title="إجمالي أيام الإجازات">
                    إجازة
                  </th>
                  <th className="py-2 px-2 text-center bg-slate-100 min-w-[55px] text-slate-900 border-l border-slate-200" title="نسبة التزام الحضور">
                    الالتزام
                  </th>
                  <th className="py-2 px-2 text-center bg-amber-50 min-w-[65px] text-amber-900 border-l border-amber-200" title="إجمالي الإنجازات اليومية الموثقة">
                    ⭐ الإنجاز
                  </th>

                  {/* Days of the Month Columns (1 to 31) */}
                  {daysInfo.map((d) => (
                    <th
                      key={`hdr-day-${d.day}`}
                      className={`py-2 px-1 text-center min-w-[36px] max-w-[38px] border-l border-slate-200 transition-colors ${
                        d.isToday 
                          ? 'bg-amber-100 text-amber-950 font-black ring-2 ring-inset ring-amber-400' 
                          : d.isWeekend 
                            ? 'bg-slate-200/60 text-slate-600' 
                            : 'bg-slate-100 text-slate-700'
                      }`}
                      title={`${d.dateStr} (${d.dayAbbr})`}
                    >
                      <div className="flex flex-col items-center justify-center leading-none">
                        <span className="text-[12px] font-black font-mono">
                          {String(d.day).padStart(2, '0')}
                        </span>
                        <span className="text-[9px] font-bold text-slate-500 mt-0.5">
                          {d.dayAbbr}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              {/* Table Body: Employee Rows */}
              <tbody className="divide-y divide-slate-100">
                {matrixData.rows.map((emp, rowIdx) => (
                  <tr 
                    key={emp.id} 
                    className={`hover:bg-slate-50/80 transition-colors group ${
                      rowIdx % 2 === 1 ? 'bg-slate-50/30' : 'bg-white'
                    }`}
                  >
                    {/* Sticky Employee Identity Cell */}
                    <td className="py-2.5 px-4 sticky right-0 bg-white group-hover:bg-slate-50 transition-colors z-10 border-l border-slate-200 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-950 font-black flex items-center justify-center text-xs shrink-0 shadow-2xs">
                            {emp.fullName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenEmployeeDetail?.(emp.id, 'profile')}
                              className="font-black text-slate-900 hover:text-amber-600 transition-colors text-right truncate block max-w-[140px] cursor-pointer"
                              title={emp.fullName}
                            >
                              {emp.fullName}
                            </button>
                            <span className="text-[10px] text-slate-400 block truncate max-w-[140px]">
                              {emp.jobTitle} • {emp.department || 'عام'}
                            </span>
                          </div>
                        </div>

                        {/* Quick action button to add achievement */}
                        <button
                          type="button"
                          onClick={() => {
                            setNewAchEmployeeId(emp.id);
                            setNewAchDate(todayStr);
                            setNewAchievementModalOpen(true);
                          }}
                          title="إضافة إنجاز يومي لهذا الموظف"
                          className="w-6 h-6 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 flex items-center justify-center transition-colors cursor-pointer shrink-0 border border-amber-200/80"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                    {/* Summary Columns for This Employee */}
                    <td className="py-2 px-1 text-center font-mono font-bold text-emerald-700 bg-emerald-50/30 border-l border-slate-200">
                      {emp.stats.presentCount}
                    </td>
                    <td className="py-2 px-1 text-center font-mono font-bold text-rose-700 bg-rose-50/30 border-l border-slate-200">
                      {emp.stats.absentCount}
                    </td>
                    <td className="py-2 px-1 text-center font-mono font-bold text-amber-700 bg-amber-50/30 border-l border-slate-200">
                      {emp.stats.lateCount}
                    </td>
                    <td className="py-2 px-1 text-center font-mono font-bold text-sky-700 bg-sky-50/30 border-l border-slate-200">
                      {emp.stats.excusedCount}
                    </td>
                    <td className="py-2 px-1 text-center font-mono font-black text-slate-800 border-l border-slate-200">
                      {emp.stats.attendanceRate}%
                    </td>
                    <td className="py-2 px-1 text-center bg-amber-50/50 border-l border-amber-200 font-bold">
                      <div className="flex items-center justify-center gap-1 text-amber-800">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span className="font-mono">{emp.stats.achievementsCount}</span>
                      </div>
                    </td>

                    {/* Days Cells (Interactive Matrix Squares) */}
                    {daysInfo.map((d) => {
                      const att = emp.attendance[d.dateStr];
                      const achList = emp.achievements[d.dateStr] || [];
                      const hasAchievement = achList.length > 0;
                      const status = att?.status;

                      // Style and letter for status
                      let cellStyle = 'bg-slate-100/70 hover:bg-slate-200 text-slate-400 border-slate-200/80';
                      let letter = '-';

                      if (status === 'PRESENT') {
                        cellStyle = 'bg-emerald-500 hover:bg-emerald-600 text-white font-black shadow-2xs border-emerald-600';
                        letter = 'ح';
                      } else if (status === 'ABSENT') {
                        cellStyle = 'bg-rose-500 hover:bg-rose-600 text-white font-black shadow-2xs border-rose-600';
                        letter = 'غ';
                      } else if (status === 'LATE') {
                        cellStyle = 'bg-amber-400 hover:bg-amber-500 text-slate-950 font-black shadow-2xs border-amber-500';
                        letter = 'ت';
                      } else if (status === 'EXCUSED') {
                        cellStyle = 'bg-sky-500 hover:bg-sky-600 text-white font-black shadow-2xs border-sky-600';
                        letter = 'إ';
                      }

                      return (
                        <td
                          key={`cell-${emp.id}-${d.day}`}
                          className={`p-1 text-center border-l border-slate-200/80 transition-colors ${
                            d.isToday ? 'bg-amber-50/40' : d.isWeekend ? 'bg-slate-100/30' : ''
                          }`}
                        >
                          <div
                            onClick={(e) => handleCellClick(emp.id, d.dateStr, e)}
                            onContextMenu={(e) => handleOpenCellPopover(emp, d.day, d.dateStr, e)}
                            title={`${emp.fullName} - ${d.dateStr}: ${
                              status === 'PRESENT' ? 'حاضر' : status === 'ABSENT' ? 'غائب' : status === 'LATE' ? 'متأخر' : status === 'EXCUSED' ? 'إجازة' : 'لم يسجل'
                            }${hasAchievement ? ` (${achList.length} إنجاز مسجل)` : ''} (اضغط للتغيير، أو زر أيمن للإنجاز)`}
                            className={`
                              relative w-7 h-7 sm:w-8 sm:h-8 mx-auto rounded-lg border flex items-center justify-center 
                              cursor-pointer select-none transition-all duration-150 transform active:scale-90
                              ${cellStyle}
                            `}
                          >
                            <span className="text-[11px] font-mono leading-none">
                              {letter}
                            </span>

                            {/* Golden Star indicator if achievement exists for that day */}
                            {hasAchievement && (
                              <span
                                className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-amber-300 text-amber-950 rounded-full flex items-center justify-center text-[8px] font-black shadow-xs ring-1 ring-white"
                                title={achList.map(a => `⭐ ${a.title}`).join('\n')}
                              >
                                ★
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. Unified Daily Performance & Achievements Log ("سجل الإنجاز اليومي") */}
      <DailyAchievementsLog
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        monthName={matrixData?.monthName || ARABIC_MONTHS[selectedMonth - 1]}
        employees={matrixData?.rows || []}
        todayStr={todayStr}
        onRefresh={fetchMatrix}
        onOpenEmployeeDetail={onOpenEmployeeDetail}
      />

      {/* 5. Quick Cell Popover / Modal on Right Click */}
      <Portal>
        <AnimatePresence>
          {activeCellPopover && (
            <div className="fixed inset-0 z-[600]">
              <div 
                className="fixed inset-0 bg-slate-900/20 backdrop-blur-[1px]"
                onClick={() => setActiveCellPopover(null)}
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -8 }}
                style={{ top: `${activeCellPopover.y}px`, left: `${activeCellPopover.x}px` }}
                className="fixed z-[610] w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3.5"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div>
                    <h3 className="font-black text-xs text-slate-900">
                      {activeCellPopover.employeeName}
                    </h3>
                    <span className="text-[10px] font-mono text-slate-500">
                      يوم: {activeCellPopover.dateString}
                    </span>
                  </div>
                  <button
                    onClick={() => setActiveCellPopover(null)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Status Quick Selection Buttons */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-600 block">
                    تعيين حالة الحضور:
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSetExplicitStatus('PRESENT')}
                      className={`p-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer border ${
                        activeCellPopover.currentStatus === 'PRESENT'
                          ? 'bg-emerald-500 text-white border-emerald-600'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>حاضر (ح)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetExplicitStatus('ABSENT')}
                      className={`p-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer border ${
                        activeCellPopover.currentStatus === 'ABSENT'
                          ? 'bg-rose-500 text-white border-rose-600'
                          : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>غائب (غ)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetExplicitStatus('LATE')}
                      className={`p-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer border ${
                        activeCellPopover.currentStatus === 'LATE'
                          ? 'bg-amber-400 text-slate-950 border-amber-500'
                          : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>متأخر (ت)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetExplicitStatus('EXCUSED')}
                      className={`p-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer border ${
                        activeCellPopover.currentStatus === 'EXCUSED'
                          ? 'bg-sky-500 text-white border-sky-600'
                          : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>إجازة (إ)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSetExplicitStatus(null)}
                    className="w-full py-1 text-center text-[10px] text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                  >
                    مسح الحالة وتفريغ المربع
                  </button>
                </div>

                {/* Quick Add Achievement for this day (Description only) */}
                <div className="border-t border-slate-100 pt-2.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-900">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    <span>توثيق وصف الإنجاز لهذا اليوم:</span>
                  </div>

                  <textarea
                    rows={2}
                    value={quickAchDesc}
                    onChange={(e) => setQuickAchDesc(e.target.value)}
                    placeholder="اكتب وصف وتفاصيل ما تم إنجازه..."
                    className="w-full text-xs p-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 text-slate-900 bg-white placeholder-slate-400 resize-none font-sans"
                    style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={quickAchEfficiency}
                      onChange={(e) => setQuickAchEfficiency(e.target.value as any)}
                      className="text-[11px] p-1.5 rounded-lg border border-slate-300 font-bold bg-white text-slate-900"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    >
                      <option value="EXCELLENT">كفاءة: ممتاز</option>
                      <option value="VERY_GOOD">كفاءة: جيد جداً</option>
                      <option value="GOOD">كفاءة: جيد</option>
                      <option value="ACCEPTABLE">كفاءة: مقبول</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleSaveQuickAchievement}
                      disabled={isSavingAchievement || !quickAchDesc.trim()}
                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
                    >
                      {isSavingAchievement ? 'حفظ...' : 'حفظ الإنجاز'}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

      {/* 6. Modal for Adding Full Daily Achievement */}
      <Portal>
        <AnimatePresence>
          {newAchievementModalOpen && (
            <div className="fixed inset-0 z-[650] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
                onClick={() => setNewAchievementModalOpen(false)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="relative z-10 w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden p-6 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                      <Award className="w-4 h-4" />
                    </div>
                    <h3 className="text-base font-black text-slate-900">
                      توثيق إنجاز ومهمة يومية لموظف
                    </h3>
                  </div>
                  <button
                    onClick={() => setNewAchievementModalOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3.5 text-xs">
                  {/* Select Employee */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">الموظف المعني</label>
                    <select
                      value={newAchEmployeeId}
                      onChange={(e) => setNewAchEmployeeId(e.target.value)}
                      className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    >
                      {matrixData?.rows.map(emp => (
                        <option key={`sel-emp-${emp.id}`} value={emp.id} style={{ color: '#0f172a' }}>
                          {emp.fullName} ({emp.jobTitle})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Date */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">تاريخ الإنجاز</label>
                    <input
                      type="date"
                      value={newAchDate}
                      onChange={(e) => setNewAchDate(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  {/* Description Only - No title input */}
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      وصف وتفاصيل المهام المنجزة <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={4}
                      value={quickAchDesc}
                      onChange={(e) => setQuickAchDesc(e.target.value)}
                      placeholder="اكتب بالتفصيل ما تم إنجازه خلال اليوم، والنتائج المحققة، والمهام التي تم الانتهاء منها..."
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder-slate-400 resize-none font-sans"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  {/* Efficiency and Rating */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">تقييم الكفاءة</label>
                      <select
                        value={quickAchEfficiency}
                        onChange={(e) => setQuickAchEfficiency(e.target.value as any)}
                        className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      >
                        <option value="EXCELLENT">ممتاز (Excellent)</option>
                        <option value="VERY_GOOD">جيد جداً (Very Good)</option>
                        <option value="GOOD">جيد (Good)</option>
                        <option value="ACCEPTABLE">مقبول (Acceptable)</option>
                        <option value="NEEDS_IMPROVEMENT">يحتاج متابعة</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">التقييم بالنجوم (1 إلى 5)</label>
                      <select
                        value={quickAchRating}
                        onChange={(e) => setQuickAchRating(Number(e.target.value))}
                        className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      >
                        <option value={5}>⭐⭐⭐⭐⭐ (5 نجوم - أداء متميز)</option>
                        <option value={4}>⭐⭐⭐⭐ (4 نجوم - أداء متقن)</option>
                        <option value={3}>⭐⭐⭐ (3 نجوم - جيد)</option>
                        <option value={2}>⭐⭐ (نجمتان - دون المتوقع)</option>
                        <option value={1}>⭐ (نجمة واحدة - ضعيف)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setNewAchievementModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    إلغاء
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      if (!newAchEmployeeId || !quickAchDesc.trim()) {
                        showToast('يرجى اختيار الموظف وكتابة وصف وتفاصيل الإنجاز', 'error');
                        return;
                      }
                      const derivedTitle = quickAchDesc.trim().split('\n')[0].slice(0, 80) || 'مهمة يومية منجزة';
                      try {
                        setIsSavingAchievement(true);
                        await hrService.createAchievement(newAchEmployeeId, {
                          dateString: newAchDate,
                          title: derivedTitle,
                          description: quickAchDesc.trim(),
                          efficiency: quickAchEfficiency,
                          rating: quickAchRating,
                          status: 'COMPLETED',
                        });
                        showToast('تم حفظ الإنجاز بنجاح في السجل اليومي للموظف!', 'success');
                        setNewAchievementModalOpen(false);
                        setQuickAchDesc('');
                        fetchMatrix(false);
                      } catch (err: any) {
                        showToast('فشل في حفظ الإنجاز: ' + (err.message || 'خطأ غير متوقع'), 'error');
                      } finally {
                        setIsSavingAchievement(false);
                      }
                    }}
                    disabled={isSavingAchievement || !quickAchDesc.trim()}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shadow-md disabled:opacity-50"
                  >
                    {isSavingAchievement ? 'جاري الحفظ...' : 'حفظ الإنجاز اليومي'}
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
