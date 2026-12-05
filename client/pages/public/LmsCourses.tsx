import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import useSWR from 'swr';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  BookOpen, 
  Search, 
  Video, 
  MapPin, 
  UserCheck, 
  Sparkles, 
  Award, 
  CheckCircle2, 
  MessageCircle, 
  ShoppingBag, 
  Check, 
  ArrowLeft, 
  ChevronRight,
  ChevronLeft, 
  Clock, 
  User,
  Users,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  RotateCcw,
  Heart
} from 'lucide-react';
import { cn } from '@client/lib/utils';
import { lmsService, CourseSummary } from '@client/services/lmsService';
import { CourseStarRating } from '@client/components/CourseStarRating';
import { VideoThumbnail } from '@client/components/media/VideoThumbnail';
import { formatPrice } from '@client/utils/priceUtils';
import { useStore } from '@client/context/StoreContext';
import { CourseCard } from '@client/components/CourseCard';
import { SeoHead } from '@client/components/SeoHead';
import { swrKeys } from '@client/lib/swrKeys';
import { 
  DotGridMatrix,
  GraduationCapLineArt,
  BookOpenLineArt,
  BrainLogicLineArt,
  TrophyVictoryLineArt,
  TargetGoalLineArt,
  MedalBadgeLineArt
} from '@client/components/vectors/LineArt';

interface WorkshopItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  modeLabel: string;
  image: string;
  price: number;
  description: string;
  rawLevel: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  level: string;
  instructorName: string;
  studentsCount: number;
  totalModulesCount: number;
  totalLessonsCount: number;
  accessDurationType?: string;
  accessLabel: string;
  isCertificateEnabled: boolean;
  accreditationTitle?: string;
  isEnrolled: boolean;
  rating: number;
  reviewsCount: number;
  createdAt?: string;
}

export interface PaginationMeta {
  totalItems: number;
  totalPages: number;
  currentPage: number;
  limit: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  prevPage: number | null;
}

