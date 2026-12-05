import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Heart, 
  Sparkles, 
  Video, 
  Users, 
  CheckCircle2, 
  ArrowLeft, 
  ShoppingBag, 
  BookOpen, 
  Clock, 
  Award,
  Check,
  User,
  Star
} from 'lucide-react';
import { useStore } from '@client/context/StoreContext';
import { useUi } from '@client/context/UiContext';
import { VideoThumbnail } from '@client/components/media/VideoThumbnail';
import { formatPrice } from '@client/utils/priceUtils';
import { motion } from 'motion/react';
import { cn } from '@client/lib/utils';

export interface CourseCardData {
  id: string;
  slug?: string;
  title: string;
  description?: string;
  thumbnail?: string;
  image?: string;
  price: number;
  level?: string;
  rawLevel?: string;
  rating?: number;
  reviewsCount?: number;
  totalLessonsCount?: number;
  totalModulesCount?: number;
  instructorName?: string;
  studentsCount?: number;
  modeLabel?: string;
  isEnrolled?: boolean;
  isFeatured?: boolean;
  accessLabel?: string;
  isCertificateEnabled?: boolean;
  accreditationTitle?: string;
}

export interface CourseCardProps {
  course: CourseCardData;
  className?: string;
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, className }) => {
  const { wishlist, toggleWishlist, addCourseToCart, cart, isCourseEnrolled } = useStore();
  const { toast } = useUi();
  const navigate = useNavigate();
  const [isJustAdded, setIsJustAdded] = useState(false);

  // Enrollment status from payload or global user context
  const enrolledFromContext = isCourseEnrolled(course.id);
  const isEnrolled = Boolean(course.isEnrolled || enrolledFromContext);

  const inWishlist = wishlist?.includes(course.id);
  const isInCart = cart.some(item => item.courseId === course.id || (item.itemType === 'COURSE' && item.productId === course.id));

  const levelLabel = course.level || (
    course.rawLevel === 'ADVANCED' ? 'متقدم' :
    course.rawLevel === 'INTERMEDIATE' ? 'متوسط' : 'مبتدئ'
  );

  const thumbnailSrc = course.thumbnail || course.image || 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80';
  const coursePath = `/courses/${course.slug || course.id}`;
  const priceDisplay = course.price ? formatPrice(course.price) : 'مجاناً';

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(course.id);
  };

  const handleCartClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isEnrolled) {
      navigate(coursePath);
      return;
    }

    if (isInCart) {
      navigate('/cart');
      return;
    }

    const res = await addCourseToCart({
      id: course.id,
      title: course.title,
      price: course.price,
      thumbnail: thumbnailSrc
    });

    if (res.success) {
      setIsJustAdded(true);
      setTimeout(() => setIsJustAdded(false), 2500);
    } else if (res.message) {
      toast(res.message, 'error');
    }
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25 }}
      onClick={() => navigate(coursePath)}
      className={cn(
        "bg-[#141414] rounded-2xl overflow-hidden border border-white/10 shadow-lg hover:shadow-2xl hover:border-[#fbd700]/60 transition-all duration-300 flex flex-col justify-between group cursor-pointer relative w-full",
        className
      )}
      id={`course-card-${course.id}`}
      dir="rtl"
    >
      <div>
        {/* Thumbnail Frame */}
        <div className="block relative aspect-[16/10] bg-[#1a1a1a] overflow-hidden">
          <VideoThumbnail 
            src={thumbnailSrc} 
            title={course.title} 
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out" 
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e0e] via-transparent to-black/40 pointer-events-none" />

          {/* Top Bar: Badges Right & Wishlist Left */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 z-10 pointer-events-none">
            {/* Right side badges */}
            <div className="flex items-center gap-1.5 flex-wrap max-w-[70%]">
              {course.isFeatured && (
                <span className="px-2.5 py-0.5 bg-[#fbd700] text-black font-black text-[10px] rounded-full shadow-xs flex items-center gap-1 shrink-0">
                  <Sparkles className="w-3 h-3 fill-black text-black" />
                  <span>مميز</span>
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0e0e0e]/80 text-white/90 border border-white/10 backdrop-blur-xs shadow-xs shrink-0">
                {course.modeLabel || 'مسار مسجل'}
              </span>
            </div>

            {/* Left side Wishlist button */}
            <button
              type="button"
              onClick={handleWishlistClick}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-md cursor-pointer pointer-events-auto shrink-0 border border-white/10",
                inWishlist 
                  ? "bg-rose-500 text-white hover:bg-rose-600 scale-105" 
                  : "bg-black/60 backdrop-blur-xs text-white/70 hover:text-rose-400 hover:bg-black/80"
              )}
              aria-label={inWishlist ? "إزالة من المفضلة" : "إضافة للمفضلة"}
              title={inWishlist ? "إزالة من المفضلة" : "إضافة للمفضلة"}
            >
              <Heart className={cn("w-4 h-4 transition-colors", inWishlist ? "fill-white text-white" : "text-white/70 hover:text-rose-400")} />
            </button>
          </div>

          {/* Bottom Bar on Thumbnail: Enrollment status & Level */}
          <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2 z-10 pointer-events-none">
            {isEnrolled ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-black shadow-xs flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-black" />
                <span>مشترك بالفعل</span>
              </span>
            ) : levelLabel ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0e0e0e]/90 text-white/90 border border-white/10 backdrop-blur-xs shadow-2xs">
                {levelLabel}
              </span>
            ) : <div />}

            {typeof course.rating === 'number' && course.rating > 0 && (
              <div className="px-2 py-0.5 rounded-full bg-[#0e0e0e]/90 text-white border border-white/10 backdrop-blur-xs shadow-2xs flex items-center gap-1 text-[11px] font-extrabold">
                <Star className="w-3 h-3 fill-[#fbd700] text-[#fbd700]" />
                <span>{course.rating.toFixed(1)}</span>
                {Boolean(course.reviewsCount) && (
                  <span className="text-[9px] text-white/50 font-normal">({course.reviewsCount})</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Content Section */}
        <div className="p-4 sm:p-5 text-right space-y-3 bg-[#141414]">
          <Link to={coursePath} onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-white leading-snug group-hover:text-[#fbd700] transition-colors line-clamp-2 min-h-[2.5rem]">
              {course.title}
            </h3>
          </Link>

          {course.description && (
            <p className="text-xs text-white/60 font-normal leading-relaxed line-clamp-2 min-h-[2rem]">
              {course.description}
            </p>
          )}

          {/* Instructor & Students row */}
          <div className="flex items-center justify-between text-xs text-white/60 pt-2 border-t border-white/5 gap-2">
            <div className="flex items-center gap-1.5 font-bold truncate text-white/80">
              <User className="w-3.5 h-3.5 text-[#fbd700] shrink-0" />
              <span className="truncate">{course.instructorName || 'فريق AZAI التقني'}</span>
            </div>

            {typeof course.studentsCount === 'number' && course.studentsCount > 0 && (
              <div className="flex items-center gap-1 text-white/50 font-medium shrink-0">
                <Users className="w-3.5 h-3.5 text-[#fbd700]" />
                <span>{course.studentsCount} {course.studentsCount === 1 ? 'متدرب' : 'متدربين'}</span>
              </div>
            )}
          </div>

          {/* Modules, Lessons & Access Details */}
          {(Boolean(course.totalModulesCount) || Boolean(course.totalLessonsCount) || course.accessLabel) && (
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="bg-white/5 p-2 rounded-xl flex items-center gap-1.5 truncate border border-white/5">
                <BookOpen className="w-3.5 h-3.5 text-[#fbd700] shrink-0" />
                <span className="font-bold text-white/80 truncate">
                  {course.totalModulesCount || 0} وحدات • {course.totalLessonsCount || 0} درس
                </span>
              </div>

              <div className="bg-white/5 p-2 rounded-xl flex items-center gap-1.5 truncate border border-white/5">
                <Clock className="w-3.5 h-3.5 text-[#fbd700] shrink-0" />
                <span className="font-bold text-white/80 truncate">{course.accessLabel || 'وصول دائم'}</span>
              </div>
            </div>
          )}

          {/* Certificate Badge Indicator */}
          {course.isCertificateEnabled && (
            <div className="flex items-center justify-between text-[11px] font-bold text-[#fbd700] bg-[#fbd700]/10 px-2.5 py-1.5 rounded-xl border border-[#fbd700]/20">
              <div className="flex items-center gap-1.5 truncate">
                <Award className="w-3.5 h-3.5 text-[#fbd700] shrink-0" />
                <span className="truncate">شهادة مهنية معتمدة من AZAI</span>
              </div>
              <span className="text-[#fbd700] flex items-center gap-0.5 text-[10px] shrink-0">
                <span>التفاصيل</span>
                <ArrowLeft className="w-3 h-3" />
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Card Footer */}
      <div className="px-4 pb-4 pt-2.5 flex items-center justify-between border-t border-white/5 bg-[#141414]">
        <div>
          <span className="text-[10px] text-white/50 block font-bold">الاستثمار</span>
          <span className="text-base sm:text-lg font-black text-[#fbd700] font-mono">
            {priceDisplay}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            to={coursePath}
            onClick={(e) => e.stopPropagation()}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 transition-all border border-white/10"
            title="تفاصيل المسار"
          >
            <BookOpen className="w-4 h-4" />
          </Link>

          <button
            type="button"
            onClick={handleCartClick}
            className={cn(
              "px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer",
              isEnrolled
                ? "bg-emerald-500 hover:bg-emerald-400 text-black"
                : isJustAdded
                ? "bg-emerald-500 text-black"
                : isInCart
                ? "bg-white/20 text-white hover:bg-white/30"
                : "bg-[#fbd700] hover:bg-[#ffe033] text-black"
            )}
          >
            {isEnrolled ? (
              <>
                <Video className="w-3.5 h-3.5" />
                <span>المشاهدة</span>
              </>
            ) : isJustAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>تمت الإضافة</span>
              </>
            ) : isInCart ? (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>في السلة</span>
              </>
            ) : (
              <>
                <span>تسجيل</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
};
