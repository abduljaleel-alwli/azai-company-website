import React, { useState, useMemo } from 'react';
import { useSearchParams, useParams, useNavigate } from 'react-router-dom';
import useSWR, { useSWRConfig } from 'swr';
import {
  Users,
  Video,
  Palette,
  FileText,
  Megaphone,
  CalendarDays,
  Clock,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  Lock,
  Clapperboard,
  Search,
  RefreshCw,
  AlertCircle,
  Check,
  ChevronLeft,
  X,
  Play,
  Upload,
  Calendar,
  Layers,
  Phone,
  BookmarkCheck,
  Plus,
  Trash2,
  Edit3,
  Copy,
  Eye,
  MessageCircle,
  SendHorizontal,
  Archive,
  FolderOpen,
  ClipboardCheck,
  ArrowRight,
  Image as ImageIcon,
  User,
} from 'lucide-react';
import { useAuth } from '@client/context/AuthContext';
import { useUi } from '@client/context/UiContext';
import { adminService } from '@client/services/adminService';
import { CustomerWithContentCounts } from '@shared/types';
import { cn } from '@client/lib/utils';
import { Portal } from '@client/components/Portal';
import { WeeklyScheduleMatrixView } from '@client/pages/admin/views/scheduling/WeeklyScheduleMatrixView';
import { MonthlyScheduleMatrixView } from '@client/pages/admin/views/scheduling/MonthlyScheduleMatrixView';
import { ClientPublishingScheduleTab } from '@client/pages/admin/views/scheduling/ClientPublishingScheduleTab';
import { AdsBudgetControlPanel } from '@client/components/ads/AdsBudgetControlPanel';

interface StaffWorkspaceViewProps {
  role: 'VIDEO_EDITOR' | 'DESIGNER' | 'CONTENT_WRITER' | 'ADS_SPECIALIST';
}

interface FormState {
  id?: string;
  clientId: string;
  contentType: 'DESIGN' | 'REEL' | 'AD_CAMPAIGN';
  title: string;
  description: string; // Marketing Caption & Hashtags
  notes: string; // Script for Reels or Visual Brief for Designs
  scheduledDate: string;
  status: string;
  mediaUrls: string[];
  platform?: string;
  dimensions?: string;
}

const INITIAL_FORM: FormState = {
  clientId: '',
  contentType: 'DESIGN',
  title: '',
  description: '',
  notes: '',
  scheduledDate: '',
  status: 'قيد التنفيذ',
  mediaUrls: [],
  platform: 'Instagram',
  dimensions: '1080×1080 (مربع بوست)',
};

const PLATFORM_OPTIONS = [
  'Instagram',
  'TikTok',
  'Snapchat',
  'Facebook',
  'YouTube Shorts',
  'LinkedIn',
  'منصات متعددة',
];

const DESIGN_DIMENSION_OPTIONS = [
  '1080×1080 (مربع بوست)',
  '1080×1350 (رأسي 4:5)',
  '1080×1920 (ستوري / 9:16)',
  'كاروسيل متعدد الشرائح',
  '1920×1080 (بنر أفقي)',
];

const REEL_DIMENSION_OPTIONS = [
  '1080×1920 (ريلز رأسي 9:16)',
  '9:16 — ريلز قصير (30 ثانية)',
  '9:16 — ريلز متوسط (60 ثانية)',
  '16:9 — فيديو عرضي',
];

const getLocalDateStr = (d: Date = new Date()): string => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const getArabicDayName = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  try {
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())
      ? `${dateStr.trim()}T12:00:00`
      : dateStr;
    const d = new Date(normalized);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(d);
  } catch {
    return '';
  }
};

// Safe date-time formatter in Arabic
const formatFullDateTime = (dateStr?: string | null) => {
  if (!dateStr) return 'غير محدد';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const dayName = new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(d);
    const dateFormatted = new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
    const timeFormatted = new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
    return `${dayName}، ${dateFormatted} (${timeFormatted})`;
  } catch {
    return dateStr;
  }
};

const formatDateOnly = (dateStr?: string | null) => {
  if (!dateStr) return 'غير محدد';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
};

