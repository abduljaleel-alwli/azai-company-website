import React, { useState, useEffect, useMemo } from 'react';
import { useUi } from '@client/context/UiContext';
import { 
  Trash2, Plus, Package, Edit2, ChevronRight, X, AlertCircle, 
  Ticket, Tag, Percent, RefreshCw, Sparkles, CheckCircle2, 
  Info, Search, ShieldAlert, BadgePercent, Coins, ToggleLeft, ToggleRight,
  GraduationCap, ShoppingBag, Layers, Calendar, DollarSign, Users, Check, Clock
} from 'lucide-react';
import { cn, preventNonNumericDecimalInput, preventNonNumericDecimalPaste } from '@client/lib/utils';
import { CURRENCY_CONFIG, formatPrice } from '@client/utils/priceUtils';
import { motion, AnimatePresence } from 'motion/react';
import { Portal } from '@client/components/Portal';
import { fetchApi } from '@client/services/api';

export const CouponsTab: React.FC = () => {
  const { confirm, toast } = useUi();
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);

  // Target reference collections for selection
  const [courses, setCourses] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Form states for Creation
  const [code, setCode] = useState('');
  const [type, setType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [value, setValue] = useState('');
  const [scope, setScope] = useState<'GLOBAL' | 'COURSE_ONLY' | 'PRODUCT_ONLY'>('GLOBAL');
  const [minOrderValue, setMinOrderValue] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [perUserLimit, setPerUserLimit] = useState('1');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [targetCourseIds, setTargetCourseIds] = useState<string[]>([]);
  const [targetProductIds, setTargetProductIds] = useState<string[]>([]);
  const [targetCategoryIds, setTargetCategoryIds] = useState<string[]>([]);

  // Editing Coupon local states
  const [editingCoupon, setEditingCoupon] = useState<any | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editType, setEditType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [editValue, setEditValue] = useState('');
  const [editScope, setEditScope] = useState<'GLOBAL' | 'COURSE_ONLY' | 'PRODUCT_ONLY'>('GLOBAL');
  const [editMinOrderValue, setEditMinOrderValue] = useState('');
  const [editMaxDiscount, setEditMaxDiscount] = useState('');
  const [editUsageLimit, setEditUsageLimit] = useState('');
  const [editPerUserLimit, setEditPerUserLimit] = useState('1');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editTargetCourseIds, setEditTargetCourseIds] = useState<string[]>([]);
  const [editTargetProductIds, setEditTargetProductIds] = useState<string[]>([]);
  const [editTargetCategoryIds, setEditTargetCategoryIds] = useState<string[]>([]);
  const [editLoading, setEditLoading] = useState(false);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const data = await fetchApi('/admin/coupons', { _skipCache: true });
      if (Array.isArray(data)) setCoupons(data);
    } catch (e: any) {
      console.error(e);
      toast(e?.message || 'حدث خطأ أثناء تحميل الكوبونات', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchTargets = async () => {
    try {
      const [cRes, pRes, catRes] = await Promise.all([
        fetchApi('/lms/courses', { _skipCache: true }).catch(() => []),
        fetchApi('/admin/products?limit=100', { _skipCache: true }).catch(() => ({ products: [] })),
        fetchApi('/admin/categories', { _skipCache: true }).catch(() => [])
      ]);

      const courseList = Array.isArray(cRes) ? cRes : (cRes?.courses || []);
      const productList = Array.isArray(pRes) ? pRes : (pRes?.products || []);
      const categoryList = Array.isArray(catRes) ? catRes : (catRes?.categories || []);

      setCourses(courseList);
      setProducts(productList);
      setCategories(categoryList);
    } catch (e) {
      console.error('Failed to load target items:', e);
    }
  };

  useEffect(() => {
    fetchCoupons();
    fetchTargets();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !value) {
      toast('يرجى ملء البيانات الأساسية للكوبون', 'error');
      return;
    }

    if (type === 'PERCENTAGE' && parseFloat(value) > 100) {
      toast('نسبة الخصم المئوية لا يمكن أن تتجاوز 100%', 'error');
      return;
    }

    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      toast('تاريخ بداية الصلاحية لا يمكن أن يكون بعد تاريخ الانتهاء', 'error');
      return;
    }

    setSubmitLoading(true);
    try {
      const safeIsoDate = (dStr: string) => {
        if (!dStr) return null;
        const d = new Date(dStr);
        return isNaN(d.getTime()) ? null : d.toISOString();
      };

      const payload = {
        code: code.trim().toUpperCase(),
        type,
        value: parseFloat(value) || 0,
        scope,
        minOrderValue: minOrderValue ? parseFloat(minOrderValue) : null,
        maxDiscount: maxDiscount ? parseFloat(maxDiscount) : null,
        usageLimit: usageLimit ? parseInt(usageLimit, 10) : null,
        perUserLimit: perUserLimit ? parseInt(perUserLimit, 10) : 1,
        startDate: safeIsoDate(startDate),
        endDate: safeIsoDate(endDate),
        isActive: true,
        targetCourseIds: scope === 'COURSE_ONLY' ? targetCourseIds : [],
        targetProductIds: scope === 'PRODUCT_ONLY' ? targetProductIds : [],
        targetCategoryIds: scope === 'PRODUCT_ONLY' ? targetCategoryIds : [],
      };

      await fetchApi('/admin/coupons', {
        method: 'POST',
        _skipCache: true,
        body: JSON.stringify(payload)
      });

      // Reset Form
      setCode('');
      setValue('');
      setMinOrderValue('');
      setMaxDiscount('');
      setUsageLimit('');
      setPerUserLimit('1');
      setStartDate('');
      setEndDate('');
      setTargetCourseIds([]);
      setTargetProductIds([]);
      setTargetCategoryIds([]);
      setScope('GLOBAL');

      fetchCoupons();
      toast('تم إنشاء وتفعيل كود الخصم بنجاح بالمنصة', 'success');
    } catch (e: any) {
      console.error(e);
      const data = e?.response?.data || {};
      const errorMsg = data.errors && Object.keys(data.errors).length > 0
        ? Object.values(data.errors).join(' • ')
        : (data.error || data.message || e?.message || 'حدث خطأ أثناء حفظ الكوبون');
      toast(errorMsg, 'error');
    } finally {
      setSubmitLoading(false);
    }
  };

  const openEdit = (c: any) => {
    setEditingCoupon(c);
    setEditCode(c.code);
    setEditType(c.type);
    setEditValue(c.value.toString());
    setEditScope(c.scope || 'GLOBAL');
    setEditMinOrderValue(c.minOrderValue ? c.minOrderValue.toString() : '');
    setEditMaxDiscount(c.maxDiscount ? c.maxDiscount.toString() : '');
    setEditUsageLimit(c.usageLimit ? c.usageLimit.toString() : '');
    setEditPerUserLimit(c.perUserLimit ? c.perUserLimit.toString() : '1');
    setEditStartDate(c.startDate ? new Date(c.startDate).toISOString().slice(0, 16) : '');
    setEditEndDate(c.endDate ? new Date(c.endDate).toISOString().slice(0, 16) : '');
    setEditIsActive(c.isActive);

    setEditTargetCourseIds(c.targetCourseIds || []);
    setEditTargetProductIds(c.targetProductIds || []);
    setEditTargetCategoryIds(c.targetCategoryIds || []);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon) return;

    if (editType === 'PERCENTAGE' && parseFloat(editValue) > 100) {
      toast('نسبة الخصم المئوية لا يمكن أن تتجاوز 100%', 'error');
      return;
    }

    if (editStartDate && editEndDate && new Date(editStartDate) > new Date(editEndDate)) {
      toast('تاريخ بداية الصلاحية لا يمكن أن يكون بعد تاريخ الانتهاء', 'error');
      return;
    }

    setEditLoading(true);

    try {
      const safeIsoDate = (dStr: string) => {
        if (!dStr) return null;
        const d = new Date(dStr);
        return isNaN(d.getTime()) ? null : d.toISOString();
      };

      const payload = {
        code: editCode.trim().toUpperCase(),
        type: editType,
        value: parseFloat(editValue) || 0,
        scope: editScope,
        minOrderValue: editMinOrderValue ? parseFloat(editMinOrderValue) : null,
        maxDiscount: editMaxDiscount ? parseFloat(editMaxDiscount) : null,
        usageLimit: editUsageLimit ? parseInt(editUsageLimit, 10) : null,
        perUserLimit: editPerUserLimit ? parseInt(editPerUserLimit, 10) : 1,
        startDate: safeIsoDate(editStartDate),
        endDate: safeIsoDate(editEndDate),
        isActive: editIsActive,
        targetCourseIds: editScope === 'COURSE_ONLY' ? editTargetCourseIds : [],
        targetProductIds: editScope === 'PRODUCT_ONLY' ? editTargetProductIds : [],
        targetCategoryIds: editScope === 'PRODUCT_ONLY' ? editTargetCategoryIds : [],
      };

      await fetchApi(`/admin/coupons/${editingCoupon.id}`, {
        method: 'PUT',
        _skipCache: true,
        body: JSON.stringify(payload)
      });

      setEditingCoupon(null);
      fetchCoupons();
      toast('تم حفظ تعديلات الكوبون بنجاح', 'success');
    } catch (e: any) {
      console.error(e);
      const data = e?.response?.data || {};
      const errorMsg = data.errors && Object.keys(data.errors).length > 0
        ? Object.values(data.errors).join(' • ')
        : (data.error || data.message || e?.message || 'حدث خطأ أثناء تحديث الكوبون');
      toast(errorMsg, 'error');
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if(!(await confirm('هل أنت متأكد من حذف هذا الكوبون نهائياً؟ لا يمكن التراجع عن هذه الخطوة.'))) return;
    try {
      await fetchApi(`/admin/coupons/${id}`, {
        method: 'DELETE',
        _skipCache: true
      });
      toast('تمت إزالة وإبطال مفعول الكوبون بنجاح', 'success');
      fetchCoupons();
    } catch(e: any) {
      console.error(e);
      toast(e?.message || 'فشل حذف الكوبون', 'error');
    }
  };

  const toggleActive = async (c: any) => {
    try {
      await fetchApi(`/admin/coupons/${c.id}`, {
        method: 'PUT',
        _skipCache: true,
        body: JSON.stringify({ ...c, isActive: !c.isActive })
      });
      toast(!c.isActive ? 'تم تفعيل كود الخصم بنجاح' : 'تم تعطيل كود الخصم', 'success');
      fetchCoupons();
    } catch(e: any) {
      console.error(e);
      toast(e?.message || 'فشل تحديث حالة الكوبون', 'error');
    }
  };

  // Safe client-side statistics
  const stats = useMemo(() => {
    const total = coupons.length;
    const active = coupons.filter(c => c.isActive).length;
    const globalCount = coupons.filter(c => (c.scope || 'GLOBAL') === 'GLOBAL').length;
    const courseCount = coupons.filter(c => c.scope === 'COURSE_ONLY').length;
    const productCount = coupons.filter(c => c.scope === 'PRODUCT_ONLY').length;
    const totalUsages = coupons.reduce((sum, c) => sum + (c._count?.usages || 0), 0);
    return { total, active, globalCount, courseCount, productCount, totalUsages };
  }, [coupons]);

  const toggleCourseTarget = (courseId: string, isEdit = false) => {
    if (isEdit) {
      setEditTargetCourseIds(prev => prev.includes(courseId) ? prev.filter(id => id !== courseId) : [...prev, courseId]);
    } else {
      setTargetCourseIds(prev => prev.includes(courseId) ? prev.filter(id => id !== courseId) : [...prev, courseId]);
    }
  };

  const toggleProductTarget = (productId: string, isEdit = false) => {
    if (isEdit) {
      setEditTargetProductIds(prev => prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]);
    } else {
      setTargetProductIds(prev => prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]);
    }
  };

  const toggleCategoryTarget = (catId: string, isEdit = false) => {
    if (isEdit) {
      setEditTargetCategoryIds(prev => prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]);
    } else {
      setTargetCategoryIds(prev => prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 text-right" dir="rtl">
       
       {/* Premium Header */}
       <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/60 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-amber-500/5 rounded-full blur-[70px] pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-14 h-14 bg-gradient-to-tr from-slate-900 to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-lg shadow-slate-950/10 shrink-0">
                <Ticket className="w-7 h-7 text-amber-400" />
             </div>
             <div>
                <div className="flex items-center gap-2">
                   <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">إدارة وتخصيص رموز تخفيضات الكوبونات</h2>
                   <span className="px-2.5 py-0.5 bg-amber-50 text-amber-800 text-[10px] font-black rounded-lg border border-amber-200">نظام الخصومات المخصص</span>
                </div>
                <p className="text-slate-500 text-xs font-bold mt-1.5">التحكم الكامل بنطاق الخصم (شامل، دورات فقط، منتجات فقط)، حدود المبالغ، وسقف الاستخدام والتاريخ</p>
             </div>
          </div>

          <div className="flex items-center gap-2 relative z-10 w-full md:w-auto shrink-0 self-end md:self-auto">
             <button
               type="button"
               onClick={fetchCoupons}
               className="p-3.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl transition-all cursor-pointer shadow-sm flex items-center justify-center gap-2 text-xs font-extrabold"
               title="مزامنة جديدة"
             >
                <RefreshCw className={cn("w-4 h-4 text-slate-500", loading && "animate-spin")} />
                <span>مزامنة الكوبونات</span>
             </button>
          </div>
       </div>

       {/* Stat Widgets */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">إجمالي الكوبونات</p>
                <p className="text-2xl font-black text-slate-800">
                    {stats.total} <span className="text-xs text-slate-400 font-bold">كوبون</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/60 flex items-center justify-center text-slate-600 shrink-0">
                <Tag className="w-5 h-5 text-slate-700" />
             </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">كوبونات نشطة</p>
                <p className="text-2xl font-black text-emerald-600">
                    {stats.active} <span className="text-xs text-emerald-500 font-bold">مفعل</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
             </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">توزيع نطاق الخصم</p>
                <p className="text-xs font-black text-slate-700 mt-1 flex items-center gap-2">
                    <span className="text-blue-600">شامل: {stats.globalCount}</span>
                    <span>•</span>
                    <span className="text-amber-600">دورات: {stats.courseCount}</span>
                    <span>•</span>
                    <span className="text-purple-600">منتجات: {stats.productCount}</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Layers className="w-5 h-5" />
             </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">إجمالي الاستخدامات</p>
                <p className="text-2xl font-black text-slate-900">
                    {stats.totalUsages} <span className="text-xs text-slate-400 font-bold">مرة استخدام</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                <Users className="w-5 h-5" />
             </div>
          </div>
       </div>

       {/* Create Scoped Coupon Form */}
       <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/60 shadow-[0_12px_40px_rgba(0,0,0,0.01)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-2 h-full bg-slate-900" />
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
             <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <span>إدراج وبرمجة كود خصم مخصص جديد:</span>
             </div>
             <span className="text-[11px] text-slate-400 font-bold">شامل التحكم بالنطاق والدورات والمنتجات المستهدفة</span>
          </div>

          <form onSubmit={handleCreate} className="space-y-6">
             {/* Main Basic Info Row */}
             <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Coupon Code */}
                <div className="md:col-span-4 space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">رمز الكود الترويجي (Coupon Code) <span className="text-rose-500">*</span></label>
                   <div className="relative">
                      <input 
                         required 
                         value={code} 
                         onChange={e => setCode(e.target.value)} 
                         placeholder="مثال: SUMMER2026" 
                         className="w-full uppercase bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-slate-800 rounded-2xl px-4 py-3 text-xs font-mono font-black text-slate-800 outline-none transition-all placeholder:text-slate-400 text-right focus:bg-white" 
                      />
                   </div>
                </div>

                {/* Discount Type */}
                <div className="md:col-span-3 space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">نوع وصيغة الخصم <span className="text-rose-500">*</span></label>
                   <select 
                      value={type} 
                      onChange={e => setType(e.target.value as any)} 
                      className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-slate-800 rounded-2xl px-4 py-3 text-xs font-extrabold text-slate-800 outline-none transition-all cursor-pointer text-right"
                   >
                      <option value="PERCENTAGE">نسبة مئوية (%)</option>
                      <option value="FIXED">مبلغ مالي ثابت ({CURRENCY_CONFIG.symbol})</option>
                   </select>
                </div>

                {/* Discount Value */}
                <div className="md:col-span-5 space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">قيمة الخصم <span className="text-rose-500">*</span></label>
                   <div className="relative">
                      <input 
                         required 
                         type="number" 
                         min="0.1"
                         step="0.1" 
                         value={value} 
                         onChange={e => setValue(e.target.value)} 
                         onKeyDown={preventNonNumericDecimalInput} 
                         onPaste={preventNonNumericDecimalPaste} 
                         placeholder={type === 'PERCENTAGE' ? '20' : '50'} 
                         className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-slate-800 rounded-2xl pr-4 pl-10 py-3 text-xs font-mono font-black text-slate-800 outline-none transition-all text-left placeholder:text-slate-400 focus:bg-white" 
                      />
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs select-none">
                         {type === 'PERCENTAGE' ? '%' : CURRENCY_CONFIG.symbol}
                      </span>
                   </div>
                </div>
             </div>

             {/* Scope Selection Box */}
             <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div>
                   <label className="text-xs font-black text-slate-800 flex items-center gap-2 mb-1">
                      <Layers className="w-4 h-4 text-emerald-600" />
                      <span>نطاق وسريان الخصم (Coupon Scope):</span>
                   </label>
                   <p className="text-[11px] text-slate-500 font-bold">حدد ما إذا كان الكوبون يخص كورس معين، منتج محدد، أم شامل لكافة السلة</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                   <button
                      type="button"
                      onClick={() => setScope('GLOBAL')}
                      className={cn(
                         "p-4 rounded-2xl border transition-all text-right cursor-pointer flex items-center gap-3",
                         scope === 'GLOBAL'
                           ? "bg-slate-900 border-slate-900 text-white shadow-md shadow-slate-900/10"
                           : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                      )}
                   >
                      <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", scope === 'GLOBAL' ? "bg-amber-400/20 text-amber-400" : "bg-slate-100 text-slate-500")}>
                         <Tag className="w-4 h-4" />
                      </div>
                      <div>
                         <p className="text-xs font-black">شامل بالمنصة (GLOBAL)</p>
                         <p className={cn("text-[10px] font-medium mt-0.5", scope === 'GLOBAL' ? "text-slate-300" : "text-slate-400")}>يطبق على جميع المنتجات والدورات</p>
                      </div>
                   </button>

                   <button
                      type="button"
                      onClick={() => setScope('COURSE_ONLY')}
                      className={cn(
                         "p-4 rounded-2xl border transition-all text-right cursor-pointer flex items-center gap-3",
                         scope === 'COURSE_ONLY'
                           ? "bg-slate-900 border-slate-900 text-white shadow-md shadow-slate-900/10"
                           : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                      )}
                   >
                      <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", scope === 'COURSE_ONLY' ? "bg-emerald-400/20 text-emerald-400" : "bg-slate-100 text-slate-500")}>
                         <GraduationCap className="w-4 h-4" />
                      </div>
                      <div>
                         <p className="text-xs font-black">دورات تدريبية فقط</p>
                         <p className={cn("text-[10px] font-medium mt-0.5", scope === 'COURSE_ONLY' ? "text-slate-300" : "text-slate-400")}>ينطبق فقط على الكورسات والدورات</p>
                      </div>
                   </button>

                   <button
                      type="button"
                      onClick={() => setScope('PRODUCT_ONLY')}
                      className={cn(
                         "p-4 rounded-2xl border transition-all text-right cursor-pointer flex items-center gap-3",
                         scope === 'PRODUCT_ONLY'
                           ? "bg-slate-900 border-slate-900 text-white shadow-md shadow-slate-900/10"
                           : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                      )}
                   >
                      <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", scope === 'PRODUCT_ONLY' ? "bg-purple-400/20 text-purple-400" : "bg-slate-100 text-slate-500")}>
                         <ShoppingBag className="w-4 h-4" />
                      </div>
                      <div>
                         <p className="text-xs font-black">منتجات المتجر فقط</p>
                         <p className={cn("text-[10px] font-medium mt-0.5", scope === 'PRODUCT_ONLY' ? "text-slate-300" : "text-slate-400")}>ينطبق فقط على منتجات الأقسام</p>
                      </div>
                   </button>
                </div>

                {/* Target Courses Selection (When scope is COURSE_ONLY) */}
                {scope === 'COURSE_ONLY' && (
                   <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 animate-in fade-in duration-300">
                      <div className="flex items-center justify-between">
                         <span className="text-xs font-black text-slate-800">اختر الدورات المستهدفة بالخصم:</span>
                         <span className="text-[10px] text-amber-600 font-bold">
                            {targetCourseIds.length === 0 ? "ينطبق على جميع الدورات" : `تم تحديد (${targetCourseIds.length}) دورات`}
                         </span>
                      </div>
                      {courses.length === 0 ? (
                         <p className="text-xs text-slate-400 font-bold py-2">لا توجد دورات مسجلة حالياً</p>
                      ) : (
                         <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto p-1">
                            {courses.map(course => {
                               const isSelected = targetCourseIds.includes(course.id);
                               return (
                                  <button
                                     key={course.id}
                                     type="button"
                                     onClick={() => toggleCourseTarget(course.id)}
                                     className={cn(
                                        "p-2.5 rounded-xl border text-right transition-all flex items-center justify-between cursor-pointer text-xs font-bold",
                                        isSelected 
                                          ? "bg-emerald-50 border-emerald-300 text-emerald-900" 
                                          : "bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-100"
                                     )}
                                  >
                                     <span className="truncate max-w-[80%]">{course.title}</span>
                                     <div className={cn("w-4 h-4 rounded-md flex items-center justify-center text-[10px]", isSelected ? "bg-emerald-600 text-white" : "border border-slate-300")}>
                                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                     </div>
                                  </button>
                               );
                            })}
                         </div>
                      )}
                   </div>
                )}

                {/* Target Products & Categories Selection (When scope is PRODUCT_ONLY) */}
                {scope === 'PRODUCT_ONLY' && (
                   <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-4 animate-in fade-in duration-300">
                      {/* Target Categories */}
                      <div className="space-y-2">
                         <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-800">تطبيق على أقسام معينة (اختياري):</span>
                            <span className="text-[10px] text-slate-400 font-bold">
                               {targetCategoryIds.length === 0 ? "كل الأقسام" : `محدد (${targetCategoryIds.length})`}
                            </span>
                         </div>
                         <div className="flex flex-wrap gap-2">
                            {categories.map(cat => {
                               const isSelected = targetCategoryIds.includes(cat.id);
                               return (
                                  <button
                                     key={cat.id}
                                     type="button"
                                     onClick={() => toggleCategoryTarget(cat.id)}
                                     className={cn(
                                        "px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                                        isSelected 
                                          ? "bg-purple-100 border-purple-300 text-purple-900" 
                                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                                     )}
                                  >
                                     <span>{cat.name}</span>
                                     {isSelected && <Check className="w-3 h-3 text-purple-700" />}
                                  </button>
                               );
                            })}
                         </div>
                      </div>

                      {/* Target Specific Products */}
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                         <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-800">تحديد منتجات بعينها (اختياري):</span>
                            <span className="text-[10px] text-slate-400 font-bold">
                               {targetProductIds.length === 0 ? "كل المنتجات" : `محدد (${targetProductIds.length})`}
                            </span>
                         </div>
                         <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto p-1">
                            {products.map(prod => {
                               const isSelected = targetProductIds.includes(prod.id);
                               return (
                                  <button
                                     key={prod.id}
                                     type="button"
                                     onClick={() => toggleProductTarget(prod.id)}
                                     className={cn(
                                        "p-2.5 rounded-xl border text-right transition-all flex items-center justify-between cursor-pointer text-xs font-bold",
                                        isSelected 
                                          ? "bg-purple-50 border-purple-300 text-purple-900" 
                                          : "bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-100"
                                     )}
                                  >
                                     <span className="truncate max-w-[80%]">{prod.name}</span>
                                     <div className={cn("w-4 h-4 rounded-md flex items-center justify-center text-[10px]", isSelected ? "bg-purple-600 text-white" : "border border-slate-300")}>
                                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                     </div>
                                  </button>
                               );
                            })}
                         </div>
                      </div>
                   </div>
                )}
             </div>

             {/* Conditions & Usage Limits Grid */}
             <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {/* Minimum Order Value */}
                <div className="space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">الحد الأدنى للطلب ({CURRENCY_CONFIG.symbol})</label>
                   <input 
                      type="number" 
                      min="0" 
                      value={minOrderValue} 
                      onChange={e => setMinOrderValue(e.target.value)} 
                      placeholder="0 (بدون حد أدنى)" 
                      className="w-full bg-slate-50 border border-slate-200 focus:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none transition-all placeholder:text-slate-400" 
                   />
                </div>

                {/* Maximum Discount Cap */}
                <div className="space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">سقف الخصم الأعلى ({CURRENCY_CONFIG.symbol})</label>
                   <input 
                      type="number" 
                      min="0" 
                      value={maxDiscount} 
                      onChange={e => setMaxDiscount(e.target.value)} 
                      placeholder="بدون سقف" 
                      className="w-full bg-slate-50 border border-slate-200 focus:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none transition-all placeholder:text-slate-400" 
                   />
                </div>

                {/* Total Usage Limit */}
                <div className="space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">إجمالي مرات الاستخدام المتاحة</label>
                   <input 
                      type="number" 
                      min="1" 
                      value={usageLimit} 
                      onChange={e => setUsageLimit(e.target.value)} 
                      placeholder="غير محدود" 
                      className="w-full bg-slate-50 border border-slate-200 focus:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none transition-all placeholder:text-slate-400" 
                   />
                </div>

                {/* Per User Usage Limit */}
                <div className="space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">حد الاستخدام لكل مستخدم</label>
                   <input 
                      type="number" 
                      min="1" 
                      value={perUserLimit} 
                      onChange={e => setPerUserLimit(e.target.value)} 
                      placeholder="1 (مرة واحدة)" 
                      className="w-full bg-slate-50 border border-slate-200 focus:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none transition-all placeholder:text-slate-400" 
                   />
                </div>
             </div>

             {/* Dates Row */}
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">تاريخ بداية الصلاحية (اختياري)</label>
                   <input 
                      type="datetime-local" 
                      value={startDate} 
                      onChange={e => setStartDate(e.target.value)} 
                      className="w-full bg-slate-50 border border-slate-200 focus:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none transition-all" 
                   />
                </div>

                <div className="space-y-1.5">
                   <label className="text-xs font-black text-slate-700 block">تاريخ انتهاء الصلاحية (اختياري)</label>
                   <input 
                      type="datetime-local" 
                      value={endDate} 
                      onChange={e => setEndDate(e.target.value)} 
                      className="w-full bg-slate-50 border border-slate-200 focus:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none transition-all" 
                   />
                </div>
             </div>

             {/* Submit Button */}
             <div className="pt-2">
                <button 
                   type="submit"
                   disabled={submitLoading} 
                   className={cn(
                      "w-full py-4 bg-slate-900 hover:bg-slate-950 text-white font-black rounded-2xl transition-all cursor-pointer shadow-md shadow-slate-950/10 flex items-center justify-center gap-2 text-xs",
                      submitLoading ? "opacity-75 cursor-not-allowed" : ""
                   )}
                >
                   {submitLoading ? (
                     <>
                        <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                        <span>جاري الحفظ والبرمجة...</span>
                     </>
                   ) : (
                     <>
                        <Plus className="w-4 h-4 text-emerald-400 stroke-[3]" />
                        <span>إدراج كود الخص المخصص بالمنصة</span>
                     </>
                   )}
                </button>
             </div>
          </form>
       </div>

       {/* Coupons Table Listing */}
       <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-[0_12px_30px_rgba(0,0,0,0.015)] overflow-hidden">
          
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
             <table className="w-full min-w-[850px] text-right table-fixed">
                <colgroup>
                   <col className="w-[22%]" />
                   <col className="w-[22%]" />
                   <col className="w-[20%]" />
                   <col className="w-[18%]" />
                   <col className="w-[18%]" />
                </colgroup>
                <thead className="bg-[#f8fafc] text-slate-500 text-[10px] font-black uppercase tracking-widest leading-none border-b border-slate-200/60">
                   <tr>
                      <th className="px-6 py-5">الكود والمعرف</th>
                      <th className="px-6 py-5">النطاق والتغطية</th>
                      <th className="px-6 py-5">معدل الخصم والشروط</th>
                      <th className="px-6 py-5 text-center">الاستخدامات والتاريخ</th>
                      <th className="px-6 py-5 text-center">التحكم والإجراءات</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                   {coupons.map((c) => {
                      const scopeName = c.scope === 'COURSE_ONLY' ? 'دورات فقط' : c.scope === 'PRODUCT_ONLY' ? 'منتجات فقط' : 'شامل الكل';
                      const usagesCount = c._count?.usages || 0;
                      const usageLimitText = c.usageLimit ? `${usagesCount} / ${c.usageLimit}` : `${usagesCount} (مفتوح)`;
                      
                      const isExpired = c.endDate && new Date(c.endDate) < new Date();

                      return (
                         <tr 
                            key={c.id}
                            className={cn(
                              "hover:bg-slate-50/70 transition-colors group",
                              c.isActive && !isExpired ? "" : "opacity-75 bg-slate-50/30"
                            )}
                         >
                            {/* Code */}
                            <td className="px-6 py-5">
                               <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0 group-hover:bg-slate-900 group-hover:text-white transition-all">
                                     <Ticket className="w-5 h-5" />
                                  </div>
                                  <div>
                                     <span className="font-mono font-black text-sm tracking-widest text-slate-900 uppercase block select-all">{c.code}</span>
                                     <span className="text-[10px] text-slate-400 font-bold mt-0.5 block">معرف: {c.id.substring(0, 8)}</span>
                                  </div>
                               </div>
                            </td>

                            {/* Scope Badge & Targets */}
                            <td className="px-6 py-5">
                               <div className="space-y-1.5">
                                  {c.scope === 'COURSE_ONLY' ? (
                                     <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-black text-[11px] rounded-xl">
                                        <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                                        دورات تدريبية فقط
                                     </span>
                                  ) : c.scope === 'PRODUCT_ONLY' ? (
                                     <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-50 text-purple-800 border border-purple-200 font-black text-[11px] rounded-xl">
                                        <ShoppingBag className="w-3.5 h-3.5 text-purple-600" />
                                        منتجات المتجر فقط
                                     </span>
                                  ) : (
                                     <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-200 font-black text-[11px] rounded-xl">
                                        <Tag className="w-3.5 h-3.5 text-blue-600" />
                                        شامل لجميع المشتريات
                                     </span>
                                  )}

                                  {/* Targets info */}
                                  {c.scope === 'COURSE_ONLY' && (
                                     <p className="text-[10px] text-slate-500 font-bold">
                                        {c.targetCourseIds?.length > 0 ? `مخصص لـ ${c.targetCourseIds.length} دورات` : 'ينطبق على كل الدورات'}
                                     </p>
                                  )}
                                  {c.scope === 'PRODUCT_ONLY' && (
                                     <p className="text-[10px] text-slate-500 font-bold">
                                        {c.targetProductIds?.length > 0 || c.targetCategoryIds?.length > 0
                                          ? `منتجات (${c.targetProductIds?.length || 0}) • أقسام (${c.targetCategoryIds?.length || 0})`
                                          : 'ينطبق على كل المنتجات'}
                                     </p>
                                  )}
                               </div>
                            </td>

                            {/* Value & Conditions */}
                            <td className="px-6 py-5">
                               <div>
                                  <div className="flex items-center gap-1.5">
                                     <span className="font-mono font-black text-base text-slate-900">
                                        {c.type === 'PERCENTAGE' ? `${c.value}%` : formatPrice(c.value)}
                                     </span>
                                     <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">
                                        {c.type === 'PERCENTAGE' ? 'نسبة' : 'ثابت'}
                                     </span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-bold mt-1 space-y-0.5">
                                     {c.minOrderValue > 0 && <p>أدنى طلب: {formatPrice(c.minOrderValue)}</p>}
                                     {c.maxDiscount > 0 && <p>أقصى خصم: {formatPrice(c.maxDiscount)}</p>}
                                  </div>
                               </div>
                            </td>

                            {/* Usages & Dates */}
                            <td className="px-6 py-5 text-center">
                               <div className="space-y-1">
                                  <span className="inline-block font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2.5 py-1 rounded-xl">
                                     {usageLimitText}
                                  </span>
                                  {isExpired ? (
                                     <p className="text-[10px] text-rose-500 font-black">منتهي الصلاحية</p>
                                  ) : c.endDate ? (
                                     <p className="text-[10px] text-slate-400 font-bold">ينتهي {new Date(c.endDate).toLocaleDateString('ar-EG')}</p>
                                  ) : null}
                               </div>
                            </td>

                            {/* Actions */}
                            <td className="px-6 py-5 text-center">
                               <div className="flex justify-center items-center gap-2">
                                  <button 
                                     type="button"
                                     onClick={() => toggleActive(c)} 
                                     className={cn(
                                        "px-2.5 py-1.5 rounded-xl text-[10px] font-black border transition-all cursor-pointer",
                                        c.isActive 
                                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100" 
                                          : "bg-red-50 text-red-800 border-red-200 hover:bg-red-100"
                                     )}
                                     title="تبديل الحالة"
                                  >
                                     {c.isActive ? 'مفعل' : 'معطل'}
                                  </button>
                                  <button 
                                     type="button"
                                     onClick={() => openEdit(c)} 
                                     className="w-8 h-8 border border-slate-200 hover:border-emerald-200 bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 rounded-xl flex items-center justify-center transition-all cursor-pointer"
                                     title="تعديل ضبط الكوبون"
                                  >
                                     <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button 
                                     type="button"
                                     onClick={() => handleDelete(c.id)} 
                                     className="w-8 h-8 border border-slate-200 hover:border-red-200 bg-white hover:bg-red-50 text-slate-600 hover:text-red-700 rounded-xl flex items-center justify-center transition-all cursor-pointer"
                                     title="حذف الكوبون"
                                  >
                                     <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                               </div>
                            </td>
                         </tr>
                      );
                   })}

                   {coupons.length === 0 && (
                      <tr>
                         <td colSpan={5} className="text-center py-16 text-slate-400">
                            <Ticket className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                            <p className="font-black text-sm text-slate-700">سجل الكوبونات فارغ حالياً</p>
                            <p className="text-xs text-slate-400 font-bold mt-1">أنشئ كوبون خصم جديد من النموذج أعلاه</p>
                         </td>
                      </tr>
                   )}
                </tbody>
             </table>
          </div>

          {/* Mobile Cards View */}
          <div className="block md:hidden divide-y divide-slate-100">
             {coupons.map((c) => (
                <div key={c.id} className="p-4 space-y-3">
                   <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                         <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 font-bold">
                            <Ticket className="w-4 h-4" />
                         </div>
                         <div>
                            <span className="font-mono font-black text-sm uppercase text-slate-900">{c.code}</span>
                            <span className="text-[10px] text-slate-400 block">{c.type === 'PERCENTAGE' ? `${c.value}%` : formatPrice(c.value)}</span>
                         </div>
                      </div>
                      <button 
                         type="button"
                         onClick={() => toggleActive(c)} 
                         className={cn(
                            "px-2.5 py-1 rounded-xl text-[10px] font-black border",
                            c.isActive ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-red-50 text-red-800 border-red-200"
                         )}
                      >
                         {c.isActive ? 'نشط' : 'متوقف'}
                      </button>
                   </div>

                   <div className="flex items-center gap-2 pt-1 text-xs">
                      <button onClick={() => openEdit(c)} className="flex-1 py-2 border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-slate-50">تعديل</button>
                      <button onClick={() => handleDelete(c.id)} className="flex-1 py-2 border border-red-200 text-rose-700 rounded-xl font-bold hover:bg-rose-50">حذف</button>
                   </div>
                </div>
             ))}
          </div>
       </div>

       {/* Edit Coupon Dialog Modal */}
       <Portal>
         <AnimatePresence>
           {editingCoupon && (
             <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto" dir="rtl">
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }} 
                exit={{ scale: 0.95, opacity: 0 }} 
                className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-2xl shadow-2xl relative border border-slate-200 overflow-y-auto max-h-[90vh]"
              >
                 <button 
                   onClick={() => setEditingCoupon(null)} 
                   className="absolute top-6 left-6 text-slate-400 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 p-2 rounded-lg transition-all cursor-pointer"
                 >
                    <X className="w-4 h-4"/>
                 </button>

                 <div className="flex items-center gap-3 mb-6 text-right">
                    <div className="w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center shadow-md shrink-0">
                       <Edit2 className="w-5 h-5 text-amber-400" />
                    </div>
                    <div>
                       <h2 className="text-base font-black text-slate-900">تعديل وإعادة ضبط كود الخصم</h2>
                       <p className="text-[11px] font-bold text-slate-500">عدّل النطاق، القيمة، الحدود، وتواريخ الصلاحية للكوبون</p>
                    </div>
                 </div>
                 
                 <form onSubmit={handleUpdate} className="space-y-5 text-right">
                    {/* Basic info row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                       <div className="space-y-1">
                         <label className="block text-xs font-black text-slate-700">رمز الكوبون</label>
                         <input 
                           type="text" 
                           required 
                           value={editCode} 
                           onChange={e => setEditCode(e.target.value)} 
                           className="w-full bg-slate-50 uppercase border border-slate-200 rounded-xl px-3.5 py-2.5 font-mono font-black text-xs text-slate-800 outline-none focus:bg-white" 
                         />
                       </div>

                       <div className="space-y-1">
                         <label className="block text-xs font-black text-slate-700">نوع الخصم</label>
                         <select 
                           value={editType} 
                           onChange={e => setEditType(e.target.value as any)} 
                           className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-bold text-xs text-slate-800 outline-none cursor-pointer"
                         >
                            <option value="PERCENTAGE">نسبة مئوية (%)</option>
                            <option value="FIXED">مبلغ ثابت ({CURRENCY_CONFIG.symbol})</option>
                         </select>
                       </div>

                       <div className="space-y-1">
                         <label className="block text-xs font-black text-slate-700">القيمة</label>
                         <input 
                           type="number" 
                           required 
                           min="0.1"
                           step="0.1"
                           value={editValue} 
                           onChange={e => setEditValue(e.target.value)} 
                           className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-mono font-black text-xs text-slate-800 outline-none focus:bg-white" 
                         />
                       </div>
                    </div>

                    {/* Scope selector */}
                    <div className="space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                       <label className="text-xs font-black text-slate-800 block">نطاق الكوبون:</label>
                       <div className="grid grid-cols-3 gap-2">
                          <button
                             type="button"
                             onClick={() => setEditScope('GLOBAL')}
                             className={cn("p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center", editScope === 'GLOBAL' ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200")}
                          >
                             شامل
                          </button>
                          <button
                             type="button"
                             onClick={() => setEditScope('COURSE_ONLY')}
                             className={cn("p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center", editScope === 'COURSE_ONLY' ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200")}
                          >
                             دورات فقط
                          </button>
                          <button
                             type="button"
                             onClick={() => setEditScope('PRODUCT_ONLY')}
                             className={cn("p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center", editScope === 'PRODUCT_ONLY' ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200")}
                          >
                             منتجات فقط
                          </button>
                       </div>

                       {/* Target Course Selector for Edit */}
                       {editScope === 'COURSE_ONLY' && (
                          <div className="pt-2">
                             <p className="text-[11px] font-black text-slate-700 mb-2">تحديد الدورات:</p>
                             <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                                {courses.map(course => {
                                   const isSel = editTargetCourseIds.includes(course.id);
                                   return (
                                      <button
                                         key={course.id}
                                         type="button"
                                         onClick={() => toggleCourseTarget(course.id, true)}
                                         className={cn("p-2 rounded-lg border text-xs text-right truncate cursor-pointer", isSel ? "bg-emerald-50 border-emerald-300 font-black text-emerald-900" : "bg-white border-slate-200 text-slate-700")}
                                      >
                                         {course.title}
                                      </button>
                                   );
                                })}
                             </div>
                          </div>
                       )}

                       {/* Target Product Selector for Edit */}
                       {editScope === 'PRODUCT_ONLY' && (
                          <div className="pt-2 space-y-2">
                             <p className="text-[11px] font-black text-slate-700">تحديد المنتجات:</p>
                             <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                                {products.map(p => {
                                   const isSel = editTargetProductIds.includes(p.id);
                                   return (
                                      <button
                                         key={p.id}
                                         type="button"
                                         onClick={() => toggleProductTarget(p.id, true)}
                                         className={cn("p-2 rounded-lg border text-xs text-right truncate cursor-pointer", isSel ? "bg-purple-50 border-purple-300 font-black text-purple-900" : "bg-white border-slate-200 text-slate-700")}
                                      >
                                         {p.name}
                                      </button>
                                   );
                                })}
                             </div>
                          </div>
                       )}
                    </div>

                    {/* Limits */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                       <div>
                          <label className="block text-[11px] font-black text-slate-600 mb-1">الحد الأدنى للطلب</label>
                          <input type="number" min="0" value={editMinOrderValue} onChange={e => setEditMinOrderValue(e.target.value)} placeholder="0" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold" />
                       </div>
                       <div>
                          <label className="block text-[11px] font-black text-slate-600 mb-1">سقف الخصم</label>
                          <input type="number" min="0" value={editMaxDiscount} onChange={e => setEditMaxDiscount(e.target.value)} placeholder="بدون" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold" />
                       </div>
                       <div>
                          <label className="block text-[11px] font-black text-slate-600 mb-1">إجمالي الاستخدام</label>
                          <input type="number" min="1" value={editUsageLimit} onChange={e => setEditUsageLimit(e.target.value)} placeholder="مفتوح" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold" />
                       </div>
                       <div>
                          <label className="block text-[11px] font-black text-slate-600 mb-1">لكل مستخدم</label>
                          <input type="number" min="1" value={editPerUserLimit} onChange={e => setEditPerUserLimit(e.target.value)} placeholder="1" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold" />
                       </div>
                    </div>

                    {/* Active toggle */}
                    <div className="bg-slate-50 flex items-center justify-between p-3.5 rounded-xl border border-slate-200/50">
                       <label htmlFor="editActiveCheck" className="font-black text-xs text-slate-700 cursor-pointer">جاهز ومفعل حالياً بالمنصة</label>
                       <input 
                         type="checkbox"
                         id="editActiveCheck"
                         checked={editIsActive}
                         onChange={e => setEditIsActive(e.target.checked)}
                         className="w-4 h-4 accent-slate-900 cursor-pointer"
                       />
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 pt-2">
                       <button 
                          type="button"
                          onClick={() => setEditingCoupon(null)}
                          className="flex-1 py-3 text-slate-600 hover:bg-slate-100 font-bold text-xs rounded-xl border border-slate-200 transition-all cursor-pointer text-center"
                       >
                          إلغاء
                       </button>
                       <button 
                          type="submit"
                          disabled={editLoading}
                          className="flex-1 py-3 bg-slate-900 hover:bg-slate-950 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                       >
                          {editLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <span>تحديث التغييرات</span>}
                       </button>
                    </div>
                 </form>
              </motion.div>
           </div>
         )}
       </AnimatePresence>
       </Portal>

    </div>
  );
};
