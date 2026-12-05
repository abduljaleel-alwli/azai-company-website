import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, User, Calendar, DollarSign, Clock, CheckCircle2, XCircle, 
  Award, FileText, Plus, Edit3, Trash2, Printer, ChevronRight, 
  ChevronLeft, Building2, Phone, CreditCard, Sparkles, AlertCircle,
  TrendingUp, Star, Check, ShieldCheck, RefreshCw, Eye
} from 'lucide-react';
import { 
  EmployeeRecord, PaymentRecord, AttendanceMonthData, 
  AchievementRecord, hrService 
} from '@client/services/hrService';
import { formatCurrency } from '@client/utils/priceUtils';
import { useUi } from '@client/context/UiContext';
import { PaymentFormModal } from './PaymentFormModal';
import { PaymentReceiptModal } from './PaymentReceiptModal';
import { AchievementFormModal } from './AchievementFormModal';
import { Portal } from '@client/components/Portal';

interface EmployeeDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeId: string | null;
  onRefreshParent: () => void;
  onEditEmployee: (emp: EmployeeRecord) => void;
  initialTab?: 'profile' | 'payroll' | 'attendance' | 'achievements';
}

const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export const EmployeeDetailModal: React.FC<EmployeeDetailModalProps> = ({
  isOpen,
  onClose,
  employeeId,
  onRefreshParent,
  onEditEmployee,
  initialTab = 'payroll',
}) => {
  const { toast, showToast = toast } = useUi();
  const [activeTab, setActiveTab] = useState<'profile' | 'payroll' | 'attendance' | 'achievements'>(initialTab);
  const [isLoading, setIsLoading] = useState(true);
  const [employee, setEmployee] = useState<any>(null);

  // Month & Year state for attendance grid
  const [attendanceYear, setAttendanceYear] = useState<number>(new Date().getFullYear());
  const [attendanceMonth, setAttendanceMonth] = useState<number>(new Date().getMonth() + 1);
  const [attendanceData, setAttendanceData] = useState<AttendanceMonthData | null>(null);
  const [isAttendanceLoading, setIsAttendanceLoading] = useState(false);

  // Sub-modals
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentToEdit, setPaymentToEdit] = useState<PaymentRecord | null>(null);

  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState<PaymentRecord | null>(null);

  const [showAchievementModal, setShowAchievementModal] = useState(false);
  const [achievementToEdit, setAchievementToEdit] = useState<AchievementRecord | null>(null);

  // Quick single day attendance edit state
  const [selectedDayToEdit, setSelectedDayToEdit] = useState<{ dateString: string; currentStatus: string } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadEmployeeData = useCallback(async () => {
    if (!employeeId) return;
    try {
      setIsLoading(true);
      const res = await hrService.getEmployee(employeeId);
      if (res.success) {
        setEmployee(res.data);
      }
    } catch (err: any) {
      showToast('تعذر تحميل بيانات الموظف', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [employeeId, showToast]);

  const loadAttendance = useCallback(async () => {
    if (!employeeId) return;
    try {
      setIsAttendanceLoading(true);
      const data = await hrService.getAttendance(employeeId, attendanceYear, attendanceMonth);
      setAttendanceData(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsAttendanceLoading(false);
    }
  }, [employeeId, attendanceYear, attendanceMonth]);

  useEffect(() => {
    if (isOpen && employeeId) {
      loadEmployeeData();
      loadAttendance();
    }
  }, [isOpen, employeeId, loadEmployeeData, loadAttendance]);

  if (!isOpen || !employeeId) return null;

  // Month navigation helpers
  const handlePrevMonth = () => {
    if (attendanceMonth === 1) {
      setAttendanceMonth(12);
      setAttendanceYear(attendanceYear - 1);
    } else {
      setAttendanceMonth(attendanceMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (attendanceMonth === 12) {
      setAttendanceMonth(1);
      setAttendanceYear(attendanceYear + 1);
    } else {
      setAttendanceMonth(attendanceMonth + 1);
    }
  };

  // Toggle or change day attendance
  const handleToggleDayAttendance = async (dateString: string, currentStatus?: string) => {
    try {
      // Toggle between PRESENT (Green) and ABSENT (Red)
      const nextStatus = currentStatus === 'PRESENT' ? 'ABSENT' : 'PRESENT';
      await hrService.recordAttendance(employee.id, {
        dateString,
        status: nextStatus,
        checkInTime: nextStatus === 'PRESENT' ? '08:30' : undefined,
      });
      showToast(`تم تغيير حالة يوم ${dateString} إلى (${nextStatus === 'PRESENT' ? 'حاضر' : 'غائب'})`, 'success');
      loadAttendance();
      onRefreshParent();
    } catch (err: any) {
      showToast('فشل في تحديث حالة الحضور', 'error');
    }
  };

  // Delete payment
  const handleDeletePayment = async (paymentId: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا السند المالي بشكل نهائي؟')) return;
    try {
      await hrService.deletePayment(paymentId);
      showToast('تم حذف سند الدفعة المالية بنجاح', 'success');
      loadEmployeeData();
      onRefreshParent();
    } catch (err: any) {
      showToast('فشل في حذف الدفعة', 'error');
    }
  };

  // Delete achievement
  const handleDeleteAchievement = async (achievementId: string) => {
    if (!window.confirm('هل أنت متأكد من حذف سجل الإنجاز؟')) return;
    try {
      await hrService.deleteAchievement(achievementId);
      showToast('تم حذف سجل الإنجاز بنجاح', 'success');
      loadEmployeeData();
      onRefreshParent();
    } catch (err: any) {
      showToast('فشل في حذف الإنجاز', 'error');
    }
  };

  // Generate calendar days for the attendance grid
  const daysInMonth = new Date(attendanceYear, attendanceMonth, 0).getDate();
  const calendarDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const getEfficiencyBadge = (eff: string) => {
    switch (eff) {
      case 'EXCELLENT':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">ممتاز (استثنائي)</span>;
      case 'VERY_GOOD':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-300">جيد جداً</span>;
      case 'GOOD':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">جيد</span>;
      case 'ACCEPTABLE':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-300">مقبول</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">يحتاج متابعة</span>;
    }
  };

  const sortedPayments = useMemo(() => {
    if (!employee?.payments) return [];
    return [...employee.payments].sort((a, b) => {
      const timeA = new Date(a.paymentDate).getTime();
      const timeB = new Date(b.paymentDate).getTime();
      if (timeB !== timeA) return timeB - timeA;
      if (b.year !== a.year) return (b.year || 0) - (a.year || 0);
      return (b.month || 0) - (a.month || 0);
    });
  }, [employee?.payments]);

  if (!isOpen || !employeeId) return null;

  return (
    <>
      <Portal>
        <AnimatePresence>
          <div
            key={`employee-detail-modal-overlay-${employeeId}`}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs overflow-y-auto"
          >
            <motion.div
              key={`employee-detail-modal-card-${employeeId}`}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="bg-white rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6 flex flex-col max-h-[92vh]"
            >
          {/* Header Bar */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-400 flex items-center justify-center text-slate-950 font-black text-xl shadow-md">
                {employee?.fullName?.charAt(0) || 'م'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-xl text-white">
                    {employee?.fullName || 'ملف الموظف'}
                  </h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    employee?.status === 'ACTIVE' 
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                      : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                  }`}>
                    {employee?.status === 'ACTIVE' ? 'على رأس عمله' : 'إجازة / منتهي'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                  <span>{employee?.jobTitle}</span>
                  <span>•</span>
                  <span>قسم: {employee?.department}</span>
                  <span>•</span>
                  <span>الهوية: {employee?.nationalId}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {employee && (
                <button
                  onClick={() => onEditEmployee(employee)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 hover:text-white hover:bg-slate-700 transition-colors text-xs font-bold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  تعديل الملف
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Tabs Bar */}
          <div className="flex items-center gap-1 px-6 bg-slate-100 border-b border-slate-200 overflow-x-auto py-2">
            <button
              onClick={() => setActiveTab('payroll')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'payroll'
                  ? 'bg-white text-slate-950 shadow-sm border border-slate-200 font-black'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <DollarSign className={`w-4 h-4 ${activeTab === 'payroll' ? 'text-amber-500' : 'text-slate-400'}`} />
              سجل الرواتب والدفعات المالية
            </button>

            <button
              onClick={() => setActiveTab('attendance')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'attendance'
                  ? 'bg-white text-slate-950 shadow-sm border border-slate-200 font-black'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Calendar className={`w-4 h-4 ${activeTab === 'attendance' ? 'text-emerald-500' : 'text-slate-400'}`} />
              سجل الحضور والغياب البصري (Grid)
            </button>

            <button
              onClick={() => setActiveTab('achievements')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'achievements'
                  ? 'bg-white text-slate-950 shadow-sm border border-slate-200 font-black'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Award className={`w-4 h-4 ${activeTab === 'achievements' ? 'text-amber-500' : 'text-slate-400'}`} />
              سجل الإنجاز والإنتاجية اليومية
            </button>

            <button
              onClick={() => setActiveTab('profile')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'profile'
                  ? 'bg-white text-slate-950 shadow-sm border border-slate-200 font-black'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <User className={`w-4 h-4 ${activeTab === 'profile' ? 'text-indigo-500' : 'text-slate-400'}`} />
              البيانات الشخصية والتعاقدية
            </button>
          </div>

          {/* Modal Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
            {isLoading ? (
              <div className="py-20 text-center">
                <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-600">جاري تحميل سجلات وبيانات الموظف...</p>
              </div>
            ) : !employee ? (
              <div className="text-center py-16 text-slate-500">
                تعذر العثور على بيانات الموظف
              </div>
            ) : (
              <>
                {/* ------------------------------------------------------------- */}
                {/* TAB 1: PAYROLL & FINANCIAL LEDGER */}
                {/* ------------------------------------------------------------- */}
                {activeTab === 'payroll' && (
                  <div className="space-y-6">
                    {/* Financial Summary KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs text-slate-500 block mb-1">الراتب الشهري الأساسي:</span>
                        <div className="text-xl font-black text-slate-900 font-mono">
                          {formatCurrency(employee.monthlySalary)}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 block">حسب العقد المبرم</span>
                      </div>

                      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs text-slate-500 block mb-1">إجمالي المستلم والمدفوع:</span>
                        <div className="text-xl font-black text-emerald-600 font-mono">
                          {formatCurrency(employee.totalPaid)}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 block">كافة الدفعات المسجلة</span>
                      </div>

                      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs text-slate-500 block mb-1">مسدد هذا الشهر:</span>
                        <div className="text-xl font-black text-amber-600 font-mono">
                          {formatCurrency(employee.currentMonthPaid)}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 block">شهر {new Date().getMonth() + 1} / {new Date().getFullYear()}</span>
                      </div>

                      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs text-slate-500 block mb-1">الديون:</span>
                        <div className={`text-xl font-black font-mono ${employee.currentMonthRemaining <= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {employee.currentMonthRemaining <= 0 ? '0 شيكل' : formatCurrency(employee.currentMonthRemaining)}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          {employee.currentMonthRemaining <= 0 ? 'لا توجد ديون مسجلة ✓' : 'مستحق كديون غير مسددة'}
                        </span>
                      </div>
                    </div>

                    {/* Actions Toolbar */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-base font-black text-slate-900">سجل الدفعات وسندات الصرف المالي</h4>
                        <p className="text-xs text-slate-500">تعقب ما تم استلامه من الراتب، والديون المتبقية، وتواريخ الصرف مرتبة من الأحدث للأقدم</p>
                      </div>

                      <button
                        onClick={() => {
                          setPaymentToEdit(null);
                          setShowPaymentModal(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold transition-all shadow-sm text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        إضافة وصرف دفعة جديدة
                      </button>
                    </div>

                    {/* Ledger Table */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-right text-sm">
                          <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                            <tr>
                              <th className="py-3 px-4">رقم الشهر المستحق عنه</th>
                              <th className="py-3 px-4">الراتب الأساسي</th>
                              <th className="py-3 px-4">ما تم استلامه</th>
                              <th className="py-3 px-4">المكافآت</th>
                              <th className="py-3 px-4">الخصومات</th>
                              <th className="py-3 px-4">المبلغ المتبقي</th>
                              <th className="py-3 px-4">تاريخ الاستلام</th>
                              <th className="py-3 px-4">طريقة الدفع</th>
                              <th className="py-3 px-4">الحالة</th>
                              <th className="py-3 px-4 text-center">الإجراءات</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {sortedPayments.length === 0 ? (
                              <tr>
                                <td colSpan={10} className="py-12 text-center text-slate-400">
                                  لا توجد دفعات مالية مسجلة بعد لهذا الموظف. انقر "إضافة وصرف دفعة جديدة" للبدء.
                                </td>
                              </tr>
                            ) : (
                              sortedPayments.map((p: PaymentRecord, idx: number) => (
                                <tr key={p.id ? `pmt-${p.id}` : `pmt-${p.month}-${p.year}-${idx}`} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="py-3 px-4">
                                    <span className="font-bold text-slate-900 block">{p.monthName}</span>
                                    <span className="text-[10px] text-slate-400 font-mono">مرجع: {p.referenceNumber}</span>
                                  </td>
                                  <td className="py-3 px-4 font-mono font-medium text-slate-700">
                                    {formatCurrency(p.baseSalary)}
                                  </td>
                                  <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                                    {formatCurrency(p.amountPaid)}
                                  </td>
                                  <td className="py-3 px-4 font-mono text-xs text-emerald-600">
                                    {p.bonusAmount > 0 ? `+${formatCurrency(p.bonusAmount)}` : '-'}
                                  </td>
                                  <td className="py-3 px-4 font-mono text-xs text-rose-600">
                                    {p.deductionAmount > 0 ? `-${formatCurrency(p.deductionAmount)}` : '-'}
                                  </td>
                                  <td className="py-3 px-4 font-mono font-bold">
                                    {p.remainingAmount <= 0 ? (
                                      <span className="text-emerald-600 text-xs font-sans font-bold">مسدد بالكامل ✓</span>
                                    ) : (
                                      <span className="text-rose-600">{formatCurrency(p.remainingAmount)}</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-xs text-slate-600">
                                    {new Date(p.paymentDate).toLocaleDateString('ar-SA')}
                                  </td>
                                  <td className="py-3 px-4 text-xs">
                                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
                                      {p.paymentMethod === 'BANK_TRANSFER' ? 'تحويل بنكي' : p.paymentMethod === 'CHEQUE' ? 'شيك' : 'نقداً'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                      p.status === 'PAID'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}>
                                      {p.status === 'PAID' ? 'مدفوع' : 'جزئي'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                        onClick={() => setSelectedReceiptPayment(p)}
                                        title="طباعة وعرض السند"
                                        className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                                      >
                                        <Printer className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => {
                                          setPaymentToEdit(p);
                                          setShowPaymentModal(true);
                                        }}
                                        title="تعديل الدفعة"
                                        className="p-1.5 rounded-lg text-amber-600 hover:text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer"
                                      >
                                        <Edit3 className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => handleDeletePayment(p.id)}
                                        title="حذف"
                                        className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* ------------------------------------------------------------- */}
                {/* TAB 2: INTERACTIVE ATTENDANCE GRID */}
                {/* ------------------------------------------------------------- */}
                {activeTab === 'attendance' && (
                  <div className="space-y-6">
                    {/* Month Navigator & Summary Bar */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={handlePrevMonth}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                          title="الشهر السابق"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>

                        <div className="text-center min-w-[160px]">
                          <span className="text-xs text-slate-500 block">شهر وسنة الحضور</span>
                          <span className="font-black text-lg text-slate-900">
                            {ARABIC_MONTHS[attendanceMonth - 1]} {attendanceYear}
                          </span>
                        </div>

                        <button
                          onClick={handleNextMonth}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                          title="الشهر القادم"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Summary Badges */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                          <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                          <span>أيام الحضور والدوام: {attendanceData?.stats.presentCount || 0} يوم</span>
                        </div>

                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                          <span className="w-3 h-3 rounded-full bg-rose-500"></span>
                          <span>أيام الغياب: {attendanceData?.stats.absentCount || 0} يوم</span>
                        </div>

                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                          <span>نسبة الالتزام بالحضور: {attendanceData?.stats.attendanceRate || 100}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Guide & Instructions */}
                    <div className="text-xs text-slate-600 bg-amber-50/70 p-3 rounded-xl border border-amber-200/60 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-600" />
                        <span>انقر مباشرة على أي مربع يوم لتبديل حالته فورياً بين <strong>أخضر (حاضر)</strong> و<strong>أحمر (غائب)</strong>.</span>
                      </div>
                      <span className="text-[11px] text-amber-800 font-bold hidden sm:inline">
                        إجمالي أيام الشهر: {daysInMonth} يوم
                      </span>
                    </div>

                    {/* Interactive Days Grid */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                      {isAttendanceLoading ? (
                        <div className="py-16 text-center">
                          <RefreshCw className="w-6 h-6 text-amber-500 animate-spin mx-auto mb-2" />
                          <span className="text-xs text-slate-500">جاري تحديث شبكة الحضور...</span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 sm:grid-cols-7 gap-3">
                          {calendarDays.map((day) => {
                            const dayPad = String(day).padStart(2, '0');
                            const monthPad = String(attendanceMonth).padStart(2, '0');
                            const dateStr = `${attendanceYear}-${monthPad}-${dayPad}`;
                            const dayRecord = attendanceData?.dateMap[dateStr];
                            const status = dayRecord?.status;

                            // Calculate weekday name in Arabic
                            const dateObj = new Date(dateStr);
                            const dayName = dateObj.toLocaleDateString('ar-SA', { weekday: 'short' });

                            const isPresent = status === 'PRESENT';
                            const isAbsent = status === 'ABSENT';
                            const isLate = status === 'LATE';
                            const isExcused = status === 'EXCUSED';

                            let boxStyle = 'bg-slate-100 text-slate-600 border-slate-200 hover:border-slate-400';
                            let statusText = 'لم يُسجل';

                            if (isPresent) {
                              boxStyle = 'bg-emerald-500 text-white border-emerald-600 shadow-md shadow-emerald-500/25 ring-2 ring-emerald-300';
                              statusText = 'حاضر (دوام)';
                            } else if (isAbsent) {
                              boxStyle = 'bg-rose-500 text-white border-rose-600 shadow-md shadow-rose-500/25 ring-2 ring-rose-300';
                              statusText = 'غائب';
                            } else if (isLate) {
                              boxStyle = 'bg-amber-400 text-slate-950 border-amber-500 shadow-md shadow-amber-400/25 ring-2 ring-amber-200';
                              statusText = 'متأخر';
                            } else if (isExcused) {
                              boxStyle = 'bg-sky-100 text-sky-800 border-sky-300';
                              statusText = 'إجازة / عذر';
                            }

                            return (
                              <button
                                key={`att-day-${dateStr}`}
                                onClick={() => handleToggleDayAttendance(dateStr, status)}
                                className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all transform hover:scale-105 active:scale-95 cursor-pointer min-h-[90px] relative group ${boxStyle}`}
                              >
                                <span className="text-[10px] font-medium opacity-85 block">{dayName}</span>
                                <span className="text-xl font-black font-mono my-0.5">{day}</span>
                                <span className="text-[10px] font-bold block truncate max-w-[85px]">{statusText}</span>

                                {dayRecord?.checkInTime && (
                                  <span className="text-[9px] opacity-80 font-mono mt-0.5">
                                    {dayRecord.checkInTime}
                                  </span>
                                )}

                                {/* Hover prompt */}
                                <div className="absolute inset-0 rounded-2xl bg-slate-950/70 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[10px] font-bold p-1 text-center backdrop-blur-2xs">
                                  تبديل الحالة
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ------------------------------------------------------------- */}
                {/* TAB 3: DAILY PERFORMANCE & ACHIEVEMENT LOG */}
                {/* ------------------------------------------------------------- */}
                {activeTab === 'achievements' && (
                  <div className="space-y-6">
                    {/* Header Toolbar */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-base font-black text-slate-900">سجل الإنجاز والإنتاجية اليومية</h4>
                        <p className="text-xs text-slate-500">توثيق ما تم إنجازه وعمله بصفة يومية لتقييم كفاءة العمل ومتابعة الأداء</p>
                      </div>

                      <button
                        onClick={() => {
                          setAchievementToEdit(null);
                          setShowAchievementModal(true);
                        }}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold transition-all shadow-sm text-sm cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        توثيق إنجاز يومي جديد
                      </button>
                    </div>

                    {/* Achievements List */}
                    <div className="space-y-3">
                      {employee.achievements?.length === 0 ? (
                        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400">
                          <Award className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                          <p className="text-sm font-bold text-slate-600">لا يوجد سجلات إنجاز يومية موثقة بعد لهذا الموظف</p>
                          <p className="text-xs text-slate-400 mt-1">انقر على "توثيق إنجاز يومي جديد" لتقييم ومتابعة إنتاجية الموظف</p>
                        </div>
                      ) : (
                        employee.achievements.map((item: AchievementRecord, idx: number) => (
                          <div
                            key={item.id ? `ach-${item.id}` : `ach-${item.dateString}-${idx}`}
                            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all space-y-3"
                          >
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <h5 className="font-bold text-base text-slate-900">{item.title}</h5>
                                  {getEfficiencyBadge(item.efficiency)}
                                </div>
                                <div className="flex items-center gap-3 text-xs text-slate-500">
                                  <span>تاريخ الإنجاز: {item.dateString}</span>
                                  <span>•</span>
                                  <span>الموثق: {item.loggedBy || 'مدير النظام'}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {/* Stars */}
                                <div className="flex items-center gap-0.5 text-amber-400">
                                  {[1, 2, 3, 4, 5].map((s) => (
                                    <Star
                                      key={`ach-star-${item.id || idx}-${s}`}
                                      className={`w-3.5 h-3.5 ${s <= item.rating ? 'fill-amber-400' : 'text-slate-200'}`}
                                    />
                                  ))}
                                </div>

                                <button
                                  onClick={() => {
                                    setAchievementToEdit(item);
                                    setShowAchievementModal(true);
                                  }}
                                  className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                                  title="تعديل"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteAchievement(item.id)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="حذف"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Details Description */}
                            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200/70">
                              {item.description}
                            </p>

                            {/* Manager feedback if any */}
                            {item.managerNotes && (
                              <div className="text-xs bg-amber-50/70 text-amber-900 p-2.5 rounded-xl border border-amber-200/60">
                                <span className="font-bold block mb-0.5">تقييم وتوجيهات مدير النظام:</span>
                                {item.managerNotes}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* ------------------------------------------------------------- */}
                {/* TAB 4: PROFILE & CONTRACT DETAILS */}
                {/* ------------------------------------------------------------- */}
                {activeTab === 'profile' && (
                  <div className="space-y-6">
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
                      <div>
                        <h4 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                          <User className="w-4 h-4 text-amber-500" />
                          المعلومات التعاقدية والأساسية
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">الاسم الكامل:</span>
                            <span className="font-bold text-slate-900">{employee.fullName}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">رقم الهوية الوطنية / الإقامة:</span>
                            <span className="font-bold text-slate-900 font-mono">{employee.nationalId}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">رقم الجوال:</span>
                            <span className="font-bold text-slate-900 font-mono" dir="ltr">{employee.phone}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">تاريخ توقيع العقد:</span>
                            <span className="font-bold text-slate-900">
                              {new Date(employee.contractDate).toLocaleDateString('ar-SA')}
                            </span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">المهمة / المسمى الوظيفي:</span>
                            <span className="font-bold text-slate-900">{employee.jobTitle}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">القسم / الدائرة:</span>
                            <span className="font-bold text-slate-900">{employee.department}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">الراتب الأساسي الشهري:</span>
                            <span className="font-bold text-emerald-700 font-mono text-base">
                              {formatCurrency(employee.monthlySalary)}
                            </span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">البريد الإلكتروني:</span>
                            <span className="text-slate-800">{employee.email || 'غير مسجل'}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">العنوان:</span>
                            <span className="text-slate-800">{employee.address || 'غير مسجل'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Bank Account Details */}
                      <div className="pt-6 border-t border-slate-200">
                        <h4 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-emerald-500" />
                          البيانات المصرفية وتحويل الراتب
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">اسم البنك المعتمد:</span>
                            <span className="font-bold text-slate-900">{employee.bankName || 'غير مسجل'}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">رقم الحساب:</span>
                            <span className="font-mono text-slate-800">{employee.bankAccountNumber || 'غير مسجل'}</span>
                          </div>
                          <div>
                            <span className="text-xs text-slate-400 block mb-1">رقم الآيبان (IBAN):</span>
                            <span className="font-mono font-bold text-slate-800 text-xs" dir="ltr">
                              {employee.iban || 'غير مسجل'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Notes */}
                      {employee.notes && (
                        <div className="pt-6 border-t border-slate-200">
                          <span className="text-xs font-bold text-slate-500 block mb-1">ملاحظات إدارية:</span>
                          <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200">
                            {employee.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  </Portal>

      {/* Sub Modals */}
      {showPaymentModal && employee && (
        <PaymentFormModal
          key={`sub-payment-modal-${employee.id}`}
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          onSuccess={() => {
            loadEmployeeData();
            onRefreshParent();
          }}
          employee={employee}
          paymentToEdit={paymentToEdit}
        />
      )}

      {selectedReceiptPayment && employee && (
        <PaymentReceiptModal
          key={`sub-receipt-modal-${selectedReceiptPayment.id}`}
          isOpen={Boolean(selectedReceiptPayment)}
          onClose={() => setSelectedReceiptPayment(null)}
          employee={employee}
          payment={selectedReceiptPayment}
        />
      )}

      {showAchievementModal && employee && (
        <AchievementFormModal
          key={`sub-achievement-modal-${employee.id}`}
          isOpen={showAchievementModal}
          onClose={() => setShowAchievementModal(false)}
          onSuccess={() => {
            loadEmployeeData();
            onRefreshParent();
          }}
          employee={employee}
          achievementToEdit={achievementToEdit}
        />
      )}
    </>
  );
};
