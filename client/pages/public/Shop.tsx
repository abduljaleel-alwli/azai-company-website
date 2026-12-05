import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import { useStore } from '@client/context/StoreContext';
import { ProductCard } from '@client/components/ProductCard';
import { CategoryIcon } from '@client/components/CategoryIcon';
import { SeoHead } from '@client/components/SeoHead';
import { Product } from '@shared/types';
import { storeService } from '@client/services/storeService';
import { swrKeys } from '@client/lib/swrKeys';
import { Search, SlidersHorizontal, ChevronDown, Grid, List as ListIcon, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@client/lib/utils';
import { Link } from 'react-router-dom';
import { formatPrice } from '@client/utils/priceUtils';

import { 
  PaletteCraftLineArt, 
  CandleLineArt, 
  TerrazzoLineArt, 
  ShoppingBagLineArt, 
  PerfumeBottleLineArt, 
  CraftPotteryLineArt, 
  SparklesClusterLineArt 
} from '@client/components/vectors/LineArt';

export const Shop: React.FC = () => {
  const { categories } = useStore();

  // Filters state
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [finalSearch, setFinalSearch] = useState(''); 
  const [selectedCategory, setSelectedCategory] = useState<string | 'all'>('all');
  const [maxPrice, setMaxPrice] = useState<number>(2000); 
  const [activeMaxPrice, setActiveMaxPrice] = useState<number>(2000); 
  const [inStock, setInStock] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  
  // UI state
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Query Params Memoization
  const searchQueryParams = useMemo(() => ({
    page,
    limit: 12,
    search: finalSearch,
    categoryId: selectedCategory,
    maxPrice: maxPrice < 2000 ? maxPrice : '',
    inStock: inStock ? 'true' : '',
    sortBy
  }), [page, finalSearch, selectedCategory, maxPrice, inStock, sortBy]);

  // Unique SWR Key
  const swrKey = useMemo(() => swrKeys.shopCatalog(searchQueryParams), [searchQueryParams]);

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;
  const isDefaultShopQuery = page === 1 && !finalSearch && selectedCategory === 'all' && maxPrice >= 2000 && !inStock && sortBy === 'newest';
  const hasSsrCatalog = isDefaultShopQuery && Boolean(initialSsrData?.shopCatalog?.data && initialSsrData.shopCatalog.data.length > 0);

  // SWR Caching & Deduplication Layer
  const { data: searchResult, isLoading: loading } = useSWR(
    swrKey,
    () => storeService.searchProducts(searchQueryParams),
    {
      fallbackData: hasSsrCatalog ? initialSsrData?.shopCatalog : undefined,
      revalidateOnMount: !hasSsrCatalog,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true
    }
  );

  const products: Product[] = searchResult?.data || [];
  const total: number = searchResult?.total || 0;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFinalSearch(searchTerm.trim());
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setFinalSearch('');
    setSelectedCategory('all');
    setActiveMaxPrice(2000);
    setMaxPrice(2000);
    setInStock(false);
    setSortBy('newest');
    setPage(1);
  };

  const filteredCategories = React.useMemo(() => categories.filter(c => c.isActive !== false), [categories]);
  const parentCategories = React.useMemo(() => filteredCategories.filter(c => !c.parentId).sort((a,b) => (a.sortOrder||0) - (b.sortOrder||0)), [filteredCategories]);
  const toggleAccordion = (id: string) => setOpenAccordion(prev => prev === id ? null : id);
  const totalPages = Math.ceil(total / 12);

  // Active filter helper label
  const activeCategoryObject = useMemo(() => {
    if (selectedCategory === 'all') return null;
    return categories.find(c => c.id === selectedCategory);
  }, [categories, selectedCategory]);

  const hasActiveFilters = Boolean(finalSearch || selectedCategory !== 'all' || maxPrice < 2000 || inStock);

  return (
    <div className="relative min-h-screen bg-[#0e0e0e] text-slate-100 pt-20 md:pt-24 pb-16 md:pb-24 w-full overflow-hidden font-sans selection:bg-[#fbd700] selection:text-black" dir="rtl">
      <SeoHead
        title={activeCategoryObject ? `${activeCategoryObject.name} | حلول ومنتجات AZAI` : "المتجر والأنظمة الرقمية والحلول البرمجية"}
        description="استكشف واشترِ أحدث الأنظمة البرمجية والباقات التسويقية والحلول الرقمية المتطورة لدعم أعمالك."
      />
      
      {/* Tech Grid Background & Subtle Glows */}
      <div className="absolute inset-0 tech-grid-pattern opacity-25 pointer-events-none" />
      <div className="absolute top-20 right-1/4 w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-20 left-10 w-[500px] h-[500px] bg-amber-500/5 rounded-full blur-[120px] pointer-events-none" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="flex flex-col md:flex-row justify-between items-center md:items-end gap-6 mb-8 border-b border-[#222] pb-8 relative">
          <div className="flex flex-col items-center md:items-start text-center md:text-right w-full md:w-auto min-w-0">
            <div className="flex items-center justify-center md:justify-start gap-3 mb-3 w-full">
              <div className="w-8 h-1 bg-[#fbd700] rounded-full" />
              <h2 className="text-[#fbd700] font-black tracking-wider text-xs md:text-sm uppercase">AZAI Solutions Catalog</h2>
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight break-words min-w-0">
              المتجر والحلول الرقمية
            </h1>
          </div>
          <div className="flex flex-col-reverse md:flex-row items-center gap-3 w-full md:w-auto min-w-0">
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between w-full md:w-auto gap-3">
               <button onClick={() => setIsFilterOpen(!isFilterOpen)} className="lg:hidden flex items-center justify-center gap-2 px-4 py-3 bg-[#181818] border border-[#333] rounded-2xl text-slate-200 font-bold flex-grow md:flex-grow-0 hover:bg-[#222] transition-colors shadow-sm cursor-pointer">
                  <SlidersHorizontal className="w-5 h-5 text-[#fbd700]" /> الفلاتر
                  {hasActiveFilters && <span className="w-2.5 h-2.5 rounded-full bg-[#fbd700] animate-pulse" />}
               </button>
               <div className="flex bg-[#181818] border border-[#333] rounded-2xl overflow-hidden p-1 shrink-0 shadow-sm">
                  <button onClick={() => setViewMode('grid')} title="عرض شبكي" className={cn("p-2 rounded-xl transition-colors cursor-pointer", viewMode === 'grid' ? "bg-[#fbd700] text-black font-black" : "text-slate-400 hover:text-white hover:bg-[#252525]")}><Grid className="w-5 h-5" /></button>
                  <button onClick={() => setViewMode('list')} title="عرض قائمة" className={cn("p-2 rounded-xl transition-colors cursor-pointer", viewMode === 'list' ? "bg-[#fbd700] text-black font-black" : "text-slate-400 hover:text-white hover:bg-[#252525]")}><ListIcon className="w-5 h-5" /></button>
               </div>
            </div>
            <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80 group">
              <button type="submit" className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-[#fbd700] transition-colors cursor-pointer">
                 <Search className="w-full h-full" />
              </button>
              <input type="text" placeholder="ابحث عن منتج أو حل رقمي..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-4 pr-12 py-3.5 bg-[#181818] border border-[#333] rounded-2xl focus:border-[#fbd700] outline-none transition-all text-white font-medium placeholder:text-slate-500" />
              {searchTerm && (
                <button type="button" onClick={() => { setSearchTerm(''); setFinalSearch(''); setPage(1); }} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
          </div>
        </div>

        {/* Active Filters Bar */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 mb-6 bg-[#141414] p-4 rounded-2xl border border-[#262626] shadow-sm">
            <span className="text-xs font-bold text-slate-400 ml-2">الفلاتر النشطة:</span>
            {finalSearch && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1e1e1e] text-[#fbd700] font-bold text-xs rounded-lg border border-[#fbd700]/30">
                بحث: "{finalSearch}"
                <button onClick={() => { setSearchTerm(''); setFinalSearch(''); setPage(1); }} className="hover:text-red-400 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              </span>
            )}
            {activeCategoryObject && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1e1e1e] text-[#fbd700] font-bold text-xs rounded-lg border border-[#fbd700]/30">
                قسم: {activeCategoryObject.name}
                <button onClick={() => { setSelectedCategory('all'); setPage(1); }} className="hover:text-red-400 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              </span>
            )}
            {maxPrice < 2000 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1e1e1e] text-[#fbd700] font-bold text-xs rounded-lg border border-[#fbd700]/30">
                أقصى سعر: {formatPrice(maxPrice)}
                <button onClick={() => { setActiveMaxPrice(2000); setMaxPrice(2000); setPage(1); }} className="hover:text-red-400 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              </span>
            )}
            {inStock && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1e1e1e] text-[#fbd700] font-bold text-xs rounded-lg border border-[#fbd700]/30">
                متوفر فقط
                <button onClick={() => { setInStock(false); setPage(1); }} className="hover:text-red-400 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              </span>
            )}
            <button onClick={handleClearFilters} className="text-xs text-red-400 hover:text-red-300 font-bold mr-auto underline underline-offset-4 cursor-pointer">
              مسح الجميع
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-4 lg:gap-10 relative">
          {/* Mobile Filter Backdrop */}
          {isFilterOpen && (
            <div 
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] lg:hidden transition-opacity"
              onClick={() => setIsFilterOpen(false)}
            />
          )}

          {/* Sidebar / Filters */}
          <div className={cn(
            "fixed lg:static top-0 right-0 h-full lg:h-auto w-[320px] lg:w-64 bg-[#141414] lg:bg-transparent z-[70] lg:z-auto transition-transform duration-300 ease-in-out overflow-y-auto lg:overflow-visible flex-shrink-0 lg:block",
            isFilterOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"
          )}>
            <div className="bg-[#141414] p-6 lg:rounded-[24px] border-l lg:border border-[#262626] shadow-2xl lg:shadow-md flex flex-col items-start text-right min-h-full lg:min-h-0">
               <div className="flex items-center justify-between w-full mb-8 pb-4 border-b border-[#222] lg:hidden">
                 <h3 className="text-2xl font-black text-white">الفلاتر</h3>
                 <button onClick={() => setIsFilterOpen(false)} className="p-2 text-slate-400 hover:bg-[#222] hover:text-white rounded-full transition-colors bg-[#181818] cursor-pointer">
                   <X className="w-5 h-5" />
                 </button>
               </div>
               
               <h3 className="text-xl font-black text-white mb-6 w-full hidden lg:block">ترتيب حسب</h3>
               <h3 className="text-sm font-bold text-slate-400 mb-3 w-full lg:hidden">ترتيب حسب</h3>
               <select value={sortBy} onChange={e => { setSortBy(e.target.value); setPage(1); }} className="w-full py-3 px-4 bg-[#1e1e1e] border border-[#333] rounded-xl text-white font-bold outline-none mb-6 text-right cursor-pointer hover:border-[#fbd700]/50 transition-colors">
                 <option value="newest" className="bg-[#181818] text-white">الأحدث وصولاً</option>
                 <option value="oldest" className="bg-[#181818] text-white">الأقدم</option>
                 <option value="price_asc" className="bg-[#181818] text-white">السعر: من الأقل للأعلى</option>
                 <option value="price_desc" className="bg-[#181818] text-white">السعر: من الأعلى للأقل</option>
               </select>

              <h3 className="text-xl font-black text-white mb-6 w-full hidden lg:block">التصنيفات</h3>
              <h3 className="text-sm font-bold text-slate-400 mb-3 w-full lg:hidden">التصنيفات</h3>
              <div className="flex flex-col gap-2 mb-6 w-full">
                <button onClick={() => { setSelectedCategory('all'); setPage(1); }} className={cn("px-5 py-3 rounded-xl text-right font-bold text-sm transition-all cursor-pointer", selectedCategory === 'all' ? "bg-[#fbd700] text-black font-black shadow-md" : "text-slate-300 hover:bg-[#1e1e1e] hover:text-white")}>
                  كافة المنتجات
                </button>
                {parentCategories.map(cat => {
                  const subCats = filteredCategories.filter(c => c.parentId === cat.id).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
                  const isOpen = openAccordion === cat.id;
                  const isSelected = selectedCategory === cat.id || subCats.some(s => s.id === selectedCategory);
                  return (
                    <div key={cat.id} className="flex flex-col">
                      <button onClick={() => { if (subCats.length > 0) toggleAccordion(cat.id); setSelectedCategory(cat.id); setPage(1); }} 
                        className={cn("px-5 py-3 rounded-xl text-right font-bold text-sm flex items-center justify-between transition-all cursor-pointer", isSelected ? "bg-[#1e1e1e] border border-[#fbd700]/40 text-[#fbd700]" : "text-slate-300 hover:bg-[#1e1e1e] hover:text-white")}>
                        <span className="flex items-center gap-3 min-w-0">
                          <CategoryIcon iconString={cat.image} className="w-5 h-5 opacity-80 shrink-0" fallbackClassName="w-4 h-4" />
                          <span className="truncate">{cat.name}</span>
                        </span>
                        {subCats.length > 0 && <ChevronDown className={cn("w-4 h-4 transition-transform shrink-0", isOpen ? "" : "rotate-90")} />}
                      </button>
                      <AnimatePresence>
                        {isOpen && subCats.length > 0 && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden mr-4 mt-2 pr-4 border-r-2 border-[#fbd700]/30 flex flex-col gap-1">
                             {subCats.map(sub => (
                               <button key={sub.id} onClick={() => { setSelectedCategory(sub.id); setPage(1); }} className={cn("px-4 py-2 text-sm font-bold text-right rounded-lg flex items-center gap-2 transition-all cursor-pointer", selectedCategory === sub.id ? "text-[#fbd700] bg-[#1e1e1e]" : "text-slate-400 hover:text-white hover:bg-[#1a1a1a]")}>
                                  <span className={cn("w-1.5 h-1.5 rounded-full", selectedCategory === sub.id ? "bg-[#fbd700]" : "bg-slate-600")} />{sub.name}
                               </button>
                             ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              <div className="w-full mb-8">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-black text-white">أقصى سعر</h3>
                  <span className="text-xs font-black text-[#fbd700] bg-[#1e1e1e] px-2.5 py-1 rounded-lg border border-[#fbd700]/30">
                    {activeMaxPrice >= 2000 ? 'الكل' : formatPrice(activeMaxPrice)}
                  </span>
                </div>
                <input 
                  type="range" 
                  min="30" 
                  max="2000" 
                  step="10"
                  value={activeMaxPrice} 
                  onChange={e => {
                    const val = Number(e.target.value);
                    setActiveMaxPrice(val);
                    setMaxPrice(val);
                    setPage(1);
                  }} 
                  className="w-full h-2 bg-[#222] rounded-lg appearance-none cursor-pointer accent-[#fbd700]" 
                />
                <div className="flex justify-between text-[11px] font-bold text-slate-500 mt-1">
                  <span>{formatPrice(30)}</span>
                  <span>{formatPrice(2000)}+</span>
                </div>
              </div>

              <label className="flex items-center justify-start gap-3 cursor-pointer w-full p-2.5 rounded-xl border border-[#2a2a2a] hover:bg-[#1a1a1a] transition-colors">
                 <input type="checkbox" checked={inStock} onChange={e => { setInStock(e.target.checked); setPage(1); }} className="w-5 h-5 rounded accent-[#fbd700] bg-[#222] shrink-0" />
                 <span className="font-bold text-sm text-slate-300">متوفر في المخزون فقط</span>
              </label>

              {hasActiveFilters && (
                <button onClick={handleClearFilters} className="w-full py-3 mt-6 bg-[#1e1e1e] hover:bg-[#282828] text-slate-200 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer border border-[#333]">
                  <X className="w-4 h-4" /> إعادة ضبط الفلاتر
                </button>
              )}
            </div>
          </div>

          <div className="flex-grow w-full min-w-0">
            <AnimatePresence mode="popLayout">
              {loading ? (
                <div className={cn(viewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8" : "flex flex-col gap-6")}>
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="bg-[#141414] rounded-3xl p-4 border border-[#262626] animate-pulse flex flex-col gap-4 h-[380px]">
                      <div className="w-full h-48 bg-[#222] rounded-2xl" />
                      <div className="h-5 bg-[#222] rounded w-3/4" />
                      <div className="h-4 bg-[#1a1a1a] rounded w-1/2" />
                      <div className="mt-auto flex justify-between items-center">
                        <div className="h-6 bg-[#222] rounded w-1/3" />
                        <div className="h-10 bg-[#222] rounded-xl w-24" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : products.length > 0 ? (
                <div className={cn(viewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8" : "flex flex-col gap-6")}>
                  {products.map(p => (
                    <motion.div key={p.id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.3 }} className="relative group">
                      <ProductCard product={p} layout={viewMode} />
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-24 bg-[#141414] rounded-[32px] border border-[#262626] text-center px-6 shadow-2xl">
                  <div className="w-20 h-20 bg-[#1e1e1e] border border-[#333] rounded-3xl flex items-center justify-center mb-5 text-[#fbd700]">
                    <Search className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-black text-white mb-2">لم يتم العثور على نتائج</h3>
                  <p className="text-slate-400 font-normal max-w-md text-sm mb-6">
                    لم نجد أية منتجات تطابق معايير البحث أو الفلاتر المحددة. جرب تغيير كلمة البحث أو إعادة ضبط الفلاتر.
                  </p>
                  <button onClick={handleClearFilters} className="px-6 py-3 bg-[#fbd700] text-black font-black rounded-2xl shadow-lg hover:bg-[#e5c400] transition-all text-sm cursor-pointer">
                    إعادة ضبط جميع الفلاتر
                  </button>
                </div>
              )}
            </AnimatePresence>

            {totalPages > 1 && (
               <div className="flex justify-center items-center gap-2 mt-10 md:mt-14 flex-wrap">
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button key={i} onClick={() => setPage(i + 1)} className={cn("w-11 h-11 rounded-2xl font-black transition-all border text-sm shadow-sm cursor-pointer", page === i + 1 ? "bg-[#fbd700] text-black border-[#fbd700] shadow-[0_0_15px_rgba(251,215,0,0.25)] scale-105" : "bg-[#141414] border-[#2a2a2a] text-slate-300 hover:text-white hover:bg-[#222]")}>
                      {i + 1}
                    </button>
                  ))}
               </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
