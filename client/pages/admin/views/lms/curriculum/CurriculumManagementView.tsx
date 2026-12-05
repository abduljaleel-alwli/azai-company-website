import React, { useState, useEffect } from "react";
import {
  BookOpen, Plus, RefreshCw, Layers, Video, Trash2, Edit3, CheckCircle2,
  AlertTriangle, Eye, Lock, Search, Filter, Sparkles, X, ChevronDown, ChevronUp,
  PlayCircle, Clock, Users, ShieldCheck, FileText, Check, ToggleLeft, ToggleRight,
  Copy, ArrowUp, ArrowDown, Award, Sliders, ExternalLink, Image as ImageIcon,
  ArrowRight, ArrowLeft, Grid, ChevronRight, Layers2, FolderGit2
} from "lucide-react";
import { Course, Module, Lesson, CertificateTemplate } from "./curriculum.types.js";
import {
  fetchCourses, createCourse, updateCourse, updateCourseCertificateSettings, deleteCourse, duplicateCourse,
  createModule, updateModule, deleteModule, duplicateModule,
  createLesson, updateLesson, deleteLesson, duplicateLesson, fetchCourseDetails,
  fetchCertificates, PaginationMeta, clearCurriculumCache
} from "./curriculum.service.js";
import { CourseCertificatesAccreditationTab } from "./components/CourseCertificatesAccreditationTab.js";
import { SecureVideoPlayer } from "../../../../../components/lms/SecureVideoPlayer";
import { VideoProviderForm } from "../../../../../components/lms/VideoProviderForm";
import { VideoThumbnail } from "../../../../../components/media/VideoThumbnail";
import { MediaPickerModal } from "../../../../../components/media/MediaPickerModal";
import { fetchVaasConfigs } from "../vaas/vaas.service.js";
import { parseConfiguredLibraries } from "../vaas/VaasManagementView.js";
import { VaasProviderConfig } from "../vaas/vaas.types.js";
import { useUi } from "@client/context/UiContext";
import { CURRENCY_CONFIG, formatPrice } from "@client/utils/priceUtils";
import { Portal } from "../../../../../components/Portal";

