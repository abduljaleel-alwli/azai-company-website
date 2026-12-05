import React, { useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import useSWR, { useSWRConfig } from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, UserPlus, Search, Filter, Phone, Calendar, DollarSign, 
  Briefcase, CheckCircle2, AlertCircle, XCircle, RefreshCw, 
  Edit3, Trash2, ShieldCheck, UserCheck, ArrowUpRight, 
  Sparkles, FileText, Download, PhoneCall, MessageCircle, X,
  Clock, Check, ChevronDown, Palette, Video, Megaphone, Eye
} from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';
import { ar } from 'date-fns/locale';
import { cn } from '@client/lib/utils';
import { useUi } from '@client/context/UiContext';
import { useAuth } from '@client/context/AuthContext';
import { adminService } from '@client/services/adminService';
import { ManagedCustomer, CustomerStatus, CustomerStats, StaffByRoleResponse, StaffUserOption } from '@shared/types';
import { CURRENCY_CONFIG } from '@shared/currency';
import { parseClientPackageDetails, serializeClientPackageDetails } from '@client/lib/packageUtils';

const DEFAULT_SERVICES = [
  'تطوير وتصميم المواقع',
  'إدارة الحملات والتسويق الرقمي',
  'تصميم الهوية البصرية والجرافيك',
  'إدارة حسابات التواصل الاجتماعي',
  'الاستشارات والحلول المؤسسية',
  'الدعم الفني والصيانة الدورية',
  'صناعة المحتوى والمونتاج',
  'أخرى (مخصصة)'
];

const PRESET_EMPLOYEES = [
  'سارة أحمد',
  'نور الهدى',
  'ريم الشريف',
  'فاطمة الزهراء',
  'مروة خالد',
  'هند علي',
  'شهد العتيبي'
];

interface FormState {
  name: string;
  phone: string;
  service: string;
  customService: string;
  paidAmount: string;
  remainingAmount: string;
  startDate: string;
  endDate: string;
  employee: string;
  customEmployee: string;
  designer: string;
  designerId: string;
  customDesigner: string;
  videoEditor: string;
  videoEditorId: string;
  customVideoEditor: string;
  contentWriter: string;
  contentWriterId: string;
  customContentWriter: string;
  adsSpecialist: string;
  adsSpecialistId: string;
  customAdsSpecialist: string;
  status: CustomerStatus;
  notes: string;
  // Package specifications for Smart Publishing & Scheduling Engine
  packageName: string;
  designsCount: string;
  reelsCount: string;
  adsCount: string;
}

const getTodayFormatted = () => {
  const d = new Date();
  return d.toISOString().split('T')[0];
};

const getOneMonthLaterFormatted = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().split('T')[0];
};

const initialFormState: FormState = {
  name: '',
  phone: '',
  service: DEFAULT_SERVICES[0],
  customService: '',
  paidAmount: '',
  remainingAmount: '',
  startDate: getTodayFormatted(),
  endDate: getOneMonthLaterFormatted(),
  employee: PRESET_EMPLOYEES[0],
  customEmployee: '',
  designer: '',
  designerId: '',
  customDesigner: '',
  videoEditor: '',
  videoEditorId: '',
  customVideoEditor: '',
  contentWriter: '',
  contentWriterId: '',
  customContentWriter: '',
  adsSpecialist: '',
  adsSpecialistId: '',
  customAdsSpecialist: '',
  status: 'جاري',
  notes: '',
  packageName: 'باقة المحتوى والتسويق المتكاملة',
  designsCount: '12',
  reelsCount: '6',
  adsCount: '2',
};

