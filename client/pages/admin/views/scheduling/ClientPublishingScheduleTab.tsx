import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar as CalendarIcon, Sparkles, ChevronRight, ChevronLeft, 
  Palette, Video, Megaphone, Clock, CheckCircle2, AlertCircle, 
  Plus, Edit3, Trash2, CalendarDays, ShieldCheck, ArrowRight,
  RefreshCw, Check, X, Filter, Info, Eye, Layers, Lock, Flame
} from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';
import { ar } from 'date-fns/locale';
import { useUi } from '@client/context/UiContext';
import { useAuth } from '@client/context/AuthContext';
import { adminService } from '@client/services/adminService';
import { 
  ManagedCustomer, CustomerContentItem, ClientPackageDetails, 
  CustomerContentType 
} from '@shared/types';
import { Portal } from '@client/components/Portal';
import { cn } from '@client/lib/utils';

interface ClientPublishingScheduleTabProps {
  client: ManagedCustomer;
  contents?: CustomerContentItem[];
  onRefresh?: () => void;
  onScheduleUpdated?: () => void;
  isAdmin?: boolean;
  userRole?: string;
}

const ARABIC_DAYS_ABBR = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export const ClientPublishingScheduleTab: React.FC<ClientPublishingScheduleTabProps> = ({
  client,
  contents = [],
  onRefresh,
  onScheduleUpdated,
  isAdmin = false,
  userRole,
}) => {
  const triggerRefresh = () => {
    if (onRefresh) onRefresh();
    if (onScheduleUpdated) onScheduleUpdated();
  };
  const { toast, confirm } = useUi();
  const { user } = useAuth();
  const resolvedRole = user?.role || userRole;
  const effectiveIsAdmin = Boolean(isAdmin) && (resolvedRole === 'SUPER_ADMIN' || resolvedRole === 'ADMIN');
  const now = new Date();

  // Active Calendar Month & Year
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);

  // View Mode: 'MONTH' (by month) or 'RANGE' (custom from - to)
  const [viewMode, setViewMode] = useState<'MONTH' | 'RANGE'>('MONTH');

  // Custom date range state (defaults to client subscription period or current month)
  const defaultRangeStart = client.startDate
    ? client.startDate.split('T')[0]
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const defaultRangeEnd = client.endDate
    ? client.endDate.split('T')[0]
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()}`;

  const [rangeStart, setRangeStart] = useState<string>(defaultRangeStart);
  const [rangeEnd, setRangeEnd] = useState<string>(defaultRangeEnd);

  // Type filter
  const [filterType, setFilterType] = useState<string>('ALL');

  // Modals
  const [isAutoScheduleModalOpen, setIsAutoScheduleModalOpen] = useState(false);
  const [isEditPackageModalOpen, setIsEditPackageModalOpen] = useState(false);
  const [rescheduleItem, setRescheduleItem] = useState<CustomerContentItem | null>(null);
  const [newDateInput, setNewDateInput] = useState<string>('');

  // Auto-Scheduler Form State
  const clientPackage = client.packageDetails || {
    packageName: client.service || 'باقة إدارة المحتوى والتسويق',
    designsCount: 12,
    reelsCount: 6,
    adsCount: 2,
    userNotes: '',
    lastDistributedAt: null,
  };

  const [autoForm, setAutoForm] = useState({
    packageName: clientPackage.packageName || client.service || 'باقة السوشيال ميديا المتكاملة',
    designsCount: clientPackage.designsCount || 12,
    reelsCount: clientPackage.reelsCount || 6,
    adsCount: clientPackage.adsCount || 2,
    startDate: client.startDate ? client.startDate.split('T')[0] : now.toISOString().split('T')[0],
    endDate: client.endDate ? client.endDate.split('T')[0] : new Date(now.getFullYear(), now.getMonth() + 1, now.getDate()).toISOString().split('T')[0],
    preferredHour: 17,
    clearExisting: true,
    userNotes: clientPackage.userNotes || '',
  });

  const [isSubmittingAuto, setIsSubmittingAuto] = useState(false);
  const [isSubmittingPackage, setIsSubmittingPackage] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);

  // Filter scheduled items for this client
  const scheduledItems = useMemo(() => {
    return contents.filter(item => {
      if (!item.scheduledDate) return false;
      if (filterType !== 'ALL' && item.contentType !== filterType) return false;
      return true;
    });
  }, [contents, filterType]);

  // Calendar Days calculation: either for active month OR custom date range (From - To)
  const calendarDays = useMemo(() => {
    if (viewMode === 'RANGE' && rangeStart && rangeEnd) {
      const s = new Date(rangeStart + 'T00:00:00');
      const e = new Date(rangeEnd + 'T23:59:59');
      if (!isNaN(s.getTime()) && !isNaN(e.getTime()) && s <= e) {
        const days = [];
        const cur = new Date(s);
        let count = 0;
        // Limit to 120 days max for optimal DOM performance
        while (cur <= e && count < 120) {
          count++;
          const y = cur.getFullYear();
          const m = cur.getMonth() + 1;
          const dayNum = cur.getDate();
          const dayOfWeek = cur.getDay(); // 0: Sun, 1: Mon, ... 5: Fri, 6: Sat
          const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
          const isFriday = dayOfWeek === 5;

          const dayTasks = scheduledItems.filter(item => {
            if (!item.scheduledDate) return false;
            return item.scheduledDate.startsWith(dateStr);
          });

          days.push({
            dayNum,
            dayOfWeek,
            dateStr,
            isFriday,
            tasks: dayTasks,
            monthName: ARABIC_MONTHS[m - 1],
            year: y,
            month: m,
          });

          cur.setDate(cur.getDate() + 1);
        }
        return days;
      }
    }

    // Default: active month days
    const totalDays = new Date(selectedYear, selectedMonth, 0).getDate();
    return Array.from({ length: totalDays }, (_, i) => {
      const dayNum = i + 1;
      const d = new Date(selectedYear, selectedMonth - 1, dayNum);
      const dayOfWeek = d.getDay(); // 0: Sun, 1: Mon, ... 5: Fri, 6: Sat
      const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const isFriday = dayOfWeek === 5;
      
      const dayTasks = scheduledItems.filter(item => {
        if (!item.scheduledDate) return false;
        return item.scheduledDate.startsWith(dateStr);
      });

      return {
        dayNum,
        dayOfWeek,
        dateStr,
        isFriday,
        tasks: dayTasks,
        monthName: ARABIC_MONTHS[selectedMonth - 1],
        year: selectedYear,
        month: selectedMonth,
      };
    });
  }, [viewMode, rangeStart, rangeEnd, selectedYear, selectedMonth, scheduledItems]);

  // First day column offset so days align properly with Saturday-first header (السبت..الجمعة)
  const firstDayOffset = useMemo(() => {
    if (calendarDays.length === 0) return 0;
    // Sat=0, Sun=1, Mon=2, Tue=3, Wed=4, Thu=5, Fri=6
    return (calendarDays[0].dayOfWeek + 1) % 7;
  }, [calendarDays]);

  // Range preset helpers
  const handleSetContractPreset = () => {
    if (client.startDate && client.endDate) {
      setRangeStart(client.startDate.split('T')[0]);
      setRangeEnd(client.endDate.split('T')[0]);
      setViewMode('RANGE');
    }
  };

  const handleSetNext30Days = () => {
    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + 29);
    setRangeStart(start.toISOString().split('T')[0]);
    setRangeEnd(end.toISOString().split('T')[0]);
    setViewMode('RANGE');
  };

  const handleSetNext14Days = () => {
    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + 13);
    setRangeStart(start.toISOString().split('T')[0]);
    setRangeEnd(end.toISOString().split('T')[0]);
    setViewMode('RANGE');
  };

  // Previous & Next Month Navigation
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

  // Run Smart Auto-Scheduling Engine
  const handleRunAutoScheduler = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmittingAuto(true);
      const res = await adminService.autoScheduleCustomerContent(client.id, {
        packageName: autoForm.packageName,
        designsCount: Number(autoForm.designsCount) || 0,
        reelsCount: Number(autoForm.reelsCount) || 0,
        adsCount: Number(autoForm.adsCount) || 0,
        startDate: autoForm.startDate,
        endDate: autoForm.endDate,
        preferredHour: Number(autoForm.preferredHour) || 17,
        clearExisting: autoForm.clearExisting,
        userNotes: autoForm.userNotes,
      });

      toast(res.message || 'تم تشغيل محرك التوزيع الذكي وجدولة المهام بنجاح مع استبعاد يوم الجمعة!', 'success');
      setIsAutoScheduleModalOpen(false);
      triggerRefresh();
    } catch (err: any) {
      toast(err.message || 'فشل تشغيل محرك الجدولة الآلي', 'error');
    } finally {
      setIsSubmittingAuto(false);
    }
  };

  // Save Package Details
  const handleSavePackageDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmittingPackage(true);
      await adminService.updateCustomerPackageDetails(client.id, {
        packageName: autoForm.packageName,
        designsCount: Number(autoForm.designsCount) || 0,
        reelsCount: Number(autoForm.reelsCount) || 0,
        adsCount: Number(autoForm.adsCount) || 0,
        startDate: autoForm.startDate,
        endDate: autoForm.endDate,
        userNotes: autoForm.userNotes,
      });

      toast('تم تحديث بيانات باقة العميل والكميات بنجاح!', 'success');
      setIsEditPackageModalOpen(false);
      triggerRefresh();
    } catch (err: any) {
      toast(err.message || 'فشل تحديث بيانات الباقة', 'error');
    } finally {
      setIsSubmittingPackage(false);
    }
  };

  // Reschedule Single Item
  const handleExecuteReschedule = async () => {
    if (!rescheduleItem || !newDateInput) return;
    try {
      setIsRescheduling(true);
      const res = await adminService.rescheduleContentItem(rescheduleItem.id, {
        scheduledDate: newDateInput,
      });

      if (res.isFridayWarning) {
        toast('تم تعديل الموعد بنجاح (تنبيه: التاريخ المحدد يوافق يوم الجمعة - عطلة رسمية)', 'info');
      } else {
        toast('تم تعديل وإعادة جدولة موعد النشر بنجاح!', 'success');
      }

      setRescheduleItem(null);
      setNewDateInput('');
      triggerRefresh();
    } catch (err: any) {
      toast(err.message || 'فشل إعادة الجدولة', 'error');
    } finally {
      setIsRescheduling(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-300 w-full min-w-0" dir="rtl">
      {/* ========================================================
          1. PACKAGE METRICS & SMART ENGINE CONTROL HERO
          ======================================================== */}
      <div className="bg-slate-900 text-white p-4 sm:p-6 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[300px] sm:w-[450px] h-[300px] sm:h-[450px] bg-amber-400/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[220px] sm:w-[300px] h-[220px] sm:h-[300px] bg-blue-500/10 rounded-full blur-[80px] pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 sm:gap-6 pb-5 sm:pb-6 border-b border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="px-3 py-1 bg-amber-400 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                محرك الجدولة والتوزيع الذكي (Smart Engine)
              </span>
              <span className="px-2.5 py-1 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold rounded-xl flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                استبعاد تام لأيام الجمعة (عطلة رسمية)
              </span>
            </div>

            <h2 className="text-lg sm:text-2xl font-black text-white flex items-center gap-2 sm:gap-3 flex-wrap">
              <span>{clientPackage.packageName || 'باقة إدارة المحتوى والتسويق'}</span>
              <span className="text-xs font-bold text-slate-400">
                للعميل: {client.name}
              </span>
            </h2>

            <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
              توزيع متوازن لكافة مخرجات الباقة (تصاميم، ريلز، وحملات ممولة) على أيام العمل المتاحة في الشهر لضمان توازن الضغط التشغيلي وسلاسة النشر.
            </p>
          </div>

          {/* Quick Engine Triggers: Admin Only (Strict Schedule Modification Lock) */}
          <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto">
            {effectiveIsAdmin ? (
              <>
                <button
                  onClick={() => setIsEditPackageModalOpen(true)}
                  className="flex-1 sm:flex-initial px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Edit3 className="w-4 h-4 text-slate-400" />
                  <span>تعديل الباقة والكميات</span>
                </button>

                <button
                  onClick={() => setIsAutoScheduleModalOpen(true)}
                  className="flex-1 sm:flex-initial px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>تشغيل محرك التوزيع الآلي</span>
                </button>
              </>
            ) : (
              <div className="px-4 py-2.5 bg-slate-800/90 border border-slate-700 text-amber-300 text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs">
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>الجدول معتمد (للقراءة فقط — التعديل محصور بالإدارة)</span>
              </div>
            )}
          </div>
        </div>

        {/* Package Target Breakdown Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-5">
          {/* Designs Target */}
          <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700/60">
            <div className="flex items-center justify-between text-xs font-bold text-amber-400 mb-1">
              <span className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                تصاميم الجرافيك
              </span>
              <span className="text-[10px] text-slate-400">شهرياً</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-white">
                {clientPackage.designsCount || 0}
              </span>
              <span className="text-xs text-slate-400">تصميم مجدول</span>
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              مسؤولية: {client.designer || 'المصمم المعين'}
            </span>
          </div>

          {/* Reels Target */}
          <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700/60">
            <div className="flex items-center justify-between text-xs font-bold text-sky-400 mb-1">
              <span className="flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5" />
                فيديوهات وريلز
              </span>
              <span className="text-[10px] text-slate-400">شهرياً</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-white">
                {clientPackage.reelsCount || 0}
              </span>
              <span className="text-xs text-slate-400">ريلز مجدول</span>
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              مسؤولية: {client.videoEditor || 'مختص المونتاج'}
            </span>
          </div>

          {/* Sponsored Ads Target */}
          <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700/60">
            <div className="flex items-center justify-between text-xs font-bold text-purple-400 mb-1">
              <span className="flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5" />
                إعلانات ممولة
              </span>
              <span className="text-[10px] text-slate-400">شهرياً</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-white">
                {clientPackage.adsCount || 0}
              </span>
              <span className="text-xs text-slate-400">حملات ممولة</span>
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              مسؤولية: {client.employee || 'مدير الحملات'}
            </span>
          </div>

          {/* Subscription Period */}
          <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700/60">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-400 mb-1">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                فترة وسريان الباقة
              </span>
            </div>
            <div className="text-xs font-bold text-white mt-1 leading-snug">
              من {client.startDate ? client.startDate.split('T')[0] : 'غير محدد'}
              <br />
              إلى {client.endDate ? client.endDate.split('T')[0] : 'غير محدد'}
            </div>
            <span className="text-[10px] text-emerald-300 font-semibold mt-1 block">
              حالة الاشتراك: {client.status}
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================
          2. CALENDAR TOOLBAR & FILTER (MONTHLY vs RANGE FROM-TO)
          ======================================================== */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-3.5">
        {/* Top Control Bar: View Mode Switcher + Month or Date Range Controls */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          {/* Mode Switcher & Date Controls */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* View Mode Switcher Tabs */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('MONTH')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5",
                  viewMode === 'MONTH'
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <CalendarDays className="w-3.5 h-3.5 text-amber-500" />
                حسب الشهر
              </button>

              <button
                type="button"
                onClick={() => setViewMode('RANGE')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5",
                  viewMode === 'RANGE'
                    ? "bg-slate-950 text-[#fbd700] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Filter className="w-3.5 h-3.5 text-amber-400" />
                فلترة (من - إلى)
              </button>
            </div>

            {/* MONTH MODE CONTROLS */}
            {viewMode === 'MONTH' && (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
                  <button
                    onClick={handlePrevMonth}
                    title="الشهر السابق"
                    className="p-2 hover:bg-white rounded-xl text-slate-700 transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <div className="px-3 sm:px-4 py-1 text-center min-w-[120px] sm:min-w-[140px]">
                    <span className="text-xs sm:text-sm font-black text-slate-900 block">
                      {ARABIC_MONTHS[selectedMonth - 1]} {selectedYear}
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
                  onClick={() => {
                    setSelectedYear(now.getFullYear());
                    setSelectedMonth(now.getMonth() + 1);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  الشهر الحالي
                </button>

                <button
                  onClick={() => setViewMode('RANGE')}
                  title="تفعيل الفلترة المخصصة بالتاريخ من - إلى لرؤية توزيع الأيام"
                  className="px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black border-2 border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-md flex items-center gap-2 transition cursor-pointer active:scale-95"
                >
                  <Filter className="w-4 h-4 text-slate-950" />
                  <span>فلترة الأيام (من - إلى)</span>
                </button>
              </div>
            )}

            {/* RANGE MODE CONTROLS (من - إلى) */}
            {viewMode === 'RANGE' && (
              <div className="flex items-center gap-2 flex-wrap">
                {/* Date Inputs: From and To */}
                <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
                  <div className="flex items-center gap-1 px-2">
                    <span className="text-xs font-black text-slate-700">من:</span>
                    <input
                      type="date"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(e.target.value)}
                      className="text-xs font-bold px-2 py-1 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </div>

                  <div className="flex items-center gap-1 px-2 sm:border-r sm:border-slate-200">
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
                  {client.startDate && client.endDate && (
                    <button
                      type="button"
                      onClick={handleSetContractPreset}
                      title="فترة اشتراك العميل الفعلية"
                      className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition cursor-pointer"
                    >
                      فترة العميل
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSetNext30Days}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                  >
                    30 يوماً
                  </button>
                  <button
                    type="button"
                    onClick={handleSetNext14Days}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer"
                  >
                    14 يوماً
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('MONTH')}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                  >
                    إلغاء الفلترة
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Type Filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-500">فلترة المهام:</span>
            <div className="flex items-center flex-wrap p-1 bg-slate-100 rounded-xl gap-1 max-w-full">
              <button
                onClick={() => setFilterType('ALL')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer",
                  filterType === 'ALL' ? "bg-white text-slate-950 shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
                )}
              >
                الكل ({scheduledItems.length})
              </button>

              <button
                onClick={() => setFilterType('DESIGN')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1",
                  filterType === 'DESIGN' ? "bg-amber-400 text-slate-950 shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Palette className="w-3 h-3" />
                تصاميم ({scheduledItems.filter(i => i.contentType === 'DESIGN').length})
              </button>

              <button
                onClick={() => setFilterType('REEL')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1",
                  filterType === 'REEL' ? "bg-sky-500 text-white shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Video className="w-3 h-3" />
                ريلز ({scheduledItems.filter(i => i.contentType === 'REEL').length})
              </button>

              <button
                onClick={() => setFilterType('AD_CAMPAIGN')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1",
                  filterType === 'AD_CAMPAIGN' ? "bg-purple-600 text-white shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Megaphone className="w-3 h-3" />
                إعلانات ({scheduledItems.filter(i => i.contentType === 'AD_CAMPAIGN').length})
              </button>
            </div>
          </div>
        </div>

        {/* Info Banner when in RANGE mode */}
        {viewMode === 'RANGE' && (
          <div className="flex items-center justify-between px-3.5 py-2 bg-amber-50/70 border border-amber-200/80 rounded-2xl text-xs font-bold text-amber-900">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
              <span>
                عرض مخصص للمهام من تاريخ <strong>{rangeStart}</strong> إلى <strong>{rangeEnd}</strong>
              </span>
            </div>
            <span className="bg-amber-200/70 px-2.5 py-0.5 rounded-lg text-[11px] font-black">
              {calendarDays.length} يوم ({calendarDays.filter(d => !d.isFriday).length} يوم عمل نشط)
            </span>
          </div>
        )}
      </div>

      {/* ========================================================
          3. INTERACTIVE CALENDAR GRID (MONTHLY OR RANGE)
          ======================================================== */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <div className="min-w-[760px]">
            {/* Days of week header (starts on Saturday) */}
            <div className="grid grid-cols-7 text-center border-b border-slate-200 bg-slate-50/80 text-xs font-black text-slate-700 py-3">
              <div>السبت</div>
              <div>الأحد</div>
              <div>الإثنين</div>
              <div>الثلاثاء</div>
              <div>الأربعاء</div>
              <div>الخميس</div>
              <div className="text-rose-600 font-black">الجمعة (إجازة رسمية)</div>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100">
              {/* Leading empty slots to align the first day to its weekday column */}
              {Array.from({ length: firstDayOffset }).map((_, idx) => (
                <div
                  key={`blank-lead-${idx}`}
                  className="min-h-[115px] p-2 bg-slate-50/30 border-slate-100 opacity-40 select-none"
                />
              ))}

              {calendarDays.map((day) => {
                return (
                  <div
                    key={`client-day-${day.dateStr}`}
                    className={cn(
                      "min-h-[115px] p-2 sm:p-2.5 transition-colors relative flex flex-col justify-between",
                      day.isFriday ? "bg-rose-50/30" : "bg-white hover:bg-slate-50/60"
                    )}
                  >
                    {/* Day Header */}
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center tabular-nums",
                            day.isFriday
                              ? "bg-rose-100 text-rose-800 font-black"
                              : "text-slate-700 font-semibold"
                          )}
                        >
                          {day.dayNum}
                        </span>
                        {viewMode === 'RANGE' && (
                          <span className="text-[10px] text-slate-500 font-bold bg-slate-100 px-1.5 py-0.5 rounded-md">
                            {day.monthName}
                          </span>
                        )}
                      </div>

                      {day.isFriday ? (
                        <span className="text-[10px] font-black text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                          عطلة
                        </span>
                      ) : day.tasks.length > 1 ? (
                        <span className="text-[9px] font-black text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 flex items-center gap-0.5" title="تعدد مهام لنفس العميل في هذا اليوم">
                          ⚠️ تداخل ({day.tasks.length})
                        </span>
                      ) : day.tasks.length === 1 ? (
                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200" title="نشر فردي معتمد (نشاط واحد يومياً)">
                          ✓ فردي
                        </span>
                      ) : null}
                    </div>

                    {/* Day Tasks List */}
                    <div className="space-y-1.5 flex-1">
                      {day.tasks.map((task) => (
                        <div
                          key={`task-${task.id}`}
                          onClick={() => {
                            if (!effectiveIsAdmin) {
                              return;
                            }
                            setRescheduleItem(task);
                            setNewDateInput(task.scheduledDate ? task.scheduledDate.split('T')[0] : day.dateStr);
                          }}
                          title={effectiveIsAdmin ? "انقر لتعديل موعد النشر أو إعادة الجدولة" : "جدول النشر للقراءة فقط (محمي من الإدارة)"}
                          className={cn(
                            "p-1.5 rounded-xl border text-right transition-all shadow-2xs group",
                            effectiveIsAdmin ? "cursor-pointer hover:scale-[1.02]" : "cursor-default",
                            task.contentType === 'DESIGN' && "bg-amber-50/90 border-amber-300/80 text-amber-950",
                            task.contentType === 'REEL' && "bg-sky-50/90 border-sky-300/80 text-sky-950",
                            task.contentType === 'AD_CAMPAIGN' && "bg-purple-50/90 border-purple-300/80 text-purple-950"
                          )}
                        >
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="text-[10px] font-black flex items-center gap-1 tabular-nums">
                              {task.contentType === 'DESIGN' && <Palette className="w-3 h-3 text-amber-600" />}
                              {task.contentType === 'REEL' && <Video className="w-3 h-3 text-sky-600" />}
                              {task.contentType === 'AD_CAMPAIGN' && <Megaphone className="w-3 h-3 text-purple-600" />}
                              <span>#{task.serialNumber}</span>
                            </span>
                            <span className={cn(
                              "text-[9px] px-1 rounded font-bold",
                              task.status === 'تم النشر' && "bg-emerald-100 text-emerald-800",
                              task.status === 'معتمد' && "bg-blue-100 text-blue-800",
                              task.status === 'جاهز للمراجعة' && "bg-purple-100 text-purple-800",
                              task.status === 'قيد التنفيذ' && "bg-amber-200 text-amber-900"
                            )}>
                              {task.status}
                            </span>
                          </div>
                          <p className="text-[11px] font-bold truncate line-clamp-1">
                            {task.title || (task.contentType === 'DESIGN' ? 'تصميم بوست' : task.contentType === 'REEL' ? 'فيديو ريلز' : 'حملة إعلانية')}
                          </p>
                        </div>
                      ))}

                      {day.tasks.length === 0 && !day.isFriday && (
                        <div className="h-full flex items-center justify-center text-[10px] text-slate-300 font-medium">
                          —
                        </div>
                      )}

                      {day.isFriday && (
                        <div className="h-full flex items-center justify-center text-[10px] text-rose-400 font-bold">
                          مستبعد من النشر
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          MODAL 1: SMART AUTO-SCHEDULING ENGINE (ADMIN ONLY)
          ======================================================== */}
      <Portal>
        <AnimatePresence>
          {effectiveIsAdmin && isAutoScheduleModalOpen && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-6 text-slate-900"
              >
                {/* Header */}
                <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-amber-400 text-slate-950 rounded-2xl font-bold">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-lg">محرك التوزيع والجدولة الآلية</h3>
                      <p className="text-xs text-slate-400">العميل: {client.name}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsAutoScheduleModalOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Form */}
                <form onSubmit={handleRunAutoScheduler} className="p-6 space-y-4 text-xs font-semibold">
                  {/* Smart Scheduling Principles Banner */}
                  <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-950 font-black text-xs">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>قواعد التوزيع الذكي والتوازن التشغيلي:</span>
                    </div>
                    <ul className="text-[11px] text-emerald-900 leading-relaxed font-semibold space-y-1 pr-4 list-disc">
                      <li><strong>قاعدة النشر اليومي الفردي:</strong> نشاط واحد فقط في اليوم للعميل (تصميم أو ريلز) دون تكرار أو تكدس، لضمان استمرارية النشر.</li>
                      <li><strong>خوارزمية توازن الضغط:</strong> مراعاة جدول فريق العمل وتوزيع المهام على الأيام الأقل عبئاً للمصمم والمونتير.</li>
                      <li><strong>استبعاد يوم الجمعة:</strong> عطلة أسبوعية رسمية معتمدة مستبعدة نهائياً من الجدولة (0 مهام).</li>
                    </ul>
                  </div>

                  {/* Package Name */}
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">اسم الباقة أو العقد</label>
                    <input
                      type="text"
                      required
                      value={autoForm.packageName}
                      onChange={(e) => setAutoForm({ ...autoForm, packageName: e.target.value })}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  {/* Quantities 3-Column */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-amber-800 font-bold mb-1">عدد التصاميم</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={autoForm.designsCount}
                        onChange={(e) => setAutoForm({ ...autoForm, designsCount: Number(e.target.value) })}
                        className="w-full text-xs p-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 font-black focus:outline-none focus:ring-2 focus:ring-amber-400"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>

                    <div>
                      <label className="block text-sky-800 font-bold mb-1">عدد الريلزات</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={autoForm.reelsCount}
                        onChange={(e) => setAutoForm({ ...autoForm, reelsCount: Number(e.target.value) })}
                        className="w-full text-xs p-2.5 rounded-xl border border-sky-300 bg-white text-slate-900 font-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>

                    <div>
                      <label className="block text-purple-800 font-bold mb-1">حملات الإعلانات</label>
                      <input
                        type="number"
                        min="0"
                        max="30"
                        value={autoForm.adsCount}
                        onChange={(e) => setAutoForm({ ...autoForm, adsCount: Number(e.target.value) })}
                        className="w-full text-xs p-2.5 rounded-xl border border-purple-300 bg-white text-slate-900 font-black focus:outline-none focus:ring-2 focus:ring-purple-400"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>

                  {/* Date Range */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">تاريخ بداية الاشتراك</label>
                      <input
                        type="date"
                        required
                        value={autoForm.startDate}
                        onChange={(e) => setAutoForm({ ...autoForm, startDate: e.target.value })}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-bold mb-1">تاريخ نهاية الاشتراك</label>
                      <input
                        type="date"
                        required
                        value={autoForm.endDate}
                        onChange={(e) => setAutoForm({ ...autoForm, endDate: e.target.value })}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>

                  {/* Publishing Hour */}
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">توقيت النشر المفضل خلال اليوم</label>
                    <select
                      value={autoForm.preferredHour}
                      onChange={(e) => setAutoForm({ ...autoForm, preferredHour: Number(e.target.value) })}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    >
                      <option value={10}>10:00 صباحاً (فترة الذروة الصباحية)</option>
                      <option value={13}>01:00 ظهراً (فترة ما بعد الظهيرة)</option>
                      <option value={17}>05:00 مساءً (وقت الذروة المسائي الموصى به)</option>
                      <option value={19}>07:00 مساءً (أعلى تفاعل سوشيال ميديا)</option>
                      <option value={21}>09:00 مساءً (فترة السهرة)</option>
                    </select>
                  </div>

                  {/* Clear existing toggle */}
                  <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      id="clearExistingCheck"
                      checked={autoForm.clearExisting}
                      onChange={(e) => setAutoForm({ ...autoForm, clearExisting: e.target.checked })}
                      className="w-4 h-4 text-amber-500 rounded cursor-pointer"
                    />
                    <label htmlFor="clearExistingCheck" className="text-xs text-slate-700 cursor-pointer">
                      استبدال وإعادة بناء المهام غير المنشورة المجدولة مسبقاً لهذا العميل
                    </label>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsAutoScheduleModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingAuto}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer shadow-md disabled:opacity-50 flex items-center gap-2"
                    >
                      <Sparkles className="w-4 h-4" />
                      {isSubmittingAuto ? 'جاري التوزيع الذكي...' : 'تنفيذ التوزيع والجدولة الآن'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

      {/* ========================================================
          MODAL 2: EDIT PACKAGE & QUANTITIES ONLY (ADMIN ONLY)
          ======================================================== */}
      <Portal>
        <AnimatePresence>
          {effectiveIsAdmin && isEditPackageModalOpen && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-6 text-slate-900"
              >
                <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-slate-800 text-amber-400 rounded-2xl font-bold">
                      <Edit3 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-lg">تحديث بيانات الباقة والكميات</h3>
                      <p className="text-xs text-slate-400">العميل: {client.name}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsEditPackageModalOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSavePackageDetails} className="p-6 space-y-4 text-xs font-semibold">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">اسم الباقة</label>
                    <input
                      type="text"
                      required
                      value={autoForm.packageName}
                      onChange={(e) => setAutoForm({ ...autoForm, packageName: e.target.value })}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">إجمالي التصاميم</label>
                      <input
                        type="number"
                        min="0"
                        value={autoForm.designsCount}
                        onChange={(e) => setAutoForm({ ...autoForm, designsCount: Number(e.target.value) })}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-black"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">إجمالي الريلزات</label>
                      <input
                        type="number"
                        min="0"
                        value={autoForm.reelsCount}
                        onChange={(e) => setAutoForm({ ...autoForm, reelsCount: Number(e.target.value) })}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-black"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">حملات الإعلانات</label>
                      <input
                        type="number"
                        min="0"
                        value={autoForm.adsCount}
                        onChange={(e) => setAutoForm({ ...autoForm, adsCount: Number(e.target.value) })}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-black"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">تاريخ البداية</label>
                      <input
                        type="date"
                        value={autoForm.startDate}
                        onChange={(e) => setAutoForm({ ...autoForm, startDate: e.target.value })}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">تاريخ النهاية</label>
                      <input
                        type="date"
                        value={autoForm.endDate}
                        onChange={(e) => setAutoForm({ ...autoForm, endDate: e.target.value })}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">ملاحظات إضافية عن الباقة والاشتراك</label>
                    <textarea
                      rows={3}
                      value={autoForm.userNotes}
                      onChange={(e) => setAutoForm({ ...autoForm, userNotes: e.target.value })}
                      placeholder="متطلبات خاصة، منصات مستهدفة، شروط العميل..."
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 resize-none"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsEditPackageModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingPackage}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black cursor-pointer shadow-md disabled:opacity-50"
                    >
                      {isSubmittingPackage ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

      {/* ========================================================
          MODAL 3: RESCHEDULE SINGLE ITEM (ADMIN ONLY)
          ======================================================== */}
      <Portal>
        <AnimatePresence>
          {effectiveIsAdmin && rescheduleItem && (
            <div className="fixed inset-0 z-[750] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden text-slate-900 p-6 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-amber-100 text-amber-900 rounded-xl font-bold">
                      <CalendarDays className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-900">تعديل موعد النشر وإعادة الجدولة</h3>
                      <p className="text-[11px] text-slate-400">
                        مهمة #{rescheduleItem.serialNumber} • {rescheduleItem.contentType}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setRescheduleItem(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">عنوان المهمة</label>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800">
                      {rescheduleItem.title}
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">اختر الموعد وتاريخ النشر الجديد</label>
                    <input
                      type="date"
                      value={newDateInput}
                      onChange={(e) => setNewDateInput(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  {newDateInput && new Date(newDateInput).getDay() === 5 && (
                    <div className="p-2.5 bg-rose-50 rounded-xl border border-rose-200 text-rose-800 text-[11px] font-bold">
                      ⚠️ تنبيه: التاريخ المحدد يوافق يوم «الجمعة»، وهو يوم عطلة أسبوعية رسمية للمنظومة. يُفضل اختيار يوم عمل آخر لضمان تفاعل أفضل.
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRescheduleItem(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteReschedule}
                    disabled={isRescheduling || !newDateInput}
                    className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shadow-md disabled:opacity-50"
                  >
                    {isRescheduling ? 'جاري الحفظ...' : 'تأكيد الموعد الجديد'}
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
