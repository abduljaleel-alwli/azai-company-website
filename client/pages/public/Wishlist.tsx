import React from 'react';
import useSWR from 'swr';
import { useStore } from '@client/context/StoreContext';
import { ProductCard } from '@client/components/ProductCard';
import { CourseCard } from '@client/components/CourseCard';
import { lmsService, CourseSummary } from '@client/services/lmsService';
import { Heart, ShoppingBag, Sparkles, ArrowLeft, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';

export const Wishlist: React.FC = () => {
  const { products, wishlist } = useStore();
  
  const hasWishlistItems = Boolean(wishlist && wishlist.length > 0);
  const { data: coursesData } = useSWR(
    hasWishlistItems ? '/lms/courses/wishlist_fetch' : null,
    () => lmsService.getCourses({ limit: 100 }).catch(() => ({ courses: [] })),
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  const coursesList: CourseSummary[] = coursesData?.courses || [];
  
  const wishlistProducts = products.filter(p => wishlist?.includes(p.id));
  const wishlistCourses = coursesList.filter(c => wishlist?.includes(c.id));

  const totalWishlistItems = wishlistProducts.length + wishlistCourses.length;

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-slate-100 py-16 md:py-24 font-sans relative overflow-hidden selection:bg-[#fbd700] selection:text-black" dir="rtl">
      <SeoHead title="قائمة المفضلة والمحفوظات - AZAI" robots="noindex, nofollow" />
      {/* Background Gradients */}
      <div className="absolute inset-0 tech-grid-pattern opacity-25 pointer-events-none" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-[#fbd700]/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-20 -left-40 w-72 h-72 bg-amber-500/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header Section */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#181818] text-[#fbd700] text-xs font-black mb-4 shadow-sm border border-[#fbd700]/30">
                <Sparkles className="w-4 h-4 text-[#fbd700]" />
                <span>مساحتك الخاصة</span>
              </div>
              <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight mb-4">
                قائمة المفضلة والمحفوظات
              </h1>
              <p className="text-slate-400 max-w-xl text-base md:text-lg">
                اجمع الدورات التدريبية والحلول البرمجية التي تهمك في مكان واحد للوصول السريع إليها.
              </p>
            </div>
            
            {totalWishlistItems > 0 && (
              <div className="flex items-center gap-3 bg-[#141414] px-6 py-4 rounded-2xl shadow-md border border-[#262626]">
                <div className="bg-[#1e1e1e] p-2.5 rounded-xl border border-[#333]">
                  <Heart className="w-5 h-5 text-[#fbd700] fill-[#fbd700]" />
                </div>
                <div className="flex flex-col">
                  <span className="font-black text-white text-lg leading-none">
                    {totalWishlistItems}
                  </span>
                  <span className="text-slate-400 text-xs font-medium">عنصراً محفوظاً</span>
                </div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Content Section */}
        {totalWishlistItems === 0 ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#141414] rounded-[32px] p-10 md:p-20 text-center border border-[#262626] shadow-2xl flex flex-col items-center justify-center relative overflow-hidden"
          >
            <motion.div 
              animate={{ 
                y: [0, -10, 0],
              }}
              transition={{ 
                duration: 4, 
                repeat: Infinity, 
                ease: "easeInOut" 
              }}
              className="relative mb-8"
            >
              <div className="w-32 h-32 bg-[#181818] rounded-3xl flex items-center justify-center border border-[#333] shadow-xl relative z-10">
                <Heart className="w-16 h-16 text-slate-600" strokeWidth={1.5} />
              </div>
            </motion.div>

            <h2 className="text-2xl md:text-3xl font-black text-white mb-4 relative z-10">
              قائمة المفضلة فارغة حالياً
            </h2>
            <p className="text-slate-400 mb-10 max-w-lg mx-auto relative z-10 text-base leading-relaxed">
              لم تقم بإضافة أية دورات أو خدمات إلى مفضلتك بعد. استكشف أكاديمية AZAI والحلول الرقمية لاختيار ما يناسب أهدافك.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center gap-4 relative z-10">
              <Link 
                to="/courses"
                className="flex items-center gap-3 bg-[#fbd700] text-black px-7 py-3.5 rounded-xl font-black text-sm hover:bg-[#e5c400] transition-all shadow-lg cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-black" />
                <span>استكشف الأكاديمية</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <Link 
                to="/shop"
                className="flex items-center gap-3 bg-[#1e1e1e] text-white border border-[#333] px-7 py-3.5 rounded-xl font-bold text-sm hover:bg-[#252525] transition-all cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-[#fbd700]" />
                <span>استكشف الكتالوج</span>
              </Link>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-12">
            {wishlistCourses.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-6">
                  <BookOpen className="w-5 h-5 text-[#fbd700]" />
                  <h2 className="text-2xl font-black text-white">الدورات التدريبية المفضلة ({wishlistCourses.length})</h2>
                </div>
                <motion.div 
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
                >
                  <AnimatePresence>
                    {wishlistCourses.map(course => (
                      <motion.div key={course.id} variants={itemVariants} layout>
                        <CourseCard course={course} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              </div>
            )}

            {wishlistProducts.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-6">
                  <ShoppingBag className="w-5 h-5 text-[#fbd700]" />
                  <h2 className="text-2xl font-black text-white">المنتجات والحلول المفضلة ({wishlistProducts.length})</h2>
                </div>
                <motion.div 
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                >
                  <AnimatePresence>
                    {wishlistProducts.map(product => (
                      <motion.div key={product.id} variants={itemVariants} layout>
                        <ProductCard product={product} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
