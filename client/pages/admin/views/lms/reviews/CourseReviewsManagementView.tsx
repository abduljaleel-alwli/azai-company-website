import React, { useState, useEffect } from "react";
import {
  Star,
  Search,
  CheckCircle,
  EyeOff,
  Trash2,
  MessageSquare,
  BookOpen,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  Settings,
  Pin,
  Send,
  SlidersHorizontal,
  X,
  AlertTriangle,
  TrendingUp,
  Check,
  CornerDownLeft,
  Sparkles,
  LayoutGrid,
  List,
  CheckSquare,
  Square,
  ChevronLeft,
  ChevronRight,
  User,
  Filter,
  BarChart3,
  Flame,
  Award,
} from "lucide-react";
import { useUi } from "@client/context/UiContext";
import Portal from "@client/components/Portal";
import { fetchApi } from "@client/services/api";

interface ReviewItem {
  id: string;
  userId: string;
  courseId: string;
  rating: number;
  contentQualityRating: number;
  instructorRating: number;
  feedback: string | null;
  isApproved: boolean;
  moderationStatus: "APPROVED" | "PENDING_APPROVAL" | "REJECTED" | "FLAGGED_SPAM" | "ARCHIVED";
  isFeatured: boolean;
  rejectionReason?: string | null;
  flagReason?: string | null;
  adminNotes?: string | null;
  officialResponse?: string | null;
  officialRespondedAt?: string | null;
  officialResponderName?: string | null;
  officialResponderRole?: string | null;
  submittedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
  };
  course: {
    id: string;
    title: string;
    slug: string;
  };
}

interface AnalyticsData {
  kpis: {
    totalReviews: number;
    avgPlatformRating: number;
    avgContentQuality: number;
    avgInstructorRating: number;
    pendingCount: number;
    approvedCount: number;
    rejectedCount: number;
    flaggedSpamCount: number;
    archivedCount: number;
    featuredCount: number;
    respondedCount: number;
    officialResponseRatePercent: number;
  };
  starCounts: Record<number, number>;
  starBreakdownPercentages: Record<number, number>;
  coursesSummary: Array<{
    id: string;
    title: string;
    slug: string;
    _count: { surveyResponses: number };
  }>;
}

interface GlobalSettings {
  id: string;
  autoApproveReviews: boolean;
  minProgressPercentage: number;
  profanityKeywords: string | null;
  allowStudentEdits: boolean;
  requireWrittenFeedback: boolean;
}

