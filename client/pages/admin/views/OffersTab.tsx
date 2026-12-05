import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import useSWR from 'swr';
import { adminService } from '@client/services/adminService';
import { useUi } from '@client/context/UiContext';
import { useStore } from '@client/context/StoreContext';
import { 
  Package, AlertCircle, 
  Search, Percent, Flame, RefreshCw, 
  ChevronLeft, ChevronRight, Lightbulb, Save,
  BadgePercent, Tag, Filter, ShieldCheck,
  SlidersHorizontal, X, ChevronsLeft, ChevronsRight,
  ArrowUpDown, DollarSign, Boxes, RotateCcw
} from 'lucide-react';
import { cn, preventNonNumericDecimalInput, preventNonNumericDecimalPaste } from '@client/lib/utils';
import { CURRENCY_CONFIG } from '@client/utils/priceUtils';

export const OffersTab: React.FC = () => {
  const { toast } = useUi();
  const { categories } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [editedFields, setEditedFields] = useState<Record<string, any>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Server-side state initialized strictly from URL search params
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') || '');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [onlyOffersFilter, setOnlyOffersFilter] = useState(() => searchParams.get('onlyOffers') === 'true');
  const [isFeaturedOfferFilter, setIsFeaturedOfferFilter] = useState(() => searchParams.get('isFeaturedOffer') === 'true');
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get('category') || 'all');
  const [stockStatus, setStockStatus] = useState(() => searchParams.get('stockStatus') || 'all');
  const [minPrice, setMinPrice] = useState(() => searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get('maxPrice') || '');
  const [sortBy, setSortBy] = useState<any>(() => searchParams.get('sortBy') || 'updatedAt');
  const [order, setOrder] = useState<'asc' | 'desc'>(() => (searchParams.get('order') === 'asc' ? 'asc' : 'desc'));
  const [page, setPage] = useState(() => Math.max(1, parseInt(searchParams.get('page') || '1') || 1));
  const [limit, setLimit] = useState(() => Math.max(1, parseInt(searchParams.get('limit') || '20') || 20));

  // Debounce search input to avoid spamming the backend API on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== searchQuery) {
        setSearchQuery(searchInput);
        setPage(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery]);

  // Synchronize URL search parameters with component filter state
  useEffect(() => {
    const params: Record<string, string> = {};
    if (searchQuery.trim()) params.q = searchQuery.trim();
    if (onlyOffersFilter) params.onlyOffers = 'true';
    if (isFeaturedOfferFilter) params.isFeaturedOffer = 'true';
    if (selectedCategory && selectedCategory !== 'all') params.category = selectedCategory;
    if (stockStatus && stockStatus !== 'all') params.stockStatus = stockStatus;
    if (minPrice) params.minPrice = minPrice;
    if (maxPrice) params.maxPrice = maxPrice;
    if (sortBy !== 'updatedAt') params.sortBy = sortBy;
    if (order !== 'desc') params.order = order;
    if (page > 1) params.page = String(page);
    if (limit !== 20) params.limit = String(limit);

    setSearchParams(params, { replace: true });
  }, [
    searchQuery, 
    onlyOffersFilter, 
    isFeaturedOfferFilter, 
    selectedCategory, 
    stockStatus, 
    minPrice, 
    maxPrice, 
    sortBy, 
    order, 
    page, 
    limit, 
    setSearchParams
  ]);

  // Dedicated SWR hook with deduplication & caching to execute server-side query
  const { data: offersResponse, mutate, isValidating, error } = useSWR(
    [
      '/admin/offers', 
      searchQuery, 
      onlyOffersFilter, 
      isFeaturedOfferFilter, 
      selectedCategory, 
      stockStatus, 
      minPrice, 
      maxPrice, 
      sortBy, 
      order, 
      page, 
      limit
    ],
    () => adminService.getOffers({ 
      search: searchQuery, 
      onlyOffers: onlyOffersFilter, 
      isFeaturedOffer: isFeaturedOfferFilter,
      categoryId: selectedCategory !== 'all' ? selectedCategory : undefined,
      stockStatus: stockStatus !== 'all' ? stockStatus : undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      sortBy,
      order,
      page, 
      limit 
    }),
    {
      revalidateOnFocus: false,
      dedupingInterval: 10000,
      keepPreviousData: true,
    }
  );

  const displayedProducts = offersResponse?.data || [];
  const pagination = offersResponse?.pagination || { 
    total: 0, 
    page: 1, 
    limit: 20, 
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: null,
    prevPage: null
  };
  const statistics = offersResponse?.stats || { 
    totalProducts: 0, 
    activeOffers: 0, 
    featuredOffers: 0,
    filteredCount: 0 
  };

  const hasActiveFilters = Boolean(
    searchQuery || 
    onlyOffersFilter || 
    isFeaturedOfferFilter || 
    (selectedCategory && selectedCategory !== 'all') || 
    (stockStatus && stockStatus !== 'all') || 
    minPrice || 
    maxPrice || 
    sortBy !== 'updatedAt' || 
    order !== 'desc'
  );

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setOnlyOffersFilter(false);
    setIsFeaturedOfferFilter(false);
    setSelectedCategory('all');
    setStockStatus('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('updatedAt');
    setOrder('desc');
    setPage(1);
  };

  const handleFieldChange = (id: string, field: string, value: any, product?: any) => {
    setEditedFields(prev => {
      const currentEdits = prev[id] || {};
      const newEdits = { ...currentEdits, [field]: value };

      if (field === 'isOffer') {
        if (!value) {
          newEdits.isFeaturedOffer = false;
          newEdits.offerPrice = '';
        } else {
          if ((newEdits.offerPrice === undefined || newEdits.offerPrice === '') && product?.offerPrice) {
            newEdits.offerPrice = product.offerPrice.toString();
          }
        }
      } else if (field === 'isFeaturedOffer') {
        if (value) {
          newEdits.isOffer = true;
          if ((newEdits.offerPrice === undefined || newEdits.offerPrice === '') && product?.offerPrice) {
            newEdits.offerPrice = product.offerPrice.toString();
          }
        }
      } else if (field === 'offerPrice') {
        const numericVal = parseFloat(value);
        if (!isNaN(numericVal) && numericVal > 0) {
          newEdits.isOffer = true;
        }
      }

      return {
        ...prev,
        [id]: newEdits
      };
    });
  };

  const handleSave = async (p: any) => {
    const edits = editedFields[p.id];
    if (!edits) return;

    const isOfferFinal = edits.isOffer !== undefined ? edits.isOffer : (p.isOffer || false);
    const isFeaturedFinal = edits.isFeaturedOffer !== undefined ? edits.isFeaturedOffer : (p.isFeaturedOffer || false);
    const rawOfferPrice = edits.offerPrice !== undefined ? edits.offerPrice : p.offerPrice;
    const numericOfferPrice = rawOfferPrice !== null && rawOfferPrice !== '' ? parseFloat(rawOfferPrice) : null;

    if (isOfferFinal) {
      if (numericOfferPrice === null || isNaN(numericOfferPrice) || numericOfferPrice <= 0) {
        toast('يرجى تحديد سعر عرض أكبر من الصفر عند تفعيل العرض الخاص', 'error');
        return;
      }
      if (numericOfferPrice >= p.price) {
        toast(`سعر العرض (${numericOfferPrice} ${CURRENCY_CONFIG.symbol}) يجب أن يكون أقل من السعر الأصلي (${p.price} ${CURRENCY_CONFIG.symbol})`, 'error');
        return;
      }
    }

    setSavingId(p.id);
    const payload: any = {
      isOffer: isOfferFinal,
      isFeaturedOffer: isOfferFinal ? isFeaturedFinal : false,
      offerPrice: isOfferFinal ? numericOfferPrice : null
    };

    try {
      await adminService.updateOffer(p.id, payload);
      toast('تم حفظ التعديلات على العرض بنجاح في قاعدة البيانات', 'success');

      setEditedFields(prev => {
        const copy = { ...prev };
        delete copy[p.id];
        return copy;
      });

      mutate();
    } catch (err: any) {
      toast(err?.message || 'فشل تحديث العرض. يرجى تكرار المحاولة', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 text-right" dir="rtl">
       
       {/* Header */}
       <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200/60 shadow-[0_12px_45px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-blue-500/5 rounded-full blur-[70px] pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-14 h-14 bg-gradient-to-tr from-slate-900 to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-lg shadow-slate-950/10 shrink-0">
                <Percent className="w-6 h-6 text-emerald-400" />
             </div>
             <div>
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                   <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">إدارة العروض والخصومات الحصرية</h2>
                   <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-black rounded-lg border border-emerald-200 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      فلترة وتجزئة بالخادم (Server-Side)
                   </span>
                </div>
                <p className="text-slate-400 text-xs font-bold mt-1.5 leading-relaxed">تصفية وتجزئة البيانات مباشرة من قاعدة البيانات مع نظام صلاحيات هجين (Hybrid RBAC)</p>
             </div>
          </div>

          <div className="flex items-center gap-2 relative z-10 w-full md:w-auto shrink-0 self-end md:self-auto">
             <div className="text-xs text-slate-500 font-bold bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2.5 flex items-center gap-2">
                {isValidating && <RefreshCw className="w-3.5 h-3.5 text-emerald-500 animate-spin" />}
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                صلاحية المدير الفائق (Super Admin) محققة
             </div>
          </div>
       </div>

       {/* Analytical Stat Cards */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Total Catalog */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">إجمالي الكتالوج (قاعدة البيانات)</p>
                <p className="text-2xl font-black text-slate-800">
                    {statistics.totalProducts} <span className="text-xs text-slate-400 font-bold">صنف مسجل</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/60 flex items-center justify-center text-slate-600 shrink-0">
                <Package className="w-5 h-5 text-slate-700" />
             </div>
          </div>

          {/* Active Offers */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">العروض النشطة حالياً</p>
                <p className="text-2xl font-black text-emerald-600">
                    {statistics.activeOffers} <span className="text-xs text-emerald-400 font-bold">بخصومات سارية</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <BadgePercent className="w-5 h-5" />
             </div>
          </div>

          {/* Featured Offers */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all relative overflow-hidden">
             {statistics.featuredOffers >= 4 && (
               <div className="absolute top-0 left-0 w-2 h-full bg-amber-500" />
             )}
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">العروض المثبتة بالرئيسية</p>
                <p className="text-2xl font-black text-amber-600">
                    {statistics.featuredOffers} <span className="text-xs text-slate-400 font-bold">من أصل 4 مسموحة</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                <Flame className="w-5 h-5" />
             </div>
          </div>
       </div>

       {/* Helpful Info Panel */}
       <div className="bg-blue-50/50 rounded-3xl border border-blue-100 p-5 flex items-start gap-4 text-xs font-bold text-blue-900 shadow-xs relative overflow-hidden">
          <div className="absolute top-[-30px] right-[-30px] w-20 h-20 bg-blue-500/10 rounded-full blur-xl pointer-events-none" />
          <Lightbulb className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
             <h4 className="font-black text-blue-950 mb-1">نظام الفلترة والتجزئة بالخادم (Server-Side Engine)</h4>
             <p className="text-blue-800 leading-relaxed font-bold">
                تتم كافة الاستعلامات وتصفية البيانات الحصرية مباشرة في الخادم (Prisma ORM) لضمان الأمان العالي، وتقليل استهلاك الذاكرة، والتأكد من مطابقة صلاحيات المستخدم عبر طبقة الـ Middleware وطبقة الـ Controller.
             </p>
          </div>
       </div>

       {/* Browsing & Server-Side Searching Console */}
       <div className="bg-white p-5 rounded-3xl border border-slate-200/50 shadow-sm space-y-4">
          
          <div className="flex flex-col lg:flex-row justify-between items-center gap-4">
             
             {/* Search Input & Basic Filters */}
             <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto flex-1">
                {/* Search Input */}
                <div className="relative w-full sm:w-80 text-right">
                   <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                   <input 
                      type="text" 
                      placeholder="بحث بالخادم باسم المنتج أو SKU أو الوصف..." 
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-9 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 placeholder:text-slate-400 transition-all text-right"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                   />
                   {searchInput && (
                     <button
                       type="button"
                       onClick={() => {
                         setSearchInput('');
                         setSearchQuery('');
                         setPage(1);
                       }}
                       className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                     >
                       <X className="w-3.5 h-3.5" />
                     </button>
                   )}
                </div>

                {/* Category Filter Select */}
                {categories && categories.length > 0 && (
                  <div className="relative w-full sm:w-52">
                     <select
                        value={selectedCategory}
                        onChange={(e) => {
                          setSelectedCategory(e.target.value);
                          setPage(1);
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500 appearance-none cursor-pointer"
                     >
                        <option value="all">جميع الفئات</option>
                        {categories.map((c: any) => (
                           <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                     </select>
                     <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                )}
             </div>
             
             {/* Quick Filter Toggles & Action Buttons */}
             <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-end">
                
                {/* Active Offers Filter Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setOnlyOffersFilter(!onlyOffersFilter);
                    setPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0",
                    onlyOffersFilter 
                      ? 'bg-emerald-600 text-white border-transparent shadow-sm shadow-emerald-600/20' 
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  )}
                >
                   <Tag className="w-3.5 h-3.5" />
                   العروض النشطة فقط
                </button>

                {/* Featured Offers Filter Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setIsFeaturedOfferFilter(!isFeaturedOfferFilter);
                    setPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0",
                    isFeaturedOfferFilter 
                      ? 'bg-amber-500 text-white border-transparent shadow-sm shadow-amber-500/20' 
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  )}
                >
                   <Flame className="w-3.5 h-3.5" />
                   المثبتة بالرئيسية
                </button>

                {/* Advanced Filters Toggle Button */}
                <button
                  type="button"
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  className={cn(
                    "px-3.5 py-2.5 rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0",
                    showAdvancedFilters || (minPrice || maxPrice || stockStatus !== 'all' || sortBy !== 'updatedAt')
                      ? 'bg-slate-900 text-white border-slate-900' 
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  )}
                >
                   <SlidersHorizontal className="w-3.5 h-3.5" />
                   فلاتر متقدمة
                </button>

                {/* Reset All Filters Button */}
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
                    title="إعادة ضبط كافة الفلاتر"
                  >
                     <RotateCcw className="w-3.5 h-3.5" />
                     إلغاء الفلاتر
                  </button>
                )}

             </div>
          </div>

          {/* Expanded Advanced Filters Panel */}
          {showAdvancedFilters && (
             <div className="pt-4 border-t border-slate-150 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in slide-in-from-top-2 duration-300">
                
                {/* Stock Status Filter */}
                <div className="flex flex-col gap-1.5">
                   <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                      <Boxes className="w-3.5 h-3.5 text-slate-400" />
                      حالة المخزون
                   </label>
                   <select
                      value={stockStatus}
                      onChange={(e) => {
                        setStockStatus(e.target.value);
                        setPage(1);
                      }}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500"
                   >
                      <option value="all">جميع الحالات</option>
                      <option value="inStock">متوفر بالمتجر (مخزون &gt; 0)</option>
                      <option value="outOfStock">نفذت الكمية (مخزون = 0)</option>
                   </select>
                </div>

                {/* Price Range Filters */}
                <div className="flex flex-col gap-1.5">
                   <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                      <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                      نطاق السعر الأصلي ({CURRENCY_CONFIG.symbol})
                   </label>
                   <div className="flex items-center gap-2">
                      <input 
                         type="number"
                         placeholder="الحد الأدنى"
                         value={minPrice}
                         onChange={(e) => {
                           setMinPrice(e.target.value);
                           setPage(1);
                         }}
                         className="w-1/2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800 outline-none focus:border-emerald-500"
                      />
                      <span className="text-slate-400 text-xs font-bold">-</span>
                      <input 
                         type="number"
                         placeholder="الحد الأقصى"
                         value={maxPrice}
                         onChange={(e) => {
                           setMaxPrice(e.target.value);
                           setPage(1);
                         }}
                         className="w-1/2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800 outline-none focus:border-emerald-500"
                      />
                   </div>
                </div>

                {/* Sort By Field */}
                <div className="flex flex-col gap-1.5">
                   <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      ترتيب حسب
                   </label>
                   <select
                      value={sortBy}
                      onChange={(e) => {
                        setSortBy(e.target.value);
                        setPage(1);
                      }}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500"
                   >
                      <option value="updatedAt">تاريخ التحديث الأخير</option>
                      <option value="price">السعر الأصلي</option>
                      <option value="offerPrice">سعر العرض المخفض</option>
                      <option value="name">اسم المنتج</option>
                      <option value="stock">الكمية المتوفرة بالمخزون</option>
                      <option value="createdAt">تاريخ الإضافة</option>
                   </select>
                </div>

                {/* Sort Direction */}
                <div className="flex flex-col gap-1.5">
                   <label className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                      اتجاه الترتيب
                   </label>
                   <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setOrder('desc');
                          setPage(1);
                        }}
                        className={cn(
                          "flex-1 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer",
                          order === 'desc' ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-600 border-slate-200"
                        )}
                      >
                         تنازلي (&darr;)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOrder('asc');
                          setPage(1);
                        }}
                        className={cn(
                          "flex-1 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer",
                          order === 'asc' ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-600 border-slate-200"
                        )}
                      >
                         تصاعدي (&uarr;)
                      </button>
                   </div>
                </div>

             </div>
          )}

       </div>

       {/* Active Filters Pill Indicators */}
       {hasActiveFilters && (
         <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
            <span className="text-slate-400">الفلاتر المطبقة بالخادم:</span>
            {searchQuery && (
              <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-1.5">
                 بحث: "{searchQuery}"
                 <X className="w-3 h-3 cursor-pointer hover:text-emerald-950" onClick={() => { setSearchInput(''); setSearchQuery(''); setPage(1); }} />
              </span>
            )}
            {selectedCategory !== 'all' && (
              <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg flex items-center gap-1.5">
                 الفئة: {categories.find((c: any) => c.id === selectedCategory)?.name || selectedCategory}
                 <X className="w-3 h-3 cursor-pointer hover:text-blue-950" onClick={() => { setSelectedCategory('all'); setPage(1); }} />
              </span>
            )}
            {onlyOffersFilter && (
              <span className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg flex items-center gap-1.5">
                 العروض النشطة فقط
                 <X className="w-3 h-3 cursor-pointer" onClick={() => { setOnlyOffersFilter(false); setPage(1); }} />
              </span>
            )}
            {isFeaturedOfferFilter && (
              <span className="px-2.5 py-1 bg-amber-500 text-white rounded-lg flex items-center gap-1.5">
                 المثبتة بالرئيسية
                 <X className="w-3 h-3 cursor-pointer" onClick={() => { setIsFeaturedOfferFilter(false); setPage(1); }} />
              </span>
            )}
            {stockStatus !== 'all' && (
              <span className="px-2.5 py-1 bg-purple-50 border border-purple-200 text-purple-800 rounded-lg flex items-center gap-1.5">
                 المخزون: {stockStatus === 'inStock' ? 'متوفر' : 'نفذت الكمية'}
                 <X className="w-3 h-3 cursor-pointer hover:text-purple-950" onClick={() => { setStockStatus('all'); setPage(1); }} />
              </span>
            )}
            {(minPrice || maxPrice) && (
              <span className="px-2.5 py-1 bg-slate-100 border border-slate-250 text-slate-800 rounded-lg flex items-center gap-1.5 font-mono">
                 السعر: {minPrice || '0'} - {maxPrice || '∞'} {CURRENCY_CONFIG.symbol}
                 <X className="w-3 h-3 cursor-pointer" onClick={() => { setMinPrice(''); setMaxPrice(''); setPage(1); }} />
              </span>
            )}
         </div>
       )}

       {/* Unsaved Changes Banner */}
       {Object.keys(editedFields).length > 0 && (
         <div className="p-4 bg-amber-50 border border-amber-200/80 rounded-2xl flex items-center justify-between gap-4 text-amber-900 text-xs font-bold animate-in fade-in duration-300">
            <div className="flex items-center gap-2">
               <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
               <span>لديك <strong>{Object.keys(editedFields).length}</strong> منتجات بها تعديلات غير محفوظة. اضغط على "حفظ التغييرات" لكل صف على حدة.</span>
            </div>
         </div>
       )}

       {/* Error State Banner */}
       {error && (
         <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-800 text-xs font-bold">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <div>
               <p className="font-black">فشل استرجاع بيانات العروض من الخادم</p>
               <p className="text-[11px] text-rose-600 mt-0.5">{error?.message || 'تأكد من صلاحيات مدير فائق (Super Admin) أو حاول مرة أخرى.'}</p>
            </div>
         </div>
       )}

       {/* Table Component */}
       <div className="bg-white rounded-3xl border border-slate-200/60 shadow-sm overflow-hidden">
          
          {/* Desktop Table View */}
          <div className="hidden lg:block overflow-x-auto">
             <table className="w-full min-w-[1100px] text-right table-fixed">
                <colgroup>
                   <col className="w-[32%]" />
                   <col className="w-[22%]" />
                   <col className="w-[15%]" />
                   <col className="w-[15%]" />
                   <col className="w-[16%]" />
                </colgroup>
                <thead className="bg-[#f8fafc] text-slate-400 text-[10px] font-black uppercase tracking-widest leading-none border-b border-slate-250 sticky top-0">
                   <tr>
                     <th className="px-6 py-5">المنتج والكتالوغ</th>
                     <th className="px-4 py-5 text-right">سعر العرض المخفض</th>
                     <th className="px-4 py-5 text-center">خصم مفعل ل؟</th>
                     <th className="px-4 py-5 text-center">أبرز بالرئيسية؟</th>
                     <th className="px-4 py-5 text-center">إدارة الإجراء</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                   {displayedProducts.map((p: any) => {
                      const edits = editedFields[p.id] || {};
                      const isDirty = Object.keys(edits).length > 0;
                      const isOfferCurrent = edits.isOffer !== undefined ? edits.isOffer : (p.isOffer || false);
                      const isFeaturedOfferCurrent = edits.isFeaturedOffer !== undefined ? edits.isFeaturedOffer : (p.isFeaturedOffer || false);
                      const isSaving = savingId === p.id;
                      
                      const displayOfferPrice = isOfferCurrent 
                        ? (edits.offerPrice !== undefined ? edits.offerPrice : (p.offerPrice ? p.offerPrice.toString() : ''))
                        : (edits.offerPrice !== undefined ? edits.offerPrice : '');

                      const numOfferP = parseFloat(displayOfferPrice);
                      const origP = parseFloat(p.price);
                      const isValidDiscount = isOfferCurrent && !isNaN(numOfferP) && numOfferP > 0 && numOfferP < origP;
                      const isHigherDiscount = isOfferCurrent && !isNaN(numOfferP) && numOfferP >= origP;
                      const discountPct = isValidDiscount ? Math.round(((origP - numOfferP) / origP) * 100) : 0;
                      
                      return (
                         <tr 
                           key={p.id} 
                           className={cn(
                             "hover:bg-slate-50/70 transition-colors group", 
                             isOfferCurrent ? "bg-emerald-50/15" : "",
                             isDirty ? "bg-amber-50/20" : ""
                           )}
                         >
                            {/* Product Name & Category badge */}
                            <td className="px-6 py-5">
                               <div className="flex flex-col">
                                  <div className="flex items-center gap-2">
                                     <span className="text-xs font-black text-slate-800 line-clamp-2 leading-relaxed" title={p.name}>{p.name}</span>
                                     {isDirty && (
                                       <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[9px] font-black rounded shrink-0">
                                          معدل
                                       </span>
                                     )}
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                     <span className="text-[10px] text-slate-400 font-bold inline-flex items-center gap-1">
                                        السعر الأصلي: 
                                        <strong className="text-slate-600 font-mono">{CURRENCY_CONFIG.symbol}{p.price}</strong>
                                     </span>
                                     {p.category && (
                                       <span className="text-[9px] font-black px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                                          {p.category.name}
                                       </span>
                                     )}
                                     {p.sku && (
                                       <span className="text-[9px] font-mono font-bold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200">
                                          SKU: {p.sku}
                                       </span>
                                     )}
                                  </div>
                               </div>
                            </td>

                            {/* Public Offer price Input */}
                            <td className="px-4 py-5">
                               <div className="flex flex-col gap-1">
                                  <div className="relative">
                                     <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs select-none">{CURRENCY_CONFIG.symbol}</span>
                                     <input 
                                       disabled={!isOfferCurrent} 
                                       type="number" 
                                       step="any"
                                       placeholder={isOfferCurrent ? "أدخل سعر العرض" : "غير مفعل"}
                                       value={displayOfferPrice} 
                                       onChange={e => handleFieldChange(p.id, 'offerPrice', e.target.value, p)} 
                                       onKeyDown={preventNonNumericDecimalInput} 
                                       onPaste={preventNonNumericDecimalPaste} 
                                       className={cn(
                                         "w-full bg-slate-50 disabled:bg-slate-100/60 disabled:text-slate-400 disabled:cursor-not-allowed border rounded-xl pr-7 pl-3 py-2 text-xs font-mono font-black outline-none transition-all text-left",
                                         isHigherDiscount ? "border-rose-400 bg-rose-50/50 text-rose-800" :
                                         isValidDiscount ? "border-emerald-400 bg-emerald-50/30 text-emerald-900" :
                                         "border-slate-200 hover:border-slate-300 focus:border-slate-800 text-slate-800"
                                       )}
                                     />
                                  </div>
                                  {isOfferCurrent && (
                                     <div className="text-[10px] font-bold">
                                        {isValidDiscount && (
                                          <span className="text-emerald-600 font-black flex items-center gap-1">
                                             <BadgePercent className="w-3 h-3 shrink-0" />
                                             خصم {discountPct}% (توفير {(origP - numOfferP).toFixed(0)} {CURRENCY_CONFIG.symbol})
                                          </span>
                                        )}
                                        {isHigherDiscount && (
                                          <span className="text-rose-600 font-black flex items-center gap-1">
                                             <AlertCircle className="w-3 h-3 shrink-0" />
                                             يجب أن يكون أقل من السعر الأصلي ({origP} {CURRENCY_CONFIG.symbol})
                                          </span>
                                        )}
                                        {!displayOfferPrice && (
                                          <span className="text-amber-600 font-bold">
                                             يرجى تحديد سعر العرض
                                          </span>
                                        )}
                                     </div>
                                  )}
                               </div>
                            </td>

                            {/* Toggle - Is Offer? */}
                            <td className="px-4 py-5 text-center">
                               <div className="flex justify-center">
                                  <label className="relative inline-flex items-center cursor-pointer select-none">
                                     <input 
                                       type="checkbox" 
                                       checked={isOfferCurrent} 
                                       onChange={e => handleFieldChange(p.id, 'isOffer', e.target.checked, p)} 
                                       className="sr-only peer"
                                     />
                                     <div className="w-11 h-6 bg-slate-250 rounded-full peer peer-focus:ring-2 peer-focus:ring-emerald-500/15 peer-checked:bg-emerald-500 transition-all relative after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                                  </label>
                               </div>
                            </td>

                            {/* Toggle - Is Featured? */}
                            <td className="px-4 py-5 text-center">
                               <div className="flex justify-center">
                                  <label className="relative inline-flex items-center cursor-pointer select-none">
                                     <input 
                                       disabled={!isOfferCurrent}
                                       type="checkbox" 
                                       checked={isFeaturedOfferCurrent} 
                                       onChange={e => handleFieldChange(p.id, 'isFeaturedOffer', e.target.checked, p)} 
                                       className="sr-only peer"
                                     />
                                     <div className="w-11 h-6 bg-slate-250 rounded-full peer peer-focus:ring-2 peer-focus:ring-amber-500/15 peer-checked:bg-amber-500 transition-all relative after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5 peer-disabled:opacity-30 peer-disabled:bg-slate-100" />
                                  </label>
                               </div>
                            </td>

                            {/* Actions save trigger */}
                            <td className="px-4 py-5 text-center">
                               <button 
                                 type="button"
                                 disabled={!isDirty || isSaving} 
                                 onClick={() => handleSave(p)} 
                                 className={cn(
                                   "w-full py-2 px-3.5 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs", 
                                   isDirty && !isSaving 
                                     ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 ring-2 ring-emerald-500/20" 
                                     : "bg-slate-100 border border-slate-200/80 text-slate-400 cursor-not-allowed"
                                 )}
                               >
                                 {isSaving ? (
                                   <>
                                     <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                                     <span>يحفظ...</span>
                                   </>
                                 ) : (
                                   <>
                                     <Save className="w-3.5 h-3.5" />
                                     <span>{isDirty ? "حفظ التغييرات" : "محفوظ"}</span>
                                   </>
                                 )}
                               </button>
                            </td>

                         </tr>
                      );
                   })}

                   {displayedProducts.length === 0 && !isValidating && (
                      <tr>
                         <td colSpan={5} className="text-center py-20 text-slate-400">
                            <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                            <p className="font-black text-sm text-slate-700">لا توجد نتائج تطابق خيارات التصفية بالخادم</p>
                            <p className="text-xs text-slate-400 font-bold mt-1.5">يمكنك تغيير عبارة البحث، الفئة، أو إلغاء فلاتر التصفية للحصول على نتائج أخرى.</p>
                            {hasActiveFilters && (
                              <button
                                type="button"
                                onClick={handleResetFilters}
                                className="mt-4 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-all inline-flex items-center gap-1.5"
                              >
                                 <RotateCcw className="w-3.5 h-3.5" />
                                 إلغاء كافة الفلاتر
                              </button>
                            )}
                         </td>
                      </tr>
                   )}
                </tbody>
             </table>
          </div>

          {/* Mobile Layout */}
          <div className="block lg:hidden divide-y divide-slate-150 bg-white">
             {displayedProducts.map((p: any) => {
                const edits = editedFields[p.id] || {};
                const isDirty = Object.keys(edits).length > 0;
                const isOfferCurrent = edits.isOffer !== undefined ? edits.isOffer : (p.isOffer || false);
                const isFeaturedOfferCurrent = edits.isFeaturedOffer !== undefined ? edits.isFeaturedOffer : (p.isFeaturedOffer || false);
                const isSaving = savingId === p.id;

                const displayOfferPrice = isOfferCurrent 
                  ? (edits.offerPrice !== undefined ? edits.offerPrice : (p.offerPrice ? p.offerPrice.toString() : ''))
                  : (edits.offerPrice !== undefined ? edits.offerPrice : '');

                const numOfferP = parseFloat(displayOfferPrice);
                const origP = parseFloat(p.price);
                const isValidDiscount = isOfferCurrent && !isNaN(numOfferP) && numOfferP > 0 && numOfferP < origP;
                const isHigherDiscount = isOfferCurrent && !isNaN(numOfferP) && numOfferP >= origP;
                const discountPct = isValidDiscount ? Math.round(((origP - numOfferP) / origP) * 100) : 0;

                return (
                   <div 
                     key={p.id} 
                     className={cn(
                       "p-5 transition-colors flex flex-col gap-5", 
                       isOfferCurrent ? "bg-emerald-50/10" : "",
                       isDirty ? "bg-amber-50/20" : ""
                     )}
                   >
                      <div className="flex flex-col gap-1 text-right">
                         <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-slate-800 leading-relaxed">{p.name}</span>
                            {isDirty && (
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-black rounded">
                                 معدل
                              </span>
                            )}
                         </div>
                         <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400 font-bold">
                               السعر الأصلي: <strong className="text-slate-600 font-mono">{CURRENCY_CONFIG.symbol}{p.price}</strong>
                            </span>
                            {p.category && (
                               <span className="text-[9px] font-black px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                                  {p.category.name}
                               </span>
                            )}
                         </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/60">
                         <div className="flex flex-col items-center justify-center p-1 text-center">
                            <span className="text-[11px] font-black text-slate-500 mb-2">خصم مفعل ل؟</span>
                            <label className="relative inline-flex items-center cursor-pointer select-none">
                               <input 
                                 type="checkbox" 
                                 checked={isOfferCurrent} 
                                 onChange={e => handleFieldChange(p.id, 'isOffer', e.target.checked, p)} 
                                 className="sr-only peer"
                               />
                               <div className="w-11 h-6 bg-slate-250 rounded-full peer peer-focus:ring-2 peer-focus:ring-emerald-500/11 peer-checked:bg-emerald-500 transition-all relative after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                            </label>
                         </div>

                         <div className="flex flex-col items-center justify-center p-1 text-center border-r border-slate-200">
                            <span className="text-[11px] font-black text-slate-500 mb-2">أبرز بالرئيسية؟</span>
                            <label className="relative inline-flex items-center cursor-pointer select-none">
                               <input 
                                 disabled={!isOfferCurrent}
                                 type="checkbox" 
                                 checked={isFeaturedOfferCurrent} 
                                 onChange={e => handleFieldChange(p.id, 'isFeaturedOffer', e.target.checked, p)} 
                                 className="sr-only peer"
                               />
                               <div className="w-11 h-6 bg-slate-250 rounded-full peer peer-focus:ring-2 peer-focus:ring-amber-500/11 peer-checked:bg-amber-500 transition-all relative after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5 peer-disabled:opacity-30 peer-disabled:bg-slate-100" />
                            </label>
                         </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                          <span className="text-[11px] font-black text-slate-500">سعر العرض المخفض</span>
                          <div className="relative">
                             <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs select-none">{CURRENCY_CONFIG.symbol}</span>
                             <input 
                               disabled={!isOfferCurrent} 
                               type="number" 
                               step="any"
                               placeholder={isOfferCurrent ? "أدخل سعر العرض" : "غير مفعل"}
                               value={displayOfferPrice} 
                               onChange={e => handleFieldChange(p.id, 'offerPrice', e.target.value, p)} 
                               onKeyDown={preventNonNumericDecimalInput} 
                               onPaste={preventNonNumericDecimalPaste} 
                               className={cn(
                                 "w-full bg-slate-50 disabled:bg-slate-100/60 disabled:text-slate-400 disabled:cursor-not-allowed border rounded-xl pr-7 pl-3 py-2 text-xs font-mono font-black outline-none transition-all text-left",
                                 isHigherDiscount ? "border-rose-400 bg-rose-50/50 text-rose-800" :
                                 isValidDiscount ? "border-emerald-400 bg-emerald-50/30 text-emerald-900" :
                                 "border-slate-200 hover:border-slate-300 focus:border-slate-800 text-slate-800"
                               )}
                             />
                          </div>
                          {isOfferCurrent && (
                             <div className="text-[10px] font-bold mt-0.5">
                                {isValidDiscount && (
                                  <span className="text-emerald-600 font-black flex items-center gap-1">
                                     <BadgePercent className="w-3 h-3 shrink-0" />
                                     خصم {discountPct}% (توفير {(origP - numOfferP).toFixed(0)} {CURRENCY_CONFIG.symbol})
                                  </span>
                                )}
                                {isHigherDiscount && (
                                  <span className="text-rose-600 font-black flex items-center gap-1">
                                     <AlertCircle className="w-3 h-3 shrink-0" />
                                     يجب أن يكون أقل من السعر الأصلي ({origP} {CURRENCY_CONFIG.symbol})
                                  </span>
                                )}
                             </div>
                          )}
                       </div>

                       <button 
                        type="button"
                        disabled={!isDirty || isSaving} 
                        onClick={() => handleSave(p)} 
                        className={cn(
                          "w-full py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs mt-1", 
                          isDirty && !isSaving 
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 ring-2 ring-emerald-500/20" 
                            : "bg-slate-100 border border-slate-200/80 text-slate-400 cursor-not-allowed"
                        )}
                      >
                        {isSaving ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                            <span>يحفظ بالخادم...</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-3.5 h-3.5" />
                            <span>{isDirty ? "حفظ التغييرات والتسعير" : "محفوظ بالخادم"}</span>
                          </>
                        )}
                      </button>

                   </div>
                );
             })}

             {displayedProducts.length === 0 && !isValidating && (
                <div className="text-center py-20 text-slate-400 p-5">
                   <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                   <p className="font-black text-sm text-slate-700">لا توجد نتائج تطابق خيارات التصفية بالخادم</p>
                   <p className="text-xs text-slate-400 font-bold mt-1.5 leading-relaxed">يمكنك تغيير عبارة البحث، الفئة، أو إلغاء فلاتر التصفية للحصول على نتائج أخرى.</p>
                   {hasActiveFilters && (
                     <button
                       type="button"
                       onClick={handleResetFilters}
                       className="mt-4 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-all inline-flex items-center gap-1.5"
                     >
                        <RotateCcw className="w-3.5 h-3.5" />
                        إلغاء كافة الفلاتر
                     </button>
                   )}
                </div>
             )}
          </div>

          {/* Full Server-Side Pagination & Metadata Toolbar */}
          <div className="p-4 bg-slate-50 border-t border-slate-200/60 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-bold text-slate-600">
             
             {/* Pagination Metadata info */}
             <div className="flex items-center gap-3 flex-wrap">
                <div>
                   عرض النتائج <strong className="text-slate-900 font-mono">{displayedProducts.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}</strong> - <strong className="text-slate-900 font-mono">{Math.min(pagination.page * pagination.limit, pagination.total)}</strong> من إجمالي <strong className="text-slate-900 font-mono">{pagination.total}</strong> صنف مفلتر
                </div>
                <div className="text-slate-400">|</div>
                <div className="flex items-center gap-2">
                   <span>لكل صفحة:</span>
                   <select
                      value={limit}
                      onChange={(e) => {
                        setLimit(Number(e.target.value));
                        setPage(1);
                      }}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-mono text-xs text-slate-700 outline-none"
                   >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                   </select>
                </div>
             </div>

             {/* Pagination Navigation Control Buttons */}
             {pagination.totalPages > 0 && (
               <div className="flex items-center gap-1.5">
                  
                  {/* First Page Button */}
                  <button
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage(1)}
                    className="p-1.5 bg-white rounded-lg border border-slate-200 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-all"
                    title="الصفحة الأولى"
                  >
                     <ChevronsRight className="w-4 h-4" />
                  </button>

                  {/* Previous Page Button */}
                  <button
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className="px-3 py-1.5 bg-white rounded-lg border border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-1 transition-all"
                  >
                     <ChevronRight className="w-4 h-4" />
                     السابقة
                  </button>
                  
                  {/* Page indicator pills */}
                  <div className="flex items-center gap-1 px-1">
                    {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                      let pageNum = i + 1;
                      if (pagination.totalPages > 5 && pagination.page > 3) {
                        pageNum = pagination.page - 2 + i;
                        if (pageNum > pagination.totalPages) pageNum = pagination.totalPages - (4 - i);
                      }
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setPage(pageNum)}
                          className={cn(
                            "w-7 h-7 rounded-lg font-mono font-bold text-xs transition-all",
                            pagination.page === pageNum
                              ? "bg-slate-900 text-white shadow-xs"
                              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                          )}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  {/* Next Page Button */}
                  <button
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage(p => p + 1)}
                    className="px-3 py-1.5 bg-white rounded-lg border border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-1 transition-all"
                  >
                     التالية
                     <ChevronLeft className="w-4 h-4" />
                  </button>

                  {/* Last Page Button */}
                  <button
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage(pagination.totalPages)}
                    className="p-1.5 bg-white rounded-lg border border-slate-200 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-all"
                    title="الصفحة الأخيرة"
                  >
                     <ChevronsLeft className="w-4 h-4" />
                  </button>

               </div>
             )}

          </div>

       </div>

    </div>
  );
};