export const StaffWorkspaceView: React.FC<StaffWorkspaceViewProps> = ({ role }) => {
  const { user } = useAuth();
  const { toast, confirm } = useUi();
  const { mutate: globalMutate } = useSWRConfig();
  const navigate = useNavigate();
  const { clientId: urlClientId } = useParams<{ clientId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active tab from URL query params (ADS_SPECIALIST defaults to 'campaigns' budget panel; others default to 'tasks')
  const rawTab =
    searchParams.get('tab') || (role === 'ADS_SPECIALIST' ? 'campaigns' : 'tasks');
  const activeTab = rawTab === 'schedule' ? 'tasks' : rawTab;

  const setActiveTab = (tab: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  };

  // Weekly vs Monthly switcher inside Tasks section
  const [scheduleViewMode, setScheduleViewMode] = useState<'WEEKLY' | 'MONTHLY'>('WEEKLY');

  const [search, setSearch] = useState('');
  const [feedTypeFilter, setFeedTypeFilter] = useState<'ALL' | 'DESIGN' | 'REEL' | 'AD_CAMPAIGN'>('ALL');
  const [feedStatusFilter, setFeedStatusFilter] = useState<string>('ALL');
  const [feedClientFilter, setFeedClientFilter] = useState<string>('ALL');

  // Dedicated Assigned Client Page state (driven by URL param or click on client box/card)
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const activeClientPageId = urlClientId || selectedClientId;
  const [clientPageTab, setClientPageTab] = useState<'SEPARATED' | 'DESIGN' | 'REEL' | 'AD_CAMPAIGN' | 'SCHEDULE'>(
    role === 'DESIGNER'
      ? 'DESIGN'
      : role === 'VIDEO_EDITOR'
      ? 'REEL'
      : role === 'ADS_SPECIALIST'
      ? 'AD_CAMPAIGN'
      : 'SEPARATED'
  );
  const [writerClientFilter, setWriterClientFilter] = useState<string>('ALL');
  const [writerTypeFilter, setWriterTypeFilter] = useState<'ALL' | 'DESIGN' | 'REEL'>('ALL');

  // CRUD Modal State (for Content Writer & Staff)
  const [isCrudModalOpen, setIsCrudModalOpen] = useState(false);
  const [crudForm, setCrudForm] = useState<FormState>(INITIAL_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Lightbox Media Preview
  const [previewMedia, setPreviewMedia] = useState<{
    url: string;
    title: string;
    type: 'IMAGE' | 'VIDEO';
  } | null>(null);

  // Status update tracker
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);

  // Auto-hide completed tasks in active workspace view
  const [showCompletedInActiveFeed, setShowCompletedInActiveFeed] = useState(false);

  // Archive Filter State
  const [archiveDateFilter, setArchiveDateFilter] = useState<'TODAY' | 'YESTERDAY' | 'WEEK' | 'ALL'>('TODAY');
  const [archiveStatusFilter, setArchiveStatusFilter] = useState<'ALL' | 'COMPLETED' | 'IN_PROGRESS'>('ALL');
  const [archiveCustomDate, setArchiveCustomDate] = useState<string>('');

  // Daily Performance Report State
  const [reportDate, setReportDate] = useState(() => getLocalDateStr());
  const [tasksSummary, setTasksSummary] = useState('');
  const [completedCountInput, setCompletedCountInput] = useState<number>(0);
  const [inProgressCountInput, setInProgressCountInput] = useState<number>(0);
  const [hoursWorkedInput, setHoursWorkedInput] = useState<number>(8);
  const [challengesInput, setChallengesInput] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Enforce strict role-locked content type for server & UI filters
  const lockedRoleContentType: 'DESIGN' | 'REEL' | 'AD_CAMPAIGN' | null =
    role === 'DESIGNER'
      ? 'DESIGN'
      : role === 'VIDEO_EDITOR'
      ? 'REEL'
      : role === 'ADS_SPECIALIST'
      ? 'AD_CAMPAIGN'
      : null;

  // 1. Fetch Directory (Server-enforces strict RBAC assignment, scoped strictly by user?.id)
  const {
    data: directoryData,
    isLoading: isDirLoading,
    mutate: mutateDirectory,
  } = useSWR(
    user?.id ? ['/admin/customer-content/directory', user.id, user.role, search] : null,
    () =>
      adminService.getCustomerContentDirectory({
        search: search.trim() || undefined,
      }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  // 2. Fetch Content Feed across assigned clients (strictly isolated on backend & scoped by user?.id)
  const effectiveFeedType =
    lockedRoleContentType || (feedTypeFilter !== 'ALL' ? feedTypeFilter : undefined);

  const {
    data: feedData,
    isLoading: isFeedLoading,
    mutate: mutateFeed,
  } = useSWR(
    user?.id
      ? [
          '/admin/customer-content/feed',
          user.id,
          user.role,
          effectiveFeedType || 'ALL',
          feedStatusFilter,
          feedClientFilter,
          search,
        ]
      : null,
    () =>
      adminService.getCustomerContentFeed({
        type: effectiveFeedType,
        status: feedStatusFilter !== 'ALL' ? feedStatusFilter : undefined,
        clientId: feedClientFilter !== 'ALL' ? feedClientFilter : undefined,
        search: search.trim() || undefined,
        limit: 300,
      }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  // 3. Fetch specific client content when inside the Assigned Client Page (scoped by user?.id)
  const {
    data: clientContentData,
    error: clientContentError,
    mutate: mutateClientContent,
    isLoading: isClientContentLoading,
  } = useSWR(
    user?.id && activeClientPageId
      ? ['/admin/customer-content/client', user.id, activeClientPageId]
      : null,
    () => (activeClientPageId ? adminService.getCustomerContent(activeClientPageId) : null),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  // 4. Fetch staff's own daily performance reports (scoped by user?.id)
  const {
    data: myReportsData,
    mutate: mutateMyReports,
    isLoading: isMyReportsLoading,
  } = useSWR(
    user?.id && activeTab === 'daily-report'
      ? ['/admin/staff-reports/my-reports', user.id]
      : null,
    () => adminService.getMyStaffDailyReports(),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );
  const myReports: any[] = myReportsData?.reports || [];

  const directory: CustomerWithContentCounts[] = directoryData?.directory || [];
  const rawFeedItems: any[] = feedData?.items || [];

  // Role-isolated feed items safeguard + strict descending sort (newest created first)
  const feedItems = useMemo(() => {
    const filtered = lockedRoleContentType
      ? rawFeedItems.filter((item) => item.contentType === lockedRoleContentType)
      : [...rawFeedItems];
    return [...filtered].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        (b.serialNumber || 0) - (a.serialNumber || 0)
    );
  }, [rawFeedItems, lockedRoleContentType]);

  const activeFeedItems = useMemo(() => {
    return feedItems.filter((item) =>
      showCompletedInActiveFeed ? true : !(item.status === 'تم الإنجاز' || item.status === 'معتمد' || item.status === 'تم النشر')
    );
  }, [feedItems, showCompletedInActiveFeed]);

  // Grouped Per-Client Content Boxes ("صناديق المحتوى لكل عميل") preventing cross-client & cross-type overlap
  const clientContentBoxes = useMemo(() => {
    const sortNewestFirst = (a: any, b: any) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

    return directory.map((client) => {
      const clientItemsAll = feedItems
        .filter((item) => (item.clientId || item.client?.id) === client.id)
        .sort(sortNewestFirst);
      const clientItemsActive = activeFeedItems
        .filter((item) => (item.clientId || item.client?.id) === client.id)
        .sort(sortNewestFirst);

      return {
        client,
        allItems: clientItemsAll,
        activeItems: clientItemsActive,
        designItems: clientItemsAll.filter((i) => i.contentType === 'DESIGN'),
        reelItems: clientItemsAll.filter((i) => i.contentType === 'REEL'),
        adItems: clientItemsAll.filter((i) => i.contentType === 'AD_CAMPAIGN'),
        activeDesignItems: clientItemsActive.filter((i) => i.contentType === 'DESIGN'),
        activeReelItems: clientItemsActive.filter((i) => i.contentType === 'REEL'),
        activeAdItems: clientItemsActive.filter((i) => i.contentType === 'AD_CAMPAIGN'),
      };
    });
  }, [directory, feedItems, activeFeedItems]);

  const activeClientPageRecord: CustomerWithContentCounts | null = useMemo(() => {
    if (!activeClientPageId) return null;
    return (
      clientContentData?.client ||
      directory.find((c) => c.id === activeClientPageId) ||
      null
    );
  }, [activeClientPageId, clientContentData, directory]);

  const isCompletedStatus = (st?: string | null) =>
    st === 'تم الإنجاز' || st === 'معتمد' || st === 'تم النشر';

  // Compute stats for today using local calendar date
  const todayTasksStats = useMemo(() => {
    const todayStr = getLocalDateStr();
    const isSameLocalDay = (val?: string | null) => {
      if (!val) return false;
      const d = new Date(val);
      return !isNaN(d.getTime()) && getLocalDateStr(d) === todayStr;
    };
    const todayCompleted = feedItems.filter((i) => {
      const isComp = isCompletedStatus(i.status);
      const isToday = isSameLocalDay(i.updatedAt) || isSameLocalDay(i.createdAt) || isSameLocalDay(i.scheduledDate);
      return isComp && isToday;
    }).length;
    const todayInProgress = feedItems.filter((i) => !isCompletedStatus(i.status)).length;
    return { todayCompleted, todayInProgress };
  }, [feedItems]);

  // Sync inputs when opening daily report tab
  React.useEffect(() => {
    if (
      activeTab === 'daily-report' &&
      completedCountInput === 0 &&
      todayTasksStats.todayCompleted > 0
    ) {
      setCompletedCountInput(todayTasksStats.todayCompleted);
      setInProgressCountInput(todayTasksStats.todayInProgress);
    }
  }, [activeTab, todayTasksStats, completedCountInput]);

  const handleSubmitDailyReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tasksSummary.trim()) {
      toast('يرجى كتابة وتوثيق ملخص ما تم إنجازه وعمله خلال اليوم', 'error');
      return;
    }

    try {
      setIsSubmittingReport(true);
      await adminService.submitStaffDailyReport({
        tasksSummary: tasksSummary.trim(),
        completedCount: completedCountInput,
        inProgressCount: inProgressCountInput,
        hoursWorked: hoursWorkedInput,
        challenges: challengesInput.trim() || undefined,
        reportDate: reportDate,
      });
      toast('تم إرسال التقرير اليومي باليوم والتاريخ فورياً إلى لوحة تحكم الإدارة بنجاح!', 'success');
      setTasksSummary('');
      setChallengesInput('');
      await Promise.all([
        mutateMyReports(),
        globalMutate((key) => Array.isArray(key) && key[0] === '/admin/staff-reports'),
      ]);
    } catch (err: any) {
      toast(err?.message || 'فشل إرسال التقرير اليومي', 'error');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Sync default clientPageTab when switching roles
  React.useEffect(() => {
    setClientPageTab(
      role === 'DESIGNER'
        ? 'DESIGN'
        : role === 'VIDEO_EDITOR'
        ? 'REEL'
        : role === 'ADS_SPECIALIST'
        ? 'AD_CAMPAIGN'
        : 'SEPARATED'
    );
  }, [role, activeClientPageId]);

  // Unified Luxury Olive/Pistachio/Gold Role Metadata
  const ROLE_META = {
    CONTENT_WRITER: {
      title: 'لوحة كاتب المحتوى والتسويق',
      badge: 'كاتب المحتوى والسيناريوهات',
      icon: FileText,
      studioTab: 'crud',
      studioLabel: 'استوديو كتابة المحتوى (CRUD)',
      taskLabel: 'النصوص والكابشن والسيناريوهات',
    },
    VIDEO_EDITOR: {
      title: 'لوحة مختص المونتاج والريلز',
      badge: 'مختص المونتاج والريلز',
      icon: Clapperboard,
      studioTab: 'reels',
      studioLabel: 'محتوى وسيناريوهات الريلز',
      taskLabel: 'مقاطع الريلز والفيديوهات',
    },
    DESIGNER: {
      title: 'لوحة مصمم الجرافيك',
      badge: 'مصمم الجرافيك والوسائط',
      icon: Palette,
      studioTab: 'designs',
      studioLabel: 'محتوى وتوجيهات التصاميم',
      taskLabel: 'تصاميم الجرافيك والبوستات',
    },
    ADS_SPECIALIST: {
      title: 'لوحة مسؤول الحملات الإعلانية',
      badge: 'مسؤول الحملات والميزانيات',
      icon: Megaphone,
      studioTab: 'campaigns',
      studioLabel: 'جدول الحملات والميزانيات',
      taskLabel: 'الحملات والإعلانات الممولة',
    },
  };

  const meta = ROLE_META[role];
  const RoleIcon = meta.icon;

  // Quota totals across assigned clients
  const totalDesignsQuota = useMemo(
    () => directory.reduce((acc, c) => acc + (c.packageDetails?.designsCount || c.designsCount || 0), 0),
    [directory]
  );
  const totalReelsQuota = useMemo(
    () => directory.reduce((acc, c) => acc + (c.packageDetails?.reelsCount || c.reelsCount || 0), 0),
    [directory]
  );
  const totalAdsQuota = useMemo(
    () => directory.reduce((acc, c) => acc + (c.packageDetails?.adsCount || c.adsCount || 0), 0),
    [directory]
  );

  // Open Create Content Modal (strictly respects role write scope)
  const handleOpenCreateModal = (
    defaultType?: 'DESIGN' | 'REEL' | 'AD_CAMPAIGN',
    targetClientId?: string
  ) => {
    const resolvedType: 'DESIGN' | 'REEL' | 'AD_CAMPAIGN' =
      role === 'DESIGNER'
        ? 'DESIGN'
        : role === 'VIDEO_EDITOR'
        ? 'REEL'
        : role === 'ADS_SPECIALIST'
        ? 'AD_CAMPAIGN'
        : defaultType || 'DESIGN';
    const chosenClient = targetClientId || activeClientPageId || directory[0]?.id || '';
    setCrudForm({
      ...INITIAL_FORM,
      clientId: chosenClient,
      contentType: resolvedType,
      dimensions:
        resolvedType === 'REEL' ? REEL_DIMENSION_OPTIONS[0] : DESIGN_DIMENSION_OPTIONS[0],
      status: 'قيد التنفيذ',
    });
    setIsCrudModalOpen(true);
  };

  // Open Edit Content Modal
  const handleOpenEditModal = (item: any) => {
    let mediaList: string[] = [];
    if (item.attachments) {
      try {
        const parsed = JSON.parse(item.attachments);
        if (Array.isArray(parsed)) mediaList = parsed;
      } catch {
        mediaList = item.attachments
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);
      }
    }
    if (item.mediaUrl && !mediaList.includes(item.mediaUrl)) {
      mediaList.unshift(item.mediaUrl);
    }

    setCrudForm({
      id: item.id,
      clientId: item.clientId || item.client?.id,
      contentType: item.contentType,
      title: item.title || '',
      description: item.description || '',
      notes: item.notes || '',
      scheduledDate: item.scheduledDate ? item.scheduledDate.substring(0, 16) : '',
      status: item.status || 'قيد التنفيذ',
      mediaUrls: mediaList,
      platform: item.platform || 'Instagram',
      dimensions:
        item.dimensions ||
        (item.contentType === 'REEL'
          ? REEL_DIMENSION_OPTIONS[0]
          : DESIGN_DIMENSION_OPTIONS[0]),
    });
    setIsCrudModalOpen(true);
  };

  // Handle Multi-file upload for attachments
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? (Array.from(e.target.files) as File[]) : [];
    if (files.length === 0) return;

    for (const f of files) {
      if (f.size > 50 * 1024 * 1024) {
        toast(`الملف "${f.name}" يتجاوز الحجم المسموح به (50 ميغابايت)`, 'error');
        return;
      }
    }

    try {
      setIsUploading(true);
      const res = await adminService.uploadCustomerContentMedia(files);
      const urls: string[] = [];
      if (res?.urls && Array.isArray(res.urls)) {
        urls.push(...res.urls);
      } else if (res?.url) {
        urls.push(res.url);
      } else if (res?.files && Array.isArray(res.files)) {
        res.files.forEach((item: any) => item?.url && urls.push(item.url));
      }

      if (urls.length > 0) {
        setCrudForm((prev) => ({
          ...prev,
          mediaUrls: [...prev.mediaUrls, ...urls],
        }));
        toast(`تم رفع ${urls.length} ملف بنجاح`, 'success');
      }
    } catch (err: any) {
      toast(err?.message || 'فشل رفع الملفات', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  // Save Content Item (Create / Update)
  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crudForm.clientId) {
      toast('يرجى اختيار العميل المسند أولاً', 'error');
      return;
    }

    if (!crudForm.title.trim() && !crudForm.description.trim() && !crudForm.notes.trim()) {
      toast('يرجى كتابة عنوان أو كابشن أو توجيهات للمحتوى', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const primaryMedia = crudForm.mediaUrls[0] || null;
      const attachments =
        crudForm.mediaUrls.length > 0 ? JSON.stringify(crudForm.mediaUrls) : null;

      // Staff roles cannot set or alter scheduledDate (strictly Admin-locked on backend)
      const payload = {
        contentType: crudForm.contentType,
        title: crudForm.title.trim() || undefined,
        description: crudForm.description.trim() || null,
        notes: crudForm.notes.trim() || null,
        mediaUrl: primaryMedia,
        thumbnailUrl: primaryMedia,
        attachments,
        status: crudForm.status || 'قيد التنفيذ',
        platform: crudForm.platform || 'Instagram',
        dimensions: crudForm.dimensions || undefined,
        creatorName: user?.name || (role === 'CONTENT_WRITER' ? 'كاتب المحتوى' : 'فريق العمل'),
      };

      if (crudForm.id) {
        await adminService.updateCustomerContentItem(crudForm.id, payload);
        toast('تم تحديث المحتوى بنجاح', 'success');
      } else {
        await adminService.createCustomerContent(crudForm.clientId, payload);
        const typeArabic =
          crudForm.contentType === 'DESIGN'
            ? 'التصميم'
            : crudForm.contentType === 'REEL'
            ? 'الريلز'
            : 'الحملة الإعلانية';
        toast(`تم إنشاء محتوى ${typeArabic} وإسناده لصندوق العميل بنجاح`, 'success');
      }

      setIsCrudModalOpen(false);
      await Promise.all([mutateFeed(), mutateDirectory(), mutateClientContent()]);
    } catch (err: any) {
      toast(err?.message || 'حدث خطأ أثناء حفظ المحتوى', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Content Item
  const handleDeleteContent = async (item: any) => {
    const isConfirmed = await confirm({
      title: `حذف ${item.contentType === 'DESIGN' ? 'التصميم' : 'الريلز'} #${String(item.serialNumber).padStart(2, '0')}`,
      message: 'هل أنت متأكد من رغبتك في حذف هذا المحتوى نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
      confirmLabel: 'نعم، حذف نهائي',
      cancelLabel: 'إلغاء',
    });

    if (!isConfirmed) return;

    try {
      await adminService.deleteCustomerContentItem(item.id);
      toast('تم حذف المحتوى بنجاح', 'success');
      await Promise.all([mutateFeed(), mutateDirectory(), mutateClientContent()]);
    } catch (err: any) {
      toast(err?.message || 'فشل حذف المحتوى', 'error');
    }
  };

  // Update Item Status
  const handleQuickStatusUpdate = async (itemId: string, newStatus: string) => {
    try {
      setStatusUpdatingId(itemId);
      await adminService.updateCustomerContentItem(itemId, { status: newStatus });
      if (newStatus === 'تم الإنجاز') {
        toast('تم إنجاز المهمة بنجاح وإخفاؤها تلقائياً من قائمة المهام النشطة.', 'success');
      } else {
        toast(`تم تغيير الحالة إلى "${newStatus}"`, 'success');
      }
      await Promise.all([mutateFeed(), mutateDirectory(), mutateClientContent()]);
    } catch (err: any) {
      toast(err?.response?.data?.message || err?.message || 'فشل تحديث الحالة', 'error');
    } finally {
      setStatusUpdatingId(null);
    }
  };

  // Copy text helper
  const handleCopyText = (text: string, id: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast('تم نسخ الكابشن إلى الحافظة بنجاح', 'success');
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Parse media list from item
  const parseMediaList = (item: any): string[] => {
    const list: string[] = [];
    if (item.attachments) {
      try {
        const parsed = JSON.parse(item.attachments);
        if (Array.isArray(parsed)) {
          parsed.forEach(
            (u) => typeof u === 'string' && u.trim() && !list.includes(u) && list.push(u.trim())
          );
        }
      } catch {
        item.attachments.split(',').forEach((u: string) => {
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

  const isVideo = (url?: string | null) => {
    if (!url) return false;
    const l = url.toLowerCase();
    return l.endsWith('.mp4') || l.endsWith('.mov') || l.endsWith('.webm') || l.includes('/video/');
  };

  const handleOpenClientById = (clientId: string) => {
    setSelectedClientId(clientId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseClientPage = () => {
    setSelectedClientId(null);
    if (urlClientId) {
      const baseSlug =
        role === 'CONTENT_WRITER'
          ? 'writer'
          : role === 'DESIGNER'
          ? 'designer'
          : role === 'VIDEO_EDITOR'
          ? 'editor'
          : 'ads';
      navigate(`/${baseSlug}/dashboard?tab=${activeTab}`);
    }
  };

  const refreshAllData = () => {
    mutateDirectory();
    mutateFeed();
    if (activeClientPageId) {
      mutateClientContent();
    }
  };

  // Shared non-overlapping content card renderer used inside Per-Client Boxes & Client Page
  const renderContentBoxCard = (
    item: any,
    options?: {
      showClientBadge?: boolean;
      allowQuickStatus?: boolean;
      allowWriterCrud?: boolean;
    }
  ) => {
    const mediaList = parseMediaList(item);
    const isUpdating = statusUpdatingId === item.id;
    const isComp = isCompletedStatus(item.status);
    const serialStr = `#${String(item.serialNumber || 1).padStart(2, '0')}`;
    const writerName = item.creatorName || item.client?.contentWriter || 'كاتب المحتوى';

    return (
      <div
        key={item.id}
        className="p-3.5 sm:p-5 rounded-2xl bg-[#fbfcf8] border border-[#dbe4cc] hover:border-[#8eb24b] transition-all flex flex-col justify-between space-y-4 shadow-2xs min-w-0"
      >
        <div className="space-y-3">
          {/* Header Row: Serial · Type · Platform · Status */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold text-[#5e7042]">
                <span className="font-mono font-black text-[#18220b] bg-[#eef4e2] border border-[#c7d8a7] px-2 py-0.5 rounded-md tabular-nums">
                  {serialStr}
                </span>
                <span
                  className={cn(
                    'font-black',
                    item.contentType === 'DESIGN'
                      ? 'text-amber-800'
                      : item.contentType === 'REEL'
                      ? 'text-sky-800'
                      : 'text-[#354b16]'
                  )}
                >
                  {item.contentType === 'DESIGN'
                    ? 'تصميم جرافيك'
                    : item.contentType === 'REEL'
                    ? 'فيديو ريلز'
                    : 'حملة إعلانية'}
                </span>
                {item.platform && (
                  <>
                    <span className="text-[#cad6b5]">·</span>
                    <span>{item.platform}</span>
                  </>
                )}
                {item.dimensions && (
                  <>
                    <span className="text-[#cad6b5]">·</span>
                    <span className="truncate">{item.dimensions}</span>
                  </>
                )}
              </div>

              {options?.showClientBadge && item.client?.name && (
                <button
                  type="button"
                  onClick={() => item.client?.id && handleOpenClientById(item.client.id)}
                  className="text-[11px] font-black text-[#65842e] hover:text-[#253214] hover:underline cursor-pointer block truncate"
                >
                  العميل: {item.client.name}
                </button>
              )}

              <h3 className="text-sm sm:text-base font-black text-[#18220b] leading-snug">
                {item.title || `محتوى ${serialStr}`}
              </h3>

              <div className="flex items-center gap-1.5 text-[11px] text-[#5e7042] font-bold">
                <User className="w-3 h-3 text-[#65842e]" />
                <span>أُعد بواسطة:</span>
                <span className="text-[#18220b]">{writerName}</span>
              </div>
            </div>

            <span
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-black border shrink-0',
                isComp
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : item.status === 'جاهز للمراجعة'
                  ? 'bg-[#fef9dc] text-[#7a5d00] border-[#ebd776]'
                  : 'bg-[#eef4e2] text-[#2b3b14] border-[#c7d8a7]'
              )}
            >
              {item.status}
            </span>
          </div>

          {/* 1. Marketing Caption */}
          {item.description && (
            <div className="p-3.5 bg-white rounded-xl border border-[#dbe4cc] text-xs text-[#2c3b16] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[#647649] font-black">
                  الكابشن والنص التسويقي:
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyText(item.description, item.id)}
                  className="text-[10px] font-black text-[#2b3b14] hover:text-[#65842e] flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === item.id ? (
                    <Check className="w-3 h-3 text-emerald-700" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>نسخ</span>
                </button>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed line-clamp-4">{item.description}</p>
            </div>
          )}

          {/* 2. Brief / Script */}
          {item.notes ? (
            <div className="p-3.5 bg-[#f4f7ee] rounded-xl border border-[#e2ead3] text-xs text-[#18220b] space-y-1">
              <span className="text-[10px] text-[#354b16] font-black flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#c99e00]" />
                <span>
                  {item.contentType === 'REEL'
                    ? 'سيناريو الفيديو وتوجيهات المونتير:'
                    : item.contentType === 'AD_CAMPAIGN'
                    ? 'تفاصيل الحملة الإعلانية:'
                    : 'توجيهات المصمم والعناصر البصرية:'}
                </span>
              </span>
              <p className="whitespace-pre-wrap leading-relaxed">{item.notes}</p>
            </div>
          ) : null}

          {/* 3. Visual References */}
          {mediaList.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[10px] text-[#647649] font-bold block">
                المراجع البصرية والملفات ({mediaList.length}):
              </span>
              <div className="flex items-center gap-2 overflow-x-auto pt-0.5">
                {mediaList.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setPreviewMedia({
                        url,
                        title: item.title || `مرفق ${serialStr}`,
                        type: isVideo(url) ? 'VIDEO' : 'IMAGE',
                      })
                    }
                    className="w-14 h-14 rounded-xl overflow-hidden border border-[#cad6b5] hover:border-[#253214] shrink-0 cursor-pointer bg-slate-100"
                  >
                    {isVideo(url) ? (
                      <div className="w-full h-full bg-[#253214] flex items-center justify-center text-[#fbd700]">
                        <Play className="w-4 h-4 fill-current" />
                      </div>
                    ) : (
                      <img src={url} alt="attachment" className="w-full h-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#e5ecda] space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4b5d31]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#65842e]" />
              <span>النشر:</span>
              <strong className="text-[#18220b] tabular-nums">
                {formatFullDateTime(item.scheduledDate)}
              </strong>
            </span>
            <span className="text-[10px] text-[#647649] tabular-nums">
              أضيف: {formatDateOnly(item.createdAt)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            {options?.allowQuickStatus && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['قيد التنفيذ', 'جاهز للمراجعة', 'تم الإنجاز', 'تم النشر'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleQuickStatusUpdate(item.id, st)}
                    className={cn(
                      'px-2.5 py-1.5 min-h-[32px] rounded-lg text-[10px] font-black transition cursor-pointer flex items-center gap-1',
                      item.status === st
                        ? st === 'تم الإنجاز' || st === 'تم النشر'
                          ? 'bg-emerald-600 text-white'
                          : st === 'جاهز للمراجعة'
                          ? 'bg-[#253214] text-[#fbd700]'
                          : 'bg-[#fbd700] text-[#18220b]'
                        : st === 'تم الإنجاز'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-600 hover:text-white'
                        : 'bg-[#eef4e2] text-[#354b16] hover:bg-[#e1ecd0]'
                    )}
                  >
                    {st === 'تم الإنجاز' && <CheckCircle2 className="w-3 h-3" />}
                    <span>{st}</span>
                  </button>
                ))}
              </div>
            )}

            {options?.allowWriterCrud && role === 'CONTENT_WRITER' && (
              <div className="flex items-center gap-1.5 mr-auto">
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(item)}
                  className="px-2.5 py-1.5 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                  title="تعديل المحتوى"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteContent(item)}
                  className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl transition cursor-pointer"
                  title="حذف المحتوى"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full min-w-0 overflow-x-hidden space-y-6 sm:space-y-8 animate-in fade-in duration-500 pb-12 sm:pb-20" dir="rtl">
      {activeClientPageId ? (
        /* ========================================================
           DEDICATED NON-OVERLAPPING ASSIGNED CLIENT PAGE ("صفحة العميل المسند")
           Strictly isolated per client & per role with separated content boxes
           ======================================================== */
        <div className="space-y-5 sm:space-y-6">
          {/* Top Bar: Breadcrumb & Quick Actions */}
          <div className="bg-white rounded-2xl border border-[#dbe4cc] px-4 sm:px-5 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={handleCloseClientPage}
                className="px-4 py-2 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة إلى صناديق المحتوى</span>
              </button>
              <span className="text-[#cad6b5]">/</span>
              <span className="text-xs font-bold text-[#647649]">صفحة العميل المسند</span>
              <span className="text-[#cad6b5]">/</span>
              <span className="text-sm font-black text-[#18220b]">
                {activeClientPageRecord?.name || 'جاري التحميل...'}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {role === 'CONTENT_WRITER' && activeClientPageRecord && (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenCreateModal('DESIGN', activeClientPageRecord.id)}
                    className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Palette className="w-4 h-4" />
                    <span>+ إضافة تصميم للعميل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenCreateModal('REEL', activeClientPageRecord.id)}
                    className="px-4 py-2 bg-[#fbd700] hover:bg-[#e5c400] text-[#18220b] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Clapperboard className="w-4 h-4" />
                    <span>+ إضافة ريلز للعميل</span>
                  </button>
                </>
              )}
              {role === 'ADS_SPECIALIST' && activeClientPageRecord && (
                <button
                  type="button"
                  onClick={() => handleOpenCreateModal('AD_CAMPAIGN', activeClientPageRecord.id)}
                  className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Megaphone className="w-4 h-4" />
                  <span>+ إضافة حملة إعلانية للعميل</span>
                </button>
              )}
              <button
                type="button"
                onClick={refreshAllData}
                className="p-2 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl transition cursor-pointer"
                title="تحديث محتوى العميل"
              >
                <RefreshCw
                  className={cn(
                    'w-4 h-4',
                    isClientContentLoading && 'animate-spin text-[#65842e]'
                  )}
                />
              </button>
            </div>
          </div>

          {isClientContentLoading && !activeClientPageRecord ? (
            <div className="bg-white rounded-[2rem] border border-[#dbe4cc] p-16 text-center space-y-3">
              <RefreshCw className="w-9 h-9 animate-spin mx-auto text-[#65842e]" />
              <p className="text-sm font-black text-[#18220b]">جاري تحميل صفحة وصناديق العميل...</p>
            </div>
          ) : clientContentError || !activeClientPageRecord ? (
            <div className="bg-white rounded-[2rem] border border-rose-200 p-12 text-center space-y-4 max-w-xl mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black text-[#18220b]">
                تعذر فتح صفحة العميل أو غير مصرح بالوصول
              </h3>
              <p className="text-xs text-[#5e7042]">
                هذا القسم معزول أمنياً ويعرض فقط العملاء المسندين لحسابك من الإدارة.
              </p>
              <button
                type="button"
                onClick={handleCloseClientPage}
                className="px-6 py-2.5 bg-[#253214] text-[#fbd700] rounded-xl text-xs font-black cursor-pointer"
              >
                العودة إلى لوحة العمل
              </button>
            </div>
          ) : (() => {
            const clientObj = activeClientPageRecord;
            const pkg = clientObj.packageDetails;
            const allClientItems: any[] = (clientContentData?.contents || [])
              .filter((item: any) =>
                lockedRoleContentType ? item.contentType === lockedRoleContentType : true
              )
              .sort(
                (a: any, b: any) =>
                  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
                  (b.serialNumber || 0) - (a.serialNumber || 0)
              );

            const clientDesigns = allClientItems.filter((i) => i.contentType === 'DESIGN');
            const clientReels = allClientItems.filter((i) => i.contentType === 'REEL');
            const clientAds = allClientItems.filter((i) => i.contentType === 'AD_CAMPAIGN');

            return (
              <>
                {/* Client Identity, Team Attribution & Package Quotas */}
                <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-[#e5ecda]">
                    <div className="flex items-start gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-[#253214] border-2 border-[#fbd700]/50 text-[#fbd700] flex items-center justify-center text-2xl font-black shrink-0">
                        {clientObj.name.charAt(0)}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h1 className="text-2xl font-black text-[#18220b]">{clientObj.name}</h1>
                          <span className="px-2.5 py-0.5 bg-[#eef4e2] text-[#2b3b14] border border-[#c7d8a7] rounded-lg text-xs font-black">
                            {clientObj.status || 'جاري'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#4b5d31] font-medium">
                          {pkg?.packageName || clientObj.service || 'إدارة المحتوى'} · فترة الاشتراك:{' '}
                          <strong className="text-[#18220b] tabular-nums">
                            {formatDateOnly(clientObj.startDate)} — {formatDateOnly(clientObj.endDate)}
                          </strong>
                        </p>
                      </div>
                    </div>

                    {clientObj.phone && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <a
                          href={`https://wa.me/${clientObj.phone.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 bg-[#eef4e2] hover:bg-[#e1ecd0] text-[#253214] border border-[#c7d8a7] rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                        >
                          <MessageCircle className="w-4 h-4 text-[#5b7827]" />
                          <span>واتساب العميل</span>
                        </a>
                        <a
                          href={`tel:${clientObj.phone}`}
                          className="px-4 py-2 bg-[#fbfcf8] border border-[#dbe4cc] text-[#18220b] rounded-xl text-xs font-mono font-bold"
                          dir="ltr"
                        >
                          {clientObj.phone}
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Assigned Team Members Strip (No Overlap, Clear Responsibility) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#f7faf0] border border-[#dbe4cc] flex items-center gap-3">
                      <FileText className="w-5 h-5 text-[#5b7827] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-[#647649] block">
                          كاتب المحتوى المسند
                        </span>
                        <span className="text-xs font-black text-[#18220b] truncate block">
                          {clientObj.contentWriter || 'غير محدد'}
                        </span>
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#fbfcf8] border border-[#dbe4cc] flex items-center gap-3">
                      <Palette className="w-5 h-5 text-amber-700 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-[#647649] block">
                          المصمم المسؤول
                        </span>
                        <span className="text-xs font-black text-[#18220b] truncate block">
                          {clientObj.designer || 'غير محدد'}
                        </span>
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#fbfcf8] border border-[#dbe4cc] flex items-center gap-3">
                      <Clapperboard className="w-5 h-5 text-sky-700 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-[#647649] block">
                          المونتير المسؤول
                        </span>
                        <span className="text-xs font-black text-[#18220b] truncate block">
                          {clientObj.videoEditor || 'غير محدد'}
                        </span>
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#fbfcf8] border border-[#dbe4cc] flex items-center gap-3">
                      <Megaphone className="w-5 h-5 text-[#354b16] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-[#647649] block">
                          مسؤول الإعلانات
                        </span>
                        <span className="text-xs font-black text-[#18220b] truncate block">
                          {clientObj.adsSpecialist || 'غير محدد'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quotas Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {role !== 'ADS_SPECIALIST' && role !== 'VIDEO_EDITOR' && (
                      <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                        <span className="text-[11px] font-bold text-amber-900 block">
                          صندوق التصاميم (المسجل / الكوتة)
                        </span>
                        <span className="text-xl font-black text-[#18220b] tabular-nums mt-0.5 block">
                          {clientDesigns.length} / {pkg?.designsCount ?? clientObj.designsCount ?? 0}
                        </span>
                      </div>
                    )}
                    {role !== 'ADS_SPECIALIST' && role !== 'DESIGNER' && (
                      <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
                        <span className="text-[11px] font-bold text-sky-900 block">
                          صندوق الريلز (المسجل / الكوتة)
                        </span>
                        <span className="text-xl font-black text-[#18220b] tabular-nums mt-0.5 block">
                          {clientReels.length} / {pkg?.reelsCount ?? clientObj.reelsCount ?? 0}
                        </span>
                      </div>
                    )}
                    {(role === 'ADS_SPECIALIST' || role === 'CONTENT_WRITER') && (
                      <div className="p-3.5 rounded-xl bg-[#eef4e2] border border-[#c7d8a7]">
                        <span className="text-[11px] font-bold text-[#354b16] block">
                          كوتة الحملات الإعلانية
                        </span>
                        <span className="text-xl font-black text-[#18220b] tabular-nums mt-0.5 block">
                          {pkg?.adsCount ?? clientObj.adsCount ?? 0} حملة
                        </span>
                      </div>
                    )}
                    <div className="p-3.5 rounded-xl bg-[#f4f7ee] border border-[#dbe4cc]">
                      <span className="text-[11px] font-bold text-[#5e7042] block">
                        إجمالي العناصر المعروضة لك
                      </span>
                      <span className="text-xl font-black text-[#18220b] tabular-nums mt-0.5 block">
                        {allClientItems.length} عنصر
                      </span>
                    </div>
                  </div>

                  {pkg?.userNotes && (
                    <div className="p-4 rounded-xl bg-[#f8faf3] border border-[#dbe4cc] text-xs text-[#2c3b16]">
                      <span className="text-[11px] font-black text-[#354b16] block mb-1">
                        ملاحظات الباقة وتوجيهات العميل الأساسية:
                      </span>
                      <p className="leading-relaxed whitespace-pre-wrap">{pkg.userNotes}</p>
                    </div>
                  )}
                </div>

                {/* Client Page Non-Overlapping Section Switcher */}
                <div className="flex items-center gap-2 p-1.5 bg-white rounded-2xl border border-[#dbe4cc] shadow-xs w-full sm:w-fit overflow-x-auto max-w-full">
                  {role === 'CONTENT_WRITER' && (
                    <button
                      type="button"
                      onClick={() => setClientPageTab('SEPARATED')}
                      className={cn(
                        'px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 whitespace-nowrap',
                        clientPageTab === 'SEPARATED'
                          ? 'bg-[#253214] text-[#fbd700]'
                          : 'text-[#3f4e2a] hover:bg-[#eef4e2]'
                      )}
                    >
                      <Layers className="w-4 h-4" />
                      <span>الصناديق المنفصلة (تصاميم & ريلز)</span>
                    </button>
                  )}

                  {(role === 'CONTENT_WRITER' || role === 'DESIGNER') && (
                    <button
                      type="button"
                      onClick={() => setClientPageTab('DESIGN')}
                      className={cn(
                        'px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 whitespace-nowrap',
                        clientPageTab === 'DESIGN'
                          ? 'bg-[#253214] text-[#fbd700]'
                          : 'text-[#3f4e2a] hover:bg-[#eef4e2]'
                      )}
                    >
                      <Palette className="w-4 h-4" />
                      <span>صندوق التصاميم ({clientDesigns.length})</span>
                    </button>
                  )}

                  {(role === 'CONTENT_WRITER' || role === 'VIDEO_EDITOR') && (
                    <button
                      type="button"
                      onClick={() => setClientPageTab('REEL')}
                      className={cn(
                        'px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 whitespace-nowrap',
                        clientPageTab === 'REEL'
                          ? 'bg-[#253214] text-[#fbd700]'
                          : 'text-[#3f4e2a] hover:bg-[#eef4e2]'
                      )}
                    >
                      <Clapperboard className="w-4 h-4" />
                      <span>صندوق الريلز ({clientReels.length})</span>
                    </button>
                  )}

                  {role === 'ADS_SPECIALIST' && (
                    <button
                      type="button"
                      onClick={() => setClientPageTab('AD_CAMPAIGN')}
                      className={cn(
                        'px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 whitespace-nowrap',
                        clientPageTab === 'AD_CAMPAIGN'
                          ? 'bg-[#253214] text-[#fbd700]'
                          : 'text-[#3f4e2a] hover:bg-[#eef4e2]'
                      )}
                    >
                      <Megaphone className="w-4 h-4" />
                      <span>صندوق الحملات الإعلانية ({clientAds.length})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setClientPageTab('SCHEDULE')}
                    className={cn(
                      'px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 whitespace-nowrap',
                      clientPageTab === 'SCHEDULE'
                        ? 'bg-[#253214] text-[#fbd700]'
                        : 'text-[#3f4e2a] hover:bg-[#eef4e2]'
                    )}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>جدول النشر للعميل (للقراءة فقط)</span>
                  </button>
                </div>

                {/* Client Page Content Boxes (Strict Non-Overlapping Rendering) */}
                {clientPageTab === 'SCHEDULE' ? (
                  <ClientPublishingScheduleTab
                    client={clientObj}
                    contents={allClientItems}
                    onRefresh={() => mutateClientContent()}
                    isAdmin={false}
                    userRole={role}
                  />
                ) : clientPageTab === 'SEPARATED' && role === 'CONTENT_WRITER' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    {/* Box 1: Client Designs Box */}
                    <section className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between gap-3 border-b border-[#e5ecda] pb-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                            <Palette className="w-4 h-4" />
                          </div>
                          <div>
                            <h2 className="text-base font-black text-[#18220b]">
                              صندوق محتوى التصاميم ({clientDesigns.length})
                            </h2>
                            <p className="text-[11px] text-[#5e7042]">
                              معزول للمصمم: {clientObj.designer || 'لم يعين مصمم بعد'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenCreateModal('DESIGN', clientObj.id)}
                          className="px-3 py-1.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>تصميم</span>
                        </button>
                      </div>

                      {clientDesigns.length === 0 ? (
                        <div className="p-8 text-center bg-[#f8faf3] rounded-2xl border border-dashed border-[#cad6b5] space-y-2">
                          <Palette className="w-8 h-8 text-amber-600 mx-auto" />
                          <p className="text-xs font-black text-[#18220b]">
                            لا يوجد محتوى تصاميم لهذا العميل بعد
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {clientDesigns.map((item) =>
                            renderContentBoxCard(item, {
                              showClientBadge: false,
                              allowQuickStatus: false,
                              allowWriterCrud: true,
                            })
                          )}
                        </div>
                      )}
                    </section>

                    {/* Box 2: Client Reels Box */}
                    <section className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between gap-3 border-b border-[#e5ecda] pb-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 flex items-center justify-center shrink-0">
                            <Clapperboard className="w-4 h-4" />
                          </div>
                          <div>
                            <h2 className="text-base font-black text-[#18220b]">
                              صندوق محتوى الريلز ({clientReels.length})
                            </h2>
                            <p className="text-[11px] text-[#5e7042]">
                              معزول للمونتير: {clientObj.videoEditor || 'لم يعين مونتير بعد'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenCreateModal('REEL', clientObj.id)}
                          className="px-3 py-1.5 bg-[#fbd700] hover:bg-[#e5c400] text-[#18220b] rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>ريلز</span>
                        </button>
                      </div>

                      {clientReels.length === 0 ? (
                        <div className="p-8 text-center bg-[#f8faf3] rounded-2xl border border-dashed border-[#cad6b5] space-y-2">
                          <Clapperboard className="w-8 h-8 text-sky-600 mx-auto" />
                          <p className="text-xs font-black text-[#18220b]">
                            لا يوجد محتوى ريلز لهذا العميل بعد
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {clientReels.map((item) =>
                            renderContentBoxCard(item, {
                              showClientBadge: false,
                              allowQuickStatus: false,
                              allowWriterCrud: true,
                            })
                          )}
                        </div>
                      )}
                    </section>
                  </div>
                ) : role === 'ADS_SPECIALIST' && clientPageTab === 'AD_CAMPAIGN' ? (
                  <div className="space-y-6">
                    <AdsBudgetControlPanel
                      lockedClientId={clientObj.id}
                      onDataChanged={refreshAllData}
                    />

                    {clientAds.length > 0 && (
                      <section className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-5">
                        <div className="border-b border-[#e5ecda] pb-4">
                          <h2 className="text-base font-black text-[#18220b]">
                            مهام الحملات المجدولة من الإدارة ({clientAds.length})
                          </h2>
                          <p className="text-xs text-[#5e7042] mt-0.5">
                            مرتبطة بجدول النشر المركزي للعميل (مواعيد الجدولة محمية للإدارة فقط)
                          </p>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                          {clientAds.map((item) =>
                            renderContentBoxCard(item, {
                              showClientBadge: false,
                              allowQuickStatus: true,
                              allowWriterCrud: false,
                            })
                          )}
                        </div>
                      </section>
                    )}
                  </div>
                ) : (
                  /* Single-Type Strictly Isolated Box for Selected Tab / Role */
                  (() => {
                    const rawList =
                      clientPageTab === 'DESIGN'
                        ? clientDesigns
                        : clientPageTab === 'REEL'
                        ? clientReels
                        : clientAds;
                    const supportsAutoHide =
                      role === 'DESIGNER' || role === 'VIDEO_EDITOR';
                    const displayList =
                      supportsAutoHide && !showCompletedInActiveFeed
                        ? rawList.filter((item) => !isCompletedStatus(item.status))
                        : rawList;
                    const boxTitle =
                      clientPageTab === 'DESIGN'
                        ? 'صندوق محتوى التصاميم للعميل'
                        : clientPageTab === 'REEL'
                        ? 'صندوق محتوى الريلز للعميل'
                        : 'صندوق الحملات الإعلانية للعميل';

                    return (
                      <section className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e5ecda] pb-4">
                          <div>
                            <h2 className="text-lg font-black text-[#18220b]">
                              {boxTitle} ({displayList.length}
                              {supportsAutoHide && rawList.length !== displayList.length
                                ? ` من أصل ${rawList.length}`
                                : ''}
                              )
                            </h2>
                            <p className="text-xs text-[#5e7042] mt-0.5">
                              كاتب المحتوى المسند: <strong className="text-[#18220b]">{clientObj.contentWriter || 'غير محدد'}</strong> · مرتب تنازلياً (الأحدث في القمة)
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {supportsAutoHide && (
                              <button
                                type="button"
                                onClick={() => setShowCompletedInActiveFeed(!showCompletedInActiveFeed)}
                                className={cn(
                                  'px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center gap-1.5',
                                  showCompletedInActiveFeed
                                    ? 'bg-[#fbd700] text-[#18220b] border-[#d4b500]'
                                    : 'bg-[#f4f7ee] text-[#354b16] border-[#cad6b5] hover:bg-[#e6efd8]'
                                )}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{showCompletedInActiveFeed ? 'إخفاء المنجز' : 'إظهار المنجز أيضاً'}</span>
                              </button>
                            )}

                            {role === 'CONTENT_WRITER' && (clientPageTab === 'DESIGN' || clientPageTab === 'REEL') && (
                              <button
                                type="button"
                                onClick={() => handleOpenCreateModal(clientPageTab, clientObj.id)}
                                className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                                <span>
                                  {clientPageTab === 'DESIGN' ? '+ إضافة تصميم' : '+ إضافة ريلز'}
                                </span>
                              </button>
                            )}

                            {role === 'ADS_SPECIALIST' && clientPageTab === 'AD_CAMPAIGN' && (
                              <button
                                type="button"
                                onClick={() => handleOpenCreateModal('AD_CAMPAIGN', clientObj.id)}
                                className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                                <span>+ إضافة حملة إعلانية</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {displayList.length === 0 ? (
                          <div className="p-8 sm:p-10 text-center bg-[#f7faf0] rounded-2xl border border-dashed border-[#cad6b5] space-y-2">
                            <CalendarDays className="w-9 h-9 text-[#7a8f54] mx-auto" />
                            <p className="text-sm font-black text-[#18220b]">
                              {rawList.length > 0 && supportsAutoHide && !showCompletedInActiveFeed
                                ? 'جميع المهام في هذا الصندوق منجزة ومؤرشفة!'
                                : 'لا يوجد محتوى مدرج في هذا الصندوق حالياً'}
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                            {displayList.map((item) =>
                              renderContentBoxCard(item, {
                                showClientBadge: false,
                                allowQuickStatus: role !== 'CONTENT_WRITER',
                                allowWriterCrud: role === 'CONTENT_WRITER',
                              })
                            )}
                          </div>
                        )}
                      </section>
                    );
                  })()
                )}
              </>
            );
          })()}
        </div>
      ) : (
        <>
          {/* ========================================================
              1. LUXURY OLIVE, PISTACHIO & GOLD HERO BANNER
              ======================================================== */}
          <div className="bg-gradient-to-l from-[#1e290f] via-[#2b3c15] to-[#1a240c] text-white p-4 sm:p-7 md:p-9 rounded-2xl sm:rounded-[2rem] border border-[#fbd700]/40 shadow-[0_20px_50px_rgba(30,41,15,0.18)] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[480px] h-[480px] bg-[#96b852]/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-[300px] h-[300px] bg-[#fbd700]/12 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-[#fbd700]/15 border-2 border-[#fbd700]/45 text-[#fbd700] flex items-center justify-center shadow-lg shrink-0">
              <RoleIcon className="w-8 h-8 text-[#fbd700]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                <span className="px-3 py-1 bg-[#fbd700] text-[#18220b] text-xs font-black rounded-full shadow-xs">
                  {meta.title}
                </span>
                <span className="px-2.5 py-0.5 bg-[#8eb24b]/25 border border-[#b7d67a]/40 text-[#e9f5d2] text-[11px] font-bold rounded-full flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#c7e68b]" />
                  <span>نطاق مخصص ومسند لك حصراً</span>
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                أهلاً بك، {user?.name}
              </h1>
              <p className="text-slate-200 text-xs sm:text-sm font-medium mt-1 max-w-2xl leading-relaxed">
                مساحتك المستقلة لمتابعة مهامك المجدولة من الإدارة، إدارة العملاء المسندين إليك، وتوثيق تقارير الأداء اليومية بدقة.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
            {role === 'CONTENT_WRITER' && (
              <button
                type="button"
                onClick={() => handleOpenCreateModal('DESIGN')}
                className="px-5 py-3 bg-[#fbd700] hover:bg-[#e5c400] text-[#18220b] font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-[#18220b]" />
                <span>كتابة محتوى جديد</span>
              </button>
            )}

            <button
              type="button"
              onClick={refreshAllData}
              className="px-4 py-3 bg-white/10 hover:bg-white/15 text-white rounded-xl border border-white/15 transition cursor-pointer flex items-center gap-2 text-xs font-bold whitespace-nowrap"
              title="تحديث البيانات"
            >
              <RefreshCw
                className={cn(
                  'w-4 h-4',
                  (isDirLoading || isFeedLoading) && 'animate-spin text-[#fbd700]'
                )}
              />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* Security & Schedule Sync Notice */}
        <div className="mt-6 pt-4 border-t border-white/15 flex items-center gap-2.5 text-xs text-slate-200 font-medium">
          <Lock className="w-4 h-4 text-[#fbd700] shrink-0" />
          <span>
            <strong className="text-[#fbd700]">مزامنة مع جدول الإدارة:</strong> تعرض هذه اللوحة حصراً العملاء المسندين لحسابك ومهام{' '}
            <strong>{meta.taskLabel}</strong> الخاصة بدورك مع حماية الجداول للعرض فقط.
          </span>
        </div>
      </div>

      {/* ========================================================
          2. LIVE STATS METRICS BAR (Admin-style Light Elevated Cards)
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-[#a7c275] shadow-xs flex items-center gap-4 transition-all">
          <div className="w-12 h-12 rounded-xl bg-[#eef4e2] text-[#354b16] border border-[#c7d8a7] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#647649] font-bold block">العملاء المسندين لك</span>
            <span className="text-2xl font-black text-[#18220b] mt-0.5 block tabular-nums">
              {directory.length} عميل
            </span>
          </div>
        </div>

        {role === 'DESIGNER' && (
          <>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-amber-400 shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                <Palette className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">إجمالي كوتة التصاميم</span>
                <span className="text-2xl font-black text-[#18220b] mt-0.5 block tabular-nums">
                  {totalDesignsQuota} تصميم
                </span>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-[#a7c275] shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">تصاميم نشطة متبقية</span>
                <span className="text-2xl font-black text-[#8f6d00] mt-0.5 block tabular-nums">
                  {todayTasksStats.todayInProgress} مهمة
                </span>
              </div>
            </div>
          </>
        )}

        {role === 'VIDEO_EDITOR' && (
          <>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-sky-400 shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                <Clapperboard className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">إجمالي كوتة الريلز</span>
                <span className="text-2xl font-black text-[#18220b] mt-0.5 block tabular-nums">
                  {totalReelsQuota} ريلز
                </span>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-[#a7c275] shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">ريلزات قيد المونتاج</span>
                <span className="text-2xl font-black text-[#8f6d00] mt-0.5 block tabular-nums">
                  {todayTasksStats.todayInProgress} ريلز
                </span>
              </div>
            </div>
          </>
        )}

        {role === 'ADS_SPECIALIST' && (
          <>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-amber-400 shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-[#eef4e2] text-[#2b3b14] border border-[#c7d8a7] flex items-center justify-center shrink-0">
                <Megaphone className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">إجمالي كوتة الحملات</span>
                <span className="text-2xl font-black text-[#18220b] mt-0.5 block tabular-nums">
                  {totalAdsQuota} حملة
                </span>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-[#a7c275] shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">حملات جارية مجدولة</span>
                <span className="text-2xl font-black text-[#8f6d00] mt-0.5 block tabular-nums">
                  {todayTasksStats.todayInProgress} حملة
                </span>
              </div>
            </div>
          </>
        )}

        {role === 'CONTENT_WRITER' && (
          <>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-amber-400 shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                <Palette className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">إجمالي كوتة التصاميم</span>
                <span className="text-2xl font-black text-[#18220b] mt-0.5 block tabular-nums">
                  {totalDesignsQuota} تصميم
                </span>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-sky-400 shadow-xs flex items-center gap-4 transition-all">
              <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                <Clapperboard className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-[#647649] font-bold block">إجمالي كوتة الريلز</span>
                <span className="text-2xl font-black text-[#18220b] mt-0.5 block tabular-nums">
                  {totalReelsQuota} ريلز
                </span>
              </div>
            </div>
          </>
        )}

        <div className="bg-white p-5 rounded-2xl border border-[#dbe4cc] hover:border-[#6d8f34] shadow-xs flex items-center gap-4 transition-all">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#647649] font-bold block">إجمالي المهام المسجلة</span>
            <span className="text-2xl font-black text-[#354b16] mt-0.5 block tabular-nums">
              {feedItems.length} عنصر
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================
          3. WORKSPACE NAVIGATION TABS BAR
          ======================================================== */}
      <div className="flex items-center gap-2 p-1.5 bg-white rounded-2xl border border-[#dbe4cc] shadow-xs w-full lg:w-fit overflow-x-auto max-w-full">
        {/* Primary Dedicated Tasks & Time-Filtered Master Schedule Tab */}
        <button
          type="button"
          onClick={() => setActiveTab('tasks')}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap',
            activeTab === 'tasks'
              ? 'bg-[#253214] text-[#fbd700] shadow-md'
              : 'text-[#3f4e2a] hover:text-[#18220b] hover:bg-[#eef4e2]'
          )}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>المهام وجداول العمل ({activeFeedItems.length})</span>
        </button>

        {/* Assigned Clients Tab */}
        <button
          type="button"
          onClick={() => setActiveTab('clients')}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap',
            activeTab === 'clients'
              ? 'bg-[#253214] text-[#fbd700] shadow-md'
              : 'text-[#3f4e2a] hover:text-[#18220b] hover:bg-[#eef4e2]'
          )}
        >
          <Users className="w-4 h-4" />
          <span>العملاء المسندين ({directory.length})</span>
        </button>

        {/* Role Specific Studio Tab */}
        <button
          type="button"
          onClick={() => setActiveTab(meta.studioTab)}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap',
            activeTab === meta.studioTab
              ? 'bg-[#253214] text-[#fbd700] shadow-md'
              : 'text-[#3f4e2a] hover:text-[#18220b] hover:bg-[#eef4e2]'
          )}
        >
          <RoleIcon className="w-4 h-4" />
          <span>{meta.studioLabel}</span>
        </button>

        {/* End-of-Day Archive Tab */}
        <button
          type="button"
          onClick={() => setActiveTab('archive')}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap',
            activeTab === 'archive'
              ? 'bg-[#253214] text-[#fbd700] shadow-md'
              : 'text-[#3f4e2a] hover:text-[#18220b] hover:bg-[#eef4e2]'
          )}
        >
          <Archive className="w-4 h-4" />
          <span>سجل الأرشيف والمهام المنجزة</span>
        </button>

        {/* Daily Performance Report Tab */}
        <button
          type="button"
          onClick={() => setActiveTab('daily-report')}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap',
            activeTab === 'daily-report'
              ? 'bg-[#253214] text-[#fbd700] shadow-md'
              : 'text-[#3f4e2a] hover:text-[#18220b] hover:bg-[#eef4e2]'
          )}
        >
          <SendHorizontal className="w-4 h-4" />
          <span>التقارير اليومية للأداء</span>
        </button>
      </div>

      {/* ========================================================
          TAB 0 (DEDICATED): TASKS & TIME-FILTERED MASTER SCHEDULE
          ======================================================== */}
      {activeTab === 'tasks' && (
        <div className="space-y-6">
          {/* Read-Only Master Schedule Banner + Timeframe Switcher */}
          <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-7 shadow-xs space-y-5">
            <div className="p-4 bg-[#f3f7eb] border border-[#c7d8a7] rounded-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center font-black shrink-0 shadow-xs border border-[#fbd700]/40">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-black text-[#18220b]">
                      قسم المهام المجدولة (مسحوب مباشرة من جدول الإدارة المركزي)
                    </h4>
                    <span className="text-[10px] bg-[#fef9dc] text-[#7a5d00] border border-[#ebd776] px-2.5 py-0.5 rounded-full font-black">
                      للقراءة فقط — محمي من التعديل
                    </span>
                  </div>
                  <p className="text-xs text-[#4b5d31] font-medium mt-0.5">
                    تظهر هنا فقط مهام <strong>{meta.taskLabel}</strong> الخاصة بالعملاء المسندين لك حصراً، مع فلترة فورية بين الجدول الأسبوعي والجدول الشهري.
                  </p>
                </div>
              </div>

              {/* Quick Time-Filtering Switcher (Weekly / Monthly) */}
              <div className="flex items-center gap-2 self-stretch sm:self-auto shrink-0">
                <div className="flex items-center p-1 bg-white rounded-2xl border border-[#c7d8a7] shadow-2xs w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('WEEKLY')}
                    className={cn(
                      'flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap',
                      scheduleViewMode === 'WEEKLY'
                        ? 'bg-[#253214] text-[#fbd700] shadow-xs'
                        : 'text-[#4b5d31] hover:text-[#18220b] hover:bg-[#eef4e2]'
                    )}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>الجدول الأسبوعي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('MONTHLY')}
                    className={cn(
                      'flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap',
                      scheduleViewMode === 'MONTHLY'
                        ? 'bg-[#253214] text-[#fbd700] shadow-xs'
                        : 'text-[#4b5d31] hover:text-[#18220b] hover:bg-[#eef4e2]'
                    )}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>الجدول الشهري</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Embedded Synchronized Master Schedule View (Strictly Read-Only & Role-Filtered) */}
            {scheduleViewMode === 'WEEKLY' ? (
              <WeeklyScheduleMatrixView
                initialRoleFilter={role}
                fixedRoleMode
                readOnlyMode
                showTitleHeader={false}
                onClientSelect={handleOpenClientById}
              />
            ) : (
              <MonthlyScheduleMatrixView
                initialRoleFilter={role}
                fixedRoleMode
                readOnlyMode
                showTitleHeader={false}
                onClientSelect={handleOpenClientById}
              />
            )}
          </div>

          {/* Synchronized Actionable Task Cards for Employee */}
          <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-6">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#e5ecda] pb-5">
              <div>
                <h2 className="text-lg font-black text-[#18220b] flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-[#65842e]" />
                  <span>
                    قائمة المهام النشطة المنسقة من الجدول ({activeFeedItems.length})
                  </span>
                </h2>
                <p className="text-xs text-[#5e7042] font-medium mt-1">
                  مرتبطة بالعملاء المسندين لك ودورك الوظيفي فقط — عند تحديد أي مهمة بـ "تم الإنجاز" تختفي تلقائياً من القائمة النشطة وتؤرشف في سجل نهاية اليوم.
                </p>
              </div>

              {/* Action Filters */}
              <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
                <select
                  value={feedClientFilter}
                  onChange={(e) => setFeedClientFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b] cursor-pointer"
                >
                  <option value="ALL">كافة العملاء المسندين ({directory.length})</option>
                  {directory.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={feedStatusFilter}
                  onChange={(e) => setFeedStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-[#cad6b5] rounded-xl text-xs font-bold text-[#18220b] cursor-pointer"
                >
                  <option value="ALL">كافة الحالات</option>
                  <option value="قيد التنفيذ">قيد التنفيذ</option>
                  <option value="جاهز للمراجعة">جاهز للمراجعة</option>
                  <option value="تم الإنجاز">تم الإنجاز</option>
                  <option value="معتمد">معتمد</option>
                  <option value="تم النشر">تم النشر</option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowCompletedInActiveFeed(!showCompletedInActiveFeed)}
                  className={cn(
                    'px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                    showCompletedInActiveFeed
                      ? 'bg-[#fbd700] text-[#18220b] border-[#d4b500]'
                      : 'bg-[#f4f7ee] text-[#354b16] border-[#cad6b5] hover:bg-[#e6efd8]'
                  )}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showCompletedInActiveFeed ? 'إخفاء المنجز' : 'إظهار المنجز أيضاً'}</span>
                </button>
              </div>
            </div>

            {isFeedLoading ? (
              <div className="p-14 text-center text-[#5e7042] font-bold text-sm">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#65842e]" />
                جاري جلب المهام المجدولة لك...
              </div>
            ) : activeFeedItems.length === 0 ? (
              <div className="p-12 text-center bg-[#f7faf0] rounded-2xl border border-dashed border-[#cad6b5] space-y-2">
                <CheckCircle2 className="w-10 h-10 text-[#5b7827] mx-auto" />
                <p className="text-sm font-black text-[#18220b]">
                  {feedItems.length > 0
                    ? 'رائع! جميع مهامك النشطة الحالية منجزة'
                    : 'لا توجد مهام مجدولة لدورك في حسابات العملاء المسندين حالياً'}
                </p>
                <p className="text-xs text-[#5e7042]">
                  {feedItems.length > 0
                    ? 'يمكنك مراجعة كافة المهام المكتملة من تبويب "سجل الأرشيف والمهام المنجزة" أو تفعيل زر "إظهار المنجز أيضاً".'
                    : 'بمجرد جدولة مهام جديدة من لوحة تحكم الإدارة في الجدول الأسبوعي أو الشهري ستظهر هنا فوراً.'}
                </p>
              </div>
            ) : (
              /* Grouped Per-Client Task Boxes inside Tasks Tab (Zero Cross-Client Overlap) */
              <div className="space-y-6">
                {clientContentBoxes
                  .filter((box) =>
                    feedClientFilter === 'ALL' ? box.activeItems.length > 0 : box.client.id === feedClientFilter && box.activeItems.length > 0
                  )
                  .map((box) => (
                    <div
                      key={box.client.id}
                      className="rounded-2xl border border-[#dbe4cc] bg-[#f8faf3] p-3.5 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2ead3] pb-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center font-black text-sm shrink-0">
                            {box.client.name.charAt(0)}
                          </div>
                          <div>
                            <h3 className="text-sm sm:text-base font-black text-[#18220b]">
                              {box.client.name}
                            </h3>
                            <div className="flex items-center gap-2 text-[11px] text-[#5e7042] flex-wrap">
                              <span>{box.client.packageDetails?.packageName || box.client.service}</span>
                              <span>·</span>
                              <span className="font-bold text-[#18220b] tabular-nums">
                                {box.activeItems.length} مهام نشطة
                              </span>
                              {box.client.contentWriter && (
                                <>
                                  <span>·</span>
                                  <span>كاتب المحتوى: {box.client.contentWriter}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenClientById(box.client.id)}
                          className="px-3.5 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>فتح صفحة العميل</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {box.activeItems.map((item) =>
                          renderContentBoxCard(item, {
                            showClientBadge: false,
                            allowQuickStatus: true,
                            allowWriterCrud: role === 'CONTENT_WRITER',
                          })
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 1: ASSIGNED CLIENTS DIRECTORY & PACKAGE DETAILS
          ======================================================== */}
      {activeTab === 'clients' && (
        <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#e5ecda] pb-5">
            <div>
              <h2 className="text-lg font-black text-[#18220b] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#65842e]" />
                <span>دليل العملاء المسندين حصراً ({directory.length} عميل)</span>
              </h2>
              <p className="text-xs text-[#5e7042] font-medium mt-1">
                انقر على أي عميل لفتح صفحته المخصصة واستعراض تفاصيل باقته ومهامك المرتبطة به
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#647649] absolute right-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder="ابحث بالاسم أو الخدمة..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full text-xs font-bold pr-10 pl-3 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] placeholder-slate-400 focus:outline-none focus:border-[#84a442]"
              />
            </div>
          </div>

          {isDirLoading ? (
            <div className="p-16 text-center text-[#5e7042] font-bold text-sm">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#65842e]" />
              جاري جلب العملاء المسندين...
            </div>
          ) : directory.length === 0 ? (
            <div className="p-12 text-center bg-[#f7faf0] rounded-2xl border border-dashed border-[#cad6b5]">
              <AlertCircle className="w-10 h-10 text-[#7a8f54] mx-auto mb-3" />
              <p className="text-sm font-black text-[#18220b]">
                لا يوجد عملاء مسندين لحسابك حالياً
              </p>
              <p className="text-xs text-[#5e7042] mt-1">
                تقوم الإدارة بتوزيع وإسناد العملاء على فريق العمل من لوحة التحكم العامة
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
              {directory.map((client) => {
                const pkg = client.packageDetails;
                const designsQuota = pkg?.designsCount ?? client.designsCount ?? 0;
                const reelsQuota = pkg?.reelsCount ?? client.reelsCount ?? 0;
                const adsQuota = pkg?.adsCount ?? client.adsCount ?? 0;

                return (
                  <div
                    key={client.id}
                    className="p-5 rounded-2xl border border-[#dbe4cc] hover:border-[#8eb24b] bg-[#fbfcf8] hover:bg-white transition-all duration-200 flex flex-col justify-between group shadow-2xs hover:shadow-md"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-black text-[#354b16] bg-[#eef4e2] border border-[#c7d8a7] px-2.5 py-0.5 rounded-full inline-block mb-1.5 truncate max-w-full">
                            {pkg?.packageName || client.service || 'إدارة المحتوى'}
                          </span>
                          <h3 className="text-base font-black text-[#18220b] group-hover:text-[#5b7827] transition truncate">
                            {client.name}
                          </h3>
                        </div>
                        <span className="px-2.5 py-1 bg-[#fef9dc] border border-[#ebd776] text-xs font-black text-[#7a5d00] rounded-xl shrink-0 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#5b7827]" />
                          <span>{client.status || 'جاري'}</span>
                        </span>
                      </div>

                      {/* Package Quota Mini-Badges (Role-Scoped Visibility) */}
                      {role === 'ADS_SPECIALIST' ? (
                        <div className="p-2.5 bg-[#f4f7ee] rounded-xl border border-[#e2ead3] text-center">
                          <span className="text-[10px] text-[#5e7042] font-bold block">
                            كوتة الحملات الإعلانية الممولة
                          </span>
                          <span className="text-sm font-black text-[#18220b] tabular-nums">
                            {adsQuota} حملة
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 py-2 border-y border-[#e5ecda] text-center">
                          <div className="p-1.5 bg-[#f4f7ee] rounded-lg border border-[#e2ead3]">
                            <span className="text-[10px] text-amber-800 font-bold block">
                              التصاميم
                            </span>
                            <span className="text-xs font-black text-[#18220b] tabular-nums">
                              {designsQuota}
                            </span>
                          </div>
                          <div className="p-1.5 bg-[#f4f7ee] rounded-lg border border-[#e2ead3]">
                            <span className="text-[10px] text-sky-800 font-bold block">
                              الريلز
                            </span>
                            <span className="text-xs font-black text-[#18220b] tabular-nums">
                              {reelsQuota}
                            </span>
                          </div>
                          <div className="p-1.5 bg-[#f4f7ee] rounded-lg border border-[#e2ead3]">
                            <span className="text-[10px] text-[#354b16] font-bold block">
                              الإعلانات
                            </span>
                            <span className="text-xs font-black text-[#18220b] tabular-nums">
                              {adsQuota}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="text-[11px] text-[#5e7042] space-y-1.5 pt-1">
                        {client.phone && (
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3 text-[#65842e]" /> هاتف العميل:
                            </span>
                            <span className="font-mono text-[#18220b] font-bold select-all" dir="ltr">
                              {client.phone}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <span>فترة الاشتراك:</span>
                          <span className="font-bold text-[#18220b]">
                            {formatDateOnly(client.startDate)} - {formatDateOnly(client.endDate)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#e5ecda] space-y-2">
                      <button
                        type="button"
                        onClick={() => handleOpenClientById(client.id)}
                        className="w-full py-2.5 px-4 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-xs transition active:scale-95 cursor-pointer"
                      >
                        <FolderOpen className="w-4 h-4 text-[#fbd700]" />
                        <span>فتح صفحة العميل وصناديق المحتوى</span>
                        <ChevronLeft className="w-4 h-4 text-[#fbd700]" />
                      </button>

                      {role === 'CONTENT_WRITER' && (
                        <button
                          type="button"
                          onClick={() => handleOpenCreateModal('DESIGN', client.id)}
                          className="w-full py-2 px-3 bg-[#eef4e2] hover:bg-[#e1ecd0] text-[#253214] border border-[#c7d8a7] rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#5b7827]" />
                          <span>كتابة محتوى لهذا العميل</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 2 (FOR WRITER): PER-CLIENT CONTENT BOXES (ZERO OVERLAP)
          ======================================================== */}
      {activeTab === 'crud' && role === 'CONTENT_WRITER' && (
        <div className="space-y-6">
          {/* Header & Filters */}
          <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-7 shadow-xs space-y-5">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#e5ecda] pb-5">
              <div>
                <h2 className="text-lg font-black text-[#18220b] flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#65842e]" />
                  <span>صناديق المحتوى المسند حسب كل عميل (استوديو الكاتب)</span>
                </h2>
                <p className="text-xs text-[#5e7042] font-medium mt-1">
                  محتوى كل عميل معزول في صندوقه الخاص مع فصل تام بين التصاميم والريلز لضمان عدم التداخل
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    handleOpenCreateModal(
                      'DESIGN',
                      writerClientFilter !== 'ALL' ? writerClientFilter : undefined
                    )
                  }
                  className="px-4 py-2.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer shadow-sm"
                >
                  <Palette className="w-4 h-4" />
                  <span>+ إنشاء محتوى تصميم</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleOpenCreateModal(
                      'REEL',
                      writerClientFilter !== 'ALL' ? writerClientFilter : undefined
                    )
                  }
                  className="px-4 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-[#18220b] rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer shadow-sm"
                >
                  <Clapperboard className="w-4 h-4" />
                  <span>+ إنشاء محتوى ريلز</span>
                </button>
              </div>
            </div>

            {/* Client & Type Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWriterClientFilter('ALL')}
                  className={cn(
                    'px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer',
                    writerClientFilter === 'ALL'
                      ? 'bg-[#253214] text-[#fbd700] border-[#253214]'
                      : 'bg-[#f4f7ee] text-[#354b16] border-[#cad6b5] hover:bg-[#e6efd8]'
                  )}
                >
                  كافة العملاء ({directory.length})
                </button>
                {directory.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setWriterClientFilter(c.id)}
                    className={cn(
                      'px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer',
                      writerClientFilter === c.id
                        ? 'bg-[#253214] text-[#fbd700] border-[#253214]'
                        : 'bg-white text-[#2b3b14] border-[#dbe4cc] hover:bg-[#f4f7ee]'
                    )}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 bg-[#f4f7ee] p-1 rounded-xl border border-[#cad6b5] text-xs">
                {[
                  { key: 'ALL', label: 'تصاميم + ريلز (منفصلان)' },
                  { key: 'DESIGN', label: 'التصاميم فقط' },
                  { key: 'REEL', label: 'الريلز فقط' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setWriterTypeFilter(t.key as any)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg font-black transition cursor-pointer',
                      writerTypeFilter === t.key
                        ? 'bg-[#253214] text-[#fbd700]'
                        : 'text-[#3f4e2a] hover:text-[#18220b]'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Per-Client Content Boxes */}
          {clientContentBoxes.filter(
            (b) => writerClientFilter === 'ALL' || b.client.id === writerClientFilter
          ).length === 0 ? (
            <div className="bg-white rounded-[2rem] border border-[#dbe4cc] p-12 text-center space-y-2">
              <Users className="w-10 h-10 text-[#7a8f54] mx-auto" />
              <p className="text-sm font-black text-[#18220b]">لا يوجد عملاء مسندين لك حالياً</p>
            </div>
          ) : (
            <div className="space-y-6">
              {clientContentBoxes
                .filter((b) => writerClientFilter === 'ALL' || b.client.id === writerClientFilter)
                .map((box) => {
                  const showDesignSection = writerTypeFilter === 'ALL' || writerTypeFilter === 'DESIGN';
                  const showReelSection = writerTypeFilter === 'ALL' || writerTypeFilter === 'REEL';

                  return (
                    <section
                      key={box.client.id}
                      className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-7 shadow-xs space-y-5"
                    >
                      {/* Client Box Header */}
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e5ecda] pb-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-12 h-12 rounded-2xl bg-[#253214] text-[#fbd700] flex items-center justify-center font-black text-lg shrink-0">
                            {box.client.name.charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-lg font-black text-[#18220b]">
                                صندوق محتوى العميل: {box.client.name}
                              </h3>
                              <span className="text-[11px] font-bold text-[#354b16] bg-[#eef4e2] border border-[#c7d8a7] px-2.5 py-0.5 rounded-lg">
                                {box.client.packageDetails?.packageName || box.client.service}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-[11px] text-[#5e7042] mt-1 flex-wrap font-bold">
                              <span>المصمم: {box.client.designer || 'غير معين'}</span>
                              <span>·</span>
                              <span>المونتير: {box.client.videoEditor || 'غير معين'}</span>
                              <span>·</span>
                              <span className="text-amber-800 tabular-nums">
                                التصاميم: {box.designItems.length} /{' '}
                                {box.client.packageDetails?.designsCount ?? box.client.designsCount ?? 0}
                              </span>
                              <span>·</span>
                              <span className="text-sky-800 tabular-nums">
                                الريلز: {box.reelItems.length} /{' '}
                                {box.client.packageDetails?.reelsCount ?? box.client.reelsCount ?? 0}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleOpenCreateModal('DESIGN', box.client.id)}
                            className="px-3.5 py-2 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
                          >
                            <Plus className="w-3.5 h-3.5 text-amber-700" />
                            <span>تصميم جديد</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenCreateModal('REEL', box.client.id)}
                            className="px-3.5 py-2 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
                          >
                            <Plus className="w-3.5 h-3.5 text-sky-700" />
                            <span>ريلز جديد</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenClientById(box.client.id)}
                            className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            <span>فتح صفحة العميل</span>
                          </button>
                        </div>
                      </div>

                      {/* Strict Two-Section Split (No Overlap Between Design & Reel) */}
                      <div
                        className={cn(
                          'grid gap-6 items-start',
                          showDesignSection && showReelSection ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
                        )}
                      >
                        {showDesignSection && (
                          <div className="p-4 rounded-2xl bg-[#f8faf3] border border-[#dbe4cc] space-y-3.5">
                            <div className="flex items-center justify-between border-b border-[#e5ecda] pb-2.5">
                              <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                                <Palette className="w-4 h-4 text-amber-700" />
                                <span>قسم التصاميم ({box.designItems.length})</span>
                              </span>
                              <span className="text-[11px] font-bold text-[#647649]">
                                للمصمم: {box.client.designer || '—'}
                              </span>
                            </div>

                            {box.designItems.length === 0 ? (
                              <div className="p-6 text-center bg-white rounded-xl border border-dashed border-[#cad6b5] space-y-2">
                                <p className="text-xs font-bold text-[#5e7042]">
                                  لا يوجد محتوى تصاميم لهذا العميل بعد
                                </p>
                                <button
                                  type="button"
                                  onClick={() => handleOpenCreateModal('DESIGN', box.client.id)}
                                  className="px-3 py-1.5 bg-[#253214] text-[#fbd700] rounded-lg text-[11px] font-black cursor-pointer"
                                >
                                  + إضافة تصميم
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-3.5">
                                {box.designItems.map((item) =>
                                  renderContentBoxCard(item, {
                                    showClientBadge: false,
                                    allowQuickStatus: false,
                                    allowWriterCrud: true,
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {showReelSection && (
                          <div className="p-4 rounded-2xl bg-[#f8faf3] border border-[#dbe4cc] space-y-3.5">
                            <div className="flex items-center justify-between border-b border-[#e5ecda] pb-2.5">
                              <span className="text-xs font-black text-sky-900 flex items-center gap-1.5">
                                <Clapperboard className="w-4 h-4 text-sky-700" />
                                <span>قسم الريلز ({box.reelItems.length})</span>
                              </span>
                              <span className="text-[11px] font-bold text-[#647649]">
                                للمونتير: {box.client.videoEditor || '—'}
                              </span>
                            </div>

                            {box.reelItems.length === 0 ? (
                              <div className="p-6 text-center bg-white rounded-xl border border-dashed border-[#cad6b5] space-y-2">
                                <p className="text-xs font-bold text-[#5e7042]">
                                  لا يوجد محتوى ريلز لهذا العميل بعد
                                </p>
                                <button
                                  type="button"
                                  onClick={() => handleOpenCreateModal('REEL', box.client.id)}
                                  className="px-3 py-1.5 bg-[#fbd700] text-[#18220b] rounded-lg text-[11px] font-black cursor-pointer"
                                >
                                  + إضافة ريلز
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-3.5">
                                {box.reelItems.map((item) =>
                                  renderContentBoxCard(item, {
                                    showClientBadge: false,
                                    allowQuickStatus: false,
                                    allowWriterCrud: true,
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </section>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 2 (FOR VIDEO EDITOR): PER-CLIENT REELS CONTENT BOXES
          ======================================================== */}
      {activeTab === 'reels' && role === 'VIDEO_EDITOR' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-lg font-black text-[#18220b] flex items-center gap-2">
                <Clapperboard className="w-5 h-5 text-sky-700" />
                <span>صناديق محتوى وسيناريوهات الريلز حسب العميل</span>
              </h2>
              <p className="text-xs text-[#5e7042] font-medium mt-1">
                تظهر هنا سيناريوهات الريلز المرسلة من كاتب المحتوى معزولة في صندوق مستقل لكل عميل مسند لك
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowCompletedInActiveFeed(!showCompletedInActiveFeed)}
                className={cn(
                  'px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center gap-1.5',
                  showCompletedInActiveFeed
                    ? 'bg-[#fbd700] text-[#18220b] border-[#d4b500]'
                    : 'bg-[#f4f7ee] text-[#354b16] border-[#cad6b5] hover:bg-[#e6efd8]'
                )}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {showCompletedInActiveFeed ? 'إخفاء المهام المنجزة' : 'إظهار المنجز أيضاً'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('archive')}
                className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#253214] text-[#fbd700] hover:bg-[#34471b] transition cursor-pointer flex items-center gap-1.5"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>الأرشيف اليومي</span>
              </button>
            </div>
          </div>

          {clientContentBoxes.filter((b) => b.activeReelItems.length > 0).length === 0 ? (
            <div className="bg-white rounded-[2rem] border border-dashed border-[#cad6b5] p-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#5b7827] mx-auto" />
              <p className="text-sm font-black text-[#18220b]">جميع مهام الريلز النشطة منجزة!</p>
              <p className="text-xs text-[#5e7042]">
                يمكنك مراجعة المهام المنجزة والمؤرشفة من تبويب "سجل الأرشيف والمهام المنجزة".
              </p>
            </div>
          ) : (
            clientContentBoxes
              .filter((b) => b.activeReelItems.length > 0)
              .map((box) => (
                <section
                  key={box.client.id}
                  className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-7 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5ecda] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center font-black shrink-0">
                        {box.client.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="text-base font-black text-[#18220b]">
                          صندوق ريلز العميل: {box.client.name}
                        </h3>
                        <p className="text-[11px] text-[#5e7042] font-bold">
                          كاتب المحتوى: {box.client.contentWriter || 'فريق المحتوى'} · {box.activeReelItems.length} ريلز معروض
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenClientById(box.client.id)}
                      className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>فتح صفحة العميل</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                    {box.activeReelItems.map((item) =>
                      renderContentBoxCard(item, {
                        showClientBadge: false,
                        allowQuickStatus: true,
                        allowWriterCrud: false,
                      })
                    )}
                  </div>
                </section>
              ))
          )}
        </div>
      )}

      {/* ========================================================
          TAB 2 (FOR DESIGNER): PER-CLIENT DESIGNS CONTENT BOXES
          ======================================================== */}
      {activeTab === 'designs' && role === 'DESIGNER' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-lg font-black text-[#18220b] flex items-center gap-2">
                <Palette className="w-5 h-5 text-amber-600" />
                <span>صناديق محتوى وتوجيهات التصاميم حسب العميل</span>
              </h2>
              <p className="text-xs text-[#5e7042] font-medium mt-1">
                تظهر هنا تصاميم كل عميل مسند لك في صندوق منفصل ومعزول مع الكابشن وتوجيهات كاتب المحتوى
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowCompletedInActiveFeed(!showCompletedInActiveFeed)}
                className={cn(
                  'px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer flex items-center gap-1.5',
                  showCompletedInActiveFeed
                    ? 'bg-[#fbd700] text-[#18220b] border-[#d4b500]'
                    : 'bg-[#f4f7ee] text-[#354b16] border-[#cad6b5] hover:bg-[#e6efd8]'
                )}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {showCompletedInActiveFeed ? 'إخفاء التصاميم المنجزة' : 'إظهار المنجز أيضاً'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('archive')}
                className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#253214] text-[#fbd700] hover:bg-[#34471b] transition cursor-pointer flex items-center gap-1.5"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>الأرشيف اليومي</span>
              </button>
            </div>
          </div>

          {clientContentBoxes.filter((b) => b.activeDesignItems.length > 0).length === 0 ? (
            <div className="bg-white rounded-[2rem] border border-dashed border-[#cad6b5] p-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#5b7827] mx-auto" />
              <p className="text-sm font-black text-[#18220b]">
                جميع مهام التصاميم النشطة منجزة!
              </p>
              <p className="text-xs text-[#5e7042]">
                تم أرشفة التصاميم المكتملة في تبويب "سجل الأرشيف والمهام المنجزة" لتبقى واجهتك منظمة.
              </p>
            </div>
          ) : (
            clientContentBoxes
              .filter((b) => b.activeDesignItems.length > 0)
              .map((box) => (
                <section
                  key={box.client.id}
                  className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-7 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5ecda] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center font-black shrink-0">
                        {box.client.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="text-base font-black text-[#18220b]">
                          صندوق تصاميم العميل: {box.client.name}
                        </h3>
                        <p className="text-[11px] text-[#5e7042] font-bold">
                          كاتب المحتوى: {box.client.contentWriter || 'فريق المحتوى'} · {box.activeDesignItems.length} تصميم معروض
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenClientById(box.client.id)}
                      className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>فتح صفحة العميل</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                    {box.activeDesignItems.map((item) =>
                      renderContentBoxCard(item, {
                        showClientBadge: false,
                        allowQuickStatus: true,
                        allowWriterCrud: false,
                      })
                    )}
                  </div>
                </section>
              ))
          )}
        </div>
      )}

      {/* ========================================================
          TAB 2 (FOR ADS SPECIALIST): ADS BUDGET & CAMPAIGNS CONTROL PANEL
          ======================================================== */}
      {activeTab === 'campaigns' && role === 'ADS_SPECIALIST' && (
        <div className="space-y-6">
          <div className="p-4 bg-[#f3f7eb] border border-[#c7d8a7] rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#253214] text-[#fbd700] flex items-center justify-center font-black shrink-0 shadow-xs">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-[#18220b]">
                  جدول النشر العام مقفل للعرض فقط — مع تحكم كامل بميزانيات وسجل الإعلانات أدناه
                </h4>
                <p className="text-xs text-[#4b5d31] font-medium mt-0.5">
                  مواعيد النشر محصورة بالإدارة، بينما يمكنك هنا إضافة خانات العملاء وميزانية الباقة وتحديد المخصص للإعلانات وتسجيل كل إعلان وخصمه تلقائياً.
                </p>
              </div>
            </div>
          </div>

          <AdsBudgetControlPanel
            onOpenClientPage={handleOpenClientById}
            onDataChanged={refreshAllData}
          />
        </div>
      )}

      {/* ========================================================
          TAB 3: DAILY TASK ARCHIVE (COMPLETED VS INCOMPLETE LOG)
          ======================================================== */}
      {activeTab === 'archive' &&
        (() => {
          const now = new Date();
          const todayStr = getLocalDateStr(now);
          const yesterdayDate = new Date(now);
          yesterdayDate.setDate(yesterdayDate.getDate() - 1);
          const yesterdayStr = getLocalDateStr(yesterdayDate);
          const weekAgoDate = new Date(now);
          weekAgoDate.setDate(weekAgoDate.getDate() - 6);
          weekAgoDate.setHours(0, 0, 0, 0);

          const archiveItems = feedItems
            .filter((item) => {
              const isComp = isCompletedStatus(item.status);
              if (archiveStatusFilter === 'COMPLETED' && !isComp) return false;
              if (archiveStatusFilter === 'IN_PROGRESS' && isComp) return false;

              const rawItemDate = new Date(item.updatedAt || item.createdAt);
              const itemDateStr = !isNaN(rawItemDate.getTime())
                ? getLocalDateStr(rawItemDate)
                : String(item.updatedAt || item.createdAt || '').substring(0, 10);

              if (archiveCustomDate) {
                return itemDateStr === archiveCustomDate;
              }
              if (archiveDateFilter === 'TODAY') {
                // End-of-day archive logs BOTH tasks updated/completed today AND all remaining incomplete tasks
                return itemDateStr === todayStr || !isComp;
              }
              if (archiveDateFilter === 'YESTERDAY') {
                return itemDateStr === yesterdayStr;
              }
              if (archiveDateFilter === 'WEEK') {
                return !isNaN(rawItemDate.getTime()) && rawItemDate >= weekAgoDate;
              }
              return true;
            })
            .sort(
              (a, b) =>
                new Date(b.updatedAt || b.createdAt).getTime() -
                new Date(a.updatedAt || a.createdAt).getTime()
            );

          const completedCount = archiveItems.filter((i) => isCompletedStatus(i.status)).length;
          const incompleteCount = archiveItems.filter((i) => !isCompletedStatus(i.status)).length;

          return (
            <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-6">
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#e5ecda] pb-5">
                <div>
                  <h2 className="text-lg font-black text-[#18220b] flex items-center gap-2">
                    <Archive className="w-5 h-5 text-[#65842e]" />
                    <span>سجل الأرشيف اليومي للمهام المنجزة وغير المنجزة</span>
                  </h2>
                  <p className="text-xs text-[#5e7042] font-medium mt-1">
                    يؤرشف السجل كافة المهام المنجزة وغير المنجزة بنهاية كل يوم عمل مع إمكانية مراجعتها أو إعادتها للعمل
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center p-1 bg-[#f4f7ee] rounded-xl border border-[#cad6b5] text-xs">
                    {[
                      { key: 'TODAY', label: 'اليوم' },
                      { key: 'YESTERDAY', label: 'أمس' },
                      { key: 'WEEK', label: 'آخر 7 أيام' },
                      { key: 'ALL', label: 'الكل' },
                    ].map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => {
                          setArchiveCustomDate('');
                          setArchiveDateFilter(d.key as any);
                        }}
                        className={cn(
                          'px-3 py-1.5 rounded-lg font-bold transition cursor-pointer',
                          !archiveCustomDate && archiveDateFilter === d.key
                            ? 'bg-[#253214] text-[#fbd700] font-black'
                            : 'text-[#3f4e2a] hover:text-[#18220b]'
                        )}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="date"
                    value={archiveCustomDate}
                    onChange={(e) => setArchiveCustomDate(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-[#cad6b5] text-[#18220b] rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-[#fbfcf8] border border-[#dbe4cc] flex items-center justify-between">
                  <div>
                    <span className="text-xs text-[#647649] font-bold block">إجمالي السجل المصفى</span>
                    <span className="text-2xl font-black text-[#18220b] tabular-nums">
                      {archiveItems.length}
                    </span>
                  </div>
                  <Layers className="w-6 h-6 text-[#65842e]" />
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-emerald-800 font-bold block">مهام منجزة ومؤرشفة</span>
                    <span className="text-2xl font-black text-emerald-700 tabular-nums">
                      {completedCount}
                    </span>
                  </div>
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                </div>
                <div className="p-4 rounded-2xl bg-[#fef9dc]/70 border border-[#ebd776] flex items-center justify-between">
                  <div>
                    <span className="text-xs text-[#7a5d00] font-bold block">مهام غير منجزة (متبقية)</span>
                    <span className="text-2xl font-black text-[#9a7200] tabular-nums">
                      {incompleteCount}
                    </span>
                  </div>
                  <Clock className="w-6 h-6 text-[#b78a00]" />
                </div>
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2 flex-wrap">
                {[
                  { key: 'ALL', label: `الكل (${archiveItems.length})` },
                  { key: 'COMPLETED', label: `المنجزة (${completedCount})` },
                  { key: 'IN_PROGRESS', label: `غير المنجزة (${incompleteCount})` },
                ].map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setArchiveStatusFilter(st.key as any)}
                    className={cn(
                      'px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer',
                      archiveStatusFilter === st.key
                        ? 'bg-[#253214] text-[#fbd700] border-[#253214]'
                        : 'bg-[#f4f7ee] text-[#354b16] border-[#cad6b5] hover:bg-[#e6efd8]'
                    )}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {archiveItems.length === 0 ? (
                <div className="p-12 text-center bg-[#f7faf0] rounded-2xl border border-dashed border-[#cad6b5] space-y-2">
                  <Archive className="w-10 h-10 text-[#7a8f54] mx-auto" />
                  <p className="text-sm font-black text-[#18220b]">
                    لا توجد مهام مسجلة في هذا النطاق الزمني
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#dbe4cc] custom-scrollbar">
                  <table className="w-full min-w-[680px] text-right text-xs">
                    <thead>
                      <tr className="bg-[#253214] text-[#fbd700] border-b border-[#3a4d20] text-[11px] font-black">
                        <th className="py-3.5 px-4">#</th>
                        <th className="py-3.5 px-4">العميل</th>
                        <th className="py-3.5 px-4">النوع</th>
                        <th className="py-3.5 px-4">عنوان المهمة</th>
                        <th className="py-3.5 px-4">الحالة</th>
                        <th className="py-3.5 px-4">آخر تحديث</th>
                        <th className="py-3.5 px-4 text-center">إجراء سريع</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5ecda] bg-white">
                      {archiveItems.map((item) => {
                        const isComp = isCompletedStatus(item.status);
                        return (
                          <tr key={item.id} className="hover:bg-[#f7faef] transition">
                            <td className="py-3.5 px-4 font-mono font-bold text-[#65842e] tabular-nums">
                              #{String(item.serialNumber || 1).padStart(2, '0')}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#18220b]">
                              {item.client?.name || 'عميل'}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="px-2.5 py-0.5 rounded-lg bg-[#eef4e2] text-[#2b3b14] border border-[#c7d8a7] text-[10px] font-bold">
                                {item.contentType === 'DESIGN'
                                  ? 'تصميم'
                                  : item.contentType === 'REEL'
                                  ? 'ريلز'
                                  : 'إعلان'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#18220b]">{item.title}</td>
                            <td className="py-3.5 px-4">
                              <span
                                className={cn(
                                  'px-2.5 py-0.5 rounded-full text-[10px] font-black border',
                                  isComp
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-[#fef9dc] text-[#7a5d00] border-[#ebd776]'
                                )}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-[11px] text-[#5e7042]">
                              {formatFullDateTime(item.updatedAt || item.createdAt)}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {isComp ? (
                                <button
                                  type="button"
                                  disabled={statusUpdatingId === item.id}
                                  onClick={() => handleQuickStatusUpdate(item.id, 'قيد التنفيذ')}
                                  className="px-3 py-1 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] rounded-lg text-[10px] font-bold cursor-pointer"
                                >
                                  إعادة لقيد التنفيذ
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={statusUpdatingId === item.id}
                                  onClick={() => handleQuickStatusUpdate(item.id, 'تم الإنجاز')}
                                  className="px-3 py-1 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-lg text-[10px] font-black cursor-pointer"
                                >
                                  تحديد كـ تم الإنجاز
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}

      {/* ========================================================
          TAB 4: DAILY PERFORMANCE REPORTS SECTION (ALL STAFF ROLES)
          ======================================================== */}
      {activeTab === 'daily-report' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Submission Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-6">
            <div className="border-b border-[#e5ecda] pb-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-[#18220b] flex items-center gap-2">
                  <SendHorizontal className="w-5 h-5 text-[#65842e]" />
                  <span>توثيق وإرسال التقرير اليومي للإدارة</span>
                </h2>
                <p className="text-xs text-[#5e7042] font-medium mt-1">
                  وثق ملخص ما تم إنجازه وعمله خلال اليوم ليصل فورياً باليوم والتاريخ إلى قسم تقارير الموظفين في لوحة الإدارة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCompletedCountInput(todayTasksStats.todayCompleted);
                  setInProgressCountInput(todayTasksStats.todayInProgress);
                  toast('تمت مزامنة إحصائيات المهام المنجزة والجارية لهذا اليوم', 'info');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] border border-[#cad6b5] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#5b7827]" />
                <span>مزامنة إحصائيات اليوم</span>
              </button>
            </div>

            <form onSubmit={handleSubmitDailyReport} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-bold text-[#2b3b14]">
                      تاريخ التقرير:
                    </label>
                    {reportDate && (
                      <span className="px-2 py-0.5 rounded-md bg-[#eef4e2] border border-[#c7d8a7] text-[10px] font-black text-[#2b3b14]">
                        يوم {getArabicDayName(reportDate)}، {reportDate}
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                    ساعات العمل الفعلية:
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    step={0.5}
                    value={hoursWorkedInput}
                    onChange={(e) => setHoursWorkedInput(Number(e.target.value) || 0)}
                    className="w-full px-4 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-emerald-800 block mb-1.5">
                    عدد المهام المنجزة اليوم:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={completedCountInput}
                    onChange={(e) => setCompletedCountInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-4 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#7a5d00] block mb-1.5">
                    عدد المهام قيد العمل / المتبقية:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={inProgressCountInput}
                    onChange={(e) =>
                      setInProgressCountInput(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-4 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                  ملخص ما تم إنجازه وعمله خلال اليوم:
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="اكتب بالتفصيل المهام والتصاميم/المقاطع/المحتوى/الحملات التي أتممتها اليوم لكل عميل..."
                  value={tasksSummary}
                  onChange={(e) => setTasksSummary(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] text-xs leading-relaxed placeholder-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                  التحديات أو الملاحظات المرفوعة للإدارة (اختياري):
                </label>
                <textarea
                  rows={2}
                  placeholder="أي عقبات أو طلبات أو مواعيد تحتاج تدخل الإدارة..."
                  value={challengesInput}
                  onChange={(e) => setChallengesInput(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-[#cad6b5] rounded-xl text-[#18220b] text-xs leading-relaxed placeholder-slate-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingReport}
                className="w-full py-3 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer disabled:opacity-50"
              >
                <SendHorizontal className="w-4 h-4 text-[#fbd700]" />
                <span>
                  {isSubmittingReport
                    ? 'جاري الإرسال الفوري للإدارة...'
                    : 'إرسال التقرير اليومي الآن للوحة تحكم الإدارة'}
                </span>
              </button>
            </form>
          </div>

          {/* Staff's Submitted Reports History */}
          <div className="lg:col-span-5 bg-white rounded-2xl sm:rounded-[2rem] border border-[#dbe4cc] p-4 sm:p-6 md:p-8 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-[#e5ecda] pb-4">
              <h3 className="text-base font-black text-[#18220b] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#65842e]" />
                <span>سجل تقاريرك المرسلة ({myReports.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => mutateMyReports()}
                className="p-2 bg-[#f4f7ee] hover:bg-[#e1ecd0] text-[#253214] rounded-xl border border-[#cad6b5] cursor-pointer"
                title="تحديث السجل"
              >
                <RefreshCw
                  className={cn(
                    'w-3.5 h-3.5',
                    isMyReportsLoading && 'animate-spin text-[#65842e]'
                  )}
                />
              </button>
            </div>

            {isMyReportsLoading ? (
              <div className="py-10 text-center text-[#5e7042] text-xs">
                جاري تحميل تقاريرك السابقة...
              </div>
            ) : myReports.length === 0 ? (
              <div className="py-12 text-center bg-[#f7faf0] rounded-2xl border border-dashed border-[#cad6b5] space-y-2">
                <SendHorizontal className="w-8 h-8 text-[#7a8f54] mx-auto" />
                <p className="text-xs font-bold text-[#4b5d31]">لم تقم بإرسال أي تقارير يومية بعد</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[560px] overflow-y-auto pl-1">
                {myReports.map((rep: any) => (
                  <div
                    key={rep.id}
                    className="p-4 rounded-2xl bg-[#fbfcf8] border border-[#dbe4cc] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#2b3b14]">
                        {rep.dayName}، {rep.dateString}
                      </span>
                      <span
                        className={cn(
                          'px-2.5 py-0.5 rounded-full text-[10px] font-black border',
                          rep.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-[#fef9dc] text-[#7a5d00] border-[#ebd776]'
                        )}
                      >
                        {rep.status === 'APPROVED' ? 'معتمد من الإدارة' : 'تم الاستلام'}
                      </span>
                    </div>

                    <p className="text-xs text-[#223012] leading-relaxed whitespace-pre-wrap">
                      {rep.tasksSummary}
                    </p>

                    <div className="flex items-center gap-3 text-[11px] text-[#5e7042] pt-1 border-t border-[#e5ecda] tabular-nums">
                      <span className="text-emerald-700 font-bold">منجز: {rep.completedCount}</span>
                      <span>جاري: {rep.inProgressCount}</span>
                      <span>ساعات: {rep.hoursWorked}س</span>
                    </div>

                    {rep.managerFeedback && (
                      <div className="p-2.5 bg-[#eef4e2] rounded-xl border border-[#c7d8a7] text-[11px] text-[#253214]">
                        <span className="font-black block text-[#354b16]">رد الإدارة:</span>
                        {rep.managerFeedback}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

        </>
      )}

      {/* ========================================================
          STRUCTURED 4-SECTION CONTENT CREATION / EDITING MODAL
          ======================================================== */}
      <Portal>
        {isCrudModalOpen && (() => {
          const chosenClientObj = directory.find((c) => c.id === crudForm.clientId);
          const dimensionChoices =
            crudForm.contentType === 'REEL' ? REEL_DIMENSION_OPTIONS : DESIGN_DIMENSION_OPTIONS;

          return (
            <div className="fixed inset-0 z-[720] flex items-center justify-center p-2.5 sm:p-4 bg-[#18220b]/75 backdrop-blur-sm animate-in fade-in duration-200">
              <div
                className="relative w-full max-w-3xl max-h-[94dvh] bg-white border border-[#cad6b5] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-[#18220b]"
                dir="rtl"
              >
                <div className="p-4 sm:p-6 border-b border-[#3a4d20] bg-gradient-to-l from-[#1e290f] to-[#2c3d15] text-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#fbd700]/15 border border-[#fbd700]/45 flex items-center justify-center text-[#fbd700] shrink-0">
                      <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-black text-white truncate">
                        {crudForm.id ? 'تعديل وتحديث محتوى' : 'كتابة وإنشاء محتوى جديد'}
                      </h3>
                      <p className="text-[11px] sm:text-xs text-slate-200 mt-0.5 line-clamp-1">
                        إدخال مرتب ومنفصل لكل عميل: البيانات الأساسية، الكابشن، التوجيه الفني، والمراجع البصرية
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCrudModalOpen(false)}
                    className="p-2 text-slate-200 hover:text-[#fbd700] bg-white/10 hover:bg-white/15 rounded-xl transition cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveContent} className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 flex-1 bg-[#f8faf3]">
                  {/* SECTION 1: CLIENT & CONTENT TYPE */}
                  <div className="p-4 sm:p-5 bg-white rounded-2xl border border-[#dbe4cc] space-y-4">
                    <div className="flex items-center justify-between border-b border-[#e5ecda] pb-2.5">
                      <span className="text-xs font-black text-[#18220b]">
                        01. تحديد العميل المسند ونوع المحتوى
                      </span>
                      {chosenClientObj && (
                        <span className="text-[11px] font-bold text-[#5e7042]">
                          {chosenClientObj.packageDetails?.packageName || chosenClientObj.service}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                      <div>
                        <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                          العميل المسند (صندوق العميل المستهدف):
                        </label>
                        <select
                          value={crudForm.clientId}
                          onChange={(e) => setCrudForm((prev) => ({ ...prev, clientId: e.target.value }))}
                          required
                          disabled={Boolean(crudForm.id)}
                          className="w-full px-4 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-bold focus:outline-none focus:border-[#65842e] disabled:opacity-70"
                        >
                          <option value="" disabled>
                            اختر العميل المسند...
                          </option>
                          {directory.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.packageDetails?.packageName || c.service})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                          تصنيف المهمة:
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            disabled={role === 'VIDEO_EDITOR' || role === 'ADS_SPECIALIST'}
                            onClick={() =>
                              setCrudForm((prev) => ({
                                ...prev,
                                contentType: 'DESIGN',
                                dimensions: DESIGN_DIMENSION_OPTIONS[0],
                              }))
                            }
                            className={cn(
                              'py-2.5 px-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1 transition',
                              crudForm.contentType === 'DESIGN'
                                ? 'bg-[#253214] border-[#253214] text-[#fbd700] shadow-xs cursor-pointer'
                                : role === 'VIDEO_EDITOR' || role === 'ADS_SPECIALIST'
                                ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                                : 'bg-[#fbfcf8] border-[#cad6b5] text-[#3f4e2a] hover:bg-[#eef4e2] cursor-pointer'
                            )}
                          >
                            <Palette className="w-3.5 h-3.5 shrink-0" />
                            <span>تصميم</span>
                          </button>
                          <button
                            type="button"
                            disabled={role === 'DESIGNER' || role === 'ADS_SPECIALIST'}
                            onClick={() =>
                              setCrudForm((prev) => ({
                                ...prev,
                                contentType: 'REEL',
                                dimensions: REEL_DIMENSION_OPTIONS[0],
                              }))
                            }
                            className={cn(
                              'py-2.5 px-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1 transition',
                              crudForm.contentType === 'REEL'
                                ? 'bg-[#253214] border-[#253214] text-[#fbd700] shadow-xs cursor-pointer'
                                : role === 'DESIGNER' || role === 'ADS_SPECIALIST'
                                ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                                : 'bg-[#fbfcf8] border-[#cad6b5] text-[#3f4e2a] hover:bg-[#eef4e2] cursor-pointer'
                            )}
                          >
                            <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                            <span>ريلز</span>
                          </button>
                          <button
                            type="button"
                            disabled={role === 'DESIGNER' || role === 'VIDEO_EDITOR'}
                            onClick={() =>
                              setCrudForm((prev) => ({
                                ...prev,
                                contentType: 'AD_CAMPAIGN',
                                dimensions: DESIGN_DIMENSION_OPTIONS[0],
                              }))
                            }
                            className={cn(
                              'py-2.5 px-2.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1 transition',
                              crudForm.contentType === 'AD_CAMPAIGN'
                                ? 'bg-[#253214] border-[#253214] text-[#fbd700] shadow-xs cursor-pointer'
                                : role === 'DESIGNER' || role === 'VIDEO_EDITOR'
                                ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                                : 'bg-[#fbfcf8] border-[#cad6b5] text-[#3f4e2a] hover:bg-[#eef4e2] cursor-pointer'
                            )}
                          >
                            <Megaphone className="w-3.5 h-3.5 shrink-0" />
                            <span>إعلان ممول</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {chosenClientObj && (
                      <div className="p-3 rounded-xl bg-[#f4f7ee] border border-[#e2ead3] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#3f4e2a]">
                        <span>
                          سيظهر هذا المحتوى في صندوق{' '}
                          <strong className="text-[#18220b]">{chosenClientObj.name}</strong> ولدى:
                        </span>
                        <span className="text-[#18220b]">
                          {crudForm.contentType === 'DESIGN'
                            ? `المصمم: ${chosenClientObj.designer || 'لم يعين مصمم بعد'}`
                            : crudForm.contentType === 'REEL'
                            ? `المونتير: ${chosenClientObj.videoEditor || 'لم يعين مونتير بعد'}`
                            : `مسؤول الإعلانات: ${chosenClientObj.adsSpecialist || 'لم يعين مسؤول بعد'}`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* SECTION 2: CORE DETAILS, PLATFORM & DIMENSIONS */}
                  <div className="p-4 sm:p-5 bg-white rounded-2xl border border-[#dbe4cc] space-y-4">
                    <span className="text-xs font-black text-[#18220b] block border-b border-[#e5ecda] pb-2.5">
                      02. العنوان والمنصة والأبعاد
                    </span>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-[#2b3b14]">
                          عنوان أو فكرة المحتوى:
                        </label>
                        <span className="text-[10px] text-[#647649] font-mono tabular-nums">
                          {crudForm.title.length}/200
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={200}
                        placeholder={
                          crudForm.contentType === 'DESIGN'
                            ? 'مثال: بوست الإعلان عن عروض نهاية الأسبوع'
                            : 'مثال: ريلز نصائح العناية بالمنتج قبل الاستخدام'
                        }
                        value={crudForm.title}
                        onChange={(e) => setCrudForm((prev) => ({ ...prev, title: e.target.value }))}
                        className="w-full px-4 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-bold placeholder-slate-400 focus:outline-none focus:border-[#65842e]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                          المنصة المستهدفة:
                        </label>
                        <select
                          value={crudForm.platform || 'Instagram'}
                          onChange={(e) => setCrudForm((prev) => ({ ...prev, platform: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-bold focus:outline-none"
                        >
                          {PLATFORM_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                          {crudForm.contentType === 'REEL' ? 'المقاس / المدة:' : 'أبعاد التصميم:'}
                        </label>
                        <select
                          value={crudForm.dimensions || dimensionChoices[0]}
                          onChange={(e) =>
                            setCrudForm((prev) => ({ ...prev, dimensions: e.target.value }))
                          }
                          className="w-full px-3 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-bold focus:outline-none"
                        >
                          {dimensionChoices.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                          حالة المحتوى:
                        </label>
                        <select
                          value={crudForm.status}
                          onChange={(e) => setCrudForm((prev) => ({ ...prev, status: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-[#18220b] text-xs font-bold focus:outline-none"
                        >
                          <option value="قيد التنفيذ">قيد التنفيذ</option>
                          <option value="جاهز للمراجعة">جاهز للمراجعة</option>
                          <option value="تم الإنجاز">تم الإنجاز</option>
                          <option value="معتمد">معتمد</option>
                          <option value="تم النشر">تم النشر</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 3: MARKETING COPY & CREATIVE BRIEF */}
                  <div className="p-4 sm:p-5 bg-white rounded-2xl border border-[#dbe4cc] space-y-4">
                    <span className="text-xs font-black text-[#18220b] block border-b border-[#e5ecda] pb-2.5">
                      03. الكابشن التسويقي والتوجيه الفني
                    </span>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-[#2b3b14]">
                          الكابشن التسويقي والهاشتاقات (Caption):
                        </label>
                        <span className="text-[10px] text-[#647649] font-mono tabular-nums">
                          {crudForm.description.length} حرف
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        placeholder="اكتب الكابشن الكامل هنا (الجملة الافتتاحية Hook، القيمة، الدعوة لاتخاذ إجراء CTA، والهاشتاقات)..."
                        value={crudForm.description}
                        onChange={(e) =>
                          setCrudForm((prev) => ({ ...prev, description: e.target.value }))
                        }
                        className="w-full px-4 py-3 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-[#18220b] text-xs leading-relaxed placeholder-slate-400 focus:outline-none focus:border-[#65842e]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#2b3b14] block mb-1.5">
                        {crudForm.contentType === 'REEL'
                          ? 'سيناريو الفيديو وتوجيهات المونتير (Script & Audio Brief):'
                          : crudForm.contentType === 'AD_CAMPAIGN'
                          ? 'تفاصيل الحملة الإعلانية والميزانية والاستهداف:'
                          : 'توجيهات المصمم والعناصر البصرية (Design Brief):'}
                      </label>
                      <textarea
                        rows={3}
                        placeholder={
                          crudForm.contentType === 'REEL'
                            ? 'حدد المشاهد، نص التعليق الصوتي، الكتابة على الشاشة، وإيقاع المونتاج المطلوب...'
                            : crudForm.contentType === 'AD_CAMPAIGN'
                            ? 'حدد هدف الحملة، الميزانية، الفئة المستهدفة، والمنطقة الجغرافية...'
                            : 'حدد النص داخل التصميم، ألوان الهوية، والعناصر البصرية المطلوب إبرازها...'
                        }
                        value={crudForm.notes}
                        onChange={(e) => setCrudForm((prev) => ({ ...prev, notes: e.target.value }))}
                        className="w-full px-4 py-3 bg-[#fbfcf8] border border-[#cad6b5] rounded-xl text-[#18220b] text-xs leading-relaxed placeholder-slate-400 focus:outline-none focus:border-[#65842e]"
                      />
                    </div>
                  </div>

                  {/* SECTION 4: VISUAL REFERENCES & ATTACHMENTS */}
                  <div className="p-4 sm:p-5 bg-white rounded-2xl border border-[#dbe4cc] space-y-3">
                    <div className="flex items-center justify-between border-b border-[#e5ecda] pb-2.5">
                      <span className="text-xs font-black text-[#18220b]">
                        04. المراجع البصرية والملفات المرفقة ({crudForm.mediaUrls.length})
                      </span>
                      <label className="px-4 py-2 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] rounded-xl text-xs font-black cursor-pointer transition flex items-center gap-1.5 shrink-0">
                        {isUploading ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#fbd700]" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 text-[#fbd700]" />
                        )}
                        <span>{isUploading ? 'جاري الرفع...' : 'رفع صور / ملفات'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*,video/*"
                          onChange={handleFileUpload}
                          disabled={isUploading}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {crudForm.mediaUrls.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-[#cad6b5] bg-[#f8faf3] text-center text-xs text-[#5e7042]">
                        يمكنك اختيار صورة واحدة أو عدة صور أو مقاطع فيديو مرجعية (JPG, PNG, WEBP, HEIC, MP4 حتى 50MB للملف)
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 pt-1">
                        {crudForm.mediaUrls.map((url, idx) => (
                          <div
                            key={idx}
                            className="relative aspect-square rounded-xl overflow-hidden border border-[#cad6b5] bg-slate-100 group"
                          >
                            {isVideo(url) ? (
                              <div className="w-full h-full bg-[#253214] flex items-center justify-center text-[#fbd700]">
                                <Play className="w-5 h-5 fill-current" />
                              </div>
                            ) : (
                              <img src={url} alt={`مرفق ${idx + 1}`} className="w-full h-full object-cover" />
                            )}
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-[#18220b]/80 text-[#fbd700] text-[10px] font-mono rounded">
                              #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCrudForm((prev) => ({
                                  ...prev,
                                  mediaUrls: prev.mediaUrls.filter((_, i) => i !== idx),
                                }))
                              }
                              className="absolute top-1 left-1 p-1 bg-rose-600 text-white rounded-full opacity-90 hover:opacity-100 transition cursor-pointer"
                              title="حذف هذا الملف"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Modal Buttons */}
                  <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setIsCrudModalOpen(false)}
                      className="px-5 py-2.5 bg-white hover:bg-[#eef4e2] text-[#2b3b14] border border-[#cad6b5] rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || isUploading}
                      className="px-6 py-2.5 bg-[#253214] hover:bg-[#34471b] text-[#fbd700] font-black rounded-xl text-xs transition cursor-pointer shadow-md disabled:opacity-50 flex items-center gap-2"
                    >
                      {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <span>
                        {isUploading
                          ? 'بانتظار اكتمال رفع الملفات...'
                          : isSubmitting
                          ? 'جاري الحفظ...'
                          : crudForm.id
                          ? 'حفظ التعديلات'
                          : 'إنشاء وحفظ المحتوى'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}
      </Portal>

      {/* ========================================================
          MEDIA LIGHTBOX MODAL
          ======================================================== */}
      <Portal>
        {previewMedia && (
          <div className="fixed inset-0 z-[750] flex items-center justify-center p-4 bg-[#18220b]/85 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="relative max-w-4xl max-h-[90vh] bg-white border border-[#cad6b5] rounded-3xl overflow-hidden shadow-2xl flex flex-col"
              dir="rtl"
            >
              <div className="p-4 border-b border-[#3a4d20] flex items-center justify-between bg-[#253214] text-white">
                <h4 className="text-sm font-black text-white truncate">
                  {previewMedia.title || 'معاينة الوسائط'}
                </h4>
                <button
                  type="button"
                  onClick={() => setPreviewMedia(null)}
                  className="p-1.5 text-slate-200 hover:text-[#fbd700] bg-white/10 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 flex items-center justify-center max-h-[75vh] overflow-hidden bg-slate-950">
                {previewMedia.type === 'VIDEO' ? (
                  <video
                    src={previewMedia.url}
                    controls
                    autoPlay
                    className="max-h-[70vh] max-w-full rounded-xl"
                  />
                ) : (
                  <img
                    src={previewMedia.url}
                    alt={previewMedia.title}
                    className="max-h-[70vh] max-w-full object-contain rounded-xl"
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </Portal>
    </div>
  );
};
