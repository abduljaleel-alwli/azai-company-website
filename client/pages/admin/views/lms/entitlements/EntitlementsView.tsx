import React, { useState, useEffect, useMemo } from "react";
import {
  UserCheck,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Search,
  XCircle,
  Clock,
  ShieldCheck,
  Calendar,
  History,
  Sparkles,
  Filter,
  UserX,
  ShieldAlert,
  LayoutGrid,
  List,
  X,
  Zap,
  Key,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Check,
  Lock,
  Unlock,
  AlertCircle,
  SlidersHorizontal,
  ArrowUpRight,
  User,
  Info,
  CalendarDays,
} from "lucide-react";
import {
  CourseEnrollment,
  EntitlementAuditLog,
  SubscriptionStatus,
  PaginationMeta,
  EntitlementStats,
} from "./entitlements.types";
import {
  fetchAllEnrollments,
  grantAccessManually,
  updateSubscriptionStatus,
  extendSubscription,
  revokeAccessManually,
  syncExpiredSubscriptions,
  fetchEntitlementAuditLogs,
} from "./entitlements.service";
import Portal from "@client/components/Portal";
import { adminService } from "@client/services/adminService";
import { lmsService } from "@client/services/lmsService";

export const EntitlementsView: React.FC = () => {
  const [enrollments, setEnrollments] = useState<CourseEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [courseFilter, setCourseFilter] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Pagination & Server Stats state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    totalPages: 1,
    page: 1,
    limit: 12,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [stats, setStats] = useState<EntitlementStats>({
    total: 0,
    active: 0,
    grace: 0,
    pending: 0,
    expired: 0,
    suspended: 0,
    cancelled: 0,
  });

  // Modals state
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [showExtendModal, setShowExtendModal] = useState<CourseEnrollment | null>(null);
  const [showStatusModal, setShowStatusModal] = useState<CourseEnrollment | null>(null);
  const [showRevokeModal, setShowRevokeModal] = useState<CourseEnrollment | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [submittingRevoke, setSubmittingRevoke] = useState(false);

  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditLogs, setAuditLogs] = useState<EntitlementAuditLog[]>([]);
  const [auditSearch, setAuditSearch] = useState("");
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Grant Form state
  const [grantForm, setGrantForm] = useState({
    userId: "",
    courseId: "",
    durationType: "MONTH_1" as "WEEK_1" | "MONTH_1" | "MONTH_3" | "MONTH_6" | "YEAR_1" | "LIFETIME" | "CUSTOM",
    expiresAt: "",
    reason: "",
  });
  const [submittingGrant, setSubmittingGrant] = useState(false);
  const [studentSearchModal, setStudentSearchModal] = useState("");
  const [courseSearchModal, setCourseSearchModal] = useState("");
  const [selectedStudentObj, setSelectedStudentObj] = useState<{ id: string; name: string; email: string; avatar?: string } | null>(null);
  const [selectedCourseObj, setSelectedCourseObj] = useState<{ id: string; title: string; price?: number } | null>(null);

  // Dynamic Candidates from Database (No mock/fake data)
  const [dbUsers, setDbUsers] = useState<{ id: string; name: string; email: string; avatar?: string }[]>([]);
  const [dbCourses, setDbCourses] = useState<{ id: string; title: string; price?: number }[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);

  const loadCandidateData = async () => {
    try {
      setLoadingCandidates(true);
      const [usersRes, coursesRes] = await Promise.all([
        adminService.getUsers().catch(() => ({ data: [] })),
        lmsService.getCourses().catch(() => ({ courses: [] })),
      ]);

      if (usersRes && Array.isArray(usersRes.data)) {
        setDbUsers(
          usersRes.data.map((u: any) => ({
            id: u.id,
            name: u.name || "طالب بدون اسم",
            email: u.email || u.id,
            avatar: u.avatar,
          }))
        );
      }

      if (coursesRes && Array.isArray(coursesRes.courses)) {
        setDbCourses(
          coursesRes.courses.map((c: any) => ({
            id: c.id,
            title: c.title,
            price: c.price,
          }))
        );
      }
    } catch (e) {
      console.error("Failed to load candidate data from DB:", e);
    } finally {
      setLoadingCandidates(false);
    }
  };

  // Candidate dataset helpers - strictly built from real DB records and active enrollments
  const CANDIDATE_STUDENTS = useMemo(() => {
    const map = new Map<string, { id: string; name: string; email: string; avatar?: string }>();
    dbUsers.forEach((u) => {
      if (u.email || u.id) {
        map.set(u.email || u.id, u);
      }
    });
    enrollments.forEach((e) => {
      if (e.user && (e.user.email || e.user.id)) {
        const key = e.user.email || e.user.id;
        if (!map.has(key)) {
          map.set(key, {
            id: e.user.id || e.userId,
            name: e.user.name || "طالب بدون اسم",
            email: e.user.email || e.userId,
            avatar: e.user.avatar,
          });
        }
      }
    });
    return Array.from(map.values());
  }, [enrollments, dbUsers]);

  const CANDIDATE_COURSES = useMemo(() => {
    const map = new Map<string, { id: string; title: string; price?: number }>();
    dbCourses.forEach((c) => {
      if (c.id) {
        map.set(c.id, c);
      }
    });
    enrollments.forEach((e) => {
      if (e.courseId && !map.has(e.courseId)) {
        map.set(e.courseId, {
          id: e.courseId,
          title: e.course?.title || e.courseId,
          price: e.course?.price || 0,
        });
      }
    });
    return Array.from(map.values());
  }, [enrollments, dbCourses]);

  const QUICK_REASONS = [
    { label: "سداد بنكي مؤكد", text: "تم تأكيد عملية السداد عبر التحويل البنكي اليدوي بنجاح وتفعيل الاشتراك" },
    { label: "منحة دراسية", text: "منحة دراسية وتكريم استثنائي للطالب المتفوق للوصول الكامل للمحتوى" },
    { label: "تعويض تقني", text: "تقديم فترة اشتراك مجانية كتعويض عن خلل أو انقطاع في الخدمة" },
    { label: "شراكة مؤسسية", text: "تفعيل الوصول ضمن اتفاقية الشراكة المؤسسية المعتمدة" },
    { label: "تجربة وترقية", text: "منح وصول تجريبي كامل لتقييم الدورة التدريبية" },
  ];

  const handleSelectStudent = (s: { id: string; name: string; email: string; avatar?: string }) => {
    setSelectedStudentObj(s);
    setGrantForm((prev) => ({ ...prev, userId: s.email || s.id }));
  };

  const handleSelectCourse = (c: { id: string; title: string; price?: number }) => {
    setSelectedCourseObj(c);
    setGrantForm((prev) => ({ ...prev, courseId: c.id }));
  };

  const getCalculatedExpiryPreview = () => {
    if (grantForm.durationType === "LIFETIME") {
      return { text: "وصول دائم غير محدود الصلاحية (Lifetime)", daysText: "وصول دائم" };
    }
    if (grantForm.durationType === "CUSTOM") {
      return {
        text: grantForm.expiresAt ? new Date(grantForm.expiresAt).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }) : "يرجى تحديد التاريخ أعلاه",
        daysText: "تاريخ مخصص",
      };
    }
    const daysMap: Record<string, number> = {
      WEEK_1: 7,
      MONTH_1: 30,
      MONTH_3: 90,
      MONTH_6: 180,
      YEAR_1: 365,
    };
    const numDays = daysMap[grantForm.durationType] || 30;
    const d = new Date();
    d.setDate(d.getDate() + numDays);
    return {
      text: d.toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric", weekday: "long" }),
      daysText: `${numDays} يوماً`,
    };
  };

  // Extend Form state
  const [extendForm, setExtendForm] = useState({ days: 30, reason: "" });
  const [submittingExtend, setSubmittingExtend] = useState(false);

  // Status Form state
  const [statusForm, setStatusForm] = useState({
    status: "ACTIVE" as SubscriptionStatus,
    reason: "",
  });
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Debounce search input changes (400ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Handle search & filter changes cleanly: reset page to 1 if needed
  useEffect(() => {
    if (page !== 1) {
      setPage(1);
    } else {
      loadEnrollments();
    }
  }, [debouncedSearch, statusFilter, courseFilter, limit]);

  // Handle page change effect
  useEffect(() => {
    loadEnrollments();
  }, [page]);

  // Load candidate options only when grant modal is opened
  useEffect(() => {
    if (showGrantModal) {
      loadCandidateData();
    }
  }, [showGrantModal]);

  const showToast = (type: "success" | "error", text: string) => {
    setMsg({ type, text });
    setTimeout(() => {
      setMsg((current) => (current?.text === text ? null : current));
    }, 5000);
  };

  const loadEnrollments = async () => {
    try {
      setLoading(true);
      const res = await fetchAllEnrollments({
        search: debouncedSearch,
        status: statusFilter,
        courseId: courseFilter,
        page,
        limit,
      });
      setEnrollments(res.enrollments);
      setPagination(res.pagination);
      setStats(res.stats);
    } catch (err: any) {
      showToast("error", err.message || "فشل تحميل قائمة التراخيص والاشتراكات");
    } finally {
      setLoading(false);
    }
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantForm.userId.trim()) {
      showToast("error", "يرجى أدخال بريد الطالب أو معرفه");
      return;
    }
    if (!grantForm.courseId.trim()) {
      showToast("error", "يرجى أدخال معرف الدورة التدريبية");
      return;
    }
    if (!grantForm.reason || grantForm.reason.trim().length < 3) {
      showToast("error", "يرجى كتابة سبب واضح لمنح الصلاحية لأغراض التوثيق والتدقيق Security Audit");
      return;
    }
    try {
      setSubmittingGrant(true);
      await grantAccessManually(grantForm);
      showToast("success", "تم منح صلاحية الوصول وتفعيل الاشتراك وتوثيقه بسجل الأمان بنجاح!");
      setShowGrantModal(false);
      setGrantForm({ userId: "", courseId: "", durationType: "MONTH_1", expiresAt: "", reason: "" });
      setSelectedStudentObj(null);
      setSelectedCourseObj(null);
      setStudentSearchModal("");
      setCourseSearchModal("");
      loadEnrollments();
    } catch (err: any) {
      showToast("error", err.message || "فشل تفعيل الاشتراك");
    } finally {
      setSubmittingGrant(false);
    }
  };

  const handleExtendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showExtendModal) return;
    if (!extendForm.reason || extendForm.reason.trim().length < 3) {
      showToast("error", "يرجى كتابة سبب التمديد لأغراض التوثيق والتدقيق Security Audit");
      return;
    }
    try {
      setSubmittingExtend(true);
      await extendSubscription({
        userId: showExtendModal.userId,
        courseId: showExtendModal.courseId,
        days: Number(extendForm.days),
        reason: extendForm.reason,
      });
      showToast("success", `تم تمديد فترة اشتراك الطالب بمقدار (${extendForm.days}) يوماً بنجاح!`);
      setShowExtendModal(null);
      setExtendForm({ days: 30, reason: "" });
      loadEnrollments();
    } catch (err: any) {
      showToast("error", err.message || "فشل تمديد الاشتراك");
    } finally {
      setSubmittingExtend(false);
    }
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showStatusModal) return;
    if (!statusForm.reason || statusForm.reason.trim().length < 3) {
      showToast("error", "يرجى كتابة سبب تغيير الحالة لأغراض التوثيق والتدقيق");
      return;
    }
    try {
      setSubmittingStatus(true);
      await updateSubscriptionStatus({
        userId: showStatusModal.userId,
        courseId: showStatusModal.courseId,
        status: statusForm.status,
        reason: statusForm.reason,
      });
      showToast("success", "تم تغيير حالة الاشتراك وتوثيق القرار بنجاح!");
      setShowStatusModal(null);
      setStatusForm({ status: "ACTIVE", reason: "" });
      loadEnrollments();
    } catch (err: any) {
      showToast("error", err.message || "فشل تغيير حالة الاشتراك");
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleConfirmRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showRevokeModal) return;
    if (!revokeReason || revokeReason.trim().length < 3) {
      showToast("error", "يرجى إدخال سبب سحب الصلاحية لتوثيق سجل التدقيق والأمان.");
      return;
    }
    try {
      setSubmittingRevoke(true);
      await revokeAccessManually(showRevokeModal.userId, showRevokeModal.courseId, revokeReason);
      showToast("success", "تم سحب وتجميد اشتراك الطالب بنجاح وتوثيقه بالسجلات الإدارية.");
      setShowRevokeModal(null);
      setRevokeReason("");
      loadEnrollments();
    } catch (err: any) {
      showToast("error", err.message || "فشل إجراء السحب");
    } finally {
      setSubmittingRevoke(false);
    }
  };

  const handleSyncExpired = async () => {
    try {
      setSyncing(true);
      const res = await syncExpiredSubscriptions();
      showToast(
        "success",
        `تمت مزامنة الاشتراكات بنجاح! تم تحديث (${res.expiredCount}) اشتراكاً منتهي الصلاحية.`
      );
      loadEnrollments();
    } catch (err: any) {
      showToast("error", err.message || "فشل مزامنة الاشتراكات");
    } finally {
      setSyncing(false);
    }
  };

  const openAuditLogsModal = async () => {
    setShowAuditModal(true);
    try {
      setLoadingAudit(true);
      const logs = await fetchEntitlementAuditLogs();
      setAuditLogs(logs);
    } catch (err: any) {
      showToast("error", err.message || "فشل تحميل سجلات الأمان والتدقيق");
    } finally {
      setLoadingAudit(false);
    }
  };

  // Unique Courses for Course Filter (from DB courses & enrollments)
  const uniqueCourses = useMemo(() => {
    const map = new Map<string, string>();
    dbCourses.forEach((c) => {
      if (c.id && c.title) {
        map.set(c.id, c.title);
      }
    });
    enrollments.forEach((e) => {
      if (e.courseId && !map.has(e.courseId)) {
        map.set(e.courseId, e.course?.title || e.courseId);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [dbCourses, enrollments]);

  // Filtered Audit Logs
  const filteredAuditLogs = useMemo(() => {
    if (!auditSearch.trim()) return auditLogs;
    const q = auditSearch.toLowerCase();
    return auditLogs.filter(
      (log) =>
        log.action.toLowerCase().includes(q) ||
        (log.user?.name || "").toLowerCase().includes(q) ||
        (log.user?.email || "").toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  // Server-driven Stats Counters
  const totalCount = stats.total;
  const activeCount = stats.active;
  const graceCount = stats.grace;
  const pendingCount = stats.pending;
  const expiredCount = stats.expired;
  const suspendedCount = stats.suspended + stats.cancelled;

  const getStatusBadge = (status: SubscriptionStatus) => {
    switch (status) {
      case "ACTIVE":
        return {
          label: "نشط ومصرح",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
          dot: "bg-emerald-500",
          icon: ShieldCheck,
        };
      case "GRACE_PERIOD":
        return {
          label: "فترة سماح مؤقتة",
          badge: "bg-blue-50 text-blue-800 border-blue-200/80",
          dot: "bg-blue-500",
          icon: Clock,
        };
      case "PENDING_PAYMENT":
        return {
          label: "بانتظار توثيق الدفع",
          badge: "bg-purple-50 text-purple-800 border-purple-200/80",
          dot: "bg-purple-500",
          icon: AlertCircle,
        };
      case "EXPIRED":
        return {
          label: "منتهي الصلاحية",
          badge: "bg-amber-50 text-amber-800 border-amber-200/80",
          dot: "bg-amber-500",
          icon: Clock,
        };
      case "SUSPENDED":
        return {
          label: "موقوف إدارياً",
          badge: "bg-rose-50 text-rose-800 border-rose-200/80",
          dot: "bg-rose-500",
          icon: UserX,
        };
      case "CANCELLED":
        return {
          label: "ملغى / مسحوب",
          badge: "bg-slate-100 text-slate-700 border-slate-200",
          dot: "bg-slate-400",
          icon: XCircle,
        };
      default:
        return {
          label: status,
          badge: "bg-slate-100 text-slate-700 border-slate-200",
          dot: "bg-slate-400",
          icon: Info,
        };
    }
  };

  return (
    <div className="space-y-6 font-sans text-right dir-rtl max-w-7xl mx-auto px-2 sm:px-4 py-2" dir="rtl" id="entitlements-view">
      
      {/* 1. TOP HERO BORDER & COMMAND CENTER */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white shadow-xl border border-indigo-500/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-teal-400 via-indigo-500 to-amber-400" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-black">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
              <span>محرك استحقاقات واشتراكات الطلاب (Zero-Trust Security Engine)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              صلاحيات واستحقاقات الطلاب ومصفوفة الوصول
            </h1>
            <p className="text-slate-300 text-xs md:text-sm leading-relaxed font-medium">
              إشراف أمني كامل لإدارة تراخيص الدورات، منح واستثناء الاستحقاقات الفورية، تمديد الاشتراك، ومزامنة تواريخ الانتهاء تلقائياً.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap w-full md:w-auto">
            <button
              onClick={handleSyncExpired}
              disabled={syncing}
              id="sync-expired-btn"
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 text-teal-300 ${syncing ? "animate-spin" : ""}`} />
              <span>مزامنة الاشتراكات</span>
            </button>

            <button
              onClick={openAuditLogsModal}
              id="view-audit-logs-btn"
              className="px-4 py-2.5 bg-indigo-900/60 hover:bg-indigo-800/80 text-indigo-100 font-bold text-xs rounded-2xl border border-indigo-400/30 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <History className="w-4 h-4 text-indigo-300" />
              <span>سجلات التدقيق الأمني</span>
            </button>

            <button
              onClick={() => setShowGrantModal(true)}
              id="grant-access-btn"
              className="px-4 py-2.5 bg-gradient-to-r from-teal-500 to-indigo-600 hover:from-teal-600 hover:to-indigo-700 text-white font-black text-xs rounded-2xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>منح اشتراك جديد</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. TOAST ALERTS */}
      {msg && (
        <div
          className={`p-4 rounded-2xl text-xs font-black flex items-center justify-between shadow-sm transition-all animate-in fade-in ${
            msg.type === "success"
              ? "bg-emerald-50 text-emerald-950 border border-emerald-300"
              : "bg-rose-50 text-rose-950 border border-rose-300"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {msg.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
          <button
            onClick={() => setMsg(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. INTERACTIVE KPI METRICS GRID */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* TOTAL */}
        <div
          onClick={() => setStatusFilter("ALL")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
            statusFilter === "ALL"
              ? "bg-slate-900 text-white border-slate-900 shadow-md"
              : "bg-white border-slate-200/80 hover:border-slate-300 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-80">
            <span>إجمالي التراخيص</span>
            <UserCheck className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-black font-mono">{totalCount}</p>
          <p className="text-[10px] opacity-70">جميع الاشتراكات المسجلة</p>
        </div>

        {/* ACTIVE */}
        <div
          onClick={() => setStatusFilter("ACTIVE")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
            statusFilter === "ACTIVE"
              ? "bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-400/20 shadow-xs"
              : "bg-white border-slate-200/80 hover:border-emerald-300 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>نشط ومصرح</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black font-mono text-emerald-700">{activeCount}</p>
          <p className="text-[10px] text-emerald-800 font-bold">صلاحيات فعالة الآن</p>
        </div>

        {/* GRACE PERIOD */}
        <div
          onClick={() => setStatusFilter("GRACE_PERIOD")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
            statusFilter === "GRACE_PERIOD"
              ? "bg-blue-50/90 border-blue-400 ring-2 ring-blue-400/20 shadow-xs"
              : "bg-white border-slate-200/80 hover:border-blue-300 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>فترة سماح</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-black font-mono text-blue-700">{graceCount}</p>
          <p className="text-[10px] text-blue-800 font-bold">تمديد مؤقت للوصول</p>
        </div>

        {/* PENDING PAYMENT */}
        <div
          onClick={() => setStatusFilter("PENDING_PAYMENT")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
            statusFilter === "PENDING_PAYMENT"
              ? "bg-purple-50/90 border-purple-400 ring-2 ring-purple-400/20 shadow-xs"
              : "bg-white border-slate-200/80 hover:border-purple-300 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>بانتظار الدفع</span>
            <AlertCircle className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-black font-mono text-purple-700">{pendingCount}</p>
          <p className="text-[10px] text-purple-800 font-bold">بانتظار التحقق المالي</p>
        </div>

        {/* EXPIRED */}
        <div
          onClick={() => setStatusFilter("EXPIRED")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
            statusFilter === "EXPIRED"
              ? "bg-amber-50/90 border-amber-400 ring-2 ring-amber-400/20 shadow-xs"
              : "bg-white border-slate-200/80 hover:border-amber-300 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>منتهي الصلاحية</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-black font-mono text-amber-700">{expiredCount}</p>
          <p className="text-[10px] text-amber-800 font-bold">يتطلب التجديد</p>
        </div>

        {/* SUSPENDED / CANCELLED */}
        <div
          onClick={() => setStatusFilter("SUSPENDED")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
            statusFilter === "SUSPENDED" || statusFilter === "CANCELLED"
              ? "bg-rose-50/90 border-rose-400 ring-2 ring-rose-400/20 shadow-xs"
              : "bg-white border-slate-200/80 hover:border-rose-300 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>موقوف / ملغى</span>
            <UserX className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-black font-mono text-rose-700">{suspendedCount}</p>
          <p className="text-[10px] text-rose-800 font-bold">وصول مجمد إدارياً</p>
        </div>
      </div>

      {/* 4. FILTER TOOLBAR & VIEW CONTROLS */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          
          {/* SEARCH INPUT */}
          <div className="relative w-full lg:w-96">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث باسم الطالب، البريد، أو عنوان الدورة..."
              className="w-full pl-8 pr-10 py-2.5 bg-slate-50 border border-slate-200/90 rounded-2xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 transition-all outline-none"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute left-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* CONTROLS */}
          <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto justify-start lg:justify-end">
            
            {/* COURSE FILTER DROPDOWN */}
            {uniqueCourses.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/90 rounded-2xl px-3 py-2 text-xs font-bold">
                <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  className="bg-transparent outline-none text-xs font-bold text-slate-800 cursor-pointer max-w-[200px] truncate"
                >
                  <option value="ALL">جميع الدورات التدريبية</option>
                  {uniqueCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* VIEW MODE TOGGLE */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
              <button
                onClick={() => setViewMode("grid")}
                title="عرض شبكة البطاقات"
                className={`p-2 rounded-xl transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-white text-indigo-700 shadow-2xs font-bold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("table")}
                title="عرض الجدول المدمج"
                className={`p-2 rounded-xl transition-all cursor-pointer ${
                  viewMode === "table"
                    ? "bg-white text-indigo-700 shadow-2xs font-bold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {/* RESET FILTERS */}
            {(statusFilter !== "ALL" || courseFilter !== "ALL" || searchTerm) && (
              <button
                onClick={() => {
                  setStatusFilter("ALL");
                  setCourseFilter("ALL");
                  setSearchTerm("");
                }}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-2xl text-xs font-bold transition-all border border-rose-200 cursor-pointer"
              >
                مسح الفلاتر
              </button>
            )}
          </div>
        </div>

        {/* STATUS FILTER PILLS BAR */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-3 border-t border-slate-100">
          {[
            { id: "ALL", label: "جميع الاشتراكات", count: totalCount },
            { id: "ACTIVE", label: "نشط ومصرح", count: activeCount },
            { id: "GRACE_PERIOD", label: "فترة سماح", count: graceCount },
            { id: "PENDING_PAYMENT", label: "بانتظار الدفع", count: pendingCount },
            { id: "EXPIRED", label: "منتهي", count: expiredCount },
            { id: "SUSPENDED", label: "موقوف", count: suspendedCount },
            { id: "CANCELLED", label: "ملغى", count: enrollments.filter((e) => e.status === "CANCELLED").length },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/80"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    isActive ? "bg-slate-700 text-white" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. DATA STREAM / LISTINGS */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-16 text-center text-slate-400 space-y-3">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-600" />
            <p className="text-xs font-black text-slate-600">جاري جلب واحتساب استحقاقات الطلاب وتراخيص الوصول...</p>
          </div>
        ) : enrollments.length === 0 ? (
          <div className="p-16 text-center text-slate-500 space-y-3">
            <UserCheck className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-extrabold text-slate-800">لا توجد تراخيص أو اشتراكات مطابقة لشروط التصفية</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              تأكد من اختيار الفلاتر المناسبة أو جرب البحث بكلمات دالة أخرى.
            </p>
          </div>
        ) : viewMode === "grid" ? (
          /* GRID MODE */
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-50/50">
            {enrollments.map((item) => {
              const status = getStatusBadge(item.status);
              const StatusIcon = status.icon;

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-4 relative group"
                >
                  {/* CARD TOP ROW */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-black border flex items-center gap-1.5 ${status.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                        <StatusIcon className="w-3.5 h-3.5" />
                        <span>{status.label}</span>
                      </span>

                      {item.isLifetime && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-emerald-600" />
                          <span>وصول دائم (Lifetime)</span>
                        </span>
                      )}
                    </div>

                    {/* STUDENT INFO */}
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 font-black flex items-center justify-center text-sm border border-indigo-200 shrink-0 shadow-2xs">
                        {item.user?.avatar ? (
                          <img
                            src={item.user.avatar}
                            alt={item.user.name}
                            className="w-full h-full rounded-2xl object-cover"
                          />
                        ) : item.user?.name ? (
                          item.user.name.charAt(0).toUpperCase()
                        ) : (
                          "U"
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-black text-slate-900 truncate">
                          {item.user?.name || "طالب بدون اسم"}
                        </h4>
                        <p className="text-xs text-slate-500 font-mono truncate">{item.user?.email || item.userId}</p>
                      </div>
                    </div>

                    {/* COURSE TITLE */}
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate">{item.course?.title || item.courseId}</span>
                      </div>
                    </div>

                    {/* DATES & EXPIRATION */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div className="bg-slate-50/80 p-2 rounded-xl border border-slate-100">
                        <span className="text-[10px] text-slate-400 font-bold block">تاريخ التسجيل</span>
                        <span className="font-mono font-bold text-slate-700 text-[11px]">
                          {item.enrolledAt ? new Date(item.enrolledAt).toLocaleDateString("ar-EG") : "نشط"}
                        </span>
                      </div>

                      <div className="bg-slate-50/80 p-2 rounded-xl border border-slate-100">
                        <span className="text-[10px] text-slate-400 font-bold block">تاريخ الانتهاء</span>
                        {item.expiresAt ? (
                          <span className="font-mono font-bold text-slate-800 text-[11px]">
                            {new Date(item.expiresAt).toLocaleDateString("ar-EG")}
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-700 text-[11px]">غير محدود</span>
                        )}
                      </div>
                    </div>

                    {/* DAYS REMAINING STRIP */}
                    {item.status === "ACTIVE" && item.daysRemaining !== null && item.daysRemaining !== undefined && (
                      <div className="bg-emerald-50/80 p-2 rounded-xl border border-emerald-200/80 text-[11px] font-bold text-emerald-900 flex items-center justify-between">
                        <span>فترة الوصول المتبقية:</span>
                        <span className="font-mono text-emerald-800 font-black">{item.daysRemaining} يوماً</span>
                      </div>
                    )}
                  </div>

                  {/* ACTION BUTTONS BAR */}
                  <div className="flex items-center gap-1.5 pt-3 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setShowExtendModal(item);
                        setExtendForm({ days: 30, reason: "" });
                      }}
                      className="flex-1 py-2 px-2 bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1 border border-indigo-200/80 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>تمديد</span>
                    </button>

                    <button
                      onClick={() => {
                        setShowStatusModal(item);
                        setStatusForm({ status: item.status, reason: "" });
                      }}
                      className="flex-1 py-2 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1 border border-slate-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>الحالة</span>
                    </button>

                    {item.status !== "CANCELLED" && (
                      <button
                        onClick={() => {
                          setShowRevokeModal(item);
                          setRevokeReason("");
                        }}
                        className="py-2 px-2.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1 border border-rose-200/80 cursor-pointer"
                        title="سحب الصلاحية وتجميد الوصول"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>سحب</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* TABLE MODE */
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-700 font-extrabold border-b border-slate-200">
                <tr>
                  <th className="p-4">طالب الفئة</th>
                  <th className="p-4">الدورة التدريبية</th>
                  <th className="p-4">حالة الاستحقاق والترخيص</th>
                  <th className="p-4">تاريخ التسجيل</th>
                  <th className="p-4">انتهاء الصلاحية</th>
                  <th className="p-4 text-center">إجراءات التحكم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {enrollments.map((item) => {
                  const status = getStatusBadge(item.status);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Student Info */}
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 font-black flex items-center justify-center border border-indigo-200 text-xs shrink-0">
                            {item.user?.avatar ? (
                              <img
                                src={item.user.avatar}
                                alt={item.user.name}
                                className="w-full h-full rounded-xl object-cover"
                              />
                            ) : item.user?.name ? (
                              item.user.name.charAt(0).toUpperCase()
                            ) : (
                              "U"
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{item.user?.name || "طالب بدون اسم"}</p>
                            <p className="text-[11px] text-slate-400 font-mono truncate">{item.user?.email || item.userId}</p>
                          </div>
                        </div>
                      </td>

                      {/* Course */}
                      <td className="p-4">
                        <div className="flex items-center gap-1.5 font-bold text-slate-900 max-w-[200px] truncate">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="truncate">{item.course?.title || item.courseId}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-4">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${status.badge}`}
                          >
                            {status.label}
                          </span>
                          {item.status === "ACTIVE" && item.daysRemaining !== null && item.daysRemaining !== undefined && (
                            <span className="text-[10px] text-slate-500 font-bold">
                              متبقي: <strong className="text-indigo-700 font-mono">{item.daysRemaining} يوم</strong>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Enrolled At */}
                      <td className="p-4 text-slate-500 font-mono text-xs">
                        {item.enrolledAt ? new Date(item.enrolledAt).toLocaleDateString("ar-EG") : "نشط"}
                      </td>

                      {/* Expires At */}
                      <td className="p-4 text-slate-600 font-mono text-xs">
                        {item.expiresAt ? (
                          new Date(item.expiresAt).toLocaleDateString("ar-EG")
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[10px]">
                            <Sparkles className="w-3 h-3 text-emerald-600" />
                            <span>دائم (Lifetime)</span>
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setShowExtendModal(item);
                              setExtendForm({ days: 30, reason: "" });
                            }}
                            title="تمديد الاشتراك"
                            className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 rounded-xl text-xs font-bold border border-indigo-200 transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>تمديد</span>
                          </button>

                          <button
                            onClick={() => {
                              setShowStatusModal(item);
                              setStatusForm({ status: item.status, reason: "" });
                            }}
                            title="تعديل الحالة"
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-300 transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>

                          {item.status !== "CANCELLED" && (
                            <button
                              onClick={() => {
                                setShowRevokeModal(item);
                                setRevokeReason("");
                              }}
                              title="سحب الصلاحية"
                              className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 rounded-xl text-xs font-bold border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>سحب</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 6. SERVER PAGINATION CONTROLS */}
        {!loading && enrollments.length > 0 && (
          <div className="p-4 bg-slate-50/90 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold text-slate-600">
            {/* ITEM COUNT SUMMARY & PAGE SIZE */}
            <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
              <span>
                عرض العناصر من{" "}
                <span className="font-mono font-black text-indigo-700">
                  {((pagination.page - 1) * pagination.limit) + 1}
                </span>{" "}
                إلى{" "}
                <span className="font-mono font-black text-indigo-700">
                  {Math.min(pagination.page * pagination.limit, pagination.total)}
                </span>{" "}
                من أصل <span className="font-mono font-black text-indigo-700">{pagination.total}</span> اشتراكاً
              </span>

              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1 shadow-2xs">
                <span className="text-[11px] text-slate-500">لكل صفحة:</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="bg-transparent font-mono font-bold text-slate-800 outline-none cursor-pointer"
                >
                  <option value={12}>12</option>
                  <option value={24}>24</option>
                  <option value={48}>48</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            {/* PAGE NAVIGATION BUTTONS */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(1)}
                disabled={!pagination.hasPrevPage}
                title="الصفحة الأولى"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-mono font-black text-slate-700 cursor-pointer"
              >
                «
              </button>

              <button
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={!pagination.hasPrevPage}
                title="الصفحة السابقة"
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-bold text-slate-700 cursor-pointer flex items-center gap-1"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابق</span>
              </button>

              {/* PAGE NUMBERS */}
              <div className="flex items-center gap-1">
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === pagination.totalPages || Math.abs(p - pagination.page) <= 1)
                  .map((p, idx, arr) => {
                    const prevP = arr[idx - 1];
                    const showEllipsis = prevP && p - prevP > 1;
                    return (
                      <React.Fragment key={p}>
                        {showEllipsis && <span className="px-1 text-slate-400 font-mono">...</span>}
                        <button
                          onClick={() => setPage(p)}
                          className={`w-8 h-8 rounded-xl font-mono text-xs font-black transition-all cursor-pointer ${
                            pagination.page === p
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}
              </div>

              <button
                onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                disabled={!pagination.hasNextPage}
                title="الصفحة التالية"
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-bold text-slate-700 cursor-pointer flex items-center gap-1"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setPage(pagination.totalPages)}
                disabled={!pagination.hasNextPage}
                title="الصفحة الأخيرة"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-mono font-black text-slate-700 cursor-pointer"
              >
                »
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 6. MODAL: GRANT NEW ACCESS - ENHANCED & USER-FRIENDLY */}
      <Portal>
        {showGrantModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-3xl w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 my-auto max-h-[92vh] flex flex-col">
            
            {/* MODAL HEADER */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shadow-2xs">
                  <Plus className="w-5 h-5 font-black" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    منح ترخيص واشتراك جديد للطالب
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    نظام الإضافة السريعة بالبحث المباشر، تحديد مدة الانتهاء وتوثيق السجل الأمني.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {loadingCandidates && (
                  <div className="px-3 py-1.5 bg-indigo-50 text-indigo-700 font-bold text-xs rounded-xl border border-indigo-200/80 flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                    <span className="hidden sm:inline">جاري جلب بيانات القاعدة...</span>
                  </div>
                )}
                
                <button
                  onClick={() => setShowGrantModal(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleGrantSubmit} className="space-y-5 text-xs font-semibold overflow-y-auto flex-1 pr-1">
              
              {/* SECTION 1: STUDENT & COURSE PICKER */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* STUDENT SELECTION CARD */}
                <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/90 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-900 font-extrabold flex items-center gap-1.5">
                      <User className="w-4 h-4 text-indigo-600" />
                      <span>1. الطالب المستفيد <span className="text-rose-500">*</span></span>
                    </label>
                    {selectedStudentObj && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentObj(null);
                          setGrantForm((prev) => ({ ...prev, userId: "" }));
                        }}
                        className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer"
                      >
                        تغيير الطالب
                      </button>
                    )}
                  </div>

                  {selectedStudentObj ? (
                    /* SELECTED STUDENT BADGE */
                    <div className="bg-white p-3 rounded-2xl border border-indigo-200 shadow-2xs flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 font-black flex items-center justify-center shrink-0 border border-indigo-200 text-sm overflow-hidden">
                        {selectedStudentObj.avatar ? (
                          <img src={selectedStudentObj.avatar} alt={selectedStudentObj.name} className="w-full h-full object-cover" />
                        ) : (
                          selectedStudentObj.name.charAt(0)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-black text-slate-900 truncate">{selectedStudentObj.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">{selectedStudentObj.email}</p>
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    </div>
                  ) : (
                    /* STUDENT PICKER SEARCH & LIST */
                    <div className="space-y-2">
                      <div className="relative">
                        <input
                          type="text"
                          value={studentSearchModal}
                          onChange={(e) => setStudentSearchModal(e.target.value)}
                          placeholder="ابحث باسم أو بريد الطالب..."
                          className="w-full pl-8 pr-9 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:border-indigo-500 outline-none"
                        />
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                      </div>

                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1 bg-white p-2 rounded-xl border border-slate-200/80">
                        {CANDIDATE_STUDENTS.filter((s) =>
                          s.name.toLowerCase().includes(studentSearchModal.toLowerCase()) ||
                          s.email.toLowerCase().includes(studentSearchModal.toLowerCase())
                        ).length === 0 ? (
                          <div className="p-3 text-center text-slate-400 text-[11px] font-medium">
                            {loadingCandidates ? "جاري تحميل قائمة الطلاب من قاعدة البيانات..." : "لا يوجد طالب مطابق لهذا البحث في قاعدة البيانات"}
                          </div>
                        ) : (
                          CANDIDATE_STUDENTS.filter((s) =>
                            s.name.toLowerCase().includes(studentSearchModal.toLowerCase()) ||
                            s.email.toLowerCase().includes(studentSearchModal.toLowerCase())
                          ).map((student) => (
                            <button
                              key={student.id}
                              type="button"
                              onClick={() => handleSelectStudent(student)}
                              className="w-full text-right p-2 rounded-xl hover:bg-indigo-50/80 transition-colors flex items-center justify-between gap-2 cursor-pointer group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs shrink-0">
                                  {student.name.charAt(0)}
                                </div>
                                <div className="min-w-0 text-right">
                                  <p className="font-bold text-slate-800 text-[11px] truncate group-hover:text-indigo-900">{student.name}</p>
                                  <p className="text-[10px] text-slate-400 font-mono truncate">{student.email}</p>
                                </div>
                              </div>
                              <span className="text-[10px] text-indigo-600 font-bold shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                اختيار
                              </span>
                            </button>
                          ))
                        )}
                      </div>

                      {/* MANUAL INPUT FALLBACK */}
                      <div className="pt-1">
                        <span className="text-[10px] text-slate-500 font-bold block mb-1">أو أدخل معرف/بريد الطالب يدوياً:</span>
                        <input
                          type="text"
                          required
                          value={grantForm.userId}
                          onChange={(e) => {
                            setGrantForm({ ...grantForm, userId: e.target.value });
                            if (selectedStudentObj) setSelectedStudentObj(null);
                          }}
                          placeholder="student@example.com"
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono text-xs outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* COURSE SELECTION CARD */}
                <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/90 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-900 font-extrabold flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      <span>2. الدورة التدريبية <span className="text-rose-500">*</span></span>
                    </label>
                    {selectedCourseObj && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCourseObj(null);
                          setGrantForm((prev) => ({ ...prev, courseId: "" }));
                        }}
                        className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer"
                      >
                        تغيير الدورة
                      </button>
                    )}
                  </div>

                  {selectedCourseObj ? (
                    /* SELECTED COURSE BADGE */
                    <div className="bg-white p-3 rounded-2xl border border-indigo-200 shadow-2xs flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 font-black flex items-center justify-center shrink-0 border border-indigo-200 text-sm">
                        <BookOpen className="w-5 h-5 text-indigo-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-black text-slate-900 truncate">{selectedCourseObj.title}</p>
                        <p className="text-[11px] text-slate-500 font-mono truncate">{selectedCourseObj.id}</p>
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    </div>
                  ) : (
                    /* COURSE PICKER SEARCH & LIST */
                    <div className="space-y-2">
                      <div className="relative">
                        <input
                          type="text"
                          value={courseSearchModal}
                          onChange={(e) => setCourseSearchModal(e.target.value)}
                          placeholder="ابحث بصفة أو عنوان الدورة..."
                          className="w-full pl-8 pr-9 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:border-indigo-500 outline-none"
                        />
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                      </div>

                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1 bg-white p-2 rounded-xl border border-slate-200/80">
                        {CANDIDATE_COURSES.filter((c) =>
                          c.title.toLowerCase().includes(courseSearchModal.toLowerCase()) ||
                          c.id.toLowerCase().includes(courseSearchModal.toLowerCase())
                        ).length === 0 ? (
                          <div className="p-3 text-center text-slate-400 text-[11px] font-medium">
                            {loadingCandidates ? "جاري تحميل قائمة الدورات من قاعدة البيانات..." : "لا توجد دورة مطابقة لهذا البحث في قاعدة البيانات"}
                          </div>
                        ) : (
                          CANDIDATE_COURSES.filter((c) =>
                            c.title.toLowerCase().includes(courseSearchModal.toLowerCase()) ||
                            c.id.toLowerCase().includes(courseSearchModal.toLowerCase())
                          ).map((course) => (
                            <button
                              key={course.id}
                              type="button"
                              onClick={() => handleSelectCourse(course)}
                              className="w-full text-right p-2 rounded-xl hover:bg-indigo-50/80 transition-colors flex items-center justify-between gap-2 cursor-pointer group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                                <span className="font-bold text-slate-800 text-[11px] truncate group-hover:text-indigo-900">{course.title}</span>
                              </div>
                              <span className="text-[10px] text-indigo-600 font-bold shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                اختيار
                              </span>
                            </button>
                          ))
                        )}
                      </div>

                      {/* MANUAL INPUT FALLBACK */}
                      <div className="pt-1">
                        <span className="text-[10px] text-slate-500 font-bold block mb-1">أو أدخل معرف الدورة يدوياً:</span>
                        <input
                          type="text"
                          required
                          value={grantForm.courseId}
                          onChange={(e) => {
                            setGrantForm({ ...grantForm, courseId: e.target.value });
                            if (selectedCourseObj) setSelectedCourseObj(null);
                          }}
                          placeholder="course_101"
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono text-xs outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION 2: DURATION PRESETS & REALTIME DATE CALCULATION */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-slate-900 font-extrabold flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-indigo-600" />
                    <span>3. مدة ونوع ترخيص الاشتراك</span>
                  </label>
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                    تصفح خيارات المدة
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "WEEK_1", label: "أسبوع (7 أيام)" },
                    { id: "MONTH_1", label: "شهر (30 يوماً)" },
                    { id: "MONTH_3", label: "3 أشهر (90 يوماً)" },
                    { id: "MONTH_6", label: "6 أشهر (180 يوماً)" },
                    { id: "YEAR_1", label: "سنة (365 يوماً)" },
                    { id: "LIFETIME", label: "وصول دائم (Lifetime)" },
                    { id: "CUSTOM", label: "تاريخ مخصص" },
                  ].map((dur) => (
                    <button
                      key={dur.id}
                      type="button"
                      onClick={() => setGrantForm({ ...grantForm, durationType: dur.id as any })}
                      className={`p-2 rounded-xl border text-center font-black text-xs transition-all cursor-pointer ${
                        grantForm.durationType === dur.id
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-xs ring-2 ring-indigo-600/20"
                          : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {dur.label}
                    </button>
                  ))}
                </div>

                {/* CUSTOM DATE FIELD */}
                {grantForm.durationType === "CUSTOM" && (
                  <div className="pt-1 animate-in fade-in">
                    <label className="block text-slate-700 mb-1 font-bold">تحديد تاريخ الانتهاء المخصص:</label>
                    <input
                      type="date"
                      required
                      value={grantForm.expiresAt}
                      onChange={(e) => setGrantForm({ ...grantForm, expiresAt: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 bg-white text-slate-900 focus:border-indigo-500 outline-none font-mono text-xs"
                    />
                  </div>
                )}

                {/* REAL-TIME EXPIRATION PREVIEW BANNER */}
                <div className="bg-indigo-50/90 p-3 rounded-xl border border-indigo-200 text-indigo-950 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div>
                      <span className="font-bold text-slate-600">تاريخ الانتهاء المحسوب: </span>
                      <span className="font-black text-indigo-900">{getCalculatedExpiryPreview().text}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-200/80 text-indigo-900 font-mono font-bold text-[10px]">
                    {getCalculatedExpiryPreview().daysText}
                  </span>
                </div>
              </div>

              {/* SECTION 3: REASON PRESETS & TEXTAREA */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/90 space-y-3">
                <label className="text-slate-900 font-extrabold flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <span>4. سبب منح الصلاحية (لتسجيل التدقيق الأمني) <span className="text-rose-500">*</span></span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">اختر سبباً جاهزاً أو اكتب تفاصيلك</span>
                </label>

                {/* PRESET CHIPS */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {QUICK_REASONS.map((r, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setGrantForm({ ...grantForm, reason: r.text })}
                      className="px-2.5 py-1 bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-900 rounded-lg border border-slate-200 hover:border-indigo-300 text-[11px] font-bold transition-all cursor-pointer"
                    >
                      + {r.label}
                    </button>
                  ))}
                </div>

                <textarea
                  required
                  rows={2}
                  value={grantForm.reason}
                  onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
                  placeholder="مثال: سداد يدوي مؤكد عن طريق تحويل بنكي..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 bg-white text-slate-900 focus:border-indigo-500 outline-none text-xs"
                />
              </div>

              {/* SECTION 4: LIVE GRANT SUMMARY CARD */}
              <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-4 rounded-2xl text-white shadow-md border border-indigo-500/20 space-y-2">
                <div className="flex items-center justify-between text-xs border-b border-white/10 pb-2">
                  <span className="font-extrabold text-teal-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>ملخص تفعيل الترخيص قبل الاعتماد النهائية</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black text-[10px]">
                    حالة فورية: نشط ومصرح (ACTIVE)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                  <div>
                    <span className="text-slate-400 block">الطالب:</span>
                    <p className="font-black truncate text-white">
                      {selectedStudentObj ? selectedStudentObj.name : grantForm.userId || "غير محدد"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block">الدورة:</span>
                    <p className="font-black truncate text-teal-200">
                      {selectedCourseObj ? selectedCourseObj.title : grantForm.courseId || "غير محدد"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block">تاريخ الانتهاء:</span>
                    <p className="font-black text-amber-300 truncate font-mono">
                      {getCalculatedExpiryPreview().text}
                    </p>
                  </div>
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowGrantModal(false)}
                  className="px-4 py-2.5 text-slate-600 hover:bg-slate-100 rounded-2xl font-bold transition-all cursor-pointer"
                >
                  إلغاء
                </button>
                
                <button
                  type="submit"
                  disabled={submittingGrant}
                  className="px-6 py-2.5 bg-gradient-to-r from-teal-500 to-indigo-600 hover:from-teal-600 hover:to-indigo-700 text-white font-black rounded-2xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer"
                >
                  {submittingGrant ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جاري تفعيل الترخيص...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تأكيد وتفعيل الترخيص فوراً</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
        )}
      </Portal>

      {/* 7. MODAL: EXTEND SUBSCRIPTION */}
      <Portal>
        {showExtendModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-indigo-950 font-black">
                  <Calendar className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-lg">تمديد فترة الاشتراك</h3>
                </div>
                <button
                  onClick={() => setShowExtendModal(null)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleExtendSubmit} className="space-y-4 text-xs font-semibold">
                <div className="bg-indigo-50/70 p-3.5 rounded-2xl border border-indigo-100 space-y-1">
                  <p className="font-black text-slate-900">{showExtendModal.user?.name || showExtendModal.userId}</p>
                  <p className="text-[11px] text-indigo-700 font-bold">{showExtendModal.course?.title || showExtendModal.courseId}</p>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1.5 font-bold">
                    عدد أيام التمديد الإضافية <span className="text-rose-500">*</span>
                  </label>
                  
                  {/* PRESET DAYS BUTTONS */}
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    {[7, 14, 30, 60].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setExtendForm({ ...extendForm, days: d })}
                        className={`py-2 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                          extendForm.days === d
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        +{d} يوم
                      </button>
                    ))}
                  </div>

                  <input
                    type="number"
                    min={1}
                    required
                    value={extendForm.days}
                    onChange={(e) => setExtendForm({ ...extendForm, days: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-indigo-500 outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-bold">
                    سبب التمديد (مطلوب لتوثيق الأمان) <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={extendForm.reason}
                    onChange={(e) => setExtendForm({ ...extendForm, reason: e.target.value })}
                    placeholder="سبب تمديد فترة الوصول للطالب..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowExtendModal(null)}
                    className="px-4 py-2.5 text-slate-600 hover:bg-slate-100 rounded-2xl font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submittingExtend}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {submittingExtend && <RefreshCw className="w-4 h-4 animate-spin" />}
                    <span>تأكيد التمديد</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* 8. MODAL: UPDATE STATUS */}
      <Portal>
        {showStatusModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-indigo-950 font-black">
                  <RefreshCw className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-lg">تعديل حالة ترخيص الاشتراك</h3>
                </div>
                <button
                  onClick={() => setShowStatusModal(null)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleStatusSubmit} className="space-y-4 text-xs font-semibold">
                <div className="bg-indigo-50/70 p-3.5 rounded-2xl border border-indigo-100 space-y-1">
                  <p className="font-black text-slate-900">{showStatusModal.user?.name || showStatusModal.userId}</p>
                  <p className="text-[11px] text-indigo-700 font-bold">{showStatusModal.course?.title || showStatusModal.courseId}</p>
                </div>

                <div>
                  <label className="block text-slate-700 mb-2 font-bold">اختيار الحالة الجديدة</label>
                  <div className="space-y-2">
                    {[
                      { id: "ACTIVE", label: "ACTIVE - نشط ومصرح بالدخول الكامل" },
                      { id: "GRACE_PERIOD", label: "GRACE_PERIOD - فترة سماح مؤقتة" },
                      { id: "PENDING_PAYMENT", label: "PENDING_PAYMENT - بانتظار توثيق الدفع" },
                      { id: "EXPIRED", label: "EXPIRED - منتهي الصلاحية" },
                      { id: "SUSPENDED", label: "SUSPENDED - موقوف مؤقتاً لأسباب إدارية" },
                      { id: "CANCELLED", label: "CANCELLED - ملغى / مسحوب بالكامل" },
                    ].map((s) => (
                      <label
                        key={s.id}
                        className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                          statusForm.status === s.id
                            ? "bg-indigo-50/80 border-indigo-400 text-indigo-900 font-black"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <input
                          type="radio"
                          name="statusRadio"
                          value={s.id}
                          checked={statusForm.status === s.id}
                          onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value as SubscriptionStatus })}
                          className="text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{s.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-bold">
                    سبب التعديل (مطلوب لتدقيق الأمان) <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={statusForm.reason}
                    onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })}
                    placeholder="سبب تغيير حالة الاشتراك..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowStatusModal(null)}
                    className="px-4 py-2.5 text-slate-600 hover:bg-slate-100 rounded-2xl font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submittingStatus}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {submittingStatus && <RefreshCw className="w-4 h-4 animate-spin" />}
                    <span>حفظ الحالة الجديدة</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* 9. MODAL: REVOKE CONFIRMATION */}
      <Portal>
        {showRevokeModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-rose-700 font-black">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  <h3 className="text-lg">سحب وتجميد صلاحية الاشتراك</h3>
                </div>
                <button
                  onClick={() => setShowRevokeModal(null)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmRevoke} className="space-y-4 text-xs font-semibold">
                <div className="bg-rose-50/80 p-3.5 rounded-2xl border border-rose-200 text-rose-950 space-y-1">
                  <p className="font-black">{showRevokeModal.user?.name || showRevokeModal.userId}</p>
                  <p className="text-[11px] font-bold text-rose-800">{showRevokeModal.course?.title || showRevokeModal.courseId}</p>
                  <p className="text-[10px] text-rose-600 mt-2">
                    تنبيه: سيتم حظر دخول الطالب لهذه الدورة فوراً وتسجيل القرار في أرشيف الأمان.
                  </p>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-bold">
                    سبب سحب الصلاحية وتجميد الوصول <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    placeholder="أدخل السبب بالتفصيل (مثل: إلغاء الاشتراك من الطالب / مخالفة شروط الاستخدام)..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-rose-500 outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowRevokeModal(null)}
                    className="px-4 py-2.5 text-slate-600 hover:bg-slate-100 rounded-2xl font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submittingRevoke}
                    className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-2xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {submittingRevoke && <RefreshCw className="w-4 h-4 animate-spin" />}
                    <span>تأكيد سحب الصلاحية</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* 10. MODAL: AUDIT LOGS DRAWER */}
      <Portal>
        {showAuditModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-4xl w-full p-6 border border-slate-200 shadow-2xl space-y-4 max-h-[85vh] flex flex-col animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-2 text-indigo-950 font-black">
                  <History className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-lg">سجلات التدقيق الأمني لاستحقاقات الطلاب</h3>
                </div>
                <button
                  onClick={() => setShowAuditModal(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* AUDIT SEARCH */}
              <div className="shrink-0 relative">
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="تصفية السجلات باسم الأدمن، نوع إجراء الأمان، أو التفاصيل..."
                  className="w-full pl-8 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                />
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-2.5" />
              </div>

              {/* AUDIT LOGS LIST */}
              <div className="overflow-y-auto flex-1 text-xs space-y-3 pr-1">
                {loadingAudit ? (
                  <div className="p-12 text-center text-slate-500 font-bold space-y-2">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600" />
                    <p>جاري تحميل وتدقيق سجلات الأمان والتراخيص...</p>
                  </div>
                ) : filteredAuditLogs.length === 0 ? (
                  <div className="p-12 text-center text-slate-500 font-bold">لا توجد عمليات تدقيق مسجلة مطابقة للبحث.</div>
                ) : (
                  filteredAuditLogs.map((log) => {
                    let detailsObj: any = {};
                    try {
                      detailsObj = JSON.parse(log.details);
                    } catch {
                      detailsObj = { raw: log.details };
                    }

                    return (
                      <div
                        key={log.id}
                        className="bg-slate-50/90 p-4 rounded-2xl border border-slate-200/80 space-y-2 hover:bg-slate-100/60 transition-all"
                      >
                        <div className="flex items-center justify-between font-bold flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200 text-[10px] font-black">
                              {log.action}
                            </span>
                            <span className="text-slate-800 font-bold text-xs">
                              الأدمن: {log.user?.name || log.userId}
                            </span>
                          </div>
                          <span className="text-slate-400 font-mono text-[11px]">
                            {new Date(log.createdAt).toLocaleString("ar-EG")}
                          </span>
                        </div>

                        {detailsObj.reason && (
                          <p className="text-slate-700 font-medium text-xs bg-white p-2 rounded-xl border border-slate-200/60">
                            <strong className="text-indigo-900">السبب المدون:</strong> {detailsObj.reason}
                          </p>
                        )}

                        <div className="text-[10px] text-slate-500 font-mono flex items-center gap-4 pt-1 flex-wrap">
                          <span>IP: {log.ipAddress || "Direct Call"}</span>
                          {detailsObj.targetUserId && <span>Target User: {detailsObj.targetUserId}</span>}
                          {detailsObj.courseId && <span>Course ID: {detailsObj.courseId}</span>}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </Portal>
    </div>
  );
};
