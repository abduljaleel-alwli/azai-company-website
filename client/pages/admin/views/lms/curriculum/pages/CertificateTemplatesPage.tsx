import React, { useState, useEffect, useRef } from "react";
import {
  Award,
  Plus,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Eye,
  Trash2,
  RefreshCw,
  ExternalLink,
  Ban,
  Printer,
  Calendar,
  User,
  BookOpen,
  FileText,
  Sliders,
  Send,
  Search,
  Check,
  Sparkles,
  Copy,
  FileCheck,
  SlidersHorizontal,
  X,
  Filter,
  Layers,
  Star,
  Zap,
  Image as ImageIcon,
  BadgeCheck,
  Palette,
  AlignRight,
  Share2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  UserCheck,
  Layers2,
  ArrowRight,
  ChevronDown,
  ArrowLeft,
} from "lucide-react";
import { CertificateTemplate, IssuedCertificate, Course } from "../curriculum.types";
import { fetchApi } from "@client/services/api";
import Portal from "../../../../../../components/Portal";
import { FONT_OPTIONS } from "../../../../../../components/ProfessionalCertificate";
import CertificateViewer from "../../../../../../components/lms/CertificateViewer";
import {
  fetchCertificates,
  createCertificate,
  updateCertificate,
  deleteCertificate,
  fetchIssuedCertificates,
  issueCertificateAdmin,
  revokeCertificateAdmin,
  fetchUsersForSelection,
  UserOption,
  fetchCourses,
  PaginationMeta,
} from "../curriculum.service";

interface PaginationBarProps {
  pagination: PaginationMeta;
  onPageChange: (newPage: number) => void;
  onLimitChange: (newLimit: number) => void;
}

