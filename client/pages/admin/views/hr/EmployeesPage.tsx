import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, UserPlus, Search, Filter, Phone, Calendar, DollarSign, 
  Briefcase, CheckCircle2, AlertCircle, XCircle, RefreshCw, 
  Edit3, Trash2, ShieldCheck, UserCheck, ArrowUpRight, 
  Sparkles, FileText, Download, PhoneCall, MessageCircle, X,
  Clock, Check, ChevronDown, Award, TrendingUp, CreditCard,
  Building2, Eye, Printer, UserX, FileSpreadsheet
} from 'lucide-react';
import { formatCurrency } from '@client/utils/priceUtils';
import { useUi } from '@client/context/UiContext';
import { EmployeeRecord, EmployeeStats, hrService } from '@client/services/hrService';
import { EmployeeFormModal } from './EmployeeFormModal';
import { EmployeeDetailModal } from './EmployeeDetailModal';
import { MonthlyAttendanceMatrix } from './MonthlyAttendanceMatrix';

export const EmployeesPage: React.FC = () => {
  const { toast, showToast = toast } = useUi();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeMainTab = (searchParams.get('tab') as 'matrix' | 'directory') || 'matrix';

  const handleTabChange = (tab: 'matrix' | 'directory') => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  };

  const [isLoading, setIsLoading] = useState(true);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [stats, setStats] = useState<EmployeeStats | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');

  // Modals state
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [employeeToEdit, setEmployeeToEdit] = useState<EmployeeRecord | null>(null);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [detailModalTab, setDetailModalTab] = useState<'profile' | 'payroll' | 'attendance' | 'achievements'>('payroll');

  // Bulk Attendance State
  const [isBulkMarking, setIsBulkMarking] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [empRes, statsRes] = await Promise.all([
        hrService.getEmployees({
          search: searchQuery,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          department: departmentFilter !== 'ALL' ? departmentFilter : undefined,
        }),
        hrService.getStats(),
      ]);

      if (empRes.success) {
        setEmployees(empRes.data);
      }
      if (statsRes.success) {
        setStats(statsRes.stats);
      }
    } catch (err: any) {
      showToast('حدث خطأ أثناء جلب بيانات الموظفين', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, statusFilter, departmentFilter, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchData]);

  // Handle Delete
  const handleDeleteEmployee = async (emp: EmployeeRecord) => {
    if (!window.confirm(`هل أنت متأكد من حذف الموظف (${emp.fullName})؟ سيتم حذف كافة سجلات الرواتب والحضور والإنجاز المرتبطة به.`)) {
      return;
    }
    try {
      await hrService.deleteEmployee(emp.id);
      showToast('تم حذف الموظف بنجاح من النظام', 'success');
      fetchData();
    } catch (err: any) {
      showToast('فشل في حذف الموظف: ' + (err.message || 'خطأ غير متوقع'), 'error');
    }
  };

  // Bulk Attendance Toggle
  const handleBulkAttendanceToday = async (status: 'PRESENT' | 'ABSENT') => {
    try {
      setIsBulkMarking(true);
      const res = await hrService.bulkMarkAttendance({
        status,
        dateString: new Date().toISOString().split('T')[0],
      });
      showToast(res.message || 'تم تحديث الحضور الجماعي بنجاح', 'success');
      fetchData();
    } catch (err: any) {
      showToast('فشل في تسجيل الحضور الجماعي', 'error');
    } finally {
      setIsBulkMarking(false);
    }
  };

  // Unique departments for filter
  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach(e => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set);
  }, [employees]);

  const openEmployeeDetail = (id: string, tab: 'profile' | 'payroll' | 'attendance' | 'achievements') => {
    setSelectedEmployeeId(id);
    setDetailModalTab(tab);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 flex items-center justify-center text-slate-950 font-bold shadow-xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900">
                إدارة شؤون الموظفين، الرواتب، وسجلات الأداء والحضور
              </h1>
              <p className="text-xs text-slate-500">
                نظام HR متكامل لمتابعة ملفات الكادر الوظيفي، الدفعات المالية، شبكة الحضور البصرية، والإنجازات اليومية
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {/* Quick Bulk Attendance Action */}
          <button
            onClick={() => handleBulkAttendanceToday('PRESENT')}
            disabled={isBulkMarking}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            title="تسجيل جميع الموظفين النشطين كحضور لليوم بضغطة زر واحدة"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            تسجيل حضور جماعي اليوم
          </button>

          <button
            onClick={() => {
              setEmployeeToEdit(null);
              setShowEmployeeModal(true);
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black transition-all shadow-md hover:shadow-lg text-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            إضافة موظف جديد
          </button>
        </div>
      </div>

      {/* Main Mode View Switcher (Matrix vs Directory) */}
      <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-2xl w-fit border border-slate-200">
        <button
          type="button"
          onClick={() => handleTabChange('matrix')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-black text-xs transition-all cursor-pointer ${
            activeMainTab === 'matrix'
              ? 'bg-amber-400 text-slate-950 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 text-slate-950" />
          <span>كشف الحضور والغياب والإنجاز (إكسل الشهري الموحد)</span>
          <span className="px-1.5 py-0.5 rounded-md bg-slate-950 text-amber-300 text-[10px] font-mono">Excel</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('directory')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-black text-xs transition-all cursor-pointer ${
            activeMainTab === 'directory'
              ? 'bg-amber-400 text-slate-950 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>دليل الموظفين ومستحقات الرواتب</span>
        </button>
      </div>

      {activeMainTab === 'matrix' ? (
        <MonthlyAttendanceMatrix onOpenEmployeeDetail={openEmployeeDetail} />
      ) : (
        <>
          {/* Primary KPI Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Employees */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">إجمالي الكادر الوظيفي</span>
            <div className="text-2xl font-black text-slate-900 font-mono">
              {stats?.totalEmployees || employees.length}
            </div>
            <span className="text-[11px] text-emerald-600 font-medium mt-1 block">
              {stats?.activeEmployees || employees.filter(e => e.status === 'ACTIVE').length} على رأس عملهم
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Monthly Payroll Commitment */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">المستحقات الشهرية (كتلة الرواتب)</span>
            <div className="text-2xl font-black text-slate-900 font-mono">
              {formatCurrency(stats?.totalMonthlyPayroll || 0)}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              {stats?.currentMonthName || 'راتب الشهر الحالي'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Total Paid Entitlements */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">إجمالي المستحقات المدفوعة</span>
            <div className="text-2xl font-black text-emerald-600 font-mono">
              {formatCurrency(stats?.totalHistoricalPaid || 0)}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              مسدد هذا الشهر: {formatCurrency(stats?.currentMonthPaid || 0)}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-600">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        {/* Attendance Today */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 block mb-1">نسبة حضور اليوم</span>
            <div className="text-2xl font-black text-slate-900 font-mono">
              {stats?.attendanceRateToday ?? 100}%
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold mt-1">
              <span className="text-emerald-700">حاضر: {stats?.todayPresentCount || 0}</span>
              <span className="text-slate-300">•</span>
              <span className="text-rose-700">غائب: {stats?.todayAbsentCount || 0}</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200/80 flex items-center justify-center text-sky-600">
            <Calendar className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم، رقم الهوية، الجوال، أو المسمى..."
            className="w-full text-sm pl-4 pr-10 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 bg-slate-50/50"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="ALL">كافة حالات العمل</option>
            <option value="ACTIVE">على رأس عمله</option>
            <option value="ON_LEAVE">في إجازة</option>
            <option value="SUSPENDED">موقوف مؤقتاً</option>
            <option value="TERMINATED">منتهي العقد</option>
          </select>

          {/* Department Filter */}
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="ALL">كافة الأقسام</option>
            {departments.map((dept, idx) => (
              <option key={`dept-filter-${idx}-${dept}`} value={dept}>{dept}</option>
            ))}
          </select>

          <button
            onClick={() => fetchData()}
            title="تحديث البيانات"
            className="p-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-amber-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Employees Directory Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
              <tr>
                <th className="py-4 px-5">الموظف / الاسم الكامل</th>
                <th className="py-4 px-4">رقم الهوية الوطنية</th>
                <th className="py-4 px-4">رقم الجوال</th>
                <th className="py-4 px-4">المهمة / المسمى الوظيفي</th>
                <th className="py-4 px-4">تاريخ توقيع العقد</th>
                <th className="py-4 px-4">المستحقات الشهرية</th>
                <th className="py-4 px-4">إجمالي المدفوع</th>
                <th className="py-4 px-4">حضور الشهر (أخضر/أحمر)</th>
                <th className="py-4 px-4">الحالة</th>
                <th className="py-4 px-5 text-center">الإجراءات</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {isLoading && employees.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-slate-400">
                    <RefreshCw className="w-8 h-8 text-amber-400 animate-spin mx-auto mb-2" />
                    <span>جاري تحميل بيانات الموظفين...</span>
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-slate-400">
                    <Users className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                    <p className="text-base font-bold text-slate-700">لم يتم العثور على أي موظف</p>
                    <p className="text-xs text-slate-400 mt-1">تأكد من شروط البحث أو قم بإضافة موظف جديد</p>
                  </td>
                </tr>
              ) : (
                employees.map((emp, idx) => (
                  <tr key={emp.id ? `emp-${emp.id}` : `emp-idx-${idx}`} className="hover:bg-slate-50/80 transition-colors group">
                    {/* Full Name & Avatar */}
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 font-black flex items-center justify-center text-sm shadow-2xs">
                          {emp.fullName.charAt(0)}
                        </div>
                        <div>
                          <button
                            onClick={() => openEmployeeDetail(emp.id, 'profile')}
                            className="font-black text-slate-900 hover:text-amber-600 transition-colors text-right cursor-pointer block"
                          >
                            {emp.fullName}
                          </button>
                          <span className="text-xs text-slate-400 block font-sans">
                            قسم: {emp.department || 'عام'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* National ID */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800 text-xs">
                      {emp.nationalId}
                    </td>

                    {/* Mobile Phone */}
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700" dir="ltr">
                      <div className="flex items-center gap-1.5 justify-end">
                        <a
                          href={`https://wa.me/${emp.phone.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          title="مراسلة واتساب"
                          className="text-emerald-600 hover:text-emerald-700 p-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        <span>{emp.phone}</span>
                      </div>
                    </td>

                    {/* Job Title / Role */}
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-800">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 font-bold block max-w-[180px] truncate">
                        {emp.jobTitle}
                      </span>
                    </td>

                    {/* Contract Signed Date */}
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {new Date(emp.contractDate).toLocaleDateString('ar-SA')}
                    </td>

                    {/* Monthly Salary */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-xs">
                      {formatCurrency(emp.monthlySalary)}
                    </td>

                    {/* Total Paid Entitlements */}
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 text-xs">
                      {formatCurrency(emp.totalPaid)}
                    </td>

                    {/* Current Month Attendance Summary */}
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => openEmployeeDetail(emp.id, 'attendance')}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 transition-colors text-[11px] font-bold cursor-pointer"
                        title="عرض شبكة الحضور والغياب"
                      >
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          {emp.attendanceSummary?.presentDays || 0}
                        </span>
                        <span className="text-slate-300">/</span>
                        <span className="inline-flex items-center gap-1 text-rose-700">
                          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                          {emp.attendanceSummary?.absentDays || 0}
                        </span>
                      </button>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-block ${
                        emp.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : emp.status === 'ON_LEAVE'
                          ? 'bg-sky-100 text-sky-800 border border-sky-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}>
                        {emp.status === 'ACTIVE' ? 'على رأس عمله' : emp.status === 'ON_LEAVE' ? 'في إجازة' : 'منتهي العقد'}
                      </span>
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* Open Payroll */}
                        <button
                          onClick={() => openEmployeeDetail(emp.id, 'payroll')}
                          title="السجل المالي والرواتب"
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 transition-colors cursor-pointer"
                        >
                          <DollarSign className="w-4 h-4" />
                        </button>

                        {/* Open Attendance Grid */}
                        <button
                          onClick={() => openEmployeeDetail(emp.id, 'attendance')}
                          title="شبكة الحضور والغياب (Grid)"
                          className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition-colors cursor-pointer"
                        >
                          <Calendar className="w-4 h-4" />
                        </button>

                        {/* Open Daily Performance Log */}
                        <button
                          onClick={() => openEmployeeDetail(emp.id, 'achievements')}
                          title="سجل الإنجاز والإنتاجية اليومية"
                          className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 transition-colors cursor-pointer"
                        >
                          <Award className="w-4 h-4" />
                        </button>

                        {/* Edit Employee Info */}
                        <button
                          onClick={() => {
                            setEmployeeToEdit(emp);
                            setShowEmployeeModal(true);
                          }}
                          title="تعديل بيانات الموظف"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {/* Delete Employee */}
                        <button
                          onClick={() => handleDeleteEmployee(emp)}
                          title="حذف الموظف"
                          className="p-1.5 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
      </>
      )}

      {/* Modals */}
      {showEmployeeModal && (
        <EmployeeFormModal
          key={`employee-form-modal-${employeeToEdit?.id || 'new'}`}
          isOpen={showEmployeeModal}
          onClose={() => setShowEmployeeModal(false)}
          onSuccess={fetchData}
          employeeToEdit={employeeToEdit}
        />
      )}

      {selectedEmployeeId && (
        <EmployeeDetailModal
          key={`employee-detail-modal-${selectedEmployeeId}`}
          isOpen={Boolean(selectedEmployeeId)}
          onClose={() => setSelectedEmployeeId(null)}
          employeeId={selectedEmployeeId}
          initialTab={detailModalTab}
          onRefreshParent={fetchData}
          onEditEmployee={(emp) => {
            setSelectedEmployeeId(null);
            setEmployeeToEdit(emp);
            setShowEmployeeModal(true);
          }}
        />
      )}
    </div>
  );
};
