import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import useSWR from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FolderKanban, ArrowRight, Palette, Video, Plus, Search, 
  Calendar, Clock, Sparkles, CheckCircle2, AlertCircle, 
  Trash2, Edit3, Eye, Copy, Check, Download, Upload, 
  ExternalLink, Phone, MessageCircle, RefreshCw, 
  User, Film, Image as ImageIcon, Play,
  ShieldCheck, FileText, X, Layers, Lock, CalendarDays, Megaphone
} from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';
import { ar } from 'date-fns/locale';
import { cn } from '@client/lib/utils';
import { useUi } from '@client/context/UiContext';
import { useAuth } from '@client/context/AuthContext';
import { adminService } from '@client/services/adminService';
import { 
  CustomerContentItem, CustomerContentType, ContentStatus, ManagedCustomer 
} from '@shared/types';
import { ClientPublishingScheduleTab } from './scheduling/ClientPublishingScheduleTab';
import { AdsBudgetControlPanel } from '@client/components/ads/AdsBudgetControlPanel';

const CONTENT_STATUS_OPTIONS: { label: ContentStatus; color: string; bg: string; border: string }[] = [
  { label: 'قيد التنفيذ', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  { label: 'جاهز للمراجعة', color: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200' },
  { label: 'تم الإنجاز', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  { label: 'معتمد', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
  { label: 'تم النشر', color: 'text-teal-700', bg: 'bg-teal-50', border: 'border-teal-200' },
  { label: 'مؤجل', color: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
];

interface FormState {
  id?: string;
  contentType: CustomerContentType;
  title: string;
  platform: string;
  dimensions: string;
  // Two Core Simplified Text Inputs:
  notes: string;         // وصف التصميم / الملاحظات وتوجيهات المصمم
  description: string;   // خانات الكابشن (Caption) والنصوص التسويقية
  // Multiple Visual Media Files:
  mediaUrls: string[];   // قائمة روابط الصور أو الفيديوهات المرفوعة
  status: string;
  creatorName: string;
}

const INITIAL_FORM: FormState = {
  contentType: 'DESIGN',
  title: '',
  platform: 'Instagram',
  dimensions: '',
  notes: '',
  description: '',
  mediaUrls: [],
  status: 'قيد التنفيذ',
  creatorName: '',
};

export const CustomerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast, confirm } = useUi();
  const { user } = useAuth();

  const userRole = user?.role;
  const isAdmin = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';
  const isDesigner = userRole === 'DESIGNER';
  const isVideoEditor = userRole === 'VIDEO_EDITOR';
  const isContentWriter = userRole === 'CONTENT_WRITER';
  const isAdsSpecialist = userRole === 'ADS_SPECIALIST';

  type DetailTab = CustomerContentType | 'SCHEDULE';
  // Active Tab: 'SCHEDULE' | 'DESIGN' | 'REEL' | 'AD_CAMPAIGN'
  const [activeTab, setActiveTab] = useState<DetailTab>('SCHEDULE');

  useEffect(() => {
    if (isVideoEditor && activeTab !== 'REEL' && activeTab !== 'SCHEDULE') {
      setActiveTab('REEL');
    } else if (isDesigner && activeTab !== 'DESIGN' && activeTab !== 'SCHEDULE') {
      setActiveTab('DESIGN');
    } else if (isAdsSpecialist && activeTab !== 'AD_CAMPAIGN' && activeTab !== 'SCHEDULE') {
      setActiveTab('AD_CAMPAIGN');
    }
  }, [isVideoEditor, isDesigner, isAdsSpecialist, activeTab]);

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState<FormState>(INITIAL_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Preview Media Lightbox
  const [previewMedia, setPreviewMedia] = useState<{
    url: string;
    type: 'IMAGE' | 'VIDEO';
    title: string;
    serial: number;
  } | null>(null);

  // Fetch client and content items (scoped strictly by user.id & user.role)
  const { data, error, isLoading, mutate } = useSWR(
    id && user?.id ? [`/admin/customer-content/client/${id}`, user.id, user.role, activeTab, statusFilter, search] : null,
    () => adminService.getCustomerContent(id!, {
      type: activeTab === 'SCHEDULE' ? undefined : activeTab,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
      search: search.trim() || undefined,
    }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const client: ManagedCustomer | undefined = data?.client;
  const stats = data?.stats || {
    totalContent: 0,
    designsCount: 0,
    reelsCount: 0,
    adsCount: 0,
    inProgressCount: 0,
    reviewCount: 0,
    publishedCount: 0,
  };
  const rawContents: CustomerContentItem[] = data?.contents || [];

  // Sort content strictly descending by creation date (Newest created appears first at the top)
  const contents = useMemo(() => {
    return [...rawContents].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        (b.serialNumber || 0) - (a.serialNumber || 0)
    );
  }, [rawContents]);

  // Helper to parse multiple media files from item
  const getItemMediaList = (item: CustomerContentItem): string[] => {
    const list: string[] = [];
    if (item.attachments) {
      try {
        const parsed = JSON.parse(item.attachments);
        if (Array.isArray(parsed)) {
          parsed.forEach((u) => {
            if (typeof u === 'string' && u.trim() && !list.includes(u)) {
              list.push(u.trim());
            }
          });
        }
      } catch {
        // Not JSON, might be comma-separated or single URL
        item.attachments.split(',').forEach((u) => {
          const t = u.trim();
          if (t && !list.includes(t)) list.push(t);
        });
      }
    }
    if (item.mediaUrl && !list.includes(item.mediaUrl)) {
      list.unshift(item.mediaUrl);
    }
    return list;
  };

  // Safe Date / Time formatting
  const formatDay = (dateStr: string) => {
    try {
      const d = parseISO(dateStr);
      return isValid(d) ? format(d, 'EEEE', { locale: ar }) : '';
    } catch {
      return '';
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = parseISO(dateStr);
      return isValid(d) ? format(d, 'd MMMM yyyy', { locale: ar }) : dateStr;
    } catch {
      return dateStr;
    }
  };

  const formatTime = (dateStr: string) => {
    try {
      const d = parseISO(dateStr);
      return isValid(d) ? format(d, 'hh:mm a', { locale: ar }) : '';
    } catch {
      return '';
    }
  };

  // Determine if a URL points to video
  const isVideoUrl = (url?: string | null) => {
    if (!url) return false;
    const lower = url.toLowerCase();
    return lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.webm') || lower.includes('/video/');
  };

  // Open Add Modal (Simplified & Role-Restricted)
  const handleOpenAddModal = (presetType?: CustomerContentType) => {
    let targetType: CustomerContentType = presetType || (activeTab === 'SCHEDULE' ? 'DESIGN' : (activeTab as CustomerContentType));
    if (isDesigner) targetType = 'DESIGN';
    if (isVideoEditor) targetType = 'REEL';
    if (isAdsSpecialist) targetType = 'AD_CAMPAIGN';

    const defaultCreator = targetType === 'DESIGN' 
      ? (client?.designer || client?.employee || '')
      : targetType === 'REEL'
      ? (client?.videoEditor || client?.employee || '')
      : (client?.adsSpecialist || client?.employee || '');

    setFormState({
      ...INITIAL_FORM,
      contentType: targetType,
      creatorName: defaultCreator,
      status: 'قيد التنفيذ',
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal (Simplified & Role-Restricted)
  const handleOpenEditModal = (item: CustomerContentItem) => {
    if (isDesigner && item.contentType !== 'DESIGN') {
      toast('صلاحيات المصمم مقيدة بالتصاميم فقط. غير مصرح لك بتعديل محتوى الريلز أو الإعلانات.', 'error');
      return;
    }
    if (isVideoEditor && item.contentType !== 'REEL') {
      toast('صلاحيات مختص المونتاج مقيدة بالريلز فقط. غير مصرح لك بتعديل محتوى التصاميم أو الإعلانات.', 'error');
      return;
    }
    if (isAdsSpecialist && item.contentType !== 'AD_CAMPAIGN') {
      toast('صلاحيات مختص الإعلانات مقيدة بالحملات الإعلانية فقط.', 'error');
      return;
    }

    const mediaList = getItemMediaList(item);
    setFormState({
      id: item.id,
      contentType: item.contentType,
      title: item.title || '',
      platform: item.platform || 'Instagram',
      dimensions: item.dimensions || '',
      notes: item.notes || '',
      description: item.description || '',
      mediaUrls: mediaList,
      status: item.status || 'قيد التنفيذ',
      creatorName:
        item.creatorName ||
        (item.contentType === 'DESIGN'
          ? client?.designer || ''
          : item.contentType === 'REEL'
          ? client?.videoEditor || ''
          : client?.adsSpecialist || client?.employee || ''),
    });
    setIsModalOpen(true);
  };

  // Flexible Multi-File Upload Handler
  const handleMultipleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? (Array.from(e.target.files) as File[]) : [];
    if (files.length === 0) return;

    // Validate size
    for (const f of files) {
      if (f.size > 50 * 1024 * 1024) {
        toast(`الملف "${f.name}" يتجاوز الحد الأقصى (50 ميغابايت)`, 'error');
        return;
      }
    }

    try {
      setIsUploading(true);
      setUploadProgressText(`جاري رفع ${files.length} ملف بأمان...`);
      const res = await adminService.uploadCustomerContentMedia(files);

      const newUrls: string[] = [];
      if (res?.urls && Array.isArray(res.urls)) {
        newUrls.push(...res.urls);
      } else if (res?.url) {
        newUrls.push(res.url);
      } else if (res?.files && Array.isArray(res.files)) {
        res.files.forEach((item: any) => item?.url && newUrls.push(item.url));
      }

      if (newUrls.length > 0) {
        setFormState((prev) => ({
          ...prev,
          mediaUrls: [...prev.mediaUrls, ...newUrls],
        }));
        toast(`تم رفع ${newUrls.length} من وسائط المحتوى بنجاح`, 'success');
      }
    } catch (err: any) {
      toast(err?.message || 'فشل رفع الملفات. يرجى المحاولة مرة أخرى.', 'error');
    } finally {
      setIsUploading(false);
      setUploadProgressText('');
      e.target.value = '';
    }
  };

  // Remove one media from preview
  const handleRemoveMedia = (index: number) => {
    setFormState((prev) => ({
      ...prev,
      mediaUrls: prev.mediaUrls.filter((_, idx) => idx !== index),
    }));
  };

  // Submit Handler (Simplified)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    if (!formState.description.trim() && !formState.notes.trim() && formState.mediaUrls.length === 0) {
      toast('يرجى إدخال الكابشن أو وصف التصميم أو إرفاق وسائط المحتوى', 'error');
      return;
    }

    try {
      setIsSubmitting(true);

      const primaryMedia = formState.mediaUrls[0] || null;
      const attachmentsJson = formState.mediaUrls.length > 0 ? JSON.stringify(formState.mediaUrls) : null;

      const payload = {
        contentType: formState.contentType,
        title: formState.title.trim() || undefined,
        platform: formState.platform.trim() || null,
        dimensions: formState.dimensions.trim() || null,
        notes: formState.notes.trim() || null,         // وصف التصميم / توجيهات المصمم
        description: formState.description.trim() || null, // خانات الكابشن
        mediaUrl: primaryMedia,
        thumbnailUrl: primaryMedia,
        attachments: attachmentsJson,
        status: formState.status,
        creatorName:
          formState.creatorName.trim() ||
          (formState.contentType === 'DESIGN'
            ? client?.designer || null
            : formState.contentType === 'REEL'
            ? client?.videoEditor || null
            : client?.adsSpecialist || client?.employee || null),
      };

      if (formState.id) {
        await adminService.updateCustomerContentItem(formState.id, payload);
        toast('تم تحديث المحتوى بنجاح', 'success');
      } else {
        await adminService.createCustomerContent(id, payload);
        toast('تم حفظ المحتوى بنجاح وتوثيقه مع إصدار رقم تسلسلي تلقائي', 'success');
      }

      setIsModalOpen(false);
      mutate();
    } catch (err: any) {
      toast(err?.message || 'حدث خطأ أثناء حفظ المحتوى', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Content Item (RBAC Protected)
  const handleDeleteItem = async (item: CustomerContentItem) => {
    if (isDesigner && item.contentType !== 'DESIGN') {
      toast('صلاحيات المصمم مقيدة بالتصاميم فقط. غير مصرح لك بحذف محتوى الريلز أو الإعلانات.', 'error');
      return;
    }
    if (isVideoEditor && item.contentType !== 'REEL') {
      toast('صلاحيات مختص المونتاج مقيدة بالريلز فقط. غير مصرح لك بحذف محتوى التصاميم أو الإعلانات.', 'error');
      return;
    }
    if (isAdsSpecialist && item.contentType !== 'AD_CAMPAIGN') {
      toast('صلاحيات مختص الإعلانات مقيدة بالحملات الإعلانية فقط.', 'error');
      return;
    }

    const isConfirmed = await confirm({
      title: `حذف المحتوى #${String(item.serialNumber).padStart(2, '0')}`,
      message: `هل أنت متأكد من رغبتك في حذف هذا المحتوى؟ لا يمكن التراجع عن هذا الإجراء وسيتم حذفه من سجل العميل.`,
      confirmLabel: 'نعم، حذف المحتوى',
      cancelLabel: 'إلغاء',
    });

    if (!isConfirmed) return;

    try {
      await adminService.deleteCustomerContentItem(item.id);
      toast('تم حذف المحتوى بنجاح', 'success');
      mutate();
    } catch (err: any) {
      toast(err?.message || 'فشل حذف المحتوى', 'error');
    }
  };

  // Quick Copy Caption Text
  const handleCopyText = (text: string, itemId: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(itemId);
    toast('تم نسخ الكابشن إلى الحافظة بنجاح', 'success');
    setTimeout(() => setCopiedId(null), 2500);
  };

  if (isLoading && !client) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] space-y-4 text-center" dir="rtl">
        <RefreshCw className="w-10 h-10 text-[#fbd700] animate-spin" />
        <h3 className="text-lg font-bold text-slate-800">جاري تحميل بيانات ومحتوى العميل...</h3>
        <p className="text-sm text-slate-500">يتم جلب ملف العميل وفريق العمل والتوثيق الزمني</p>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className="bg-white rounded-3xl p-12 text-center border border-red-100 max-w-xl mx-auto my-12" dir="rtl">
        <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black text-slate-900 mb-2">تعذر العثور على العميل</h3>
        <p className="text-slate-600 text-sm mb-6">
          قد يكون العميل المطلوب تم حذفه أو أن المعرّف غير صحيح.
        </p>
        <Link
          to="/admin/customer-data"
          className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-[#fbd700] font-bold rounded-xl hover:bg-slate-800 transition"
        >
          <ArrowRight className="w-4 h-4" />
          العودة إلى دليل بيانات العملاء
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-500 pb-12 sm:pb-20 w-full min-w-0" dir="rtl">
      {/* ========================================================
          1. BREADCRUMBS & TOP NAVIGATION
          ======================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 font-medium flex-wrap">
          <Link to="/admin" className="hover:text-slate-900 transition">لوحة التحكم</Link>
          <span>/</span>
          <Link to="/admin/customer-data" className="hover:text-slate-900 transition">بيانات العملاء</Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">{client.name}</span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            to="/admin/customer-data"
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold rounded-xl transition"
          >
            <ArrowRight className="w-4 h-4" />
            العودة للقائمة
          </Link>
          <button
            onClick={() =>
              handleOpenAddModal(
                activeTab === 'SCHEDULE'
                  ? isVideoEditor
                    ? 'REEL'
                    : isAdsSpecialist
                    ? 'AD_CAMPAIGN'
                    : 'DESIGN'
                  : (activeTab as CustomerContentType)
              )
            }
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 bg-slate-950 hover:bg-slate-900 text-[#fbd700] text-xs sm:text-sm font-black rounded-xl shadow-md border border-[#fbd700]/30 transition transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'DESIGN' ? 'إضافة تصميم جديد' : activeTab === 'REEL' ? 'إضافة ريلز جديد' : activeTab === 'AD_CAMPAIGN' ? 'إضافة إعلان جديد' : 'إضافة محتوى جديد'}
          </button>
        </div>
      </div>

      {/* ========================================================
          2. CUSTOMER IDENTITY & ASSIGNED TEAM BANNER
          ======================================================== */}
      <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(0,0,0,0.02)] p-4 sm:p-6 md:p-8 relative overflow-hidden">
        {/* Subtle Brand Ambient Halos */}
        <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-amber-400/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-[250px] h-[250px] bg-[#fbd700]/10 rounded-full blur-[80px] pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          {/* Identity */}
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-950 text-[#fbd700] flex items-center justify-center font-black text-2xl shadow-xl ring-2 ring-[#fbd700]/40 flex-shrink-0">
              {client.name.charAt(0)}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                  {client.name}
                </h1>
                <span className={cn(
                  "px-3 py-1 text-xs font-bold rounded-full border",
                  client.status === 'جاري' && "bg-emerald-50 text-emerald-700 border-emerald-200",
                  client.status === 'متوقف' && "bg-red-50 text-red-700 border-red-200",
                  client.status === 'مجدد' && "bg-blue-50 text-blue-700 border-blue-200"
                )}>
                  {client.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-sm text-slate-600">
                <span className="font-semibold text-slate-900">{client.service}</span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  حتى {formatDate(client.endDate)}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Communication Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/${client.phone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 transition"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              محادثة واتساب
            </a>
            <a
              href={`tel:${client.phone}`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 transition"
            >
              <Phone className="w-4 h-4 text-slate-600" />
              {client.phone}
            </a>
          </div>
        </div>

        {/* Dedicated Assigned Team Showcase (المصمم، المونتير، كاتب المحتوى) */}
        <div className="pt-5 pb-2">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs font-black text-slate-800">
              فريق العمل المخصص لهذا العميل:
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Content Writer */}
            <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200/60 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-900 flex items-center justify-center flex-shrink-0">
                <FileText className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-emerald-800 font-bold block">1. كاتب المحتوى (Content Writer)</span>
                <span className="text-xs font-black text-slate-900 truncate block">
                  {client.contentWriter || 'غير محدد'}
                </span>
              </div>
            </div>

            {/* Video Editor */}
            <div className="p-3 bg-sky-50/60 rounded-xl border border-sky-200/60 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-sky-100 text-sky-900 flex items-center justify-center flex-shrink-0">
                <Video className="w-4 h-4 text-sky-700" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-sky-800 font-bold block">2. المونتير / الريلز (Video Editor)</span>
                <span className="text-xs font-black text-slate-900 truncate block">
                  {client.videoEditor || 'غير محدد'}
                </span>
              </div>
            </div>

            {/* Designer */}
            <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center flex-shrink-0">
                <Palette className="w-4 h-4 text-amber-700" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-amber-800 font-bold block">3. المصمم المسؤول (Designer)</span>
                <span className="text-xs font-black text-slate-900 truncate block">
                  {client.designer || 'غير محدد'}
                </span>
              </div>
            </div>

            {/* Ads Specialist */}
            <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-200/60 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-900 flex items-center justify-center flex-shrink-0">
                <Megaphone className="w-4 h-4 text-purple-700" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-purple-800 font-bold block">4. مسؤول الإعلانات (Ads Specialist)</span>
                <span className="text-xs font-black text-slate-900 truncate block">
                  {client.adsSpecialist || 'غير محدد'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Content Counters Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 mt-3">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
            <span className="text-[11px] text-slate-500 font-medium">إجمالي المحتوى</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-black text-slate-950">{stats.totalContent}</span>
              <span className="text-[10px] text-slate-400">عنصر</span>
            </div>
          </div>

          <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60">
            <span className="text-[11px] text-amber-800 font-bold flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-amber-600" />
              تصاميم الجرافيك
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-black text-amber-950">{stats.designsCount}</span>
              <span className="text-[10px] text-amber-700">تصميم</span>
            </div>
          </div>

          <div className="p-3 bg-sky-50/60 rounded-xl border border-sky-200/60">
            <span className="text-[11px] text-sky-800 font-bold flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-sky-600" />
              فيديوهات وريلز
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-black text-sky-950">{stats.reelsCount}</span>
              <span className="text-[10px] text-sky-700">فيديو</span>
            </div>
          </div>

          <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200/60">
            <span className="text-[11px] text-emerald-800 font-bold">معتمد / تم النشر</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-black text-emerald-950">{stats.publishedCount}</span>
              <span className="text-[10px] text-emerald-700">مكتمل</span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          3. TWO DEDICATED CONTENT TABS (DESIGNS & REELS)
          ======================================================== */}
      <div className="space-y-6">
        {/* Tabs Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-1.5 sm:gap-2 p-1 bg-slate-100 rounded-2xl w-full md:w-fit overflow-x-auto custom-scrollbar max-w-full">
            {/* Schedule Tab */}
            <button
              onClick={() => setActiveTab('SCHEDULE')}
              className={cn(
                "flex items-center gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black transition-all whitespace-nowrap shrink-0 cursor-pointer",
                activeTab === 'SCHEDULE'
                  ? "bg-slate-950 text-[#fbd700] shadow-md ring-1 ring-[#fbd700]/30"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              )}
            >
              <CalendarDays className="w-4 h-4" />
              <span>جدول النشر والجدولة الذكية</span>
              <span className={cn(
                "px-2 py-0.5 rounded-full text-xs font-bold",
                activeTab === 'SCHEDULE' ? "bg-[#fbd700] text-slate-950" : "bg-slate-200 text-slate-700"
              )}>
                {stats.totalContent || 0}
              </span>
            </button>

            {/* Designs Tab */}
            <button
              onClick={() => {
                if (isVideoEditor || isAdsSpecialist) {
                  toast('صلاحياتك مقيدة ولا تتيح لك الاطلاع على قسم التصاميم.', 'info');
                  return;
                }
                setActiveTab('DESIGN');
              }}
              disabled={isVideoEditor || isAdsSpecialist}
              className={cn(
                "flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-black transition-all",
                activeTab === 'DESIGN'
                  ? "bg-slate-950 text-[#fbd700] shadow-md ring-1 ring-[#fbd700]/30"
                  : isVideoEditor || isAdsSpecialist
                  ? "text-slate-400 bg-slate-100/70 opacity-60 cursor-not-allowed"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              )}
            >
              <Palette className="w-4 h-4" />
              <span>محتوى تصاميم</span>
              {isVideoEditor || isAdsSpecialist ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-500 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> محجوب
                </span>
              ) : (
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-xs font-bold",
                  activeTab === 'DESIGN' ? "bg-[#fbd700] text-slate-950" : "bg-slate-200 text-slate-700"
                )}>
                  {stats.designsCount}
                </span>
              )}
            </button>

            {/* Reels Tab */}
            <button
              onClick={() => {
                if (isDesigner || isAdsSpecialist) {
                  toast('صلاحياتك مقيدة ولا تتيح لك الاطلاع على قسم الريلز.', 'info');
                  return;
                }
                setActiveTab('REEL');
              }}
              disabled={isDesigner || isAdsSpecialist}
              className={cn(
                "flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-black transition-all",
                activeTab === 'REEL'
                  ? "bg-slate-950 text-[#fbd700] shadow-md ring-1 ring-[#fbd700]/30"
                  : isDesigner || isAdsSpecialist
                  ? "text-slate-400 bg-slate-100/70 opacity-60 cursor-not-allowed"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              )}
            >
              <Video className="w-4 h-4" />
              <span>محتوى ريلزات</span>
              {isDesigner || isAdsSpecialist ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-500 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> محجوب
                </span>
              ) : (
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-xs font-bold",
                  activeTab === 'REEL' ? "bg-[#fbd700] text-slate-950" : "bg-slate-200 text-slate-700"
                )}>
                  {stats.reelsCount}
                </span>
              )}
            </button>

            {/* Ads Tab */}
            <button
              onClick={() => {
                if (isDesigner || isVideoEditor) {
                  toast('صلاحياتك مقيدة ولا تتيح لك الاطلاع على قسم الإعلانات.', 'info');
                  return;
                }
                setActiveTab('AD_CAMPAIGN');
              }}
              disabled={isDesigner || isVideoEditor}
              className={cn(
                "flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-black transition-all",
                activeTab === 'AD_CAMPAIGN'
                  ? "bg-slate-950 text-[#fbd700] shadow-md ring-1 ring-[#fbd700]/30"
                  : isDesigner || isVideoEditor
                  ? "text-slate-400 bg-slate-100/70 opacity-60 cursor-not-allowed"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              )}
            >
              <Megaphone className="w-4 h-4" />
              <span>حملات الإعلانات</span>
              {isDesigner || isVideoEditor ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-500 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> محجوب
                </span>
              ) : (
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-xs font-bold",
                  activeTab === 'AD_CAMPAIGN' ? "bg-[#fbd700] text-slate-950" : "bg-slate-200 text-slate-700"
                )}>
                  {stats.adsCount || 0}
                </span>
              )}
            </button>
          </div>

          {/* Search & Filter - show only for Design/Reel feeds */}
          {activeTab !== 'SCHEDULE' && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder={
                    activeTab === 'DESIGN'
                      ? 'بحث في وصف وكابشن التصاميم...'
                      : activeTab === 'REEL'
                      ? 'بحث في كابشن وسكريبت الريلز...'
                      : 'بحث في الحملات الإعلانية وتفاصيلها...'
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pr-10 pl-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#fbd700] transition"
                />
              </div>

              <span className="hidden sm:inline-flex text-[11px] font-bold text-amber-700 bg-amber-50/90 border border-amber-200 px-2.5 py-1.5 rounded-xl items-center gap-1.5 shrink-0 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>ترتيب تنازلي (الأحدث في القمة)</span>
              </span>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                <button
                  onClick={() => setStatusFilter('ALL')}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold rounded-lg border transition whitespace-nowrap",
                    statusFilter === 'ALL'
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                  )}
                >
                  الكل
                </button>
                {CONTENT_STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => setStatusFilter(opt.label)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-bold rounded-lg border transition whitespace-nowrap",
                      statusFilter === opt.label
                        ? "bg-slate-900 text-[#fbd700] border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ========================================================
            TAB 1: SMART PUBLISHING SCHEDULE & CALENDAR ENGINE
            ======================================================== */}
        {activeTab === 'SCHEDULE' ? (
          client ? (
            <ClientPublishingScheduleTab 
              client={client} 
              contents={contents || []} 
              onRefresh={mutate} 
              onScheduleUpdated={mutate}
              isAdmin={isAdmin} 
              userRole={userRole} 
            />
          ) : (
            <div className="p-8 text-center text-slate-500 font-bold">جاري تحميل بيانات العميل...</div>
          )
        ) : activeTab === 'AD_CAMPAIGN' && client ? (
          <div className="space-y-6">
            <AdsBudgetControlPanel
              lockedClientId={client.id}
              variant="slate"
              onDataChanged={mutate}
            />
            {contents.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-sm font-black text-slate-800">
                  الحملات المجدولة ضمن جدول النشر ({contents.length})
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                  {contents.map((item) => {
                    const serialStr = `#${String(item.serialNumber).padStart(2, '0')}`;
                    const statusCfg = CONTENT_STATUS_OPTIONS.find((s) => s.label === item.status) || CONTENT_STATUS_OPTIONS[0];
                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 bg-slate-950 text-[#fbd700] rounded-lg text-xs font-black">
                            {serialStr}
                          </span>
                          <span className={cn('px-2 py-0.5 text-[11px] font-bold rounded-lg border', statusCfg.bg, statusCfg.color, statusCfg.border)}>
                            {item.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-black text-slate-900">{item.title}</h4>
                        {item.notes && <p className="text-xs text-slate-600 line-clamp-2">{item.notes}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : contents.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-sm max-w-lg mx-auto">
            <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              {activeTab === 'DESIGN' ? (
                <Palette className="w-8 h-8" />
              ) : activeTab === 'REEL' ? (
                <Video className="w-8 h-8" />
              ) : (
                <Megaphone className="w-8 h-8" />
              )}
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-1">
              {activeTab === 'DESIGN'
                ? 'لا يوجد محتوى تصاميم مسجل بعد'
                : activeTab === 'REEL'
                ? 'لا يوجد محتوى ريلزات مسجل بعد'
                : 'لا توجد حملات إعلانية مسجلة بعد'}
            </h3>
            <p className="text-slate-500 text-xs mb-6">
              استخدم الزر أدناه لإدخال التوجيهات والكابشن ورفع الوسائط مع توثيق التوقيت بدقة.
            </p>
            <button
              onClick={() => handleOpenAddModal(activeTab as CustomerContentType)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-950 text-[#fbd700] text-xs font-bold rounded-xl shadow-md hover:bg-slate-900 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {activeTab === 'DESIGN'
                ? 'إضافة أول تصميم'
                : activeTab === 'REEL'
                ? 'إضافة أول ريلز'
                : 'إضافة أول حملة إعلانية'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            {contents.map((item) => {
              const serialStr = `#${String(item.serialNumber).padStart(2, '0')}`;
              const dayStr = formatDay(item.createdAt);
              const dateStr = formatDate(item.createdAt);
              const timeStr = formatTime(item.createdAt);
              const statusCfg = CONTENT_STATUS_OPTIONS.find((s) => s.label === item.status) || CONTENT_STATUS_OPTIONS[0];
              const mediaList = getItemMediaList(item);
              const isVideo = isVideoUrl(mediaList[0]);

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl border border-slate-200/80 hover:border-slate-300 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] transition-all flex flex-col overflow-hidden group"
                >
                  {/* Top Bar: Serial & Chronological Timestamp */}
                  <div className="px-5 py-3 bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 bg-[#fbd700] text-slate-950 rounded-lg text-xs font-black">
                        {serialStr}
                      </span>
                      <span className="text-xs font-semibold text-slate-300">
                        {item.contentType === 'DESIGN' ? 'تصميم' : item.contentType === 'REEL' ? 'ريلز' : 'إعلان ممول'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      <span className="font-bold text-[#fbd700]">{dayStr}</span>
                      <span>·</span>
                      <span>{dateStr}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                        <Clock className="w-3 h-3 text-[#fbd700]" />
                        {timeStr}
                      </span>
                    </div>
                  </div>

                  {/* Multi-Media Visual Showcase */}
                  <div className="relative bg-slate-950 aspect-video md:aspect-[16/10] overflow-hidden flex items-center justify-center border-b border-slate-100">
                    {mediaList.length > 0 ? (
                      isVideo ? (
                        <div className="relative w-full h-full flex items-center justify-center bg-slate-900 group/video">
                          <video
                            src={mediaList[0]}
                            className="w-full h-full object-cover"
                            preload="metadata"
                          />
                          <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center group-hover/video:bg-slate-950/20 transition">
                            <button
                              onClick={() => setPreviewMedia({
                                url: mediaList[0],
                                type: 'VIDEO',
                                title: item.title || `ريلز ${serialStr}`,
                                serial: item.serialNumber,
                              })}
                              className="w-12 h-12 rounded-full bg-[#fbd700] text-slate-950 flex items-center justify-center shadow-xl hover:scale-110 transition active:scale-95"
                            >
                              <Play className="w-5 h-5 ml-0.5 fill-slate-950" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div 
                          className="relative w-full h-full group/img cursor-pointer" 
                          onClick={() => setPreviewMedia({
                            url: mediaList[0],
                            type: 'IMAGE',
                            title: item.title || `تصميم ${serialStr}`,
                            serial: item.serialNumber,
                          })}
                        >
                          <img
                            src={mediaList[0]}
                            alt={item.title || 'تصميم'}
                            className="w-full h-full object-cover group-hover/img:scale-105 transition duration-500"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-slate-950/0 group-hover/img:bg-slate-950/30 transition flex items-center justify-center opacity-0 group-hover/img:opacity-100">
                            <span className="px-3 py-1.5 bg-slate-900/80 backdrop-blur text-white text-xs font-bold rounded-lg flex items-center gap-1.5">
                              <Eye className="w-3.5 h-3.5" />
                              معاينة بالحجم الكامل
                            </span>
                          </div>

                          {/* Multiple Files Counter Badge */}
                          {mediaList.length > 1 && (
                            <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-slate-900/85 backdrop-blur text-[#fbd700] text-[11px] font-black rounded-lg border border-[#fbd700]/30 shadow-md flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5" />
                              <span>{mediaList.length} ملفات مرفوعة</span>
                            </div>
                          )}
                        </div>
                      )
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-500 p-6 text-center">
                        <ImageIcon className="w-9 h-9 text-slate-700 mb-1.5" />
                        <span className="text-xs text-slate-400">لم يتم إرفاق صور بعد</span>
                      </div>
                    )}

                    {/* Status Badge floating on media */}
                    <div className="absolute top-3 right-3">
                      <span className={cn(
                        "px-2.5 py-1 text-[11px] font-black rounded-lg backdrop-blur-md border shadow-sm",
                        statusCfg.bg, statusCfg.color, statusCfg.border
                      )}>
                        {item.status}
                      </span>
                    </div>
                  </div>

                  {/* Multiple Media Thumbnails Strip (if more than 1 image) */}
                  {mediaList.length > 1 && (
                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
                      {mediaList.map((mediaUrl, mIdx) => (
                        <button
                          key={mIdx}
                          type="button"
                          onClick={() => setPreviewMedia({
                            url: mediaUrl,
                            type: isVideoUrl(mediaUrl) ? 'VIDEO' : 'IMAGE',
                            title: `ملف مرفق #${mIdx + 1}`,
                            serial: item.serialNumber,
                          })}
                          className="w-10 h-10 rounded-lg overflow-hidden border border-slate-300 hover:border-amber-500 shrink-0 relative transition group/thumb"
                        >
                          {isVideoUrl(mediaUrl) ? (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center text-white">
                              <Play className="w-3 h-3 fill-white" />
                            </div>
                          ) : (
                            <img src={mediaUrl} alt="" className="w-full h-full object-cover" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Card Content Body: Title/Meta + Description/Notes + Caption + Attribution */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3.5">
                      {(item.title || item.platform || item.dimensions) && (
                        <div className="space-y-1.5 pb-2 border-b border-slate-100">
                          {item.title && (
                            <h4 className="text-sm font-black text-slate-900 leading-snug">
                              {item.title}
                            </h4>
                          )}
                          {(item.platform || item.dimensions) && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-600">
                              {item.platform && (
                                <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-md">
                                  {item.platform}
                                </span>
                              )}
                              {item.dimensions && (
                                <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-md font-mono">
                                  {item.dimensions}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 1. وصف التصميم / توجيهات المصمم (Notes) */}
                      {item.notes ? (
                        <div className="bg-amber-50/60 rounded-xl p-3 border border-amber-200/60 space-y-1">
                          <span className="text-[10px] font-black text-amber-900 flex items-center gap-1.5">
                            <Palette className="w-3 h-3 text-amber-600" />
                            وصف التصميم / توجيهات التنفيذ:
                          </span>
                          <p className="text-xs text-amber-950 font-medium leading-relaxed whitespace-pre-wrap">
                            {item.notes}
                          </p>
                        </div>
                      ) : null}

                      {/* 2. خانات الكابشن (Caption / Marketing Text) */}
                      {item.description ? (
                        <div className="relative group/copy bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black text-slate-500 flex items-center gap-1.5">
                              <FileText className="w-3 h-3 text-slate-400" />
                              الكابشن ونصوص النشر:
                            </span>
                            <button
                              onClick={() => handleCopyText(item.description!, item.id)}
                              className="p-1 bg-white hover:bg-slate-100 text-slate-600 rounded-md border border-slate-200 transition"
                              title="نسخ الكابشن"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-slate-800 leading-relaxed line-clamp-4 whitespace-pre-wrap font-sans">
                            {item.description}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 italic">لا يوجد كابشن مدخل بعد</p>
                      )}

                      {/* Team Assignment / Writer & Specialist Attribution */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                          <User className="w-3.5 h-3.5 text-amber-600" />
                          المنفذ:{' '}
                          <strong className="text-slate-900">
                            {item.creatorName ||
                              (item.contentType === 'REEL'
                                ? client.videoEditor
                                : item.contentType === 'AD_CAMPAIGN'
                                ? client.adsSpecialist
                                : client.designer) ||
                              client.employee ||
                              'فريق الإنتاج'}
                          </strong>
                        </span>
                        {client.contentWriter && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                            <FileText className="w-3 h-3 text-emerald-600" />
                            كاتب المحتوى: {client.contentWriter}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {(!isDesigner || item.contentType === 'DESIGN') &&
                          (!isVideoEditor || item.contentType === 'REEL') &&
                          (!isAdsSpecialist || item.contentType === 'AD_CAMPAIGN') && (
                            <button
                              onClick={() => handleOpenEditModal(item)}
                              className="p-2 hover:bg-slate-100 text-slate-700 hover:text-slate-900 rounded-xl transition cursor-pointer"
                              title="تعديل المحتوى"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                        {(isAdmin ||
                          isContentWriter ||
                          (isDesigner && item.contentType === 'DESIGN') ||
                          (isVideoEditor && item.contentType === 'REEL') ||
                          (isAdsSpecialist && item.contentType === 'AD_CAMPAIGN')) && (
                          <button
                            onClick={() => handleDeleteItem(item)}
                            className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-xl transition cursor-pointer"
                            title="حذف المحتوى"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {mediaList.length > 0 && (
                        <a
                          href={mediaList[0]}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-950 transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          تحميل
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================
          5. SIMPLIFIED ADD / EDIT CONTENT MODAL
          Focused Strictly on:
          - وصف التصميم / الملاحظات
          - خانات الكابشن (Caption)
          - رفع وسائط متعددة (Multi-File Upload with instant previews)
          ======================================================== */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-slate-950/70 backdrop-blur-sm" dir="rtl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8"
            >
              {/* Modal Header */}
              <div className="px-6 py-4.5 bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fbd700] text-slate-950 flex items-center justify-center font-bold">
                    {formState.contentType === 'DESIGN' ? (
                      <Palette className="w-5 h-5" />
                    ) : formState.contentType === 'REEL' ? (
                      <Video className="w-5 h-5" />
                    ) : (
                      <Megaphone className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-black">
                      {formState.id ? 'تعديل المحتوى' : 'إضافة محتوى جديد'}
                    </h3>
                    <p className="text-xs text-slate-300">
                      عميل: <strong className="text-[#fbd700]">{client.name}</strong>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Simplified Modal Form */}
              <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
                {/* Content Type Toggle */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={isVideoEditor || isAdsSpecialist}
                    onClick={() => {
                      if (isVideoEditor || isAdsSpecialist) return;
                      setFormState((p) => ({ 
                        ...p, 
                        contentType: 'DESIGN',
                        creatorName: client?.designer || p.creatorName 
                      }));
                    }}
                    className={cn(
                      "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-black border transition cursor-pointer",
                      formState.contentType === 'DESIGN'
                        ? "bg-slate-950 text-[#fbd700] border-slate-900 shadow-sm"
                        : isVideoEditor || isAdsSpecialist
                        ? "bg-slate-100 text-slate-400 border-slate-200 opacity-60 cursor-not-allowed"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    <Palette className="w-4 h-4" />
                    <span>محتوى تصاميم</span>
                    {(isVideoEditor || isAdsSpecialist) && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                  <button
                    type="button"
                    disabled={isDesigner || isAdsSpecialist}
                    onClick={() => {
                      if (isDesigner || isAdsSpecialist) return;
                      setFormState((p) => ({ 
                        ...p, 
                        contentType: 'REEL',
                        creatorName: client?.videoEditor || p.creatorName 
                      }));
                    }}
                    className={cn(
                      "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-black border transition cursor-pointer",
                      formState.contentType === 'REEL'
                        ? "bg-slate-950 text-[#fbd700] border-slate-900 shadow-sm"
                        : isDesigner || isAdsSpecialist
                        ? "bg-slate-100 text-slate-400 border-slate-200 opacity-60 cursor-not-allowed"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    <Video className="w-4 h-4" />
                    <span>محتوى ريلزات</span>
                    {(isDesigner || isAdsSpecialist) && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                  <button
                    type="button"
                    disabled={isDesigner || isVideoEditor}
                    onClick={() => {
                      if (isDesigner || isVideoEditor) return;
                      setFormState((p) => ({ 
                        ...p, 
                        contentType: 'AD_CAMPAIGN',
                        creatorName: client?.adsSpecialist || p.creatorName 
                      }));
                    }}
                    className={cn(
                      "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-black border transition cursor-pointer",
                      formState.contentType === 'AD_CAMPAIGN'
                        ? "bg-slate-950 text-[#fbd700] border-slate-900 shadow-sm"
                        : isDesigner || isVideoEditor
                        ? "bg-slate-100 text-slate-400 border-slate-200 opacity-60 cursor-not-allowed"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    <Megaphone className="w-4 h-4" />
                    <span>حملة إعلانية</span>
                    {(isDesigner || isVideoEditor) && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                </div>

                {/* Title, Platform & Dimensions Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      عنوان أو فكرة المحتوى (اختياري)
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      placeholder="مثال: بوست عرض نهاية الأسبوع"
                      value={formState.title}
                      onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#fbd700] focus:bg-white transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      المنصة المستهدفة
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="Instagram / TikTok"
                      value={formState.platform}
                      onChange={(e) => setFormState((p) => ({ ...p, platform: e.target.value }))}
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#fbd700] focus:bg-white transition"
                    />
                  </div>
                </div>

                {/* 1. وصف التصميم / الملاحظات (Design Description & Notes) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <Palette className="w-4 h-4 text-amber-600" />
                      <span>وصف التصميم / الملاحظات (توجيهات المصمم)</span>
                    </label>
                    <span className="text-[11px] text-slate-400">فكرة المحتوى والعناصر المطلوبة</span>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="اكتب هنا فكرة التصميم، التوجيهات الفنية، الألوان، العناصر المطلوبة أو أي ملاحظات للمصمم..."
                    value={formState.notes}
                    onChange={(e) => setFormState((p) => ({ ...p, notes: e.target.value }))}
                    className="w-full px-4 py-3 text-xs bg-amber-50/30 border border-amber-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#fbd700] focus:border-slate-900 focus:bg-white transition leading-relaxed"
                  />
                </div>

                {/* 2. خانات الكابشن (Caption & Marketing Copy) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-emerald-600" />
                      <span>خانات الكابشن (Caption) والنصوص التسويقية</span>
                    </label>
                    <span className="text-[11px] text-slate-400">يدعم الهاشتاقات والروابط والرموز</span>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="اكتب هنا نص الكابشن التسويقي، تفاصيل المنشور، الهاشتاقات، والدعوة للإجراء (CTA)..."
                    value={formState.description}
                    onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                    className="w-full px-4 py-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#fbd700] focus:border-slate-900 focus:bg-white transition leading-relaxed"
                  />
                </div>

                {/* 3. رفع الوسائط المتعددة (Multiple Images / Files Upload & Instant Previews) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <Upload className="w-4 h-4 text-slate-700" />
                      <span>رفع الوسائط (صورة واحدة أو عدة صور لنفس التصميم)</span>
                    </label>
                    <span className="text-[11px] text-slate-500 font-bold">
                      {formState.mediaUrls.length} ملفات محددة
                    </span>
                  </div>

                  {/* Dropzone with multiple file support */}
                  <div className="border-2 border-dashed border-slate-200 hover:border-amber-400 rounded-2xl p-4 bg-slate-50/60 transition text-center relative group">
                    <input
                      type="file"
                      multiple
                      accept="image/*,video/*"
                      onChange={handleMultipleFileUpload}
                      disabled={isUploading}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                    />

                    {isUploading ? (
                      <div className="py-4 flex flex-col items-center justify-center space-y-2">
                        <RefreshCw className="w-7 h-7 text-[#fbd700] animate-spin" />
                        <span className="text-xs font-bold text-slate-700">
                          {uploadProgressText || 'جاري رفع الملفات إلى الخادم...'}
                        </span>
                      </div>
                    ) : (
                      <div className="py-3 flex flex-col items-center justify-center space-y-1 pointer-events-none">
                        <Upload className="w-7 h-7 text-slate-400 group-hover:text-amber-500 transition-colors" />
                        <span className="text-xs font-bold text-slate-800">
                          انقر لاختيار صورة واحدة أو عدة صور معاً، أو اسحب الملفات هنا
                        </span>
                        <span className="text-[11px] text-slate-400">
                          يدعم صور متعددة وفيديوهات ريلز (JPG, PNG, WEBP, MP4) حتى 50MB
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Previews Grid of Uploaded Files with Delete Option */}
                  {formState.mediaUrls.length > 0 && (
                    <div className="p-3 bg-slate-100/70 rounded-2xl border border-slate-200 space-y-2">
                      <span className="text-[11px] font-bold text-slate-600 block">
                        معاينة الوسائط المرفوعة:
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                        {formState.mediaUrls.map((url, idx) => (
                          <div
                            key={idx}
                            className="relative aspect-square rounded-xl overflow-hidden border-2 border-white shadow-sm bg-slate-900 group/item"
                          >
                            {isVideoUrl(url) ? (
                              <div className="w-full h-full flex items-center justify-center text-white">
                                <Play className="w-5 h-5 fill-white" />
                              </div>
                            ) : (
                              <img src={url} alt="" className="w-full h-full object-cover" />
                            )}

                            {/* Badge */}
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-slate-950/80 text-[10px] text-white font-mono rounded">
                              #{idx + 1}
                            </span>

                            {/* Remove Button */}
                            <button
                              type="button"
                              onClick={() => handleRemoveMedia(idx)}
                              className="absolute top-1 left-1 w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-md transition"
                              title="إزالة الصورة"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Status & Specialist Attribution Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      حالة المحتوى
                    </label>
                    <select
                      value={formState.status}
                      onChange={(e) => setFormState((p) => ({ ...p, status: e.target.value }))}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#fbd700] transition"
                    >
                      {CONTENT_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.label} value={opt.label}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      عضو الفريق المسؤول (المنفذ)
                    </label>
                    <input
                      type="text"
                      placeholder="اسم المصمم أو المونتير..."
                      value={formState.creatorName}
                      onChange={(e) => setFormState((p) => ({ ...p, creatorName: e.target.value }))}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#fbd700] transition"
                    />
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || isUploading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-black bg-slate-950 text-[#fbd700] rounded-xl shadow-md hover:bg-slate-900 transition disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        جاري الحفظ...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        {formState.id ? 'حفظ التعديلات' : 'حفظ وتوثيق المحتوى'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          6. FULL MEDIA PREVIEW LIGHTBOX / PLAYER
          ======================================================== */}
      <AnimatePresence>
        {previewMedia && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md"
            onClick={() => setPreviewMedia(null)}
          >
            <div
              className="relative max-w-4xl w-full bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Lightbox Header */}
              <div className="p-4 bg-slate-950 flex items-center justify-between border-b border-slate-800" dir="rtl">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#fbd700] text-slate-950 rounded text-xs font-black">
                    #{String(previewMedia.serial).padStart(2, '0')}
                  </span>
                  <h4 className="text-sm font-bold text-white truncate max-w-md">
                    {previewMedia.title}
                  </h4>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={previewMedia.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="p-2 text-slate-300 hover:text-white rounded-lg transition"
                    title="تحميل"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => setPreviewMedia(null)}
                    className="p-2 text-slate-300 hover:text-white rounded-lg transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Lightbox Body */}
              <div className="p-4 flex items-center justify-center min-h-[300px] max-h-[75vh]">
                {previewMedia.type === 'VIDEO' ? (
                  <video
                    src={previewMedia.url}
                    controls
                    autoPlay
                    className="max-h-[70vh] w-auto rounded-xl shadow-lg"
                  />
                ) : (
                  <img
                    src={previewMedia.url}
                    alt={previewMedia.title}
                    className="max-h-[70vh] w-auto object-contain rounded-xl shadow-lg"
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
