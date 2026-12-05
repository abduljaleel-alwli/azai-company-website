import { useUi } from '@client/context/UiContext';
import React, { useState, useMemo } from 'react';
import { 
  Trash2, Edit2, Plus, Search, Filter, FolderKanban, 
  ChevronRight, ChevronLeft, Calendar, Sparkles, RefreshCw, 
  Layers, CheckCircle2, FileEdit, Eye, ArrowUpRight
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useSWR from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@client/lib/utils';
import { fetchApi } from '@client/services/api';

const fetcher = (url: string) => fetchApi(url.replace(/^\/api/, ''));

export const PortfolioTab: React.FC = () => {
    const { confirm, toast } = useUi();
    const navigate = useNavigate();
    
    // Pagination & Filtering
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');

    const limit = 6; // Keep it clean and visually balanced in the admin section

    const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        search,
        status: statusFilter,
        category: categoryFilter
    });

    const { data, error, mutate, isLoading } = useSWR(`/api/admin/portfolio?${params.toString()}`, fetcher, {
        revalidateOnFocus: false,
    });

    const portfolioItems = data?.data || [];
    const totalPages = data?.pagination?.totalPages || 1;
    const totalItemsCount = data?.pagination?.total || portfolioItems.length;

    const handleDelete = async (id: string) => {
        if (!(await confirm('هل أنت متأكد من حذف هذا المشروع نهائياً؟ لا يمكن التراجع عن هذه الخطوة.'))) return;
        try {
            await fetchApi(`/admin/portfolio/${id}`, { method: 'DELETE' });
            toast('تم حذف المشروع بنجاح من معرض الأعمال', 'success');
            if (portfolioItems.length === 1 && page > 1) {
                setPage(p => p - 1);
            } else {
                mutate();
            }
        } catch(e: any) {
            toast(e?.message || 'فشل حذف المشروع. يرجى المحاولة لاحقاً', 'error');
        }
    };

    // Safe client-side dynamic counters of the listed page subset for enhanced visual context
    const pageStats = useMemo(() => {
        const total = portfolioItems.length;
        const published = portfolioItems.filter((x: any) => x.status === 'PUBLISHED').length;
        const drafts = portfolioItems.filter((x: any) => x.status === 'DRAFT' || !x.status).length;
        return { total, published, drafts };
    }, [portfolioItems]);

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-20" dir="rtl">
            
            {/* Elegant Premium Header Card */}
            <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
                <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-indigo-500/5 rounded-full blur-[70px] pointer-events-none" />
                
                <div className="flex items-center gap-4 relative z-10">
                    <div className="w-14 h-14 bg-gradient-to-tr from-slate-900 to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-lg shadow-slate-900/10 shrink-0">
                        <FolderKanban className="w-6 h-6 text-emerald-400" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">معرض الأعمال والمشاريع</h2>
                            <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-black rounded-lg border border-emerald-200">تعديل حي</span>
                        </div>
                        <p className="text-slate-400 text-xs font-bold mt-1.5">أرشفة ورفع المشاريع المنفذة وتصنيفها لعرضها في الموقع الرئيسي بجاذبية واحترافية</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 relative z-10 w-full md:w-auto shrink-0">
                    <button 
                        onClick={() => mutate()}
                        className="p-3.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl transition-all cursor-pointer shadow-sm"
                        title="تحديث قائمة المشاريع"
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>
                    <motion.button 
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => navigate('/admin/portfolio/new')} 
                        className="flex-grow md:flex-grow-0 flex items-center justify-center gap-2 bg-slate-900 hover:bg-emerald-700 text-white px-6 py-3.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md shadow-slate-950/5"
                    >
                        <Plus className="w-4 h-4" />
                        إضافة مشروع جديد
                    </motion.button>
                </div>
            </div>

            {/* Premium Dynamic Insight Counters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                
                {/* Total Listed Projects */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
                    <div>
                        <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">المشاريع المعروضة حالياً</p>
                        <p className="text-2xl font-black text-slate-800">
                            {pageStats.total} <span className="text-xs text-slate-400 font-bold">مشاريع بالصفحة</span>
                        </p>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                        <Layers className="w-5 h-5 text-slate-600" />
                    </div>
                </div>

                {/* Published Projects */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
                    <div>
                        <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">المشاريع المنشورة للعامة</p>
                        <p className="text-2xl font-black text-emerald-600">
                            {pageStats.published} <span className="text-xs text-emerald-400 font-bold">منشورة ونشطة</span>
                        </p>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    </div>
                </div>

                {/* Draft / Hidden Projects */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
                    <div>
                        <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">مسودات ومشاريع قيد المراجعة</p>
                        <p className="text-2xl font-black text-amber-600">
                            {pageStats.drafts} <span className="text-xs text-amber-400 font-bold">مسودة غير منشورة</span>
                        </p>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                        <FileEdit className="w-5 h-5 text-amber-600" />
                    </div>
                </div>
            </div>

            {/* Fast Filtering Rail */}
            <div className="bg-white rounded-3xl border border-slate-200/50 shadow-sm p-4 flex flex-col md:flex-row gap-4 items-stretch justify-between relative overflow-hidden">
                <div className="relative flex-1">
                    <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input 
                        type="text"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 placeholder:text-slate-400 transition-all text-right"
                        placeholder="بحث سريع بعنوان المشروع..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    />
                </div>
                
                <div className="flex flex-col sm:flex-row gap-3">
                    {/* Category Selector */}
                    <div className="relative sm:w-48">
                        <Filter className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                        <select 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all cursor-pointer appearance-none text-right"
                            value={categoryFilter}
                            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                        >
                            <option value="">كل تصنيفات المشاريع</option>
                            <option value="سكني">مشاريع سكنية</option>
                            <option value="تجاري">مشاريع تجارية</option>
                            <option value="بنية تحتية">بنية تحتية وشبكات</option>
                        </select>
                    </div>

                    {/* Published Status Selector */}
                    <div className="relative sm:w-48">
                        <select 
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all cursor-pointer text-right"
                            value={statusFilter}
                            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                        >
                            <option value="">حالات النشر (الكل)</option>
                            <option value="PUBLISHED">منشورة فقط</option>
                            <option value="DRAFT">المسودات فقط</option>
                            <option value="ARCHIVED">الملغاة / مؤرشفة</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Custom Bento Design Projects list */}
            <div>
                {isLoading ? (
                     <div className="bg-white rounded-[2.5rem] border border-slate-200/50 p-24 text-center">
                         <div className="inline-block w-8 h-8 border-3 border-emerald-200 border-t-emerald-500 rounded-full animate-spin" />
                         <p className="text-slate-400 text-xs font-bold mt-4">جاري تحميل معرض المشاريع وتدقيق الصور المدرجة...</p>
                     </div>
                ) : portfolioItems.length === 0 ? (
                    <div className="bg-white rounded-[2.5rem] border border-dashed border-slate-200 p-20 text-center flex flex-col items-center justify-center max-w-2xl mx-auto">
                        <div className="w-16 h-16 bg-slate-50 border border-slate-200/60 rounded-2xl flex items-center justify-center text-slate-400 mb-4 shadow-inner">
                            <FolderKanban className="w-6 h-6 text-slate-400" />
                        </div>
                        <p className="font-black text-slate-800 text-md">معرض الأعمال فارغ حالياً</p>
                        <p className="text-slate-400 text-xs font-bold mt-1.5 max-w-md">لا تتوفر مشاريع تطابق المعايير المختارة للبحث. يرجى تعديل الفلاتر أو استخدام شريط الإضافة بالأعلى لتدشين مشروع جديد.</p>
                        
                        {(search || statusFilter || categoryFilter) && (
                            <button 
                                onClick={() => { setSearch(''); setStatusFilter(''); setCategoryFilter(''); setPage(1); }}
                                className="mt-5 text-emerald-600 hover:text-emerald-700 text-xs font-black flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl cursor-pointer"
                            >
                                <RefreshCw className="w-3.5 h-3.5" />
                                إعادة تعيين البحث والتصفية
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {portfolioItems.map((item: any, idx: number) => (
                            <motion.div 
                                key={item.id} 
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.4) }}
                                className="group/card flex flex-col bg-white rounded-3xl overflow-hidden border border-slate-200/50 shadow-[0_12px_40px_rgba(0,0,0,0.01)] hover:shadow-md hover:border-slate-300 transition-all relative"
                            >
                                {/* Img container */}
                                <div className="relative h-56 overflow-hidden bg-slate-50 flex-shrink-0">
                                    {item.image ? (
                                        <img 
                                            src={item.image} 
                                            alt={item.title} 
                                            className="w-full h-full object-cover transition-transform duration-700 group-hover/card:scale-105" 
                                            referrerPolicy="no-referrer"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 text-slate-300">
                                            <FolderKanban className="w-8 h-8 opacity-50 mb-1" />
                                            <span className="text-[10px] font-bold">لا تتوفر صورة للمشروع</span>
                                        </div>
                                    )}
                                    
                                    {/* Overlay Gradient */}
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/10 to-transparent" />
                                    
                                    {/* Publish status indicators */}
                                    <div className="absolute top-4 right-4 bg-white/95 backdrop-blur px-3 py-1.5 rounded-full text-[10px] font-black shadow-sm text-slate-800 flex items-center gap-1.5">
                                        <span className={cn(
                                            "w-2 h-2 rounded-full",
                                            item.status === 'PUBLISHED' ? "bg-emerald-500" : item.status === 'ARCHIVED' ? "bg-red-500" : "bg-amber-500"
                                        )} />
                                        {item.status === 'PUBLISHED' ? 'منشور للعامة' : item.status === 'ARCHIVED' ? 'مؤرشف' : 'مسودة مؤقتة'}
                                    </div>
                                    
                                    {/* Quick Hover Controls banner */}
                                    <div className="absolute top-4 left-4 flex gap-1.5 opacity-100 md:opacity-0 md:group-hover/card:opacity-100 transition-opacity duration-300 z-10">
                                        <button 
                                            onClick={() => navigate(`/admin/portfolio/${item.id}/edit`)} 
                                            className="bg-white hover:bg-slate-900 hover:text-white text-slate-700 w-9 h-9 flex items-center justify-center rounded-xl shadow-md transition-all cursor-pointer hover:scale-105"
                                            title="تعديل تفاصيل المشروع"
                                        >
                                            <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button 
                                            onClick={() => handleDelete(item.id)} 
                                            className="bg-white hover:bg-rose-600 hover:text-slate-900 text-rose-500 w-9 h-9 flex items-center justify-center rounded-xl shadow-md transition-all cursor-pointer hover:scale-105"
                                            title="حذف المشروع نهائياً"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    {/* Title and Badge floating */}
                                    <div className="absolute bottom-5 right-5 left-5 text-right flex flex-col gap-1 z-10">
                                        <div className="flex items-center gap-2">
                                            {item.category && (
                                                <span className="text-[10px] font-extrabold bg-[#facc15] text-slate-900 px-2.5 py-0.5 rounded-md shadow-xs block max-w-max">
                                                    {item.category}
                                                </span>
                                            )}
                                            <span className="text-[9px] font-mono text-slate-300">ترتيب رقم {item.displayOrder || 0}</span>
                                        </div>
                                        <h4 className="font-extrabold text-slate-900 text-md line-clamp-1 mt-1 drop-shadow-sm group-hover/card:text-emerald-300 transition-colors">
                                            {item.title}
                                        </h4>
                                    </div>
                                </div>

                                <div className="p-5 flex flex-col justify-between flex-grow">
                                    {/* Project Short description if available */}
                                    <p className="text-slate-400 text-[11px] font-bold leading-relaxed text-right line-clamp-2 min-h-[34px] mb-4">
                                        {item.description || 'لم يتم إضافة وصف تعريفي للمشروع، تم النمذجة وإدراجه بسجل الإنجاز والمساندة.'}
                                    </p>

                                    {/* Footer details of card */}
                                    <div className="flex items-center justify-between text-[10px] font-black text-slate-400 border-t border-slate-100 pt-4 mt-auto">
                                        <span className="font-mono text-slate-400 select-none">
                                            ID: {item.id ? `#${item.id.slice(-6).toUpperCase()}` : ''}
                                        </span>
                                        
                                        <div className="flex items-center gap-1">
                                            <Calendar className="w-3 h-3 text-slate-400" />
                                            <span>
                                                {item.createdAt ? new Date(item.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }) : 'مدرج مؤخراً'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>

            {/* Seamless Rounded Pagination Layout */}
            {!isLoading && totalPages > 1 && (
                <div className="p-5 bg-white border border-slate-200/60 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                    <span className="text-xs font-black text-slate-400">
                        عرض الصفحة <strong className="text-slate-700">{page}</strong> من <strong className="text-slate-700">{totalPages}</strong> <span className="mx-1.5">•</span> إجمالي المشاريع ككل <strong className="text-slate-700">{totalItemsCount}</strong> مشروع
                    </span>
                    
                    <div className="flex items-center gap-2">
                        <button 
                            disabled={page <= 1} 
                            onClick={() => setPage(page - 1)} 
                            className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                        <button 
                            disabled={page >= totalPages} 
                            onClick={() => setPage(page + 1)} 
                            className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
