import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Award,
  Calendar,
  Clock,
  Star,
  Search,
  Filter,
  CheckCircle2,
  Trash2,
  Edit3,
  Eye,
  Plus,
  FileText,
  Printer,
  LayoutGrid,
  List,
  GitCommit,
  TrendingUp,
  User,
  Briefcase,
  Check,
  X,
  ChevronDown,
  Sparkles,
  ArrowUpDown,
  RotateCcw,
  Download
} from 'lucide-react';
import { useUi } from '@client/context/UiContext';
import {
  hrService,
  MonthlyMatrixEmployeeRow,
  AchievementRecord
} from '@client/services/hrService';
import { Portal } from '@client/components/Portal';
import { exportDailyAchievementsPdf } from '@client/lib/pdfReportGenerator';

interface DailyAchievementsLogProps {
  selectedYear: number;
  selectedMonth: number;
  monthName: string;
  employees: MonthlyMatrixEmployeeRow[];
  todayStr: string;
  onRefresh: (showSpinner?: boolean) => void;
  onOpenEmployeeDetail?: (employeeId: string, tab: 'profile' | 'payroll' | 'attendance' | 'achievements') => void;
}

interface FlattenedAchievement {
  achievement: AchievementRecord;
  employee: MonthlyMatrixEmployeeRow;
}

