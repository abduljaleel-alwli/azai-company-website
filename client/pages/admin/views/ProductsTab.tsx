import { useStore } from '@client/context/StoreContext';
import { formatPrice } from '@client/utils/priceUtils';
import { adminService } from '@client/services/adminService';
import { useUi } from '@client/context/UiContext';
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Trash2, Plus, Edit2, ChevronRight, ChevronLeft, Search, Filter, 
  Package, Star, Archive, Barcode, Layers, AlertCircle, Sparkles, RefreshCw 
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';

export const ProductsTab = () => {
  const { toast, confirm } = useUi();
  const { categories = [] } = useStore();
  const navigate = useNavigate();
  
  // Pagination & Filtering Details
  const [products, setProducts] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await adminService.getProducts({ page, limit: 10, search, categoryId });
      setProducts(res.products || []);
      setTotalPages(res.totalPages || 1);
    } catch (e) {
      toast('فشل جلب المنتجات', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Reset to page 1 on filter change
    setPage(1);
  }, [search, categoryId]);

  useEffect(() => {
    loadProducts();
  }, [page, search, categoryId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  const handleDelete = async (id: string) => {
    const message = 'هل أنت متأكد من حذف المنتج (نقل للأرشيف)؟';
    const isConfirmed = await confirm(message);
    if (!isConfirmed) return;
    
    try {
       await adminService.deleteProduct(id);
       toast("تم ارشفتة بنجاح وتوجيهه للأرشيف", "success");
       loadProducts();
    } catch {
       toast("فشل الحذف", "error");
    }
  };

  const toggleFeatured = async (p: any, isChecked: boolean) => {
    if (isChecked) {
      const currentlyFeaturedCount = products.filter(x => x.isFeatured).length;
      if (currentlyFeaturedCount >= 4) {
        toast('لا يمكنك تحديد أكثر من 4 منتجات مميزة (في الصفحة الحالية)', 'error');
        return;
      }
    }
    try {
      await adminService.updateProduct(p.id, { isFeatured: isChecked });
      setProducts(products.map(x => x.id === p.id ? { ...x, isFeatured: isChecked } : x));
      toast(isChecked ? 'تم تمييز المنتج على الواجهة الرئيسية' : 'تم إلغاء التمييز', 'success');
    } catch {
      toast('فشل التحديث', 'error');
    }
  };

  // Safe client-side counter for current batch of products to enrich UI telemetry honestly
  const batchStats = useMemo(() => {
    const total = products.length;
    const featured = products.filter(p => p.isFeatured).length;
    const outOfStock = products.filter(p => !p.stock || p.stock === 0).length;
    const lowStock = products.filter(p => p.stock > 0 && p.stock <= 5).length;
    return { total, featured, outOfStock, lowStock };
  }, [products]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-10" dir="rtl">
       
       {/* Sophisticated Header Card filled with soft visual effects */}
       <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/60 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-sky-500/5 rounded-full blur-[70px] pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-14 h-14 bg-gradient-to-tr from-[#0f172a] to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-lg shadow-slate-900/10 shrink-0">
                <Package className="w-6 h-6" />
             </div>
             <div>
                <div className="flex items-center gap-2">
                   <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">كتالوج المنتجات والمخازن</h2>
                   <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-black rounded-lg border border-emerald-200">متصل</span>
                </div>
                <p className="text-slate-400 text-xs font-bold mt-1.5">تحرير وإضافة الكتالوج، موازنة فئات تسعير الحرفيين، ومراقبة الـ SKU</p>
             </div>
          </div>

          <div className="flex items-center gap-2 relative z-10 w-full md:w-auto">
             <button 
                onClick={loadProducts}
                className="p-3 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl transition-all cursor-pointer shadow-sm"
                title="قراءة وتجديد البيانات"
             >
                <RefreshCw className="w-4 h-4" />
             </button>
             <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/admin/products/new')} 
                className="flex items-center justify-center gap-2 flex-grow md:flex-grow-0 bg-slate-900 hover:bg-[#0f172a] text-white px-6 py-3.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md shadow-slate-950/5"
             >
                <Plus className="w-4 h-4" />
                منتج جديد
             </motion.button>
          </div>
       </div>

       {/* Insight Cards Grid */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          
          {/* Card 1: Batch size */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md hover:border-slate-300 transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">المعروض بالصفحة</p>
                <p className="text-2xl font-black text-slate-800">{batchStats.total} <span className="text-xs text-slate-400 font-normal">عنصر</span></p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600">
                <Layers className="w-5 h-5" />
             </div>
          </div>

          {/* Card 2: Featured items count */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md hover:border-slate-300 transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">المميزة حالياً</p>
                <p className="text-2xl font-black text-amber-600">{batchStats.featured} <span className="text-xs text-slate-400 font-normal">/ 4 كحد أقصى</span></p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
             </div>
          </div>

          {/* Card 3: Out of stock */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md hover:border-slate-300 transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">منتجات غير متوفرة</p>
                <p className="text-2xl font-black text-rose-600">{batchStats.outOfStock} <span className="text-xs text-slate-400 font-normal">عنصر</span></p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                <AlertCircle className="w-5 h-5" />
             </div>
          </div>

          {/* Card 4: Low stock */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md hover:border-slate-300 transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">مخزون حرج (شبه نافد)</p>
                <p className="text-2xl font-black text-orange-600">{batchStats.lowStock} <span className="text-xs text-slate-400 font-normal">أقل من 5</span></p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                <Archive className="w-5 h-5" />
             </div>
          </div>

       </div>

       {/* Filters Section */}
       <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row gap-4 justify-between items-stretch">
             {/* Dynamic Search Box */}
             <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-3">
                <div className="relative flex-grow">
                   <Search className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
                   <input 
                     type="text" 
                     placeholder="بحث باسم المنتج أو بالرمز SKU..." 
                     className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-4 py-3.5 outline-none focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-xs text-slate-800 placeholder:text-slate-400 transition-all"
                     value={searchInput}
                     onChange={(e) => setSearchInput(e.target.value)}
                   />
                </div>
                <button type="submit" className="px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-colors shadow-sm cursor-pointer whitespace-nowrap">
                   تصفية المنتجات
                </button>
             </form>
             
             {/* Category Picker dropdown */}
             <div className="relative w-full lg:max-w-xs shrink-0">
                <Filter className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-4 py-3.5 outline-none focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all cursor-pointer appearance-none"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">جميع الأقسام والكتالوجات</option>
                  {categories.filter(c => !c.parentId).map(parent => (
                    <optgroup key={parent.id} label={parent.name} className="font-extrabold text-slate-900">
                      <option value={parent.id}>{parent.name} (قسم أساسي)</option>
                      {categories.filter(c => c.parentId === parent.id).map(child => (
                        <option key={child.id} value={child.id} className="font-semibold text-slate-700">- {child.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
             </div>
          </div>
          
          {/* Active Search indicators */}
          {(search || categoryId) && (
            <div className="flex items-center gap-2 pt-2 text-[11px] font-bold text-slate-450">
               <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
               <span>عوامل تصفية نشطة:</span>
               {search && <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">الاسم والـ SKU: "{search}"</span>}
               {categoryId && <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">القسم المحدد</span>}
               <button 
                 onClick={() => { setSearchInput(''); setSearch(''); setCategoryId(''); }}
                 className="text-red-500 hover:underline mr-auto cursor-pointer"
               >
                 إعادة تعيين الكل
               </button>
            </div>
          )}
       </div>

       {/* Redesigned Products Table Container */}
       <div className="bg-white rounded-[2.5rem] border border-slate-200/50 shadow-[0_12px_30px_rgba(0,0,0,0.01)] overflow-hidden">
          
          {/* Desktop Product Table (Visible only on medium to legacy screens) */}
          <div className="hidden md:block overflow-x-auto min-h-[450px]">
             <table className="w-full text-right whitespace-nowrap table-auto">
                <thead className="bg-[#f8fafc] text-slate-400 text-[10px] font-black uppercase tracking-widest leading-none border-b border-slate-200/60 sticky top-0 z-10">
                   <tr>
                     <th className="px-6 py-5">تفاصيل السلعة / SKU</th>
                     <th className="px-6 py-5">حالة المخزون</th>
                     <th className="px-6 py-5 text-slate-800">السعر</th>
                     <th className="px-6 py-5 text-center">خدمة مميزة</th>
                     <th className="px-6 py-5 w-24">التحكم</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                   {loading ? (
                     <tr>
                       <td colSpan={5} className="py-24 text-center">
                         <div className="inline-block w-8 h-8 border-3 border-emerald-200 border-t-emerald-500 rounded-full animate-spin" />
                         <p className="text-slate-400 text-xs font-bold mt-4">جاري تحميل داتا المنتجات المتزامنة وتنسيق الأسعار...</p>
                       </td>
                     </tr>
                   ) : products.length === 0 ? (
                     <tr>
                       <td colSpan={5} className="py-24 text-center">
                         <div className="w-14 h-14 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
                           <Package className="w-6 h-6" />
                         </div>
                         <p className="text-slate-650 font-black text-sm">لا تتوفر منتجات نشطة في هذا المقسم</p>
                         <p className="text-slate-400 text-xs font-bold mt-1">الرجاء ضبط الفلاتر أو النطاق لتبادل البيانات أو إضافة منتج جديد</p>
                       </td>
                     </tr>
                   ) : (
                     products.map((p, idx) => (
                       <motion.tr 
                         key={p.id} 
                         initial={{ opacity: 0, y: 4 }}
                         animate={{ opacity: 1, y: 0 }}
                         transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.4) }}
                         className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                         onClick={(e) => {
                           if ((e.target as any).closest('button') || (e.target as any).closest('input') || (e.target as any).closest('label')) return;
                           navigate(`/admin/products/${p.id}/edit`);
                         }}
                       >
                         {/* Product Thumbnail and Title */}
                         <td className="px-6 py-5">
                            <div className="flex items-center gap-4">
                               <div className="w-12 h-12 rounded-xl bg-slate-50 overflow-hidden border border-slate-200/50 flex-shrink-0 flex items-center justify-center relative shadow-inner p-1 group-hover:border-slate-300 transition-all">
                                  {p.image ? (
                                    <img src={p.image} className="w-full h-full object-contain" alt={p.name} referrerPolicy="no-referrer" />
                                  ) : (
                                    <Package className="w-5 h-5 text-slate-300" />
                                  )}
                               </div>
                               <div className="max-w-[200px] truncate animate-none">
                                  <span className="block text-xs font-black text-slate-800 leading-tight group-hover:text-emerald-700 transition-colors truncate">{p.name}</span>
                                  <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                    <span className="font-sans text-[10px] font-bold text-slate-500 tracking-wider inline-flex items-center gap-1 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200/50" dir="ltr">
                                      <Barcode className="w-3 h-3 text-slate-400" />
                                      {p.sku || 'لا يوجد SKU'}
                                    </span>
                                    {p.isFeatured && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-black rounded border border-amber-200">
                                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                        مميز
                                      </span>
                                    )}
                                  </div>
                               </div>
                            </div>
                         </td>
                         
                         {/* Stock Status with luxury indicator */}
                         <td className="px-6 py-5">
                           {p.stock > 0 ? (
                              <div className="flex items-center gap-2">
                                 <span className="w-2 h-2 bg-emerald-500 rounded-full" />
                                 <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
                                    {p.stock} قطعة بالرفوف
                                 </span>
                              </div>
                           ) : (
                              <div className="flex items-center gap-2">
                                 <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
                                 <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-100/50">
                                    غير متوفر
                                 </span>
                              </div>
                           )}
                         </td>
                         
                         {/* Standard Price */}
                         <td className="px-6 py-5">
                            <div className="font-sans font-black text-xs text-slate-800">{formatPrice(p.price || 0)}</div>
                         </td>
                         
                         {/* Toggle featured flag with premium interaction */}
                         <td className="px-6 py-5 text-center">
                            <div className="flex justify-center items-center">
                               <button
                                 type="button"
                                 role="switch"
                                 aria-checked={!!p.isFeatured}
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   toggleFeatured(p, !p.isFeatured);
                                 }}
                                 dir="ltr"
                                 className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                                   p.isFeatured 
                                     ? 'bg-amber-500 border border-amber-600 shadow-xs' 
                                     : 'bg-slate-200 border border-slate-300 hover:bg-slate-300'
                                 }`}
                                 title={p.isFeatured ? 'خدمة مميزة مفعّلة (انقر للإلغاء)' : 'تفعيل كخدمة مميزة'}
                               >
                                 <span
                                   className={`pointer-events-none flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                     p.isFeatured ? 'translate-x-5' : 'translate-x-0'
                                   }`}
                                 >
                                   {p.isFeatured && (
                                     <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                   )}
                                 </span>
                               </button>
                            </div>
                         </td>
                         
                         {/* Actions suite */}
                         <td className="px-6 py-5">
                            <div className="flex items-center gap-1.5">
                              <button 
                                onClick={() => navigate(`/admin/products/${p.id}/edit`)} 
                                className="w-9 h-9 flex items-center justify-center bg-slate-50 text-slate-600 border border-slate-200/50 rounded-xl hover:bg-slate-900 hover:text-white hover:border-transparent transition-all cursor-pointer shadow-sm"
                                title="تعديل تزويد الأسعار أو التفاصيل"
                              >
                                 <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleDelete(p.id)} 
                                className="w-9 h-9 flex items-center justify-center bg-rose-50 text-rose-500 border border-rose-100 rounded-xl hover:bg-rose-600 hover:text-slate-900 hover:border-transparent transition-all cursor-pointer shadow-xs"
                                title="نقل المنتج للأرشيف"
                              >
                                 <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                         </td>
                       </motion.tr>
                     ))
                   )}
                </tbody>
             </table>
          </div>

          {/* Gorgeous Mobile Product Cards Layout (Visible only on mobile devices) */}
          <div className="block md:hidden divide-y divide-slate-100 min-h-[300px]">
             {loading ? (
                <div className="py-16 text-center">
                   <div className="inline-block w-8 h-8 border-3 border-emerald-250 border-t-emerald-500 rounded-full animate-spin" />
                   <p className="text-slate-405 text-xs font-bold mt-4 animate-pulse">جاري تحميل داتا المنتجات وتنسيق الأسعار السريعة...</p>
                </div>
             ) : products.length === 0 ? (
                <div className="py-20 text-center px-4">
                   <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
                      <Package className="w-6 h-6" />
                   </div>
                   <p className="text-slate-600 font-bold text-xs">لا تتوفر منتجات نشطة في هذا القسم</p>
                   <p className="text-slate-400 text-[11px] font-semibold mt-1">الرجاء تعديل الفلاتر أو إدراج منتج جديد بالتطبيق</p>
                </div>
             ) : (
                products.map((p, idx) => (
                  <div 
                    key={p.id}
                    onClick={() => navigate(`/admin/products/${p.id}/edit`)}
                    className="p-5 space-y-4 hover:bg-slate-50/50 transition-all cursor-pointer active:bg-slate-50 block"
                  >
                    <div className="flex justify-between items-start gap-3">
                       <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-slate-50 overflow-hidden border border-slate-200 flex-shrink-0 flex items-center justify-center relative p-1">
                             {p.image ? (
                               <img src={p.image} className="w-full h-full object-contain" alt={p.name} referrerPolicy="no-referrer" />
                             ) : (
                               <Package className="w-5 h-5 text-slate-300" />
                             )}
                          </div>
                          <div>
                             <span className="block text-xs font-black text-slate-800 leading-tight">{p.name}</span>
                             <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-500 font-sans text-[9px] font-bold px-1.5 py-0.5 rounded border border-slate-200/50 mt-1.5" dir="ltr">
                               <Barcode className="w-3 h-3 text-slate-400" />
                               {p.sku || 'لا يوجد SKU'}
                             </span>
                          </div>
                       </div>
                       
                       {/* Stock status indicator */}
                       <div>
                         {p.stock > 0 ? (
                            <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 inline-block">
                               {p.stock} قطعة بالرفوف
                            </span>
                         ) : (
                            <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100 inline-block">
                               نافد
                            </span>
                         )}
                       </div>
                    </div>

                    {/* Price badge */}
                     <div className="flex justify-between items-center text-[11px] font-bold bg-slate-50/60 p-3 rounded-xl border border-slate-200/50">
                        <span className="text-slate-500">السعر:</span>
                        <span className="font-sans font-black text-slate-800 text-xs">{formatPrice(p.price || 0)}</span>
                     </div>

                     {/* Bottom strip actions & switch */}
                    <div className="flex justify-between items-center pt-2 border-t border-slate-100/60" onClick={e => e.stopPropagation()}>
                       <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-500 font-black">خدمة مميزة:</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={!!p.isFeatured}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFeatured(p, !p.isFeatured);
                            }}
                            dir="ltr"
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                              p.isFeatured 
                                ? 'bg-amber-500 border border-amber-600 shadow-xs' 
                                : 'bg-slate-200 border border-slate-300 hover:bg-slate-300'
                            }`}
                            title={p.isFeatured ? 'خدمة مميزة مفعّلة (انقر للإلغاء)' : 'تفعيل كخدمة مميزة'}
                          >
                            <span
                              className={`pointer-events-none flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                p.isFeatured ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            >
                              {p.isFeatured && (
                                <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                              )}
                            </span>
                          </button>
                       </div>

                       <div className="flex items-center gap-2">
                          <button 
                            onClick={() => navigate(`/admin/products/${p.id}/edit`)}
                            className="bg-slate-50 border border-slate-200 text-slate-600 rounded-lg p-2 hover:bg-slate-100 active:bg-slate-200 flex items-center justify-center transition-all cursor-pointer"
                            title="تعديل المنتج"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            onClick={() => handleDelete(p.id)}
                            className="bg-rose-50 border border-rose-150 text-rose-500 rounded-lg p-2 hover:bg-rose-100 active:bg-rose-200 flex items-center justify-center transition-all cursor-pointer"
                            title="نقل للأرشيف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                       </div>
                    </div>
                  </div>
                ))
             )}
          </div>
          
          {/* Pagination Controls with beautiful outline shapes */}
          {totalPages > 1 && (
             <div className="p-5 border-t border-slate-200 bg-[#f8fafc]/50 flex justify-between items-center flex-col sm:flex-row gap-4">
                <span className="font-bold text-xs text-slate-400">
                  عرض الصفحة <strong className="text-slate-800">{page}</strong> من <strong className="text-slate-800">{totalPages}</strong> المتاحة تتابعاً
                </span>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setPage(page - 1)} 
                    disabled={page <= 1} 
                    className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
                  >
                     <ChevronRight className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => setPage(page + 1)} 
                    disabled={page >= totalPages} 
                    className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
                  >
                     <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
             </div>
          )}
       </div>

    </div>
  );
};