export const LmsCourses: React.FC = () => {
  const { cart, addCourseToCart, wishlist, toggleWishlist, settings } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const coursesGridRef = useRef<HTMLDivElement>(null);

  // Extract filter parameters directly from URL search params (Server-side controls)
  const searchQuery = searchParams.get('search') || '';
  const selectedLevel = searchParams.get('level') || 'ALL';
  const enrollmentFilter = searchParams.get('enrollment') || 'ALL';
  const certificateOnly = searchParams.get('certificateOnly') === 'true';
  const sortBy = searchParams.get('sortBy') || 'NEWEST';
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const pageSize = 12;

  // Local state for smooth text input typing
  const [searchInput, setSearchInput] = useState<string>(searchQuery);
  const [addedCourseId, setAddedCourseId] = useState<string | null>(null);

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;
  const isDefaultQuery = !searchQuery && selectedLevel === 'ALL' && enrollmentFilter === 'ALL' && !certificateOnly && sortBy === 'NEWEST' && currentPage === 1;
  const hasSsrCatalog = isDefaultQuery && Boolean(initialSsrData?.coursesCatalog && initialSsrData.coursesCatalog.courses?.length > 0);

  // Universal SWR Query Key
  const queryKey = useMemo(() => swrKeys.coursesCatalog({
    search: searchQuery,
    level: selectedLevel,
    enrollment: enrollmentFilter,
    certificateOnly,
    sortBy,
    page: currentPage,
    limit: pageSize
  }), [searchQuery, selectedLevel, enrollmentFilter, certificateOnly, sortBy, currentPage, pageSize]);

  // SWR Caching & Deduplication Layer
  const { data: coursesResponse, isLoading: loading } = useSWR(
    queryKey,
    () => lmsService.getCourses({
      search: searchQuery,
      levelFilter: selectedLevel,
      enrollmentFilter,
      certificateOnly,
      sortBy,
      page: currentPage,
      limit: pageSize,
    }),
    {
      fallbackData: hasSsrCatalog ? (initialSsrData?.coursesCatalog as any) : undefined,
      revalidateOnMount: !hasSsrCatalog,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true,
    }
  );

  const fetchedCourses: CourseSummary[] = coursesResponse?.courses || [];
  const pagination: PaginationMeta = coursesResponse?.pagination || {
    totalItems: fetchedCourses.length,
    totalPages: 1,
    currentPage: 1,
    limit: pageSize,
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: null,
    prevPage: null,
  };

  // Sync search input when URL changes
  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  // Helper function to update search parameters cleanly without stale closure or extra re-render loops
  const updateParams = useCallback((newParams: Record<string, string | number | boolean | null | undefined>) => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      Object.entries(newParams).forEach(([key, val]) => {
        if (val === null || val === undefined || val === '' || val === 'ALL' || val === false) {
          updated.delete(key);
        } else {
          updated.set(key, String(val));
        }
      });
      return updated;
    }, { replace: true });
  }, [setSearchParams]);

  // Debounced search input handler (guarded against unnecessary updateParams calls)
  useEffect(() => {
    if (searchInput === searchQuery) return;
    const timer = setTimeout(() => {
      updateParams({ search: searchInput, page: 1 });
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery, updateParams]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > pagination.totalPages) return;
    updateParams({ page: newPage });
    if (coursesGridRef.current) {
      coursesGridRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isFilterActive = Boolean(
    searchQuery || selectedLevel !== 'ALL' || enrollmentFilter !== 'ALL' || certificateOnly || sortBy !== 'NEWEST'
  );

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  // Map server DB courses directly (no client-side array filtering/sorting!)
  const workshopItems: WorkshopItem[] = fetchedCourses.map((c) => {
    const titleLower = (c.title || '').toLowerCase();
    let cat = 'عام';
    if (titleLower.includes('تيرازو') || titleLower.includes('terrazzo')) cat = 'تيرازو وديكور';
    else if (titleLower.includes('صابون') || titleLower.includes('soap')) cat = 'صابون طبيعي';
    else if (titleLower.includes('شوكولاتة') || titleLower.includes('chocolate')) cat = 'شوكولاتة فاخرة';
    else if (titleLower.includes('شمع') || titleLower.includes('شموع') || titleLower.includes('candle')) cat = 'صناعة الشموع';

    const levelLabel = c.level === 'BEGINNER' 
      ? 'مستوى مبتدئ' 
      : c.level === 'INTERMEDIATE' 
      ? 'مستوى تطبيقي شامل' 
      : 'مستوى متقدم للمحترفين';

    let accessLabel = 'وصول مدى الحياة';
    if (c.accessDurationType === 'YEAR_1') accessLabel = 'وصول لمدة سنة';
    else if (c.accessDurationType === 'MONTH_6') accessLabel = 'وصول لمدة 6 أشهر';
    else if (c.accessDurationType === 'MONTH_1') accessLabel = 'وصول لمدة شهر';
    else if (c.accessDurationType === 'CUSTOM' && c.accessDurationDays) accessLabel = `وصول لمدة ${c.accessDurationDays} يوم`;

    return {
      id: c.id,
      slug: c.slug || c.id,
      title: c.title,
      category: cat,
      modeLabel: 'دورة مسجلة • منصة LMS',
      image: c.thumbnail || 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80',
      price: c.price,
      description: c.description || '',
      rawLevel: c.level || 'BEGINNER',
      level: levelLabel,
      instructorName: c.instructor?.name || (settings?.siteName ? `إدارة ${settings.siteName}` : 'إدارة الأكاديمية'),
      studentsCount: c.studentsCount || 0,
      totalModulesCount: c.totalModulesCount || 0,
      totalLessonsCount: c.totalLessonsCount || 0,
      accessDurationType: c.accessDurationType,
      accessLabel,
      isCertificateEnabled: Boolean((c as any).isCertificateEnabled ?? true),
      accreditationTitle: (c as any).accreditationTitle,
      isEnrolled: Boolean(c.isEnrolled),
      rating: c.rating ?? 4.9,
      reviewsCount: c.reviewsCount ?? Math.max(8, (c.studentsCount || 0) * 3 + 12),
      createdAt: c.createdAt
    };
  });

  const handleEnroll = (ws: WorkshopItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    // If already enrolled, directly go to course page
    if (ws.isEnrolled) {
      navigate(`/courses/${ws.slug || ws.id}`);
      return;
    }

    const isInCart = cart.some(item => item.courseId === ws.id || item.productId === ws.id);
    if (isInCart) {
      navigate('/cart');
      return;
    }

    addCourseToCart({
      id: ws.id,
      title: ws.title,
      price: ws.price,
      thumbnail: ws.image
    });
    setAddedCourseId(ws.id);
    setTimeout(() => setAddedCourseId(null), 2500);
  };

  const startItemNumber = pagination.totalItems > 0 ? (pagination.currentPage - 1) * pagination.limit + 1 : 0;
  const endItemNumber = Math.min(pagination.currentPage * pagination.limit, pagination.totalItems);

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-slate-100 font-sans selection:bg-[#fbd700] selection:text-black relative pb-24 overflow-hidden" dir="rtl">
      <SeoHead
        title="البرامج التدريبية والمسارات التقنية المعتمدة"
        description="استكشف أحدث البرامج والمسارات التدريبية المعتمدة في AZAI في مجالات البرمجة، هندسة النظم، واستراتيجيات التسويق الرقمي."
        keywords="AZAI, دورات تدريبية, برمجة, تسويق رقمي, شهادات معتمدة"
      />
      
      {/* Tech Grid Background & Glows */}
      <div className="absolute inset-0 tech-grid-pattern opacity-25 pointer-events-none" />
      <div className="absolute top-20 right-10 w-96 h-96 bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 left-10 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* 1. HERO BANNER - Cybernetic & Tech Precision */}
      <section className="relative pt-16 pb-20 md:pt-24 md:pb-28 overflow-hidden border-b border-[#222] bg-[#0e0e0e]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#181818] border border-[#fbd700]/30 mb-6 shadow-md">
            <Sparkles className="w-4 h-4 text-[#fbd700]" />
            <span className="text-xs font-black text-[#fbd700] tracking-wide">أكاديمية AZAI لبناء المهارات المتقدمة</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight mb-6 leading-tight">
            المسارات التدريبية والبرامج الاحترافية
          </h1>

          <p className="text-base sm:text-lg text-slate-300 font-normal leading-relaxed max-w-3xl mx-auto mb-8">
            برامج تدريبية تطبيقية مكثفة بإشراف مهندسين وخبراء نمو معتمدين، تمنحك الخبرة العملية والشواهد الرقمية المعتمدة لسوق العمل.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm font-bold text-slate-300">
            <div className="flex items-center gap-2 bg-[#141414] px-4 py-2.5 rounded-full border border-[#262626] shadow-sm">
              <MapPin className="w-4 h-4 text-[#fbd700]" />
              <span>تدريب وجاهي ومختبرات تفاعلية</span>
            </div>
            <div className="flex items-center gap-2 bg-[#141414] px-4 py-2.5 rounded-full border border-[#262626] shadow-sm">
              <Video className="w-4 h-4 text-[#fbd700]" />
              <span>منصة LMS سحابية فائقة السرعة</span>
            </div>
            <div className="flex items-center gap-2 bg-[#141414] px-4 py-2.5 rounded-full border border-[#262626] shadow-sm">
              <UserCheck className="w-4 h-4 text-[#fbd700]" />
              <span>توجيه ومتابعة مباشرة 1-on-1</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SERVER-SIDE LMS FILTER BAR */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-20">
        <div className="bg-[#141414] rounded-[24px] p-6 border border-[#262626] shadow-2xl flex flex-col gap-5">
          
          {/* Top Row: Search Input + Sorting Dropdown + Reset Button */}
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
            
            {/* Search Input with Clear Button */}
            <div className="relative w-full lg:w-96">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="ابحث بالعنوان، التقنية، أو المدرب..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pr-11 pl-10 py-3 bg-[#1e1e1e] border border-[#333] rounded-full text-xs font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-[#fbd700] focus:bg-[#222] transition-all"
              />
              {searchInput && (
                <button
                  onClick={() => {
                    setSearchInput('');
                    updateParams({ search: null, page: 1 });
                  }}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-white hover:bg-[#333] transition-all cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sorting & Filter Controls */}
            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 w-full lg:w-auto">
              
              {/* Sort Dropdown */}
              <div className="flex items-center gap-2 bg-[#1e1e1e] px-4 py-2 rounded-full border border-[#333] text-xs font-bold text-slate-200">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#fbd700]" />
                <span className="text-slate-400 shrink-0">الترتيب:</span>
                <select
                  value={sortBy}
                  onChange={(e) => updateParams({ sortBy: e.target.value, page: 1 })}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer pr-1"
                >
                  <option value="NEWEST" className="bg-[#181818] text-white">الأحدث إضافة</option>
                  <option value="RATING" className="bg-[#181818] text-white">الأعلى تقييماً ⭐</option>
                  <option value="POPULAR" className="bg-[#181818] text-white">الأكثر إقبالاً</option>
                  <option value="PRICE_LOW" className="bg-[#181818] text-white">السعر: من الأقل للأعلى</option>
                  <option value="PRICE_HIGH" className="bg-[#181818] text-white">السعر: من الأعلى للأقل</option>
                </select>
              </div>

              {/* Reset Filters button */}
              {isFilterActive && (
                <button
                  onClick={resetFilters}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black bg-[#fbd700]/10 border border-[#fbd700]/30 text-[#fbd700] hover:bg-[#fbd700] hover:text-black transition-all cursor-pointer"
                  title="إعادة ضبط كافة الفلاتر"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>تفريغ الفلاتر</span>
                </button>
              )}

            </div>
          </div>

          {/* Bottom Row: Multi-Facet Level & Feature Filters */}
          <div className="pt-4 border-t border-[#222] flex flex-wrap items-center justify-between gap-4">
            
            {/* Level Filter Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400 flex items-center gap-1 shrink-0 ml-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#fbd700]" />
                <span>المستوى:</span>
              </span>

              {[
                { id: 'ALL', label: 'كافة المستويات' },
                { id: 'BEGINNER', label: 'مبتدئ' },
                { id: 'INTERMEDIATE', label: 'تطبيقي شامل' },
                { id: 'ADVANCED', label: 'متقدم للمحترفين' },
              ].map((lvl) => {
                const isActive = selectedLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    onClick={() => updateParams({ level: lvl.id === 'ALL' ? null : lvl.id, page: 1 })}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#fbd700] text-black shadow-md'
                        : 'bg-[#1e1e1e] text-slate-300 hover:bg-[#282828] border border-[#2a2a2a]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>

            {/* Quick Feature Toggles: Certified & My Enrolled */}
            <div className="flex flex-wrap items-center gap-3">
              
              {/* Enrollment Status Toggle */}
              <div className="flex items-center bg-[#1e1e1e] rounded-full p-1 border border-[#333] text-xs font-bold">
                <button
                  onClick={() => updateParams({ enrollment: 'ALL', page: 1 })}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    enrollmentFilter === 'ALL' ? 'bg-[#2a2a2a] text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  الكل
                </button>
                <button
                  onClick={() => updateParams({ enrollment: 'ENROLLED', page: 1 })}
                  className={`px-3 py-1 rounded-full transition-all flex items-center gap-1 cursor-pointer ${
                    enrollmentFilter === 'ENROLLED' ? 'bg-[#fbd700] text-black font-black shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>برامجي</span>
                </button>
                <button
                  onClick={() => updateParams({ enrollment: 'NOT_ENROLLED', page: 1 })}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    enrollmentFilter === 'NOT_ENROLLED' ? 'bg-[#2a2a2a] text-[#fbd700] font-black shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  متاحة للتسجيل
                </button>
              </div>

              {/* Certified Certificate Toggle */}
              <button
                onClick={() => updateParams({ certificateOnly: !certificateOnly ? 'true' : null, page: 1 })}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  certificateOnly
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-xs'
                    : 'bg-[#1e1e1e] border-[#333] text-slate-300 hover:bg-[#282828]'
                }`}
              >
                <Award className={`w-3.5 h-3.5 ${certificateOnly ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>شهادة معتمدة</span>
              </button>

            </div>

          </div>

        </div>
      </section>

      {/* 3. MAIN COURSES GRID & SERVER PAGINATION */}
      <section ref={coursesGridRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 scroll-mt-24">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-black text-white">المسارات والبرامج المتاحة</h2>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              {pagination.totalItems > 0 ? (
                <>عرض {startItemNumber} - {endItemNumber} من أصل {pagination.totalItems} برنامج معتمد</>
              ) : (
                <>لا توجد نتائج</>
              )}
            </p>
          </div>

          {isFilterActive && (
            <button
              onClick={resetFilters}
              className="text-xs font-bold text-[#fbd700] hover:text-white bg-[#fbd700]/10 px-3 py-1 rounded-full border border-[#fbd700]/30 transition-all flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>إلغاء الفلاتر</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="text-center py-20 bg-[#141414] rounded-[24px] border border-[#262626] shadow-xs">
            <div className="w-10 h-10 border-4 border-[#fbd700] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm font-bold text-white">جاري استعلام الدورات التدريبية من الخادم...</p>
          </div>
        ) : workshopItems.length === 0 ? (
          <div className="text-center py-20 bg-[#141414] rounded-[24px] border border-[#262626] shadow-xs">
            <BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-white mb-1">لا توجد مسارات مطابقة للفلتر المحدد</h3>
            <p className="text-xs text-slate-400 mb-4">جرب تفريغ الفلاتر أو تغيير خيارات البحث.</p>
            <button
              onClick={resetFilters}
              className="px-6 py-2.5 rounded-full bg-[#fbd700] text-black text-xs font-black hover:bg-[#e5c400] transition-all cursor-pointer"
            >
              عرض كافة البرامج
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {workshopItems.map((ws) => (
                <CourseCard key={ws.id} course={ws} />
              ))}
            </div>

            {/* SERVER-SIDE PAGINATION CONTROLS */}
            {pagination.totalPages > 1 && (
              <div className="mt-12 pt-8 border-t border-[#262626] flex flex-col sm:flex-row items-center justify-between gap-4">
                
                <div className="text-xs font-bold text-slate-400">
                  الصفحة {pagination.currentPage} من أصل {pagination.totalPages} (إجمالي {pagination.totalItems} دورة)
                </div>

                <div className="flex items-center gap-2">
                  {/* Previous Page Button */}
                  <button
                    onClick={() => handlePageChange(pagination.currentPage - 1)}
                    disabled={!pagination.hasPrevPage}
                    className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                      pagination.hasPrevPage
                        ? 'bg-[#181818] border border-[#333] text-white hover:bg-[#fbd700] hover:text-black shadow-xs cursor-pointer'
                        : 'bg-[#181818] text-slate-600 cursor-not-allowed opacity-40 border border-[#222]'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>السابق</span>
                  </button>

                  {/* Page Numbers */}
                  <div className="flex items-center gap-1 mx-2">
                    {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pageNum) => {
                      const isCurrent = pageNum === pagination.currentPage;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => handlePageChange(pageNum)}
                          className={`w-8 h-8 rounded-full text-xs font-bold transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-[#fbd700] text-black shadow-md scale-105 font-black'
                              : 'bg-[#181818] text-slate-300 hover:bg-[#252525] border border-[#2a2a2a]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  {/* Next Page Button */}
                  <button
                    onClick={() => handlePageChange(pagination.currentPage + 1)}
                    disabled={!pagination.hasNextPage}
                    className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                      pagination.hasNextPage
                        ? 'bg-[#181818] border border-[#333] text-white hover:bg-[#fbd700] hover:text-black shadow-xs cursor-pointer'
                        : 'bg-[#181818] text-slate-600 cursor-not-allowed opacity-40 border border-[#222]'
                    }`}
                  >
                    <span>التالي</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

              </div>
            )}
          </>
        )}

      </section>

      {/* 4. QUICK SUPPORT / FAQ BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-20">
        <div className="bg-[#141414] rounded-[32px] p-8 md:p-10 border border-[#262626] flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-2xl text-right">
          
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-[#1e1e1e] border border-[#333] text-[#fbd700] flex items-center justify-center shrink-0 shadow-xs">
              <MessageCircle className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white mb-1">
                هل تحتاج لاستشارة لتحديد المسار الأنسب لمؤسستك أو فريقك؟
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 font-normal">
                تواصل مع مستشاري AZAI لمناقشة برامج التدريب المؤسسي وحلول رفع كفاءة فرق العمل.
              </p>
            </div>
          </div>

          <div className="relative z-10 shrink-0 w-full md:w-auto">
            <Link
              to="/contact"
              className="w-full md:w-auto px-8 py-4 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(251,215,0,0.25)]"
            >
              <MessageCircle className="w-4 h-4 text-black" />
              <span>طلب استشارة تدريبية</span>
            </Link>
          </div>

        </div>
      </section>

    </div>
  );
};

