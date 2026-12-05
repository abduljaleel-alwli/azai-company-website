import React, { useState, useEffect, useMemo, useCallback } from 'react';
import useSWR from 'swr';
import { adminService } from '@client/services/adminService';
import { useUi } from '@client/context/UiContext';
import { cn } from '@client/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { OrderStatus, PaymentStatus, OrderStatusMapping } from '@shared/types';
import { formatPrice } from '@client/utils/priceUtils';
import { Portal } from '@client/components/Portal';
import { 
  X, Search, ChevronRight, ChevronLeft, MapPin, User, PackageOpen, 
  CheckSquare, Square, History, ShoppingBag, Wallet, Clock, 
  Tag, RefreshCw, Filter, Boxes, Eye, ArrowUpRight, Shield, Sparkles, 
  CheckCircle2, AlertTriangle, GraduationCap, ExternalLink, Lock, Unlock,
  ShieldCheck, XCircle, BookOpen
} from 'lucide-react';

export const Orders: React.FC = () => {
  const { confirm, toast } = useUi();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [itemTypeFilter, setItemTypeFilter] = useState('ALL'); // ALL, COURSE, PRODUCT, HYBRID
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  const [syncingCourseId, setSyncingCourseId] = useState<string | null>(null);
  
  const [bulkAction, setBulkAction] = useState<{ status?: string, paymentStatus?: string }>({});

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== debouncedSearch) {
        setDebouncedSearch(search);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  // SWR data fetching
  const { data: resData, error, mutate, isLoading: loading } = useSWR(
    ['adminOrders', page, debouncedSearch, statusFilter, paymentFilter, itemTypeFilter],
    () => adminService.getOrders({
      page, 
      limit: 20, 
      search: debouncedSearch, 
      status: statusFilter, 
      paymentStatus: paymentFilter,
      itemType: itemTypeFilter
    }),
    {
      keepPreviousData: true,
      revalidateOnFocus: false,
      dedupingInterval: 15000
    }
  );

  const orders = resData?.data || [];
  const meta = resData?.meta || { page: 1, limit: 20, totalPages: 1 };

  useEffect(() => {
    setPage(1);
    setSelectedOrderIds(new Set());
  }, [debouncedSearch, statusFilter, paymentFilter, itemTypeFilter]);

  useEffect(() => {
    if (selectedOrder && resData?.data) {
      const updatedSelected = resData.data.find((o: any) => o.id === selectedOrder.id);
      if (updatedSelected) setSelectedOrder(updatedSelected);
    }
  }, [resData, selectedOrder]);

  const updateOrderStatus = async (id: string, version: number, status?: string, paymentStatus?: string) => {
    try {
      await adminService.updateOrderStatus(id, { status, paymentStatus, version, reason: 'تم التحديث من لوحة التحكم' });
      mutate();
      toast("تم تحديث حالة الطلب ومزامنة اشتراكات LMS بنجاح", "success");
    } catch (e: any) {
      toast(e.message || "فشل في تحديث حالة الطلب", 'error');
    }
  };

  const handleLmsSync = async (orderId: string, courseId: string | undefined, action: 'enroll' | 'revoke') => {
    try {
      setSyncingCourseId(courseId || 'ALL');
      await adminService.syncOrderLmsAccess(orderId, { action, courseId });
      await mutate();
      toast(
        action === 'enroll' 
          ? "تم تفعيل اشتراك الدورة بنجاح في نظام LMS" 
          : "تم إلغاء وترخيص اشتراك الدورة بنجاح في نظام LMS", 
        "success"
      );
    } catch (e: any) {
      toast(e.message || "فشل في مزامنة اشتراك الدورة مع LMS", "error");
    } finally {
      setSyncingCourseId(null);
    }
  };

  const executeBulkUpdate = async () => {
    if (selectedOrderIds.size === 0) return;
    if (!bulkAction.status && !bulkAction.paymentStatus) return;
    
    if (await confirm(`هل أنت متأكد من تحديث ${selectedOrderIds.size} طلب ومزامنة التغييرات مع LMS؟`)) {
       try {
         await adminService.bulkUpdateOrders({ orderIds: Array.from(selectedOrderIds), status: bulkAction.status, paymentStatus: bulkAction.paymentStatus });
         setSelectedOrderIds(new Set());
         setBulkAction({});
         mutate();
         toast("تم تحديث الطلبات المحددة ومزامنتها بنجاح", "success");
       } catch (e) {
         console.error(e);
         toast("خطأ في تحديث الطلبات", 'error');
       }
    }
  };

  const toggleSelection = (id: string) => {
    const newSet = new Set(selectedOrderIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedOrderIds(newSet);
  };

  const toggleAll = () => {
    if (selectedOrderIds.size === orders.length && orders.length > 0) setSelectedOrderIds(new Set());
    else setSelectedOrderIds(new Set(orders.map((o: any) => o.id)));
  };

  const getStatusBadgeStyles = (status: string) => {
    switch (status) {
      case OrderStatus.COMPLETED: 
        return "bg-emerald-50 text-emerald-700 border border-emerald-200/50";
      case OrderStatus.PROCESSING:
        return "bg-violet-50 text-violet-700 border border-violet-200/50";
      case OrderStatus.DELIVERING: 
        return "bg-blue-50 text-blue-700 border border-blue-200/50";
      case OrderStatus.SHIPPED: 
        return "bg-indigo-50 text-indigo-700 border border-indigo-200/50";
      case OrderStatus.CANCELLED: 
        return "bg-rose-50 text-rose-700 border border-rose-200/50";
      default:
        return "bg-amber-50 text-amber-700 border border-amber-200/50";
    }
  };

  const getPaymentBadgeStyles = (status: string) => {
    switch (status) {
      case PaymentStatus.COMPLETED: 
        return "bg-emerald-50 text-emerald-700 border border-emerald-200/50";
      case PaymentStatus.FAILED: 
        return "bg-rose-50 text-rose-700 border border-rose-200/50";
      case PaymentStatus.REFUNDED: 
        return "bg-slate-50 text-slate-700 border border-slate-200/50";
      default:
        return "bg-amber-50 text-amber-700 border border-amber-200/50";
    }
  };

  const translateStatus = (status: string) => {
    return OrderStatusMapping[status as OrderStatus] || status;
  };

  const translatePaymentStatus = (status: string) => {
    switch (status) {
      case PaymentStatus.COMPLETED: return "مدفوع";
      case PaymentStatus.FAILED: return "فاشل";
      case PaymentStatus.REFUNDED: return "مسترجع";
      default: return "قيد الانتظار";
    }
  };

  const renderDomainBadge = (order: any) => {
    if (order.hasLmsCourses && order.hasStoreProducts) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-50 text-purple-700 border border-purple-200/60 shadow-xs">
          <Sparkles className="w-3 h-3 text-purple-600" />
          هجين (متجر + LMS)
        </span>
      );
    }
    if (order.hasLmsCourses) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200/60 shadow-xs">
          <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
          دورات LMS
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/60 shadow-xs">
        <ShoppingBag className="w-3 h-3 text-emerald-600" />
        منتجات المتجر
      </span>
    );
  };

  const statsSummary = useMemo(() => {
    let totalCount = orders.length;
    let revenueSum = 0;
    let completedCount = 0;
    let pendingCount = 0;
    let lmsOrdersCount = 0;

    orders.forEach((o: any) => {
      revenueSum += (o.grandTotal || 0);
      if (o.status === OrderStatus.COMPLETED) completedCount++;
      if (o.status === OrderStatus.PENDING) pendingCount++;
      if (o.hasLmsCourses) lmsOrdersCount++;
    });

    return { totalCount, revenueSum, completedCount, pendingCount, lmsOrdersCount };
  }, [orders]);

  return (
    <div className="space-y-6 pb-16 text-slate-800 font-sans">
      
      {/* Dynamic Metric Overview Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/50 shadow-sm flex items-center justify-between group transition-all hover:shadow-md hover:border-emerald-200">
          <div>
            <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">إجمالي الطلبات بالصفحة</p>
            <p className="text-2xl font-black text-slate-800">{statsSummary.totalCount} <span className="text-xs text-slate-400 font-bold">طلب</span></p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
            <ShoppingBag className="w-5 h-5 animate-pulse" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/50 shadow-sm flex items-center justify-between group transition-all hover:shadow-md hover:border-indigo-200">
          <div>
            <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">طلبات المنصة التعليمية (LMS)</p>
            <p className="text-2xl font-black text-indigo-700">{statsSummary.lmsOrdersCount} <span className="text-xs text-slate-400 font-bold">طلب دورات</span></p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-100 transition-colors">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/50 shadow-sm flex items-center justify-between group transition-all hover:shadow-md hover:border-emerald-200">
          <div>
            <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">طلبات مكتملة ومفعلة</p>
            <p className="text-2xl font-black text-emerald-600">{statsSummary.completedCount} <span className="text-xs text-slate-400 font-bold">طلب</span></p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2rem] border border-slate-200/50 shadow-sm flex items-center justify-between group transition-all hover:shadow-md hover:border-emerald-200">
          <div>
            <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">القيمة الإجمالية المعروضة</p>
            <p className="text-2xl font-black text-slate-800">{formatPrice(statsSummary.revenueSum)}</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters Shelf & Search Engine */}
      <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-sm space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-center">
          
          {/* Dynamic Interactive Search Field */}
          <div className="relative lg:col-span-1">
             <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pb-0.5" />
             <input 
               type="text" 
               placeholder="بحث برقم الطلب، اسم العميل، الهاتف، أو اسم الدورة..." 
               className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-3 pr-11 pl-4 font-bold text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 hover:border-slate-350 transition-all placeholder:text-slate-400"
               value={search} 
               onChange={e => setSearch(e.target.value)} 
             />
          </div>

          {/* Quick Filter Selection Panels */}
          <div className="flex flex-wrap items-center gap-3 lg:col-span-3 lg:justify-end w-full">
            
            {/* LMS / Store Domain Filter */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <GraduationCap className="w-3.5 h-3.5 text-indigo-500" /> مجاز الطلب:
              </span>
              <select 
                value={itemTypeFilter} 
                onChange={e => setItemTypeFilter(e.target.value)} 
                className="bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-800 rounded-xl px-3 py-2.5 text-xs font-black outline-none cursor-pointer transition-all focus:border-indigo-500/50 w-full sm:w-auto min-w-[140px]"
              >
                <option value="ALL">كل المبيعات (متجر + LMS)</option>
                <option value="COURSE">الدورات التدريبية (LMS فقط)</option>
                <option value="PRODUCT">منتجات المتجر فقط</option>
                <option value="HYBRID">طلبات هجينة (متجر + دورات)</option>
              </select>
            </div>

            {/* Logistic Status Filter */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Boxes className="w-3.5 h-3.5 text-emerald-500" /> حالة الطلب:
              </span>
              <select 
                value={statusFilter} 
                onChange={e => setStatusFilter(e.target.value)} 
                className="bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-800 rounded-xl px-3 py-2.5 text-xs font-black outline-none cursor-pointer transition-all focus:border-emerald-500/50 w-full sm:w-auto min-w-[130px]"
              >
                <option value="ALL">كل الحالات اللوجستية</option>
                {Object.values(OrderStatus).map(s => <option key={s} value={s}>{translateStatus(s)}</option>)}
              </select>
            </div>

            {/* Payment Status Filter */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Wallet className="w-3.5 h-3.5 text-blue-500" /> التحصيل:
              </span>
              <select 
                value={paymentFilter} 
                onChange={e => setPaymentFilter(e.target.value)} 
                className="bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-800 rounded-xl px-3 py-2.5 text-xs font-black outline-none cursor-pointer transition-all focus:border-emerald-500/50 w-full sm:w-auto min-w-[120px]"
              >
                <option value="ALL">كل حالات التحصيل</option>
                {Object.values(PaymentStatus).map(s => <option key={s} value={s}>{translatePaymentStatus(s)}</option>)}
              </select>
            </div>

          </div>
        </div>

        {/* Bulk Management Shelf */}
        <AnimatePresence>
          {selectedOrderIds.size > 0 && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }} 
              animate={{ height: 'auto', opacity: 1 }} 
              exit={{ height: 0, opacity: 0 }} 
              className="bg-emerald-50/20 rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 border border-emerald-100/80 overflow-hidden shadow-xs"
            >
               <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xs shadow-sm">
                    {selectedOrderIds.size}
                  </div>
                  <div>
                    <p className="text-xs font-black text-slate-800">طلب محدد للتحديث الجماعي</p>
                    <p className="text-[10px] text-slate-500 font-bold">سيتم مزامنة حالة الوصول لدورات LMS تلقائياً عند تغيير الحالة</p>
                  </div>
               </div>
               
               <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto sm:justify-end">
                  <select 
                    value={bulkAction.status || ''} 
                    onChange={e => setBulkAction(prev => ({...prev, status: e.target.value}))} 
                    className="bg-white border border-slate-200 text-slate-800 rounded-xl px-3 py-2.5 text-xs font-black outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                     <option value="">تعديل الحالة لـ...</option>
                     {Object.values(OrderStatus).map(s => <option key={s} value={s}>{translateStatus(s)}</option>)}
                  </select>
                  
                  <select 
                    value={bulkAction.paymentStatus || ''} 
                    onChange={e => setBulkAction(prev => ({...prev, paymentStatus: e.target.value}))} 
                    className="bg-white border border-slate-200 text-slate-800 rounded-xl px-3 py-2.5 text-xs font-black outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                     <option value="">تعديل الدفع لـ...</option>
                     {Object.values(PaymentStatus).map(s => <option key={s} value={s}>{translatePaymentStatus(s)}</option>)}
                  </select>
                  
                  <button 
                    onClick={executeBulkUpdate} 
                    className="bg-slate-900 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-md select-none text-center"
                  >
                     تطبيق وتزامن
                  </button>
               </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Grid View of Data */}
      <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] border border-slate-200/50 shadow-[0_12px_30px_rgba(0,0,0,0.01)] overflow-hidden">
        
        {loading && orders.length === 0 ? (
          <div className="py-24 text-center">
            <div className="inline-block w-8 h-8 border-3 border-emerald-200 border-t-emerald-500 rounded-full animate-spin"></div>
            <p className="text-slate-400 text-xs font-bold mt-4">جاري جلب الفواتير وحصد البيانات...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-24 text-center">
            <div className="w-14 h-14 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
              <PackageOpen className="w-6 h-6" />
            </div>
            <p className="text-slate-650 font-black text-sm">لا تتوفر فواتير مبيعات للمطابقة</p>
            <p className="text-slate-400 text-xs font-bold mt-1">يرجى تعديل مصطلحات البحث أو الفلاتر النشطة</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-right whitespace-nowrap relative">
                <thead className="bg-[#f8fafc] text-slate-400 text-[10px] font-black uppercase tracking-widest border-b border-slate-200/60 sticky top-0 z-10">
                  <tr>
                    <th className="px-6 py-5 w-12 text-center">
                      <button 
                        onClick={toggleAll} 
                        className="text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer p-1"
                      >
                         {selectedOrderIds.size === orders.length && orders.length > 0 ? (
                           <CheckSquare className="w-5 h-5 text-emerald-600" />
                         ) : (
                           <Square className="w-5 h-5 text-slate-300" />
                         )}
                      </button>
                    </th>
                    <th className="px-6 py-5">رقم وهوية الطلب</th>
                    <th className="px-6 py-5">نظام المبيعات</th>
                    <th className="px-6 py-5">صاحب الطلب / العميل</th>
                    <th className="px-6 py-5">تاريخ الإيداع</th>
                    <th className="px-6 py-5">إجمالي قيمة الفاتورة</th>
                    <th className="px-6 py-5">الوضع اللوجستي</th>
                    <th className="px-6 py-5">حالة التحصيل</th>
                    <th className="px-6 py-5 w-24">الخيارات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order, idx) => {
                    const isSelected = selectedOrderIds.has(order.id);
                    return (
                      <motion.tr 
                        key={order.id} 
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.4) }}
                        className={cn(
                          "hover:bg-slate-50/70 transition-colors cursor-pointer group", 
                          isSelected && "bg-emerald-50/15 hover:bg-emerald-50/25"
                        )} 
                        onClick={(e) => { 
                          if ((e.target as any).closest('button') || (e.target as any).closest('.checkbox-btn')) return; 
                          setSelectedOrder(order); 
                        }}
                      >
                        <td className="px-6 py-5 text-center">
                          <button 
                            onClick={(e) => { e.stopPropagation(); toggleSelection(order.id); }} 
                            className="checkbox-btn text-slate-300 hover:text-emerald-600 transition-colors cursor-pointer p-1"
                          >
                             {isSelected ? (
                               <CheckSquare className="w-5 h-5 text-emerald-600" />
                             ) : (
                               <Square className="w-5 h-5 text-slate-200 group-hover:text-slate-400" />
                             )}
                          </button>
                        </td>
                        <td className="px-6 py-5">
                           <div className="flex items-center gap-2">
                             <p className="font-sans font-black text-xs text-slate-800 bg-slate-100 group-hover:bg-emerald-50/50 group-hover:text-emerald-700 px-2 py-1 rounded-md transition-colors" dir="ltr">
                               {order.orderNumber || `#${order.id.slice(-6).toUpperCase()}`}
                             </p>
                           </div>
                           <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold tracking-tight">معرف: {order.id.slice(-8)}</p>
                        </td>
                        <td className="px-6 py-5">
                           {renderDomainBadge(order)}
                        </td>
                        <td className="px-6 py-5">
                           <div className="flex items-center gap-3">
                             <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden shadow-xs ring-2 ring-emerald-500/10">
                               {order.user?.avatar ? (
                                 <img src={order.user.avatar} alt={order.user?.name || 'مستخدم'} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                               ) : (
                                 <div className="w-full h-full bg-gradient-to-tr from-slate-800 to-slate-700 text-emerald-400 flex items-center justify-center text-xs font-black">
                                   {order.user?.name ? order.user.name.charAt(0).toUpperCase() : <User className="w-4 h-4 text-slate-300" />}
                                 </div>
                               )}
                             </div>
                             <div>
                               <p className="font-bold text-xs text-slate-800 leading-none">{order.user?.name || 'مستخدم عام / زائر'}</p>
                               <p className="text-[10px] font-sans font-bold text-slate-400 mt-1.5" dir="ltr">{order.phone || order.user?.phone || 'بلا رقم اتصال'}</p>
                             </div>
                           </div>
                        </td>
                        <td className="px-6 py-5">
                           <p className="text-xs font-black text-slate-700">{new Date(order.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}</p>
                           <p className="text-[10px] text-slate-400 font-bold mt-1" dir="ltr">{new Date(order.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</p>
                        </td>
                        <td className="px-6 py-5">
                           <p className="font-sans font-black text-xs text-slate-800 flex items-center gap-0.5">
                             <span>{formatPrice(order.grandTotal)}</span>
                           </p>
                           <span className="inline-block px-1.5 py-0.5 bg-slate-50 text-slate-400 text-[9px] font-black rounded-md border border-slate-200/40 uppercase mt-1">
                             {order.paymentGateway === 'PAYPAL' ? 'باي بال' : order.paymentGateway}
                           </span>
                        </td>
                        <td className="px-6 py-5">
                           <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase", getStatusBadgeStyles(order.status))}>
                             {translateStatus(order.status)}
                           </span>
                        </td>
                        <td className="px-6 py-5">
                           <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase", getPaymentBadgeStyles(order.paymentStatus))}>
                             {translatePaymentStatus(order.paymentStatus)}
                           </span>
                        </td>
                        <td className="px-6 py-5 text-left">
                           <button 
                             onClick={(e) => { e.stopPropagation(); setSelectedOrder(order); }} 
                             className="bg-slate-50 hover:bg-slate-100 text-slate-650 hover:text-slate-950 border border-slate-200/50 hover:border-slate-350 p-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                           >
                             <Eye className="w-3.5 h-3.5 text-indigo-600" />
                             التفاصيل
                           </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="block lg:hidden divide-y divide-slate-100">
              <div className="bg-[#f8fafc]/50 p-4 flex items-center justify-between text-xs font-bold border-b border-slate-200/60 sticky top-0 z-10">
                <button
                  onClick={toggleAll}
                  className="flex items-center gap-2 text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer p-2 -m-2"
                >
                  {selectedOrderIds.size === orders.length && orders.length > 0 ? (
                    <CheckSquare className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-300" />
                  )}
                  <span className="font-black">تحديد الكل</span>
                </button>
                <div className="text-slate-400 font-extrabold text-[10px]">سجل الطلبات والفواتير</div>
              </div>
              <div className="divide-y divide-slate-100">
                {orders.map((order, idx) => {
                  const isSelected = selectedOrderIds.has(order.id);
                  return (
                    <div 
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className={cn(
                        "p-4 space-y-4 hover:bg-slate-50/50 transition-colors cursor-pointer relative",
                        isSelected && "bg-emerald-50/10 hover:bg-emerald-50/15"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                             onClick={(e) => { e.stopPropagation(); toggleSelection(order.id); }}
                             className="text-slate-300 hover:text-emerald-600 transition-colors cursor-pointer p-2 -m-2"
                          >
                             {isSelected ? (
                               <CheckSquare className="w-5 h-5 text-emerald-600" />
                             ) : (
                               <Square className="w-4.5 h-4.5 text-slate-200" />
                             )}
                          </button>
                          <span className="font-sans font-black text-xs text-slate-850 bg-slate-100 px-2.5 py-0.5 rounded-md" dir="ltr">
                            {order.orderNumber || `#${order.id.slice(-6).toUpperCase()}`}
                          </span>
                          {renderDomainBadge(order)}
                        </div>
                        <span className="text-[10px] text-slate-400 font-bold" dir="ltr">
                          {new Date(order.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden shadow-xs ring-2 ring-emerald-500/10">
                            {order.user?.avatar ? (
                              <img src={order.user.avatar} alt={order.user?.name || 'مستخدم'} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-tr from-slate-800 to-slate-700 text-emerald-400 flex items-center justify-center text-xs font-black">
                                {order.user?.name ? order.user.name.charAt(0).toUpperCase() : <User className="w-3.5 h-3.5 text-slate-300" />}
                              </div>
                            )}
                          </div>
                          <div className="space-y-1 min-w-0">
                            <p className="font-black text-xs text-slate-800 leading-none truncate">{order.user?.name || 'مستخدم عام / زائر'}</p>
                            <p className="text-[10px] font-sans font-bold text-slate-400 leading-none" dir="ltr">
                              {order.phone || order.user?.phone || 'بلا رقم اتصال'}
                            </p>
                          </div>
                        </div>
                        <div className="text-left space-y-1 shrink-0">
                          <p className="font-sans font-black text-xs text-emerald-700">{formatPrice(order.grandTotal)}</p>
                          <span className="inline-block px-1 bg-slate-100 text-slate-400 text-[8px] font-extrabold rounded uppercase leading-none py-0.5">
                            {order.paymentGateway === 'PAYPAL' ? 'باي بال' : order.paymentGateway}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100/60">
                        <div className="flex flex-wrap gap-1.5">
                          <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-black tracking-wider uppercase", getStatusBadgeStyles(order.status))}>
                            {translateStatus(order.status)}
                          </span>
                          <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-black tracking-wider uppercase", getPaymentBadgeStyles(order.paymentStatus))}>
                            {translatePaymentStatus(order.paymentStatus)}
                          </span>
                        </div>
                        <button 
                          onClick={(e) => { e.stopPropagation(); setSelectedOrder(order); }} 
                          className="bg-slate-50 hover:bg-slate-100 text-slate-650 hover:text-slate-900 border border-slate-200/50 p-2 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                          التفاصيل
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Pagination Suite */}
        <div className="p-5 border-t border-slate-150 bg-[#f8fafc]/50 flex flex-col sm:flex-row items-center justify-between gap-4">
           <div className="text-xs font-black text-slate-400 text-center sm:text-right">
             صفحة <strong className="text-slate-700">{meta.page}</strong> من <strong className="text-slate-700">{meta.totalPages}</strong> <span className="mx-1.5">•</span> حصر إجمالي <strong className="text-slate-700">{meta.total}</strong> سجل مبيعات
           </div>
           
           <div className="flex items-center justify-center gap-2">
             <button 
               disabled={meta.page <= 1} 
               onClick={() => setPage(meta.page - 1)} 
               className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
             >
                <ChevronRight className="w-4 h-4" />
             </button>
             <button 
               disabled={meta.page >= meta.totalPages} 
               onClick={() => setPage(meta.page + 1)} 
               className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
             >
                <ChevronLeft className="w-4 h-4" />
             </button>
           </div>
        </div>
      </div>

      {/* Side Detail Drawer View with LMS Integration */}
      <Portal>
        <AnimatePresence>
          {selectedOrder && (
             <>
               {/* Back Backdrop */}
               <motion.div 
                 initial={{ opacity: 0 }} 
                 animate={{ opacity: 1 }} 
                 exit={{ opacity: 0 }} 
                 onClick={() => setSelectedOrder(null)} 
                 className="fixed inset-0 bg-slate-900/35 backdrop-blur-sm z-[99998]" 
               />
               
               {/* Drawer Container */}
               <motion.div 
                  initial={{ x: '-100%' }} 
                  animate={{ x: 0 }} 
                  exit={{ x: '-100%' }} 
                  transition={{ type: 'spring', damping: 28, stiffness: 220 }} 
                  className="fixed top-0 left-0 h-full w-full max-w-full sm:max-w-xl md:max-w-2xl bg-white shadow-2xl z-[99999] flex flex-col overflow-hidden border-r border-slate-200/50"
               >
                {/* Header detail */}
                <div className="px-5 md:px-8 py-4 md:py-6 border-b border-slate-200/60 flex items-center justify-between bg-slate-50/80">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 border border-indigo-100 shrink-0">
                      {selectedOrder.hasLmsCourses ? <GraduationCap className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-sans font-black text-sm md:text-md text-slate-800" dir="ltr">
                          {selectedOrder.orderNumber || `#${selectedOrder.id.slice(-6).toUpperCase()}`}
                        </h3>
                        {renderDomainBadge(selectedOrder)}
                      </div>
                      <p className="text-[10px] font-bold text-slate-400 mt-1 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {new Date(selectedOrder.createdAt).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                      </p>
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => setSelectedOrder(null)} 
                    className="p-2.5 bg-white hover:bg-white border border-slate-200 text-slate-500 hover:text-slate-800 rounded-xl transition-all cursor-pointer shadow-sm"
                  >
                    <X className="w-4 h-4"/>
                  </button>
                </div>

                {/* Scroller body */}
                <div className="flex-grow overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6 bg-slate-50/20 custom-scrollbar">
                   
                   {/* State Actions Cabinet */}
                   <div className="bg-white p-4 md:p-6 rounded-2xl md:rounded-[1.5rem] border border-slate-200/50 shadow-sm space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-emerald-500" />
                          <h4 className="text-xs font-black text-slate-800">تحديث وتتبع حالة الطلب</h4>
                        </div>
                        {selectedOrder.hasLmsCourses && (
                          <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">
                            تحديث الحالة يزامن صلحيات LMS تلقائياً
                          </span>
                        )}
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <div>
                            <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-wide">الوضع التشغيلي واللوجستي</label>
                            <select 
                               value={selectedOrder.status} 
                               onChange={e => updateOrderStatus(selectedOrder.id, selectedOrder.version, e.target.value, undefined)}
                               disabled={selectedOrder.status === OrderStatus.COMPLETED || selectedOrder.status === OrderStatus.CANCELLED}
                               className="w-full bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-800 rounded-xl px-4 py-3 text-xs font-bold outline-none cursor-pointer transition-colors focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                               {Object.values(OrderStatus).map(s => <option key={s} value={s}>{translateStatus(s)} ({s})</option>)}
                            </select>
                         </div>
                         <div>
                            <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-wide">حالة سداد الفواتير</label>
                            <select 
                               value={selectedOrder.paymentStatus} 
                               onChange={e => updateOrderStatus(selectedOrder.id, selectedOrder.version, undefined, e.target.value)}
                               disabled={selectedOrder.paymentGateway !== 'COD'}
                               className="w-full bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-800 rounded-xl px-4 py-3 text-xs font-bold outline-none cursor-pointer transition-colors focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                               {Object.values(PaymentStatus).map(s => <option key={s} value={s}>{translatePaymentStatus(s)} ({s})</option>)}
                            </select>
                         </div>
                      </div>
                      
                      {(selectedOrder.status === OrderStatus.COMPLETED || selectedOrder.status === OrderStatus.CANCELLED || selectedOrder.paymentGateway !== 'COD') && (
                        <div className="p-3 bg-slate-50 rounded-xl text-[10px] font-bold text-slate-500 border border-slate-200/50 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{selectedOrder.paymentGateway !== 'COD' ? 'هذا الطلب مدفوع عبر بوابة إلكترونية. يتم تحديث حالته تلقائياً وتفعيل تراخيص LMS عبر الويب هوك.' : 'الطلب في حالة نهائية مغلقة من الخلفية حرصاً على اتساق السجلات المالية والتعليمية.'}</span>
                        </div>
                      )}
                   </div>

                   {/* Customer metadata cards */}
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Client profiles */}
                      <div className="bg-white p-4 md:p-6 rounded-2xl md:rounded-[1.5rem] border border-slate-200/50 shadow-sm flex flex-col justify-between">
                         <div>
                           <div className="flex items-center gap-2 mb-4 text-slate-800 border-b border-slate-100 pb-3">
                             <User className="w-4 h-4 text-slate-400" />
                             <h4 className="font-black text-xs">حساب العميل المقيد</h4>
                           </div>
                           <div className="flex items-center gap-3 mb-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <div className="w-11 h-11 rounded-full bg-slate-200 border border-slate-300/60 flex items-center justify-center shrink-0 overflow-hidden shadow-xs ring-2 ring-emerald-500/20">
                                {selectedOrder.user?.avatar ? (
                                  <img src={selectedOrder.user.avatar} alt={selectedOrder.user?.name || 'العميل'} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-tr from-slate-900 to-slate-700 text-emerald-400 flex items-center justify-center text-sm font-black">
                                    {selectedOrder.user?.name ? selectedOrder.user.name.charAt(0).toUpperCase() : <User className="w-5 h-5 text-slate-300" />}
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                 <p className="font-black text-xs text-slate-850 truncate">{selectedOrder.user?.name || "مستخدم زائر (بلا حساب)"}</p>
                                 <p className="text-[10px] font-bold text-slate-400 truncate mt-0.5" dir="ltr">{selectedOrder.user?.email || "لا يتوفر بريد إلكتروني"}</p>
                              </div>
                           </div>
                           <div className="space-y-3.5">
                              <div>
                                 <p className="text-[10px] text-slate-400 font-bold leading-none mb-1">الاسم الكامل</p>
                                 <p className="font-black text-xs text-slate-850">{selectedOrder.user?.name || "مستخدم زائر (بلا حساب)"}</p>
                              </div>
                              <div>
                                 <p className="text-[10px] text-slate-400 font-bold leading-none mb-1">البريد الإلكتروني</p>
                                 <p className="font-bold text-xs text-slate-700 text-right truncate max-w-full" dir="ltr">{selectedOrder.user?.email || "لا يتوفر بريد إلكتروني"}</p>
                              </div>
                           </div>
                         </div>
                      </div>
                      
                      {/* Address logistics */}
                      <div className="bg-white p-4 md:p-6 rounded-2xl md:rounded-[1.5rem] border border-slate-200/50 shadow-sm flex flex-col justify-between">
                         <div>
                           <div className="flex items-center gap-2 mb-4 text-slate-800 border-b border-slate-100 pb-3">
                             <MapPin className="w-4 h-4 text-emerald-500" />
                             <h4 className="font-black text-xs">الخدمات اللوجستية والتوصيل</h4>
                           </div>
                           <div className="space-y-3.5">
                              <div>
                                 <p className="text-[10px] text-slate-400 font-bold leading-none mb-1">رقم الهاتف</p>
                                 <p className="font-sans font-black text-xs text-slate-850" dir="ltr">{selectedOrder.phone || selectedOrder.user?.phone || 'لا توجد بيانات تفصيلية'}</p>
                              </div>
                              <div>
                                 <p className="text-[10px] text-slate-400 font-bold leading-none mb-1">جهة جغرافية (المدينة)</p>
                                 <p className="font-black text-xs text-slate-800">{selectedOrder.city || 'غير محددة'}</p>
                              </div>
                              <div>
                                 <p className="text-[10px] text-slate-400 font-bold leading-none mb-1">تفاصيل العنوان</p>
                                 <p className="font-bold text-[11px] text-slate-600 whitespace-pre-wrap leading-relaxed break-words">{selectedOrder.address || 'لا تتوفر تفاصيل إضافية للعنوان'}</p>
                              </div>
                           </div>
                         </div>
                      </div>
                   </div>

                   {/* Cart breakdown: Products & LMS Courses with direct entitlement triggers */}
                   <div className="bg-white p-4 md:p-6 rounded-2xl md:rounded-[1.5rem] border border-slate-200/50 shadow-sm space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                        <div className="flex items-center gap-2 text-slate-800">
                          {selectedOrder.hasLmsCourses ? <GraduationCap className="w-4 h-4 text-indigo-600" /> : <PackageOpen className="w-4 h-4 text-slate-400" />}
                          <h4 className="font-black text-xs">عناصر الطلب والدورات التدريبية</h4>
                        </div>
                        {selectedOrder.hasLmsCourses && selectedOrder.user && (
                          <button
                            onClick={() => handleLmsSync(selectedOrder.id, undefined, 'enroll')}
                            disabled={syncingCourseId === 'ALL'}
                            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60 text-[10px] font-black px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className={cn("w-3 h-3", syncingCourseId === 'ALL' && "animate-spin")} />
                            مزامنة الوصول لكافة دورات LMS
                          </button>
                        )}
                      </div>
                      
                      <div className="space-y-4">
                         {selectedOrder.items?.map((item: any) => {
                           const isCourse = item.itemType === 'COURSE' || Boolean(item.courseId);
                           const courseObj = item.course;
                           const productObj = item.product;
                           const enrollment = item.enrollment;

                           return (
                             <div key={item.id} className={cn("p-4 rounded-2xl border transition-colors space-y-3", isCourse ? "bg-indigo-50/20 border-indigo-100" : "bg-[#f8fafc] border-slate-100")}>
                               
                               <div className="flex gap-4 items-center">
                                 {/* Item Avatar / Thumbnail */}
                                 <div className="w-14 h-14 bg-white rounded-xl border border-slate-200 flex items-center justify-center p-1.5 shrink-0 shadow-sm overflow-hidden">
                                    {isCourse ? (
                                      courseObj?.thumbnail ? (
                                        <img src={courseObj.thumbnail} alt={courseObj.title} className="w-full h-full object-cover rounded-lg" referrerPolicy="no-referrer" />
                                      ) : (
                                        <GraduationCap className="w-6 h-6 text-indigo-600" />
                                      )
                                    ) : productObj?.image ? (
                                      <img src={productObj.image} alt={productObj.name} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                                    ) : (
                                      <PackageOpen className="w-5 h-5 text-slate-300" />
                                    )}
                                 </div>
                                 
                                 {/* Title & Metadata */}
                                 <div className="flex-grow min-w-0">
                                    <div className="flex items-center gap-2">
                                      <h5 className="font-black text-slate-800 text-xs truncate">
                                        {isCourse ? (courseObj?.title || item.historicalTitle || 'دورة تعليمية محذوفة') : (productObj?.name || item.historicalTitle || 'منتج محذوف من الكتالوج')}
                                      </h5>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 mt-1">
                                      {isCourse ? (
                                        <span className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-150 text-indigo-700 text-[9px] px-2 py-0.5 rounded-md font-black">
                                          <BookOpen className="w-3 h-3" />
                                          دورة LMS {courseObj?.level ? `• ${courseObj.level}` : ''}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-150 text-emerald-700 text-[9px] px-2 py-0.5 rounded-md font-black">
                                          <ShoppingBag className="w-3 h-3" />
                                          منتج متجر
                                        </span>
                                      )}
                                      {item.isOffer && (
                                        <span className="inline-block bg-purple-50 border border-purple-150 text-purple-700 text-[9px] px-2 py-0.5 rounded-full font-black">عروض خاصة</span>
                                      )}
                                    </div>

                                    <div className="text-[10px] text-slate-400 font-bold mt-1.5 flex items-center gap-1.5">
                                      <span className="text-emerald-700 font-black px-1.5 py-0.5 bg-emerald-50 rounded" dir="ltr">
                                        {item.quantity} وحدة 
                                      </span>
                                      <span>×</span>
                                      <span>{formatPrice(item.historicalItemPrice || 0)}</span>
                                    </div>
                                 </div>
                                 
                                 <div className="font-sans font-black text-xs text-slate-800 shrink-0">
                                    {formatPrice(item.quantity * (item.historicalItemPrice || 0))}
                                 </div>
                               </div>

                               {/* If LMS Course Item -> Render LMS Entitlement Status Box & Controls */}
                               {isCourse && item.courseId && (
                                 <div className="mt-3 pt-3 border-t border-indigo-100/80 bg-white p-3 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                                   <div className="space-y-1">
                                     <div className="flex items-center gap-2">
                                       <span className="text-[10px] font-black text-slate-400">حالة اشتراك العميل بالدورة:</span>
                                       {enrollment ? (
                                         enrollment.status === 'ACTIVE' ? (
                                           <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black px-2 py-0.5 rounded-md">
                                             <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                             اشتراك نشط ومفعل
                                           </span>
                                         ) : enrollment.status === 'EXPIRED' ? (
                                           <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-black px-2 py-0.5 rounded-md">
                                             <AlertTriangle className="w-3 h-3 text-amber-600" />
                                             انتهت الصلاحية
                                           </span>
                                         ) : (
                                           <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black px-2 py-0.5 rounded-md">
                                             <XCircle className="w-3 h-3 text-rose-600" />
                                             اشتراك ملغي ({enrollment.status})
                                           </span>
                                         )
                                       ) : (
                                         <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-black px-2 py-0.5 rounded-md">
                                           غير مسجل بالدورة بعد
                                         </span>
                                       )}
                                     </div>

                                     {enrollment && (
                                       <p className="text-[10px] font-bold text-slate-400">
                                         {enrollment.isLifetime ? 'صلاحية وصول: مدى الحياة' : enrollment.expiresAt ? `تنتهي في: ${new Date(enrollment.expiresAt).toLocaleDateString('ar-EG')}` : 'وصول مفعل'}
                                       </p>
                                     )}
                                   </div>

                                   {/* LMS Action Buttons */}
                                   {selectedOrder.user ? (
                                     <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                                       {(!enrollment || enrollment.status !== 'ACTIVE') ? (
                                         <button
                                           onClick={() => handleLmsSync(selectedOrder.id, item.courseId, 'enroll')}
                                           disabled={syncingCourseId === item.courseId}
                                           className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50 shadow-xs"
                                         >
                                           <Unlock className="w-3 h-3" />
                                           تفعيل وصول الدورة
                                         </button>
                                       ) : (
                                         <button
                                           onClick={() => handleLmsSync(selectedOrder.id, item.courseId, 'revoke')}
                                           disabled={syncingCourseId === item.courseId}
                                           className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                         >
                                           <Lock className="w-3 h-3 text-rose-600" />
                                           سحب الوصول / إلغاء
                                         </button>
                                       )}
                                     </div>
                                   ) : (
                                     <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded border border-amber-100">
                                       يتطلب حساب مسجل لتفعيل LMS
                                     </span>
                                   )}
                                 </div>
                               )}

                             </div>
                           );
                         })}
                      </div>
                      
                      {/* Price summaries */}
                      <div className="mt-6 pt-4 border-t border-slate-100 space-y-2.5 text-xs font-bold text-slate-550">
                         {(() => {
                            const subTotal = selectedOrder.subtotal ?? (selectedOrder.items || []).reduce((acc: number, item: any) => acc + (item.quantity * item.historicalItemPrice), 0);
                            const sFee = selectedOrder.historicalShippingFee ?? 0;
                            const tax = selectedOrder.historicalTax ?? 0;
                            const totalCogs = selectedOrder.totalCogs ?? 0;
                            const disc = selectedOrder.discountAmount ?? 0;
                            const finalGrandTotal = selectedOrder.grandTotal ?? 0;
                            const couponCode = selectedOrder.couponCode;
                            
                            return (
                               <>
                                 <div className="flex justify-between">
                                   <span className="text-slate-400">التكلفة الفرعية (Subtotal):</span> 
                                   <span className="text-slate-700">{formatPrice(subTotal)}</span>
                                 </div>
                                 {totalCogs > 0 && (
                                   <div className="flex justify-between">
                                     <span className="text-slate-400">تكلفة البضاعة المباعة (COGS):</span> 
                                     <span className="text-slate-700">{formatPrice(totalCogs)}</span>
                                   </div>
                                 )}
                                 <div className="flex justify-between">
                                   <span className="text-slate-400">رسوم التوصيل والخدمات اللوجستية:</span> 
                                   <span className={sFee === 0 ? "text-emerald-600 font-black" : "text-slate-700"}>
                                     {sFee === 0 ? 'شحن مجاني / دورة إلكترونية' : formatPrice(sFee)}
                                   </span>
                                 </div>
                                 {disc > 0 && (
                                   <div className="flex justify-between text-rose-600">
                                     <span>خصم الكوبون {couponCode ? `[${couponCode}]` : ''}:</span> 
                                     <span className="font-black">- {formatPrice(disc)}</span>
                                   </div>
                                 )}
                                 {tax > 0 && (
                                   <div className="flex justify-between">
                                     <span className="text-slate-400">الضريبة المضافة المطبقة:</span> 
                                     <span className="text-slate-705">{formatPrice(tax)}</span>
                                   </div>
                                 )}
                                 <div className="flex justify-between items-center pt-4 border-t border-slate-200 mt-4 text-sm font-black text-slate-850">
                                    <span>القيمة الإجمالية النهائية:</span>
                                    <span className="text-emerald-600 text-lg">{formatPrice(finalGrandTotal)}</span>
                                 </div>
                               </>
                            );
                         })()}
                      </div>
                   </div>

                   {/* Audit Logs */}
                   <div className="bg-white p-4 md:p-6 rounded-2xl md:rounded-[1.5rem] border border-slate-200/50 shadow-sm">
                      <div className="flex items-center gap-2 mb-4 text-slate-800 border-b border-slate-100 pb-3">
                        <History className="w-4 h-4 text-slate-400" /> 
                        <h4 className="font-black text-xs">سجل التغييرات وتتبع حالة الفاتورة</h4>
                      </div>
                      
                      <div className="space-y-4 pr-3 border-r-2 border-slate-100 relative">
                         {selectedOrder.history?.length > 0 ? selectedOrder.history.map((h: any, idx: number) => (
                           <div key={h.id || idx} className="relative pb-2">
                               <div className="absolute w-2 h-2 bg-emerald-500 rounded-full -right-[17px] top-1.5 border-2 border-white ring-2 ring-emerald-100" />
                               <p className="text-[9px] font-bold text-slate-400 mb-1" dir="ltr">
                                 {new Date(h.createdAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}
                               </p>
                               <p className="text-xs font-bold text-slate-700 leading-relaxed">
                                 تم تعديل الحالة من <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] text-slate-500 line-through">{h.oldStatus}</span> إلى <span className="bg-emerald-50 text-emerald-700 font-black px-1.5 py-0.5 rounded text-[10px]">{h.newStatus}</span>
                               </p>
                               {h.reason && (
                                 <p className="text-[10px] text-slate-400 font-bold mt-1">السبب المسجل: {h.reason}</p>
                               )}
                           </div>
                         )) : (
                           <div className="py-4 text-center">
                             <p className="text-slate-400 text-xs font-bold">لم تسجل أي تعديلات يدويّة سابقة على هذا الطلب.</p>
                           </div>
                         )}
                      </div>
                   </div>

                </div>
             </motion.div>
           </>
        )}
      </AnimatePresence>
    </Portal>
    </div>
  );
};