export const DailyAchievementsLog: React.FC<DailyAchievementsLogProps> = ({
  selectedYear,
  selectedMonth,
  monthName,
  employees,
  todayStr,
  onRefresh,
  onOpenEmployeeDetail,
}) => {
  const { toast, showToast = toast } = useUi();

  // View Mode: 'cards' | 'table' | 'timeline'
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'timeline'>('cards');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('ALL');
  const [selectedEfficiency, setSelectedEfficiency] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('ALL');
  // Order: Default to newest first (الأحدث فالأقدم فالأقدم)
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'rating_desc' | 'rating_asc' | 'name_asc'>('date_desc');

  // Modals
  const [detailModalItem, setDetailModalItem] = useState<FlattenedAchievement | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalItem, setEditModalItem] = useState<FlattenedAchievement | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Form State for Add / Edit (Only Description - No Title input requested by user)
  const [formEmployeeId, setFormEmployeeId] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(todayStr);
  const [formDesc, setFormDesc] = useState('');
  const [formEfficiency, setFormEfficiency] = useState<'EXCELLENT' | 'VERY_GOOD' | 'GOOD' | 'ACCEPTABLE' | 'NEEDS_IMPROVEMENT'>('EXCELLENT');
  const [formRating, setFormRating] = useState<number>(5);
  const [formStatus, setFormStatus] = useState<'COMPLETED' | 'IN_PROGRESS' | 'REVIEWED'>('COMPLETED');
  const [formManagerNotes, setFormManagerNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Flatten all achievements across all employees for the active month
  const allRawAchievements = useMemo(() => {
    const list: FlattenedAchievement[] = [];
    employees.forEach(emp => {
      Object.values(emp.achievements || {}).forEach((achList: AchievementRecord[]) => {
        if (Array.isArray(achList)) {
          achList.forEach(ach => {
            list.push({
              achievement: ach,
              employee: emp,
            });
          });
        }
      });
    });
    return list;
  }, [employees]);

  // Yesterday date string
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  // Filtered and Sorted achievements (Strictly Newest First by default)
  const filteredAchievements = useMemo(() => {
    let result = allRawAchievements.filter(item => {
      // Employee filter
      if (selectedEmployeeId !== 'ALL' && item.employee.id !== selectedEmployeeId) {
        return false;
      }

      // Efficiency filter
      if (selectedEfficiency !== 'ALL' && item.achievement.efficiency !== selectedEfficiency) {
        return false;
      }

      // Status filter
      if (selectedStatus !== 'ALL' && item.achievement.status !== selectedStatus) {
        return false;
      }

      // Day filter
      if (selectedDayFilter === 'TODAY') {
        if (item.achievement.dateString !== todayStr) return false;
      } else if (selectedDayFilter === 'YESTERDAY') {
        if (item.achievement.dateString !== yesterdayStr) return false;
      } else if (selectedDayFilter !== 'ALL') {
        if (item.achievement.dateString !== selectedDayFilter) return false;
      }

      // Search query (description, employee name, job title)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const descMatch = (item.achievement.description || '').toLowerCase().includes(q);
        const titleMatch = (item.achievement.title || '').toLowerCase().includes(q);
        const nameMatch = item.employee.fullName.toLowerCase().includes(q);
        const jobMatch = (item.employee.jobTitle || '').toLowerCase().includes(q);
        if (!descMatch && !titleMatch && !nameMatch && !jobMatch) {
          return false;
        }
      }

      return true;
    });

    // Sorting (الأحدث فالأقدم فالأقدم default)
    result.sort((a, b) => {
      if (sortBy === 'date_desc') {
        return new Date(b.achievement.dateString).getTime() - new Date(a.achievement.dateString).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.achievement.dateString).getTime() - new Date(b.achievement.dateString).getTime();
      }
      if (sortBy === 'rating_desc') {
        return (b.achievement.rating || 5) - (a.achievement.rating || 5);
      }
      if (sortBy === 'rating_asc') {
        return (a.achievement.rating || 5) - (b.achievement.rating || 5);
      }
      if (sortBy === 'name_asc') {
        return a.employee.fullName.localeCompare(b.employee.fullName, 'ar');
      }
      return 0;
    });

    return result;
  }, [allRawAchievements, selectedEmployeeId, selectedEfficiency, selectedStatus, selectedDayFilter, searchQuery, sortBy, todayStr, yesterdayStr]);

  // Overall statistics for the summary strip
  const stats = useMemo(() => {
    const total = allRawAchievements.length;
    const completed = allRawAchievements.filter(a => a.achievement.status === 'COMPLETED').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 100;

    const totalRatings = allRawAchievements.reduce((acc, curr) => acc + (curr.achievement.rating || 5), 0);
    const avgRating = total > 0 ? (totalRatings / total).toFixed(1) : '5.0';

    const activeEmployeesSet = new Set(allRawAchievements.map(a => a.employee.id));
    const activeStaffCount = activeEmployeesSet.size;

    return {
      total,
      completed,
      completionRate,
      avgRating,
      activeStaffCount,
      totalStaff: employees.length,
    };
  }, [allRawAchievements, employees]);

  // Group achievements by date for Timeline view
  const groupedByDate = useMemo(() => {
    const groups: Record<string, FlattenedAchievement[]> = {};
    filteredAchievements.forEach(item => {
      const d = item.achievement.dateString;
      if (!groups[d]) groups[d] = [];
      groups[d].push(item);
    });
    return groups;
  }, [filteredAchievements]);

  // Format efficiency badge text & classes
  const getEfficiencyInfo = (eff: string) => {
    switch (eff) {
      case 'EXCELLENT':
        return { label: 'ممتاز (استثنائي)', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
      case 'VERY_GOOD':
        return { label: 'جيد جداً (فوق المستهدف)', bg: 'bg-sky-50 text-sky-800 border-sky-200' };
      case 'GOOD':
        return { label: 'جيد (حسب المطلوب)', bg: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'ACCEPTABLE':
        return { label: 'مقبول', bg: 'bg-slate-100 text-slate-700 border-slate-200' };
      default:
        return { label: 'يحتاج متابعة وتطوير', bg: 'bg-rose-50 text-rose-800 border-rose-200' };
    }
  };

  // Open Create Modal (Only Description is asked)
  const handleOpenCreateModal = (empId?: string, date?: string) => {
    setFormEmployeeId(empId || employees[0]?.id || '');
    setFormDate(date || todayStr);
    setFormDesc('');
    setFormEfficiency('EXCELLENT');
    setFormRating(5);
    setFormStatus('COMPLETED');
    setFormManagerNotes('');
    setCreateModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (item: FlattenedAchievement) => {
    setEditModalItem(item);
    setFormEmployeeId(item.employee.id);
    setFormDate(item.achievement.dateString || todayStr);
    setFormDesc(item.achievement.description || item.achievement.title || '');
    setFormEfficiency(item.achievement.efficiency || 'EXCELLENT');
    setFormRating(item.achievement.rating || 5);
    setFormStatus(item.achievement.status || 'COMPLETED');
    setFormManagerNotes(item.achievement.managerNotes || '');
  };

  // Submit Create or Update (Deriving Title cleanly from Description)
  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEmployeeId || !formDesc.trim()) {
      showToast('يرجى تحديد الموظف وكتابة وصف وتفاصيل المهام المنجزة', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const derivedTitle = formDesc.trim().split('\n')[0].slice(0, 80);
      const payload = {
        dateString: formDate,
        title: derivedTitle,
        description: formDesc.trim(),
        efficiency: formEfficiency,
        rating: formRating,
        status: formStatus,
        managerNotes: formManagerNotes.trim() || undefined,
      };

      if (editModalItem) {
        await hrService.updateAchievement(editModalItem.achievement.id, payload);
        showToast('تم تحديث سجل الإنجاز بنجاح!', 'success');
        setEditModalItem(null);
      } else {
        await hrService.createAchievement(formEmployeeId, payload);
        showToast('تم توثيق الإنجاز اليومي بنجاح!', 'success');
        setCreateModalOpen(false);
      }

      onRefresh(false);
    } catch (err: any) {
      showToast(err.message || 'حدث خطأ أثناء حفظ الإنجاز', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Achievement
  const handleDeleteAchievement = async (achievementId: string) => {
    try {
      setIsDeleting(true);
      await hrService.deleteAchievement(achievementId);
      showToast('تم حذف الإنجاز بنجاح من السجل', 'success');
      setDeleteConfirmId(null);
      if (detailModalItem?.achievement.id === achievementId) {
        setDetailModalItem(null);
      }
      onRefresh(false);
    } catch (err: any) {
      showToast('فشل في حذف الإنجاز: ' + (err.message || 'خطأ غير متوقع'), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Export filtered achievements to PDF (High Resolution Report)
  const handleExportPdf = async () => {
    if (filteredAchievements.length === 0) {
      showToast('لا توجد سجلات إنجاز لتصديرها وفق الفلاتر الحالية', 'error');
      return;
    }

    try {
      setIsExportingPdf(true);
      showToast('جاري إنشاء وتحميل تقرير PDF المعتمد...', 'info');

      await exportDailyAchievementsPdf({
        monthName,
        year: selectedYear,
        items: filteredAchievements.map(f => ({
          employeeName: f.employee.fullName,
          jobTitle: f.employee.jobTitle,
          department: f.employee.department || 'عام',
          dateString: f.achievement.dateString,
          description: f.achievement.description || f.achievement.title,
          efficiency: f.achievement.efficiency,
          rating: f.achievement.rating || 5,
          status: f.achievement.status,
          managerNotes: f.achievement.managerNotes,
        })),
        stats,
      });

      showToast('تم تصدير ملف PDF بنجاح وحفظه في جهازك!', 'success');
    } catch (err: any) {
      showToast('تعذر تصدير ملف PDF: ' + (err.message || 'خطأ غير متوقع'), 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedEmployeeId('ALL');
    setSelectedEfficiency('ALL');
    setSelectedStatus('ALL');
    setSelectedDayFilter('ALL');
    setSortBy('date_desc');
  };

  const isFilteringActive = searchQuery.trim() !== '' || selectedEmployeeId !== 'ALL' || selectedEfficiency !== 'ALL' || selectedStatus !== 'ALL' || selectedDayFilter !== 'ALL';

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-6">
      {/* 1. Executive Section Header & Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-xs shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                سجل الإنجاز اليومي ومتابعة الأداء للكادر الوظيفي
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300">
                {monthName} {selectedYear}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              منظومة إدارية متكاملة لتوثيق ومتابعة تفاصيل المهام المنجزة يومياً وقياس كفاءة الفريق (مرتبة من الأحدث للأقدم)
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Export to PDF Button */}
          <button
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs disabled:opacity-50"
            title="تصدير كشف الإنجازات إلى ملف PDF أنيق ومنظم"
          >
            <FileText className="w-4 h-4 text-amber-400" />
            <span>{isExportingPdf ? 'جاري تجهيز PDF...' : 'تصدير ملف PDF'}</span>
          </button>

          {/* Print */}
          <button
            onClick={() => window.print()}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition-colors cursor-pointer border border-slate-200"
            title="طباعة السجل"
          >
            <Printer className="w-4 h-4" />
          </button>

          {/* New Achievement Button */}
          <button
            onClick={() => handleOpenCreateModal()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all shadow-xs hover:shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة إنجاز جديد</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Metric Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {/* Total Achievements */}
        <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block">إجمالي المهام المنجزة</span>
            <span className="text-2xl font-black text-slate-900 font-mono tabular-nums">
              {stats.total}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              موثقة لشهر {monthName}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
            <Award className="w-5 h-5" />
          </div>
        </div>

        {/* Completion Rate */}
        <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block">نسبة الإنجاز المكتمل</span>
            <span className="text-2xl font-black text-emerald-700 font-mono tabular-nums">
              {stats.completionRate}%
            </span>
            <span className="text-[10px] text-emerald-600 block mt-0.5">
              {stats.completed} مهمة مكتملة بالكامل
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Average Performance Rating */}
        <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block">متوسط كفاءة الأداء</span>
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                {stats.avgRating}
              </span>
              <span className="text-xs font-bold text-slate-400">/ 5.0</span>
            </div>
            <div className="flex items-center text-amber-500 text-xs mt-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={`kpi-star-${i}`}>★</span>
              ))}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center font-bold border border-amber-200">
            <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
          </div>
        </div>

        {/* Active Contributing Staff */}
        <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block">الكوادر المساهمة</span>
            <div className="flex items-center gap-1">
              <span className="text-2xl font-black text-slate-900 font-mono tabular-nums">
                {stats.activeStaffCount}
              </span>
              <span className="text-xs font-bold text-slate-400">من {stats.totalStaff}</span>
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              سجلوا إنجازات هذا الشهر
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-900 flex items-center justify-center font-bold">
            <User className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. Filter & Search Bar + View Switcher */}
      <div className="bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200/90 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في وصف المهام، أسماء الموظفين، أو المسمى..."
            className="w-full text-xs font-medium pl-3 pr-9 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-2xs"
            style={{ color: '#0f172a' }}
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Employee Filter */}
          <select
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-2xs cursor-pointer"
            style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
          >
            <option value="ALL" className="text-slate-900 bg-white">كافة الموظفين ({employees.length})</option>
            {employees.map(emp => (
              <option key={`opt-emp-${emp.id}`} value={emp.id} className="text-slate-900 bg-white">{emp.fullName}</option>
            ))}
          </select>

          {/* Day / Date Filter */}
          <select
            value={selectedDayFilter}
            onChange={(e) => setSelectedDayFilter(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-2xs cursor-pointer"
            style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
          >
            <option value="ALL" className="text-slate-900 bg-white">كافة أيام الشهر</option>
            <option value="TODAY" className="text-slate-900 bg-white">إنجازات اليوم فقط</option>
            <option value="YESTERDAY" className="text-slate-900 bg-white">إنجازات الأمس</option>
          </select>

          {/* Efficiency Filter */}
          <select
            value={selectedEfficiency}
            onChange={(e) => setSelectedEfficiency(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-2xs cursor-pointer"
            style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
          >
            <option value="ALL" className="text-slate-900 bg-white">كافة مستويات الكفاءة</option>
            <option value="EXCELLENT" className="text-slate-900 bg-white">ممتاز</option>
            <option value="VERY_GOOD" className="text-slate-900 bg-white">جيد جداً</option>
            <option value="GOOD" className="text-slate-900 bg-white">جيد</option>
            <option value="ACCEPTABLE" className="text-slate-900 bg-white">مقبول</option>
            <option value="NEEDS_IMPROVEMENT" className="text-slate-900 bg-white">يحتاج متابعة</option>
          </select>

          {/* Sort By (Newest First by Default) */}
          <select
            value={sortBy}
            onChange={(e: any) => setSortBy(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-2xs cursor-pointer"
            style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
          >
            <option value="date_desc" className="text-slate-900 bg-white">الأحدث فالأقدم فالأقدم</option>
            <option value="date_asc" className="text-slate-900 bg-white">الأقدم تاريخاً</option>
            <option value="rating_desc" className="text-slate-900 bg-white">الأعلى تقييماً (نجوم)</option>
            <option value="rating_asc" className="text-slate-900 bg-white">الأقل تقييماً</option>
            <option value="name_asc" className="text-slate-900 bg-white">اسم الموظف (أ - ي)</option>
          </select>

          {/* Reset Filters Button */}
          {isFilteringActive && (
            <button
              onClick={handleResetFilters}
              title="إعادة تعيين الفلاتر"
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer border border-rose-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تفريغ الفلاتر</span>
            </button>
          )}

          {/* View Mode Switcher */}
          <div className="flex items-center bg-slate-200/80 p-1 rounded-xl border border-slate-300">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="عرض البطاقات المصقولة"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">بطاقات</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="عرض الجدول التنفيذي"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">جدول</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                viewMode === 'timeline'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="عرض التسلسل الزمني اليومي"
            >
              <GitCommit className="w-4 h-4" />
              <span className="hidden sm:inline">تسلسل زمني</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Active Filter Notice (if any) */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>
          عرض <strong className="text-slate-900 font-mono tabular-nums">{filteredAchievements.length}</strong> من أصل <strong className="text-slate-900 font-mono tabular-nums">{allRawAchievements.length}</strong> مهمة موثقة
        </span>
        {isFilteringActive && (
          <span className="text-amber-700 font-bold bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200">
            يتم تطبيق فلاتر تصفية مخصصة
          </span>
        )}
      </div>

      {/* 5. Main Content Area */}
      {filteredAchievements.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50 space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-2xs">
            <Award className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-black text-slate-800">
              {allRawAchievements.length === 0
                ? `لم يتم تسجيل إنجازات لشهر ${monthName} ${selectedYear} بعد`
                : 'لا توجد نتائج تطابق شروط البحث والفلاتر'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {allRawAchievements.length === 0
                ? 'ابدأ بتوثيق مهام وأداء الموظفين اليومية لمتابعة الإنتاجية وتقييم كفاءة الفريق'
                : 'جرب تغيير شروط البحث أو اضغط على تفريغ الفلاتر لإظهار كافة الإنجازات'}
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-3">
            {isFilteringActive && (
              <button
                onClick={handleResetFilters}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
              >
                تفريغ الفلاتر
              </button>
            )}
            <button
              onClick={() => handleOpenCreateModal()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة إنجاز جديد الآن</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* VIEW 1: EXECUTIVE STRUCTURED CARDS VIEW */}
          {viewMode === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredAchievements.map((item, idx) => {
                const { achievement, employee } = item;
                const effInfo = getEfficiencyInfo(achievement.efficiency);
                const taskText = achievement.description || achievement.title;

                return (
                  <div
                    key={`ach-card-${achievement.id || idx}`}
                    className="flex flex-col justify-between bg-white rounded-2xl border border-slate-200 hover:border-amber-400 hover:shadow-md transition-all duration-200 overflow-hidden group"
                  >
                    {/* Top Identity & Date Row */}
                    <div className="p-4 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-950 font-black text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          {employee.fullName.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onOpenEmployeeDetail?.(employee.id, 'profile')}
                            className="font-black text-xs text-slate-900 hover:text-amber-600 transition-colors truncate block text-right cursor-pointer"
                            title={employee.fullName}
                          >
                            {employee.fullName}
                          </button>
                          <span className="text-[10px] text-slate-500 block truncate">
                            {employee.jobTitle} • {employee.department || 'عام'}
                          </span>
                        </div>
                      </div>

                      {/* Date Badge */}
                      <div className="text-right shrink-0">
                        <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-800 font-mono text-[11px] font-bold shadow-2xs block">
                          {new Date(achievement.dateString).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' })}
                        </span>
                        {achievement.dateString === todayStr && (
                          <span className="text-[9px] font-bold text-amber-600 block text-center mt-0.5">
                            اليوم
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Card Body: Only Task Description (No redundant separate title) */}
                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2.5">
                        {/* Rating and Efficiency Strip */}
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${effInfo.bg}`}>
                            {effInfo.label}
                          </span>
                          <div className="flex items-center text-amber-500 text-xs">
                            {Array.from({ length: 5 }).map((_, s) => (
                              <span key={`star-${s}`} className={s < (achievement.rating || 5) ? 'text-amber-500' : 'text-slate-200'}>
                                ★
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Task Description as prominent main content */}
                        <p
                          onClick={() => setDetailModalItem(item)}
                          className="text-xs font-semibold text-slate-800 group-hover:text-amber-900 transition-colors cursor-pointer line-clamp-3 leading-relaxed"
                          title="اضغط لعرض تفاصيل المهمة كاملة"
                        >
                          {taskText}
                        </p>

                        {/* Manager Notes (if any) */}
                        {achievement.managerNotes && (
                          <div className="text-[11px] bg-amber-50/80 text-amber-900 p-2.5 rounded-xl border border-amber-200/60 mt-1">
                            <span className="font-bold block mb-0.5">ملاحظات الإدارة:</span>
                            <span className="line-clamp-2">{achievement.managerNotes}</span>
                          </div>
                        )}
                      </div>

                      {/* Bottom Status & Quick Action Buttons */}
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 mt-auto">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          achievement.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : achievement.status === 'REVIEWED'
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}>
                          {achievement.status === 'COMPLETED' ? 'مكتمل بالكامل' : achievement.status === 'REVIEWED' ? 'معتمد' : 'قيد المتابعة'}
                        </span>

                        <div className="flex items-center gap-1">
                          {/* View details */}
                          <button
                            type="button"
                            onClick={() => setDetailModalItem(item)}
                            title="عرض تفاصيل الإنجاز كاملة"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            title="تعديل الإنجاز"
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(achievement.id)}
                            title="حذف الإنجاز"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* VIEW 2: EXECUTIVE HIGH-DENSITY TABLE VIEW */}
          {viewMode === 'table' && (
            <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">التاريخ</th>
                      <th className="py-3 px-4">الموظف والقسم</th>
                      <th className="py-3 px-4">وصف وتفاصيل المهام المنجزة</th>
                      <th className="py-3 px-4 text-center">مستوى الكفاءة</th>
                      <th className="py-3 px-4 text-center">التقييم</th>
                      <th className="py-3 px-4 text-center">الحالة</th>
                      <th className="py-3 px-4 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAchievements.map((item, idx) => {
                      const { achievement, employee } = item;
                      const effInfo = getEfficiencyInfo(achievement.efficiency);
                      const taskText = achievement.description || achievement.title;

                      return (
                        <tr
                          key={`ach-row-${achievement.id || idx}`}
                          className="hover:bg-slate-50/80 transition-colors group"
                        >
                          {/* Date */}
                          <td className="py-3 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                            <span>{achievement.dateString}</span>
                            {achievement.dateString === todayStr && (
                              <span className="mr-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-sans">
                                اليوم
                              </span>
                            )}
                          </td>

                          {/* Employee */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-950 font-black text-xs flex items-center justify-center shrink-0">
                                {employee.fullName.charAt(0)}
                              </div>
                              <div className="min-w-0 max-w-[150px]">
                                <span className="font-bold text-slate-900 block truncate">
                                  {employee.fullName}
                                </span>
                                <span className="text-[10px] text-slate-400 block truncate">
                                  {employee.jobTitle} • {employee.department || 'عام'}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Task Description */}
                          <td className="py-3 px-4 text-slate-800 max-w-[340px]">
                            <button
                              type="button"
                              onClick={() => setDetailModalItem(item)}
                              className="text-right hover:text-amber-700 transition-colors truncate block w-full cursor-pointer font-medium"
                              title={taskText}
                            >
                              {taskText}
                            </button>
                            {achievement.managerNotes && (
                              <span className="text-[10px] text-amber-700 block truncate mt-0.5">
                                ملاحظة إدارة: {achievement.managerNotes}
                              </span>
                            )}
                          </td>

                          {/* Efficiency */}
                          <td className="py-3 px-4 whitespace-nowrap text-center">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${effInfo.bg}`}>
                              {effInfo.label}
                            </span>
                          </td>

                          {/* Rating */}
                          <td className="py-3 px-4 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center text-amber-500">
                              {Array.from({ length: 5 }).map((_, s) => (
                                <span key={`star-tbl-${s}`} className={s < (achievement.rating || 5) ? 'text-amber-500' : 'text-slate-200'}>
                                  ★
                                </span>
                              ))}
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4 whitespace-nowrap text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              achievement.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : achievement.status === 'REVIEWED'
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}>
                              {achievement.status === 'COMPLETED' ? 'مكتمل' : achievement.status === 'REVIEWED' ? 'معتمد' : 'قيد المراجعة'}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetailModalItem(item)}
                                title="عرض التفاصيل"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(item)}
                                title="تعديل"
                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(achievement.id)}
                                title="حذف"
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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

          {/* VIEW 3: DAILY TIMELINE VIEW (Grouped Chronologically) */}
          {viewMode === 'timeline' && (
            <div className="space-y-6">
              {Object.keys(groupedByDate)
                .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
                .map((dateStr) => {
                  const dayItems = groupedByDate[dateStr];
                  const isDayToday = dateStr === todayStr;
                  const isDayYesterday = dateStr === yesterdayStr;
                  const dObj = new Date(dateStr);
                  const dayName = dObj.toLocaleDateString('ar-SA', { weekday: 'long' });
                  const formattedDate = dObj.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric' });

                  return (
                    <div key={`timeline-date-${dateStr}`} className="space-y-3">
                      {/* Date Header */}
                      <div className="flex items-center gap-3">
                        <div className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-black shadow-2xs ${
                          isDayToday
                            ? 'bg-amber-400 text-slate-950 border-amber-500'
                            : 'bg-slate-100 text-slate-800 border-slate-200'
                        }`}>
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{dayName}، {formattedDate}</span>
                          {isDayToday && <span className="bg-slate-950 text-amber-300 px-1.5 py-0.2 rounded text-[10px]">اليوم</span>}
                          {isDayYesterday && <span className="bg-slate-200 text-slate-800 px-1.5 py-0.2 rounded text-[10px]">الأمس</span>}
                        </div>
                        <div className="h-[1px] flex-1 bg-slate-200" />
                        <span className="text-xs font-bold text-slate-400">
                          {dayItems.length} {dayItems.length === 1 ? 'مهمة منجزة' : 'مهام منجزة'}
                        </span>
                      </div>

                      {/* Items for this date */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pr-3 border-r-2 border-slate-200">
                        {dayItems.map((item, iIdx) => {
                          const { achievement, employee } = item;
                          const effInfo = getEfficiencyInfo(achievement.efficiency);
                          const taskText = achievement.description || achievement.title;

                          return (
                            <div
                              key={`timeline-card-${achievement.id || iIdx}`}
                              className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-amber-400 hover:shadow-xs transition-all space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-950 font-bold text-xs flex items-center justify-center">
                                    {employee.fullName.charAt(0)}
                                  </div>
                                  <div>
                                    <span className="font-black text-xs text-slate-900 block leading-tight">
                                      {employee.fullName}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      {employee.jobTitle}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${effInfo.bg}`}>
                                    {effInfo.label}
                                  </span>
                                  <div className="flex items-center text-amber-500 text-xs">
                                    {Array.from({ length: 5 }).map((_, s) => (
                                      <span key={`star-tl-${s}`} className={s < (achievement.rating || 5) ? 'text-amber-500' : 'text-slate-200'}>
                                        ★
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              <div>
                                <p
                                  onClick={() => setDetailModalItem(item)}
                                  className="text-xs font-semibold text-slate-800 hover:text-amber-700 transition-colors cursor-pointer line-clamp-2 leading-relaxed"
                                >
                                  {taskText}
                                </p>
                              </div>

                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                                <span className="font-bold text-emerald-700">
                                  {achievement.status === 'COMPLETED' ? 'مكتمل' : 'قيد المراجعة'}
                                </span>

                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => setDetailModalItem(item)}
                                    className="p-1 rounded text-slate-500 hover:text-slate-900 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleOpenEditModal(item)}
                                    className="p-1 rounded text-amber-600 hover:text-amber-800 cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setDeleteConfirmId(achievement.id)}
                                    className="p-1 rounded text-rose-500 hover:text-rose-700 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </>
      )}

      {/* 6. Detail Preview Modal (Shows Description Directly) */}
      <Portal>
        <AnimatePresence>
          {detailModalItem && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
                onClick={() => setDetailModalItem(null)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                className="relative z-10 w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden p-6 space-y-4"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-xs">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900">
                        تفاصيل سجل الإنجاز اليومي
                      </h3>
                      <p className="text-xs text-slate-400">
                        تاريخ: {detailModalItem.achievement.dateString}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setDetailModalItem(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Employee Card */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-950 font-black text-sm flex items-center justify-center">
                      {detailModalItem.employee.fullName.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-slate-900">
                        {detailModalItem.employee.fullName}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {detailModalItem.employee.jobTitle} • قسم: {detailModalItem.employee.department}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const empId = detailModalItem.employee.id;
                      setDetailModalItem(null);
                      onOpenEmployeeDetail?.(empId, 'achievements');
                    }}
                    className="text-xs font-bold text-amber-700 hover:text-amber-800 underline cursor-pointer"
                  >
                    عرض الملف
                  </button>
                </div>

                {/* Main Content: Description */}
                <div className="space-y-3 text-xs">
                  {/* Rating & Efficiency */}
                  <div className="grid grid-cols-2 gap-3 bg-amber-50/50 p-3 rounded-xl border border-amber-200/70">
                    <div>
                      <span className="font-bold text-slate-500 block mb-1">مستوى الكفاءة:</span>
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold border inline-block ${getEfficiencyInfo(detailModalItem.achievement.efficiency).bg}`}>
                        {getEfficiencyInfo(detailModalItem.achievement.efficiency).label}
                      </span>
                    </div>

                    <div>
                      <span className="font-bold text-slate-500 block mb-1">التقييم:</span>
                      <div className="flex items-center gap-1 text-amber-500 text-sm">
                        {Array.from({ length: 5 }).map((_, s) => (
                          <span key={`detail-star-${s}`} className={s < (detailModalItem.achievement.rating || 5) ? 'text-amber-500' : 'text-slate-200'}>
                            ★
                          </span>
                        ))}
                        <span className="text-slate-700 font-bold text-xs mr-1">
                          ({detailModalItem.achievement.rating || 5}/5)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="font-bold text-slate-500 block mb-1">وصف وتفاصيل المهام المنجزة:</span>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 whitespace-pre-wrap leading-relaxed text-xs max-h-56 overflow-y-auto font-medium font-sans">
                      {detailModalItem.achievement.description || detailModalItem.achievement.title}
                    </div>
                  </div>

                  {detailModalItem.achievement.managerNotes && (
                    <div>
                      <span className="font-bold text-slate-500 block mb-1">توجيهات وملاحظات الإدارة:</span>
                      <div className="p-3 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/80 leading-relaxed text-xs">
                        {detailModalItem.achievement.managerNotes}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const itm = detailModalItem;
                        setDetailModalItem(null);
                        handleOpenEditModal(itm);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل الإنجاز</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const id = detailModalItem.achievement.id;
                        setDetailModalItem(null);
                        setDeleteConfirmId(id);
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailModalItem(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

      {/* 7. Create or Edit Achievement Modal (Only Description - No Title Field) */}
      <Portal>
        <AnimatePresence>
          {(createModalOpen || editModalItem) && (
            <div className="fixed inset-0 z-[750] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
                onClick={() => {
                  setCreateModalOpen(false);
                  setEditModalItem(null);
                }}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="relative z-10 w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden p-6 space-y-4 my-6"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-xs">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900">
                        {editModalItem ? 'تعديل سجل الإنجاز اليومي' : 'توثيق إنجاز ومهمة يومية جديدة'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        متابعة دقيقة لمخرجات العمل اليومي وتقييم الأداء
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setCreateModalOpen(false);
                      setEditModalItem(null);
                    }}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveAchievement} className="space-y-3.5 text-xs">
                  {/* Select Employee */}
                  <div>
                    <label className="font-bold text-slate-800 block mb-1">
                      الموظف المعني <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formEmployeeId}
                      onChange={(e) => setFormEmployeeId(e.target.value)}
                      disabled={Boolean(editModalItem)}
                      className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:bg-slate-100"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    >
                      {employees.map(emp => (
                        <option key={`sel-emp-modal-${emp.id}`} value={emp.id} className="text-slate-900 bg-white" style={{ color: '#0f172a', backgroundColor: '#ffffff' }}>
                          {emp.fullName} ({emp.jobTitle}) - {emp.department}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Date */}
                  <div>
                    <label className="font-bold text-slate-800 block mb-1">
                      تاريخ يوم الإنجاز <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 font-bold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  {/* Only Task Description (No Title Field) */}
                  <div>
                    <label className="font-bold text-slate-800 block mb-1">
                      وصف وتفاصيل المهام المنجزة <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      placeholder="اكتب هنا تفاصيل ووصف ما تم إنجازه وعمله من مهام خلال اليوم..."
                      className="w-full text-xs p-3 rounded-xl border border-slate-300 font-sans focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none text-slate-900 bg-white"
                      style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                    />
                  </div>

                  {/* Efficiency and Rating */}
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">مستوى الكفاءة</label>
                      <select
                        value={formEfficiency}
                        onChange={(e: any) => setFormEfficiency(e.target.value)}
                        className="w-full text-xs font-bold p-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      >
                        <option value="EXCELLENT" className="text-slate-900 bg-white">ممتاز (إنتاجية استثنائية)</option>
                        <option value="VERY_GOOD" className="text-slate-900 bg-white">جيد جداً (فوق المستهدف)</option>
                        <option value="GOOD" className="text-slate-900 bg-white">جيد (حسب المطلوب)</option>
                        <option value="ACCEPTABLE" className="text-slate-900 bg-white">مقبول</option>
                        <option value="NEEDS_IMPROVEMENT" className="text-slate-900 bg-white">يحتاج متابعة وتطوير</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-800 block mb-1">التقييم بالنجوم (1 إلى 5)</label>
                      <div className="flex items-center gap-1 py-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={`star-btn-${star}`}
                            onClick={() => setFormRating(star)}
                            className="p-1 cursor-pointer hover:scale-110 transition-transform"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                star <= formRating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="text-xs font-bold text-slate-900 mr-2 font-mono">
                          {formRating}/5
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status & Manager Notes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">حالة المهمة</label>
                      <select
                        value={formStatus}
                        onChange={(e: any) => setFormStatus(e.target.value)}
                        className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      >
                        <option value="COMPLETED" className="text-slate-900 bg-white">مكتمل بالكامل (Completed)</option>
                        <option value="REVIEWED" className="text-slate-900 bg-white">تمت المراجعة والاعتماد (Reviewed)</option>
                        <option value="IN_PROGRESS" className="text-slate-900 bg-white">قيد المتابعة والاستكمال (In Progress)</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-800 block mb-1">ملاحظات وتوجيهات الإدارة</label>
                      <input
                        type="text"
                        value={formManagerNotes}
                        onChange={(e) => setFormManagerNotes(e.target.value)}
                        placeholder="إشادة أو توجيه إداري..."
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                        style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setCreateModalOpen(false);
                        setEditModalItem(null);
                      }}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      إلغاء
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting || !formDesc.trim()}
                      className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shadow-md disabled:opacity-50"
                    >
                      {isSubmitting ? 'جاري الحفظ...' : editModalItem ? 'تحديث الإنجاز' : 'حفظ الإنجاز اليومي'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

      {/* 8. Delete Confirmation Modal */}
      <Portal>
        <AnimatePresence>
          {deleteConfirmId && (
            <div className="fixed inset-0 z-[800] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
                onClick={() => setDeleteConfirmId(null)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative z-10 w-full max-w-sm bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 text-center space-y-4"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                  <Trash2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    تأكيد حذف سجل الإنجاز
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    هل أنت متأكد من رغبتك في حذف هذا الإنجاز نهائياً؟ لا يمكن التراجع عن هذه الخطوة.
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmId(null)}
                    disabled={isDeleting}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    إلغاء
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteAchievement(deleteConfirmId)}
                    disabled={isDeleting}
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer shadow-md disabled:opacity-50"
                  >
                    {isDeleting ? 'جاري الحذف...' : 'نعم، حذف الإنجاز'}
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
