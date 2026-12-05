import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import useSWR from "swr";
import {
  Play,
  Lock,
  Unlock,
  CheckCircle2,
  ShieldCheck,
  Clock,
  BookOpen,
  Award,
  ChevronLeft,
  ChevronDown,
  Sparkles,
  AlertCircle,
  RefreshCw,
  ShoppingBag,
  Star,
  Users,
  FileCheck,
  PartyPopper,
  Check,
  X,
  FileText,
  HelpCircle,
  Heart
} from "lucide-react";
import { cn } from "@client/lib/utils";
import { lmsService, CourseDetail, LessonItem } from "../../services/lmsService";
import { SecureVideoPlayer } from "../../components/lms/SecureVideoPlayer";
import { VideoThumbnail } from "../../components/media/VideoThumbnail";
import { CertificateViewer } from "../../components/lms/CertificateViewer";
import { useAuth } from "../../context/AuthContext";
import { useStore } from "../../context/StoreContext";
import { formatPrice } from "../../utils/priceUtils";
import { useUi } from "@client/context/UiContext";
import { SeoHead } from "@client/components/SeoHead";
import { swrKeys } from "@client/lib/swrKeys";

export const LmsCourseDetail: React.FC = () => {
  const { toast } = useUi();
  const { slugOrId } = useParams<{ slugOrId: string }>();
  const { user } = useAuth();
  const { cart, addCourseToCart, wishlist, toggleWishlist } = useStore();
  const navigate = useNavigate();

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;
  const initialCourse = initialSsrData?.courseDetail && (initialSsrData.courseDetail.slug === slugOrId || initialSsrData.courseDetail.id === slugOrId)
    ? initialSsrData.courseDetail as any
    : null;

  const courseKey = slugOrId ? swrKeys.courseDetail(slugOrId) : null;
  const { data: courseResponse, isLoading: swrLoading, error: swrError, mutate: mutateCourse } = useSWR(
    courseKey,
    () => lmsService.getCourseDetails(slugOrId!),
    {
      fallbackData: initialCourse ? { course: initialCourse } : undefined,
      revalidateOnMount: !initialCourse,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000
    }
  );

  const course: CourseDetail | null = courseResponse?.course || initialCourse;
  const loading = !course && swrLoading;
  const error = swrError ? (swrError.message || "حدث خطأ أثناء تحميل تفاصيل الدورة.") : null;

  const getInitialLesson = (c: any): LessonItem | null => {
    if (!c?.modules?.length) return null;
    if (c.isEnrolled) return c.modules[0]?.lessons?.[0] || null;
    for (const mod of c.modules) {
      if (mod.lessons?.length > 0) {
        const preview = mod.lessons.find((l: any) => l.isPreview);
        if (preview) return preview;
      }
    }
    return c.modules[0]?.lessons?.[0] || null;
  };

  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(() => getInitialLesson(initialCourse));
  const [enrolling, setEnrolling] = useState<boolean>(false);
  const [enrollSuccessMessage, setEnrollSuccessMessage] = useState<string | null>(null);
  const [addedNotice, setAddedNotice] = useState<boolean>(false);

  // Student Progress & Completion State
  const [completionStatus, setCompletionStatus] = useState<any>(null);
  const [markingProgress, setMarkingProgress] = useState<boolean>(false);
  const [showCelebrationModal, setShowCelebrationModal] = useState<boolean>(false);
  const [showSurveyModal, setShowSurveyModal] = useState<boolean>(false);
  const [surveyRating, setSurveyRating] = useState<number>(5);
  const [contentQualityRating, setContentQualityRating] = useState<number>(5);
  const [instructorRating, setInstructorRating] = useState<number>(5);
  const [surveyFeedback, setSurveyFeedback] = useState<string>("");
  const [submittingSurvey, setSubmittingSurvey] = useState<boolean>(false);

  // Reviews Data synthesized from course or lazy loaded
  const [publicReviewsData, setPublicReviewsData] = useState<{
    reviews: any[];
    summary: {
      totalCount: number;
      avgRating: number;
      avgContentQuality: number;
      avgInstructor: number;
      ratingDistribution: Record<number, number>;
    };
  } | null>(() => {
    if (initialCourse?.surveyResponses && initialCourse.surveyResponses.length > 0) {
      const revs = initialCourse.surveyResponses;
      const count = initialCourse._count?.surveyResponses || revs.length;
      const avg = revs.reduce((acc: number, r: any) => acc + (r.rating || 5), 0) / revs.length;
      return {
        reviews: revs,
        summary: {
          totalCount: count,
          avgRating: Number(avg.toFixed(1)),
          avgContentQuality: 5,
          avgInstructor: 5,
          ratingDistribution: { 5: count, 4: 0, 3: 0, 2: 0, 1: 0 }
        }
      };
    }
    return null;
  });

  useEffect(() => {
    if (course && !activeLesson) {
      setActiveLesson(getInitialLesson(course));
    }
  }, [course]);

  useEffect(() => {
    if (course?.id && user) {
      fetchCompletionStatus(course.id);
    }
  }, [course?.id, user]);

  const fetchPublicReviews = async (courseId: string) => {
    try {
      const data = await lmsService.getPublicReviews(courseId);
      setPublicReviewsData(data);
    } catch (err) {
      console.error("Failed to fetch public reviews:", err);
    }
  };

  const fetchCompletionStatus = async (courseId: string) => {
    try {
      const status = await lmsService.getCompletionStatus(courseId);
      setCompletionStatus(status);
    } catch (err) {
      console.error("Failed to fetch completion status:", err);
    }
  };

  const isLessonLocked = (lesson: LessonItem | null): boolean => {
    if (!lesson) return true;
    if (user?.role === "SUPER_ADMIN" || user?.role === "ADMIN") return false;
    if (course?.isEnrolled) return false;
    if (lesson.isPreview && (lesson.isLocked === false || typeof lesson.isLocked === "undefined")) return false;
    return true;
  };

  const fetchCourse = async () => {
    await mutateCourse();
  };

  const handleEnroll = () => {
    if (!course) return;
    addCourseToCart({
      id: course.id,
      title: course.title,
      price: course.price,
      thumbnail: course.thumbnailUrl
    });
    navigate("/checkout");
  };

  const handleMarkLessonComplete = async (lessonId: string) => {
    if (!course?.id || !user) return;
    try {
      setMarkingProgress(true);
      const res = await lmsService.recordLessonProgress({
        courseId: course.id,
        lessonId,
        watchTimeSeconds: activeLesson?.durationSeconds || 600,
        isCompleted: true,
      });

      if (res.completionResult) {
        const wasAlreadyCompleted = Boolean(completionStatus?.isCompleted);
        setCompletionStatus(res.completionResult);
        if (res.completionResult.isCompleted && !wasAlreadyCompleted) {
          setShowCelebrationModal(true);
        }
      }
    } catch (err: any) {
      console.error("Failed to mark lesson complete:", err);
      toast(err.message || "فشل في تسجيل إكمال الدرس", "error");
    } finally {
      setMarkingProgress(false);
    }
  };

  const handleSurveySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course?.id || !user) return;
    try {
      setSubmittingSurvey(true);
      const res = await lmsService.submitSurvey({
        courseId: course.id,
        rating: surveyRating,
        contentQualityRating,
        instructorRating,
        feedback: surveyFeedback,
      });

      if (res.completionResult) {
        const wasAlreadyCompleted = Boolean(completionStatus?.isCompleted);
        setCompletionStatus(res.completionResult);
        if (res.completionResult.isCompleted && !wasAlreadyCompleted) {
          setShowCelebrationModal(true);
        }
      }
      setShowSurveyModal(false);
      toast("شكرًا لك! تم تسجيل تقييمك واستبيانك للدورة بنجاح.", "success");
      fetchPublicReviews(course.id);
      fetchCompletionStatus(course.id);
    } catch (err: any) {
      console.error("Failed to submit survey:", err);
      toast(err.message || "فشل في حفظ التقييم والاستبيان", "error");
    } finally {
      setSubmittingSurvey(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0e0e0e] text-slate-100 flex flex-col items-center justify-center p-6" dir="rtl">
        <SeoHead
          title={undefined}
          robots="index, follow"
        />
        <div className="w-12 h-12 border-4 border-[#fbd700]/20 border-t-[#fbd700] rounded-full animate-spin mb-4" />
        <p className="text-sm text-slate-400 font-medium">جاري تحميل تفاصيل الدورة التدريبية...</p>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="min-h-screen bg-[#0e0e0e] text-slate-100 flex flex-col items-center justify-center p-6 text-center" dir="rtl">
        <SeoHead
          title="الدورة غير متوفرة"
          robots="noindex, nofollow"
        />
        <AlertCircle className="w-16 h-16 text-rose-500 mb-4" />
        <h2 className="text-2xl font-bold mb-2 text-white">تعذر فتح الدورة</h2>
        <p className="text-sm text-slate-400 max-w-md mb-6">{error || "الدورة غير موجودة"}</p>
        <Link
          to="/courses"
          className="px-6 py-2.5 bg-[#1a1a1a] hover:bg-[#252525] border border-[#fbd700]/40 text-[#fbd700] hover:text-white rounded-2xl text-sm font-bold transition-all shadow-sm"
        >
          العودة لقائمة الدورات
        </Link>
      </div>
    );
  }

  const canTakeSurvey = Boolean(
    course?.isEnrolled &&
    completionStatus &&
    (
      completionStatus.isCompleted ||
      (completionStatus.progressPercentage || 0) >= 100 ||
      (completionStatus.totalLessonsCount > 0 && completionStatus.completedLessonsCount >= completionStatus.totalLessonsCount)
    )
  );

  const formatDurationArabic = (seconds?: number) => {
    if (!seconds || seconds <= 0) return "محتوى متعدد الدروس";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0 && minutes > 0) {
      return `${hours} ساعة و ${minutes} دقيقة`;
    } else if (hours > 0) {
      return `${hours} ساعة`;
    } else {
      return `${minutes} دقيقة`;
    }
  };

  const totalLessonsCount = course.totalLessonsCount || course.modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0);
  const totalDurationSecs = course.totalDurationSeconds || course.modules.reduce((sum, m) => sum + (m.lessons || []).reduce((lSum, les) => lSum + (les.durationSeconds || 0), 0), 0);

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-slate-100 font-sans pb-20 dir-rtl relative overflow-hidden">
      {/* Background Ambient Effects */}
      <div className="absolute inset-0 tech-grid-pattern opacity-15 pointer-events-none z-0" />
      <div className="absolute top-1/4 -right-40 w-96 h-96 bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/3 -left-40 w-96 h-96 bg-purple-600/5 rounded-full blur-3xl pointer-events-none" />

      <SeoHead
        title={`${course.title} | دورة تدريبية معتمدة`}
        description={course.description?.slice(0, 160) || `دورة ${course.title} مع تدريب تطبيقي وشهادة معتمدة.`}
        image={course.thumbnail || course.thumbnailUrl}
        type="article"
      />

      {/* Top Breadcrumb Header */}
      <div className="bg-[#121212]/90 backdrop-blur-md border-b border-[#242424] py-3.5 px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-400">
          <div className="flex items-center gap-2 overflow-hidden">
            <Link to="/courses" className="text-slate-400 hover:text-[#fbd700] transition-colors font-medium shrink-0">
              الدورات التدريبية
            </Link>
            <ChevronLeft className="w-4 h-4 text-slate-600 shrink-0 rtl:rotate-180" />
            <span className="text-white font-bold truncate">{course.title}</span>
          </div>
          <div className="flex items-center gap-2 bg-[#181818] px-3.5 py-1.5 rounded-full border border-emerald-500/30 text-emerald-400 font-bold text-xs shrink-0 shadow-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>محتوى تعليمي مشفر ومحمي</span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6 relative z-10">
        {/* Course Hero Banner Card */}
        <div className="bg-[#141414] rounded-3xl border border-[#262626] p-6 sm:p-8 shadow-xl relative overflow-hidden hover:border-[#fbd700]/30 transition-colors">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Course Thumbnail Image Column */}
            <div className="md:col-span-4 relative group">
              <div className="relative aspect-video sm:aspect-4/3 rounded-2xl overflow-hidden border border-[#282828] shadow-lg bg-[#181818]">
                {course.thumbnail || course.thumbnailUrl ? (
                  <VideoThumbnail
                    src={course.thumbnail || course.thumbnailUrl}
                    title={course.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-tr from-[#161616] via-[#202020] to-[#161616] flex items-center justify-center text-slate-500">
                    <BookOpen className="w-12 h-12 text-slate-600" />
                  </div>
                )}
                {/* Level Badge Overlay */}
                <div className="absolute top-3 right-3 bg-black/80 backdrop-blur-md text-white text-[10px] font-black px-3 py-1 rounded-full border border-white/20">
                  {course.level === 'BEGINNER' ? 'مستوى مبتدئ' : course.level === 'INTERMEDIATE' ? 'مستوى متوسط' : 'مستوى متقدم'}
                </div>

                {course.price === 0 && (
                  <div className="absolute top-3 left-3 bg-emerald-600 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-sm">
                    دورة مجانية
                  </div>
                )}
              </div>
            </div>

            {/* Course Info Column */}
            <div className="md:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3.5 py-1 bg-[#1c1c1c] text-[#fbd700] border border-[#fbd700]/40 rounded-full text-xs font-black shadow-xs">
                  مساق تدريبي متكامل
                </span>
                {course.rating !== undefined && course.rating > 0 && (
                  <div className="flex items-center gap-1 bg-[#181818] text-[#fbd700] border border-[#282828] px-2.5 py-1 rounded-full text-xs font-black">
                    <Star className="w-3.5 h-3.5 fill-[#fbd700] text-[#fbd700]" />
                    <span>{course.rating.toFixed(1)}</span>
                    <span className="text-slate-400 text-[11px] font-medium">({course.reviewsCount || 0} تقييم)</span>
                  </div>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight tracking-tight">
                {course.title}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-3 font-medium">
                {course.description}
              </p>

              {/* Public Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-3 border-t border-[#262626] text-xs font-semibold text-slate-300">
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#181818] border border-[#282828]">
                  <Users className="w-4 h-4 text-[#fbd700] shrink-0" />
                  <div>
                    <span className="block text-[10px] text-slate-400 font-normal">الطلاب المسجلون</span>
                    <span className="font-bold text-white font-mono">{course.studentsCount || 0} طالب</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#181818] border border-[#282828]">
                  <BookOpen className="w-4 h-4 text-[#fbd700] shrink-0" />
                  <div>
                    <span className="block text-[10px] text-slate-400 font-normal">المحتوى التعليمي</span>
                    <span className="font-bold text-white">{course.modules.length} وحدات • {totalLessonsCount} درساً</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#181818] border border-[#282828]">
                  <Clock className="w-4 h-4 text-[#fbd700] shrink-0" />
                  <div>
                    <span className="block text-[10px] text-slate-400 font-normal">مدة الدراسة الشاملة</span>
                    <span className="font-bold text-white">{formatDurationArabic(totalDurationSecs)}</span>
                  </div>
                </div>

                {course.isCertificateEnabled && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#181818] border border-[#282828]">
                    <Award className="w-4 h-4 text-[#fbd700] shrink-0" />
                    <div>
                      <span className="block text-[10px] text-slate-400 font-normal">الشهادة المعتمدة</span>
                      <span className="font-bold text-white">شهادة متوفرة</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Instructor Mini Badge */}
              {course.instructor && (
                <div className="flex items-center gap-3 pt-2">
                  <div className="w-8 h-8 rounded-full bg-[#202020] border border-[#333] overflow-hidden flex items-center justify-center text-xs font-bold text-[#fbd700] shrink-0">
                    {course.instructor.avatar ? (
                      <img src={course.instructor.avatar} alt={course.instructor.name} className="w-full h-full object-cover" />
                    ) : (
                      course.instructor.name.charAt(0)
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium block">مدرب ومعدّ المساق:</span>
                    <span className="text-xs font-bold text-white">{course.instructor.name}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Accreditation Header Banner if enabled */}
        {(course.accreditationBadgeEnabled || completionStatus?.accreditationInfo?.badgeEnabled) && (
          <div className="bg-gradient-to-r from-[#181818] via-[#241f10] to-[#181818] text-white p-5 rounded-3xl shadow-xl border border-[#fbd700]/40 flex flex-wrap items-center justify-between gap-4 dir-rtl">
            <div className="flex items-center gap-4">
              {course.accreditationLogoUrl || completionStatus?.accreditationInfo?.logoUrl ? (
                <img
                  src={course.accreditationLogoUrl || completionStatus?.accreditationInfo?.logoUrl}
                  alt="Accreditation"
                  className="w-12 h-12 object-contain rounded-xl bg-white/10 p-1.5 border border-[#fbd700]/30 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#fbd700]/20 border border-[#fbd700]/30 flex items-center justify-center text-[#fbd700] shrink-0">
                  <Award className="w-7 h-7" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black text-[#fbd700] uppercase tracking-widest bg-[#fbd700]/20 px-2.5 py-0.5 rounded-full border border-[#fbd700]/30">
                    برنامج معتمد أكاديمياً
                  </span>
                </div>
                <h3 className="text-base font-black text-white mt-1">
                  {course.accreditationTitle || completionStatus?.accreditationInfo?.title || "دورة معتمدة بشهادة موثقة ورقم مسلسل للتحقق"}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-200 bg-[#161616] px-3.5 py-1.5 rounded-xl border border-[#282828] flex items-center gap-1.5 shadow-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>اعتماد أكاديمي وشهادة موثقة</span>
              </span>
            </div>
          </div>
        )}

        {/* Main Grid: Video Player area + Playlist Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Player & Active Lesson Info (2 cols) */}
          <div className="lg:col-span-2 space-y-6">
            {activeLesson ? (
              <div>
                {!isLessonLocked(activeLesson) ? (
                  <div>
                    {activeLesson.isPreview && !course.isEnrolled && (
                      <div className="bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 p-3.5 rounded-2xl mb-3 flex flex-wrap items-center justify-between gap-2 dir-rtl shadow-xs">
                        <div className="flex items-center gap-2.5">
                          <div className="p-1.5 bg-emerald-900/80 rounded-lg text-emerald-400 shrink-0">
                            <Sparkles className="w-4 h-4 animate-pulse" />
                          </div>
                          <div>
                            <span className="text-xs font-black block">عينة فيديو للمعاينة المجانية</span>
                            <span className="text-[11px] text-emerald-300 font-medium">{activeLesson.title}</span>
                          </div>
                        </div>
                        <span className="text-[10px] bg-emerald-600 text-white px-3 py-1 rounded-full font-extrabold shadow-2xs">
                          معاينة زائر
                        </span>
                      </div>
                    )}

                    <SecureVideoPlayer
                      lessonId={activeLesson.id}
                      lessonTitle={activeLesson.title}
                      thumbnailUrl={activeLesson.thumbnailUrl || course.thumbnail || course.thumbnailUrl}
                      videoId={activeLesson.videoId || undefined}
                      videoProvider={activeLesson.videoProvider || undefined}
                      videoLibraryId={activeLesson.videoLibraryId || undefined}
                      isLocked={false}
                      isEnrolled={Boolean(course.isEnrolled)}
                      onEnroll={handleEnroll}
                      price={course.price}
                    />
                  </div>
                ) : (
                  <SecureVideoPlayer
                    lessonId={activeLesson.id}
                    lessonTitle={activeLesson.title}
                    thumbnailUrl={activeLesson.thumbnailUrl || course.thumbnail || course.thumbnailUrl}
                    isLocked={true}
                    isEnrolled={Boolean(course.isEnrolled)}
                    onEnroll={handleEnroll}
                    price={course.price}
                  />
                )}

                {/* Active Lesson Header info & Mark Completed Button */}
                <div className="mt-4 bg-[#141414] p-6 rounded-3xl border border-[#262626] shadow-lg space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-black text-[#fbd700] bg-[#1a1a1a] px-2.5 py-0.5 rounded-md border border-[#fbd700]/40">
                          الدرس المختار
                        </span>
                        {activeLesson.isPreview && (
                          <span className="text-xs font-black text-emerald-400 bg-emerald-950/60 px-2.5 py-0.5 rounded-md border border-emerald-500/40">
                            معاينة مجانية
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl font-bold text-white">{activeLesson.title}</h2>
                      {activeLesson.description && (
                        <p className="text-sm text-slate-300 leading-relaxed mt-1">{activeLesson.description}</p>
                      )}
                    </div>

                    {course.isEnrolled && !activeLesson.isLocked && (() => {
                      const isCompleted = completionStatus?.completedLessonIds?.includes(activeLesson.id);
                      return (
                        <button
                          onClick={() => handleMarkLessonComplete(activeLesson.id)}
                          disabled={markingProgress}
                          className={`px-5 py-2.5 font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-2 shrink-0 disabled:opacity-50 cursor-pointer ${
                            isCompleted
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                              : "bg-[#fbd700] hover:bg-[#e5c400] text-black font-black"
                          }`}
                        >
                          {markingProgress ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          <span>{isCompleted ? "الدرس مكتمل (إعادة التحديد)" : "تحديد الدرس كمكتمل"}</span>
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full aspect-video bg-[#141414] rounded-3xl border border-[#262626] flex flex-col items-center justify-center text-slate-400 p-6 text-center space-y-3 shadow-lg">
                <BookOpen className="w-12 h-12 text-slate-600" />
                <p className="text-sm font-bold text-slate-300">اختر درساً من منهاج الدورة المتاح لمشاهدته</p>
              </div>
            )}

            {/* Course Overview & Detailed Description */}
            <div className="bg-[#141414] p-6 sm:p-8 rounded-3xl border border-[#262626] shadow-xl space-y-6">
              <div>
                <h3 className="text-xl font-black text-white border-b border-[#262626] pb-3">الوصف التفصيلي للدورة التدريبية</h3>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line mt-4 font-medium">{course.description}</p>
              </div>

              {/* Course Features Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#262626]">
                <div className="p-4 rounded-2xl bg-[#181818] border border-[#282828] flex items-start gap-3">
                  <div className="p-2 bg-[#fbd700]/10 text-[#fbd700] rounded-xl shrink-0 border border-[#fbd700]/20">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">منهاج شامل ومحدث</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">يتضمن {course.modules.length} وحدات متدرجة تضم {totalLessonsCount} درساً تطبيقياً.</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#181818] border border-[#282828] flex items-start gap-3">
                  <div className="p-2 bg-emerald-950/60 text-emerald-400 rounded-xl shrink-0 border border-emerald-500/30">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">بث فيديو عالي الدقة</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">مشغّل مخصص مشفر يدعم العلامات المائية والحماية.</p>
                  </div>
                </div>

                {course.isCertificateEnabled && (
                  <div className="p-4 rounded-2xl bg-[#181818] border border-[#282828] flex items-start gap-3">
                    <div className="p-2 bg-[#fbd700]/10 text-[#fbd700] rounded-xl shrink-0 border border-[#fbd700]/20">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">شهادة إتمام معتمدة</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">تصدر الشهادة بباركود ورقم موثق فور استكمال الدروس.</p>
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-[#181818] border border-[#282828] flex items-start gap-3">
                  <div className="p-2 bg-purple-950/60 text-purple-400 rounded-xl shrink-0 border border-purple-500/30">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">صلاحية الوصول</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {course.accessDurationType === "MONTH_1" ? "شهر واحد (30 يوم)" :
                       course.accessDurationType === "MONTH_6" ? "6 أشهر (180 يوم)" :
                       course.accessDurationType === "YEAR_1" ? "سنة واحدة (365 يوم)" :
                       course.accessDurationType === "CUSTOM" ? `${course.accessDurationDays || 30} يوماً` :
                       "وصول مدى الحياة (Lifetime Access)"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Progress Tracking & Course Playlist */}
          <div className="space-y-6">
            {/* Student Progress Widget */}
            {course.isEnrolled && completionStatus && (
              <div className="bg-[#141414] p-5 rounded-3xl border border-[#262626] shadow-xl space-y-4 dir-rtl">
                <div className="flex items-center justify-between border-b border-[#262626] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-[#fbd700]/10 text-[#fbd700] rounded-lg border border-[#fbd700]/30">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-black text-white">حالة تقدم الطالب والشروط</span>
                  </div>
                  <span className={`text-xs font-mono font-black ${completionStatus.isCompleted ? "text-emerald-400" : "text-[#fbd700]"}`}>
                    {completionStatus.progressPercentage || 0}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="w-full h-2.5 bg-[#1e1e1e] rounded-full overflow-hidden border border-[#2a2a2a]">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        completionStatus.isCompleted ? "bg-emerald-500" : "bg-[#fbd700]"
                      }`}
                      style={{ width: `${completionStatus.progressPercentage || 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 pt-1 font-mono">
                    <span>إكمال الدروس:</span>
                    <span>{completionStatus.completedLessonsCount || 0} / {completionStatus.totalLessonsCount || 0} درساً</span>
                  </div>
                </div>

                {/* Checklist Requirements */}
                {completionStatus.criteriaChecklist && completionStatus.criteriaChecklist.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#262626]">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">معايير إصدار الشهادة:</span>
                    {completionStatus.criteriaChecklist.map((c: any) => (
                      <div key={c.key} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#181818] border border-[#282828]">
                        <div className="flex items-center gap-2">
                          {c.satisfied ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-[#fbd700] shrink-0" />
                          )}
                          <span className={`font-semibold ${c.satisfied ? "text-slate-200" : "text-slate-400"}`}>
                            {c.title}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-slate-400">
                          {c.current}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick Action for Survey if required or available */}
                <div className="pt-2">
                  {canTakeSurvey ? (
                    <button
                      onClick={() => setShowSurveyModal(true)}
                      className="w-full py-2.5 bg-[#181818] hover:bg-[#222] text-[#fbd700] border border-[#fbd700]/30 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Star className="w-3.5 h-3.5 text-[#fbd700] fill-[#fbd700]" />
                      <span>تقييم الدورة وتقديم الاستبيان</span>
                    </button>
                  ) : (
                    <div className="space-y-1">
                      <button
                        disabled
                        className="w-full py-2.5 bg-[#181818] text-slate-500 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-not-allowed border border-[#262626]"
                        title="يتاح تقديم الاستبيان والتقييم بعد إكمال جميع دروس الدورة"
                      >
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                        <span>تقييم الدورة والاستبيان (مغلق)</span>
                      </button>
                      <p className="text-[10px] text-slate-500 text-center">
                        يتاح الاستبيان بعد إكمال جميع دروس الدورة ({completionStatus?.completedLessonsCount || 0}/{completionStatus?.totalLessonsCount || 0})
                      </p>
                    </div>
                  )}
                </div>

                {/* Certificate Claim/View CTA Button */}
                {(completionStatus.isCertificateEnabled ?? (course.isCertificateEnabled ?? false)) ? (
                  completionStatus.isCompleted ? (
                    <button
                      onClick={() => setShowCelebrationModal(true)}
                      className="w-full py-3 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-xl shadow-[0_0_20px_rgba(251,215,0,0.25)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Award className="w-4 h-4 text-black" />
                      <span>عرض وتحميل الشهادة المعتمدة</span>
                    </button>
                  ) : (
                    <div className="p-3 bg-[#181818] border border-[#282828] text-slate-400 text-xs rounded-xl font-medium text-center">
                      أكمل جميع متطلبات الدورة لإصدار شهادتك المعتمدة تلقائياً.
                    </div>
                  )
                ) : null}
              </div>
            )}

            {/* Enrollment Banner Box */}
            <div className="bg-[#141414] p-6 rounded-3xl border border-[#262626] shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">حالة الاشتراك</span>
                {(() => {
                  const enrollment = course.enrollmentDetails || course.enrollment;
                  if (course.isEnrolled) {
                    if (enrollment && !enrollment.isLifetime && enrollment.expiresAt) {
                      const expDate = new Date(enrollment.expiresAt);
                      const daysLeft = enrollment.daysRemaining ?? Math.max(0, Math.ceil((expDate.getTime() - Date.now()) / (1000 * 3600 * 24)));
                      return (
                        <div className="space-y-1.5 text-right">
                          <span className="px-3 py-1 bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 rounded-full text-xs font-bold flex items-center gap-1 inline-flex">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>مشترك ومفعل</span>
                          </span>
                          <div className="text-xs text-slate-400 font-medium pt-1">
                            <div>صلاحية الاشتراك تنتهي في: <strong className="text-white font-bold">{expDate.toLocaleDateString("ar-EG", { year: 'numeric', month: 'long', day: 'numeric' })}</strong></div>
                            <div className="text-teal-400 font-bold text-[11px] mt-0.5">
                              متبقي لك {daysLeft} {daysLeft === 1 ? 'يوم واحد' : daysLeft === 2 ? 'يومان' : 'أيام'}
                            </div>
                          </div>
                        </div>
                      );
                    } else if (enrollment && enrollment.isLifetime) {
                      return (
                        <div className="space-y-1.5 text-right">
                          <span className="px-3 py-1 bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 rounded-full text-xs font-bold flex items-center gap-1 inline-flex">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>مشترك ومفعل</span>
                          </span>
                          <p className="text-xs text-emerald-400 font-bold pt-1">
                            وصول دائم ومستمر (Lifetime Access)
                          </p>
                        </div>
                      );
                    } else {
                      return (
                        <div className="space-y-1.5 text-right">
                          <span className="px-3 py-1 bg-purple-950/60 text-purple-400 border border-purple-500/40 rounded-full text-xs font-bold flex items-center gap-1 inline-flex">
                            <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                            <span>وصول إداري / مدرب</span>
                          </span>
                          <p className="text-xs text-purple-400 font-medium pt-0.5">
                            وصول كامل دون قيود زمنيّة
                          </p>
                        </div>
                      );
                    }
                  } else if (enrollment) {
                    if (enrollment.status === "SUSPENDED") {
                      return (
                        <span className="px-3 py-1 bg-rose-950/60 text-rose-400 border border-rose-500/40 rounded-full text-xs font-bold flex items-center gap-1 inline-flex">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>الاشتراك موقوف مؤقتاً</span>
                        </span>
                      );
                    } else if ((enrollment.status as string) === "EXPIRED") {
                      return (
                        <span className="px-3 py-1 bg-amber-950/60 text-amber-400 border border-amber-500/40 rounded-full text-xs font-bold flex items-center gap-1 inline-flex">
                          <Clock className="w-3.5 h-3.5" />
                          <span>منتهي الصلاحية</span>
                        </span>
                      );
                    } else if ((enrollment.status as string) === "CANCELLED") {
                      return (
                        <span className="px-3 py-1 bg-[#202020] text-slate-400 border border-[#333] rounded-full text-xs font-bold flex items-center gap-1 inline-flex">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>اشتراك ملغى</span>
                        </span>
                      );
                    } else if ((enrollment.status as string) === "PENDING_PAYMENT") {
                      return (
                        <span className="px-3 py-1 bg-purple-950/60 text-purple-400 border border-purple-500/40 rounded-full text-xs font-bold flex items-center gap-1 inline-flex">
                          <Clock className="w-3.5 h-3.5" />
                          <span>بانتظار تأكيد الدفع</span>
                        </span>
                      );
                    }
                  }
                  return (
                    <span className="px-3 py-1 bg-[#1c1c1c] text-slate-400 border border-[#282828] rounded-full text-xs font-medium">
                      غير مشترك
                    </span>
                  );
                })()}
              </div>

              {!course.isEnrolled && (() => {
                const isInCart = cart.some(item => item.courseId === course.id || (item.itemType === 'COURSE' && item.productId === course.id));
                const handleAddToCart = () => {
                  if (isInCart) {
                    navigate('/cart');
                    return;
                  }
                  addCourseToCart({
                    id: course.id,
                    title: course.title,
                    price: course.price,
                    thumbnail: course.thumbnailUrl
                  });
                  setAddedNotice(true);
                  setTimeout(() => setAddedNotice(false), 3000);
                };

                return (
                  <div>
                    <div className="text-3xl font-black text-[#fbd700] mb-1 font-mono">
                      {course.price === 0 ? "مجاناً" : formatPrice(course.price)}
                    </div>
                    <p className="text-xs text-slate-400 mb-4">وصول لا محدود لكافة دروس وفيديوهات الدورة.</p>

                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <button
                          onClick={handleAddToCart}
                          className={`flex-1 py-3.5 rounded-2xl font-bold text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
                            addedNotice
                              ? "bg-emerald-600 text-white"
                              : isInCart
                              ? "bg-[#1f1f1f] text-[#fbd700] border border-[#fbd700]/50 hover:bg-[#252525]"
                              : "bg-[#1a1a1a] hover:bg-[#222] text-white border border-[#2c2c2c]"
                          }`}
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span>{addedNotice ? "تمت الإضافة للسلة!" : isInCart ? "في السلة" : "إضافة للسلة"}</span>
                        </button>

                        <button
                          onClick={() => toggleWishlist(course.id)}
                          className={cn(
                            "px-4 py-3.5 rounded-2xl border font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer",
                            wishlist?.includes(course.id)
                              ? "bg-[#fbd700]/10 border-[#fbd700] text-[#fbd700]"
                              : "bg-[#181818] border-[#282828] text-slate-400 hover:text-white hover:border-[#fbd700]/40"
                          )}
                          title={wishlist?.includes(course.id) ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                        >
                          <Heart className={cn("w-4 h-4", wishlist?.includes(course.id) ? "fill-[#fbd700] text-[#fbd700]" : "text-slate-400")} />
                        </button>
                      </div>

                      <button
                        onClick={handleEnroll}
                        disabled={enrolling}
                        className="w-full py-3.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-sm rounded-2xl shadow-[0_0_25px_rgba(251,215,0,0.25)] transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>{enrolling ? "جاري التحويل..." : "الشراء السريع ومتابعة الدفع"}</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {enrollSuccessMessage && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-xs rounded-xl font-medium">
                  {enrollSuccessMessage}
                </div>
              )}
            </div>

            {/* Course Playlist / Modules List */}
            <div className="bg-[#141414] rounded-3xl border border-[#262626] overflow-hidden shadow-xl">
              <div className="p-4 bg-[#181818] border-b border-[#262626] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">منهاج الدورة</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {course.modules.length} وحدات تعليمية • {
                      course.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0)
                    } درساً
                  </p>
                </div>
                {course.isEnrolled && completionStatus && (
                  <div className="text-left">
                    <span className="text-xs font-black text-[#fbd700] bg-[#1a1a1a] px-2.5 py-1 rounded-full border border-[#fbd700]/40 font-mono">
                      مكتمل {completionStatus.completedLessonsCount || 0} / {
                        course.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0)
                      }
                    </span>
                  </div>
                )}
              </div>

              {/* Progress Bar inside Playlist if enrolled */}
              {course.isEnrolled && completionStatus && (
                <div className="px-4 py-2.5 bg-[#181818] border-b border-[#242424] flex items-center gap-3">
                  <div className="flex-1 h-2 bg-[#222] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#fbd700] rounded-full transition-all duration-300"
                      style={{
                        width: `${completionStatus.progressPercentage || 0}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-[#fbd700] font-mono">
                    {completionStatus.progressPercentage || 0}%
                  </span>
                </div>
              )}

              <div className="divide-y divide-[#222] max-h-[500px] overflow-y-auto">
                {course.modules.map((module, mIdx) => (
                  <div key={module.id} className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold text-[#fbd700] uppercase tracking-wider">
                        الوحدة {mIdx + 1}: {module.title}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {module.lessons?.length || 0} دروس
                      </span>
                    </div>

                    <div className="space-y-1.5 mt-2">
                      {module.lessons.map((lesson) => {
                        const isActive = activeLesson?.id === lesson.id;
                        const isLessonDone = Boolean(completionStatus?.completedLessonIds?.includes(lesson.id));
                        const locked = isLessonLocked(lesson);

                        return (
                          <button
                            key={lesson.id}
                            onClick={() => setActiveLesson(lesson)}
                            className={`w-full text-right p-3 rounded-2xl text-xs transition-all flex items-center justify-between gap-3 cursor-pointer ${
                              isActive
                                ? locked
                                  ? "bg-rose-950/40 border border-rose-500/50 text-rose-300 font-bold shadow-xs"
                                  : "bg-[#fbd700]/10 border border-[#fbd700]/50 text-[#fbd700] font-bold shadow-xs"
                                : isLessonDone
                                ? "bg-emerald-950/30 border border-emerald-500/30 text-slate-300 hover:bg-emerald-950/50"
                                : "hover:bg-[#181818] text-slate-300 border border-transparent"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 overflow-hidden">
                              {isLessonDone ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : locked ? (
                                <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              ) : (
                                <Play className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-[#fbd700]" : "text-slate-400"}`} />
                              )}
                              <span className={`truncate ${isLessonDone ? "text-slate-200 font-semibold" : ""}`}>
                                {lesson.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isLessonDone && (
                                <span className="text-[10px] bg-emerald-950/60 text-emerald-400 px-2 py-0.5 rounded-md font-bold border border-emerald-500/40">
                                  تم الإكمال
                                </span>
                              )}
                              {!isLessonDone && lesson.isPreview && (
                                <span className="text-[10px] bg-emerald-950/60 text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-500/40 font-semibold">
                                  معاينة
                                </span>
                              )}
                              {locked && !lesson.isPreview && (
                                <span className="text-[10px] bg-rose-950/60 text-rose-400 px-2 py-0.5 rounded-md border border-rose-500/40 font-bold">
                                  مغلق
                                </span>
                              )}
                              {lesson.durationSeconds > 0 && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {Math.floor(lesson.durationSeconds / 60)}د
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* PUBLIC COURSE REVIEWS & EVALUATIONS SECTION */}
        <div className="mt-12 bg-[#141414] rounded-3xl border border-[#262626] p-8 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#262626] pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1a1a1a] text-[#fbd700] border border-[#fbd700]/40 rounded-full text-xs font-bold mb-2">
                <Star className="w-3.5 h-3.5 fill-[#fbd700]" />
                <span>تقييمات وإحصائيات الطلاب الموثقة</span>
              </div>
              <h3 className="text-xl font-black text-white">آراء وتقييمات خريجي المساق</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                تقييمات شفافة صادرة حصرياً من الطلاب الذين أكملوا متطلبات الدراسة الفعلية.
              </p>
            </div>

            {course.isEnrolled && (
              canTakeSurvey ? (
                <button
                  onClick={() => setShowSurveyModal(true)}
                  className="px-5 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black rounded-2xl text-xs font-black transition-all shadow-xs flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Star className="w-4 h-4 text-black fill-black" />
                  <span>إضافة تقييمي واستبياني</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-400 bg-[#181818] px-3.5 py-2 rounded-2xl border border-[#282828]">
                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>يتاح التقييم فور إكمال جميع دروس الدورة ({completionStatus?.progressPercentage || 0}%)</span>
                </div>
              )
            )}
          </div>

          {/* Rating Summary Bar */}
          {publicReviewsData && publicReviewsData.summary ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#181818] p-6 rounded-2xl border border-[#282828]">
              <div className="flex flex-col items-center justify-center text-center p-3 border-b md:border-b-0 md:border-l border-[#282828]">
                <span className="text-3xl font-black text-white font-mono">
                  {publicReviewsData.summary.avgRating?.toFixed(1) || "5.0"}
                </span>
                <div className="flex items-center gap-1 my-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.round(publicReviewsData.summary.avgRating || 5)
                          ? "text-[#fbd700] fill-[#fbd700]"
                          : "text-slate-600"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-slate-400 font-medium">
                  بناءً على {publicReviewsData.summary.totalCount} تقييم
                </span>
              </div>

              <div className="flex flex-col justify-center p-3 space-y-1">
                <span className="text-xs text-slate-400 font-bold">جودة المحتوى والوسائط</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-black text-emerald-400 font-mono">
                    {publicReviewsData.summary.avgContentQuality?.toFixed(1) || "5.0"}
                  </span>
                  <span className="text-xs text-slate-500 font-mono">/ 5.0</span>
                </div>
                <div className="w-full h-1.5 bg-[#262626] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{
                      width: `${((publicReviewsData.summary.avgContentQuality || 5) / 5) * 100}%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col justify-center p-3 space-y-1">
                <span className="text-xs text-slate-400 font-bold">أداء وتمكن المدرب</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-black text-[#fbd700] font-mono">
                    {publicReviewsData.summary.avgInstructor?.toFixed(1) || "5.0"}
                  </span>
                  <span className="text-xs text-slate-500 font-mono">/ 5.0</span>
                </div>
                <div className="w-full h-1.5 bg-[#262626] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#fbd700] rounded-full"
                    style={{
                      width: `${((publicReviewsData.summary.avgInstructor || 5) / 5) * 100}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* Individual Reviews List */}
          {publicReviewsData?.reviews && publicReviewsData.reviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {publicReviewsData.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 rounded-2xl bg-[#181818] border border-[#282828] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#242424] text-[#fbd700] font-bold flex items-center justify-center text-xs border border-[#333]">
                        {rev.user.avatar ? (
                          <img
                            src={rev.user.avatar}
                            alt={rev.user.name}
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          rev.user.name.charAt(0)
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{rev.user.name}</h4>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(rev.submittedAt).toLocaleDateString("ar-SA", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 bg-[#141414] px-2.5 py-1 rounded-xl border border-[#282828] text-xs font-bold text-[#fbd700]">
                      <Star className="w-3.5 h-3.5 text-[#fbd700] fill-[#fbd700]" />
                      <span className="font-mono">{rev.rating}</span>
                    </div>
                  </div>

                  {rev.feedback ? (
                    <p className="text-xs text-slate-300 leading-relaxed font-medium bg-[#141414] p-3 rounded-xl border border-[#242424]">
                      "{rev.feedback}"
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 italic">تقييم موثق بدون تعليق مكتوب</p>
                  )}

                  {/* Official Response */}
                  {rev.officialResponse && (
                    <div className="bg-teal-950/40 border border-teal-500/40 p-3 rounded-xl space-y-1 mt-2">
                      <div className="flex items-center gap-1.5 text-teal-300 font-extrabold text-[11px]">
                        <span className="w-2 h-2 rounded-full bg-teal-400" />
                        <span>{rev.officialResponderName || "إدارة المنصة"}</span>
                        <span className="text-[10px] bg-teal-900/80 text-teal-300 px-1.5 py-0.5 rounded font-bold border border-teal-500/30">
                          {rev.officialResponderRole || "رد رسمي موثق"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 pr-3 font-medium leading-relaxed">
                        {rev.officialResponse}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center p-8 bg-[#181818] rounded-2xl border border-dashed border-[#282828] space-y-2">
              <Star className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs font-bold text-slate-300">
                لا توجد تقييمات منشورة حتى الآن لهذه الدورة.
              </p>
              <p className="text-[11px] text-slate-500">
                كن أول من ينهي الدورة ويشارك انطباعه وتقييمه المعتمد!
              </p>
            </div>
          )}
        </div>
      </div>

      {/* CELEBRATION & CERTIFICATE ISSUANCE MODAL */}
      {showCelebrationModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 dir-rtl overflow-y-auto">
          <div className="bg-[#141414] max-w-4xl w-full rounded-3xl shadow-2xl overflow-hidden border border-[#282828] my-8 animate-in zoom-in-95 duration-200">
            {/* Celebration Header */}
            <div className="bg-gradient-to-r from-[#181818] via-[#241f10] to-[#181818] p-6 text-white text-center relative overflow-hidden border-b border-[#282828]">
              <div className="absolute top-3 left-3">
                <button
                  onClick={() => setShowCelebrationModal(false)}
                  className="p-2 bg-[#222] hover:bg-[#333] text-white rounded-full transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="w-16 h-16 mx-auto bg-[#fbd700]/20 border border-[#fbd700]/40 rounded-full flex items-center justify-center shadow-lg mb-3">
                <PartyPopper className="w-8 h-8 text-[#fbd700]" />
              </div>

              <h2 className="text-2xl font-black text-[#fbd700]">مبارك! إنجاز أكاديمي مستحق 🎉</h2>
              <p className="text-xs text-slate-300 max-w-md mx-auto mt-1 leading-relaxed">
                لقد أتممت بنجاح كافة متطلبات ودراسة دورة ({course.title}). تم استكمال كافة المتطلبات وإصدار شهادتك المعتمدة.
              </p>
            </div>

            {/* Certificate Preview Body */}
            <div className="p-6 bg-[#101010] space-y-6">
              {completionStatus?.issuedCertificate ? (
                <CertificateViewer
                  certificate={{
                    ...completionStatus.issuedCertificate,
                    studentName: user?.name || "الطالب المكتمل",
                    courseTitle: course.title,
                  }}
                  variant="modal"
                  showActions={true}
                  showStatusBanner={true}
                />
              ) : (
                <div className="p-8 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 animate-spin text-[#fbd700] mx-auto" />
                  <p className="text-sm text-slate-300 font-bold">جاري إعداد وإنشاء الشهادة المعتمدة...</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-[#141414] border-t border-[#262626] flex items-center justify-between gap-4">
              <Link
                to="/dashboard/courses"
                className="px-5 py-2.5 bg-[#1e1e1e] hover:bg-[#282828] text-white font-bold text-xs rounded-xl transition-all flex items-center gap-2 border border-[#333]"
              >
                <Award className="w-4 h-4 text-[#fbd700]" />
                <span>الانتقال لدوراتي التدريبية</span>
              </Link>

              <button
                onClick={() => setShowCelebrationModal(false)}
                className="px-6 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-xl transition-all cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SURVEY / RATING MODAL */}
      {showSurveyModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#141414] max-w-md w-full rounded-3xl shadow-2xl p-6 border border-[#282828] space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-[#1a1a1a] text-[#fbd700] border border-[#fbd700]/30 rounded-xl">
                  <Star className="w-5 h-5 fill-[#fbd700]" />
                </div>
                <h3 className="font-extrabold text-white text-base">تقييم الدورة والاستبيان</h3>
              </div>
              <button
                onClick={() => setShowSurveyModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSurveySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-300 mb-1.5">1. التقييم الكلي للدورة:</label>
                <div className="flex items-center justify-center gap-2 bg-[#181818] p-2.5 rounded-2xl border border-[#282828]">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSurveyRating(star)}
                      className="p-1 transition-transform hover:scale-125 cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= surveyRating
                            ? "text-[#fbd700] fill-[#fbd700]"
                            : "text-slate-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-300 mb-1.5">2. جودة المحتوى والوسائط:</label>
                <div className="flex items-center justify-center gap-2 bg-[#181818] p-2.5 rounded-2xl border border-[#282828]">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setContentQualityRating(star)}
                      className="p-1 transition-transform hover:scale-125 cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= contentQualityRating
                            ? "text-emerald-400 fill-emerald-400"
                            : "text-slate-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-300 mb-1.5">3. أداء وشرح المدرب:</label>
                <div className="flex items-center justify-center gap-2 bg-[#181818] p-2.5 rounded-2xl border border-[#282828]">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setInstructorRating(star)}
                      className="p-1 transition-transform hover:scale-125 cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= instructorRating
                            ? "text-[#fbd700] fill-[#fbd700]"
                            : "text-slate-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-300 mb-1">ملاحظاتك واقتراحاتك المكتوبة:</label>
                <textarea
                  value={surveyFeedback}
                  onChange={(e) => setSurveyFeedback(e.target.value)}
                  placeholder="شاركنا برأيك في الشرح والتمارين لتعزيز جودة المساق..."
                  rows={3}
                  className="w-full p-3 rounded-xl bg-[#181818] border border-[#282828] text-xs font-medium text-white focus:outline-none focus:border-[#fbd700]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#262626]">
                <button
                  type="button"
                  onClick={() => setShowSurveyModal(false)}
                  className="px-4 py-2 bg-[#1a1a1a] text-slate-300 hover:text-white font-bold text-xs rounded-xl border border-[#282828] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submittingSurvey}
                  className="px-6 py-2 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-xl shadow-xs flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {submittingSurvey ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>حفظ وإرسال التقييم</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