export const CurriculumManagementView: React.FC = () => {
  const { confirm, toast } = useUi();
  // Navigation & View Mode
  const [viewMode, setViewMode] = useState<"CATALOG" | "WORKSPACE">("CATALOG");

  // State
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [selectedCourseTab, setSelectedCourseTab] = useState<"CURRICULUM" | "STUDENTS" | "CERTIFICATES">("CURRICULUM");
  const [studentSearchTerm, setStudentSearchTerm] = useState("");
  const [studentStatusFilter, setStudentStatusFilter] = useState<"ALL" | "ACTIVE" | "EXPIRED" | "CANCELLED" | "SUSPENDED">("ALL");

  // Accordion state for modules
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});

  // Filters, Search & Pagination State
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");
  const [levelFilter, setLevelFilter] = useState<"ALL" | "BEGINNER" | "INTERMEDIATE" | "ADVANCED">("ALL");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [paginationMeta, setPaginationMeta] = useState<PaginationMeta>({
    totalItems: 0,
    totalPages: 1,
    currentPage: 1,
    limit: 12,
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: null,
    prevPage: null,
  });
  const [backendStats, setBackendStats] = useState<{
    totalCoursesCount: number;
    publishedCoursesCount: number;
    draftCoursesCount: number;
  }>({
    totalCoursesCount: 0,
    publishedCoursesCount: 0,
    draftCoursesCount: 0,
  });

  // Modals state
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [isCourseThumbnailPickerOpen, setIsCourseThumbnailPickerOpen] = useState(false);

  const [showModuleModal, setShowModuleModal] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);

  const [showLessonModal, setShowLessonModal] = useState(false);
  const [targetModuleId, setTargetModuleId] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);

  const [previewLesson, setPreviewLesson] = useState<Lesson | null>(null);

  // Forms state
  const [courseForm, setCourseForm] = useState({
    title: "",
    slug: "",
    description: "",
    price: 0,
    level: "BEGINNER" as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
    accessDurationType: "LIFETIME" as "MONTH_1" | "MONTH_6" | "YEAR_1" | "LIFETIME" | "CUSTOM",
    accessDurationDays: 30 as number | null,
    isPublished: true,
    isFeatured: false,
    isCertificateEnabled: false,
    thumbnail: "",
  });

  const [moduleForm, setModuleForm] = useState({
    title: "",
    description: "",
    sortOrder: 0,
  });

  const [lessonForm, setLessonForm] = useState({
    title: "",
    description: "",
    videoId: "",
    videoLibraryId: "",
    videoProvider: "BUNNY_STREAM",
    durationSeconds: 600,
    sortOrder: 0,
    isPreview: false,
  });

  // System Notifications
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // VaaS Central Configs State
  const [vaasConfigs, setVaasConfigs] = useState<VaasProviderConfig[]>([]);
  const [useCustomLibraryId, setUseCustomLibraryId] = useState(false);

  // Debounced search term to avoid double-fetching during keystrokes
  const [debouncedSearch, setDebouncedSearch] = useState(searchTerm);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== debouncedSearch) {
        setDebouncedSearch(searchTerm);
        if (page !== 1) setPage(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Load static secondary configs ONCE on mount
  useEffect(() => {
    loadVaasConfigs();
    loadCertificatesData();
  }, []);

  // Primary Course Data Fetching Effect (Triggers ONCE on state/filter changes)
  useEffect(() => {
    loadCoursesData(undefined, page, debouncedSearch);
  }, [page, limit, statusFilter, levelFilter, debouncedSearch]);

  const loadCertificatesData = async () => {
    try {
      const res = await fetchCertificates();
      setTemplates(res?.templates || (Array.isArray(res) ? res : []));
    } catch (err) {
      console.error("Failed to load certificate templates:", err);
    }
  };

  const loadVaasConfigs = async () => {
    try {
      const res = await fetchVaasConfigs();
      setVaasConfigs(res);
    } catch (err) {
      console.error("Failed to load central VaaS configs:", err);
    }
  };

  const loadCoursesData = async (preferredSelectId?: string, targetPage = page, searchVal = debouncedSearch) => {
    try {
      setLoading(true);
      const res = await fetchCourses({
        page: targetPage,
        limit,
        search: searchVal,
        statusFilter,
        levelFilter,
      });

      setCourses(res.courses);
      if (res.pagination) {
        setPaginationMeta(res.pagination);
      }
      if (res.stats) {
        setBackendStats(res.stats);
      }

      const targetId = preferredSelectId || selectedCourse?.id || null;
      if (targetId && res.courses.some((c) => c.id === targetId)) {
        await inspectCourse(targetId, false);
      }
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل تحميل قائمة المساقات التعليمية" });
    } finally {
      setLoading(false);
    }
  };

  const inspectCourse = async (courseId: string, switchView = true) => {
    try {
      setLoadingDetails(true);
      clearCurriculumCache();
      const details = await fetchCourseDetails(courseId, true);
      setSelectedCourse(details);
      if (switchView) {
        setViewMode("WORKSPACE");
      }
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل تحميل التفاصيل البرمجية للمساق" });
    } finally {
      setLoadingDetails(false);
    }
  };

  const notify = (type: "success" | "error", text: string) => {
    setMsg({ type, text });
    setTimeout(() => {
      setMsg((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  // Module Accordion Helpers
  const toggleModuleCollapse = (modId: string) => {
    setCollapsedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  };

  const collapseAllModules = () => {
    if (!selectedCourse?.modules) return;
    const map: Record<string, boolean> = {};
    selectedCourse.modules.forEach((m) => {
      map[m.id] = true;
    });
    setCollapsedModules(map);
  };

  const expandAllModules = () => {
    setCollapsedModules({});
  };

  // --- COURSE HANDLERS ---
  const handleOpenNewCourseModal = () => {
    setEditingCourse(null);
    setCourseForm({
      title: "",
      slug: "",
      description: "",
      price: 0,
      level: "BEGINNER",
      accessDurationType: "LIFETIME",
      accessDurationDays: 30,
      isPublished: true,
      isFeatured: false,
      isCertificateEnabled: true,
      thumbnail: "",
    });
    setShowCourseModal(true);
  };

  const handleOpenEditCourseModal = async (course: Course) => {
    setEditingCourse(course);
    setCourseForm({
      title: course.title || "",
      slug: course.slug || "",
      description: course.description || "",
      price: course.price || 0,
      level: course.level || "BEGINNER",
      accessDurationType: course.accessDurationType || "LIFETIME",
      accessDurationDays: course.accessDurationDays || 30,
      isPublished: Boolean(course.isPublished),
      isFeatured: Boolean(course.isFeatured),
      isCertificateEnabled: course.isCertificateEnabled !== undefined ? Boolean(course.isCertificateEnabled) : true,
      thumbnail: course.thumbnail || "",
    });
    setShowCourseModal(true);

    try {
      const fullCourse = await fetchCourseDetails(course.id, true);
      if (fullCourse && fullCourse.id) {
        setEditingCourse(fullCourse);
        setCourseForm({
          title: fullCourse.title || "",
          slug: fullCourse.slug || "",
          description: fullCourse.description || "",
          price: fullCourse.price || 0,
          level: fullCourse.level || "BEGINNER",
          accessDurationType: fullCourse.accessDurationType || "LIFETIME",
          accessDurationDays: fullCourse.accessDurationDays || 30,
          isPublished: Boolean(fullCourse.isPublished),
          isFeatured: Boolean(fullCourse.isFeatured),
          isCertificateEnabled: fullCourse.isCertificateEnabled !== undefined ? Boolean(fullCourse.isCertificateEnabled) : true,
          thumbnail: fullCourse.thumbnail || "",
        });
      }
    } catch (err) {
      console.warn("Could not fetch complete course details for edit form:", err);
    }
  };

  const handleToggleFeaturedCourse = async (course: Course) => {
    try {
      setActionLoading(true);
      const newStatus = !course.isFeatured;
      await updateCourse(course.id, { isFeatured: newStatus });
      notify("success", newStatus ? "تم تمييز المساق كدورة مميزة ⭐" : "تم إلغاء تمييز المساق");
      await loadCoursesData(course.id);
    } catch (err: any) {
      notify("error", err.message || "فشل تغيير حالة الدورة المميزة");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      if (editingCourse) {
        const updated = await updateCourse(editingCourse.id, courseForm);
        notify("success", "تم تحديث بيانات المساق بنجاح");
        await loadCoursesData(updated.id);
        if (selectedCourse?.id === updated.id) {
          await inspectCourse(updated.id, false);
        }
      } else {
        const created = await createCourse(courseForm);
        notify("success", "تم إضافـة المسـاق التعليمـي بنجـاح");
        await loadCoursesData(created.id);
        await inspectCourse(created.id, true);
      }
      setShowCourseModal(false);
    } catch (err: any) {
      notify("error", err.message || "فشل حفظ الدورة التعليمية");
    } finally {
      setActionLoading(false);
    }
  };

  const handleTogglePublishCourse = async (course: Course) => {
    try {
      setActionLoading(true);
      const newStatus = !course.isPublished;
      await updateCourse(course.id, { isPublished: newStatus });
      notify("success", newStatus ? "تم نشر المساق بنجاح" : "تم نقل المساق إلى المسودات");
      await loadCoursesData(course.id);
    } catch (err: any) {
      notify("error", err.message || "فشل تغيير حالة النشر");
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleCertificateCourse = async (course: Course) => {
    try {
      setActionLoading(true);
      const newStatus = !(course.isCertificateEnabled ?? true);
      await updateCourseCertificateSettings(course.id, { isCertificateEnabled: newStatus });
      notify("success", newStatus ? "تم تفعيل الشهادة للمساق بنجاح 🎓" : "تم إيقاف الشهادة للمساق 🛑");
      await loadCoursesData(course.id);
    } catch (err: any) {
      notify("error", err.message || "فشل تغيير حالة تفعيل الشهادة");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCourseClick = async (id: string, title: string) => {
    if (!(await confirm(`هل أنت متأكد من حذف المساق "${title}" بشكل نهائي مع جميع الوحدات والدروس التابعة له؟`))) {
      return;
    }
    try {
      setActionLoading(true);
      await deleteCourse(id);
      notify("success", "تم حذف المساق وكافة المحتويات التابعة له بنجاح");
      if (selectedCourse?.id === id) {
        setSelectedCourse(null);
        setViewMode("CATALOG");
      }
      await loadCoursesData();
    } catch (err: any) {
      notify("error", err.message || "فشل حذف المساق");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDuplicateCourseClick = async (id: string) => {
    try {
      setActionLoading(true);
      const newCourse = await duplicateCourse(id);
      notify("success", "تم تكرار المساق بنجاح!");
      await loadCoursesData(newCourse.id);
      await inspectCourse(newCourse.id, true);
    } catch (err: any) {
      notify("error", err.message || "فشل نسخ المساق");
    } finally {
      setActionLoading(false);
    }
  };

  // --- MODULE HANDLERS ---
  const handleOpenNewModuleModal = () => {
    if (!selectedCourse) return;
    setEditingModule(null);
    const nextOrder = (selectedCourse.modules?.length || 0) + 1;
    setModuleForm({ title: "", description: "", sortOrder: nextOrder });
    setShowModuleModal(true);
  };

  const handleDuplicateModuleClick = async (modId: string) => {
    if (!selectedCourse) return;
    try {
      setActionLoading(true);
      await duplicateModule(modId);
      notify("success", "تم نسخ الوحدة الدراسية بنجاح!");
      await inspectCourse(selectedCourse.id, false);
    } catch (err: any) {
      notify("error", err.message || "فشل تكرار الوحدة");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReorderModuleClick = async (mod: Module, direction: "up" | "down") => {
    if (!selectedCourse || !selectedCourse.modules || selectedCourse.modules.length < 2) return;
    const modIdx = selectedCourse.modules.findIndex((m) => m.id === mod.id);
    if (modIdx === -1) return;

    const targetIdx = direction === "up" ? modIdx - 1 : modIdx + 1;
    if (targetIdx < 0 || targetIdx >= selectedCourse.modules.length) return;

    try {
      setActionLoading(true);
      const reorderedModules = [...selectedCourse.modules];
      const [moved] = reorderedModules.splice(modIdx, 1);
      reorderedModules.splice(targetIdx, 0, moved);

      // Update sortOrders sequentially so every module gets a distinct, sequential sortOrder
      const updatePromises = reorderedModules.map((m, idx) => {
        const newSortOrder = idx + 1;
        if (m.sortOrder !== newSortOrder) {
          return updateModule(m.id, { sortOrder: newSortOrder });
        }
        return Promise.resolve();
      });

      await Promise.all(updatePromises);
      await inspectCourse(selectedCourse.id, false);
      notify("success", "تم تحديث ترتيب الوحدات بنجاح");
    } catch (err: any) {
      notify("error", "فشل إعادة ترتيب الوحدة");
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEditModuleModal = (mod: Module) => {
    setEditingModule(mod);
    setModuleForm({
      title: mod.title,
      description: mod.description || "",
      sortOrder: mod.sortOrder || 1,
    });
    setShowModuleModal(true);
  };

  const handleModuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    try {
      setActionLoading(true);
      if (editingModule) {
        await updateModule(editingModule.id, moduleForm);
        notify("success", "تم تحديث الوحدة الدراسية بنجاح");
      } else {
        await createModule({ courseId: selectedCourse.id, ...moduleForm });
        notify("success", "تم إضافة الوحدة الدراسية بنجاح");
      }
      setShowModuleModal(false);
      await inspectCourse(selectedCourse.id, false);
    } catch (err: any) {
      notify("error", err.message || "فشل حفظ الوحدة الدراسية");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteModuleClick = async (modId: string, modTitle: string) => {
    if (!(await confirm(`هل أنت متأكد من حذف الوحدة "${modTitle}" وكافة دروس الفيديو المرتبطة بها؟`))) {
      return;
    }
    if (!selectedCourse) return;
    try {
      setActionLoading(true);
      await deleteModule(modId);
      notify("success", "تم حذف الوحدة الدراسية بنجاح");
      await inspectCourse(selectedCourse.id, false);
    } catch (err: any) {
      notify("error", err.message || "فشل حذف الوحدة الدراسية");
    } finally {
      setActionLoading(false);
    }
  };

  // --- LESSON HANDLERS ---
  const handleOpenNewLessonModal = (moduleId: string, currentLessonsCount: number) => {
    setTargetModuleId(moduleId);
    setEditingLesson(null);

    const bunnyConfig = vaasConfigs.find((c) => c.providerKey === "BUNNY_STREAM");
    const bunnyLibs = parseConfiguredLibraries(bunnyConfig?.libraryId);
    const defaultLibId = bunnyLibs.find((l) => l.isDefault)?.id || bunnyLibs[0]?.id || "";

    setLessonForm({
      title: "",
      description: "",
      videoId: "",
      videoLibraryId: defaultLibId,
      videoProvider: "BUNNY_STREAM",
      durationSeconds: 600,
      sortOrder: currentLessonsCount + 1,
      isPreview: false,
    });
    setShowLessonModal(true);
  };

  const handleOpenEditLessonModal = (moduleId: string, lesson: Lesson) => {
    setTargetModuleId(moduleId);
    setEditingLesson(lesson);

    const prov = lesson.videoProvider || "BUNNY_STREAM";
    const provConfig = vaasConfigs.find((c) => c.providerKey === prov);
    const provLibs = parseConfiguredLibraries(provConfig?.libraryId);

    const isCentral = provLibs.some((l) => l.id === lesson.videoLibraryId);
    setUseCustomLibraryId(!isCentral && !!lesson.videoLibraryId);

    setLessonForm({
      title: lesson.title,
      description: lesson.description || "",
      videoId: lesson.videoId,
      videoLibraryId: lesson.videoLibraryId || (provLibs.find((l) => l.isDefault)?.id || provLibs[0]?.id || ""),
      videoProvider: prov,
      durationSeconds: lesson.durationSeconds || 0,
      sortOrder: lesson.sortOrder || 1,
      isPreview: lesson.isPreview,
    });
    setShowLessonModal(true);
  };

  const handleLessonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetModuleId || !selectedCourse) return;
    try {
      setActionLoading(true);
      if (editingLesson) {
        await updateLesson(editingLesson.id, lessonForm);
        notify("success", "تم تحديث الدرس بنجاح");
      } else {
        await createLesson({ moduleId: targetModuleId, ...lessonForm });
        notify("success", "تم إضافة الدرس بنجاح");
      }
      setShowLessonModal(false);
      await inspectCourse(selectedCourse.id, false);
    } catch (err: any) {
      notify("error", err.message || "فشل حفظ الدرس");
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleLessonPreview = async (lesson: Lesson) => {
    if (!selectedCourse) return;
    try {
      setActionLoading(true);
      const newPreviewState = !lesson.isPreview;
      await updateLesson(lesson.id, { isPreview: newPreviewState });
      notify("success", newPreviewState ? "تم تفعيل المعاينة المجانية للدرس" : "تم قفل الدرس للمشتركين فقط");
      await inspectCourse(selectedCourse.id, false);
    } catch (err: any) {
      notify("error", err.message || "فشل تحديث وضع المعاينة");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteLessonClick = async (lessonId: string, lessonTitle: string) => {
    if (!(await confirm(`هل أنت متأكد من حذف الدرس "${lessonTitle}"؟`))) {
      return;
    }
    if (!selectedCourse) return;
    try {
      setActionLoading(true);
      await deleteLesson(lessonId);
      notify("success", "تم حذف الدرس بنجاح");
      await inspectCourse(selectedCourse.id, false);
    } catch (err: any) {
      notify("error", err.message || "فشل حذف الدرس");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDuplicateLessonClick = async (lessonId: string) => {
    if (!selectedCourse) return;
    try {
      setActionLoading(true);
      await duplicateLesson(lessonId);
      notify("success", "تم تكرار الدرس بنجاح!");
      await inspectCourse(selectedCourse.id, false);
    } catch (err: any) {
      notify("error", err.message || "فشل تكرار الدرس");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReorderLessonClick = async (lesson: Lesson, direction: "up" | "down") => {
    if (!selectedCourse || !selectedCourse.modules) return;

    const parentModule = selectedCourse.modules.find((m) =>
      m.lessons?.some((l) => l.id === lesson.id)
    );
    if (!parentModule || !parentModule.lessons || parentModule.lessons.length < 2) return;

    const lesIdx = parentModule.lessons.findIndex((l) => l.id === lesson.id);
    if (lesIdx === -1) return;

    const targetIdx = direction === "up" ? lesIdx - 1 : lesIdx + 1;
    if (targetIdx < 0 || targetIdx >= parentModule.lessons.length) return;

    try {
      setActionLoading(true);
      const reorderedLessons = [...parentModule.lessons];
      const [moved] = reorderedLessons.splice(lesIdx, 1);
      reorderedLessons.splice(targetIdx, 0, moved);

      // Update sortOrders sequentially so every lesson gets a distinct, sequential sortOrder
      const updatePromises = reorderedLessons.map((l, idx) => {
        const newSortOrder = idx + 1;
        if (l.sortOrder !== newSortOrder) {
          return updateLesson(l.id, { sortOrder: newSortOrder });
        }
        return Promise.resolve();
      });

      await Promise.all(updatePromises);
      await inspectCourse(selectedCourse.id, false);
      notify("success", "تم تحديث ترتيب الدرس بنجاح");
    } catch (err: any) {
      notify("error", "فشل إعادة ترتيب الدرس");
    } finally {
      setActionLoading(false);
    }
  };

  // Helper Duration Formatter
  const formatSecondsToRuntime = (totalSec: number) => {
    if (!totalSec) return "0 د";
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) return `${hrs}س ${mins}د`;
    if (mins > 0) return `${mins}د ${secs > 0 ? `${secs}ث` : ""}`;
    return `${secs}ث`;
  };

  // Filtered Courses (Fully handled server-side in Prisma/Database)
  const filteredCourses = courses;

  // Analytics Metrics (Using Database totals)
  const totalCoursesCount = backendStats.totalCoursesCount || courses.length;
  const publishedCoursesCount = backendStats.publishedCoursesCount || courses.filter((c) => c.isPublished).length;
  const draftCoursesCount = backendStats.draftCoursesCount || (totalCoursesCount - publishedCoursesCount);
  const totalEnrolledStudents = courses.reduce((acc, c) => acc + (c.studentsCount || 0), 0);
  const totalLessonsInCatalog = courses.reduce((acc, c) => acc + (c.totalLessonsCount || 0), 0);

  // Selected course runtime
  const selectedCourseTotalSeconds =
    selectedCourse?.modules?.reduce(
      (acc, mod) =>
        acc +
        (mod.lessons?.reduce((lAcc, les) => lAcc + (les.durationSeconds || 0), 0) || 0),
      0
    ) || 0;

  return (
    <div className="space-y-6 dir-rtl text-slate-900 font-sans max-w-7xl mx-auto px-2 sm:px-4 pb-12" id="curriculum-management-view">
      {/* Top Overview Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all relative overflow-hidden group">
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-500 absolute top-0 right-0 left-0" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">إجمالي الكورسات والمساقات</p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1.5 tracking-tight">{totalCoursesCount}</h3>
              <div className="flex items-center gap-1.5 mt-2.5 text-[11px]">
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold border border-emerald-200/60 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {publishedCoursesCount} منشور
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-bold border border-amber-200/60 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  {draftCoursesCount} مسودة
                </span>
              </div>
            </div>
            <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100/80 group-hover:scale-105 transition-transform">
              <BookOpen className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all relative overflow-hidden group">
          <div className="h-1 w-full bg-gradient-to-r from-indigo-500 to-blue-500 absolute top-0 right-0 left-0" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">مكتبة الدروس المتاحة</p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1.5 tracking-tight">{totalLessonsInCatalog}</h3>
              <p className="text-[11px] text-slate-500 mt-2.5 flex items-center gap-1 font-medium">
                <Video className="w-3.5 h-3.5 text-indigo-500" />
                <span>محمية بنظام VaaS التشفيري</span>
              </p>
            </div>
            <div className="p-3.5 bg-indigo-50 text-indigo-600 rounded-2xl border border-indigo-100/80 group-hover:scale-105 transition-transform">
              <Layers className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all relative overflow-hidden group">
          <div className="h-1 w-full bg-gradient-to-r from-sky-500 to-cyan-500 absolute top-0 right-0 left-0" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">إجمالي الطلاب المسجلين</p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1.5 tracking-tight">{totalEnrolledStudents}</h3>
              <p className="text-[11px] text-emerald-600 mt-2.5 font-bold flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>اشتراكات نشطة مفعّلة</span>
              </p>
            </div>
            <div className="p-3.5 bg-sky-50 text-sky-600 rounded-2xl border border-sky-100/80 group-hover:scale-105 transition-transform">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Metric 4 CTA */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-5 rounded-2xl border border-slate-800 shadow-sm text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -left-4 -bottom-4 w-24 h-24 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <span>إدارة المناهج والدروس</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
              إنشاء مساقات تعليمية جديدة وتنسيق الوحدات والشهادات الأكاديمية بسهولة.
            </p>
          </div>
          <button
            onClick={handleOpenNewCourseModal}
            id="top-create-course-btn"
            className="mt-3 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-slate-950 font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all w-full justify-center"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>إنشاء مساق تعليمي جديد</span>
          </button>
        </div>
      </div>

      {/* System Notification Banner */}
      {msg && (
        <div
          className={`p-4 rounded-2xl text-sm flex items-center justify-between border shadow-xs transition-all ${
            msg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            {msg.type === "success" ? (
              <div className="p-1.5 bg-emerald-500 text-white rounded-xl">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              </div>
            ) : (
              <div className="p-1.5 bg-rose-500 text-white rounded-xl">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              </div>
            )}
            <span className="font-bold text-xs sm:text-sm">{msg.text}</span>
          </div>
          <button
            onClick={() => setMsg(null)}
            className="p-1.5 hover:bg-black/5 rounded-xl transition-colors text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* VIEW MODE SWITCHER & NAVIGATION HEADER */}
      {viewMode === "WORKSPACE" && selectedCourse ? (
        /* WORKSPACE FULL-WIDTH VIEW HEADER */
        <div className="space-y-6">
          {/* Top Navigation Bar with Back Button & Quick Switcher */}
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <button
                onClick={() => setViewMode("CATALOG")}
                className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl border border-slate-200/80 flex items-center justify-center sm:justify-start gap-2 transition-all shadow-2xs flex-shrink-0"
              >
                <ArrowRight className="w-4 h-4 text-slate-600" />
                <span>العودة إلى دليل المساقات</span>
              </button>

              <div className="h-6 w-px bg-slate-200 hidden sm:block" />

              {/* Quick Course Selector Dropdown */}
              <div className="flex items-center gap-2 text-xs w-full sm:w-auto">
                <span className="text-slate-500 font-medium hidden md:inline flex-shrink-0">الانتقال إلى مساق آخر:</span>
                <select
                  value={selectedCourse.id}
                  onChange={(e) => inspectCourse(e.target.value, true)}
                  className="bg-slate-50 border border-slate-200 font-bold text-slate-800 text-xs rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer w-full sm:max-w-[280px] truncate"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.isPublished ? "منشور" : "مسودة"})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
              <button
                onClick={() => loadCoursesData(selectedCourse.id)}
                disabled={loading}
                className="px-3 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 transition-colors flex items-center justify-center gap-1.5 text-xs font-bold flex-1 sm:flex-initial"
                title="تحديث البيانات"
              >
                <RefreshCw className={`w-4 h-4 ${loadingDetails ? "animate-spin text-emerald-600" : ""}`} />
                <span>تحديث</span>
              </button>

              <button
                onClick={handleOpenNewCourseModal}
                className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all flex-1 sm:flex-initial"
              >
                <Plus className="w-4 h-4" />
                <span>مساق جديد</span>
              </button>
            </div>
          </div>

          {/* Full-Width Selected Course Hero Banner */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-5">
            <div className="bg-gradient-to-br from-slate-50 via-slate-50/50 to-emerald-50/20 p-4 sm:p-6 rounded-2xl border border-slate-200/80 space-y-5 relative overflow-hidden">
              
              {/* Top Bar: Status Badges & Action Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 ${
                      selectedCourse.isPublished
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300/80"
                        : "bg-amber-100 text-amber-800 border border-amber-300/80"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${selectedCourse.isPublished ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`}></span>
                    <span>{selectedCourse.isPublished ? "منشور ومتاح للطلاب" : "مسودة مغلقة"}</span>
                  </span>

                  <button
                    onClick={() => handleToggleFeaturedCourse(selectedCourse)}
                    disabled={actionLoading}
                    className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all ${
                      selectedCourse.isFeatured
                        ? "bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200 shadow-2xs"
                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                    title={selectedCourse.isFeatured ? "إلغاء تمييز الدورة" : "تمييز الدورة لتظهر في الرئيسية"}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span>{selectedCourse.isFeatured ? "دورة مميزة ⭐" : "تعيين كمميزة"}</span>
                  </button>

                  <button
                    onClick={() => handleToggleCertificateCourse(selectedCourse)}
                    disabled={actionLoading}
                    className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all ${
                      (selectedCourse.isCertificateEnabled ?? true)
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    }`}
                    title={(selectedCourse.isCertificateEnabled ?? true) ? "إيقاف إصدار الشهادات لهذا المساق" : "تفعيل إصدار الشهادات لهذا المساق"}
                  >
                    <Award className="w-3.5 h-3.5 text-amber-500" />
                    <span>{(selectedCourse.isCertificateEnabled ?? true) ? "الشهادات مُفعلة" : "الشهادات معطلة"}</span>
                  </button>
                </div>

                {/* Management Action Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap justify-start sm:justify-end">
                  <button
                    onClick={() => handleTogglePublishCourse(selectedCourse)}
                    disabled={actionLoading}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all shadow-2xs ${
                      selectedCourse.isPublished
                        ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                        : "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                    }`}
                  >
                    {selectedCourse.isPublished ? <ToggleLeft className="w-4 h-4" /> : <ToggleRight className="w-4 h-4" />}
                    <span>{selectedCourse.isPublished ? "إلغاء النشر" : "نشر المساق"}</span>
                  </button>

                  <div className="h-4 w-px bg-slate-300 mx-1 hidden sm:block"></div>

                  <button
                    onClick={() => handleDuplicateCourseClick(selectedCourse.id)}
                    disabled={actionLoading}
                    className="p-2 text-slate-700 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition-colors border border-slate-200 bg-white shadow-2xs flex items-center gap-1 text-xs font-semibold"
                    title="نسخ / تكرار المساق كاملاً"
                  >
                    <Copy className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="hidden md:inline">نسخ</span>
                  </button>

                  <button
                    onClick={() => handleOpenEditCourseModal(selectedCourse)}
                    id={`edit-course-btn-${selectedCourse.id}`}
                    className="p-2 text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors border border-slate-200 bg-white shadow-2xs flex items-center gap-1 text-xs font-semibold"
                    title="تعديل بيانات الدورة"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                    <span className="hidden md:inline">تعديل</span>
                  </button>

                  <button
                    onClick={() => handleDeleteCourseClick(selectedCourse.id, selectedCourse.title)}
                    id={`delete-course-btn-${selectedCourse.id}`}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors border border-rose-200 bg-white shadow-2xs flex items-center gap-1 text-xs font-semibold"
                    title="حذف الدورة بالكامل"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">حذف</span>
                  </button>
                </div>
              </div>

              {/* Course Main Details */}
              <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-6">
                {/* Thumbnail */}
                <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-2xl bg-white border border-slate-200/90 overflow-hidden flex-shrink-0 flex items-center justify-center shadow-xs">
                  {selectedCourse.thumbnail ? (
                    <VideoThumbnail
                      src={selectedCourse.thumbnail}
                      title={selectedCourse.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BookOpen className="w-10 h-10 text-slate-400" />
                  )}
                </div>

                <div className="space-y-3 flex-1 min-w-0">
                  <h1 className="font-extrabold text-lg sm:text-2xl text-slate-900 leading-snug break-words">
                    {selectedCourse.title}
                  </h1>

                  {selectedCourse.description && (
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl line-clamp-3">
                      {selectedCourse.description}
                    </p>
                  )}

                  {/* Metadata Chips Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 text-xs">
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-2xs min-w-0">
                      <span className="text-slate-400 font-medium text-[11px] flex-shrink-0">الرابط:</span>
                      <code className="font-mono text-slate-800 font-bold dir-ltr truncate text-[11px]" title={`/courses/${selectedCourse.slug}`}>
                        courses/{selectedCourse.slug}
                      </code>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-slate-400 font-medium text-[11px] flex-shrink-0">السعر:</span>
                      <strong className="text-emerald-700 font-bold truncate">
                        {selectedCourse.price > 0 ? formatPrice(selectedCourse.price) : "مجاني"}
                      </strong>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-slate-400 font-medium text-[11px] flex-shrink-0">المستوى:</span>
                      <strong className="text-slate-900 font-bold truncate">
                        {selectedCourse.level === "BEGINNER" ? "مبتدئ" : selectedCourse.level === "INTERMEDIATE" ? "متوسط" : "متقدم"}
                      </strong>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-slate-400 font-medium text-[11px] flex-shrink-0">الوصول:</span>
                      <strong className="text-teal-700 font-bold truncate">
                        {selectedCourse.accessDurationType === "MONTH_1" ? "شهر (30 يوم)" :
                         selectedCourse.accessDurationType === "MONTH_6" ? "6 أشهر" :
                         selectedCourse.accessDurationType === "YEAR_1" ? "سنة" :
                         selectedCourse.accessDurationType === "CUSTOM" ? `${selectedCourse.accessDurationDays || 30} يوماً` :
                         "مدى الحياة"}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Course Stat Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200/80 text-xs">
                <div className="bg-white p-3 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                  <p className="text-[11px] font-medium text-slate-500">عدد الوحدات</p>
                  <p className="font-extrabold text-slate-900 text-base sm:text-lg mt-0.5">{selectedCourse.modules?.length || 0}</p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                  <p className="text-[11px] font-medium text-slate-500">دروس الفيديو</p>
                  <p className="font-extrabold text-slate-900 text-base sm:text-lg mt-0.5">{selectedCourse.totalLessonsCount || 0}</p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                  <p className="text-[11px] font-medium text-slate-500">إجمالي مدة العرض</p>
                  <p className="font-extrabold text-indigo-600 text-base sm:text-lg mt-0.5">{formatSecondsToRuntime(selectedCourseTotalSeconds)}</p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                  <p className="text-[11px] font-medium text-slate-500">الطلاب المسجلين</p>
                  <p className="font-extrabold text-emerald-600 text-base sm:text-lg mt-0.5">{selectedCourse.studentsCount || 0}</p>
                </div>
              </div>
            </div>

            {/* Workspace Navigation Tabs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none max-w-full">
                <button
                  onClick={() => setSelectedCourseTab("CURRICULUM")}
                  className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${
                    selectedCourseTab === "CURRICULUM"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>المناهج والوحدات الدراسية</span>
                </button>

                <button
                  onClick={() => setSelectedCourseTab("STUDENTS")}
                  className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${
                    selectedCourseTab === "STUDENTS"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Users className="w-4 h-4 text-emerald-300" />
                  <span>الطلاب المسجلين</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black">
                    {selectedCourse.studentsCount ?? selectedCourse.enrollments?.length ?? 0}
                  </span>
                </button>

                <button
                  onClick={() => setSelectedCourseTab("CERTIFICATES")}
                  className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 whitespace-nowrap flex-shrink-0 ${
                    selectedCourseTab === "CERTIFICATES"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Award className="w-4 h-4 text-amber-300" />
                  <span>الشهادات والاعتماد الأكاديمي</span>
                  {selectedCourse.certificateTemplateId && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </button>
              </div>

              {selectedCourseTab === "CURRICULUM" && selectedCourse.modules && selectedCourse.modules.length > 0 && (
                <div className="flex items-center justify-end gap-2 text-xs pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <button
                    onClick={expandAllModules}
                    className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 flex-1 sm:flex-initial text-center"
                  >
                    توسيع الكل
                  </button>
                  <button
                    onClick={collapseAllModules}
                    className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 flex-1 sm:flex-initial text-center"
                  >
                    طوي الكل
                  </button>
                </div>
              )}
            </div>

            {selectedCourseTab === "STUDENTS" ? (
              <div className="space-y-6">
                {/* Header Stats Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">إجمالي المسجلين بالمساق</p>
                      <h4 className="text-2xl font-black text-slate-900 mt-1">
                        {selectedCourse.studentsCount ?? selectedCourse.enrollments?.length ?? 0}
                      </h4>
                    </div>
                    <div className="p-3 bg-teal-100 text-teal-700 rounded-xl">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">الاشتراكات النشطة</p>
                      <h4 className="text-2xl font-black text-emerald-600 mt-1">
                        {selectedCourse.enrollments?.filter((e) => e.status === "ACTIVE").length || 0}
                      </h4>
                    </div>
                    <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">الاشتراكات المنتهية / المعلقة</p>
                      <h4 className="text-2xl font-black text-amber-600 mt-1">
                        {selectedCourse.enrollments?.filter((e) => e.status !== "ACTIVE").length || 0}
                      </h4>
                    </div>
                    <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearchTerm}
                      onChange={(e) => setStudentSearchTerm(e.target.value)}
                      placeholder="البحث باسم الطالب أو البريد الإلكتروني..."
                      className="w-full pl-3 pr-10 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    <select
                      value={studentStatusFilter}
                      onChange={(e) => setStudentStatusFilter(e.target.value as any)}
                      className="bg-white border border-slate-200 text-xs font-bold rounded-xl px-3 py-2 text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      <option value="ALL">جميع الحالات</option>
                      <option value="ACTIVE">نشط (Active)</option>
                      <option value="EXPIRED">منتهي (Expired)</option>
                      <option value="SUSPENDED">معلق (Suspended)</option>
                      <option value="CANCELLED">ملغى (Cancelled)</option>
                    </select>
                  </div>
                </div>

                {/* Enrolled Students Table */}
                {(() => {
                  const filtered = (selectedCourse.enrollments || []).filter((e) => {
                    const matchesSearch =
                      !studentSearchTerm.trim() ||
                      (e.student?.name || "").toLowerCase().includes(studentSearchTerm.toLowerCase()) ||
                      (e.student?.email || "").toLowerCase().includes(studentSearchTerm.toLowerCase()) ||
                      (e.student?.phone || "").includes(studentSearchTerm);

                    const matchesStatus =
                      studentStatusFilter === "ALL" || e.status === studentStatusFilter;

                    return matchesSearch && matchesStatus;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="p-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-2">
                        <Users className="w-10 h-10 text-slate-400 mx-auto" />
                        <h4 className="font-bold text-slate-800 text-sm">
                          {selectedCourse.enrollments && selectedCourse.enrollments.length > 0
                            ? "لا يوجد طالب مطابق لمعايير البحث الحالية"
                            : "لا يوجد طلاب مسجلون في هذا المساق التعليمي حتى الآن"}
                        </h4>
                        <p className="text-xs text-slate-500">
                          يمكنك تسجيل الطلاب ومنح الصلاحيات عبر شاشة "صلاحيات واستحقاقات الطلاب".
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
                      <div className="overflow-x-auto">
                        <table className="w-full text-right text-xs">
                          <thead className="bg-slate-50/90 text-slate-600 font-bold border-b border-slate-200">
                            <tr>
                              <th className="p-3.5">الطالب</th>
                              <th className="p-3.5">البريد الإلكتروني / الهاتف</th>
                              <th className="p-3.5 text-center">حالة الاشتراك</th>
                              <th className="p-3.5 text-center">مدة صلاحية الوصول</th>
                              <th className="p-3.5 text-center">تاريخ التسجيل</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filtered.map((item) => (
                              <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                                <td className="p-3.5 font-bold text-slate-900">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 font-extrabold flex items-center justify-center flex-shrink-0 text-xs border border-emerald-200 overflow-hidden">
                                      {item.student?.avatar ? (
                                        <img src={item.student.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                                      ) : (
                                        item.student?.name ? item.student.name.charAt(0) : "S"
                                      )}
                                    </div>
                                    <div>
                                      <p className="font-extrabold text-slate-900">{item.student?.name || "طالب الأكاديمية"}</p>
                                      <p className="text-[10px] text-slate-400 font-mono">ID: {item.userId.substring(0, 12)}...</p>
                                    </div>
                                  </div>
                                </td>

                                <td className="p-3.5">
                                  <p className="font-medium text-slate-800 dir-ltr text-right">{item.student?.email || "غير متوفر"}</p>
                                  {item.student?.phone && (
                                    <p className="text-[11px] text-slate-500 dir-ltr text-right mt-0.5">{item.student.phone}</p>
                                  )}
                                </td>

                                <td className="p-3.5 text-center">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                                      item.status === "ACTIVE"
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : item.status === "EXPIRED"
                                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                                        : "bg-amber-50 text-amber-700 border border-amber-200"
                                    }`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${item.status === "ACTIVE" ? "bg-emerald-500" : "bg-rose-500"}`} />
                                    <span>
                                      {item.status === "ACTIVE" ? "نشط" : item.status === "EXPIRED" ? "منتهي" : "معلق"}
                                    </span>
                                  </span>
                                </td>

                                <td className="p-3.5 text-center font-medium text-slate-700">
                                  {item.isLifetime ? (
                                    <span className="px-2 py-0.5 bg-teal-50 text-teal-800 font-bold rounded-lg border border-teal-200 text-[11px]">
                                      وصول مدى الحياة
                                    </span>
                                  ) : item.expiresAt ? (
                                    <div className="text-[11px]">
                                      <span className="text-slate-500">ينتهي في: </span>
                                      <strong className="text-slate-800 font-bold">{new Date(item.expiresAt).toLocaleDateString("ar-SA")}</strong>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400">غير محدد</span>
                                  )}
                                </td>

                                <td className="p-3.5 text-center text-slate-500 font-mono text-[11px]">
                                  {item.createdAt ? new Date(item.createdAt).toLocaleDateString("ar-SA") : "سابقاً"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : selectedCourseTab === "CERTIFICATES" ? (
              <CourseCertificatesAccreditationTab
                course={selectedCourse}
                templates={templates}
                onCourseUpdated={(updated) => {
                  setSelectedCourse(updated);
                  loadCoursesData(updated.id);
                }}
              />
            ) : (
              <>
                {/* Modules Header Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200 gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Layers className="w-5 h-5 text-indigo-600 flex-shrink-0" />
                    <h3 className="font-extrabold text-sm text-slate-900">هيكل الوحدات والدروس الدراسية</h3>
                    <span className="bg-slate-200 text-slate-800 text-xs font-bold px-2.5 py-0.5 rounded-full">
                      {selectedCourse.modules?.length || 0} وحدة
                    </span>
                  </div>

                  <button
                    onClick={handleOpenNewModuleModal}
                    id="add-module-btn"
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all w-full sm:w-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة وحدة دراسية جديدة</span>
                  </button>
                </div>

                {/* Modules & Lessons Workspace */}
                {!selectedCourse.modules || selectedCourse.modules.length === 0 ? (
                  <div className="p-8 sm:p-12 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-300 space-y-3">
                    <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <Layers className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-800">لا توجد وحدات دراسية مضافة حتى الآن</h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      قم بإضافة أول وحدة تعليمية لتتمكن من رفع دروس الفيديو والتمارين التفاعلية للطلاب.
                    </p>
                    <button
                      onClick={handleOpenNewModuleModal}
                      className="px-4 py-2.5 bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-xs inline-flex items-center gap-2 mt-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة وحدة دراسية الآن</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 sm:space-y-5">
                    {selectedCourse.modules.map((mod, modIdx) => {
                      const isCollapsed = collapsedModules[mod.id];
                      const modRuntimeSec =
                        mod.lessons?.reduce((acc, l) => acc + (l.durationSeconds || 0), 0) || 0;

                      return (
                        <div
                          key={mod.id}
                          className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden transition-all hover:border-slate-300"
                        >
                          {/* Module Accordion Header */}
                          <div className="p-3.5 sm:p-5 bg-slate-50/90 border-b border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5 min-w-0 w-full sm:w-auto sm:flex-1">
                              <button
                                onClick={() => toggleModuleCollapse(mod.id)}
                                className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors mt-0.5 sm:mt-0 flex-shrink-0"
                              >
                                {isCollapsed ? (
                                  <ChevronDown className="w-5 h-5" />
                                ) : (
                                  <ChevronUp className="w-5 h-5" />
                                )}
                              </button>

                              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-indigo-100 text-indigo-700 font-extrabold text-xs flex items-center justify-center flex-shrink-0 border border-indigo-200">
                                {modIdx + 1}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900 break-words">{mod.title}</h4>
                                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                                    {mod.lessons?.length || 0} دروس ({formatSecondsToRuntime(modRuntimeSec)})
                                  </span>
                                </div>
                                {mod.description && (
                                  <p className="text-xs text-slate-500 mt-1 line-clamp-1">{mod.description}</p>
                                )}
                              </div>
                            </div>

                            {/* Module Controls */}
                            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end flex-wrap pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60">
                              <button
                                onClick={() => handleOpenNewLessonModal(mod.id, mod.lessons?.length || 0)}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-2xs flex items-center gap-1.5 transition-all"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>درس جديد</span>
                              </button>

                              <div className="flex items-center bg-white rounded-lg border border-slate-200 p-0.5">
                                <button
                                  onClick={() => handleReorderModuleClick(mod, "up")}
                                  disabled={modIdx === 0 || actionLoading}
                                  className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded"
                                  title="تحريك لأعلى"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleReorderModuleClick(mod, "down")}
                                  disabled={modIdx === (selectedCourse.modules?.length || 1) - 1 || actionLoading}
                                  className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded"
                                  title="تحريك لأسفل"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <button
                                onClick={() => handleDuplicateModuleClick(mod.id)}
                                disabled={actionLoading}
                                className="p-1.5 hover:bg-slate-200 text-indigo-600 rounded-lg transition-colors border border-slate-200 bg-white"
                                title="نسخ الوحدة"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleOpenEditModuleModal(mod)}
                                className="p-1.5 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors border border-slate-200 bg-white"
                                title="تعديل الوحدة"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleDeleteModuleClick(mod.id, mod.title)}
                                className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors border border-rose-200 bg-white"
                                title="حذف الوحدة"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Module Body: Lessons List */}
                          {!isCollapsed && (
                            <div className="p-3 sm:p-5 space-y-3 bg-white">
                              {!mod.lessons || mod.lessons.length === 0 ? (
                                <div className="p-6 text-center text-xs text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                                  لا توجد دروس داخل هذه الوحدة حتى الآن.{" "}
                                  <button
                                    onClick={() => handleOpenNewLessonModal(mod.id, 0)}
                                    className="text-emerald-700 font-bold hover:underline"
                                  >
                                    انقر لإضافة أول درس
                                  </button>
                                </div>
                              ) : (
                                mod.lessons.map((lesson, lesIdx) => (
                                  <div
                                    key={lesson.id}
                                    className="p-3 sm:p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/40 hover:bg-slate-100/60 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 group"
                                  >
                                    <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 w-full sm:w-auto sm:flex-1">
                                      <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-200/80 text-slate-700 font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0">
                                        {lesIdx + 1}
                                      </div>

                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                          <h5 className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-emerald-800 transition-colors break-words">
                                            {lesson.title}
                                          </h5>

                                          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200/60 flex items-center gap-1">
                                            <Video className="w-3 h-3 text-indigo-500" />
                                            {lesson.videoProvider || "BUNNY_STREAM"}
                                          </span>

                                          <button
                                            onClick={() => handleToggleLessonPreview(lesson)}
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 ${
                                              lesson.isPreview
                                                ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                                                : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                                            }`}
                                            title="تغيير وضع المعاينة المجانية"
                                          >
                                            {lesson.isPreview ? (
                                              <>
                                                <Eye className="w-3 h-3 text-emerald-600" />
                                                <span>معاينة مجانية</span>
                                              </>
                                            ) : (
                                              <>
                                                <Lock className="w-3 h-3 text-slate-400" />
                                                <span>خاص بالمشتركين</span>
                                              </>
                                            )}
                                          </button>
                                        </div>

                                        {lesson.description && (
                                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                                            {lesson.description}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    {/* Lesson Actions */}
                                    <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end flex-wrap pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60">
                                      <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1 px-2 py-1 bg-white rounded border border-slate-200">
                                        <Clock className="w-3 h-3 text-slate-400" />
                                        {formatSecondsToRuntime(lesson.durationSeconds || 0)}
                                      </span>

                                      {lesson.videoId && (
                                        <button
                                          onClick={() => setPreviewLesson(lesson)}
                                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-[11px] rounded-lg transition-colors flex items-center gap-1"
                                        >
                                          <PlayCircle className="w-3.5 h-3.5 text-indigo-600" />
                                          <span>تشغيل الفيديو</span>
                                        </button>
                                      )}

                                      <div className="flex items-center bg-white rounded-lg border border-slate-200 p-0.5">
                                        <button
                                          onClick={() => handleReorderLessonClick(lesson, "up")}
                                          disabled={lesIdx === 0 || actionLoading}
                                          className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded"
                                          title="تحريك الدرس لأعلى"
                                        >
                                          <ArrowUp className="w-3 h-3" />
                                        </button>
                                        <button
                                          onClick={() => handleReorderLessonClick(lesson, "down")}
                                          disabled={lesIdx === (mod.lessons?.length || 1) - 1 || actionLoading}
                                          className="p-1 hover:bg-slate-100 text-slate-600 disabled:opacity-30 rounded"
                                          title="تحريك الدرس لأسفل"
                                        >
                                          <ArrowDown className="w-3 h-3" />
                                        </button>
                                      </div>

                                      <button
                                        onClick={() => handleDuplicateLessonClick(lesson.id)}
                                        disabled={actionLoading}
                                        className="p-1.5 hover:bg-slate-200 text-indigo-600 rounded-lg transition-colors border border-slate-200 bg-white"
                                        title="نسخ الدرس"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>

                                      <button
                                        onClick={() => handleOpenEditLessonModal(mod.id, lesson)}
                                        className="p-1.5 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors border border-slate-200 bg-white"
                                        title="تعديل الدرس"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>

                                      <button
                                        onClick={() => handleDeleteLessonClick(lesson.id, lesson.title)}
                                        className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors border border-rose-200 bg-white"
                                        title="حذف الدرس"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        /* CATALOG FULL-WIDTH GRID VIEW */
        <div className="space-y-6">
          {/* Full-Width Search & Filters Bar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex-shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-extrabold text-base sm:text-lg text-slate-900">دليل المساقات والكورسات</h2>
                  <p className="text-xs text-slate-500">اختر مساقاً لإدارة وحداته ودروسه أو قم بإنشاء مساق جديد</p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  onClick={() => loadCoursesData()}
                  disabled={loading}
                  className="p-2.5 hover:bg-slate-100 text-slate-700 rounded-xl transition-colors border border-slate-200 flex items-center justify-center gap-1.5 text-xs font-bold"
                  title="تحديث البيانات"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-600" : ""}`} />
                  <span className="hidden sm:inline">تحديث</span>
                </button>

                <button
                  onClick={handleOpenNewCourseModal}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all flex-1 sm:flex-initial"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مساق جديد</span>
                </button>
              </div>
            </div>

            {/* Filter Inputs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 pt-3 border-t border-slate-100">
              {/* Search */}
              <div className="sm:col-span-2 md:col-span-6 relative">
                <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="البحث باسم الكورس أو الوصف أو الرابط الفرعي..."
                  className="w-full text-xs pr-10 pl-8 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute left-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Status Filter */}
              <div className="sm:col-span-1 md:col-span-3 flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 whitespace-nowrap">الحالة:</span>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/60 w-full justify-center">
                  {(["ALL", "PUBLISHED", "DRAFT"] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`flex-1 py-1 rounded-lg text-xs font-bold transition-all text-center ${
                        statusFilter === st
                          ? "bg-slate-900 text-white shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {st === "ALL" ? "الكل" : st === "PUBLISHED" ? "منشور" : "مسودة"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Level Filter */}
              <div className="sm:col-span-1 md:col-span-3 flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 whitespace-nowrap">المستوى:</span>
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer"
                >
                  <option value="ALL">جميع المستويات</option>
                  <option value="BEGINNER">مبتدئ</option>
                  <option value="INTERMEDIATE">متوسط</option>
                  <option value="ADVANCED">متقدم</option>
                </select>
              </div>
            </div>
          </div>

          {/* Full-Width Courses Cards Grid */}
          {loading ? (
            <div className="p-16 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
              <RefreshCw className="w-7 h-7 animate-spin mx-auto text-emerald-600" />
              <p className="font-bold text-slate-800 text-sm">جاري تحميل المساقات الكورسات...</p>
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="p-16 text-center text-xs text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300 space-y-3">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-bold text-base text-slate-700">لا توجد مساقات مطابقة للبحث</h3>
              <p className="text-xs text-slate-400">حاول تغيير خيارات البحث والتصفية أو قم بإضافة مساق جديد.</p>
              <button
                onClick={handleOpenNewCourseModal}
                className="px-4 py-2 bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-xs inline-flex items-center gap-2 mt-2"
              >
                <Plus className="w-4 h-4" />
                <span>إنشاء مساق جديد</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCourses.map((course) => (
                <div
                  key={course.id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group hover:border-slate-300"
                >
                  <div className="p-5 space-y-3.5">
                    {/* Header Image & Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex-shrink-0 flex items-center justify-center relative group-hover:border-emerald-300 transition-colors shadow-2xs">
                        {course.thumbnail ? (
                          <VideoThumbnail
                            src={course.thumbnail}
                            title={course.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <BookOpen className="w-6 h-6 text-slate-400" />
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex items-center gap-1">
                          {course.isFeatured && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300/80 flex items-center gap-1 shadow-2xs">
                              <Sparkles className="w-2.5 h-2.5 text-amber-600 fill-amber-600" />
                              <span>مميزة</span>
                            </span>
                          )}
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                              course.isPublished
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200/60"
                                : "bg-amber-50 text-amber-800 border border-amber-200/60"
                            }`}
                          >
                            {course.isPublished ? "منشور" : "مسودة"}
                          </span>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                            course.level === "BEGINNER"
                              ? "bg-sky-50 text-sky-700 border border-sky-200/60"
                              : course.level === "INTERMEDIATE"
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200/60"
                              : "bg-purple-50 text-purple-700 border border-purple-200/60"
                          }`}
                        >
                          {course.level === "BEGINNER"
                            ? "مبتدئ"
                            : course.level === "INTERMEDIATE"
                            ? "متوسط"
                            : "متقدم"}
                        </span>
                      </div>
                    </div>

                    {/* Title & Description */}
                    <div className="space-y-1">
                      <h3
                        onClick={() => inspectCourse(course.id, true)}
                        className="font-extrabold text-base text-slate-900 group-hover:text-emerald-700 transition-colors cursor-pointer line-clamp-1"
                      >
                        {course.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed min-h-[36px]">
                        {course.description || "لا يوجد وصف مختصر لهذا المساق التعليمي."}
                      </p>
                    </div>

                    {/* Stats & Metadata Bar */}
                    <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-slate-50/80 rounded-xl border border-slate-100 text-center text-xs font-semibold">
                      <div>
                        <span className="text-[10px] text-slate-500 block">الوحدات</span>
                        <strong className="text-slate-800 text-xs">{course.totalModulesCount || 0}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">الدروس</span>
                        <strong className="text-slate-800 text-xs">{course.totalLessonsCount || 0}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">السعر</span>
                        <strong className="text-emerald-700 text-xs">{course.price > 0 ? formatPrice(course.price) : "مجاني"}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions Footer */}
                  <div className="px-5 py-3.5 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => inspectCourse(course.id, true)}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 shadow-2xs"
                    >
                      <Layers className="w-3.5 h-3.5 text-emerald-400" />
                      <span>إدارة المحتوى والمنهج</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleToggleFeaturedCourse(course)}
                        className={`p-2 rounded-lg transition-colors border ${
                          course.isFeatured
                            ? "text-amber-600 bg-amber-50 border-amber-300"
                            : "text-slate-400 hover:text-amber-600 hover:bg-amber-50 border-slate-200 bg-white"
                        }`}
                        title={course.isFeatured ? "إلغاء تمييز الدورة" : "تمييز الدورة لتظهر في الرئيسية"}
                      >
                        <Sparkles className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        onClick={() => handleOpenEditCourseModal(course)}
                        className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors border border-slate-200 bg-white"
                        title="تعديل"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDuplicateCourseClick(course.id)}
                        className="p-2 text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors border border-slate-200 bg-white"
                        title="تكرار"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteCourseClick(course.id, course.title)}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-rose-200 bg-white"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Server-Side Pagination Bar */}
          {!loading && paginationMeta.totalPages > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                <span>
                  عرض الصفحة <strong>{paginationMeta.currentPage}</strong> من <strong>{paginationMeta.totalPages}</strong> (إجمالي <strong>{paginationMeta.totalItems}</strong> مساق)
                </span>
                <div className="flex items-center gap-1.5 mr-2">
                  <span className="text-slate-400">عدد العناصر بالصفحة:</span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold rounded-lg px-2 py-1 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                  >
                    <option value={6}>6</option>
                    <option value={12}>12</option>
                    <option value={24}>24</option>
                    <option value={48}>48</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5 dir-rtl">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={!paginationMeta.hasPrevPage || loading}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1 shadow-2xs"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>السابق</span>
                </button>

                <div className="flex items-center gap-1 mx-1">
                  {Array.from({ length: paginationMeta.totalPages }, (_, i) => i + 1)
                    .filter((p) => Math.abs(p - paginationMeta.currentPage) <= 2 || p === 1 || p === paginationMeta.totalPages)
                    .map((p, idx, arr) => {
                      const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                      return (
                        <React.Fragment key={p}>
                          {showEllipsis && <span className="text-slate-400 text-xs px-1">...</span>}
                          <button
                            onClick={() => setPage(p)}
                            className={`w-8 h-8 rounded-xl font-bold text-xs transition-all flex items-center justify-center ${
                              paginationMeta.currentPage === p
                                ? "bg-slate-900 text-white shadow-2xs"
                                : "bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}
                </div>

                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={!paginationMeta.hasNextPage || loading}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1 shadow-2xs"
                >
                  <span>التالي</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- MODAL 1: CREATE / EDIT COURSE --- */}
      <Portal>
        {showCourseModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 border border-slate-200 shadow-xl my-8 dir-rtl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {editingCourse ? "تعديل بيانات المساق التعليمي" : "إنشاء مساق تعليمي جديد"}
                  </h3>
                </div>
                <button
                  onClick={() => setShowCourseModal(false)}
                  className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCourseSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">عنوان المساق / الدورة *</label>
                  <input
                    type="text"
                    required
                    value={courseForm.title}
                    onChange={(e) => {
                      const newTitle = e.target.value;
                      const autoSlug = newTitle
                        .toLowerCase()
                        .replace(/[^\w\u0621-\u064A\s-]/g, "")
                        .replace(/\s+/g, "-");
                      setCourseForm((prev) => ({
                        ...prev,
                        title: newTitle,
                        slug: editingCourse ? prev.slug : autoSlug,
                      }));
                    }}
                    placeholder="مثال: دبلوم احتراف تطوير تطبيقات الويب 2026"
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">الرابط الفرعي (Slug) *</label>
                    <input
                      type="text"
                      required
                      value={courseForm.slug}
                      onChange={(e) => setCourseForm((prev) => ({ ...prev, slug: e.target.value }))}
                      placeholder="web-dev-2026"
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none font-mono dir-ltr text-right"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">المستوى التعليمي</label>
                    <select
                      value={courseForm.level}
                      onChange={(e) =>
                        setCourseForm((prev) => ({
                          ...prev,
                          level: e.target.value as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
                        }))
                      }
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                    >
                      <option value="BEGINNER">مبتدئ (Beginner)</option>
                      <option value="INTERMEDIATE">متوسط (Intermediate)</option>
                      <option value="ADVANCED">متقدم (Advanced)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">رابط الصورة التوضيحية (Thumbnail URL)</label>
                    <button
                      type="button"
                      onClick={() => setIsCourseThumbnailPickerOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <FolderGit2 className="w-3.5 h-3.5" />
                      مستودع الأصول
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={courseForm.thumbnail}
                      onChange={(e) => setCourseForm((prev) => ({ ...prev, thumbnail: e.target.value }))}
                      placeholder="https://domain.com/images/course-cover.jpg"
                      className="w-full text-xs p-3 pr-9 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none font-mono dir-ltr text-right"
                    />
                    <ImageIcon className="w-4 h-4 absolute right-3 top-3.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الوصف المنهجي للمساق</label>
                  <textarea
                    rows={3}
                    value={courseForm.description}
                    onChange={(e) => setCourseForm((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="اكتب نبذة عن ما سيتعلمه الطالب في هذا المساق..."
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">سعر الاشتراك ({CURRENCY_CONFIG.symbol})</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={courseForm.price}
                      onChange={(e) => setCourseForm((prev) => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none font-bold text-emerald-800"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">ضع 0 لجعل المساق مجانياً تماماً</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">صلاحية ومدة الوصول</label>
                    <select
                      value={courseForm.accessDurationType}
                      onChange={(e) =>
                        setCourseForm((prev) => ({
                          ...prev,
                          accessDurationType: e.target.value as any,
                        }))
                      }
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white font-bold"
                    >
                      <option value="LIFETIME">مدى الحياة (Lifetime Access)</option>
                      <option value="MONTH_1">شهر واحد (30 يوماً)</option>
                      <option value="MONTH_6">6 أشهر (180 يوماً)</option>
                      <option value="YEAR_1">سنة كاملة (365 يوماً)</option>
                      <option value="CUSTOM">تحديد عدد أيام مخصص</option>
                    </select>
                  </div>
                </div>

                {courseForm.accessDurationType === "CUSTOM" && (
                  <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                    <label className="block text-xs font-bold text-amber-900 mb-1">عدد أيام الوصول المخصصة</label>
                    <input
                      type="number"
                      min="1"
                      value={courseForm.accessDurationDays || 30}
                      onChange={(e) =>
                        setCourseForm((prev) => ({
                          ...prev,
                          accessDurationDays: parseInt(e.target.value) || 30,
                        }))
                      }
                      className="w-full text-xs p-2.5 rounded-lg border border-amber-300 focus:ring-2 focus:ring-amber-500 outline-none bg-white font-bold"
                    />
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex items-center gap-2 cursor-pointer bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 hover:bg-slate-100/80 transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(courseForm.isPublished)}
                      onChange={(e) => setCourseForm((prev) => ({ ...prev, isPublished: e.target.checked }))}
                      className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800 select-none">نشر المساق فوراً</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer bg-amber-50/60 p-2.5 rounded-xl border border-amber-200/80 hover:bg-amber-100/60 transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(courseForm.isFeatured)}
                      onChange={(e) => setCourseForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                      className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-amber-900 flex items-center gap-1 select-none">
                      <span>دورة مميزة ⭐</span>
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 hover:bg-slate-100/80 transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(courseForm.isCertificateEnabled)}
                      onChange={(e) => setCourseForm((prev) => ({ ...prev, isCertificateEnabled: e.target.checked }))}
                      className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800 select-none">تفعيل الشهادات 🎓</span>
                  </label>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCourseModal(false)}
                    className="px-4 py-2.5 text-slate-600 font-bold text-xs hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2"
                  >
                    {actionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingCourse ? "حفظ التغييرات" : "إنشاء المساق"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* --- MODAL 2: CREATE / EDIT MODULE --- */}
      <Portal>
        {showModuleModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 border border-slate-200 shadow-xl my-8 dir-rtl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                    <Layers className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {editingModule ? "تعديل بيانات الوحدة الدراسية" : "إضافة وحدة دراسية جديدة"}
                  </h3>
                </div>
                <button
                  onClick={() => setShowModuleModal(false)}
                  className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleModuleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الوحدة الدراسية *</label>
                  <input
                    type="text"
                    required
                    value={moduleForm.title}
                    onChange={(e) => setModuleForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="مثال: الفصل الأول - أساسيات البرمجة والمفاهيم الجوهرية"
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">وصف مختصر للوحدة (اختياري)</label>
                  <textarea
                    rows={3}
                    value={moduleForm.description}
                    onChange={(e) => setModuleForm((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="اكتب توضيحاً سريعاً لأهداف هذه الوحدة..."
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ترتيب الظهور (Order Index)</label>
                  <input
                    type="number"
                    min="1"
                    value={moduleForm.sortOrder}
                    onChange={(e) => setModuleForm((prev) => ({ ...prev, sortOrder: parseInt(e.target.value) || 1 }))}
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                  />
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModuleModal(false)}
                    className="px-4 py-2.5 text-slate-600 font-bold text-xs hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2"
                  >
                    {actionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingModule ? "حفظ التعديلات" : "إضافة الوحدة"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* --- MODAL 3: CREATE / EDIT LESSON (PROFESSIONAL MODAL) --- */}
      <Portal>
        {showLessonModal && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200 shadow-2xl my-8 dir-rtl overflow-hidden">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl shadow-xs">
                    <Video className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-lg text-slate-900">
                      {editingLesson ? "تعديل بيـانات درس الفيـديو" : "إضـافـة درس فيـديو جديـد"}
                    </h3>
                    <p className="text-xs text-slate-500">
                      تخصيص عنوان الدرس، اختيار مزود البث، وتجربة المعاينة الحية عبر المنصة
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLessonModal(false)}
                  className="p-2 hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleLessonSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Section 1: Basic Information */}
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
                    <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-emerald-600" />
                      <span>البيانات الأساسية للدرس</span>
                    </h4>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      المعلومات العامة
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-9">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        عنوان الدرس *
                      </label>
                      <input
                        type="text"
                        required
                        value={lessonForm.title}
                        onChange={(e) => setLessonForm((prev) => ({ ...prev, title: e.target.value }))}
                        placeholder="مثال: الدرس 1 - تهيئة بيئة العمل والمكتبات الأساسية"
                        className="w-full text-xs font-bold p-3 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ترتيب الدرس
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={lessonForm.sortOrder}
                        onChange={(e) =>
                          setLessonForm((prev) => ({ ...prev, sortOrder: parseInt(e.target.value) || 1 }))
                        }
                        className="w-full text-xs text-center font-bold p-3 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      وصف أو ملاحظات الدرس
                    </label>
                    <textarea
                      rows={2}
                      value={lessonForm.description}
                      onChange={(e) => setLessonForm((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="تفاصيل الدرس، أهداف التعلم، ومحتوى الملفات المرفقة إن وجدت..."
                      className="w-full text-xs p-3 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200/60">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={lessonForm.isPreview}
                        onChange={(e) => setLessonForm((prev) => ({ ...prev, isPreview: e.target.checked }))}
                        className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                      />
                      <span className="text-xs font-bold text-slate-800">
                        السماح بالمعاينة المجانية للدرس قبل الاشتراك (Free Preview Lesson)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Section 2: Video Provider Architecture Form */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2 px-1">
                    <Video className="w-4 h-4 text-amber-600" />
                    <span>تكوين مصدر ومزود فيديو الدرس (VaaS & Video Streaming)</span>
                  </h4>
                  <VideoProviderForm
                    value={{
                      videoProvider: lessonForm.videoProvider as any,
                      videoId: lessonForm.videoId,
                      videoLibraryId: lessonForm.videoLibraryId,
                      durationSeconds: lessonForm.durationSeconds,
                    }}
                    onChange={(data) => {
                      setLessonForm((prev) => ({
                        ...prev,
                        videoProvider: data.videoProvider,
                        videoId: data.videoId,
                        videoLibraryId: data.videoLibraryId || "",
                        durationSeconds: data.durationSeconds,
                      }));
                    }}
                    lessonTitle={lessonForm.title || "درس جديد"}
                    disabled={actionLoading}
                  />
                </div>

                {/* Modal Footer */}
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-400 font-medium">
                    * يرجى التثبت من وجود معرف فيديو صالح ومستقر قبل الحفظ.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLessonModal(false)}
                      className="px-5 py-2.5 text-slate-600 font-bold text-xs hover:bg-slate-100 rounded-xl transition-colors"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                    >
                      {actionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <span>{editingLesson ? "حفظ التغييرات" : "إضافة الدرس"}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </Portal>

      {/* --- MODAL 4: VIDEO PREVIEW PLAYER --- */}
      <Portal>
        {previewLesson && (
          <div className="fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-slate-900 text-white rounded-3xl max-w-3xl w-full p-6 space-y-4 border border-slate-800 shadow-2xl dir-rtl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
                    <PlayCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-white">{previewLesson.title}</h3>
                    <p className="text-xs text-slate-400 font-mono">
                      Provider: {previewLesson.videoProvider || "BUNNY_STREAM"} | Library: {previewLesson.videoLibraryId || "N/A"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setPreviewLesson(null)}
                  className="p-1.5 hover:bg-white/10 text-slate-400 hover:text-white rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="rounded-2xl overflow-hidden bg-black aspect-video border border-slate-800 relative">
                <SecureVideoPlayer
                  lessonId={previewLesson.id}
                  lessonTitle={previewLesson.title}
                  videoId={previewLesson.videoId}
                  videoProvider={previewLesson.videoProvider}
                  videoLibraryId={previewLesson.videoLibraryId}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-2">
                <span>المدة: {formatSecondsToRuntime(previewLesson.durationSeconds || 0)}</span>
                <button
                  onClick={() => setPreviewLesson(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors"
                >
                  إغلاق النافذة
                </button>
              </div>
            </div>
          </div>
        )}
      </Portal>

      {isCourseThumbnailPickerOpen && (
        <MediaPickerModal
          isOpen={isCourseThumbnailPickerOpen}
          onClose={() => setIsCourseThumbnailPickerOpen(false)}
          allowedTypes={["IMAGE"]}
          title="اختر صورة غلاف المساق التعليمي من مستودع الأصول"
          onSelect={(asset) => {
            const selectedUrl = asset.url || asset.thumbnailUrl || "";
            if (selectedUrl) {
              setCourseForm((prev) => ({ ...prev, thumbnail: selectedUrl }));
              toast("تم تطبيق صورة غلاف المساق من مستودع الأصول بنجاح", "success");
            }
            setIsCourseThumbnailPickerOpen(false);
          }}
        />
      )}
    </div>
  );
};