export const CustomersPage: React.FC = () => {
  const { toast, confirm } = useUi();
  const { user } = useAuth();
  const { mutate: globalMutate } = useSWRConfig();
  const formRef = useRef<HTMLDivElement>(null);

  // Filters & Search state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CustomerStatus>('ALL');
  const [employeeFilter, setEmployeeFilter] = useState('ALL');

  // Form states
  const [form, setForm] = useState<FormState>(initialFormState);
  const [editingCustomer, setEditingCustomer] = useState<ManagedCustomer | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // SWR Data Fetching (Scoped per user ID & revalidated on mount)
  const queryParams = useMemo(() => ({
    search: search.trim() || undefined,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    employee: employeeFilter !== 'ALL' ? employeeFilter : undefined,
  }), [search, statusFilter, employeeFilter]);

  const { data, error, isLoading, mutate } = useSWR(
    user?.id ? ['/admin/customers', user.id, queryParams] : null,
    () => adminService.getCustomers(queryParams),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const { data: staffData, mutate: mutateStaff } = useSWR<StaffByRoleResponse>(
    user?.id ? ['/admin/users/staff-by-role', user.id] : null,
    adminService.getStaffByRole,
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const contentWriters = useMemo(() => staffData?.contentWriters || [], [staffData]);
  const videoEditors = useMemo(() => staffData?.videoEditors || [], [staffData]);
  const designers = useMemo(() => staffData?.designers || [], [staffData]);
  const adsSpecialists = useMemo(() => staffData?.adsSpecialists || [], [staffData]);

  const customers: ManagedCustomer[] = data?.customers || [];
  const stats: CustomerStats = data?.stats || {
    totalClients: 0,
    totalPaid: 0,
    totalRemaining: 0,
    activeCount: 0,
    stoppedCount: 0,
    renewedCount: 0,
    uniqueEmployees: [],
    uniqueAdsSpecialists: [],
  };

  // Available employees for filter dropdown
  const allEmployeesList = useMemo(() => {
    const set = new Set<string>([...PRESET_EMPLOYEES, ...stats.uniqueEmployees]);
    return Array.from(set).filter(Boolean);
  }, [stats.uniqueEmployees]);

  // Phone Validation
  const validatePhoneNumber = (phone: string): boolean => {
    const cleaned = phone.replace(/[\s\-\(\)]/g, '');
    if (!cleaned) {
      setPhoneError('رقم الجوال مطلوب');
      return false;
    }
    // Accept international with + or local numbers with at least 8 digits
    const phoneRegex = /^(\+?[0-9]{8,15})$/;
    if (!phoneRegex.test(cleaned)) {
      setPhoneError('يرجى إدخال رقم هاتف صحيح (8 إلى 15 رقماً)');
      return false;
    }
    setPhoneError(null);
    return true;
  };

  // Handle Form Change
  const handleInputChange = (field: keyof FormState, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (field === 'phone') {
      validatePhoneNumber(value);
    }
  };

  // Reset Form
  const resetForm = () => {
    setForm(initialFormState);
    setEditingCustomer(null);
    setPhoneError(null);
  };

  const resolveStaffSelectionState = (
    list: StaffUserOption[],
    rawId?: string | null,
    rawName?: string | null
  ): { id: string; name: string } => {
    const cleanId = (rawId || '').trim();
    const cleanName = (rawName || '').trim();
    if (cleanId) {
      const byId = list.find((u) => u.id === cleanId);
      return { id: cleanId, name: byId?.name || cleanName };
    }
    if (cleanName) {
      const byName = list.find((u) => u.name.trim().toLowerCase() === cleanName.toLowerCase());
      if (byName) return { id: byName.id, name: byName.name };
      return { id: '', name: cleanName };
    }
    return { id: '', name: '' };
  };

  const handleStaffSelectChange = (
    roleKey: 'designer' | 'videoEditor' | 'contentWriter' | 'adsSpecialist',
    list: StaffUserOption[],
    selectedVal: string
  ) => {
    const idKey = `${roleKey}Id` as keyof FormState;
    const customKey =
      roleKey === 'designer'
        ? 'customDesigner'
        : roleKey === 'videoEditor'
        ? 'customVideoEditor'
        : roleKey === 'contentWriter'
        ? 'customContentWriter'
        : 'customAdsSpecialist';

    if (!selectedVal) {
      setForm((prev) => ({ ...prev, [roleKey]: '', [idKey]: '', [customKey]: '' }));
      return;
    }
    if (selectedVal === 'أخرى') {
      setForm((prev) => ({ ...prev, [roleKey]: 'أخرى', [idKey]: '', [customKey]: '' }));
      return;
    }
    if (selectedVal.startsWith('id:')) {
      const targetId = selectedVal.slice(3);
      const found = list.find((u) => u.id === targetId);
      setForm((prev) => ({
        ...prev,
        [roleKey]: found?.name || '',
        [idKey]: targetId,
        [customKey]: '',
      }));
      return;
    }
    if (selectedVal.startsWith('name:')) {
      const targetName = selectedVal.slice(5);
      const found = list.find((u) => u.name.trim().toLowerCase() === targetName.trim().toLowerCase());
      setForm((prev) => ({
        ...prev,
        [roleKey]: found?.name || targetName,
        [idKey]: found?.id || '',
        [customKey]: '',
      }));
      return;
    }
    const found = list.find((u) => u.name.trim().toLowerCase() === selectedVal.trim().toLowerCase());
    setForm((prev) => ({
      ...prev,
      [roleKey]: found?.name || selectedVal,
      [idKey]: found?.id || '',
      [customKey]: '',
    }));
  };

  const getStaffSelectValue = (
    list: StaffUserOption[],
    nameVal: string,
    idVal: string
  ): string => {
    if (nameVal === 'أخرى') return 'أخرى';
    if (idVal && list.some((u) => u.id === idVal)) return `id:${idVal}`;
    if (idVal) return `id:${idVal}`;
    if (nameVal) {
      const matched = list.find((u) => u.name.trim().toLowerCase() === nameVal.trim().toLowerCase());
      if (matched) return `id:${matched.id}`;
      return `name:${nameVal}`;
    }
    return '';
  };

  // Populate form for editing
  const handleEditClick = (cust: ManagedCustomer) => {
    setEditingCustomer(cust);

    const isPresetService = DEFAULT_SERVICES.includes(cust.service);
    const isPresetEmployee = PRESET_EMPLOYEES.includes(cust.employee);
    const pkg = parseClientPackageDetails(cust.notes, cust.startDate, cust.endDate);

    const resolvedDes = resolveStaffSelectionState(designers, cust.designerId, cust.designer);
    const resolvedEd = resolveStaffSelectionState(videoEditors, cust.videoEditorId, cust.videoEditor);
    const resolvedWr = resolveStaffSelectionState(contentWriters, cust.contentWriterId, cust.contentWriter);
    const resolvedAd = resolveStaffSelectionState(adsSpecialists, cust.adsSpecialistId, cust.adsSpecialist);

    setForm({
      name: cust.name,
      phone: cust.phone,
      service: isPresetService ? cust.service : 'أخرى (مخصصة)',
      customService: isPresetService ? '' : cust.service,
      paidAmount: cust.paidAmount ? cust.paidAmount.toString() : '0',
      remainingAmount: cust.remainingAmount ? cust.remainingAmount.toString() : '0',
      startDate: cust.startDate ? cust.startDate.split('T')[0] : getTodayFormatted(),
      endDate: cust.endDate ? cust.endDate.split('T')[0] : getOneMonthLaterFormatted(),
      employee: isPresetEmployee ? cust.employee : 'أخرى',
      customEmployee: isPresetEmployee ? '' : cust.employee,
      designer: resolvedDes.name,
      designerId: resolvedDes.id,
      customDesigner: '',
      videoEditor: resolvedEd.name,
      videoEditorId: resolvedEd.id,
      customVideoEditor: '',
      contentWriter: resolvedWr.name,
      contentWriterId: resolvedWr.id,
      customContentWriter: '',
      adsSpecialist: resolvedAd.name,
      adsSpecialistId: resolvedAd.id,
      customAdsSpecialist: '',
      status: cust.status,
      notes: pkg.customNotes || '',
      packageName: pkg.packageName,
      designsCount: String(pkg.designsCount),
      reelsCount: String(pkg.reelsCount),
      adsCount: String(pkg.adsCount),
    });

    setPhoneError(null);

    // Smooth scroll to form
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const invalidateAssignmentCaches = async () => {
    await globalMutate(
      (key) => {
        if (typeof key === 'string') return key.includes('/admin/customer');
        if (Array.isArray(key) && typeof key[0] === 'string') {
          return key[0].includes('/admin/customer');
        }
        return false;
      },
      undefined,
      { revalidate: true }
    );
  };

  // Submit Handler (Create or Update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) {
      toast('يرجى إدخال اسم العميل', 'error');
      return;
    }

    if (!validatePhoneNumber(form.phone)) {
      toast('يرجى التأكد من صحة رقم الجوال', 'error');
      return;
    }

    const resolvedService = form.service === 'أخرى (مخصصة)'
      ? form.customService.trim()
      : form.service.trim();

    if (!resolvedService) {
      toast('يرجى تحديد أو كتابة اسم الخدمة', 'error');
      return;
    }

    const resolvedEmployee = form.employee === 'أخرى'
      ? form.customEmployee.trim()
      : form.employee.trim();

    if (!resolvedEmployee) {
      toast('يرجى تحديد أو كتابة اسم الموظفة المسؤول', 'error');
      return;
    }

    const resolvedDesigner = form.designer === 'أخرى'
      ? form.customDesigner.trim()
      : form.designer.trim();

    const resolvedVideoEditor = form.videoEditor === 'أخرى'
      ? form.customVideoEditor.trim()
      : form.videoEditor.trim();

    const resolvedContentWriter = form.contentWriter === 'أخرى'
      ? form.customContentWriter.trim()
      : form.contentWriter.trim();

    const resolvedAdsSpecialist = form.adsSpecialist === 'أخرى'
      ? form.customAdsSpecialist.trim()
      : form.adsSpecialist.trim();

    if (!form.startDate || !form.endDate) {
      toast('يرجى تحديد تواريخ بدأ وانتهاء الاشتراك', 'error');
      return;
    }

    const serializedNotes = serializeClientPackageDetails({
      packageName: form.packageName || 'باقة مخصصة',
      designsCount: Number(form.designsCount) || 0,
      reelsCount: Number(form.reelsCount) || 0,
      adsCount: Number(form.adsCount) || 0,
      startDate: form.startDate,
      endDate: form.endDate,
      customNotes: form.notes.trim(),
    });

    const resolveMatchedStaffId = (
      list: StaffUserOption[],
      explicitId: string,
      nameValue: string,
      isCustom: boolean
    ) => {
      if (isCustom || !nameValue) return null;
      if (explicitId) return explicitId;
      return list.find((u) => u.name.trim().toLowerCase() === nameValue.trim().toLowerCase())?.id ?? null;
    };

    const designerId = resolveMatchedStaffId(designers, form.designerId, resolvedDesigner, form.designer === 'أخرى');
    const videoEditorId = resolveMatchedStaffId(videoEditors, form.videoEditorId, resolvedVideoEditor, form.videoEditor === 'أخرى');
    const contentWriterId = resolveMatchedStaffId(contentWriters, form.contentWriterId, resolvedContentWriter, form.contentWriter === 'أخرى');
    const adsSpecialistId = resolveMatchedStaffId(adsSpecialists, form.adsSpecialistId, resolvedAdsSpecialist, form.adsSpecialist === 'أخرى');

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      service: resolvedService,
      paidAmount: parseFloat(form.paidAmount) || 0,
      remainingAmount: parseFloat(form.remainingAmount) || 0,
      startDate: form.startDate,
      endDate: form.endDate,
      employee: resolvedEmployee,
      designer: resolvedDesigner || null,
      designerId,
      videoEditor: resolvedVideoEditor || null,
      videoEditorId,
      contentWriter: resolvedContentWriter || null,
      contentWriterId,
      adsSpecialist: resolvedAdsSpecialist || null,
      adsSpecialistId,
      status: form.status,
      notes: serializedNotes,
    };

    setIsSubmitting(true);
    try {
      if (editingCustomer) {
        await adminService.updateCustomer(editingCustomer.id, payload);
        toast(`تم تحديث بيانات العميل "${payload.name}" بنجاح`, 'success');
      } else {
        await adminService.createCustomer(payload);
        toast(`تم حفظ العميل "${payload.name}" بنجاح في قاعدة البيانات`, 'success');
      }

      resetForm();
      await Promise.all([mutate(), mutateStaff(), invalidateAssignmentCaches()]);
    } catch (err: any) {
      toast(err.message || 'حدث خطأ أثناء حفظ بيانات العميل', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Customer
  const handleDeleteCustomer = async (cust: ManagedCustomer) => {
    const isConfirmed = await confirm({
      title: 'تأكيد حذف العميل',
      message: `هل أنت متأكد من حذف العميل "${cust.name}" نهائياً من قاعدة البيانات؟ لا يمكن التراجع عن هذا الإجراء.`,
      confirmLabel: 'نعم، حذف نهائي',
      cancelLabel: 'إلغاء',
    });

    if (!isConfirmed) return;

    try {
      await adminService.deleteCustomer(cust.id);
      toast(`تم حذف العميل "${cust.name}" بنجاح`, 'success');
      if (editingCustomer?.id === cust.id) {
        resetForm();
      }
      await Promise.all([mutate(), invalidateAssignmentCaches()]);
    } catch (err: any) {
      toast(err.message || 'فشل حذف العميل', 'error');
    }
  };

  // Helper formatting for currency
  const formatMoney = (val: number) => {
    return new Intl.NumberFormat('ar-IL', {
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    }).format(val) + ' ' + CURRENCY_CONFIG.symbol;
  };

  // Safe date formatter
  const formatDateDisplay = (dateString?: string) => {
    if (!dateString) return '-';
    try {
      const d = parseISO(dateString);
      if (!isValid(d)) return dateString;
      return format(d, 'yyyy/MM/dd');
    } catch {
      return dateString;
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    if (!customers.length) {
      toast('لا توجد بيانات عملاء لتصديرها', 'info');
      return;
    }

    const headers = [
      'اسم العميل',
      'رقم الجوال',
      'الخدمة',
      'المبلغ المدفوع',
      'المبلغ المتبقي',
      'تاريخ بدأ الاشتراك',
      'تاريخ انتهاء الاشتراك',
      'الموظفة',
      'المصمم',
      'المونتير',
      'كاتب المحتوى',
      'مسؤول الإعلانات',
      'الحالة',
      'ملاحظات',
    ];

    const rows = customers.map(c => [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.phone}"`,
      `"${c.service.replace(/"/g, '""')}"`,
      c.paidAmount,
      c.remainingAmount,
      formatDateDisplay(c.startDate),
      formatDateDisplay(c.endDate),
      `"${c.employee.replace(/"/g, '""')}"`,
      `"${(c.designer || '').replace(/"/g, '""')}"`,
      `"${(c.videoEditor || '').replace(/"/g, '""')}"`,
      `"${(c.contentWriter || '').replace(/"/g, '""')}"`,
      `"${(c.adsSpecialist || '').replace(/"/g, '""')}"`,
      `"${c.status}"`,
      `"${(c.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `customers_database_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('تم تصدير ملف بيانات العملاء بصيغة CSV بنجاح', 'success');
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-16" dir="rtl">
      {/* ========================================================
          PAGE HEADER BANNER (Luxury Brand Style)
          ======================================================== */}
      <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/60 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-amber-400/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-[#fbd700]/10 rounded-full blur-[70px] pointer-events-none" />

        <div className="flex items-center gap-4 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-slate-950 text-[#fbd700] flex items-center justify-center shadow-lg shadow-slate-900/20 ring-1 ring-[#fbd700]/40">
            <Users className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                قاعدة العملاء / إدارة العملاء
              </h1>
              <span className="bg-[#fbd700]/20 text-amber-950 border border-amber-400/50 text-xs font-black px-2.5 py-0.5 rounded-full">
                نظام CRM المباشر
              </span>
            </div>
            <p className="text-slate-500 text-sm mt-1">
              إدخال وتتبع بيانات العملاء، إدارة الخدمات، التحصيلات المالية، ومتابعة فترات الاشتراكات وحالاتها
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto relative z-10">
          <button
            onClick={() => mutate()}
            className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200/80 transition-all shadow-2xs hover:rotate-180 duration-500"
            title="تحديث البيانات"
          >
            <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin text-amber-600")} />
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 transition-all shadow-2xs"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>تصدير Excel / CSV</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          SUMMARY STATS CARDS (بطاقات الإحصائيات السريعة)
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Customers */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden group hover:border-rose-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">إجمالي عدد العملاء</span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tracking-tight">
              {stats.totalClients}
            </span>
            <span className="text-xs text-slate-500 font-medium">عميل مسجل</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            <span>يشمل جميع فئات الخدمات والاشتراكات</span>
          </div>
        </div>

        {/* Total Paid (المحصلة) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden group hover:border-emerald-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700">إجمالي المبالغ المحصلة (المدفوعة)</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 tracking-tight">
              {formatMoney(stats.totalPaid)}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-600/80 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>تم استلامها وإيداعها فعلياً</span>
          </div>
        </div>

        {/* Total Remaining (الديون) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden group hover:border-rose-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700">إجمالي المبالغ المتبقية (الديون)</span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-600 tracking-tight">
              {formatMoney(stats.totalRemaining)}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-rose-600/80 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>مستحقات آجلة قيد التحصيل والمتابعة</span>
          </div>
        </div>

        {/* Status Breakdown (الحالات) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden group hover:border-sky-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">حالات الاشتراكات</span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            {/* Green Badge: جاري */}
            <div className="flex-1 bg-emerald-50 border border-emerald-200/80 rounded-xl p-2 text-center">
              <span className="block text-[10px] font-bold text-emerald-800">جاري</span>
              <span className="text-base font-black text-emerald-700">{stats.activeCount}</span>
            </div>
            {/* Blue Badge: مجدد */}
            <div className="flex-1 bg-sky-50 border border-sky-200/80 rounded-xl p-2 text-center">
              <span className="block text-[10px] font-bold text-sky-800">مجدد</span>
              <span className="text-base font-black text-sky-700">{stats.renewedCount}</span>
            </div>
            {/* Red Badge: متوقف */}
            <div className="flex-1 bg-rose-50 border border-rose-200/80 rounded-xl p-2 text-center">
              <span className="block text-[10px] font-bold text-rose-800">متوقف</span>
              <span className="text-base font-black text-rose-700">{stats.stoppedCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          PART 1: نموذج إدخال بيانات العملاء (Manual Customer Entry Form)
          ======================================================== */}
      <div 
        ref={formRef}
        className={cn(
          "bg-white rounded-[2rem] border transition-all shadow-[0_12px_40px_rgba(0,0,0,0.02)] overflow-hidden",
          editingCustomer ? "border-amber-400 ring-4 ring-amber-400/20" : "border-slate-200/80"
        )}
      >
        {/* Form Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-amber-50/40 via-white to-amber-50/30 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center font-black shadow-sm transition-colors",
              editingCustomer ? "bg-slate-900 text-[#fbd700] ring-1 ring-[#fbd700]/40" : "bg-[#fbd700] text-slate-950"
            )}>
              {editingCustomer ? <Edit3 className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {editingCustomer ? `تعديل بيانات العميل: ${editingCustomer.name}` : 'الجزء الأول: نموذج إدخال بيانات العملاء يدويًا'}
              </h2>
              <p className="text-xs text-slate-500">
                {editingCustomer 
                  ? 'قم بتعديل الحقول المطلوبة ثم انقر على "تحديث بيانات العميل"'
                  : 'املأ تفاصيل العميل والخدمة والمالية لإضافته مباشرة إلى جدول قاعدة العملاء'}
              </p>
            </div>
          </div>

          {editingCustomer && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors self-start sm:self-auto"
            >
              <X className="w-3.5 h-3.5" />
              <span>إلغاء وضع التعديل</span>
            </button>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* 1. اسم العميل (إجباري) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>اسم العميل</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="مثال: شركة الرؤية الذكية / محمد السعيد"
                  value={form.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
                />
              </div>
            </div>

            {/* 2. رقم الجوال (Tel Input with Validation) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span>رقم الجوال</span>
                  <span className="text-rose-500">*</span>
                </div>
                {phoneError && (
                  <span className="text-[11px] text-rose-500 font-semibold">{phoneError}</span>
                )}
              </label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  dir="ltr"
                  placeholder="+970 599 000 000 / 0599000000"
                  value={form.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  className={cn(
                    "w-full px-4 py-3 bg-slate-50/70 border rounded-xl text-sm font-medium text-left text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition-all",
                    phoneError 
                      ? "border-rose-400 focus:border-amber-400 focus:ring-amber-400/20" 
                      : "border-slate-200 focus:border-amber-400 focus:ring-amber-400/20"
                  )}
                />
                <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
              </div>
            </div>

            {/* 3. الخدمة (Dropdown + Custom) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>الخدمة المقدمة</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="space-y-2">
                <select
                  value={form.service}
                  onChange={(e) => handleInputChange('service', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all cursor-pointer"
                >
                  {DEFAULT_SERVICES.map((srv) => (
                    <option key={srv} value={srv}>{srv}</option>
                  ))}
                </select>

                {form.service === 'أخرى (مخصصة)' && (
                  <input
                    type="text"
                    required
                    placeholder="اكتب اسم الخدمة المخصصة..."
                    value={form.customService}
                    onChange={(e) => handleInputChange('customService', e.target.value)}
                    className="w-full px-4 py-2.5 bg-amber-50/50 border border-amber-300 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all animate-in fade-in"
                  />
                )}
              </div>
            </div>

            {/* 4. المبلغ المدفوع (Number Input) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>المبلغ المدفوع</span>
                <span className="text-xs text-slate-400">({CURRENCY_CONFIG.symbol})</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.paidAmount}
                  onChange={(e) => handleInputChange('paidAmount', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-bold text-emerald-600 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                />
                <span className="absolute left-3 top-3 text-xs font-bold text-slate-400">
                  {CURRENCY_CONFIG.symbol}
                </span>
              </div>
            </div>

            {/* 5. المبلغ المتبقي (Number Input) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>المبلغ المتبقي (الدين)</span>
                <span className="text-xs text-slate-400">({CURRENCY_CONFIG.symbol})</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.remainingAmount}
                  onChange={(e) => handleInputChange('remainingAmount', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-bold text-rose-600 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
                />
                <span className="absolute left-3 top-3 text-xs font-bold text-slate-400">
                  {CURRENCY_CONFIG.symbol}
                </span>
              </div>
            </div>

            {/* 6. تاريخ بدأ الاشتراك (Date Picker) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>تاريخ بدأ الاشتراك</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => handleInputChange('startDate', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
                />
              </div>
            </div>

            {/* 7. تاريخ انتهاء الاشتراك (Date Picker) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>تاريخ انتهاء الاشتراك</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => handleInputChange('endDate', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
                />
              </div>
            </div>

            {/* 8. الموظفة (Responsible Staff) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>الموظفة المسؤولة</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="space-y-2">
                <select
                  value={form.employee}
                  onChange={(e) => handleInputChange('employee', e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all cursor-pointer"
                >
                  {allEmployeesList.map((emp) => (
                    <option key={emp} value={emp}>{emp}</option>
                  ))}
                  <option value="أخرى">أخرى (كتابة اسم موظفة جديدة)...</option>
                </select>

                {form.employee === 'أخرى' && (
                  <input
                    type="text"
                    required
                    placeholder="اكتب اسم الموظفة..."
                    value={form.customEmployee}
                    onChange={(e) => handleInputChange('customEmployee', e.target.value)}
                    className="w-full px-4 py-2.5 bg-rose-50/50 border border-rose-300 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all animate-in fade-in"
                  />
                )}
              </div>
            </div>

            {/* 9. الحالة (Dropdown with strictly 3 options: جاري، متوقف، مجدد) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>حالة الاشتراك</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={form.status}
                  onChange={(e) => handleInputChange('status', e.target.value as CustomerStatus)}
                  className={cn(
                    "w-full px-4 py-3 border rounded-xl text-sm font-extrabold focus:outline-none focus:ring-2 transition-all cursor-pointer",
                    form.status === 'جاري' && "bg-emerald-50/80 text-emerald-800 border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/20",
                    form.status === 'متوقف' && "bg-rose-50/80 text-rose-800 border-rose-300 focus:border-amber-400 focus:ring-amber-400/20",
                    form.status === 'مجدد' && "bg-sky-50/80 text-sky-800 border-sky-300 focus:border-sky-500 focus:ring-sky-500/20"
                  )}
                >
                  <option value="جاري" className="text-emerald-700 font-bold">🟢 جاري (نشط ومستمر)</option>
                  <option value="متوقف" className="text-rose-700 font-bold">🔴 متوقف (معلق أو منتهي)</option>
                  <option value="مجدد" className="text-sky-700 font-bold">🔵 مجدد (تم التمديد)</option>
                </select>
              </div>
            </div>
          </div>

          {/* ========================================================
              تخصيص فريق العمل المسؤول عن العميل (Dedicated 4-Role Dropdown Boxes)
              ======================================================== */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-900 text-[#fbd700] flex items-center justify-center font-bold">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    تخصيص وتعيين فريق العمل المسؤول عن العميل (مزامنة حية مع الحسابات)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    إسناد كل عميل لأعضاء الفريق المعتمدين والمفعلين تلقائياً لتظهر مهام العميل فوراً في لوحات تحكمهم المستقلة
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg self-start sm:self-auto font-bold">
                <RefreshCw className={cn("w-3 h-3 text-amber-600", !staffData && "animate-spin")} />
                <span>مزامنة تلقائية مع سجلات الموظفين</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. كاتب المحتوى (Content Writer) */}
              <div className="space-y-2 p-4 bg-emerald-50/60 rounded-2xl border border-emerald-200/80 shadow-2xs">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <span>1. كاتب المحتوى</span>
                  </label>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100/90 text-emerald-800">
                    {contentWriters.length} مسجل
                  </span>
                </div>
                <p className="text-[10px] text-emerald-800/80 font-medium">Content Writer</p>
                <select
                  value={getStaffSelectValue(contentWriters, form.contentWriter, form.contentWriterId)}
                  onChange={(e) => handleStaffSelectChange('contentWriter', contentWriters, e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 cursor-pointer shadow-2xs"
                >
                  <option value="">-- غير محدد (بدون كاتب) --</option>
                  {form.contentWriterId && !contentWriters.some(u => u.id === form.contentWriterId) && (
                    <option value={`id:${form.contentWriterId}`}>{form.contentWriter || form.contentWriterId} (مسند حالياً)</option>
                  )}
                  {!form.contentWriterId && form.contentWriter && !contentWriters.some(u => u.name.trim().toLowerCase() === form.contentWriter.trim().toLowerCase()) && form.contentWriter !== 'أخرى' && (
                    <option value={`name:${form.contentWriter}`}>{form.contentWriter} (مسند حالياً)</option>
                  )}
                  {contentWriters.map((staffUser) => (
                    <option key={staffUser.id} value={`id:${staffUser.id}`}>
                      {staffUser.name} {staffUser.email ? `(${staffUser.email})` : ''}
                    </option>
                  ))}
                  <option value="أخرى">أخرى (كتابة اسم مخصص)...</option>
                </select>
                {form.contentWriter === 'أخرى' && (
                  <input
                    type="text"
                    placeholder="اكتب اسم كاتب المحتوى..."
                    value={form.customContentWriter}
                    onChange={(e) => handleInputChange('customContentWriter', e.target.value)}
                    className="w-full mt-1.5 px-3 py-1.5 bg-white border border-emerald-400 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                )}
              </div>

              {/* 2. مختص الريلز / الممنتج (Video Editor) */}
              <div className="space-y-2 p-4 bg-sky-50/60 rounded-2xl border border-sky-200/80 shadow-2xs">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-sky-950 flex items-center gap-1.5">
                    <Video className="w-4 h-4 text-sky-600" />
                    <span>2. المونتير / الريلز</span>
                  </label>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-sky-100/90 text-sky-800">
                    {videoEditors.length} مسجل
                  </span>
                </div>
                <p className="text-[10px] text-sky-800/80 font-medium">Video Editor</p>
                <select
                  value={getStaffSelectValue(videoEditors, form.videoEditor, form.videoEditorId)}
                  onChange={(e) => handleStaffSelectChange('videoEditor', videoEditors, e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-sky-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400/40 cursor-pointer shadow-2xs"
                >
                  <option value="">-- غير محدد (بدون مونتير) --</option>
                  {form.videoEditorId && !videoEditors.some(u => u.id === form.videoEditorId) && (
                    <option value={`id:${form.videoEditorId}`}>{form.videoEditor || form.videoEditorId} (مسند حالياً)</option>
                  )}
                  {!form.videoEditorId && form.videoEditor && !videoEditors.some(u => u.name.trim().toLowerCase() === form.videoEditor.trim().toLowerCase()) && form.videoEditor !== 'أخرى' && (
                    <option value={`name:${form.videoEditor}`}>{form.videoEditor} (مسند حالياً)</option>
                  )}
                  {videoEditors.map((staffUser) => (
                    <option key={staffUser.id} value={`id:${staffUser.id}`}>
                      {staffUser.name} {staffUser.email ? `(${staffUser.email})` : ''}
                    </option>
                  ))}
                  <option value="أخرى">أخرى (كتابة اسم مخصص)...</option>
                </select>
                {form.videoEditor === 'أخرى' && (
                  <input
                    type="text"
                    placeholder="اكتب اسم المونتير..."
                    value={form.customVideoEditor}
                    onChange={(e) => handleInputChange('customVideoEditor', e.target.value)}
                    className="w-full mt-1.5 px-3 py-1.5 bg-white border border-sky-400 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400"
                  />
                )}
              </div>

              {/* 3. المصمم (Designer) */}
              <div className="space-y-2 p-4 bg-amber-50/60 rounded-2xl border border-amber-200/80 shadow-2xs">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-amber-600" />
                    <span>3. المصمم المسؤول</span>
                  </label>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100/90 text-amber-800">
                    {designers.length} مسجل
                  </span>
                </div>
                <p className="text-[10px] text-amber-800/80 font-medium">Graphic Designer</p>
                <select
                  value={getStaffSelectValue(designers, form.designer, form.designerId)}
                  onChange={(e) => handleStaffSelectChange('designer', designers, e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/40 cursor-pointer shadow-2xs"
                >
                  <option value="">-- غير محدد (بدون مصمم) --</option>
                  {form.designerId && !designers.some(u => u.id === form.designerId) && (
                    <option value={`id:${form.designerId}`}>{form.designer || form.designerId} (مسند حالياً)</option>
                  )}
                  {!form.designerId && form.designer && !designers.some(u => u.name.trim().toLowerCase() === form.designer.trim().toLowerCase()) && form.designer !== 'أخرى' && (
                    <option value={`name:${form.designer}`}>{form.designer} (مسند حالياً)</option>
                  )}
                  {designers.map((staffUser) => (
                    <option key={staffUser.id} value={`id:${staffUser.id}`}>
                      {staffUser.name} {staffUser.email ? `(${staffUser.email})` : ''}
                    </option>
                  ))}
                  <option value="أخرى">أخرى (كتابة اسم مخصص)...</option>
                </select>
                {form.designer === 'أخرى' && (
                  <input
                    type="text"
                    placeholder="اكتب اسم المصمم..."
                    value={form.customDesigner}
                    onChange={(e) => handleInputChange('customDesigner', e.target.value)}
                    className="w-full mt-1.5 px-3 py-1.5 bg-white border border-amber-400 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                )}
              </div>

              {/* 4. مسؤول الإعلانات / المعلن (Ads Specialist) */}
              <div className="space-y-2 p-4 bg-purple-50/60 rounded-2xl border border-purple-200/80 shadow-2xs">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-purple-950 flex items-center gap-1.5">
                    <Megaphone className="w-4 h-4 text-purple-600" />
                    <span>4. مسؤول الإعلانات</span>
                  </label>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100/90 text-purple-800">
                    {adsSpecialists.length} مسجل
                  </span>
                </div>
                <p className="text-[10px] text-purple-800/80 font-medium">Ads Specialist</p>
                <select
                  value={getStaffSelectValue(adsSpecialists, form.adsSpecialist, form.adsSpecialistId)}
                  onChange={(e) => handleStaffSelectChange('adsSpecialist', adsSpecialists, e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-purple-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400/40 cursor-pointer shadow-2xs"
                >
                  <option value="">-- غير محدد (بدون معلن) --</option>
                  {form.adsSpecialistId && !adsSpecialists.some(u => u.id === form.adsSpecialistId) && (
                    <option value={`id:${form.adsSpecialistId}`}>{form.adsSpecialist || form.adsSpecialistId} (مسند حالياً)</option>
                  )}
                  {!form.adsSpecialistId && form.adsSpecialist && !adsSpecialists.some(u => u.name.trim().toLowerCase() === form.adsSpecialist.trim().toLowerCase()) && form.adsSpecialist !== 'أخرى' && (
                    <option value={`name:${form.adsSpecialist}`}>{form.adsSpecialist} (مسند حالياً)</option>
                  )}
                  {adsSpecialists.map((staffUser) => (
                    <option key={staffUser.id} value={`id:${staffUser.id}`}>
                      {staffUser.name} {staffUser.email ? `(${staffUser.email})` : ''}
                    </option>
                  ))}
                  <option value="أخرى">أخرى (كتابة اسم مخصص)...</option>
                </select>
                {form.adsSpecialist === 'أخرى' && (
                  <input
                    type="text"
                    placeholder="اكتب اسم مسؤول الإعلانات..."
                    value={form.customAdsSpecialist}
                    onChange={(e) => handleInputChange('customAdsSpecialist', e.target.value)}
                    className="w-full mt-1.5 px-3 py-1.5 bg-white border border-purple-400 rounded-lg text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Smart Scheduling Package Specifications */}
          <div className="p-5 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent rounded-2xl border border-amber-300/60 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#fbd700] text-slate-950 flex items-center justify-center font-black">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">بيانات الباقة وكميات النشر الشهرية (محرك الجدولة والتوزيع الذكي)</h4>
                  <p className="text-[11px] text-slate-500">تستخدم هذه الكميات لتوليد مواعيد النشر آلياً على مدار الشهر مع استبعاد أيام الجمعة تلقائياً</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {/* Package Name */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">اسم الباقة</label>
                <input
                  type="text"
                  placeholder="مثال: الباقة الذهبية"
                  value={form.packageName}
                  onChange={(e) => handleInputChange('packageName', e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#fbd700]"
                />
              </div>

              {/* Designs Count */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-purple-800 flex items-center gap-1">
                  <Palette className="w-3.5 h-3.5 text-purple-600" />
                  <span>إجمالي التصاميم</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.designsCount}
                  onChange={(e) => handleInputChange('designsCount', e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs font-bold text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>

              {/* Reels Count */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-rose-800 flex items-center gap-1">
                  <Video className="w-3.5 h-3.5 text-rose-600" />
                  <span>إجمالي الريلزات</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.reelsCount}
                  onChange={(e) => handleInputChange('reelsCount', e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs font-bold text-rose-900 focus:outline-none focus:ring-2 focus:ring-rose-400"
                />
              </div>

              {/* Ads Count */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-amber-800 flex items-center gap-1">
                  <Megaphone className="w-3.5 h-3.5 text-amber-600" />
                  <span>الحملات الممولة</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.adsCount}
                  onChange={(e) => handleInputChange('adsCount', e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs font-bold text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>
          </div>

          {/* 10. ملاحظات إضافية (اختياري) */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">ملاحظات العميل / بنود الاتفاقية (اختياري)</label>
            <textarea
              rows={2}
              placeholder="اكتب أي ملاحظات إضافية، تفاصيل العقد، شروط خاصة..."
              value={form.notes}
              onChange={(e) => handleInputChange('notes', e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all resize-none"
            />
          </div>

          {/* Action Button: حفظ العميل */}
          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2 border-t border-slate-100">
            {editingCustomer && (
              <button
                type="button"
                onClick={resetForm}
                className="w-full sm:w-auto px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition-all"
              >
                إلغاء
              </button>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                "w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3.5 text-sm font-black rounded-xl transition-all cursor-pointer",
                editingCustomer
                  ? "bg-slate-900 hover:bg-slate-800 text-[#fbd700] border border-[#fbd700]/30 shadow-md shadow-slate-900/20"
                  : "bg-[#fbd700] hover:bg-[#e5c400] text-slate-950 font-black shadow-lg shadow-amber-400/25 active:scale-98",
                isSubmitting && "opacity-75 cursor-not-allowed"
              )}
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جاري المعالجة والحفظ...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>{editingCustomer ? 'تحديث بيانات العميل' : 'حفظ العميل'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ========================================================
          PART 2: جدول عرض وإدارة البيانات (Customers Data Table)
          ======================================================== */}
      <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Table Header Controls: Search & Filters Bar */}
        <div className="p-6 border-b border-slate-100 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black text-slate-900">
                الجزء الثاني: جدول بيانات العملاء المحفوظين
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                عرض تفاعلي شامل لكافة الاشتراكات مع خيارات البحث، التصفية، والتعديل والحذف
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span>إجمالي النتائج:</span>
              <span className="px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md font-bold">
                {customers.length}
              </span>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">
            {/* Search Input */}
            <div className="sm:col-span-6 relative">
              <input
                type="text"
                placeholder="بحث فوري باسم العميل أو رقم الجوال أو الخدمة..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute left-3 top-3 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div className="sm:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                <option value="ALL">جميع الحالات (الكل)</option>
                <option value="جاري">🟢 جاري</option>
                <option value="متوقف">🔴 متوقف</option>
                <option value="مجدد">🔵 مجدد</option>
              </select>
            </div>

            {/* Employee Filter */}
            <div className="sm:col-span-3">
              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                <option value="ALL">جميع الموظفات</option>
                {allEmployeesList.map(emp => (
                  <option key={emp} value={emp}>{emp}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto min-h-[300px]">
          {isLoading ? (
            <div className="p-12 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-600">جاري تحميل قاعدة العملاء...</p>
            </div>
          ) : customers.length === 0 ? (
            <div className="p-16 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <Users className="w-8 h-8" />
              </div>
              <h4 className="text-base font-bold text-slate-800">لا يوجد عملاء يطابقون شروط البحث</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                لم يتم العثور على أي نتائج في الجدول. جرب تعديل مصطلح البحث، أو قم بإضافة عميل جديد عبر النموذج أعلاه.
              </p>
              {(search || statusFilter !== 'ALL' || employeeFilter !== 'ALL') && (
                <button
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('ALL');
                    setEmployeeFilter('ALL');
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all mt-2"
                >
                  إعادة ضبط الفلاتر
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">اسم العميل</th>
                  <th className="py-3.5 px-4">رقم الجوال</th>
                  <th className="py-3.5 px-4">الخدمة</th>
                  <th className="py-3.5 px-4">المبلغ المدفوع</th>
                  <th className="py-3.5 px-4">المبلغ المتبقي</th>
                  <th className="py-3.5 px-4">بدأ الاشتراك</th>
                  <th className="py-3.5 px-4">انتهاء الاشتراك</th>
                  <th className="py-3.5 px-4">الموظفة</th>
                  <th className="py-3.5 px-4">فريق العمل المخصص</th>
                  <th className="py-3.5 px-4 text-center">الحالة</th>
                  <th className="py-3.5 px-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {customers.map((cust) => {
                  const isPaidFull = cust.remainingAmount <= 0;
                  return (
                    <tr
                      key={cust.id}
                      className="hover:bg-slate-50/70 transition-colors group"
                    >
                      {/* اسم العميل */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-amber-100/70 text-amber-950 font-black text-xs flex items-center justify-center shrink-0 border border-amber-300">
                            {cust.name.slice(0, 1)}
                          </div>
                          <div>
                            <span className="font-extrabold text-slate-900 block leading-tight">
                              {cust.name}
                            </span>
                            {cust.notes && (
                              <span className="text-[11px] text-slate-400 line-clamp-1 mt-0.5" title={cust.notes}>
                                {cust.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* رقم الجوال */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span dir="ltr" className="font-mono text-xs text-slate-700 font-semibold">
                            {cust.phone}
                          </span>
                          <a
                            href={`https://wa.me/${cust.phone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-500 hover:text-emerald-600 p-1 rounded hover:bg-emerald-50 transition-colors"
                            title="محادثة واتساب"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={`tel:${cust.phone}`}
                            className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 transition-colors"
                            title="اتصال هاتفي"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>

                      {/* الخدمة */}
                      <td className="py-3.5 px-4">
                        <span className="text-xs font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                          {cust.service}
                        </span>
                      </td>

                      {/* المبلغ المدفوع */}
                      <td className="py-3.5 px-4">
                        <span className="font-black text-xs text-emerald-600">
                          {formatMoney(cust.paidAmount)}
                        </span>
                      </td>

                      {/* المبلغ المتبقي */}
                      <td className="py-3.5 px-4">
                        {isPaidFull ? (
                          <span className="text-[11px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                            خالص (0)
                          </span>
                        ) : (
                          <span className="font-black text-xs text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/50">
                            {formatMoney(cust.remainingAmount)}
                          </span>
                        )}
                      </td>

                      {/* تاريخ بدأ الاشتراك */}
                      <td className="py-3.5 px-4">
                        <span className="text-xs text-slate-600 font-medium">
                          {formatDateDisplay(cust.startDate)}
                        </span>
                      </td>

                      {/* تاريخ انتهاء الاشتراك */}
                      <td className="py-3.5 px-4">
                        <span className="text-xs text-slate-600 font-medium">
                          {formatDateDisplay(cust.endDate)}
                        </span>
                      </td>

                      {/* الموظفة */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          <span>{cust.employee}</span>
                        </div>
                      </td>

                      {/* فريق العمل المخصص */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1 text-[11px]">
                          {cust.contentWriter && (
                            <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50/80 px-2 py-0.5 rounded border border-emerald-200/50 w-fit">
                              <FileText className="w-3 h-3 text-emerald-600" />
                              <span>الكاتب: {cust.contentWriter}</span>
                            </div>
                          )}
                          {cust.videoEditor && (
                            <div className="flex items-center gap-1.5 text-sky-800 bg-sky-50/80 px-2 py-0.5 rounded border border-sky-200/50 w-fit">
                              <Video className="w-3 h-3 text-sky-600" />
                              <span>المونتير: {cust.videoEditor}</span>
                            </div>
                          )}
                          {cust.designer && (
                            <div className="flex items-center gap-1.5 text-amber-800 bg-amber-50/80 px-2 py-0.5 rounded border border-amber-200/50 w-fit">
                              <Palette className="w-3 h-3 text-amber-600" />
                              <span>المصمم: {cust.designer}</span>
                            </div>
                          )}
                          {cust.adsSpecialist && (
                            <div className="flex items-center gap-1.5 text-purple-800 bg-purple-50/80 px-2 py-0.5 rounded border border-purple-200/50 w-fit">
                              <Megaphone className="w-3 h-3 text-purple-600" />
                              <span>المعلن: {cust.adsSpecialist}</span>
                            </div>
                          )}
                          {!cust.designer && !cust.videoEditor && !cust.contentWriter && !cust.adsSpecialist && (
                            <span className="text-slate-400 italic">غير محدد</span>
                          )}
                        </div>
                      </td>

                      {/* الحالة (Strictly Colored Badges) */}
                      <td className="py-3.5 px-4 text-center">
                        {cust.status === 'جاري' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span>جاري</span>
                          </span>
                        )}
                        {cust.status === 'متوقف' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200/80 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            <span>متوقف</span>
                          </span>
                        )}
                        {cust.status === 'مجدد' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-sky-50 text-sky-700 border border-sky-200/80 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                            <span>مجدد</span>
                          </span>
                        )}
                      </td>

                      {/* الإجراءات (عرض التفاصيل / تعديل / حذف) */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Link
                            to={`/admin/customer-data/${cust.id}`}
                            className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="عرض تفاصيل العميل وجدول النشر"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => handleEditClick(cust)}
                            className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="تعديل بيانات العميل"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteCustomer(cust)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="حذف العميل"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