export const CourseReviewsManagementView: React.FC = () => {
  const { confirm, toast: uiToast } = useUi();
  
  // Read initial params from URL if present
  const getInitialParams = () => {
    const params = new URLSearchParams(window.location.search);
    return {
      page: Math.max(1, Number(params.get("page")) || 1),
      limit: Math.max(1, Number(params.get("limit")) || 10),
      search: params.get("search") || "",
      statusFilter: params.get("status") || "ALL",
      selectedCourseId: params.get("courseId") || "ALL",
      ratingFilter: Number(params.get("rating")) || 0,
      hasResponseFilter: params.get("response") || "ALL",
      isFeaturedOnly: params.get("featured") === "true",
    };
  };

  const initial = getInitialParams();

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [settings, setSettings] = useState<GlobalSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Pagination State
  const [page, setPage] = useState<number>(initial.page);
  const [limit, setLimit] = useState<number>(initial.limit);
  const [pagination, setPagination] = useState({
    total: 0,
    page: initial.page,
    limit: initial.limit,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });

  // Filters
  const [search, setSearch] = useState<string>(initial.search);
  const [statusFilter, setStatusFilter] = useState<string>(initial.statusFilter);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(initial.selectedCourseId);
  const [ratingFilter, setRatingFilter] = useState<number>(initial.ratingFilter);
  const [hasResponseFilter, setHasResponseFilter] = useState<string>(initial.hasResponseFilter);
  const [isFeaturedOnly, setIsFeaturedOnly] = useState<boolean>(initial.isFeaturedOnly);

  // View Mode: "grid" cards vs "table" list
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);

  // Modals state
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState<Partial<GlobalSettings>>({});

  // Rejection modal
  const [rejectingReviewId, setRejectingReviewId] = useState<string | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState("");

  // Official reply modal
  const [respondingReviewId, setRespondingReviewId] = useState<string | null>(null);
  const [officialReplyInput, setOfficialReplyInput] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);

  // Refresh trigger state for post-mutation updates
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const triggerRefresh = () => setRefreshKey((prev) => prev + 1);

  // Helper to synchronize state with URL search params
  const updateUrlParams = (newParams: Record<string, string | number | boolean>) => {
    try {
      const url = new URL(window.location.href);
      Object.entries(newParams).forEach(([key, val]) => {
        if (val === "" || val === "ALL" || val === 0 || val === false) {
          url.searchParams.delete(key);
        } else {
          url.searchParams.set(key, String(val));
        }
      });
      window.history.replaceState({}, "", url.toString());
    } catch (e) {
      // Ignore in iframe or non-standard environments
    }
  };

  // 1. Fetch Global Settings ONCE on Mount
  useEffect(() => {
    let isMounted = true;
    const fetchSettings = async () => {
      try {
        const data = await fetchApi("/lms/admin/reviews/settings", { _skipCache: true });
        if (isMounted && data) {
          setSettings(data);
          setSettingsForm(data);
        }
      } catch (err) {
        console.error("Failed to load review settings:", err);
      }
    };
    fetchSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Fetch Reviews & Analytics with AbortController to eliminate Double-Fetching & Race Conditions
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    const loadReviewsAndAnalytics = async () => {
      try {
        setLoading(true);

        updateUrlParams({
          page,
          limit,
          search: search.trim(),
          status: statusFilter,
          courseId: selectedCourseId,
          rating: ratingFilter,
          response: hasResponseFilter,
          featured: isFeaturedOnly,
        });

        const queryParams = new URLSearchParams();
        queryParams.set("page", String(page));
        queryParams.set("limit", String(limit));
        if (statusFilter !== "ALL") queryParams.set("moderationStatus", statusFilter);
        if (selectedCourseId !== "ALL") queryParams.set("courseId", selectedCourseId);
        if (ratingFilter > 0) queryParams.set("rating", String(ratingFilter));
        if (hasResponseFilter !== "ALL") queryParams.set("hasOfficialResponse", hasResponseFilter);
        if (isFeaturedOnly) queryParams.set("isFeatured", "true");
        if (search.trim()) queryParams.set("search", search.trim());

        const [data, dataAnalytics] = await Promise.all([
          fetchApi(`/lms/admin/reviews?${queryParams.toString()}`, {
            signal,
            _skipCache: true,
          }),
          fetchApi(
            `/lms/admin/reviews/analytics${selectedCourseId !== "ALL" ? `?courseId=${selectedCourseId}` : ""}`,
            {
              signal,
              _skipCache: true,
            }
          ),
        ]);

        if (signal.aborted) return;

        if (data) {
          setReviews(data.reviews || []);

          const p = data.pagination || {};
          const total = p.total ?? data.total ?? 0;
          const totalPages = p.totalPages ?? data.totalPages ?? (Math.ceil(total / limit) || 1);
          const currentPage = p.page ?? data.page ?? page;

          setPagination({
            total,
            page: currentPage,
            limit: p.limit ?? data.limit ?? limit,
            totalPages,
            hasNextPage: p.hasNextPage ?? currentPage < totalPages,
            hasPrevPage: p.hasPrevPage ?? currentPage > 1,
          });
          setSelectedIds([]);
        }

        if (dataAnalytics) {
          setAnalytics(dataAnalytics);
        }
      } catch (e: any) {
        if (e.name !== "AbortError") {
          console.error("Failed to load review engine data:", e);
          showToast("error", "فشل في إحضار بيانات إدارة التقييمات");
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadReviewsAndAnalytics();

    return () => {
      controller.abort();
    };
  }, [page, limit, statusFilter, selectedCourseId, ratingFilter, hasResponseFilter, isFeaturedOnly, refreshKey]);

  const showToast = (type: "success" | "error", text: string) => {
    uiToast(text, type);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    // Declarative state update triggers useEffect cleanly once without duplicate fetch call
    triggerRefresh();
  };

  // Status Action Handler
  const handleUpdateStatus = async (
    reviewId: string,
    status: "APPROVED" | "PENDING_APPROVAL" | "REJECTED" | "FLAGGED_SPAM" | "ARCHIVED",
    reason?: string
  ) => {
    try {
      await fetchApi(`/lms/admin/reviews/${reviewId}/status`, {
        method: "PUT",
        _skipCache: true,
        body: JSON.stringify({ status, reason }),
      });

      showToast(
        "success",
        status === "APPROVED"
          ? "تم اعتماد التقييم ونشره في صفحة الدورة"
          : status === "REJECTED"
          ? "تم رفض التقييم وإخفاؤه"
          : status === "FLAGGED_SPAM"
          ? "تم نقل التقييم إلى قائمة الإزعاج واحتيال Spam"
          : "تم تحديث حالة التقييم بنجاح"
      );

      setRejectingReviewId(null);
      setRejectionReasonInput("");
      triggerRefresh();
    } catch (err: any) {
      showToast("error", err.message || "حدث خطأ أثناء معالجة الاعتماد");
    }
  };

  // Bulk Status Update
  const handleBulkUpdateStatus = async (
    status: "APPROVED" | "REJECTED" | "FLAGGED_SPAM"
  ) => {
    if (selectedIds.length === 0) return;
    try {
      setBulkActionLoading(true);
      const promises = selectedIds.map((id) =>
        fetchApi(`/lms/admin/reviews/${id}/status`, {
          method: "PUT",
          _skipCache: true,
          body: JSON.stringify({ status }),
        })
      );

      await Promise.all(promises);
      showToast("success", `تم تحديث حالة (${selectedIds.length}) تقييمات بنجاح إلى ${
        status === "APPROVED" ? "معتمد" : status === "REJECTED" ? "مرفوض" : "Spam"
      }`);
      setSelectedIds([]);
      triggerRefresh();
    } catch (err: any) {
      showToast("error", err.message || "فشل تطبيق الإجراء الجماعي على التقييمات المحددة");
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Toggle Selection
  const toggleSelectReview = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === reviews.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(reviews.map((r) => r.id));
    }
  };

  // Featured Toggle
  const handleToggleFeatured = async (reviewId: string, currentFeatured: boolean) => {
    try {
      await fetchApi(`/lms/admin/reviews/${reviewId}/featured`, {
        method: "PUT",
        _skipCache: true,
        body: JSON.stringify({ isFeatured: !currentFeatured }),
      });

      showToast(
        "success",
        !currentFeatured ? "تم تثبيت التقييم كـ تقييم مميز في الواجهة" : "تم إلغاء التثبيت المميز"
      );
      triggerRefresh();
    } catch (err: any) {
      showToast("error", err.message || "فشل التثبيت المميز");
    }
  };

  // Official Reply Submit
  const handlePostOfficialReply = async () => {
    if (!respondingReviewId || !officialReplyInput.trim()) return;

    try {
      setSubmittingReply(true);
      await fetchApi(`/lms/admin/reviews/${respondingReviewId}/response`, {
        method: "POST",
        _skipCache: true,
        body: JSON.stringify({ response: officialReplyInput.trim() }),
      });

      showToast("success", "تم نشر الرد الرسمي من إدارة المنصة/المدرب بنجاح");
      setRespondingReviewId(null);
      setOfficialReplyInput("");
      triggerRefresh();
    } catch (err: any) {
      showToast("error", err.message || "فشل إرسال الرد الرسمي");
    } finally {
      setSubmittingReply(false);
    }
  };

  // Official Reply Delete
  const handleDeleteOfficialReply = async (reviewId: string) => {
    if (!(await confirm("هل أنت تأكد من رغبتك في حذف الرد الرسمي؟"))) return;

    try {
      await fetchApi(`/lms/admin/reviews/${reviewId}/response`, {
        method: "DELETE",
        _skipCache: true,
      });

      showToast("success", "تم حذف الرد الرسمي بنجاح");
      triggerRefresh();
    } catch (err: any) {
      showToast("error", err.message || "فشل حذف الرد الرسمي");
    }
  };

  // Review Delete
  const handleDeleteReview = async (reviewId: string) => {
    if (!(await confirm("هل أنت تأكد من رغبتك في حذف هذا التقييم نهائياً من قاعدة البيانات؟"))) return;

    try {
      await fetchApi(`/lms/admin/reviews/${reviewId}`, {
        method: "DELETE",
        _skipCache: true,
      });

      showToast("success", "تم حذف التقييم نهائياً بنجاح");
      triggerRefresh();
    } catch (err: any) {
      showToast("error", err.message || "فشل حذف التقييم");
    }
  };

  // Save Global Settings
  const handleSaveSettings = async () => {
    try {
      setSavingSettings(true);
      await fetchApi("/lms/admin/reviews/settings", {
        method: "PUT",
        _skipCache: true,
        body: JSON.stringify(settingsForm),
      });

      showToast("success", "تم حفظ وتطبيق قواعد وإعدادات التقييمات بنجاح");
      setShowSettingsModal(false);
      triggerRefresh();
    } catch (err: any) {
      showToast("error", err.message || "حدث خطأ أثناء حفظ الإعدادات");
    } finally {
      setSavingSettings(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "APPROVED":
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center gap-1.5 shrink-0">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>معتمد ومنشور</span>
          </span>
        );
      case "PENDING_APPROVAL":
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-50 text-amber-800 border border-amber-200/80 flex items-center gap-1.5 shrink-0 animate-pulse">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>قيد المراجعة</span>
          </span>
        );
      case "REJECTED":
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-50 text-rose-700 border border-rose-200/80 flex items-center gap-1.5 shrink-0">
            <X className="w-3.5 h-3.5 text-rose-600" />
            <span>مرفوض</span>
          </span>
        );
      case "FLAGGED_SPAM":
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-purple-50 text-purple-700 border border-purple-200/80 flex items-center gap-1.5 shrink-0">
            <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
            <span>إزعاج / Spam</span>
          </span>
        );
      case "ARCHIVED":
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1.5 shrink-0">
            <EyeOff className="w-3.5 h-3.5 text-slate-500" />
            <span>مؤرشف</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  const renderStars = (rating: number, sizeClass: string = "w-3.5 h-3.5") => (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`${sizeClass} ${
            i < rating ? "text-amber-400 fill-amber-400" : "text-slate-200"
          }`}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-6 font-sans text-right dir-rtl max-w-7xl mx-auto px-2 sm:px-4 py-2" dir="rtl" id="course-reviews-engine-container">
      
      {/* 1. TOP HERO HEADER & COMMAND BAR */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white border border-indigo-500/20 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>لوحة التحكم المتقدمة لتقييمات وجودة المناهج</span>
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight">
              إدارة وتدقيق تقييمات الدورات التدريبية
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              إشراف دقيق على تقييمات الطلاب، نشر المراجعات، فلترة المحتوى المشبوه تلقائياً، والرد الرسمي الموثق.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto shrink-0 flex-wrap sm:flex-nowrap">
            <button
              onClick={() => setShowSettingsModal(true)}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-2xl text-xs transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer shrink-0"
            >
              <Settings className="w-4 h-4" />
              <span>قواعد وإعدادات التقييم</span>
            </button>

            <button
              onClick={triggerRefresh}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 border border-white/10 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>
      </div>



      {/* 2. EXECUTIVE KPI DASHBOARD CARDS */}
      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {/* TOTAL REVIEWS */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2 hover:border-indigo-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
              <span>إجمالي التقييمات</span>
              <MessageSquare className="w-4 h-4 text-indigo-500" />
            </div>
            <p className="text-2xl font-black text-slate-900">{analytics.kpis.totalReviews}</p>
            <p className="text-[10px] text-slate-400 font-medium">سجل شامل بالمنصة</p>
          </div>

          {/* AVG PLATFORM RATING */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2 hover:border-amber-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
              <span>متوسط التقييم العام</span>
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <p className="text-2xl font-black text-amber-600">{analytics.kpis.avgPlatformRating}</p>
              <span className="text-xs text-slate-400 font-bold">/ 5.0</span>
            </div>
            <p className="text-[10px] text-emerald-600 font-bold">معدل رضى الطلاب الكلي</p>
          </div>

          {/* PENDING COUNT */}
          <div
            onClick={() => setStatusFilter("PENDING_APPROVAL")}
            className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
              statusFilter === "PENDING_APPROVAL"
                ? "bg-amber-50/80 border-amber-400 ring-2 ring-amber-400/20"
                : "bg-white border-slate-200/80 hover:border-amber-400 shadow-2xs"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
              <span>قيد الانتظار</span>
              <AlertCircle className="w-4 h-4 text-amber-500" />
            </div>
            <div className="flex items-center justify-between">
              <p className="text-2xl font-black text-amber-600">{analytics.kpis.pendingCount}</p>
              {analytics.kpis.pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black animate-pulse">
                  يتطلب إجراء
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-400">في انتظار الاعتماد</p>
          </div>

          {/* SPAM FLAGGED */}
          <div
            onClick={() => {
              setStatusFilter("FLAGGED_SPAM");
              setPage(1);
            }}
            className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
              statusFilter === "FLAGGED_SPAM"
                ? "bg-purple-50/80 border-purple-400 ring-2 ring-purple-400/20"
                : "bg-white border-slate-200/80 hover:border-purple-400 shadow-2xs"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
              <span>محتوى مشبوه (Spam)</span>
              <ShieldAlert className="w-4 h-4 text-purple-500" />
            </div>
            <p className="text-2xl font-black text-purple-600">{analytics.kpis.flaggedSpamCount}</p>
            <p className="text-[10px] text-slate-400">تنبيهات الفلترة التلقائية</p>
          </div>

          {/* RESPONSE RATE */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2 hover:border-teal-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
              <span>نسبة الردود الرسمية</span>
              <Send className="w-4 h-4 text-teal-500" />
            </div>
            <p className="text-2xl font-black text-teal-600">{analytics.kpis.officialResponseRatePercent}%</p>
            <p className="text-[10px] text-slate-400">{analytics.kpis.respondedCount} رد رسمى موثق</p>
          </div>

          {/* FEATURED COUNT */}
          <div
            onClick={() => {
              setIsFeaturedOnly(!isFeaturedOnly);
              setPage(1);
            }}
            className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
              isFeaturedOnly
                ? "bg-amber-50/90 border-amber-400 ring-2 ring-amber-400/20"
                : "bg-white border-slate-200/80 text-slate-900 shadow-2xs hover:border-amber-300"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
              <span>التقييمات المميزة</span>
              <Pin className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-black text-amber-600">{analytics.kpis.featuredCount}</p>
            <p className="text-[10px] text-slate-400">مثبتة بالواجهة التسويقية</p>
          </div>
        </div>
      )}

      {/* 3. INTERACTIVE RATING DISTRIBUTION PANEL */}
      {analytics && (
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-extrabold text-slate-900">توزيع التقييمات حسب النجوم (Rating Breakdown)</h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400 hidden sm:inline-block">
              اضغط على أي مستطيل لتصفية التقييمات مباشرة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = analytics.starCounts[star] || 0;
              const percent = analytics.starBreakdownPercentages[star] || 0;
              const isSelected = ratingFilter === star;

              return (
                <button
                  key={star}
                  onClick={() => {
                    setRatingFilter(isSelected ? 0 : star);
                    setPage(1);
                  }}
                  className={`p-3 rounded-2xl border transition-all text-right cursor-pointer relative overflow-hidden ${
                    isSelected
                      ? "bg-amber-50/90 border-amber-400 ring-2 ring-amber-400/20 shadow-xs"
                      : "bg-slate-50/70 hover:bg-slate-100/80 border-slate-200/80"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-black text-slate-900">{star}</span>
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    </div>
                    <span className="text-[11px] font-black text-slate-600">{percent}%</span>
                  </div>

                  <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden mb-1.5">
                    <div
                      className="bg-amber-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <p className="text-[10px] font-bold text-slate-500">{count} تقييم</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. FILTER, SEARCH & CONTROLS TOOLBAR */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          
          {/* LIVE SEARCH INPUT */}
          <form onSubmit={handleSearchSubmit} className="relative w-full lg:w-96">
            <input
              type="text"
              placeholder="ابحث باسم الطالب، الإيميل، الكورس، أو نص التعليق..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-10 py-2.5 bg-slate-50 border border-slate-200/90 rounded-2xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 transition-all outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                  triggerRefresh();
                }}
                className="absolute left-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* CONTROLS MATRIX & VIEW MODE */}
          <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto justify-start lg:justify-end">
            
            {/* COURSE FILTER DROPDOWN */}
            {analytics?.coursesSummary && (
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/90 rounded-2xl px-3 py-2 text-xs font-bold">
                <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <select
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent outline-none text-xs font-bold text-slate-800 cursor-pointer max-w-[180px] truncate"
                >
                  <option value="ALL">جميع الدورات التدريبية</option>
                  {analytics.coursesSummary.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c._count.surveyResponses})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* RESPONSE STATUS DROPDOWN */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/90 rounded-2xl px-3 py-2 text-xs font-bold">
              <Send className="w-3.5 h-3.5 text-teal-500 shrink-0" />
              <select
                value={hasResponseFilter}
                onChange={(e) => {
                  setHasResponseFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent outline-none text-xs font-bold text-slate-800 cursor-pointer"
              >
                <option value="ALL">تصفية الردود: الكل</option>
                <option value="YES">يحتوي على رد رسمى</option>
                <option value="NO">بدون رد رسمى</option>
              </select>
            </div>

            {/* FEATURED ONLY BUTTON */}
            <button
              onClick={() => {
                setIsFeaturedOnly(!isFeaturedOnly);
                setPage(1);
              }}
              className={`px-3 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                isFeaturedOnly
                  ? "bg-amber-500 text-slate-950 border-amber-600 shadow-xs"
                  : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90"
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>المميزة فقط</span>
            </button>

            {/* VIEW MODE TOGGLE */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
              <button
                onClick={() => setViewMode("grid")}
                title="عرض المربعات"
                className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-white text-indigo-700 shadow-2xs font-bold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("table")}
                title="عرض القائمة المدمجة"
                className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                  viewMode === "table"
                    ? "bg-white text-indigo-700 shadow-2xs font-bold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {/* RESET FILTERS BUTTON */}
            {(statusFilter !== "ALL" ||
              selectedCourseId !== "ALL" ||
              ratingFilter > 0 ||
              hasResponseFilter !== "ALL" ||
              isFeaturedOnly ||
              search) && (
              <button
                onClick={() => {
                  setStatusFilter("ALL");
                  setSelectedCourseId("ALL");
                  setRatingFilter(0);
                  setHasResponseFilter("ALL");
                  setIsFeaturedOnly(false);
                  setSearch("");
                  setPage(1);
                }}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-2xl text-xs font-bold transition-all border border-rose-200 cursor-pointer"
              >
                مسح الفلاتر
              </button>
            )}
          </div>
        </div>

        {/* STATUS FILTER TABS BAR */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-3 border-t border-slate-100">
          {[
            { id: "ALL", label: "جميع التقييمات", count: analytics?.kpis.totalReviews },
            { id: "PENDING_APPROVAL", label: "قيد المراجعة", count: analytics?.kpis.pendingCount, alert: true },
            { id: "APPROVED", label: "المعتمدة والمقبولة", count: analytics?.kpis.approvedCount },
            { id: "REJECTED", label: "المرفوضة", count: analytics?.kpis.rejectedCount },
            { id: "FLAGGED_SPAM", label: "المشبوهة / Spam", count: analytics?.kpis.flaggedSpamCount },
            { id: "ARCHIVED", label: "المؤرشفة", count: analytics?.kpis.archivedCount },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/80"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      isActive
                        ? "bg-slate-700 text-white"
                        : tab.alert && tab.count > 0
                        ? "bg-amber-500 text-slate-950 font-black animate-pulse"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* BULK ACTION BAR */}
        {reviews.length > 0 && (
          <div className="flex items-center justify-between bg-slate-50/90 p-3 rounded-2xl border border-slate-200/80 text-xs font-bold">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="flex items-center gap-1.5 text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                {selectedIds.length === reviews.length && reviews.length > 0 ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>تحديد الكل ({selectedIds.length} / {reviews.length})</span>
              </button>
            </div>

            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-slate-500 text-[11px] font-medium hidden sm:inline">إجراء جماعي:</span>
                <button
                  type="button"
                  disabled={bulkActionLoading}
                  onClick={() => handleBulkUpdateStatus("APPROVED")}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>اعتماد المحدد</span>
                </button>
                <button
                  type="button"
                  disabled={bulkActionLoading}
                  onClick={() => handleBulkUpdateStatus("REJECTED")}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>رفض المحدد</span>
                </button>
                <button
                  type="button"
                  disabled={bulkActionLoading}
                  onClick={() => handleBulkUpdateStatus("FLAGGED_SPAM")}
                  className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Spam</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. REVIEWS STREAM / CARDS DISPLAY */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-16 text-center text-slate-400 space-y-3">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-amber-500" />
            <p className="text-xs font-black text-slate-600">جاري تحميل وثائق وتقييمات الطلاب...</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="p-16 text-center text-slate-500 space-y-3">
            <MessageSquare className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-extrabold text-slate-800">لا توجد تقييمات مطابقة لشروط التصفية الحالية</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              تأكد من اختيار الفلاتر المناسبة أو جرب البحث بكلمات دالة أخرى.
            </p>
          </div>
        ) : (
          <div className={viewMode === "grid" ? "divide-y divide-slate-100" : "divide-y divide-slate-100"}>
            {reviews.map((rev) => {
              const isSelected = selectedIds.includes(rev.id);

              if (viewMode === "table") {
                {/* COMPACT TABLE ROW VIEW */}
                return (
                  <div
                    key={rev.id}
                    className={`p-4 hover:bg-slate-50/80 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      rev.isFeatured ? "bg-amber-50/20" : ""
                    } ${isSelected ? "bg-emerald-50/30" : ""}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleSelectReview(rev.id)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300" />
                        )}
                      </button>

                      <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 font-black flex items-center justify-center text-xs border border-indigo-200 shrink-0">
                        {rev.user.avatar ? (
                          <img src={rev.user.avatar} alt={rev.user.name} className="w-full h-full rounded-xl object-cover" />
                        ) : (
                          rev.user.name.charAt(0)
                        )}
                      </div>

                      <div className="overflow-hidden min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-black text-slate-900 truncate">{rev.user.name}</h4>
                          {getStatusBadge(rev.moderationStatus)}
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono truncate">{rev.user.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs shrink-0">
                      <div className="text-right space-y-0.5">
                        <span className="font-bold text-slate-800 block truncate max-w-[180px]">{rev.course.title}</span>
                        <div className="flex items-center gap-1">
                          {renderStars(rev.rating, "w-3 h-3")}
                          <span className="font-black text-slate-900 text-[11px]">{rev.rating}.0</span>
                        </div>
                      </div>

                      {/* QUICK ACTION BUTTONS */}
                      <div className="flex items-center gap-1.5">
                        {rev.moderationStatus !== "APPROVED" && (
                          <button
                            onClick={() => handleUpdateStatus(rev.id, "APPROVED")}
                            title="اعتماد ونشر"
                            className="p-1.5 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-700 rounded-lg transition-all cursor-pointer border border-emerald-200/80"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {rev.moderationStatus !== "REJECTED" && (
                          <button
                            onClick={() => setRejectingReviewId(rev.id)}
                            title="رفض"
                            className="p-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 rounded-lg transition-all cursor-pointer border border-rose-200/80"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setRespondingReviewId(rev.id);
                            setOfficialReplyInput(rev.officialResponse || "");
                          }}
                          title="رد رسمي"
                          className="p-1.5 bg-teal-50 hover:bg-teal-600 hover:text-white text-teal-700 rounded-lg transition-all cursor-pointer border border-teal-200/80"
                        >
                          <CornerDownLeft className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteReview(rev.id)}
                          title="حذف"
                          className="p-1.5 bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 rounded-lg transition-all cursor-pointer border border-slate-200"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              {/* DETAILED CARD VIEW */}
              return (
                <div
                  key={rev.id}
                  className={`p-6 hover:bg-slate-50/50 transition-all space-y-4 ${
                    rev.isFeatured ? "bg-amber-50/20" : ""
                  } ${isSelected ? "bg-emerald-50/20" : ""}`}
                >
                  {/* CARD HEADER ROW */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    
                    {/* USER & STATUS */}
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleSelectReview(rev.id)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300" />
                        )}
                      </button>

                      <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 font-black flex items-center justify-center text-sm border border-indigo-200/80 shrink-0 shadow-2xs">
                        {rev.user.avatar ? (
                          <img
                            src={rev.user.avatar}
                            alt={rev.user.name}
                            className="w-full h-full rounded-2xl object-cover"
                          />
                        ) : (
                          rev.user.name.charAt(0)
                        )}
                      </div>
                      
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-black text-slate-900">{rev.user.name}</h4>
                          {getStatusBadge(rev.moderationStatus)}
                          {rev.isFeatured && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1 shrink-0">
                              <Pin className="w-3 h-3 text-amber-600" />
                              <span>مميز</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">{rev.user.email}</p>
                      </div>
                    </div>

                    {/* COURSE & TIMESTAMP */}
                    <div className="text-right sm:text-left space-y-1 shrink-0">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 border border-indigo-100 rounded-xl text-xs font-black text-indigo-800">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{rev.course.title}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 block font-mono">
                        {new Date(rev.submittedAt).toLocaleDateString("ar-SA", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  {/* RATINGS BREAKDOWN STRIP */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/60 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-bold">التقييم العام:</span>
                      <div className="flex items-center gap-1.5">
                        {renderStars(rev.rating)}
                        <span className="font-black text-slate-900 mr-0.5">{rev.rating}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-bold">جودة المحتوى:</span>
                      <span className="font-black text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200/80">
                        {rev.contentQualityRating || rev.rating} / 5
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-bold">أداء المدرب:</span>
                      <span className="font-black text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded-lg border border-purple-200/80">
                        {rev.instructorRating || rev.rating} / 5
                      </span>
                    </div>
                  </div>

                  {/* MODERATION ALERTS (REJECTED / SPAM REASONS) */}
                  {rev.moderationStatus === "REJECTED" && rev.rejectionReason && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-900 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-black">سبب الرفض المسجل: </span>
                        <span>{rev.rejectionReason}</span>
                      </div>
                    </div>
                  )}

                  {rev.moderationStatus === "FLAGGED_SPAM" && rev.flagReason && (
                    <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl text-xs font-bold text-purple-900 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-black">سبب تصنيف المحتوى كـ Spam: </span>
                        <span>{rev.flagReason}</span>
                      </div>
                    </div>
                  )}

                  {/* WRITTEN FEEDBACK CONTENT */}
                  {rev.feedback ? (
                    <div className="p-4 bg-white rounded-2xl border border-slate-200/80 space-y-1">
                      <p className="text-xs font-bold text-slate-800 leading-relaxed">"{rev.feedback}"</p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">لا يوجد تعليق مكتوب مع التقييم</p>
                  )}

                  {/* OFFICIAL RESPONSE THREAD */}
                  {rev.officialResponse ? (
                    <div className="bg-gradient-to-r from-teal-50/90 to-blue-50/90 p-4 rounded-2xl border border-teal-200 space-y-2 mr-2 md:mr-6 relative">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-teal-600 text-white shadow-2xs">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="text-xs font-black text-teal-950">
                              {rev.officialResponderName || "إدارة المنصة الرسمية"}
                            </span>
                            <span className="text-[10px] text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full font-black mr-2 border border-teal-200">
                              {rev.officialResponderRole || "رد رسمي موثق"}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => {
                              setRespondingReviewId(rev.id);
                              setOfficialReplyInput(rev.officialResponse || "");
                            }}
                            className="text-xs text-teal-800 hover:text-teal-950 font-black underline cursor-pointer"
                          >
                            تعديل الرد
                          </button>
                          <button
                            onClick={() => handleDeleteOfficialReply(rev.id)}
                            className="text-xs text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                          >
                            حذف
                          </button>
                        </div>
                      </div>

                      <p className="text-xs font-medium text-slate-800 leading-relaxed pr-7">
                        {rev.officialResponse}
                      </p>

                      {rev.officialRespondedAt && (
                        <span className="text-[10px] text-slate-400 font-mono block text-left pt-1">
                          تاريخ الرد: {new Date(rev.officialRespondedAt).toLocaleDateString("ar-SA")}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex justify-start mr-2 md:mr-6">
                      <button
                        onClick={() => {
                          setRespondingReviewId(rev.id);
                          setOfficialReplyInput("");
                        }}
                        className="px-3.5 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-xl text-xs font-bold border border-teal-200 transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <CornerDownLeft className="w-3.5 h-3.5 text-teal-600" />
                        <span>إضافة رد رسمى موثق</span>
                      </button>
                    </div>
                  )}

                  {/* MODERATION ACTION TOOLBAR */}
                  <div className="flex items-center justify-between flex-wrap gap-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* APPROVE */}
                      {rev.moderationStatus !== "APPROVED" && (
                        <button
                          onClick={() => handleUpdateStatus(rev.id, "APPROVED")}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>اعتماد ونشر التقييم</span>
                        </button>
                      )}

                      {/* REJECT */}
                      {rev.moderationStatus !== "REJECTED" && (
                        <button
                          onClick={() => setRejectingReviewId(rev.id)}
                          className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl text-xs border border-rose-200 transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>رفض التقييم</span>
                        </button>
                      )}

                      {/* FLAG SPAM */}
                      {rev.moderationStatus !== "FLAGGED_SPAM" && (
                        <button
                          onClick={() => handleUpdateStatus(rev.id, "FLAGGED_SPAM", "تم تصنيف المحتوى كإزعاج أو احتيال")}
                          className="px-3.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold rounded-xl text-xs border border-purple-200 transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Spam</span>
                        </button>
                      )}

                      {/* FEATURED TOGGLE */}
                      <button
                        onClick={() => handleToggleFeatured(rev.id, rev.isFeatured)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                          rev.isFeatured
                            ? "bg-amber-100 text-amber-950 border-amber-300"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200"
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                        <span>{rev.isFeatured ? "إلغاء التثبيت المميز" : "تثبيت كـ مميز"}</span>
                      </button>
                    </div>

                    {/* DELETE */}
                    <button
                      onClick={() => handleDeleteReview(rev.id)}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. SERVER-SIDE PAGINATION BAR */}
      {pagination.total > 0 && (
        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold text-slate-700 dir-rtl">
          
          {/* ITEM RANGE COUNTER & PER-PAGE SELECTOR */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 text-slate-600">
              <span>عرض</span>
              <span className="text-indigo-600 font-black">
                {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)}
              </span>
              <span>-</span>
              <span className="text-indigo-600 font-black">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </span>
              <span>من أصل</span>
              <span className="text-slate-900 font-black">{pagination.total}</span>
              <span>تقييم</span>
            </div>

            <div className="flex items-center gap-2 border-r border-slate-200 pr-4">
              <span className="text-slate-500 font-medium text-[11px]">عدد العناصر بالصفحة:</span>
              <select
                value={limit}
                onChange={(e) => {
                  const newLimit = Number(e.target.value);
                  setLimit(newLimit);
                  setPage(1);
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-bold text-slate-800 outline-none cursor-pointer focus:border-indigo-500"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          {/* PAGE NUMBERS & NAVIGATION BUTTONS */}
          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {/* FIRST PAGE */}
            <button
              onClick={() => setPage(1)}
              disabled={pagination.page <= 1 || loading}
              title="الصفحة الأولى"
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4 text-slate-700" />
              <ChevronRight className="w-4 h-4 text-slate-700 -mr-2" />
            </button>

            {/* PREVIOUS PAGE */}
            <button
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={!pagination.hasPrevPage || loading}
              className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all flex items-center gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>

            {/* PAGE NUMBER BUTTONS */}
            {Array.from({ length: pagination.totalPages })
              .map((_, idx) => idx + 1)
              .filter((p) => p === 1 || p === pagination.totalPages || Math.abs(p - pagination.page) <= 2)
              .map((p, i, arr) => {
                const isPrevGap = i > 0 && p - arr[i - 1] > 1;
                return (
                  <React.Fragment key={p}>
                    {isPrevGap && <span className="text-slate-400 font-bold px-1">...</span>}
                    <button
                      onClick={() => setPage(p)}
                      disabled={loading}
                      className={`w-9 h-9 rounded-xl font-black text-xs transition-all cursor-pointer flex items-center justify-center ${
                        p === pagination.page
                          ? "bg-slate-900 text-white shadow-xs"
                          : "bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {p}
                    </button>
                  </React.Fragment>
                );
              })}

            {/* NEXT PAGE */}
            <button
              onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
              disabled={!pagination.hasNextPage || loading}
              className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all flex items-center gap-1"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* LAST PAGE */}
            <button
              onClick={() => setPage(pagination.totalPages)}
              disabled={pagination.page >= pagination.totalPages || loading}
              title="الصفحة الأخيرة"
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4 text-slate-700" />
              <ChevronLeft className="w-4 h-4 text-slate-700 -ml-2" />
            </button>
          </div>
        </div>
      )}

      {/* MODAL 1: GLOBAL SETTINGS */}
      <Portal>
        {showSettingsModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-6 shadow-2xl relative">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-5 h-5 text-amber-600" />
                  <h3 className="font-black text-slate-900 text-base">إعدادات وقواعد التقييمات والمراجعات العامة</h3>
                </div>
                <button
                  onClick={() => setShowSettingsModal(false)}
                  className="p-2 hover:bg-slate-100 rounded-full text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs font-bold">
                {/* Auto Approve Toggle */}
                <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div>
                    <h4 className="text-slate-900 font-black">النشر والاعتماد التلقائي (Auto-Approve)</h4>
                    <p className="text-slate-500 text-[11px] font-normal mt-0.5">
                      عند التفعيل، يتم نشر تقييمات الطلاب المكتملين مباشرة دون الحاجة لموافقة يدوية مسبقة.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsForm.autoApproveReviews ?? true}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, autoApproveReviews: e.target.checked })
                    }
                    className="w-5 h-5 accent-amber-600 cursor-pointer"
                  />
                </div>

                {/* Progress Threshold */}
                <div className="space-y-1.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <label className="text-slate-900 font-black block">
                    حد إكمال الدورة المطلوب للتقييم (% Minimum Progress Threshold)
                  </label>
                  <p className="text-slate-500 text-[11px] font-normal">
                    الحد الأدنى لنسبة إكمال دروس الدورة التي يُسمح بعدها للطالب بتقديم تقييمه.
                  </p>
                  <div className="flex items-center gap-3 pt-2">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={settingsForm.minProgressPercentage ?? 80}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, minProgressPercentage: Number(e.target.value) })
                      }
                      className="w-full accent-amber-600 cursor-pointer"
                    />
                    <span className="px-3 py-1 bg-amber-500 text-slate-950 rounded-xl font-black text-sm">
                      {settingsForm.minProgressPercentage ?? 80}%
                    </span>
                  </div>
                </div>

                {/* Require Written Feedback */}
                <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div>
                    <h4 className="text-slate-900 font-black">اشتراط كتابة تعليق نصي مع التقييم</h4>
                    <p className="text-slate-500 text-[11px] font-normal mt-0.5">
                      إلزام الطالب بكتابة رأي نصي بالإضافة لتقييم النجوم.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsForm.requireWrittenFeedback ?? false}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, requireWrittenFeedback: e.target.checked })
                    }
                    className="w-5 h-5 accent-amber-600 cursor-pointer"
                  />
                </div>

                {/* Profanity Keywords */}
                <div className="space-y-1.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <label className="text-slate-900 font-black block">
                    قائمة كلمات الفلترة والحظر التلقائي (Anti-Spam Keywords)
                  </label>
                  <p className="text-slate-500 text-[11px] font-normal">
                    فصل الكلمات بفاصلة (،). إذا تضمن التعليق أياً من هذه الكلمات يتم تصنيفه تلقائياً كـ Spam.
                  </p>
                  <textarea
                    rows={3}
                    value={settingsForm.profanityKeywords || ""}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, profanityKeywords: e.target.value })
                    }
                    className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                    placeholder="كلمة1, كلمة2, احتيال..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setShowSettingsModal(false)}
                  className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs hover:bg-slate-200 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  onClick={handleSaveSettings}
                  disabled={savingSettings}
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl text-xs transition-all shadow-md cursor-pointer flex items-center gap-2"
                >
                  {savingSettings && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>حفظ القواعد وتطبيقها</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Portal>

      {/* MODAL 2: REJECTION REASON WITH PRESET CHIPS */}
      <Portal>
        {rejectingReviewId && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <h3 className="font-black text-slate-900 text-base">سبب رفض التقييم</h3>
              <p className="text-xs text-slate-500 font-bold">
                اختر أو أدخل سبب رفض التقييم ليتم توثيقه في سجلات الإدارة المعتمدة:
              </p>

              {/* PRESET CHIPS */}
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  "محتوى غير لائق أو مخالف للشروط",
                  "إساءة موجهة للمدرب أو المنصة",
                  "معلومات مضللة أو غير صحيحة",
                  "إعلان أو روابط خارجية (Spam)",
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setRejectionReasonInput(chip)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-[11px] font-bold rounded-lg border border-slate-200 transition-all cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={rejectionReasonInput}
                onChange={(e) => setRejectionReasonInput(e.target.value)}
                placeholder="اكتب سبب الرفض بالتفصيل..."
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold outline-none focus:border-rose-500"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setRejectingReviewId(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  onClick={() =>
                    handleUpdateStatus(
                      rejectingReviewId,
                      "REJECTED",
                      rejectionReasonInput.trim() || "تم الرفض بواسطة الإدارة"
                    )
                  }
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl text-xs cursor-pointer"
                >
                  تأكيد الرفض
                </button>
              </div>
            </div>
          </div>
        )}
      </Portal>

      {/* MODAL 3: OFFICIAL RESPONSE WITH QUICK TEMPLATES */}
      <Portal>
        {respondingReviewId && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center gap-2 text-teal-700">
                <Send className="w-5 h-5" />
                <h3 className="font-black text-slate-900 text-base">إضافة رد رسمى موثق من إدارة المنصة / المدرب</h3>
              </div>
              <p className="text-xs text-slate-500 font-bold">
                سيتم عرض هذا الرد بشكل رسمي وموثق كـ "رد إدارة المنصة" أسفل تقييم الطالب في الواجهة العامة.
              </p>

              {/* TEMPLATE SUGGESTIONS */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-400 block">نماذج ردود سريعة:</span>
                <div className="flex flex-wrap gap-2">
                  {[
                    "نشكرك جداً على تقييمك الرائع، ويسعدنا أن الدورة حققت أهدافك!",
                    "نقدر ملاحظاتك القيمة وسنعمل على تطوير المحتوى في التحديثات القادمة.",
                    "شكراً لانضمامك إلينا، ونتمنى لك دوام التوفيق والنجاح في مسيرتك التعلمية!",
                  ].map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setOfficialReplyInput(tpl)}
                      className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-bold rounded-lg border border-teal-200 transition-all cursor-pointer text-right truncate max-w-full"
                    >
                      "{tpl.substring(0, 35)}..."
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={4}
                value={officialReplyInput}
                onChange={(e) => setOfficialReplyInput(e.target.value)}
                placeholder="اكتب الرد الرسمي هنا بكل مهارة ومهنية..."
                className="w-full p-3.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold outline-none focus:border-teal-500"
              />

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setRespondingReviewId(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  onClick={handlePostOfficialReply}
                  disabled={submittingReply || !officialReplyInput.trim()}
                  className="px-6 py-2 bg-teal-600 hover:bg-teal-700 text-white font-black rounded-xl text-xs transition-all shadow-md cursor-pointer flex items-center gap-2"
                >
                  {submittingReply && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>نشر الرد الرسمي</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Portal>
    </div>
  );
};

export default CourseReviewsManagementView;
