import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronRight, ChevronLeft, Briefcase, Star, Sparkles } from 'lucide-react';
import { cn } from '@client/lib/utils';
import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';
import { storeService } from '@client/services/storeService';
import { useStore } from '@client/context/StoreContext';
import { SeoHead } from '@client/components/SeoHead';

import { 
  FlowerBloomLineArt, 
  PaletteCraftLineArt, 
  StarBurstLineArt, 
  TerrazzoLineArt, 
  FeatherPenLineArt, 
  AbstractFaceLineArt, 
  CrownLineArt 
} from '@client/components/vectors/LineArt';

const stats = [
  { value: '+500', label: 'قطعة ومشروع فني' },
  { value: '+120', label: 'دورة وورشة عمل' },
  { value: '100%', label: 'إتقان وجُودة' },
  { value: '+5', label: 'سنين خبرة وشغف' }
];

export const Portfolio: React.FC = () => {
  const { settings } = useStore();
  const [selectedProject, setSelectedProject] = useState<any | null>(null);
  
  // Pagination & Filtering
  const [category, setCategory] = useState<string>('all');
  const [galleryIndex, setGalleryIndex] = useState(0);

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;
  const hasPortfolioSsr = category === 'all' && Boolean(initialSsrData?.portfolio?.data && initialSsrData.portfolio.data.length > 0);
  const hasPortfolioCategoriesSsr = Boolean(initialSsrData?.portfolioCategories && initialSsrData.portfolioCategories.length > 0);

  // Fetch dedicated categories list (API Splitting & Request Optimization)
  const { data: serverCategories } = useSWR(
    '/api/store/portfolio/categories',
    () => storeService.getPortfolioCategories(),
    {
      fallbackData: initialSsrData?.portfolioCategories,
      revalidateOnMount: !hasPortfolioCategoriesSsr,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateIfStale: false,
      dedupingInterval: 30000
    }
  );

  const getKey = useCallback((pageIndex: number, previousPageData: any) => {
    if (previousPageData && !previousPageData.nextCursor) return null; // Reached end
    const params: Record<string, string> = { limit: '8' };
    if (category !== 'all') params.category = category;
    if (pageIndex > 0 && previousPageData?.nextCursor) {
      params.cursor = previousPageData.nextCursor;
    }
    return ['/api/store/portfolio', JSON.stringify(params)];
  }, [category]);

  const { data, size, setSize, isValidating } = useSWRInfinite(
    getKey,
    ([, paramsJson]: [string, string]) => {
      const params = JSON.parse(paramsJson);
      return storeService.getPortfolio(params);
    },
    {
      fallbackData: hasPortfolioSsr && initialSsrData?.portfolio ? [initialSsrData.portfolio] : undefined,
      revalidateFirstPage: !hasPortfolioSsr,
      revalidateOnMount: !hasPortfolioSsr,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateIfStale: false,
      dedupingInterval: 30000,
      keepPreviousData: true
    }
  );

  const projects = data ? data.flatMap(page => page.data || []) : [];
  const isLoading = isValidating;
  const nextCursor = data && data[data.length - 1]?.nextCursor;

  // Fallback to client-side extraction if serverCategories is loading
  const categories = serverCategories && Array.isArray(serverCategories) && serverCategories.length > 0
    ? serverCategories
    : (Array.from(new Set(projects.map((p: any) => p.category).filter(Boolean))) as string[]);

  const loadMore = () => {
    if (nextCursor) {
      setSize(size + 1);
    }
  };

  const openProject = (project: any) => {
    setSelectedProject(project);
    setGalleryIndex(0);
  };

  const getVisibleImages = (project: any) => {
     if (!project) return [];
     const images = [project.image];
     try {
       if (project.images) {
          const parsed = JSON.parse(project.images);
          if (Array.isArray(parsed)) {
             images.push(...parsed);
          }
       }
     } catch(e) {}
     return images;
  };

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-slate-100 pt-24 pb-32 w-full overflow-hidden font-sans selection:bg-[#fbd700] selection:text-black" dir="rtl">
      <SeoHead
        title="معرض الأعمال والمشاريع المميزة"
        description="استعرض سابقة أعمال ومشاريع AZAI في تطوير الأنظمة والتطبيقات السحابية والحملات التسويقية عالية التأثير."
      />
      {/* Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* --- Abstract Background Elements & Cybernetic Tech Grid --- */}
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[140px]" />
          <div className="absolute top-[20%] left-[-10%] w-[500px] h-[500px] bg-amber-500/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[20%] w-[800px] h-[800px] bg-[#fbd700]/5 rounded-full blur-[150px]" />
          <div className="absolute inset-0 tech-grid-pattern opacity-25" />
        </div>

        {/* --- Hero Header Section --- */}
        <div className="flex flex-col items-center text-center mb-16 md:mb-24 relative z-10">
          {/* Floating Badges */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="absolute top-0 right-10 md:right-32 hidden md:flex flex-col items-center gap-2 pointer-events-none"
          >
            <div className="w-14 h-14 bg-[#181818]/90 backdrop-blur-md rounded-2xl shadow-xl flex items-center justify-center border border-[#2a2a2a] rotate-12">
              <Briefcase className="w-6 h-6 text-[#fbd700]" />
            </div>
            <div className="w-10 h-10 bg-[#fbd700] rounded-full shadow-lg flex items-center justify-center -rotate-12 translate-x-4 text-black font-black">
              <Star className="w-5 h-5 fill-black" />
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="absolute bottom-10 left-10 md:left-24 hidden md:flex flex-col items-center gap-2 pointer-events-none"
          >
            <div className="w-16 h-16 bg-[#181818]/90 backdrop-blur-md rounded-[2rem] shadow-xl flex items-center justify-center border border-[#2a2a2a] -rotate-12">
              <Star className="w-7 h-7 text-[#fbd700] fill-[#fbd700]" />
            </div>
          </motion.div>

          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#181818] border border-[#fbd700]/30 rounded-full text-xs font-black text-[#fbd700] mb-8 tracking-widest uppercase shadow-md"
          >
            <Sparkles className="w-4 h-4 text-[#fbd700]" />
            سجل إنجازات ومشاريع AZAI
          </motion.div>

          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.7, ease: "easeOut" }}
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white mb-6 tracking-tight relative leading-tight"
          >
            معرض المشاريع <span className="text-[#fbd700]">والحلول الرقمية</span>
          </motion.h1>
          
          <motion.p 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.7, ease: "easeOut" }}
            className="text-base md:text-xl text-slate-300 font-normal max-w-3xl leading-relaxed"
          >
            استكشف حلولنا البرمجية المبتكرة وحملاتنا التسويقية المصممة لتمكين الشركات من التوسع والريادة في العالم الرقمي.
          </motion.p>
        </div>

        {/* Filter Categories */}
        <div className="flex justify-center mb-16 relative z-10">
          <div className="flex flex-wrap items-center justify-center gap-3 bg-[#141414] p-2 rounded-full border border-[#262626]">
            <button 
              onClick={() => setCategory('all')} 
              className={cn(
                "px-7 py-2.5 rounded-full text-xs font-black transition-all duration-300 cursor-pointer", 
                category === 'all' 
                  ? "bg-[#fbd700] text-black shadow-lg" 
                  : "bg-transparent text-slate-400 hover:text-white hover:bg-[#1e1e1e]"
              )}
            >
              كافة المشاريع
            </button>
            {categories.map(c => (
               <button 
                  key={c}
                  onClick={() => setCategory(c)} 
                  className={cn(
                    "px-7 py-2.5 rounded-full text-xs font-black transition-all duration-300 cursor-pointer", 
                    category === c 
                      ? "bg-[#fbd700] text-black shadow-lg" 
                      : "bg-transparent text-slate-400 hover:text-white hover:bg-[#1e1e1e]"
                  )}
               >
                  {c}
               </button>
            ))}
          </div>
        </div>

        {/* Section 2: Projects Grid */}
        <div className="mb-28">
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 items-stretch">
              {projects.map((project, idx) => (
                 <motion.div 
                    key={project.id}
                    initial={{ opacity: 0, y: 40 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ delay: (idx % 3) * 0.1, duration: 0.6, ease: "easeOut" }}
                    onClick={(e) => {
                       e.stopPropagation();
                       openProject(project);
                    }}
                    className="group flex flex-col bg-[#141414] border border-[#262626] rounded-3xl p-4 shadow-xl hover:border-[#fbd700]/50 hover:shadow-[0_0_30px_rgba(251,215,0,0.1)] transition-all cursor-pointer h-full"
                 >
                    <div className="relative h-64 w-full flex-shrink-0 overflow-hidden rounded-2xl bg-[#1e1e1e] mb-5">
                       <img 
                          src={project.image} 
                          alt={project.title} 
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                       />
                       <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                       
                       {project.category && (
                         <div className="absolute top-4 right-4 bg-black/80 backdrop-blur-md px-3.5 py-1.5 rounded-full text-[11px] font-black text-[#fbd700] border border-[#fbd700]/30 shadow-md z-10">
                           {project.category}
                         </div>
                       )}
                    </div>
                    
                    <div className="px-2 flex-grow flex flex-col justify-start relative">
                       <div className="flex items-start justify-between gap-4 mb-3">
                          <h3 className="text-xl font-black text-white group-hover:text-[#fbd700] transition-colors duration-300 line-clamp-2 leading-tight">
                             {project.title}
                          </h3>
                          <div className="w-10 h-10 rounded-full bg-[#1e1e1e] border border-[#333] text-slate-400 flex items-center justify-center group-hover:bg-[#fbd700] group-hover:border-[#fbd700] group-hover:text-black transition-all duration-300 flex-shrink-0">
                             <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
                          </div>
                       </div>
                       <div className="text-xs text-slate-400 leading-relaxed font-normal line-clamp-2 text-ellipsis overflow-hidden break-words w-full pr-1" dangerouslySetInnerHTML={{ __html: project.description }} />
                    </div>
                 </motion.div>
              ))}
           </div>
           
           {/* Load More Button */}
           {nextCursor && (
              <div className="mt-16 flex justify-center">
                 <button 
                   onClick={loadMore}
                   disabled={isLoading}
                   className="bg-[#181818] hover:bg-[#222] text-white hover:text-[#fbd700] font-black text-xs py-3.5 px-8 rounded-2xl transition-all border border-[#333] shadow-md disabled:opacity-50 cursor-pointer"
                 >
                   {isLoading ? 'جاري التحميل...' : 'عرض المزيد من المشاريع'}
                 </button>
              </div>
           )}
        </div>

        {/* Section 3: Stats */}
        <div className="relative bg-[#141414] rounded-[2.5rem] p-10 md:p-16 mb-16 overflow-hidden border border-[#262626] shadow-2xl">
           {/* Abstract dark mode background */}
           <div className="absolute inset-0 z-0 opacity-15">
              <div className="absolute top-0 right-0 w-[30rem] h-[30rem] bg-[#fbd700] rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />
              <div className="absolute bottom-0 left-0 w-[30rem] h-[30rem] bg-amber-500 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4" />
           </div>

           <div className="relative z-10 flex flex-col items-center text-center mb-12">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#1e1e1e] border border-[#fbd700]/30 rounded-full text-xs font-black text-[#fbd700] mb-4 tracking-widest uppercase">
                 أرقام وإنجازات موثوقة
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-white tracking-tight mb-4">
                تأثيرنا <span className="text-[#fbd700]">بالأرقام</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-300 font-normal max-w-2xl mx-auto">
                شراكات ناجحة وحلول رقمية رفعت كفاءة أعمال شركائنا في مختلف القطاعات.
              </p>
           </div>

           <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 divide-x divide-x-reverse divide-white/10">
              {stats.map((stat, idx) => (
                 <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.1, duration: 0.5 }}
                    className="flex flex-col items-center justify-center p-6"
                 >
                    <span className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-slate-400 mb-3 font-mono tracking-tighter" dir="ltr">
                      {stat.value}
                    </span>
                    <span className="text-xs md:text-sm text-[#fbd700] font-black text-center tracking-wide">
                      {stat.label}
                    </span>
                 </motion.div>
              ))}
           </div>
        </div>

      </div>

      {/* Project Details Modal */}
      <AnimatePresence>
         {selectedProject && (
            <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto"
            >
               <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 30 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  transition={{ type: "spring", damping: 25, stiffness: 300 }}
                  className="w-full max-w-5xl h-auto max-h-[90vh] bg-[#141414] border border-[#2a2a2a] rounded-[2rem] overflow-hidden flex flex-col md:flex-row shadow-2xl relative text-white"
                  dir="rtl"
               >
                  {/* Close Button */}
                  <button 
                     onClick={() => setSelectedProject(null)} 
                     className="absolute top-6 left-6 z-[210] w-10 h-10 bg-[#222] text-slate-300 hover:text-white hover:bg-[#333] border border-[#444] flex items-center justify-center rounded-full transition-all shadow-md cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  
                  {/* Text Section */}
                  <div className="w-full md:w-[45%] lg:w-[42%] p-8 md:p-10 flex flex-col order-2 md:order-1 pt-12 overflow-y-auto custom-scrollbar h-full md:h-[90vh] bg-[#141414]">
                     <div className="mb-6">
                        {selectedProject.category && (
                          <span className="text-[#fbd700] text-xs font-black tracking-widest uppercase mb-3 block">
                             {selectedProject.category}
                          </span>
                        )}
                        <h2 className="text-2xl lg:text-3xl font-black text-white leading-tight">
                           {selectedProject.title}
                        </h2>
                     </div>
                     
                     <div className="text-xs sm:text-sm text-slate-300 mb-8 font-normal leading-relaxed" dangerouslySetInnerHTML={{ __html: selectedProject.description }} />
                     
                     <div className="grid grid-cols-2 gap-y-6 gap-x-4 pt-6 border-t border-[#262626] mt-auto">
                        {selectedProject.clientName && (
                          <div>
                             <div className="text-slate-400 text-[11px] font-bold mb-1 uppercase tracking-wider">الشريك / العميل</div>
                             <div className="text-white font-black text-sm">{selectedProject.clientName}</div>
                          </div>
                        )}
                        {selectedProject.completionDate && (
                          <div>
                             <div className="text-slate-400 text-[11px] font-bold mb-1 uppercase tracking-wider">تاريخ الإنجاز</div>
                             <div className="text-white font-black text-sm">{selectedProject.completionDate}</div>
                          </div>
                        )}
                        {selectedProject.projectDuration && (
                          <div className="col-span-2">
                             <div className="text-slate-400 text-[11px] font-bold mb-1 uppercase tracking-wider">المدة الزمنية</div>
                             <div className="text-white font-black text-sm">{selectedProject.projectDuration}</div>
                          </div>
                        )}
                     </div>
                  </div>
                  
                  {/* Image Gallery Section */}
                  <div className="w-full md:w-[55%] lg:w-[58%] h-[35vh] md:h-[90vh] order-1 md:order-2 bg-[#0e0e0e] relative">
                     {(() => {
                        const images = getVisibleImages(selectedProject);
                        return (
                           <div className="absolute inset-0 flex items-center justify-center bg-[#0e0e0e]">
                             <img src={images[galleryIndex]} alt={selectedProject.title} className="w-full h-full object-cover animate-in fade-in duration-500" key={galleryIndex} />
                             
                             {/* Image Overlay Gradient for Controls */}
                             <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />

                             {images.length > 1 && (
                                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/60 backdrop-blur-xl p-2 rounded-full shadow-2xl border border-white/10">
                                  <button onClick={(e) => { e.stopPropagation(); setGalleryIndex((idx) => (idx === 0 ? images.length - 1 : idx - 1)); }} className="w-8 h-8 bg-[#222] hover:bg-[#fbd700] text-white hover:text-black flex items-center justify-center rounded-full transition-all shadow-sm cursor-pointer">
                                    <ChevronRight className="w-4 h-4" />
                                  </button>
                                  <div className="text-white font-mono font-bold text-xs tracking-widest" dir="ltr">
                                    {galleryIndex + 1} / {images.length}
                                  </div>
                                  <button onClick={(e) => { e.stopPropagation(); setGalleryIndex((idx) => (idx === images.length - 1 ? 0 : idx + 1)); }} className="w-8 h-8 bg-[#222] hover:bg-[#fbd700] text-white hover:text-black flex items-center justify-center rounded-full transition-all shadow-sm cursor-pointer">
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>
                                </div>
                             )}
                           </div>
                        );
                     })()}
                  </div>
               </motion.div>
            </motion.div>
         )}
      </AnimatePresence>

    </div>
  );
};
