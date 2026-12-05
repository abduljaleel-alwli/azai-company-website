import React, { useState, useEffect, useMemo } from 'react';
import useSWR from 'swr';
import {
  Megaphone,
  Plus,
  Search,
  Wallet,
  TrendingDown,
  PiggyBank,
  Calendar,
  Edit3,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  FolderOpen,
  ChevronLeft,
  Save,
  X,
  Receipt,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { adminService } from '@client/services/adminService';
import { useAuth } from '@client/context/AuthContext';
import { useUi } from '@client/context/UiContext';
import {
  AdCampaignRecord,
  AdsClientLedgerResponse,
  AdsClientSummary,
} from '@shared/types';
import { formatCurrency, roundMoney, subMoney } from '@shared/currency';
import { cn } from '@client/lib/utils';
import { Portal } from '@client/components/Portal';

interface AdsBudgetControlPanelProps {
  /** When provided, renders directly in Single-Client Ledger mode for this clientId */
  lockedClientId?: string;
  /** Optional callback when user clicks a client card in master view */
  onOpenClientPage?: (clientId: string) => void;
  /** Optional hook to notify parent views when data mutates */
  onDataChanged?: () => void;
  /** Visual variant to blend into StaffWorkspaceView (olive) or Admin CustomerDetailPage (slate) */
  variant?: 'olive' | 'slate';
}

const AD_PLATFORM_OPTIONS = [
  'Instagram',
  'TikTok',
  'Snapchat',
  'Facebook',
  'Google Ads',
  'YouTube',
  'منصات متعددة',
];

const AD_STATUS_OPTIONS = ['نشط', 'مكتمل', 'متوقف'];

function getTodayDateInput(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getPlusDaysDateInput(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return getTodayDateInput();
  const match = String(iso).match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const d = new Date(iso);
  if (isNaN(d.getTime())) return getTodayDateInput();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatArabicDate(iso?: string | null): string {
  if (!iso) return 'غير محدد';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return String(iso);
  }
}

export const AdsBudgetControlPanel: React.FC<AdsBudgetControlPanelProps> = ({
  lockedClientId,
  onOpenClientPage,
  onDataChanged,
  variant = 'olive',
}) => {
  const { user } = useAuth();
  const { toast, confirm } = useUi();

  const [internalClientId, setInternalClientId] = useState<string | null>(null);
  const activeClientId = lockedClientId || internalClientId;

  const [search, setSearch] = useState('');

  // Add Client Modal State
  const [isAddClientOpen, setIsAddClientOpen] = useState(false);
  const [newClientForm, setNewClientForm] = useState({
    name: '',
    phone: '',
    packageName: '',
    packageBudget: '',
    adsBudget: '',
    notes: '',
  });
  const [isSavingClient, setIsSavingClient] = useState(false);

  // Budget Form inside Client Ledger (or Quick Edit Modal on Grid)
  const [budgetForm, setBudgetForm] = useState({
    clientName: '',
    packageName: '',
    packageBudget: '',
    adsBudget: '',
    notes: '',
  });
  const [isSavingBudget, setIsSavingBudget] = useState(false);
  const [quickEditClient, setQuickEditClient] = useState<AdsClientSummary | null>(null);

  // Ad Campaign Form (Create / Edit)
  const [isCampaignFormOpen, setIsCampaignFormOpen] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [campaignForm, setCampaignForm] = useState({
    title: '',
    platform: 'Instagram',
    startDate: getTodayDateInput(),
    endDate: getPlusDaysDateInput(7),
    budgetSpent: '',
    status: 'نشط',
    notes: '',
  });
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);

  // Fetch Master Clients Summary List (when no lockedClientId or inside master view)
  const {
    data: clientsData,
    isLoading: isClientsLoading,
    mutate: mutateClients,
  } = useSWR<{
    clients: AdsClientSummary[];
    totals: {
      totalClients: number;
      totalPackageBudget: number;
      totalAdsBudget: number;
      totalSpent: number;
      totalRemainingBudget: number;
      totalCampaigns: number;
    };
  }>(
    user?.id && !activeClientId
      ? ['/admin/ad-campaigns/clients', user.id, search]
      : null,
    () => adminService.getAdsClients({ search: search.trim() || undefined }),
    { revalidateOnFocus: true, revalidateOnMount: true }
  );

  // Fetch Focused Client Ledger (when activeClientId is set)
  const {
    data: ledgerData,
    isLoading: isLedgerLoading,
    error: ledgerError,
    mutate: mutateLedger,
  } = useSWR<AdsClientLedgerResponse>(
    user?.id && activeClientId
      ? ['/admin/ad-campaigns/client', user.id, activeClientId]
      : null,
    () => adminService.getClientAdLedger(activeClientId!),
    { revalidateOnFocus: true, revalidateOnMount: true }
  );

  // Sync budgetForm when client ledger loads
  useEffect(() => {
    if (ledgerData?.client) {
      const c = ledgerData.client;
      setBudgetForm({
        clientName: c.name || '',
        packageName: c.packageName || c.service || '',
        packageBudget: String(c.packageBudget ?? 0),
        adsBudget: String(c.adsBudget ?? 0),
        notes: c.userNotes || '',
      });
    }
  }, [ledgerData?.client]);

  const clients = clientsData?.clients || [];
  const totals = clientsData?.totals || {
    totalClients: 0,
    totalPackageBudget: 0,
    totalAdsBudget: 0,
    totalSpent: 0,
    totalRemainingBudget: 0,
    totalCampaigns: 0,
  };

  const refreshAll = async () => {
    await Promise.all([mutateClients(), mutateLedger()]);
    onDataChanged?.();
  };

  const handleSelectClient = (clientId: string) => {
    if (onOpenClientPage && !lockedClientId) {
      onOpenClientPage(clientId);
      return;
    }
    setInternalClientId(clientId);
    setIsCampaignFormOpen(false);
    setEditingCampaignId(null);
  };

  const handleOpenQuickEditClient = (client: AdsClientSummary) => {
    setQuickEditClient(client);
    setBudgetForm({
      clientName: client.name || '',
      packageName: client.packageName || client.service || '',
      packageBudget: String(client.packageBudget ?? 0),
      adsBudget: String(client.adsBudget ?? 0),
      notes: client.userNotes || '',
    });
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientForm.name.trim()) {
      toast('يرجى كتابة اسم العميل', 'error');
      return;
    }
    if (!newClientForm.packageName.trim()) {
      toast('يرجى كتابة اسم الباقة الخاصة بالعميل', 'error');
      return;
    }

    try {
      setIsSavingClient(true);
      const res = await adminService.createAdsClient({
        name: newClientForm.name.trim(),
        phone: newClientForm.phone.trim() || undefined,
        packageName: newClientForm.packageName.trim(),
        packageBudget: roundMoney(Number(newClientForm.packageBudget) || 0),
        adsBudget: roundMoney(Number(newClientForm.adsBudget) || 0),
        notes: newClientForm.notes.trim() || undefined,
      });
      toast('تم إضافة خانة العميل وحفظ ميزانية الباقة والإعلانات بنجاح', 'success');
      setIsAddClientOpen(false);
      setNewClientForm({
        name: '',
        phone: '',
        packageName: '',
        packageBudget: '',
        adsBudget: '',
        notes: '',
      });
      await refreshAll();
      if (res?.client?.id) {
        handleSelectClient(res.client.id);
      }
    } catch (err: any) {
      toast(err?.message || 'فشل إضافة العميل', 'error');
    } finally {
      setIsSavingClient(false);
    }
  };

  const handleSaveClientBudget = async (e: React.FormEvent, targetId?: string) => {
    e.preventDefault();
    const idToUpdate = targetId || activeClientId;
    if (!idToUpdate) return;

    const pkgBudgetVal = Number(budgetForm.packageBudget);
    const adsBudgetVal = Number(budgetForm.adsBudget);

    if (isNaN(pkgBudgetVal) || pkgBudgetVal < 0) {
      toast('يرجى إدخال قيمة صحيحة لميزانية الباقة (صفر أو أكثر)', 'error');
      return;
    }
    if (isNaN(adsBudgetVal) || adsBudgetVal < 0) {
      toast('يرجى إدخال قيمة صحيحة للمبلغ المخصص للإعلانات (صفر أو أكثر)', 'error');
      return;
    }

    try {
      setIsSavingBudget(true);
      await adminService.updateClientAdsBudget(idToUpdate, {
        clientName: budgetForm.clientName.trim() || undefined,
        packageName: budgetForm.packageName.trim() || undefined,
        packageBudget: roundMoney(pkgBudgetVal),
        adsBudget: roundMoney(adsBudgetVal),
        notes: budgetForm.notes,
      });
      toast('تم حفظ ميزانية الباقة والمبلغ المخصص للإعلانات بنجاح', 'success');
      setQuickEditClient(null);
      await refreshAll();
    } catch (err: any) {
      toast(err?.message || 'فشل حفظ الميزانية', 'error');
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleOpenCreateCampaign = () => {
    setEditingCampaignId(null);
    setCampaignForm({
      title: '',
      platform: 'Instagram',
      startDate: getTodayDateInput(),
      endDate: getPlusDaysDateInput(7),
      budgetSpent: '',
      status: 'نشط',
      notes: '',
    });
    setIsCampaignFormOpen(true);
  };

  const handleOpenEditCampaign = (c: AdCampaignRecord) => {
    setEditingCampaignId(c.id);
    setCampaignForm({
      title: c.title || '',
      platform: c.platform || 'Instagram',
      startDate: toDateInputValue(c.startDate),
      endDate: toDateInputValue(c.endDate),
      budgetSpent: String(c.budgetSpent ?? 0),
      status: c.status || 'نشط',
      notes: c.notes || '',
    });
    setIsCampaignFormOpen(true);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClientId) return;

    const spentNum = Number(campaignForm.budgetSpent);
    if (campaignForm.budgetSpent === '' || isNaN(spentNum) || spentNum < 0) {
      toast('يرجى إدخال الميزانية التي تم صرفها للإعلان بشكل صحيح', 'error');
      return;
    }
    if (!campaignForm.startDate) {
      toast('يرجى تحديد موعد إنشاء الإعلان', 'error');
      return;
    }
    if (!campaignForm.endDate) {
      toast('يرجى تحديد تاريخ انتهاء الإعلان', 'error');
      return;
    }
    if (campaignForm.endDate < campaignForm.startDate) {
      toast('تاريخ الانتهاء يجب أن يكون في نفس يوم الإنشاء أو بعده', 'error');
      return;
    }

    try {
      setIsSavingCampaign(true);
      const payload = {
        title: campaignForm.title.trim() || undefined,
        platform: campaignForm.platform,
        budgetSpent: roundMoney(spentNum),
        startDate: campaignForm.startDate,
        endDate: campaignForm.endDate,
        status: campaignForm.status,
        notes: campaignForm.notes.trim() || undefined,
      };

      if (editingCampaignId) {
        await adminService.updateAdCampaignItem(editingCampaignId, payload);
        toast('تم تعديل الإعلان وإعادة احتساب الميزانية المتبقية بنجاح', 'success');
      } else {
        await adminService.createClientAdCampaign(activeClientId, payload);
        toast('تم إنشاء الإعلان وخصم الميزانية المصروفة من المبلغ الإجمالي بنجاح', 'success');
      }

      setIsCampaignFormOpen(false);
      setEditingCampaignId(null);
      await refreshAll();
    } catch (err: any) {
      toast(err?.message || 'فشل حفظ بيانات الإعلان', 'error');
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const handleDeleteCampaign = async (c: AdCampaignRecord) => {
    const ok = await confirm({
      title: `حذف ${c.title || `إعلان #${String(c.serialNumber).padStart(2, '0')}`}`,
      message: `هل تريد حذف هذا الإعلان؟ سيتم استرجاع قيمة (${formatCurrency(c.budgetSpent)}) تلقائياً إلى الميزانية المتبقية للعميل.`,
      confirmLabel: 'نعم، حذف وإعادة الاحتساب',
      cancelLabel: 'إلغاء',
    });
    if (!ok) return;

    try {
      await adminService.deleteAdCampaignItem(c.id);
      toast('تم حذف الإعلان وإرجاع المبلغ المصروف إلى رصيد الإعلانات المتبقي', 'success');
      await refreshAll();
    } catch (err: any) {
      toast(err?.message || 'فشل حذف الإعلان', 'error');
    }
  };

  // Live deduction preview inside Campaign form
  const ledgerSummary = ledgerData?.summary;
  const currentEditingRecord = useMemo(
    () =>
      editingCampaignId
        ? (ledgerData?.campaigns || []).find((c) => c.id === editingCampaignId) || null
        : null,
    [editingCampaignId, ledgerData?.campaigns]
  );

  const previewDeduction = useMemo(() => {
    if (!ledgerSummary) return null;
    const baseRemaining = currentEditingRecord
      ? subMoney(
          ledgerSummary.adsBudget,
          subMoney(ledgerSummary.totalSpent, currentEditingRecord.budgetSpent)
        )
      : ledgerSummary.remainingBudget;
    const spentInput = roundMoney(Number(campaignForm.budgetSpent) || 0);
    const afterRemaining = subMoney(baseRemaining, spentInput);
    return {
      beforeRemaining: baseRemaining,
      spentInput,
      afterRemaining,
      willExceed: afterRemaining < 0,
    };
  }, [ledgerSummary, currentEditingRecord, campaignForm.budgetSpent]);

  const cardSurface =
    variant === 'slate'
      ? 'bg-white border-slate-200/80'
      : 'bg-white border-[#dbe4cc]';

  // =========================================================================
  // VIEW A: SINGLE CLIENT ADS BUDGET & CAMPAIGNS LEDGER
  // =========================================================================
  if (activeClientId) {
    const client = ledgerData?.client;
    const summary = ledgerData?.summary;
    const campaigns = ledgerData?.campaigns || [];

    return (
      <div className="space-y-6" dir="rtl">
        {/* Back button when navigated internally inside Master Ads tab */}
        {!lockedClientId && (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setInternalClientId(null);
                setIsCampaignFormOpen(false);
                setEditingCampaignId(null);
              }}
              className="px-4 py-2 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى لوحة كل العملاء وميزانياتهم</span>
            </button>

            <button
              type="button"
              onClick={() => mutateLedger()}
              className="px-3.5 py-2 bg-white hover:bg-[#f4f7ee] text-[#253214] border border-[#cad6b5] rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isLedgerLoading && 'animate-spin')} />
              <span>تحديث السجل</span>
            </button>
          </div>
        )}

        {isLedgerLoading && !client ? (
          <div className={cn('rounded-2xl sm:rounded-[2rem] border p-12 text-center space-y-3', cardSurface)}>
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#65842e]" />
            <p className="text-sm font-black text-[#18220b]">جاري تحميل ميزانية الإعلانات وسجل الحملات...</p>
          </div>
        ) : ledgerError || !client || !summary ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-10 text-center space-y-3">
            <AlertCircle className="w-9 h-9 text-rose-600 mx-auto" />
            <p className="text-sm font-black text-[#18220b]">تعذر تحميل سجل إعلانات العميل</p>
            <p className="text-xs text-[#5e7042]">تأكد من إسناد العميل لحسابك أو أعد المحاولة.</p>
          </div>
        ) : (
          <>
            {/* 1. CLIENT PACKAGE BUDGET & ALLOCATED ADS BUDGET SETUP + 4 KPIs */}
            <div className={cn('rounded-2xl sm:rounded-[2rem] border p-4 sm:p-6 md:p-7 shadow-xs space-y-6', cardSurface)}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e5ecda] pb-5">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#253214] text-[#fbd700] flex items-center justify-center shrink-0 shadow-xs">
                    <Wallet className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg sm:text-xl font-black text-[#18220b]">
                        سجل ميزانيات وإعلانات العميل: {client.name}
                      </h2>
                      <span className="px-2.5 py-0.5 bg-[#eef4e2] text-[#354b16] border border-[#c7d8a7] rounded-full text-[11px] font-black">
                        {client.packageName}
                      </span>
                    </div>
                    <p className="text-xs text-[#5e7042] font-medium mt-1">
                      حدّد ميزانية الباقة والمبلغ المخصص للإعلانات أولاً، ثم أنشئ الإعلانات ليتم خصم كل ميزانية مصروفة تلقائياً من الإجمالي.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenCreateCampaign}
                  className="px-5 py-2.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{campaigns.length === 0 ? 'إنشاء أول إعلان' : 'إنشاء إعلان جديد'}</span>
                </button>
              </div>

              {/* 4 Live Financial Ledger KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-2xl bg-[#f8faf3] border border-[#dbe4cc] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#5e7042]">ميزانية الباقة الكلية</span>
                    <PiggyBank className="w-4 h-4 text-[#65842e]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-[#18220b] tabular-nums">
                    {formatCurrency(summary.packageBudget)}
                  </div>
                  <span className="text-[10px] text-[#647649] block truncate">{client.packageName}</span>
                </div>

                <div className="p-4 rounded-2xl bg-[#fef9dc]/75 border border-[#ebd776] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#7a5d00]">المبلغ المخصص للإعلانات</span>
                    <Wallet className="w-4 h-4 text-[#9c7800]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-[#18220b] tabular-nums">
                    {formatCurrency(summary.adsBudget)}
                  </div>
                  <span className="text-[10px] text-[#7a5d00] block">الإجمالي المرصود للصرف</span>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-900">إجمالي الميزانية المصروفة</span>
                    <TrendingDown className="w-4 h-4 text-amber-700" />
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-amber-950 tabular-nums">
                    {formatCurrency(summary.totalSpent)}
                  </div>
                  <span className="text-[10px] text-amber-800 block tabular-nums">
                    مجموع {summary.campaignsCount} إعلانات مسجلة
                  </span>
                </div>

                <div
                  className={cn(
                    'p-4 rounded-2xl border space-y-1',
                    summary.isOverBudget
                      ? 'bg-rose-50 border-rose-300'
                      : 'bg-emerald-50/80 border-emerald-200'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'text-[11px] font-bold',
                        summary.isOverBudget ? 'text-rose-800' : 'text-emerald-900'
                      )}
                    >
                      المتبقي بعد الخصم
                    </span>
                    {summary.isOverBudget ? (
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    )}
                  </div>
                  <div
                    className={cn(
                      'text-xl sm:text-2xl font-black tabular-nums',
                      summary.isOverBudget ? 'text-rose-700' : 'text-emerald-800'
                    )}
                  >
                    {formatCurrency(summary.remainingBudget)}
                  </div>
                  <span
                    className={cn(
                      'text-[10px] font-bold block',
                      summary.isOverBudget ? 'text-rose-700' : 'text-emerald-700'
                    )}
                  >
                    {summary.isOverBudget
                      ? 'تنبيه: تجاوز المصروف للميزانية المخصصة'
                      : `نسبة الاستهلاك: ${summary.utilizationPercent}%`}
                  </span>
                </div>
              </div>

              {/* Spend Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#4b5d31]">
                  <span>مؤشر صرف الميزانية المخصصة للإعلانات</span>
                  <span className="tabular-nums">
                    {formatCurrency(summary.totalSpent)} / {formatCurrency(summary.adsBudget)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#eef4e2] overflow-hidden border border-[#dbe4cc]">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-500',
                      summary.isOverBudget
                        ? 'bg-rose-600'
                        : summary.utilizationPercent >= 85
                        ? 'bg-amber-500'
                        : 'bg-[#5b7827]'
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, summary.utilizationPercent))}%` }}
                  />
                </div>
              </div>

              {/* Editable Package & Allocated Ads Budget Form */}
              <form
                onSubmit={(e) => handleSaveClientBudget(e)}
                className="p-4 sm:p-5 rounded-2xl bg-[#f7faf0] border border-[#c7d8a7] space-y-4"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#65842e]" />
                    <h3 className="text-sm font-black text-[#18220b]">
                      تحديد باقة العميل والمبلغ المخصص للإعلانات
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold text-[#5e7042]">
                    الخطوة 1: راجع ميزانية الباقة وأدخل المبلغ المخصص للإعلانات
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end">
                  <div>
                    <label className="text-[11px] font-black text-[#2b3b14] block mb-1">
                      اسم العميل
                    </label>
                    <input
                      type="text"
                      value={budgetForm.clientName}
                      onChange={(e) => setBudgetForm((p) => ({ ...p, clientName: e.target.value }))}
                      placeholder="اسم العميل"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b] focus:outline-none focus:border-[#65842e]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-black text-[#2b3b14] block mb-1">
                      اسم الباقة الخاصة بالعميل
                    </label>
                    <input
                      type="text"
                      value={budgetForm.packageName}
                      onChange={(e) => setBudgetForm((p) => ({ ...p, packageName: e.target.value }))}
                      placeholder="مثال: الباقة الذهبية"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b] focus:outline-none focus:border-[#65842e]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-black text-[#2b3b14] block mb-1">
                      ميزانية الباقة الكلية (شيكل)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={budgetForm.packageBudget}
                      onChange={(e) =>
                        setBudgetForm((p) => ({ ...p, packageBudget: e.target.value }))
                      }
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-xs font-black text-[#18220b] tabular-nums focus:outline-none focus:border-[#65842e]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-black text-[#7a5d00] block mb-1">
                      المبلغ المخصص للإعلانات (شيكل) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={budgetForm.adsBudget}
                      onChange={(e) => setBudgetForm((p) => ({ ...p, adsBudget: e.target.value }))}
                      placeholder="أدخل المبلغ المخصص للإعلانات"
                      className="w-full px-3.5 py-2.5 bg-[#fef9dc]/60 border-2 border-[#d9b826] rounded-xl text-xs font-black text-[#18220b] tabular-nums focus:outline-none focus:border-[#253214]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                  <input
                    type="text"
                    value={budgetForm.notes}
                    onChange={(e) => setBudgetForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="ملاحظات إضافية عن الباقة أو توزيع ميزانية الإعلانات (اختياري)..."
                    className="flex-1 px-3.5 py-2 bg-white border border-[#cad6b5] rounded-xl text-xs font-medium text-[#18220b] focus:outline-none focus:border-[#65842e]"
                  />

                  <button
                    type="submit"
                    disabled={isSavingBudget}
                    className="px-5 py-2.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {isSavingBudget ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>حفظ الباقة والميزانية المخصصة</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 2. CREATE / EDIT AD CAMPAIGN FORM */}
            {isCampaignFormOpen && (
              <form
                onSubmit={handleSaveCampaign}
                className="bg-white rounded-2xl sm:rounded-[2rem] border-2 border-[#253214] p-4 sm:p-6 md:p-7 shadow-md space-y-5 animate-in fade-in duration-300"
              >
                <div className="flex items-center justify-between gap-3 border-b border-[#e5ecda] pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center">
                      <Megaphone className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-[#18220b]">
                        {editingCampaignId
                          ? 'تعديل الإعلان وإعادة احتساب الخصم'
                          : campaigns.length === 0
                          ? 'إنشاء أول إعلان للعميل وخصم الميزانية'
                          : 'إنشاء إعلان جديد وخصم ميزانيته'}
                      </h3>
                      <p className="text-[11px] text-[#5e7042]">
                        الخطوة 2: أدخل موعد الإنشاء، تاريخ الانتهاء، والميزانية المصروفة ليتم خصمها تلقائياً من الإجمالي.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCampaignFormOpen(false);
                      setEditingCampaignId(null);
                    }}
                    className="p-2 rounded-xl bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-black text-[#18220b] block mb-1.5">
                      اسم / عنوان الإعلان
                    </label>
                    <input
                      type="text"
                      value={campaignForm.title}
                      onChange={(e) => setCampaignForm((p) => ({ ...p, title: e.target.value }))}
                      placeholder="مثال: إعلان حملة التفاعل الأولى"
                      className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b] focus:outline-none focus:border-[#65842e]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-[#18220b] block mb-1.5">
                      المنصة الإعلانية
                    </label>
                    <select
                      value={campaignForm.platform}
                      onChange={(e) => setCampaignForm((p) => ({ ...p, platform: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b] focus:outline-none focus:border-[#65842e] cursor-pointer"
                    >
                      {AD_PLATFORM_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-black text-[#18220b] block mb-1.5">
                      حالة الإعلان
                    </label>
                    <select
                      value={campaignForm.status}
                      onChange={(e) => setCampaignForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b] focus:outline-none focus:border-[#65842e] cursor-pointer"
                    >
                      {AD_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-black text-[#18220b] block mb-1.5">
                      موعد الإنشاء *
                    </label>
                    <input
                      type="date"
                      required
                      value={campaignForm.startDate}
                      onChange={(e) =>
                        setCampaignForm((p) => ({ ...p, startDate: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-mono font-bold text-[#18220b] focus:outline-none focus:border-[#65842e]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-[#18220b] block mb-1.5">
                      تاريخ الانتهاء *
                    </label>
                    <input
                      type="date"
                      required
                      min={campaignForm.startDate}
                      value={campaignForm.endDate}
                      onChange={(e) => setCampaignForm((p) => ({ ...p, endDate: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-mono font-bold text-[#18220b] focus:outline-none focus:border-[#65842e]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-[#7a5d00] block mb-1.5">
                      الميزانية التي تم صرفها (شيكل) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={campaignForm.budgetSpent}
                      onChange={(e) =>
                        setCampaignForm((p) => ({ ...p, budgetSpent: e.target.value }))
                      }
                      placeholder="مثال: 250"
                      className="w-full px-3.5 py-2.5 bg-[#fef9dc]/70 border-2 border-[#d9b826] rounded-xl text-xs font-black text-[#18220b] tabular-nums focus:outline-none focus:border-[#253214]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black text-[#18220b] block mb-1.5">
                    ملاحظات وتفاصيل الإعلان (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    value={campaignForm.notes}
                    onChange={(e) => setCampaignForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="اكتب الهدف الإعلاني أو الجمهور المستهدف أو ملاحظات النتائج..."
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-medium text-[#18220b] focus:outline-none focus:border-[#65842e]"
                  />
                </div>

                {/* Live Deduction Calculator Strip */}
                {previewDeduction && (
                  <div
                    className={cn(
                      'p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs',
                      previewDeduction.willExceed
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-[#f3f7eb] border-[#c7d8a7] text-[#18220b]'
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-4">
                      <span>
                        المتبقي قبل الخصم:{' '}
                        <strong className="tabular-nums">
                          {formatCurrency(previewDeduction.beforeRemaining)}
                        </strong>
                      </span>
                      <span className="text-amber-800">
                        المبلغ المخصوم لهذا الإعلان:{' '}
                        <strong className="tabular-nums">
                          - {formatCurrency(previewDeduction.spentInput)}
                        </strong>
                      </span>
                      <span>
                        المتبقي النهائي بعد الخصم:{' '}
                        <strong
                          className={cn(
                            'tabular-nums text-sm',
                            previewDeduction.willExceed ? 'text-rose-700' : 'text-emerald-700'
                          )}
                        >
                          {formatCurrency(previewDeduction.afterRemaining)}
                        </strong>
                      </span>
                    </div>

                    {previewDeduction.willExceed && (
                      <span className="text-[11px] font-black text-rose-700 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        تنبيه: قيمة الصرف تتجاوز المتبقي من الميزانية المخصصة للإعلانات!
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#e5ecda]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCampaignFormOpen(false);
                      setEditingCampaignId(null);
                    }}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingCampaign}
                    className="px-6 py-2.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
                  >
                    {isSavingCampaign ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      {editingCampaignId ? 'حفظ التعديلات' : 'حفظ الإعلان وخصم الميزانية'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* 3. FULL LOG OF ALL AD CAMPAIGNS & BUDGET DEDUCTIONS */}
            <div className={cn('rounded-2xl sm:rounded-[2rem] border p-4 sm:p-6 md:p-7 shadow-xs space-y-5', cardSurface)}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e5ecda] pb-4">
                <div className="flex items-center gap-2.5">
                  <Receipt className="w-5 h-5 text-[#65842e]" />
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-[#18220b]">
                      سجل الإعلانات والميزانيات المصروفة ({campaigns.length})
                    </h3>
                    <p className="text-[11px] text-[#5e7042]">
                      يتم توثيق كل إعلان وموعد إنشائه وتاريخ انتهائه والمبلغ المصروف وخصمه من إجمالي الميزانية المخصصة
                    </p>
                  </div>
                </div>

                {!isCampaignFormOpen && (
                  <button
                    type="button"
                    onClick={handleOpenCreateCampaign}
                    className="px-4 py-2 bg-[#eef4e2] hover:bg-[#e1ecd0] text-[#253214] border border-[#c7d8a7] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ إضافة إعلان للسجل</span>
                  </button>
                )}
              </div>

              {campaigns.length === 0 ? (
                <div className="p-10 text-center bg-[#f8faf3] rounded-2xl border border-dashed border-[#cad6b5] space-y-3">
                  <Megaphone className="w-10 h-10 text-[#65842e] mx-auto" />
                  <h4 className="text-sm font-black text-[#18220b]">
                    لا توجد إعلانات مسجلة لهذا العميل حتى الآن
                  </h4>
                  <p className="text-xs text-[#5e7042] max-w-md mx-auto">
                    بعد حفظ المبلغ المخصص للإعلانات أعلاه، اضغط على الزر التالي لإنشاء أول إعلان وتحديد موعد الإنشاء وتاريخ الانتهاء والميزانية المصروفة.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateCampaign}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إنشاء أول إعلان الآن</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden lg:block overflow-x-auto rounded-2xl border border-[#dbe4cc]">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-[#f4f7ee] border-b border-[#dbe4cc] text-[11px] font-black text-[#354b16]">
                          <th className="py-3.5 px-4">#</th>
                          <th className="py-3.5 px-4">اسم الإعلان والمنصة</th>
                          <th className="py-3.5 px-4">موعد الإنشاء</th>
                          <th className="py-3.5 px-4">تاريخ الانتهاء</th>
                          <th className="py-3.5 px-4">الميزانية المصروفة</th>
                          <th className="py-3.5 px-4">المتبقي بعد الخصم</th>
                          <th className="py-3.5 px-4">الحالة</th>
                          <th className="py-3.5 px-4 text-center">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef3e3] text-xs">
                        {campaigns.map((camp) => (
                          <tr key={camp.id} className="hover:bg-[#fbfcf8] transition">
                            <td className="py-3.5 px-4 font-mono font-black text-[#18220b]">
                              #{String(camp.serialNumber).padStart(2, '0')}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-black text-[#18220b]">{camp.title}</div>
                              <div className="text-[11px] text-[#5e7042] flex items-center gap-2 mt-0.5 flex-wrap">
                                {camp.platform && (
                                  <span className="px-2 py-0.5 bg-[#eef4e2] rounded-md font-bold text-[#354b16]">
                                    {camp.platform}
                                  </span>
                                )}
                                {camp.notes && <span className="truncate max-w-xs">{camp.notes}</span>}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#2b3b14] whitespace-nowrap">
                              {formatArabicDate(camp.startDate)}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#2b3b14] whitespace-nowrap">
                              {formatArabicDate(camp.endDate)}
                            </td>
                            <td className="py-3.5 px-4 font-black text-amber-800 tabular-nums whitespace-nowrap">
                              - {formatCurrency(camp.budgetSpent)}
                            </td>
                            <td
                              className={cn(
                                'py-3.5 px-4 font-black tabular-nums whitespace-nowrap',
                                (camp.remainingAfter ?? 0) < 0 ? 'text-rose-700' : 'text-emerald-700'
                              )}
                            >
                              {formatCurrency(camp.remainingAfter ?? 0)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={cn(
                                  'px-2.5 py-1 rounded-lg text-[11px] font-black border',
                                  camp.status === 'مكتمل'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : camp.status === 'متوقف'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-[#fef9dc] text-[#7a5d00] border-[#ebd776]'
                                )}
                              >
                                {camp.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditCampaign(camp)}
                                  className="p-2 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl cursor-pointer transition"
                                  title="تعديل الإعلان"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCampaign(camp)}
                                  className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl cursor-pointer transition"
                                  title="حذف الإعلان"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile & Tablet Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden">
                    {campaigns.map((camp) => (
                      <div
                        key={camp.id}
                        className="p-4 rounded-2xl bg-[#fbfcf8] border border-[#dbe4cc] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 text-[11px] font-bold text-[#5e7042]">
                              <span className="font-mono font-black bg-[#eef4e2] text-[#18220b] px-2 py-0.5 rounded-md">
                                #{String(camp.serialNumber).padStart(2, '0')}
                              </span>
                              {camp.platform && <span>{camp.platform}</span>}
                            </div>
                            <h4 className="text-sm font-black text-[#18220b] mt-1">{camp.title}</h4>
                          </div>
                          <span
                            className={cn(
                              'px-2.5 py-1 rounded-lg text-[10px] font-black border shrink-0',
                              camp.status === 'مكتمل'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : camp.status === 'متوقف'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-[#fef9dc] text-[#7a5d00] border-[#ebd776]'
                            )}
                          >
                            {camp.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-white p-3 rounded-xl border border-[#e5ecda]">
                          <div>
                            <span className="text-[#647649] block">موعد الإنشاء:</span>
                            <strong className="text-[#18220b]">
                              {formatArabicDate(camp.startDate)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#647649] block">تاريخ الانتهاء:</span>
                            <strong className="text-[#18220b]">
                              {formatArabicDate(camp.endDate)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-amber-800 block">الميزانية المصروفة:</span>
                            <strong className="text-amber-900 font-black tabular-nums">
                              - {formatCurrency(camp.budgetSpent)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#647649] block">المتبقي بعد الخصم:</span>
                            <strong
                              className={cn(
                                'font-black tabular-nums',
                                (camp.remainingAfter ?? 0) < 0 ? 'text-rose-700' : 'text-emerald-700'
                              )}
                            >
                              {formatCurrency(camp.remainingAfter ?? 0)}
                            </strong>
                          </div>
                        </div>

                        {camp.notes && (
                          <p className="text-xs text-[#4b5d31] bg-[#f4f7ee] p-2.5 rounded-xl">
                            {camp.notes}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e5ecda]">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCampaign(camp)}
                            className="px-3 py-1.5 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCampaign(camp)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW B: MASTER ADS CONTROL PANEL (PER-CLIENT CARDS & BUDGET SLOTS)
  // =========================================================================
  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Card */}
      <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#e5ecda] pb-5">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#18220b] flex items-center gap-2.5">
              <Megaphone className="w-5 h-5 text-[#65842e]" />
              <span>لوحة تحكم الإعلانات وميزانيات العملاء</span>
            </h2>
            <p className="text-xs text-[#5e7042] font-medium mt-1">
              خانة مستقلة لكل عميل توضح اسمه، باقته وميزانيتها، المبلغ المخصص للإعلانات، وسجل كل إعلان وميزانيته المصروفة مع الخصم التلقائي.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#647649] absolute right-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder="ابحث باسم العميل أو الباقة..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full text-xs font-bold pr-10 pl-3 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] placeholder-slate-400 focus:outline-none focus:border-[#84a442]"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsAddClientOpen(true)}
              className="px-4 py-2.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-2 shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ إضافة خانة عميل وميزانية</span>
            </button>
          </div>
        </div>

        {/* 4 Global Budget Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-2xl bg-[#f8faf3] border border-[#dbe4cc] flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-[#647649] block">
                إجمالي ميزانيات الباقات
              </span>
              <span className="text-lg sm:text-xl font-black text-[#18220b] tabular-nums mt-0.5 block">
                {formatCurrency(totals.totalPackageBudget)}
              </span>
            </div>
            <PiggyBank className="w-6 h-6 text-[#65842e]" />
          </div>

          <div className="p-4 rounded-2xl bg-[#fef9dc]/75 border border-[#ebd776] flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-[#7a5d00] block">
                المخصص للإعلانات
              </span>
              <span className="text-lg sm:text-xl font-black text-[#18220b] tabular-nums mt-0.5 block">
                {formatCurrency(totals.totalAdsBudget)}
              </span>
            </div>
            <Wallet className="w-6 h-6 text-[#9c7800]" />
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-amber-900 block">
                إجمالي المصروف ({totals.totalCampaigns} إعلان)
              </span>
              <span className="text-lg sm:text-xl font-black text-amber-950 tabular-nums mt-0.5 block">
                {formatCurrency(totals.totalSpent)}
              </span>
            </div>
            <TrendingDown className="w-6 h-6 text-amber-700" />
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-emerald-900 block">
                إجمالي المتبقي للإعلانات
              </span>
              <span
                className={cn(
                  'text-lg sm:text-xl font-black tabular-nums mt-0.5 block',
                  totals.totalRemainingBudget < 0 ? 'text-rose-700' : 'text-emerald-800'
                )}
              >
                {formatCurrency(totals.totalRemainingBudget)}
              </span>
            </div>
            <CheckCircle2 className="w-6 h-6 text-emerald-700" />
          </div>
        </div>

        {/* Per-Client Cards Grid */}
        {isClientsLoading ? (
          <div className="p-14 text-center text-[#5e7042] font-bold text-sm">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#65842e]" />
            جاري تحميل خانات العملاء وميزانيات الإعلانات...
          </div>
        ) : clients.length === 0 ? (
          <div className="p-12 text-center bg-[#f7faf0] rounded-2xl border border-dashed border-[#cad6b5] space-y-3">
            <Megaphone className="w-10 h-10 text-[#7a8f54] mx-auto" />
            <p className="text-sm font-black text-[#18220b]">
              لا يوجد عملاء مضافون في لوحة الإعلانات حالياً
            </p>
            <p className="text-xs text-[#5e7042]">
              أضف خانة عميل جديدة مع اسم الباقة وميزانيتها للبدء في تخصيص ميزانية الإعلانات وتسجيل الحملات.
            </p>
            <button
              type="button"
              onClick={() => setIsAddClientOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#253214] text-[#fbd700] rounded-xl text-xs font-black cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة أول عميل</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {clients.map((client) => (
              <div
                key={client.id}
                className="p-5 rounded-2xl bg-[#fbfcf8] hover:bg-white border border-[#dbe4cc] hover:border-[#8eb24b] transition-all flex flex-col justify-between space-y-4 shadow-2xs hover:shadow-md"
              >
                <div className="space-y-4">
                  {/* Top Client Name + Package Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                        <span className="text-[10px] font-black text-[#354b16] bg-[#eef4e2] border border-[#c7d8a7] px-2.5 py-0.5 rounded-full truncate max-w-full">
                          {client.packageName}
                        </span>
                        <span className="text-[10px] font-black text-[#7a5d00] bg-[#fef9dc] border border-[#ebd776] px-2 py-0.5 rounded-full tabular-nums">
                          {client.campaignsCount} إعلانات
                        </span>
                      </div>
                      <h3 className="text-base font-black text-[#18220b] truncate">
                        {client.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenQuickEditClient(client)}
                      className="p-2 rounded-xl bg-white hover:bg-[#eef4e2] text-[#354b16] border border-[#dbe4cc] cursor-pointer shrink-0"
                      title="تعديل بيانات الباقة والميزانية"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 2x2 Budget & Spend Matrix */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-white border border-[#e5ecda]">
                      <span className="text-[10px] text-[#647649] font-bold block">
                        ميزانية الباقة
                      </span>
                      <span className="text-sm font-black text-[#18220b] tabular-nums">
                        {formatCurrency(client.packageBudget)}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#fef9dc]/70 border border-[#ebd776]">
                      <span className="text-[10px] text-[#7a5d00] font-bold block">
                        المخصص للإعلانات
                      </span>
                      <span className="text-sm font-black text-[#18220b] tabular-nums">
                        {formatCurrency(client.adsBudget)}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/80">
                      <span className="text-[10px] text-amber-900 font-bold block">
                        المصروف الفعلي
                      </span>
                      <span className="text-sm font-black text-amber-950 tabular-nums">
                        {formatCurrency(client.totalSpent)}
                      </span>
                    </div>

                    <div
                      className={cn(
                        'p-2.5 rounded-xl border',
                        client.isOverBudget
                          ? 'bg-rose-50 border-rose-200'
                          : 'bg-emerald-50/70 border-emerald-200'
                      )}
                    >
                      <span
                        className={cn(
                          'text-[10px] font-bold block',
                          client.isOverBudget ? 'text-rose-800' : 'text-emerald-900'
                        )}
                      >
                        المتبقي بعد الخصم
                      </span>
                      <span
                        className={cn(
                          'text-sm font-black tabular-nums',
                          client.isOverBudget ? 'text-rose-700' : 'text-emerald-800'
                        )}
                      >
                        {formatCurrency(client.remainingBudget)}
                      </span>
                    </div>
                  </div>

                  {/* Mini Progress Bar */}
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[#eef4e2] overflow-hidden border border-[#dbe4cc]">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          client.isOverBudget
                            ? 'bg-rose-600'
                            : client.utilizationPercent >= 85
                            ? 'bg-amber-500'
                            : 'bg-[#5b7827]'
                        )}
                        style={{
                          width: `${Math.min(100, Math.max(0, client.utilizationPercent))}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#5e7042] font-bold">
                      <span>الاستهلاك: {client.utilizationPercent}%</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatArabicDate(client.endDate)}
                      </span>
                    </div>
                  </div>

                  {/* Recent Campaigns Preview */}
                  {client.campaigns && client.campaigns.length > 0 && (
                    <div className="p-3 rounded-xl bg-white border border-[#e5ecda] space-y-1.5">
                      <span className="text-[10px] font-black text-[#354b16] block">
                        آخر الإعلانات المسجلة:
                      </span>
                      {client.campaigns.slice(0, 2).map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 text-[11px] border-t border-[#f0f4e8] pt-1.5 first:border-t-0 first:pt-0"
                        >
                          <span className="truncate font-bold text-[#18220b]">{c.title}</span>
                          <span className="font-black text-amber-800 tabular-nums shrink-0">
                            - {formatCurrency(c.budgetSpent)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Open Client Ads Ledger Button */}
                <button
                  type="button"
                  onClick={() => handleSelectClient(client.id)}
                  className="w-full py-2.5 px-4 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>فتح صفحة العميل وإدارة الإعلانات</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ADD NEW CLIENT MODAL */}
      {isAddClientOpen && (
        <Portal>
          <div
            className="fixed inset-0 z-50 bg-[#18220b]/60 backdrop-blur-xs flex items-center justify-center p-4"
            dir="rtl"
          >
            <form
              onSubmit={handleCreateClient}
              className="bg-white rounded-3xl border border-[#dbe4cc] shadow-2xl w-full max-w-lg p-5 sm:p-7 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#e5ecda] pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-black text-[#18220b]">
                    إضافة خانة عميل وميزانية الباقة
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddClientOpen(false)}
                  className="p-1.5 rounded-lg bg-[#f4f7ee] text-[#253214] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    اسم العميل *
                  </label>
                  <input
                    type="text"
                    required
                    value={newClientForm.name}
                    onChange={(e) => setNewClientForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="اكتب اسم العميل أو المتجر"
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b]"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    الباقة الخاصة بالعميل *
                  </label>
                  <input
                    type="text"
                    required
                    value={newClientForm.packageName}
                    onChange={(e) =>
                      setNewClientForm((p) => ({ ...p, packageName: e.target.value }))
                    }
                    placeholder="مثال: الباقة الشاملة"
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b]"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    رقم الهاتف (اختياري)
                  </label>
                  <input
                    type="text"
                    value={newClientForm.phone}
                    onChange={(e) => setNewClientForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="059..."
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-mono text-[#18220b]"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    ميزانية الباقة الكلية (شيكل) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={newClientForm.packageBudget}
                    onChange={(e) =>
                      setNewClientForm((p) => ({ ...p, packageBudget: e.target.value }))
                    }
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-black text-[#18220b]"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-[#7a5d00] block mb-1">
                    المبلغ المخصص للإعلانات (شيكل)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newClientForm.adsBudget}
                    onChange={(e) =>
                      setNewClientForm((p) => ({ ...p, adsBudget: e.target.value }))
                    }
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 bg-[#fef9dc]/60 border-2 border-[#d9b826] rounded-xl text-xs font-black text-[#18220b]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    ملاحظات إضافية (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    value={newClientForm.notes}
                    onChange={(e) => setNewClientForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="أي ملاحظات حول باقة العميل..."
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs text-[#18220b]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#e5ecda]">
                <button
                  type="button"
                  onClick={() => setIsAddClientOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSavingClient}
                  className="px-5 py-2.5 bg-[#253214] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSavingClient ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>حفظ وفتح صفحة العميل</span>
                </button>
              </div>
            </form>
          </div>
        </Portal>
      )}

      {/* QUICK EDIT CLIENT PACKAGE & BUDGET MODAL */}
      {quickEditClient && (
        <Portal>
          <div
            className="fixed inset-0 z-50 bg-[#18220b]/60 backdrop-blur-xs flex items-center justify-center p-4"
            dir="rtl"
          >
            <form
              onSubmit={(e) => handleSaveClientBudget(e, quickEditClient.id)}
              className="bg-white rounded-3xl border border-[#dbe4cc] shadow-2xl w-full max-w-lg p-5 sm:p-7 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#e5ecda] pb-4">
                <h3 className="text-base font-black text-[#18220b]">
                  تعديل الباقة والميزانية: {quickEditClient.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setQuickEditClient(null)}
                  className="p-1.5 rounded-lg bg-[#f4f7ee] text-[#253214] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    اسم العميل
                  </label>
                  <input
                    type="text"
                    required
                    value={budgetForm.clientName}
                    onChange={(e) => setBudgetForm((p) => ({ ...p, clientName: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    اسم الباقة الخاصة بالعميل
                  </label>
                  <input
                    type="text"
                    required
                    value={budgetForm.packageName}
                    onChange={(e) => setBudgetForm((p) => ({ ...p, packageName: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b]"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-[#18220b] block mb-1">
                    ميزانية الباقة (شيكل)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={budgetForm.packageBudget}
                    onChange={(e) =>
                      setBudgetForm((p) => ({ ...p, packageBudget: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-xs font-black text-[#18220b]"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-[#7a5d00] block mb-1">
                    المبلغ المخصص للإعلانات (شيكل)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={budgetForm.adsBudget}
                    onChange={(e) => setBudgetForm((p) => ({ ...p, adsBudget: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-[#fef9dc]/60 border-2 border-[#d9b826] rounded-xl text-xs font-black text-[#18220b]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#e5ecda]">
                <button
                  type="button"
                  onClick={() => setQuickEditClient(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSavingBudget}
                  className="px-5 py-2.5 bg-[#253214] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSavingBudget ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>حفظ التعديلات</span>
                </button>
              </div>
            </form>
          </div>
        </Portal>
      )}
    </div>
  );
};