const PaginationBar: React.FC<PaginationBarProps> = ({ pagination, onPageChange, onLimitChange }) => {
  if (pagination.totalItems === 0) return null;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
      <div className="flex items-center gap-3">
        <span>عرض النتائج:</span>
        <select
          value={pagination.limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value={10}>10 لكل صفحة</option>
          <option value={25}>25 لكل صفحة</option>
          <option value={50}>50 لكل صفحة</option>
          <option value={100}>100 لكل صفحة</option>
        </select>
        <span>
          إجمالي العناصر: <strong className="text-slate-900 dark:text-white font-bold">{pagination.totalItems}</strong>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          disabled={!pagination.hasPrevPage}
          onClick={() => onPageChange(pagination.currentPage - 1)}
          className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>السابق</span>
        </button>

        <div className="px-3.5 py-1.5 font-extrabold text-slate-800 dark:text-slate-200 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl border border-emerald-200 dark:border-emerald-800/60">
          صفحة {pagination.currentPage} من {pagination.totalPages}
        </div>

        <button
          disabled={!pagination.hasNextPage}
          onClick={() => onPageChange(pagination.currentPage + 1)}
          className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-300 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <span>التالي</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const CertificateTemplatesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"templates" | "issued" | "manual">("templates");
  const [certs, setCerts] = useState<CertificateTemplate[]>([]);
  const [issuedCerts, setIssuedCerts] = useState<IssuedCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filters State
  const [templateSearch, setTemplateSearch] = useState("");
  const [issuedSearch, setIssuedSearch] = useState("");
  const [issuedStatusFilter, setIssuedStatusFilter] = useState<"ALL" | "VALID" | "REVOKED">("ALL");
  const [issuedSourceFilter, setIssuedSourceFilter] = useState<"ALL" | "SYSTEM_AUTO" | "MANUAL">("ALL");

  // Server-Side Pagination States
  const [tplPage, setTplPage] = useState(1);
  const [tplLimit, setTplLimit] = useState(10);
  const [tplPagination, setTplPagination] = useState<PaginationMeta>({
    totalItems: 0,
    totalPages: 1,
    currentPage: 1,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: null,
    prevPage: null,
  });

  const [issuedPage, setIssuedPage] = useState(1);
  const [issuedLimit, setIssuedLimit] = useState(10);
  const [issuedPagination, setIssuedPagination] = useState<PaginationMeta>({
    totalItems: 0,
    totalPages: 1,
    currentPage: 1,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: null,
    prevPage: null,
  });
  const [issuedStats, setIssuedStats] = useState({
    totalItems: 0,
    validCount: 0,
    revokedCount: 0,
    autoCount: 0,
    manualCount: 0,
  });

  // Template Modal State
  const [showModal, setShowModal] = useState(false);
  const [studioTab, setStudioTab] = useState<"basic" | "texts" | "layout" | "logos_signatures" | "options">("basic");
  const [editingTemplate, setEditingTemplate] = useState<CertificateTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<CertificateTemplate | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Single Certificate Viewer Modal State
  const [viewCertificateModal, setViewCertificateModal] = useState<IssuedCertificate | null>(null);

  // Form State for Template Creation / Editing
  const [form, setForm] = useState({
    name: "",
    description: "",
    bgImageUrl: "",
    siteLogoUrl: "",
    showFrameWithBg: false,
    layoutStyle: "institutional_dual",
    accentColor: "#d97706",
    secondaryColor: "#0f172a",
    fontFamily: "Amiri, serif",
    signatureName: "أ.د. عبدالله الشهري",
    signatureTitle: "مدير اعتماد المنصة والأكاديمية",
    signatureImageUrl: "",
    signature2Name: "",
    signature2Title: "كبير المدربين والمعلمين",
    signature2ImageUrl: "",
    accreditationLogoUrl: "",
    accreditationTitle: "الأكاديمية الوطنية للتعليم المعتمد",
    certificateTitle: "شهادة إتمام وتأهيل معتمدة",
    subHeading: "تشهد إدارة الأكاديمية والجهة المعنية بالتأهيل الأكاديمي بأن المتدرب/ـة:",
    courseCompletionPrefix: "قد أتم/ت بنجاح كامل ومتطلبات التقييم النهائي للدورة التدريبية المعتمدة:",
    isDefault: false,
    borderStyle: "gold_classic",
    sealStyle: "gold_seal",
    watermarkStyle: "guilloche",
    showGrade: true,
    showQrCode: true,
    showSerialNumber: true,
    showVerificationBadge: true,
  });

  // Manual Issuance Picker State
  const [usersList, setUsersList] = useState<UserOption[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserOption | null>(null);

  const [coursesList, setCoursesList] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [courseSearch, setCourseSearch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const [manualIssue, setManualIssue] = useState({
    userId: "",
    courseId: "",
    templateId: "",
    gradeOrScore: 100,
    completionDate: new Date().toISOString().slice(0, 10),
    customStudentName: "",
  });
  const [manualInputMode, setManualInputMode] = useState<"picker" | "raw">("picker");
  const [manualWizardStep, setManualWizardStep] = useState<1 | 2 | 3>(1);
  const [issuedSuccessResult, setIssuedSuccessResult] = useState<IssuedCertificate | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [issuing, setIssuing] = useState(false);

  // Revoke Modal State
  const [revokeModalCert, setRevokeModalCert] = useState<IssuedCertificate | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revoking, setRevoking] = useState(false);

  // Delete Template Modal State
  const [deleteModalTemplate, setDeleteModalTemplate] = useState<CertificateTemplate | null>(null);
  const [deleteTargetTemplateId, setDeleteTargetTemplateId] = useState<string>("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (activeTab === "manual") {
      loadManualPickersData();
    }
  }, [activeTab]);

  const loadManualPickersData = async () => {
    try {
      setLoadingUsers(true);
      setLoadingCourses(true);
      const [usersData, coursesData] = await Promise.all([
        fetchUsersForSelection(""),
        fetchCourses(),
      ]);
      setUsersList(usersData);
      setCoursesList(coursesData.courses || (Array.isArray(coursesData) ? coursesData : []));
    } catch (err) {
      console.error("Error loading picker data:", err);
    } finally {
      setLoadingUsers(false);
      setLoadingCourses(false);
    }
  };

  // Debounce references to prevent duplicate API requests while typing
  const tplSearchTimer = useRef<NodeJS.Timeout | null>(null);
  const issuedSearchTimer = useRef<NodeJS.Timeout | null>(null);
  const userSearchTimer = useRef<NodeJS.Timeout | null>(null);
  const courseSearchTimer = useRef<NodeJS.Timeout | null>(null);

  const handleUserSearchChange = (query: string) => {
    setUserSearch(query);
    if (userSearchTimer.current) clearTimeout(userSearchTimer.current);
    userSearchTimer.current = setTimeout(async () => {
      setLoadingUsers(true);
      try {
        const results = await fetchUsersForSelection(query);
        setUsersList(results);
      } catch (e) {
        console.error("Search users failed:", e);
      } finally {
        setLoadingUsers(false);
      }
    }, 350);
  };

  const handleCourseSearchChange = (query: string) => {
    setCourseSearch(query);
    if (courseSearchTimer.current) clearTimeout(courseSearchTimer.current);
    courseSearchTimer.current = setTimeout(async () => {
      setLoadingCourses(true);
      try {
        const results = await fetchCourses(query);
        setCoursesList(results.courses || (Array.isArray(results) ? results : []));
      } catch (e) {
        console.error("Search courses failed:", e);
      } finally {
        setLoadingCourses(false);
      }
    }, 350);
  };

  const loadTemplates = async (page = tplPage, limit = tplLimit, search = templateSearch) => {
    try {
      setLoading(true);
      const res = await fetchCertificates({
        page,
        limit,
        search,
      });
      setCerts(res.templates || []);
      if (res.pagination) setTplPagination(res.pagination);
    } catch (err) {
      setMsg({ type: "error", text: "فشل تحميل قوالب الشهادات" });
    } finally {
      setLoading(false);
    }
  };

  const loadIssuedCerts = async (
    page = issuedPage,
    limit = issuedLimit,
    search = issuedSearch,
    status = issuedStatusFilter,
    issuedBy = issuedSourceFilter
  ) => {
    try {
      setLoading(true);
      const res = await fetchIssuedCertificates({
        page,
        limit,
        search,
        status,
        issuedBy,
      });
      setIssuedCerts(res.certificates || []);
      if (res.pagination) setIssuedPagination(res.pagination);
      if (res.stats) setIssuedStats(res.stats);
    } catch (err) {
      setMsg({ type: "error", text: "فشل تحميل الشهادات الصادرة" });
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    await Promise.all([
      loadTemplates(tplPage, tplLimit, templateSearch),
      loadIssuedCerts(issuedPage, issuedLimit, issuedSearch, issuedStatusFilter, issuedSourceFilter),
    ]);
  };

  // Search, Filter, and Pagination Change Handlers
  const handleTemplateSearchChange = (q: string) => {
    setTemplateSearch(q);
    setTplPage(1);
    if (tplSearchTimer.current) clearTimeout(tplSearchTimer.current);
    tplSearchTimer.current = setTimeout(() => {
      loadTemplates(1, tplLimit, q);
    }, 350);
  };

  const handleTplPageChange = (newPage: number) => {
    setTplPage(newPage);
    loadTemplates(newPage, tplLimit, templateSearch);
  };

  const handleTplLimitChange = (newLimit: number) => {
    setTplLimit(newLimit);
    setTplPage(1);
    loadTemplates(1, newLimit, templateSearch);
  };

  const handleIssuedSearchChange = (q: string) => {
    setIssuedSearch(q);
    setIssuedPage(1);
    if (issuedSearchTimer.current) clearTimeout(issuedSearchTimer.current);
    issuedSearchTimer.current = setTimeout(() => {
      loadIssuedCerts(1, issuedLimit, q, issuedStatusFilter, issuedSourceFilter);
    }, 350);
  };

  const handleIssuedStatusChange = (status: "ALL" | "VALID" | "REVOKED") => {
    setIssuedStatusFilter(status);
    setIssuedPage(1);
    loadIssuedCerts(1, issuedLimit, issuedSearch, status, issuedSourceFilter);
  };

  const handleIssuedSourceChange = (source: "ALL" | "SYSTEM_AUTO" | "MANUAL") => {
    setIssuedSourceFilter(source);
    setIssuedPage(1);
    loadIssuedCerts(1, issuedLimit, issuedSearch, issuedStatusFilter, source);
  };

  const handleIssuedPageChange = (newPage: number) => {
    setIssuedPage(newPage);
    loadIssuedCerts(newPage, issuedLimit, issuedSearch, issuedStatusFilter, issuedSourceFilter);
  };

  const handleIssuedLimitChange = (newLimit: number) => {
    setIssuedLimit(newLimit);
    setIssuedPage(1);
    loadIssuedCerts(1, newLimit, issuedSearch, issuedStatusFilter, issuedSourceFilter);
  };

  const uploadFileToService = async (file: File): Promise<string> => {
    try {
      setUploadingImage(true);
      const formData = new FormData();
      formData.append("file", file);
      const data = await fetchApi("/admin/upload", {
        method: "POST",
        _skipCache: true,
        body: formData,
      });
      if (data?.url) return data.url;
    } catch (err) {
      console.warn("Upload service failed, falling back to base64:", err);
    } finally {
      setUploadingImage(false);
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleOpenModal = (template?: CertificateTemplate) => {
    setStudioTab("basic");
    if (template) {
      setEditingTemplate(template);
      let cfg: any = {};
      if (template.layoutConfigJson) {
        try {
          cfg = JSON.parse(template.layoutConfigJson);
        } catch (e) {
          console.warn("Invalid config:", e);
        }
      }

      setForm({
        name: template.name || "",
        description: template.description || "",
        bgImageUrl: template.bgImageUrl || "",
        siteLogoUrl: cfg.siteLogoUrl || "",
        showFrameWithBg: cfg.showFrameWithBg === true,
        layoutStyle: cfg.layoutStyle || "institutional_dual",
        accentColor: template.accentColor || "#d97706",
        secondaryColor: template.secondaryColor || "#0f172a",
        fontFamily: template.fontFamily || "Amiri, serif",
        signatureName: template.signatureName || "أ.د. عبدالله الشهري",
        signatureTitle: template.signatureTitle || "مدير اعتماد المنصة والأكاديمية",
        signatureImageUrl: template.signatureImageUrl || "",
        signature2Name: cfg.signature2Name || "",
        signature2Title: cfg.signature2Title || "كبير المدربين والمعلمين",
        signature2ImageUrl: cfg.signature2ImageUrl || "",
        accreditationLogoUrl: template.accreditationLogoUrl || "",
        accreditationTitle: template.accreditationTitle || "الأكاديمية الوطنية للتعليم المعتمد",
        certificateTitle: cfg.certificateTitle || "شهادة إتمام وتأهيل معتمدة",
        subHeading: cfg.subHeading || "تشهد إدارة الأكاديمية والجهة المعنية بالتأهيل الأكاديمي بأن المتدرب/ـة:",
        courseCompletionPrefix: cfg.courseCompletionPrefix || "قد أتم/ت بنجاح كامل ومتطلبات التقييم النهائي للدورة التدريبية المعتمدة:",
        isDefault: template.isDefault || false,
        borderStyle: cfg.borderStyle || (template.bgImageUrl && !cfg.showFrameWithBg ? "custom" : "gold_classic"),
        sealStyle: cfg.sealStyle || "gold_seal",
        watermarkStyle: cfg.watermarkStyle || "guilloche",
        showGrade: cfg.showGrade !== false,
        showQrCode: cfg.showQrCode !== false,
        showSerialNumber: cfg.showSerialNumber !== false,
        showVerificationBadge: cfg.showVerificationBadge !== false,
      });
    } else {
      setEditingTemplate(null);
      setForm({
        name: "",
        description: "",
        bgImageUrl: "",
        siteLogoUrl: "",
        showFrameWithBg: false,
        layoutStyle: "institutional_dual",
        accentColor: "#d97706",
        secondaryColor: "#0f172a",
        fontFamily: "Amiri, serif",
        signatureName: "أ.د. عبدالله الشهري",
        signatureTitle: "مدير اعتماد المنصة والأكاديمية",
        signatureImageUrl: "",
        signature2Name: "",
        signature2Title: "كبير المدربين والمعلمين",
        signature2ImageUrl: "",
        accreditationLogoUrl: "",
        accreditationTitle: "الأكاديمية الوطنية للتعليم المعتمد",
        certificateTitle: "شهادة إتمام وتأهيل معتمدة",
        subHeading: "تشهد إدارة الأكاديمية والجهة المعنية بالتأهيل الأكاديمي بأن المتدرب/ـة:",
        courseCompletionPrefix: "قد أتم/ت بنجاح كامل ومتطلبات التقييم النهائي للدورة التدريبية المعتمدة:",
        isDefault: certs.length === 0,
        borderStyle: "gold_classic",
        sealStyle: "gold_seal",
        watermarkStyle: "guilloche",
        showGrade: true,
        showQrCode: true,
        showSerialNumber: true,
        showVerificationBadge: true,
      });
    }
    setShowModal(true);
  };

  const handleSubmitTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setMsg(null);
      const layoutConfigJson = JSON.stringify({
        borderStyle: form.borderStyle,
        sealStyle: form.sealStyle,
        watermarkStyle: form.watermarkStyle,
        layoutStyle: form.layoutStyle,
        certificateTitle: form.certificateTitle,
        subHeading: form.subHeading,
        courseCompletionPrefix: form.courseCompletionPrefix,
        signature2Name: form.signature2Name,
        signature2Title: form.signature2Title,
        signature2ImageUrl: form.signature2ImageUrl,
        siteLogoUrl: form.siteLogoUrl || null,
        showFrameWithBg: form.showFrameWithBg,
        showGrade: form.showGrade,
        showQrCode: form.showQrCode,
        showSerialNumber: form.showSerialNumber,
        showVerificationBadge: form.showVerificationBadge,
      });

      const payload = {
        name: form.name,
        description: form.description,
        bgImageUrl: form.bgImageUrl || null,
        accentColor: form.accentColor,
        secondaryColor: form.secondaryColor,
        fontFamily: form.fontFamily,
        signatureName: form.signatureName,
        signatureTitle: form.signatureTitle,
        signatureImageUrl: form.signatureImageUrl || null,
        accreditationLogoUrl: form.accreditationLogoUrl || null,
        accreditationTitle: form.accreditationTitle,
        isDefault: form.isDefault,
        layoutConfigJson,
      };

      if (editingTemplate) {
        await updateCertificate(editingTemplate.id, payload);
        setMsg({ type: "success", text: "تم تحديث قالب الشهادة بنجاح ✨" });
      } else {
        await createCertificate(payload);
        setMsg({ type: "success", text: "تم إنشاء قالب شهادة جديد بنجاح ✨" });
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل حفظ القالب" });
    }
  };

  const handleQuickSetDefault = async (cert: CertificateTemplate) => {
    if (cert.isDefault) return;
    try {
      setMsg(null);
      await updateCertificate(cert.id, { isDefault: true });
      setMsg({ type: "success", text: `تم تعيين "${cert.name}" كقالب افتراضي للمنصة بنجاح ✨` });
      loadData();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل تعيين القالب كافتراضي" });
    }
  };

  const openDeleteModal = (cert: CertificateTemplate) => {
    setDeleteModalTemplate(cert);
    const otherTemplates = certs.filter((c) => c.id !== cert.id);
    const defaultOther = otherTemplates.find((c) => c.isDefault) || otherTemplates[0];
    setDeleteTargetTemplateId(defaultOther ? defaultOther.id : "");
  };

  const handleConfirmDeleteTemplate = async () => {
    if (!deleteModalTemplate) return;
    try {
      setDeleting(true);
      setMsg(null);
      await deleteCertificate(deleteModalTemplate.id, deleteTargetTemplateId);
      setMsg({ type: "success", text: "تم حذف قالب الشهادة ونقل جميع الشهادات والدورات المرتبطة بنجاح ✨" });
      setDeleteModalTemplate(null);
      loadData();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل حذف القالب" });
    } finally {
      setDeleting(false);
    }
  };

  const handleManualIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUserId = selectedUser ? selectedUser.id : manualIssue.userId.trim();
    const targetCourseId = selectedCourse ? selectedCourse.id : manualIssue.courseId.trim();

    if (!targetUserId || !targetCourseId) {
      setMsg({ type: "error", text: "يرجى تحديد الطالب والدورة التدريبية قبل التوثيق والبدء بالإصدار." });
      return;
    }

    try {
      setIssuing(true);
      setMsg(null);
      const created = await issueCertificateAdmin({
        userId: targetUserId,
        courseId: targetCourseId,
        templateId: manualIssue.templateId || undefined,
        gradeOrScore: Number(manualIssue.gradeOrScore) || 100,
        studentName: manualIssue.customStudentName || selectedUser?.name || undefined,
        completionDate: manualIssue.completionDate || undefined,
      });
      setIssuedSuccessResult(created);
      setMsg({ type: "success", text: `تم توثيق وإصدار الشهادة بنجاح! الرقم المرجعي: ${created.serialNumber} ✨` });
      loadData();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل إصدار الشهادة" });
    } finally {
      setIssuing(false);
    }
  };

  const handleCopyVerificationLink = (serialNumber: string) => {
    const url = `${window.location.origin}/verify-certificate/${serialNumber}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const resetManualForm = () => {
    setSelectedUser(null);
    setSelectedCourse(null);
    setUserSearch("");
    setCourseSearch("");
    setManualIssue({
      userId: "",
      courseId: "",
      templateId: "",
      gradeOrScore: 100,
      completionDate: new Date().toISOString().slice(0, 10),
      customStudentName: "",
    });
    setIssuedSuccessResult(null);
    setManualWizardStep(1);
  };

  const handleRevokeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeModalCert || !revokeReason.trim()) return;

    try {
      setRevoking(true);
      await revokeCertificateAdmin(revokeModalCert.id, revokeReason.trim());
      setMsg({ type: "success", text: "تم إلغاء اعتماد الشهادة وحظر سريانها الموثق" });
      setRevokeModalCert(null);
      setRevokeReason("");
      loadData();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل إلغاء اعتماد الشهادة" });
    } finally {
      setRevoking(false);
    }
  };

  // Filtered lists & KPI counts
  const defaultTemplate = certs.find((c) => c.isDefault) || certs[0];
  const totalIssuedCount = issuedStats.totalItems;
  const validIssuedCount = issuedStats.validCount;
  const revokedIssuedCount = issuedStats.revokedCount;
  const autoIssuedCount = issuedStats.autoCount;
  const manualIssuedCount = issuedStats.manualCount;

  return (
    <div className="space-y-6 dir-rtl font-sans text-right" id="certificate-templates-page">
      {/* =========================================================================
          1. EXECUTIVE HERO HEADER & METRIC KPI DASHBOARD
         ========================================================================= */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white border border-emerald-900/40 shadow-xl relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>مركز التحكم الفائق بالاعتماد الأكاديمي والشهادات (Super Admin LMS)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              قوالب الشهادات والسجل الرقمي الصادر
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              إدارة تصميم قوالب الشهادات المعتمدة، استعراض السجل الرقمي المشفر للشهادات الصادرة، وتوثيق وإصدار الشهادات اليدوية للطلاب بكل سهولة وسرعة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => loadData()}
              disabled={loading}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-2xl border border-white/15 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
              title="تحديث بيانات الشهادات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-400" : ""}`} />
              <span className="hidden sm:inline">تحديث</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("manual");
                resetManualForm();
              }}
              className="px-4.5 py-2.5 bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm rounded-2xl border border-white/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4 text-emerald-300" />
              <span>إصدار شهادة يدوية</span>
            </button>

            <button
              onClick={() => handleOpenModal()}
              className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs sm:text-sm rounded-2xl shadow-lg hover:shadow-emerald-500/25 transition-all flex items-center gap-2 hover:scale-[1.02] cursor-pointer"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>إنشاء قالب جديد</span>
            </button>
          </div>
        </div>

        {/* METRICS & KPI COUNTERS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-8 pt-6 border-t border-white/10 relative z-10">
          <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
              <span>قوالب الشهادات</span>
              <Award className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-white">{tplPagination.totalItems}</div>
            <p className="text-[10px] text-emerald-300 font-medium">قوالب مصممة ومعتمدة</p>
          </div>

          <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
              <span>القالب الافتراضي</span>
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
            </div>
            <div className="text-sm sm:text-base font-extrabold text-white truncate">
              {defaultTemplate ? defaultTemplate.name : "لا يوجد"}
            </div>
            <p className="text-[10px] text-amber-300 font-medium">مطبق تلقائياً على كافة المساقات</p>
          </div>

          <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
              <span>الشهادات الصادرة</span>
              <FileCheck className="w-4 h-4 text-teal-400" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-white">{totalIssuedCount}</div>
            <p className="text-[10px] text-teal-300 font-medium">
              {autoIssuedCount} آلي | {manualIssuedCount} يدوي
            </p>
          </div>

          <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs font-semibold">
              <span>سارية وموثقة</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-400">{validIssuedCount}</div>
            <p className="text-[10px] text-slate-300 font-medium">
              {revokedIssuedCount > 0 ? `${revokedIssuedCount} شهادة ملغاة` : "جميع الشهادات سارية"}
            </p>
          </div>
        </div>

        {/* NAVIGATION SEGMENTED TABS */}
        <div className="flex flex-wrap items-center gap-2 mt-6 pt-4 border-t border-white/10">
          <button
            onClick={() => setActiveTab("templates")}
            className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2.5 cursor-pointer ${
              activeTab === "templates"
                ? "bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400/40"
                : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Award className="w-4 h-4" />
            <span>قوالب الشهادات</span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-mono font-black">
              {tplPagination.totalItems}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("issued")}
            className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2.5 cursor-pointer ${
              activeTab === "issued"
                ? "bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400/40"
                : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>السجل الرقمي للشهادات الصادرة</span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-mono font-black">
              {issuedStats.totalItems}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("manual")}
            className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2.5 cursor-pointer ${
              activeTab === "manual"
                ? "bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400/40"
                : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Send className="w-4 h-4" />
            <span>إصدار شهادة يدوية للطالب</span>
          </button>
        </div>
      </div>

      {/* GLOBAL NOTIFICATION BANNER */}
      {msg && (
        <div
          className={`p-4 rounded-2xl text-xs sm:text-sm flex items-center justify-between border shadow-xs transition-all ${
            msg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            {msg.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="font-bold">{msg.text}</span>
          </div>
          <button
            onClick={() => setMsg(null)}
            className="p-1 hover:bg-black/5 rounded-lg text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          SECTION 1: "قوالب الشهادات" (CERTIFICATE TEMPLATES GALLERY)
         ========================================================================= */}
      {activeTab === "templates" && (
        <div className="space-y-6">
          {/* CONTROL SEARCH BAR */}
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
              <input
                type="text"
                value={templateSearch}
                onChange={(e) => handleTemplateSearchChange(e.target.value)}
                placeholder="ابحث باسم القالب أو الجهة المعتمِدة..."
                className="w-full text-xs pr-10 pl-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              {templateSearch && (
                <button
                  onClick={() => handleTemplateSearchChange("")}
                  className="absolute left-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 font-semibold justify-between sm:justify-end">
              <span>عرض <strong>{certs.length}</strong> من إجمالي <strong>{tplPagination.totalItems}</strong> قالب</span>
              <button
                onClick={() => handleOpenModal()}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة قالب</span>
              </button>
            </div>
          </div>

          {/* TEMPLATES CARDS GRID */}
          {loading ? (
            <div className="p-12 text-center text-slate-500 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 bg-white rounded-3xl border border-slate-200">
              <RefreshCw className="w-5 h-5 animate-spin text-emerald-600" />
              <span>جاري تحميل مستودع قوالب الشهادات...</span>
            </div>
          ) : certs.length === 0 ? (
            <div className="bg-white p-12 sm:p-16 rounded-3xl border border-slate-200 text-center space-y-4 shadow-xs max-w-xl mx-auto">
              <div className="w-16 h-16 bg-slate-100 rounded-3xl mx-auto flex items-center justify-center text-slate-400 border border-slate-200">
                <Award className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">لا توجد قوالب شهادات مطابقة</h3>
                <p className="text-xs text-slate-500">
                  {templateSearch ? "جرّب تغيير عبارة البحث" : "ابدأ بإضافة أول قالب شهادة معتمد للمنصة"}
                </p>
              </div>
              <button
                onClick={() => handleOpenModal()}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl inline-flex items-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إنشاء قالب جديد</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {certs.map((cert) => {
                const fontLabel = FONT_OPTIONS.find((f) => f.id === cert.fontFamily)?.label || cert.fontFamily || "الخط الأميري";
                return (
                  <div
                    key={cert.id}
                    className="bg-white rounded-3xl border border-slate-200 shadow-xs hover:shadow-xl transition-all duration-200 relative overflow-hidden flex flex-col justify-between group"
                  >
                    {/* Top Accent Bar */}
                    <div
                      className="h-3 w-full transition-all"
                      style={{ backgroundColor: cert.accentColor || "#10b981" }}
                    />

                    <div className="p-5 sm:p-6 space-y-4">
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs"
                              style={{ backgroundColor: cert.accentColor || "#10b981" }}
                            />
                            <h3 className="font-black text-base text-slate-900 group-hover:text-emerald-700 transition-colors">
                              {cert.name}
                            </h3>
                          </div>
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {cert.description || "قالب معتمد مع تحسينات التوثيق الرقمي والختم المشفر."}
                          </p>
                        </div>

                        {cert.isDefault ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200/80 shrink-0 flex items-center gap-1 shadow-2xs">
                            <Star className="w-3 h-3 text-amber-600 fill-amber-500" />
                            <span>الافتراضي</span>
                          </span>
                        ) : (
                          <button
                            onClick={() => handleQuickSetDefault(cert)}
                            title="تعيين كقالب افتراضي للمنصة"
                            className="opacity-0 group-hover:opacity-100 px-2.5 py-1 rounded-xl text-[10px] font-bold text-slate-700 hover:bg-slate-100 border border-slate-200 transition-all shrink-0 cursor-pointer"
                          >
                            تعيين كافتراضي
                          </button>
                        )}
                      </div>

                      {/* Technical Details Grid */}
                      <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-100 text-xs space-y-2.5 text-slate-700">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-medium">الجهة المعتمِدة:</span>
                          <span className="font-bold text-slate-900 truncate max-w-[170px]">
                            {cert.accreditationTitle || "المنصة الرسمية"}
                          </span>
                        </div>

                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-medium">خط الشهادة:</span>
                          <span className="font-semibold text-slate-800 text-[11px] truncate max-w-[170px]">
                            {fontLabel}
                          </span>
                        </div>

                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-medium">الموقع الأول:</span>
                          <span className="font-semibold text-slate-800">{cert.signatureName}</span>
                        </div>

                        <div className="flex justify-between items-center pt-2 border-t border-slate-200/60">
                          <span className="text-slate-400 font-medium">الشهادات الصادرة:</span>
                          <span className="font-black text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-100">
                            {cert._count?.issuedCertificates || 0} شهادة
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="p-4 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setPreviewTemplate(cert)}
                        className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>معاينة حية</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenModal(cert)}
                          className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200/80 transition-all cursor-pointer"
                        >
                          تعديل
                        </button>

                        {certs.length > 1 && (
                          <button
                            onClick={() => openDeleteModal(cert)}
                            title="حذف القالب ونقل الشهادات والدورات المرتبطة"
                            className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-all border border-transparent hover:border-rose-200 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>

              <PaginationBar
                pagination={tplPagination}
                onPageChange={handleTplPageChange}
                onLimitChange={handleTplLimitChange}
              />
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          SECTION 2: "السجل الرقمي للشهادات الصادرة" (DIGITAL LEDGER AUDIT TRAIL)
         ========================================================================= */}
      {activeTab === "issued" && (
        <div className="space-y-6">
          {/* SEARCH & FILTERS PANEL */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
              {/* Search Bar */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                <input
                  type="text"
                  value={issuedSearch}
                  onChange={(e) => handleIssuedSearchChange(e.target.value)}
                  placeholder="ابحث بالرقم المرجعي (Serial)، اسم الطالب، أو اسم الدورة..."
                  className="w-full text-xs pr-10 pl-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                />
                {issuedSearch && (
                  <button
                    onClick={() => handleIssuedSearchChange("")}
                    className="absolute left-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Status & Source Filter Controls */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200">
                  <button
                    onClick={() => handleIssuedStatusChange("ALL")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      issuedStatusFilter === "ALL" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    الكل ({issuedStats.totalItems})
                  </button>
                  <button
                    onClick={() => handleIssuedStatusChange("VALID")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      issuedStatusFilter === "VALID" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    سارية ({issuedStats.validCount})
                  </button>
                  <button
                    onClick={() => handleIssuedStatusChange("REVOKED")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      issuedStatusFilter === "REVOKED" ? "bg-rose-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    ملغاة ({issuedStats.revokedCount})
                  </button>
                </div>

                <select
                  value={issuedSourceFilter}
                  onChange={(e) => handleIssuedSourceChange(e.target.value as any)}
                  className="text-xs px-3.5 py-2 rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 font-bold outline-none cursor-pointer"
                >
                  <option value="ALL">جميع مصادر الإصدار</option>
                  <option value="SYSTEM_AUTO">آلي (تلقائي بالنظام)</option>
                  <option value="MANUAL">يدوي (الإدارة)</option>
                </select>
              </div>
            </div>
          </div>

          {/* AUDIT DATA TABLE */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>سجل الشهادات والاعتمادات الرقمية الموثقة</span>
              </h3>
              <span className="text-xs text-slate-500 font-bold font-mono">
                عرض {issuedCerts.length} من إجمالي {issuedPagination.totalItems} شهادة
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[800px]">
                <thead className="bg-slate-100/70 text-slate-600 font-bold border-b border-slate-200/80">
                  <tr>
                    <th className="p-4">الرقم المرجعي (Serial)</th>
                    <th className="p-4">اسم الطالب</th>
                    <th className="p-4">الدورة التدريبية</th>
                    <th className="p-4">تاريخ الإصدار</th>
                    <th className="p-4">الدرجة</th>
                    <th className="p-4">الحالة</th>
                    <th className="p-4">مصدر الإصدار</th>
                    <th className="p-4 text-center">التحقق والإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {issuedCerts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-12 text-center text-slate-400 font-bold">
                        لا توجد شهادات صادر مطابقة لشروط البحث
                      </td>
                    </tr>
                  ) : (
                    issuedCerts.map((ic) => (
                      <tr key={ic.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-4 font-mono font-black text-emerald-700 tracking-wider">
                          {ic.serialNumber}
                        </td>
                        <td className="p-4 font-bold text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
                              {ic.studentName ? ic.studentName.charAt(0) : "S"}
                            </div>
                            <span>{ic.studentName}</span>
                          </div>
                        </td>
                        <td className="p-4 font-semibold text-slate-800 max-w-[220px] truncate">
                          {ic.courseTitle}
                        </td>
                        <td className="p-4 text-slate-500 font-medium">
                          {new Date(ic.completionDate).toLocaleDateString("ar-SA", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </td>
                        <td className="p-4 font-black text-slate-900">
                          {ic.gradeOrScore !== undefined ? `${ic.gradeOrScore}%` : "-"}
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                              ic.status === "VALID"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : "bg-rose-50 text-rose-800 border border-rose-200"
                            }`}
                          >
                            {ic.status === "VALID" ? "سارية وموثقة" : "ملغاة"}
                          </span>
                        </td>
                        <td className="p-4 text-slate-500 font-bold text-[11px]">
                          {ic.issuedBy === "SYSTEM_AUTO" ? (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              آلي (تلقائي)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                              يدوي (الإدارة)
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => setViewCertificateModal(ic)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>معاينة</span>
                            </button>

                            <a
                              href={`/verify-certificate/${ic.serialNumber}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 transition-all border border-emerald-200/60"
                            >
                              <ExternalLink className="w-3 h-3 text-emerald-600" />
                              <span>التوثيق</span>
                            </a>

                            {ic.status === "VALID" && (
                              <button
                                onClick={() => setRevokeModalCert(ic)}
                                className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-xl font-bold text-[11px] transition-all border border-rose-200/60 cursor-pointer"
                              >
                                إلغاء
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <PaginationBar
              pagination={issuedPagination}
              onPageChange={handleIssuedPageChange}
              onLimitChange={handleIssuedLimitChange}
            />
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 3: "إصدار شهادة يدوية للطالب" (MANUAL ISSUANCE GUIDED WIZARD)
         ========================================================================= */}
      {activeTab === "manual" && (
        <div className="space-y-6 max-w-5xl mx-auto">
          {issuedSuccessResult ? (
            /* SUCCESS ISSUANCE SCREEN */
            <div className="bg-white rounded-3xl border border-emerald-200 p-6 sm:p-8 shadow-sm space-y-6 max-w-4xl mx-auto text-center relative overflow-hidden">
              <div className="h-3 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 absolute top-0 left-0 right-0" />

              <div className="w-16 h-16 bg-emerald-100 rounded-full mx-auto flex items-center justify-center text-emerald-600 border border-emerald-200 shadow-xs">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-2 max-w-lg mx-auto">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                  تم التوثيق الحسابي وتوليد كود التشفير
                </span>
                <h3 className="text-2xl font-black text-slate-900">
                  تم إصدار الشهادة الرقمية المعتمدة بنجاح!
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  تم تسجيل الشهادة رسمياً للطالب{" "}
                  <span className="font-bold text-slate-900">{issuedSuccessResult.studentName}</span> عن إتمام دورة{" "}
                  <span className="font-bold text-slate-900">{issuedSuccessResult.courseTitle}</span>.
                </p>
              </div>

              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 max-w-md mx-auto space-y-3 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span>الرقم المرجعي (Serial Number):</span>
                  <span className="font-mono font-black text-emerald-700 text-sm tracking-wider">
                    {issuedSuccessResult.serialNumber}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-600 pt-2 border-t border-slate-200">
                  <span>تاريخ الإصدار:</span>
                  <span className="font-bold text-slate-800">
                    {new Date(issuedSuccessResult.completionDate).toLocaleDateString("ar-SA", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </span>
                </div>
                {issuedSuccessResult.gradeOrScore !== undefined && (
                  <div className="flex justify-between items-center text-slate-600 pt-2 border-t border-slate-200">
                    <span>نسبة التقدير:</span>
                    <span className="font-bold text-emerald-600">{issuedSuccessResult.gradeOrScore}%</span>
                  </div>
                )}
              </div>

              {/* LIVE ISSUED CERTIFICATE VIEWER */}
              <div className="mt-6 border-t border-slate-100 pt-6 text-right space-y-3">
                <h4 className="font-black text-sm text-slate-800 text-center">المعاينة الحية للشهادة الصادرة</h4>
                <CertificateViewer
                  template={issuedSuccessResult.template || certs.find((c) => c.id === issuedSuccessResult.templateId) || certs.find((c) => c.isDefault) || null}
                  data={{
                    studentName: issuedSuccessResult.studentName,
                    courseTitle: issuedSuccessResult.courseTitle,
                    completionDate: issuedSuccessResult.completionDate,
                    serialNumber: issuedSuccessResult.serialNumber,
                    gradeOrScore: issuedSuccessResult.gradeOrScore,
                    qrCodeDataUrl: issuedSuccessResult.qrCodeDataUrl,
                  }}
                  status="VALID"
                  showActions={true}
                  showStatusBanner={false}
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <a
                  href={`/verify-certificate/${issuedSuccessResult.serialNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl inline-flex items-center gap-2 shadow-xs transition-all cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>معاينة صفحة التوثيق العامة</span>
                </a>

                <button
                  onClick={() => handleCopyVerificationLink(issuedSuccessResult.serialNumber)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl inline-flex items-center gap-2 transition-all cursor-pointer"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? "تم نسخ الرابط!" : "نسخ رابط التوثيق"}</span>
                </button>

                <button
                  onClick={() => resetManualForm()}
                  className="px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs rounded-xl inline-flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إصدار شهادة يدوية أخرى</span>
                </button>
              </div>
            </div>
          ) : (
            /* WIZARD GUIDED FLOW CONTAINER */
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-8">
              
              {/* TOP WIZARD BAR & MODE TOGGLE */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1">
                  <h3 className="font-black text-lg text-slate-900 flex items-center gap-2.5">
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
                      <Send className="w-5 h-5" />
                    </div>
                    <span>معالج إصدار شهادة يدوية موثقة للطالب</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    إصدار شهادة معتمدة بخطوات بسيطة ومنظمة مع إمكانية المعاينة قبل الاعتماد المباشر.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setManualInputMode(manualInputMode === "picker" ? "raw" : "picker")}
                  className="text-xs font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 rounded-xl border border-emerald-200/80 transition-all self-start sm:self-auto cursor-pointer"
                >
                  {manualInputMode === "picker" ? "⚡ وضع إدخال المعرّفات المباشر (IDs)" : "🔍 وضع البحث التفاعلي"}
                </button>
              </div>

              {/* STEP PROGRESSION BAR */}
              <div className="grid grid-cols-3 gap-2 sm:gap-4 p-2 bg-slate-50 rounded-2xl border border-slate-100">
                <button
                  type="button"
                  onClick={() => setManualWizardStep(1)}
                  className={`p-3 rounded-xl transition-all text-right flex items-center gap-3 cursor-pointer ${
                    manualWizardStep === 1
                      ? "bg-white text-emerald-900 shadow-xs border border-emerald-200/80 ring-1 ring-emerald-500/20"
                      : manualWizardStep > 1
                      ? "bg-emerald-50/50 text-emerald-800 hover:bg-white"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                    manualWizardStep === 1
                      ? "bg-emerald-600 text-white"
                      : manualWizardStep > 1
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-500"
                  }`}>
                    {manualWizardStep > 1 ? <Check className="w-4 h-4" /> : "1"}
                  </div>
                  <div className="hidden sm:block text-right overflow-hidden">
                    <span className="block text-xs font-black truncate">1. الطالب والدورة</span>
                    <span className="block text-[10px] text-slate-500 truncate">اختيار الطالب والدورة</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setManualWizardStep(2)}
                  className={`p-3 rounded-xl transition-all text-right flex items-center gap-3 cursor-pointer ${
                    manualWizardStep === 2
                      ? "bg-white text-emerald-900 shadow-xs border border-emerald-200/80 ring-1 ring-emerald-500/20"
                      : manualWizardStep > 2
                      ? "bg-emerald-50/50 text-emerald-800 hover:bg-white"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                    manualWizardStep === 2
                      ? "bg-emerald-600 text-white"
                      : manualWizardStep > 2
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-500"
                  }`}>
                    {manualWizardStep > 2 ? <Check className="w-4 h-4" /> : "2"}
                  </div>
                  <div className="hidden sm:block text-right overflow-hidden">
                    <span className="block text-xs font-black truncate">2. القالب والدرجة</span>
                    <span className="block text-[10px] text-slate-500 truncate">تخصيص البيانات والدرجة</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setManualWizardStep(3)}
                  className={`p-3 rounded-xl transition-all text-right flex items-center gap-3 cursor-pointer ${
                    manualWizardStep === 3
                      ? "bg-white text-emerald-900 shadow-xs border border-emerald-200/80 ring-1 ring-emerald-500/20"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                    manualWizardStep === 3
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 text-slate-500"
                  }`}>
                    3
                  </div>
                  <div className="hidden sm:block text-right overflow-hidden">
                    <span className="block text-xs font-black truncate">3. المعاينة والتوثيق</span>
                    <span className="block text-[10px] text-slate-500 truncate">معاينة واعتماد الشهادة</span>
                  </div>
                </button>
              </div>

              {/* FORM & WIZARD STEPS */}
              <form onSubmit={handleManualIssueSubmit} className="space-y-6">
                
                {/* ================= STEP 1: SELECT STUDENT & COURSE ================= */}
                {manualWizardStep === 1 && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* STUDENT SELECTION CARD */}
                      <div className="space-y-3 bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80">
                        <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
                          <label className="text-xs font-black text-slate-900 flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-emerald-600" />
                            <span>اختيار الطالب المستحق</span>
                          </label>
                          {selectedUser && (
                            <button
                              type="button"
                              onClick={() => setSelectedUser(null)}
                              className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                            >
                              تغيير الطالب
                            </button>
                          )}
                        </div>

                        {manualInputMode === "picker" ? (
                          selectedUser ? (
                            <div className="p-4 bg-emerald-50/90 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3 shadow-2xs">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-emerald-600 text-white font-black rounded-xl flex items-center justify-center text-sm shadow-xs">
                                  {selectedUser.name ? selectedUser.name.charAt(0) : "U"}
                                </div>
                                <div>
                                  <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{selectedUser.name}</h4>
                                  <p className="text-[11px] text-slate-500 font-mono">{selectedUser.email}</p>
                                </div>
                              </div>
                              <span className="px-2.5 py-1 bg-emerald-600 text-white text-[10px] font-black rounded-lg flex items-center gap-1 shrink-0">
                                <Check className="w-3 h-3" /> تم الاختيار
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                                <input
                                  type="text"
                                  value={userSearch}
                                  onChange={(e) => handleUserSearchChange(e.target.value)}
                                  placeholder="ابحث باسم الطالب أو البريد الإلكتروني..."
                                  className="w-full text-xs pr-10 pl-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                                />
                              </div>

                              <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-2xl divide-y divide-slate-100 bg-white shadow-2xs">
                                {loadingUsers ? (
                                  <div className="p-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                                    <span>جاري البحث عن الطلاب...</span>
                                  </div>
                                ) : usersList.length === 0 ? (
                                  <div className="p-4 text-center text-xs text-slate-400">
                                    لا يوجد طلاب مطابقون للبحث
                                  </div>
                                ) : (
                                  usersList.map((u) => (
                                    <div
                                      key={u.id}
                                      onClick={() => {
                                        setSelectedUser(u);
                                        setManualIssue((prev) => ({
                                          ...prev,
                                          userId: u.id,
                                          customStudentName: u.name,
                                        }));
                                      }}
                                      className="p-3 hover:bg-slate-50 flex items-center justify-between cursor-pointer transition-colors"
                                    >
                                      <div className="flex items-center gap-2.5 overflow-hidden">
                                        <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center border border-slate-200 shrink-0">
                                          {u.name ? u.name.charAt(0) : "S"}
                                        </div>
                                        <div className="overflow-hidden">
                                          <p className="font-bold text-slate-900 text-xs truncate">{u.name}</p>
                                          <p className="text-[10px] text-slate-400 font-mono truncate">{u.email}</p>
                                        </div>
                                      </div>
                                      <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-lg hover:bg-emerald-600 hover:text-white transition-colors shrink-0">
                                        اختيار
                                      </span>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          )
                        ) : (
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              معرّف الطالب المباشر (User ID)
                            </label>
                            <input
                              type="text"
                              required
                              value={manualIssue.userId}
                              onChange={(e) => setManualIssue({ ...manualIssue, userId: e.target.value })}
                              placeholder="أدخل معرف الطالب..."
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                            />
                          </div>
                        )}
                      </div>

                      {/* COURSE SELECTION CARD */}
                      <div className="space-y-3 bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80">
                        <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
                          <label className="text-xs font-black text-slate-900 flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-emerald-600" />
                            <span>اختيار الدورة التدريبية</span>
                          </label>
                          {selectedCourse && (
                            <button
                              type="button"
                              onClick={() => setSelectedCourse(null)}
                              className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                            >
                              تغيير الدورة
                            </button>
                          )}
                        </div>

                        {manualInputMode === "picker" ? (
                          selectedCourse ? (
                            <div className="p-4 bg-emerald-50/90 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3 shadow-2xs">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-emerald-600 text-white rounded-xl flex items-center justify-center shrink-0">
                                  <BookOpen className="w-5 h-5" />
                                </div>
                                <div>
                                  <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{selectedCourse.title}</h4>
                                  <p className="text-[11px] text-slate-500">
                                    {selectedCourse.level === "BEGINNER"
                                      ? "مستوى مبتدئ"
                                      : selectedCourse.level === "INTERMEDIATE"
                                      ? "مستوى متوسط"
                                      : "مستوى متقدم"}
                                  </p>
                                </div>
                              </div>
                              <span className="px-2.5 py-1 bg-emerald-600 text-white text-[10px] font-black rounded-lg flex items-center gap-1 shrink-0">
                                <Check className="w-3 h-3" /> تم الاختيار
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                                <input
                                  type="text"
                                  value={courseSearch}
                                  onChange={(e) => handleCourseSearchChange(e.target.value)}
                                  placeholder="ابحث باسم الدورة التدريبية..."
                                  className="w-full text-xs pr-10 pl-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                                />
                              </div>

                              <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-2xl divide-y divide-slate-100 bg-white shadow-2xs">
                                {loadingCourses ? (
                                  <div className="p-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                                    <span>جاري تحميل قائمة الدورات...</span>
                                  </div>
                                ) : coursesList.length === 0 ? (
                                  <div className="p-4 text-center text-xs text-slate-400">
                                    لا توجد دورات مطابقة للبحث
                                  </div>
                                ) : (
                                  coursesList
                                    .filter((c) =>
                                      courseSearch ? c.title.toLowerCase().includes(courseSearch.toLowerCase()) : true
                                    )
                                    .map((c) => (
                                      <div
                                        key={c.id}
                                        onClick={() => {
                                          setSelectedCourse(c);
                                          setManualIssue((prev) => ({
                                            ...prev,
                                            courseId: c.id,
                                            templateId: (c as any).certificateTemplateId || prev.templateId || "",
                                          }));
                                        }}
                                        className="p-3 hover:bg-slate-50 flex items-center justify-between cursor-pointer transition-colors"
                                      >
                                        <div className="flex items-center gap-2.5 overflow-hidden">
                                          {c.thumbnail ? (
                                            <img
                                              src={c.thumbnail}
                                              alt={c.title}
                                              className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                                            />
                                          ) : (
                                            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
                                              <BookOpen className="w-4 h-4" />
                                            </div>
                                          )}
                                          <div className="overflow-hidden">
                                            <p className="font-bold text-slate-900 text-xs truncate">{c.title}</p>
                                            <p className="text-[10px] text-slate-400 truncate">
                                              {c.level === "BEGINNER" ? "مبتدئ" : c.level === "INTERMEDIATE" ? "متوسط" : "متقدم"}
                                            </p>
                                          </div>
                                        </div>
                                        <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-lg hover:bg-emerald-600 hover:text-white transition-colors shrink-0">
                                          اختيار
                                        </span>
                                      </div>
                                    ))
                                )}
                              </div>
                            </div>
                          )
                        ) : (
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              معرّف الدورة المباشر (Course ID)
                            </label>
                            <input
                              type="text"
                              required
                              value={manualIssue.courseId}
                              onChange={(e) => setManualIssue({ ...manualIssue, courseId: e.target.value })}
                              placeholder="أدخل معرف الدورة..."
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-mono"
                            />
                          </div>
                        )}
                      </div>

                    </div>

                    {/* NEXT BUTTON FOR STEP 1 */}
                    <div className="flex justify-end pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={(!selectedUser && !manualIssue.userId) || (!selectedCourse && !manualIssue.courseId)}
                        onClick={() => setManualWizardStep(2)}
                        className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>التالي: تخصيص القالب والدرجة</span>
                        <ArrowRight className="w-4 h-4 rotate-180" />
                      </button>
                    </div>
                  </div>
                )}

                {/* ================= STEP 2: TEMPLATE, SCORE & DETAILS ================= */}
                {manualWizardStep === 2 && (
                  <div className="space-y-6">
                    
                    {/* SUMMARY BADGE OF STEP 1 */}
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-4">
                        <div>
                          <span className="text-slate-400 font-medium block text-[10px]">الطالب المحدد:</span>
                          <strong className="text-slate-900 font-bold">{selectedUser ? selectedUser.name : manualIssue.userId || "غير محدد"}</strong>
                        </div>
                        <div className="h-6 w-px bg-slate-200" />
                        <div>
                          <span className="text-slate-400 font-medium block text-[10px]">الدورة المحددة:</span>
                          <strong className="text-slate-900 font-bold">{selectedCourse ? selectedCourse.title : manualIssue.courseId || "غير محددة"}</strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setManualWizardStep(1)}
                        className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        تعديل اختيار الطالب والدورة
                      </button>
                    </div>

                    {/* FORM FIELDS */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      
                      {/* TEMPLATE PICKER */}
                      <div className="md:col-span-2 space-y-2">
                        <label className="block text-xs font-bold text-slate-800">
                          اختر قالب الشهادة المعتمد
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div
                            onClick={() => setManualIssue({ ...manualIssue, templateId: "" })}
                            className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                              !manualIssue.templateId
                                ? "bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-500/20"
                                : "bg-white border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <div>
                              <span className="font-bold text-xs text-slate-900 block">القالب الافتراضي للمنصة</span>
                              <span className="text-[10px] text-slate-500">القالب المعتمد الرئيسي</span>
                            </div>
                            <Star className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
                          </div>

                          {certs.map((c) => (
                            <div
                              key={c.id}
                              onClick={() => setManualIssue({ ...manualIssue, templateId: c.id })}
                              className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                                manualIssue.templateId === c.id
                                  ? "bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-500/20"
                                  : "bg-white border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              <div className="overflow-hidden">
                                <span className="font-bold text-xs text-slate-900 block truncate">{c.name}</span>
                                <span className="text-[10px] text-slate-500 truncate block">{c.accreditationTitle || "معتمد"}</span>
                              </div>
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0"
                                style={{ backgroundColor: c.accentColor || "#10b981" }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* CUSTOM STUDENT NAME */}
                      <div>
                        <label className="block text-xs font-bold text-slate-800 mb-1.5">
                          الاسم المكتوب في الشهادة (Display Name)
                        </label>
                        <input
                          type="text"
                          value={manualIssue.customStudentName}
                          onChange={(e) => setManualIssue({ ...manualIssue, customStudentName: e.target.value })}
                          placeholder={selectedUser ? selectedUser.name : "أدخل الاسم كما سيظهر بالشهادة..."}
                          className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                        <p className="text-[10px] text-slate-400 mt-1">
                          يمكنك تعديل صيغة الاسم لإضافة الألقاب (د. / م. / أ.)
                        </p>
                      </div>

                      {/* COMPLETION DATE */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-bold text-slate-800">
                            تاريخ إتمام الدورة والإصدار
                          </label>
                          <button
                            type="button"
                            onClick={() => setManualIssue({ ...manualIssue, completionDate: new Date().toISOString().slice(0, 10) })}
                            className="text-[10px] text-emerald-700 font-bold hover:underline cursor-pointer"
                          >
                            تاريخ اليوم
                          </button>
                        </div>
                        <input
                          type="date"
                          value={manualIssue.completionDate}
                          onChange={(e) => setManualIssue({ ...manualIssue, completionDate: e.target.value })}
                          className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>

                      {/* GRADE / SCORE */}
                      <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-800 mb-1.5">
                          نسبة التقدير / الدرجة (%)
                        </label>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={manualIssue.gradeOrScore}
                            onChange={(e) => setManualIssue({ ...manualIssue, gradeOrScore: Number(e.target.value) })}
                            className="w-32 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold"
                          />
                          <div className="flex flex-wrap gap-2">
                            {[100, 95, 90, 85, 80].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setManualIssue({ ...manualIssue, gradeOrScore: preset })}
                                className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer ${
                                  manualIssue.gradeOrScore === preset
                                    ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                                    : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                                }`}
                              >
                                {preset}%
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                    </div>

                    {/* NAVIGATION BUTTONS FOR STEP 2 */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setManualWizardStep(1)}
                        className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                      >
                        ← السابق: اختيار الطالب والدورة
                      </button>

                      <button
                        type="button"
                        onClick={() => setManualWizardStep(3)}
                        className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>التالي: المعاينة الحية والاعتماد</span>
                        <ArrowRight className="w-4 h-4 rotate-180" />
                      </button>
                    </div>
                  </div>
                )}

                {/* ================= STEP 3: LIVE HD PREVIEW & FINAL ISSUE ================= */}
                {manualWizardStep === 3 && (
                  <div className="space-y-6">
                    
                    {/* SUMMARY DETAILS BAR */}
                    <div className="bg-emerald-900 text-white p-5 rounded-3xl shadow-md border border-emerald-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                        <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                          <Sparkles className="w-4 h-4 text-emerald-400" />
                          <span>ملخص الشهادة الجاهزة للتوثيق والاعتماد الرسمية</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setManualWizardStep(2)}
                          className="text-[11px] text-emerald-200 hover:text-white font-bold underline cursor-pointer"
                        >
                          تعديل البيانات
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-slate-300 text-[10px] block">اسم الطالب:</span>
                          <strong className="text-white font-black truncate block">
                            {manualIssue.customStudentName || selectedUser?.name || manualIssue.userId || "اسم الطالب"}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-300 text-[10px] block">الدورة التدريبية:</span>
                          <strong className="text-white font-black truncate block">
                            {selectedCourse?.title || manualIssue.courseId || "اسم الدورة"}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-300 text-[10px] block">النسبة والتقدير:</span>
                          <strong className="text-emerald-300 font-black block">
                            {manualIssue.gradeOrScore}%
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-300 text-[10px] block">تاريخ الإصدار:</span>
                          <strong className="text-white font-black block">
                            {manualIssue.completionDate}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* HIGH-DEFINITION FULL WIDTH CERTIFICATE PREVIEW */}
                    <div className="space-y-3 bg-slate-50/80 p-5 rounded-3xl border border-slate-200/80">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                          <Eye className="w-4 h-4 text-emerald-600" />
                          <span>المعاينة الحية الرسمية للشهادة (Live Interactive Preview)</span>
                        </h4>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                          نسخة المعاينة
                        </span>
                      </div>

                      <div className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-2">
                        <CertificateViewer
                          template={certs.find((c) => c.id === manualIssue.templateId) || certs.find((c) => c.isDefault) || certs[0] || {}}
                          data={{
                            studentName: manualIssue.customStudentName || selectedUser?.name || "اسم الطالب المستحق",
                            courseTitle: selectedCourse?.title || "اسم الدورة التدريبية المعترف بها",
                            completionDate: manualIssue.completionDate || new Date().toISOString(),
                            serialNumber: "CERT-2026-PREVIEW-HD",
                            gradeOrScore: Number(manualIssue.gradeOrScore) || 100,
                            qrCodeDataUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=PREVIEW",
                          }}
                          status="PREVIEW"
                          showStatusBanner={false}
                          showActions={true}
                        />
                      </div>
                    </div>

                    {/* ACTION BUTTONS FOR STEP 3 */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() => setManualWizardStep(2)}
                        className="w-full sm:w-auto px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-xl transition-all cursor-pointer"
                      >
                        ← العودة لتعديل الخيارات
                      </button>

                      <button
                        type="submit"
                        disabled={issuing || (!selectedUser && !manualIssue.userId) || (!selectedCourse && !manualIssue.courseId)}
                        className="w-full sm:w-auto px-8 py-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm rounded-2xl shadow-lg hover:shadow-emerald-600/30 transition-all flex items-center justify-center gap-2.5 hover:scale-[1.01] cursor-pointer"
                      >
                        {issuing ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                        <span>توليد وتوثيق الشهادة الرقمية للطالب الآن</span>
                      </button>
                    </div>

                  </div>
                )}

              </form>

            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          STUDIO MODAL: CREATE / EDIT CERTIFICATE TEMPLATE
         ========================================================================= */}
      <Portal>
        {showModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-6xl w-full p-5 sm:p-7 border border-slate-200 shadow-2xl space-y-6 my-6 max-h-[92vh] overflow-y-auto dir-rtl">
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider block">
                    Certificate Studio Engine
                  </span>
                  <h3 className="font-black text-lg sm:text-xl text-slate-900">
                    {editingTemplate ? `تعديل القالب: ${editingTemplate.name}` : "تصميم وتوثيق قالب شهادة جديد"}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-slate-100 text-slate-500 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Studio Layout: Form Tabs + Live Canvas */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* STUDIO FORM TABS & CONTROLS (7 cols) */}
              <div className="lg:col-span-7 space-y-5">
                {/* STUDIO NAVIGATION TABS */}
                <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 overflow-x-auto text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setStudioTab("basic")}
                    className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      studioTab === "basic" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>1. البيانات والخطوط</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStudioTab("texts")}
                    className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      studioTab === "texts" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <AlignRight className="w-3.5 h-3.5" />
                    <span>2. النصوص والعبارات</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStudioTab("layout")}
                    className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      studioTab === "layout" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>3. التصميم والألوان</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStudioTab("logos_signatures")}
                    className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      studioTab === "logos_signatures" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>4. الشعارات والتواقيع</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStudioTab("options")}
                    className={`px-3.5 py-2 rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      studioTab === "options" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>5. الخيارات والتوثيق</span>
                  </button>
                </div>

                <form onSubmit={handleSubmitTemplate} className="space-y-5 text-xs">
                  {/* --- TAB 1: BASIC INFO & FONTS --- */}
                  {studioTab === "basic" && (
                    <div className="space-y-4 p-5 bg-slate-50/70 rounded-3xl border border-slate-200/80">
                      <h4 className="font-black text-slate-900 text-xs flex items-center gap-2 border-b border-slate-200 pb-2">
                        <FileText className="w-4 h-4 text-emerald-600" />
                        <span>معلومات القالب والخطوط والجهة المعتمِدة</span>
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">اسم القالب المعتمد</label>
                          <input
                            type="text"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="مثال: شهادة الاعتماد الأكاديمي الذهبي"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">عائلة الخط العربي (Font Family)</label>
                          <select
                            value={form.fontFamily}
                            onChange={(e) => setForm({ ...form, fontFamily: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold cursor-pointer"
                          >
                            {FONT_OPTIONS.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label} ({f.category})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">وصف القالب والافتراضات</label>
                        <input
                          type="text"
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                          placeholder="وصف مختصر للقالب وسياق التوثيق..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">عنوان الجهة المعتمِدة الرسمية</label>
                        <input
                          type="text"
                          value={form.accreditationTitle}
                          onChange={(e) => setForm({ ...form, accreditationTitle: e.target.value })}
                          placeholder="مثال: الأكاديمية الوطنية للتعليم المعتمد - ISO 21001"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* --- TAB 2: TEXTS & PHRASES --- */}
                  {studioTab === "texts" && (
                    <div className="space-y-4 p-5 bg-slate-50/70 rounded-3xl border border-slate-200/80">
                      <h4 className="font-black text-slate-900 text-xs flex items-center gap-2 border-b border-slate-200 pb-2">
                        <AlignRight className="w-4 h-4 text-emerald-600" />
                        <span>تخصيص نصوص الشهادة والعبارات المكتوبة</span>
                      </h4>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">عنوان الشهادة الرئيسي</label>
                        <input
                          type="text"
                          value={form.certificateTitle}
                          onChange={(e) => setForm({ ...form, certificateTitle: e.target.value })}
                          placeholder="شهادة إتمام وتأهيل معتمدة"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">عبارة الإقرار السابقة للاسم</label>
                        <input
                          type="text"
                          value={form.subHeading}
                          onChange={(e) => setForm({ ...form, subHeading: e.target.value })}
                          placeholder="تشهد إدارة الأكاديمية والجهة المعنية بالتأهيل الأكاديمي بأن المتدرب/ـة:"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">عبارة الإكمال المقررة للدورة</label>
                        <input
                          type="text"
                          value={form.courseCompletionPrefix}
                          onChange={(e) => setForm({ ...form, courseCompletionPrefix: e.target.value })}
                          placeholder="قد أتم/ت بنجاح كامل ومتطلبات التقييم النهائي للدورة التدريبية المعتمدة:"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* --- TAB 3: DESIGN & LAYOUT --- */}
                  {studioTab === "layout" && (
                    <div className="space-y-4 p-5 bg-slate-50/70 rounded-3xl border border-slate-200/80">
                      <h4 className="font-black text-slate-900 text-xs flex items-center gap-2 border-b border-slate-200 pb-2">
                        <Palette className="w-4 h-4 text-emerald-600" />
                        <span>أنماط التخطيط، الإطار، والألوان</span>
                      </h4>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">نمط الهيكل والتخطيط العام (Layout Style)</label>
                        <select
                          value={form.layoutStyle}
                          onChange={(e) => setForm({ ...form, layoutStyle: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold cursor-pointer"
                        >
                          <option value="institutional_dual">🏛️ تخطيط مؤسسي متوازن (شعار يمين + يسار + ختم)</option>
                          <option value="royal_classic">👑 تخطيط ملكي كلاسيكي (محتوى متمركز في المنتصف)</option>
                          <option value="sidebar_modern">🎨 تخطيط عصري بشريط جانبي ملون (Modern Sidebar)</option>
                          <option value="executive_minimal">✨ تخطيط تنفيذي مبسط (Executive Minimalist)</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">نمط الإطار</label>
                          <select
                            value={form.borderStyle}
                            onChange={(e) => setForm({ ...form, borderStyle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold cursor-pointer"
                          >
                            <option value="gold_classic">الذهبي الفاخر</option>
                            <option value="royal_crest">الزمردي والذهبي</option>
                            <option value="coursera_slate">طراز المنصات العالمية</option>
                            <option value="modern_tech">المودرن الشبكي</option>
                            <option value="custom">بدون إطار مدمج</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">الوسام / الختم</label>
                          <select
                            value={form.sealStyle}
                            onChange={(e) => setForm({ ...form, sealStyle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold cursor-pointer"
                          >
                            <option value="gold_seal">ختم الشمع والذهب</option>
                            <option value="emerald_crest">وسام التوثيق الزمردي</option>
                            <option value="ribbon_badge">شارة التميز ونجمة التقييم</option>
                            <option value="royal_stamp">ختم الشعار الملكي</option>
                            <option value="none">بدون وسام</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">النقش المائي</label>
                          <select
                            value={form.watermarkStyle}
                            onChange={(e) => setForm({ ...form, watermarkStyle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-bold cursor-pointer"
                          >
                            <option value="guilloche">نمط الأمان التشفيري</option>
                            <option value="islamic_star">زخرفة هندسية إسلامية</option>
                            <option value="none">بدون نقش مائي</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">لون التمييز (Accent Color)</label>
                          <input
                            type="color"
                            value={form.accentColor}
                            onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                            className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer p-1 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">اللون الثانوي (Secondary Color)</label>
                          <input
                            type="color"
                            value={form.secondaryColor}
                            onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })}
                            className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer p-1 bg-white"
                          />
                        </div>
                      </div>

                      {/* Custom Background Image Section */}
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <label className="block font-bold text-slate-700">صورة خلفية مخصصة (Custom Background)</label>
                        <div className="flex items-center gap-3">
                          <label className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shrink-0">
                            <Plus className="w-4 h-4" />
                            <span>{uploadingImage ? "جاري الرفع..." : "اختر صورة من جهازك"}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                if (e.target.files && e.target.files[0]) {
                                  const url = await uploadFileToService(e.target.files[0]);
                                  setForm({ ...form, bgImageUrl: url });
                                }
                              }}
                            />
                          </label>

                          {form.bgImageUrl && (
                            <button
                              type="button"
                              onClick={() => setForm({ ...form, bgImageUrl: "", borderStyle: "gold_classic" })}
                              className="px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl font-bold transition-all text-xs cursor-pointer"
                            >
                              إزالة الخلفية
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={form.bgImageUrl}
                          onChange={(e) => setForm({ ...form, bgImageUrl: e.target.value })}
                          placeholder="أو ضع رابط الصورة المباشر..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-mono text-slate-900 text-[11px] outline-none"
                        />

                        {form.bgImageUrl && (
                          <label className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer font-bold text-slate-800 text-xs">
                            <input
                              type="checkbox"
                              checked={form.showFrameWithBg}
                              onChange={(e) => setForm({ ...form, showFrameWithBg: e.target.checked })}
                              className="w-4 h-4 text-emerald-600 rounded border-slate-300"
                            />
                            <span>إظهار البرواز والإطار المزخرف فوق الصورة المرفوعة</span>
                          </label>
                        )}
                      </div>
                    </div>
                  )}

                  {/* --- TAB 4: LOGOS & SIGNATURES --- */}
                  {studioTab === "logos_signatures" && (
                    <div className="space-y-4 p-5 bg-slate-50/70 rounded-3xl border border-slate-200/80">
                      <h4 className="font-black text-slate-900 text-xs flex items-center gap-2 border-b border-slate-200 pb-2">
                        <BadgeCheck className="w-4 h-4 text-emerald-600" />
                        <span>إدارة الشعارات الرسمية والتواقيع المعتمدة</span>
                      </h4>

                      {/* LOGOS GRID */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="border border-slate-200 rounded-2xl p-3 bg-white space-y-2">
                          <span className="font-extrabold text-slate-800 text-[11px] block">1. شعار الاعتماد الخاص</span>
                          <div className="flex items-center gap-2">
                            <label className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer text-xs transition-all flex items-center gap-1 shrink-0">
                              <Plus className="w-3.5 h-3.5" />
                              <span>رفع</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    const url = await uploadFileToService(e.target.files[0]);
                                    setForm({ ...form, accreditationLogoUrl: url });
                                  }
                                }}
                              />
                            </label>
                            {form.accreditationLogoUrl && (
                              <button
                                type="button"
                                onClick={() => setForm({ ...form, accreditationLogoUrl: "" })}
                                className="text-rose-600 hover:bg-rose-50 px-2 py-1 rounded font-bold text-xs cursor-pointer"
                              >
                                إزالة
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={form.accreditationLogoUrl}
                            onChange={(e) => setForm({ ...form, accreditationLogoUrl: e.target.value })}
                            placeholder="رابط الشعار الخاص..."
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-slate-900 text-xs font-mono outline-none"
                          />
                        </div>

                        <div className="border border-slate-200 rounded-2xl p-3 bg-white space-y-2">
                          <span className="font-extrabold text-slate-800 text-[11px] block">2. شعار المنصة / الموقع</span>
                          <div className="flex items-center gap-2">
                            <label className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg cursor-pointer text-xs transition-all flex items-center gap-1 shrink-0">
                              <Plus className="w-3.5 h-3.5" />
                              <span>رفع</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    const url = await uploadFileToService(e.target.files[0]);
                                    setForm({ ...form, siteLogoUrl: url });
                                  }
                                }}
                              />
                            </label>
                            {form.siteLogoUrl && (
                              <button
                                type="button"
                                onClick={() => setForm({ ...form, siteLogoUrl: "" })}
                                className="text-rose-600 hover:bg-rose-50 px-2 py-1 rounded font-bold text-xs cursor-pointer"
                              >
                                إزالة
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={form.siteLogoUrl}
                            onChange={(e) => setForm({ ...form, siteLogoUrl: e.target.value })}
                            placeholder="رابط شعار الموقع..."
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-slate-900 text-xs font-mono outline-none"
                          />
                        </div>
                      </div>

                      {/* SIGNATURES */}
                      <div className="space-y-3 pt-2 border-t border-slate-200">
                        {/* Primary Signature */}
                        <div className="border border-slate-200 rounded-2xl p-3.5 bg-white space-y-2">
                          <span className="font-extrabold text-slate-800 text-[11px] block">التوقيع الأول (الرئيسي)</span>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              value={form.signatureName}
                              onChange={(e) => setForm({ ...form, signatureName: e.target.value })}
                              placeholder="اسم المسؤول الأول..."
                              className="px-3 py-2 rounded-lg border border-slate-200 text-slate-900 text-xs outline-none"
                            />
                            <input
                              type="text"
                              required
                              value={form.signatureTitle}
                              onChange={(e) => setForm({ ...form, signatureTitle: e.target.value })}
                              placeholder="المنصب الوظيفي..."
                              className="px-3 py-2 rounded-lg border border-slate-200 text-slate-900 text-xs outline-none"
                            />
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <label className="px-3 py-1.5 bg-slate-700 text-white font-bold rounded-lg cursor-pointer text-xs shrink-0 flex items-center gap-1">
                              <Plus className="w-3.5 h-3.5" />
                              <span>رفع توقيع</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    const url = await uploadFileToService(e.target.files[0]);
                                    setForm({ ...form, signatureImageUrl: url });
                                  }
                                }}
                              />
                            </label>
                            <input
                              type="text"
                              value={form.signatureImageUrl}
                              onChange={(e) => setForm({ ...form, signatureImageUrl: e.target.value })}
                              placeholder="رابط صورة التوقيع الأول..."
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 font-mono text-xs text-slate-900 outline-none"
                            />
                          </div>
                        </div>

                        {/* Secondary Signature */}
                        <div className="border border-slate-200 rounded-2xl p-3.5 bg-white space-y-2">
                          <span className="font-extrabold text-slate-800 text-[11px] block">التوقيع الثاني (اختياري - المدرب)</span>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={form.signature2Name}
                              onChange={(e) => setForm({ ...form, signature2Name: e.target.value })}
                              placeholder="اسم الموقع الثاني..."
                              className="px-3 py-2 rounded-lg border border-slate-200 text-slate-900 text-xs outline-none"
                            />
                            <input
                              type="text"
                              value={form.signature2Title}
                              onChange={(e) => setForm({ ...form, signature2Title: e.target.value })}
                              placeholder="المنصب الوظيفي..."
                              className="px-3 py-2 rounded-lg border border-slate-200 text-slate-900 text-xs outline-none"
                            />
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <label className="px-3 py-1.5 bg-slate-700 text-white font-bold rounded-lg cursor-pointer text-xs shrink-0 flex items-center gap-1">
                              <Plus className="w-3.5 h-3.5" />
                              <span>رفع توقيع</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    const url = await uploadFileToService(e.target.files[0]);
                                    setForm({ ...form, signature2ImageUrl: url });
                                  }
                                }}
                              />
                            </label>
                            <input
                              type="text"
                              value={form.signature2ImageUrl}
                              onChange={(e) => setForm({ ...form, signature2ImageUrl: e.target.value })}
                              placeholder="رابط صورة التوقيع الثاني..."
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 font-mono text-xs text-slate-900 outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* --- TAB 5: GENERAL OPTIONS & TOGGLES --- */}
                  {studioTab === "options" && (
                    <div className="space-y-4 p-5 bg-slate-50/70 rounded-3xl border border-slate-200/80">
                      <h4 className="font-black text-slate-900 text-xs flex items-center gap-2 border-b border-slate-200 pb-2">
                        <Sliders className="w-4 h-4 text-emerald-600" />
                        <span>شارات التوثيق والخيارات المتقدمة</span>
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200 cursor-pointer font-bold text-slate-800">
                          <input
                            type="checkbox"
                            checked={form.showVerificationBadge}
                            onChange={(e) => setForm({ ...form, showVerificationBadge: e.target.checked })}
                            className="w-4.5 h-4.5 text-emerald-600 rounded border-slate-300"
                          />
                          <span>إظهار شارة التوثيق الرقمي</span>
                        </label>

                        <label className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200 cursor-pointer font-bold text-slate-800">
                          <input
                            type="checkbox"
                            checked={form.showGrade}
                            onChange={(e) => setForm({ ...form, showGrade: e.target.checked })}
                            className="w-4.5 h-4.5 text-emerald-600 rounded border-slate-300"
                          />
                          <span>إظهار نسبة التحصيل الأكاديمي</span>
                        </label>

                        <label className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200 cursor-pointer font-bold text-slate-800">
                          <input
                            type="checkbox"
                            checked={form.showQrCode}
                            onChange={(e) => setForm({ ...form, showQrCode: e.target.checked })}
                            className="w-4.5 h-4.5 text-emerald-600 rounded border-slate-300"
                          />
                          <span>إظهار كود التوثيق (QR Code)</span>
                        </label>

                        <label className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200 cursor-pointer font-bold text-slate-800">
                          <input
                            type="checkbox"
                            checked={form.isDefault}
                            onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                            className="w-4.5 h-4.5 text-emerald-600 rounded border-slate-300"
                          />
                          <span>تعيين كقالب افتراضي لجميع الدورات</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* FORM SUBMIT ACTIONS */}
                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 font-bold rounded-xl cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-7 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>حفظ القالب وتطبيقه</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* LIVE CANVAS PREVIEW (5 cols) */}
              <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-emerald-600" />
                    <span>المعاينة المباشرة للقالب (Certificate Canvas)</span>
                  </span>
                  <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Interactive
                  </span>
                </div>

                <CertificateViewer
                  template={{
                    name: form.name,
                    accentColor: form.accentColor,
                    secondaryColor: form.secondaryColor,
                    bgImageUrl: form.bgImageUrl,
                    fontFamily: form.fontFamily,
                    signatureName: form.signatureName,
                    signatureTitle: form.signatureTitle,
                    signatureImageUrl: form.signatureImageUrl,
                    accreditationTitle: form.accreditationTitle,
                    accreditationLogoUrl: form.accreditationLogoUrl,
                    layoutConfigJson: JSON.stringify({
                      borderStyle: form.borderStyle,
                      sealStyle: form.sealStyle,
                      watermarkStyle: form.watermarkStyle,
                      layoutStyle: form.layoutStyle,
                      certificateTitle: form.certificateTitle,
                      subHeading: form.subHeading,
                      courseCompletionPrefix: form.courseCompletionPrefix,
                      signature2Name: form.signature2Name,
                      signature2Title: form.signature2Title,
                      signature2ImageUrl: form.signature2ImageUrl,
                      siteLogoUrl: form.siteLogoUrl,
                      showFrameWithBg: form.showFrameWithBg,
                      showGrade: form.showGrade,
                      showQrCode: form.showQrCode,
                      showSerialNumber: form.showSerialNumber,
                      showVerificationBadge: form.showVerificationBadge,
                    }),
                  }}
                  data={{
                    studentName: "سارة بن خالد بن عبدالعزيز",
                    courseTitle: "دبلوم صب وتشكيل منتجات التيرازو وقوالب السيليكون",
                    completionDate: new Date().toISOString(),
                    serialNumber: "CERT-2026-BUILDER-DEMO",
                    gradeOrScore: 98,
                    qrCodeDataUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=BUILDER",
                  }}
                  status="DRAFT"
                  showStatusBanner={false}
                  showActions={true}
                />
              </div>
            </div>
          </div>
        </div>
      )}
      </Portal>

      {/* =========================================================================
          FULL LIVE PREVIEW MODAL
         ========================================================================= */}
      <Portal>
        {previewTemplate && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <Award className="w-6 h-6 text-emerald-600" />
                <h3 className="font-extrabold text-lg text-slate-900">
                  معاينة حية فائقة الدقة: {previewTemplate.name}
                </h3>
              </div>
              <button
                onClick={() => setPreviewTemplate(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                إغلاق المعاينة
              </button>
            </div>

            <CertificateViewer
              template={previewTemplate}
              data={{
                studentName: "عبدالرحمن بن محمد القحطاني",
                courseTitle: "دبلوم هندسة البرمجيات والذكاء الاصطناعي",
                completionDate: new Date().toISOString(),
                serialNumber: "CERT-2026-PREVIEW-HIGH",
                gradeOrScore: 100,
                qrCodeDataUrl: "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=FULL_PREVIEW",
              }}
              status="VALID"
              showStatusBanner={false}
              showActions={true}
            />
          </div>
        </div>
      )}
      </Portal>

      {/* =========================================================================
          SINGLE CERTIFICATE DETAILED VIEW MODAL
         ========================================================================= */}
      <Portal>
        {viewCertificateModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-6 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-6 h-6 text-emerald-600" />
                  <h3 className="font-black text-lg text-slate-900">
                    تفاصيل الشهادة المعتمدة: {viewCertificateModal.serialNumber}
                  </h3>
                </div>
                <button
                  onClick={() => setViewCertificateModal(null)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  إغلاق
                </button>
              </div>

              <CertificateViewer
                certificate={viewCertificateModal}
                showStatusBanner={true}
                showActions={true}
              />
            </div>
          </div>
        )}
      </Portal>

      {/* =========================================================================
          REVOKE CERTIFICATE MODAL
         ========================================================================= */}
      <Portal>
        {revokeModalCert && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4">
              <div className="flex items-center gap-2 text-rose-600 border-b border-slate-100 pb-3">
                <Ban className="w-5 h-5" />
                <h3 className="font-black text-base text-slate-900">إلغاء اعتماد شهادة صادرة</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                تأكيد إلغاء الشهادة ذات الرقم المرجعي <span className="font-bold font-mono text-slate-900">{revokeModalCert.serialNumber}</span> الصادرة للطالب{" "}
                <span className="font-bold text-slate-900">{revokeModalCert.studentName}</span>.
              </p>

              <form onSubmit={handleRevokeSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">سبب إلغاء الاعتماد (Audit Reason)</label>
                  <textarea
                    required
                    rows={3}
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    placeholder="أدخل السبب الموثق لإلغاء الاعتماد الحسابي..."
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 focus:ring-2 focus:ring-rose-500 outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRevokeModalCert(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={revoking || !revokeReason.trim()}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
                  >
                    {revoking ? "جاري الإلغاء..." : "تأكيد إلغاء الشهادة"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* =========================================================================
          DELETE TEMPLATE WITH MIGRATION MODAL
         ========================================================================= */}
      <Portal>
        {deleteModalTemplate && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-5">
            <div className="flex items-center gap-3 text-rose-600 border-b border-slate-100 pb-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center border border-rose-100">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-black text-base text-slate-900">حذف قالب الشهادة ونقل البيانات</h3>
                <p className="text-xs text-slate-500 font-semibold">{deleteModalTemplate.name}</p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl space-y-1">
                <p className="font-bold text-amber-900">ملاحظة نظام الاعتماد:</p>
                <p className="text-amber-800 leading-relaxed">
                  هذا القالب مرتبط بـ <span className="font-extrabold text-amber-950">{deleteModalTemplate._count?.issuedCertificates || 0} شهادة صادرة</span> و{" "}
                  <span className="font-extrabold text-amber-950">{deleteModalTemplate._count?.courses || 0} دورة تدريبية</span>.
                  عند الحذف، سيتم تحويل ونقل جميع الشهادات والدورات المرتبطة تلقائياً إلى القالب البديل المحدد.
                </p>
              </div>

              {certs.filter((c) => c.id !== deleteModalTemplate.id).length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  <label className="block font-bold text-slate-800">
                    اختر القالب البديل لنقل البيانات والشهادات إليه:
                  </label>
                  <select
                    value={deleteTargetTemplateId}
                    onChange={(e) => setDeleteTargetTemplateId(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none font-semibold cursor-pointer"
                  >
                    {certs
                      .filter((c) => c.id !== deleteModalTemplate.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.isDefault ? "(القالب الافتراضي للمنصة)" : ""}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <p className="text-xs text-rose-600 font-bold bg-rose-50 p-3 rounded-xl border border-rose-200">
                  تنبيه: لا يوجد أي قالب آخر متاح حالياً بالمنصة. يجب إضافة قالب شهادة آخر أولاً قبل تمكين حذف هذا القالب.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteModalTemplate(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting || certs.length <= 1}
                onClick={handleConfirmDeleteTemplate}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {deleting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>تأكيد الحذف ونقل البيانات</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </Portal>
    </div>
  );
};

export default CertificateTemplatesPage;
