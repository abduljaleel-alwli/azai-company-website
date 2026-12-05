
import React, { useState } from 'react';
import useSWR from 'swr';
import { Link } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { fetchApi } from '@client/services/api';
import { OrderStatus, OrderStatusMapping } from '@shared/types';
import { formatPrice } from '@client/utils/priceUtils';
import { ShoppingBag, ArrowRight, X, Clock, Truck, CheckCircle, MapPin, PackageOpen, ChevronRight, ChevronLeft, CreditCard, Receipt, Calendar, Hash, ShieldCheck, Map, Banknote, GraduationCap, PlayCircle, Package, Sparkles, ExternalLink } from 'lucide-react';
import { SeoHead } from '@client/components/SeoHead';

export const MyOrders: React.FC = () => {
  const { user } = useAuth();
  const [orderFilter, setOrderFilter] = useState<'ALL' | 'PENDING' | 'PROCESSING' | 'DELIVERING' | 'COMPLETED'>('ALL');
  const [itemTypeFilter, setItemTypeFilter] = useState<'ALL' | 'PRODUCTS' | 'COURSES' | 'MIXED'>('ALL');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const [msg, setMsg] = useState({ text: '', type: '' });

  const fetcher = async (url: string) => fetchApi(url);
  const { data: responseData, mutate: mutateOrders, isLoading } = useSWR(
    user ? `/client/orders/my?page=${page}&limit=5&status=${orderFilter}` : null,
    fetcher,
    { 
      keepPreviousData: true,
      revalidateOnFocus: false, // Prevent duplicate request on tab switch
      revalidateIfStale: false, // Strict Request Optimization
      dedupingInterval: 15000 // 15s deduplication window to completely eliminate double fetches
    }
  );

  const orders = responseData?.orders || [];
  const pagination = responseData?.pagination || { total: 0, page: 1, limit: 5, totalPages: 1 };

  const displayedOrders = orders.filter((order: any) => {
    const courseCount = order.items?.filter((i: any) => i.itemType === 'COURSE' || i.courseId || i.course).length || 0;
    const productCount = order.items?.filter((i: any) => i.itemType !== 'COURSE' && !i.courseId && !i.course).length || 0;

    if (itemTypeFilter === 'PRODUCTS') return courseCount === 0;
    if (itemTypeFilter === 'COURSES') return productCount === 0 && courseCount > 0;
    if (itemTypeFilter === 'MIXED') return courseCount > 0 && productCount > 0;
    return true;
  });
  
  const handleFilterChange = (f: 'ALL' | 'PENDING' | 'PROCESSING' | 'DELIVERING' | 'COMPLETED') => {
      setOrderFilter(f);
      setPage(1); // Reset page on filter change
  };

  const handleCancelOrder = async (orderId: string) => {
    setConfirmCancel(null);
    try {
      const response = await fetchApi(`/client/orders/${orderId}/cancel`, {
        method: 'PUT'
      });
      setSelectedOrder(response);
      if (responseData) {
        mutateOrders({
          ...responseData,
          orders: responseData.orders.map((o: any) => o.id === orderId ? response : o)
        }, false);
      }
      setMsg({ text: 'تم إلغاء الطلب بنجاح', type: 'success' });
      setTimeout(() => setMsg({ text: '', type: '' }), 3000);
    } catch (err) {
      setMsg({ text: 'حدث خطأ أثناء إلغاء الطلب.', type: 'error' });
      setTimeout(() => setMsg({ text: '', type: '' }), 3000);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center space-y-4 py-20 text-neutral-100" dir="rtl">
        <div className="w-12 h-12 border-4 border-[#fbd700] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-neutral-400 font-bold text-sm">جاري تحميل سجل الطلبات...</p>
      </div>
    );
  }

  if (selectedOrder) {
    return (
      <div className="max-w-7xl mx-auto space-y-8 text-neutral-100 font-sans" dir="rtl">
        <SeoHead
          title={`تفاصيل الطلب #${selectedOrder.orderNumber || selectedOrder.id.substring(selectedOrder.id.length - 6).toUpperCase()}`}
          robots="noindex, nofollow"
        />
        <div className="flex items-center justify-between mb-8">
            <div className="flex flex-col gap-2">
               <h1 className="text-3xl font-black text-white">الطلب {selectedOrder.orderNumber ? `#${selectedOrder.orderNumber}` : `#${selectedOrder.id.substring(selectedOrder.id.length - 6).toUpperCase()}`}</h1>
               <div className="flex items-center gap-4 text-sm font-bold text-neutral-400">
                  <span className="flex items-center gap-1"><Calendar className="w-4 h-4 text-[#fbd700]"/> {new Date(selectedOrder.createdAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  <span className="flex items-center gap-1"><Clock className="w-4 h-4 text-neutral-500"/> {new Date(selectedOrder.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
               </div>
            </div>
            <button 
              onClick={() => setSelectedOrder(null)}
              className="bg-[#141414] border border-neutral-700 shadow-sm flex items-center px-6 py-3 rounded-2xl text-sm font-bold text-neutral-200 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 ml-2 rtl:rotate-180"/> عودة للقائمة
            </button>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="space-y-6">
                 <div className="bg-[#141414] rounded-3xl p-8 shadow-xl border border-neutral-800 text-center relative overflow-hidden">
                     <div className="font-bold text-neutral-400 mb-8 flex justify-end text-sm">تتبع الحالة - Smart Tracking</div>
                     
                     {selectedOrder.status === OrderStatus.CANCELLED ? (
                        <div className="bg-rose-950/40 border border-rose-800/60 p-6 rounded-2xl flex flex-col items-center justify-center gap-3">
                           <div className="bg-rose-900/30 w-16 h-16 rounded-full flex items-center justify-center mb-2">
                               <X className="text-rose-400 w-8 h-8"/>
                           </div>
                           <span className="font-black text-xl text-rose-400">تم الإلغاء</span>
                           <span className="text-neutral-400 text-sm font-bold">تم إلغاء هذا الطلب ولا يمكن استعادته</span>
                        </div>
                     ) : (
                        <div className="relative pt-6 pb-2">
                            <div className="absolute top-10 right-0 left-0 h-1 bg-neutral-800 rounded-full z-0 mx-6 sm:mx-10"></div>
                            
                            <div className={`absolute top-10 right-0 h-1 bg-[#fbd700] rounded-full z-0 transition-all duration-700 mx-6 sm:mx-10 ${
                                selectedOrder.status === OrderStatus.PENDING ? 'w-[0%]' :
                                selectedOrder.status === OrderStatus.PROCESSING ? 'w-[33%]' :
                                (selectedOrder.status === OrderStatus.DELIVERING || selectedOrder.status === OrderStatus.SHIPPED) ? 'w-[66%]' :
                                selectedOrder.status === OrderStatus.COMPLETED ? 'w-[100%]' : 
                                'w-[0%]'
                            }`}></div>

                            <div className="relative z-10 flex justify-between items-start">
                                <div className="flex flex-col items-center gap-3 relative w-1/4">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 border-4 border-[#141414] ${
                                        [OrderStatus.PENDING, OrderStatus.PROCESSING, OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'bg-[#fbd700]' : 'bg-neutral-800'
                                    }`}>
                                        <Clock className={`w-4 h-4 ${[OrderStatus.PENDING, OrderStatus.PROCESSING, OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'text-black' : 'text-neutral-500'}`} />
                                    </div>
                                    <div className={`text-[10px] sm:text-xs font-black text-center ${[OrderStatus.PENDING, OrderStatus.PROCESSING, OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'text-[#fbd700]' : 'text-neutral-500'}`}>بانتظار الدفع</div>
                                </div>

                                <div className="flex flex-col items-center gap-3 relative w-1/4">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 border-4 border-[#141414] ${
                                        [OrderStatus.PROCESSING, OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'bg-[#fbd700]' : 'bg-neutral-800'
                                    }`}>
                                        <PackageOpen className={`w-4 h-4 ${[OrderStatus.PROCESSING, OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'text-black' : 'text-neutral-500'}`} />
                                    </div>
                                    <div className={`text-[10px] sm:text-xs font-black text-center ${[OrderStatus.PROCESSING, OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'text-[#fbd700]' : 'text-neutral-500'}`}>قيد التنفيذ</div>
                                </div>

                                <div className="flex flex-col items-center gap-3 relative w-1/4">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 border-4 border-[#141414] ${
                                        [OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'bg-[#fbd700]' : 'bg-neutral-800'
                                    }`}>
                                        <Truck className={`w-4 h-4 ${[OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'text-black' : 'text-neutral-500'}`} />
                                    </div>
                                    <div className={`text-[10px] sm:text-xs font-black text-center ${[OrderStatus.DELIVERING, OrderStatus.SHIPPED, OrderStatus.COMPLETED].includes(selectedOrder.status) ? 'text-[#fbd700]' : 'text-neutral-500'}`}>جاري التوصيل</div>
                                </div>

                                <div className="flex flex-col items-center gap-3 relative w-1/4">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 border-4 border-[#141414] ${
                                        selectedOrder.status === OrderStatus.COMPLETED ? 'bg-[#fbd700]' : 'bg-neutral-800'
                                    }`}>
                                        <CheckCircle className={`w-4 h-4 ${selectedOrder.status === OrderStatus.COMPLETED ? 'text-black' : 'text-neutral-500'}`} />
                                    </div>
                                    <div className={`text-[10px] sm:text-xs font-black text-center ${selectedOrder.status === OrderStatus.COMPLETED ? 'text-[#fbd700]' : 'text-neutral-500'}`}>مكتمل</div>
                                </div>
                            </div>
                        </div>
                     )}

                     <div className="mt-8 pt-6 border-t border-neutral-800">
                         {selectedOrder.status === OrderStatus.PENDING ? (
                             confirmCancel === selectedOrder.id ? (
                                 <div className="flex flex-col gap-3">
                                     <div className="text-neutral-300 text-sm font-bold mb-2">هل أنت متأكد من الإلغاء؟</div>
                                     <div className="flex gap-3">
                                         <button 
                                            onClick={() => handleCancelOrder(selectedOrder.id)}
                                            className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black py-4 rounded-xl transition-all flex items-center justify-center cursor-pointer"
                                         >
                                            نعم، إلغاء
                                         </button>
                                         <button 
                                            onClick={() => setConfirmCancel(null)}
                                            className="flex-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-black py-4 rounded-xl transition-all flex items-center justify-center cursor-pointer"
                                         >
                                            تراجع
                                         </button>
                                     </div>
                                 </div>
                             ) : (
                                 <button 
                                    onClick={() => setConfirmCancel(selectedOrder.id)}
                                    className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                                 >
                                    <X className="w-5 h-5"/> إلغاء الطلب
                                 </button>
                             )
                         ) : selectedOrder.status === OrderStatus.CANCELLED ? (
                             <div className="text-neutral-400 text-sm font-bold bg-[#0e0e0e] py-3 rounded-xl border border-neutral-800">هذا الطلب ملغى</div>
                         ) : (
                             <div className="w-full">
                                <button disabled className="w-full bg-neutral-800/60 text-neutral-500 font-black py-4 rounded-xl cursor-not-allowed flex items-center justify-center gap-2">
                                    <X className="w-5 h-5 opacity-50"/> إلغاء الطلب
                                </button>
                                <p className="text-[#fbd700]/80 text-xs mt-3 font-bold">لا يمكن الإلغاء الشحنة قيد التوصيل أو مكتملة</p>
                             </div>
                         )}
                     </div>
                 </div>
                 
                 <div className="bg-[#141414] rounded-3xl p-8 shadow-xl border border-neutral-800 text-right">
                     <h3 className="font-black text-white mb-6 flex items-center justify-end gap-2 text-lg">ملخص التكلفة والدفع <Receipt className="w-5 h-5 text-[#fbd700]"/></h3>
                     
                     <div className="space-y-4">
                         <div className="flex justify-between items-center text-sm pb-4 border-b border-neutral-800">
                             <span className="text-neutral-200 font-bold">{selectedOrder.paymentGateway || 'غير محدد'}</span>
                             <span className="text-neutral-400 font-bold">طريقة الدفع</span>
                         </div>
                         <div className="flex justify-between items-center text-sm pb-4 border-b border-neutral-800">
                             <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${selectedOrder.paymentStatus === 'COMPLETED' ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60' : selectedOrder.paymentStatus === 'REFUNDED' ? 'bg-rose-950/60 text-rose-400 border border-rose-800/60' : 'bg-amber-950/60 text-amber-400 border border-amber-800/60'}`}>
                                 {selectedOrder.paymentStatus === 'COMPLETED' ? 'مكتمل' : selectedOrder.paymentStatus === 'REFUNDED' ? 'مسترجع' : 'معلق'}
                             </span>
                             <span className="text-neutral-400 font-bold">حالة الدفع</span>
                         </div>

                         <div className="flex justify-between items-center text-sm pt-2">
                             <span className="text-neutral-200 font-bold font-mono">{formatPrice(selectedOrder.subtotal || 0)}</span>
                             <span className="text-neutral-400 font-bold mb-1">المجموع الفرعي</span>
                         </div>
                         {(selectedOrder.discountAmount > 0) && (
                             <div className="flex justify-between items-center text-sm">
                                 <span className="text-rose-400 font-bold font-mono">- {formatPrice(selectedOrder.discountAmount || 0)}</span>
                                 <span className="text-neutral-400 font-bold mb-1">الخصم</span>
                             </div>
                         )}
                         <div className="flex justify-between items-center text-sm">
                             <span className={selectedOrder.historicalShippingFee === 0 ? "text-emerald-400 font-bold" : "text-neutral-200 font-bold font-mono"}>
                                 {selectedOrder.historicalShippingFee === 0 ? 'مجانًا' : formatPrice(selectedOrder.historicalShippingFee || 0)}
                             </span>
                             <span className="text-neutral-400 font-bold mb-1">رسوم التوصيل</span>
                         </div>
                         {(selectedOrder.historicalTax > 0) && (
                             <div className="flex justify-between items-center text-sm">
                                 <span className="text-neutral-200 font-bold font-mono">{formatPrice(selectedOrder.historicalTax || 0)}</span>
                                 <span className="text-neutral-400 font-bold mb-1">الضريبة</span>
                             </div>
                         )}
                     </div>

                     <div className="mt-8 pt-6 border-t border-neutral-800 flex justify-between items-center">
                         <span className="text-2xl font-black text-[#fbd700] font-mono">{formatPrice(selectedOrder.grandTotal || 0)}</span>
                         <span className="text-white font-black text-lg">الإجمالي</span>
                     </div>
                 </div>

                 <div className="bg-[#141414] rounded-3xl p-8 shadow-xl border border-neutral-800 text-right">
                     <h3 className="font-black text-white mb-6 flex items-center justify-end gap-2 text-lg">بيانات التوصيل <MapPin className="w-5 h-5 text-[#fbd700]"/></h3>
                     <div className="space-y-4">
                        <div className="flex flex-col text-right pb-4 border-b border-neutral-800">
                            <span className="text-neutral-400 text-xs font-bold mb-1">رقم الجوال</span>
                            <span className="text-neutral-200 font-bold font-mono" dir="ltr">{selectedOrder.phone || user?.phone || 'غير محدد'}</span>
                        </div>
                        <div className="flex flex-col text-right">
                            <span className="text-neutral-400 text-xs font-bold mb-1">المدينة - العنوان</span>
                            <span className="text-neutral-200 font-bold">{selectedOrder.city || user?.city || 'غير محدد'} - {selectedOrder.address || user?.address || 'غير محدد'}</span>
                        </div>
                     </div>
                 </div>
            </div>
            
            <div className="lg:col-span-2 bg-[#141414] rounded-3xl p-8 md:p-10 shadow-xl border border-neutral-800">
                <h2 className="font-black flex justify-end items-center gap-3 text-2xl mb-8 text-white">
                   عناصر الطلب (المنتجات والدورات) <PackageOpen className="text-[#fbd700] w-7 h-7"/>
                </h2>
                
                <div className="space-y-6">
                  {selectedOrder.items?.map((item: any) => {
                    const isCourse = item.itemType === 'COURSE' || !!item.courseId || !!item.course;
                    const title = item.historicalTitle || (isCourse ? (item.course?.title || 'دورة تدريبية') : (item.product?.name || 'منتج غير معروف'));
                    const image = isCourse ? (item.course?.thumbnailUrl || item.course?.thumbnail) : (item.product?.image);
                    const courseSlug = item.course?.slug || item.course?.id || item.courseId;

                    return (
                      <div key={item.id} className={`flex justify-between items-center border border-neutral-800 pb-6 p-4 rounded-2xl transition-all ${isCourse ? 'bg-[#0e0e0e] border-neutral-800' : 'bg-[#141414]'}`}>
                           <div className="text-left shrink-0 min-w-32">
                                <div className="font-black text-xl text-white mb-1">{formatPrice(item.historicalItemPrice)}</div>
                                <div className="text-xs font-bold text-neutral-400">السعر: {formatPrice(item.historicalItemPrice)}</div>
                           </div>
                           <div className="text-right flex items-center justify-end gap-6 flex-1 min-w-0">
                                <div className="min-w-0">
                                    <div className="mb-1.5 flex justify-end">
                                      {isCourse ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#fbd700]/15 text-[#fbd700] border border-[#fbd700]/30">
                                          <GraduationCap className="w-3.5 h-3.5 text-[#fbd700]" />
                                          <span>دورة تدريبية رقمية</span>
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-neutral-800 text-neutral-200 border border-neutral-700">
                                          <Package className="w-3.5 h-3.5 text-neutral-400" />
                                          <span>منتج متجر</span>
                                        </span>
                                      )}
                                    </div>

                                    <h3 className="font-black text-lg text-white mb-2 truncate">{title}</h3>
                                    
                                    {isCourse ? (
                                      <div className="space-y-2">
                                        <div className="bg-[#0e0e0e] text-[#fbd700] px-3 py-1 rounded-lg text-xs font-bold inline-block border border-neutral-800">
                                          وصول رقمي فوري مفعل بالحساب
                                        </div>
                                        {courseSlug && (
                                          <div>
                                            <Link
                                              to={`/courses/${courseSlug}`}
                                              className="inline-flex items-center gap-2 px-4 py-2 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-xl shadow-xs transition-all mt-1"
                                            >
                                              <PlayCircle className="w-4 h-4 text-black" />
                                              <span>الانتقال للدورة ومتابعة التعلم</span>
                                            </Link>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="bg-[#0e0e0e] text-neutral-300 px-4 py-1.5 rounded-full text-xs font-bold inline-block border border-neutral-800">
                                        الكمية: {item.quantity}
                                      </div>
                                    )}
                                </div>
                                <div className="w-24 h-24 bg-[#0e0e0e] rounded-2xl overflow-hidden border border-neutral-800 shrink-0 relative flex items-center justify-center p-1">
                                    {image ? (
                                      <img src={image} className="w-full h-full object-cover rounded-xl"/>
                                    ) : isCourse ? (
                                      <div className="w-full h-full flex items-center justify-center bg-[#0e0e0e] text-[#fbd700] rounded-xl">
                                        <GraduationCap className="w-10 h-10" />
                                      </div>
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-neutral-400"><PackageOpen/></div>
                                    )}
                                </div>
                           </div>
                      </div>
                    );
                  })}
                </div>
            </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 text-neutral-100 font-sans" dir="rtl">
      <SeoHead
        title="طلباتي وسجل المشتريات"
        robots="noindex, nofollow"
      />
      {msg.text && (
        <div className={`p-4 mb-6 rounded-2xl font-bold text-center transition-all ${msg.type === 'success' ? 'bg-[#fbd700]/15 text-[#fbd700] border border-[#fbd700]/30' : 'bg-rose-950/60 text-rose-400 border border-rose-800/60'}`}>
            {msg.text}
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 border-b border-neutral-800 pb-6">
          <div>
            <h1 className="text-3xl font-black text-white">سجل الطلبات</h1>
            <p className="text-neutral-400 text-sm mt-1 font-medium">استعرض وتتبع جميع طلباتك السابقة من المنتجات والدورات الرقمية</p>
          </div>

          {/* Quick Item Type Filter */}
          <div className="flex flex-wrap items-center gap-2 bg-[#141414] p-1.5 rounded-2xl border border-neutral-800">
            {[
              { id: 'ALL', label: 'جميع الطلبات', icon: ShoppingBag },
              { id: 'PRODUCTS', label: 'منتجات فقط', icon: Package },
              { id: 'COURSES', label: 'دورات فقط', icon: GraduationCap },
              { id: 'MIXED', label: 'مشترك (منتجات + دورات)', icon: Sparkles },
            ].map((t) => {
              const Icon = t.icon;
              const isActive = itemTypeFilter === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setItemTypeFilter(t.id as any)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#fbd700] text-black shadow-md'
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
      </div>
      
      {/* Order Status Filter */}
      <div className="flex flex-wrap gap-2 justify-start mb-8">
           {(['ALL', 'PENDING', 'PROCESSING', 'DELIVERING', 'COMPLETED'] as const).map(f => (
               <button 
                  key={f} 
                  onClick={() => handleFilterChange(f)}
                  className={`px-5 py-2 rounded-full font-bold text-xs transition-all cursor-pointer ${orderFilter === f ? 'bg-[#fbd700] text-black font-black shadow-sm' : 'bg-[#141414] text-neutral-400 border border-neutral-800 hover:text-white hover:bg-neutral-800'}`}
               >
                  {f === 'ALL' ? 'جميع الحالات' : OrderStatusMapping[f as OrderStatus] || f}
               </button>
           ))}
      </div>

      <div className="space-y-6">
          {displayedOrders.length === 0 ? (
              <div className="bg-[#141414] rounded-[30px] p-20 text-center border border-neutral-800 shadow-xl">
                 <div className="w-24 h-24 bg-[#0e0e0e] rounded-3xl mx-auto flex items-center justify-center mb-6 border border-neutral-800">
                    <ShoppingBag className="w-12 h-12 text-[#fbd700]" />
                 </div>
                 <h3 className="text-2xl font-black text-white mb-2">لا يوجد طلبات</h3>
                 <p className="text-neutral-400 font-bold max-w-sm mx-auto">لم تقم بإجراء أي طلبات ضمن هذا التصنيف المحدد.</p>
                 <a href="/shop" className="inline-block mt-8 bg-[#fbd700] hover:bg-[#e5c400] text-black px-10 py-4 rounded-2xl font-black transition-all shadow-lg">تصفح المتجر والدورات</a>
              </div>
          ) : (
              displayedOrders.map((order: any) => {
                const courseCount = order.items?.filter((i: any) => i.itemType === 'COURSE' || i.courseId || i.course).length || 0;
                const productCount = order.items?.filter((i: any) => i.itemType !== 'COURSE' && !i.courseId && !i.course).length || 0;
                const isMixed = courseCount > 0 && productCount > 0;
                const isOnlyCourse = courseCount > 0 && productCount === 0;

                return (
                  <div key={order.id} className="bg-[#141414] rounded-[24px] p-6 border border-neutral-800 flex flex-col xl:flex-row justify-between items-center gap-6 hover:border-[#fbd700]/50 hover:shadow-2xl transition-all cursor-pointer group" onClick={() => setSelectedOrder(order)}>
                       <div className="flex items-start gap-4 text-right w-full xl:w-auto">
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border group-hover:scale-105 transition-all ${
                              isMixed
                                ? 'bg-[#0e0e0e] border-[#fbd700]/40 text-[#fbd700]'
                                : isOnlyCourse
                                ? 'bg-[#0e0e0e] border-[#fbd700]/40 text-[#fbd700]'
                                : 'bg-[#0e0e0e] border-neutral-800 text-neutral-300'
                            }`}>
                                {isMixed ? (
                                  <Sparkles className="w-7 h-7 text-[#fbd700]" />
                                ) : isOnlyCourse ? (
                                  <GraduationCap className="w-7 h-7 text-[#fbd700]" />
                                ) : (
                                  <ShoppingBag className="w-6 h-6 text-neutral-300"/>
                                )}
                            </div>
                            <div>
                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                  <h3 className="font-black text-lg text-white group-hover:text-[#fbd700] transition-colors">الطلب {order.orderNumber ? `#${order.orderNumber}` : `#${order.id.slice(-6).toUpperCase()}`}</h3>
                                  
                                  {isMixed ? (
                                    <span className="px-3 py-0.5 rounded-full text-[11px] font-black bg-[#fbd700]/15 text-[#fbd700] border border-[#fbd700]/30 flex items-center gap-1 shadow-xs">
                                      <Sparkles className="w-3.5 h-3.5 text-[#fbd700]" />
                                      <span>طلب مشترك (منتجات + دورات)</span>
                                    </span>
                                  ) : isOnlyCourse ? (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#0e0e0e] text-[#fbd700] border border-[#fbd700]/40 flex items-center gap-1">
                                      <GraduationCap className="w-3 h-3 text-[#fbd700]" />
                                      <span>دورة تعليمية رقمية</span>
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-neutral-800 text-neutral-300 border border-neutral-700 flex items-center gap-1">
                                      <Package className="w-3 h-3 text-neutral-400" />
                                      <span>منتجات متجر</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-neutral-400">
                                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3 text-[#fbd700]"/> {new Date(order.createdAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                                    
                                    {isMixed ? (
                                      <span className="flex items-center gap-1 text-[#fbd700] font-extrabold">
                                        <Sparkles className="w-3.5 h-3.5 text-[#fbd700]"/> 
                                        {courseCount} دورة + {productCount} منتج
                                      </span>
                                    ) : isOnlyCourse ? (
                                      <span className="flex items-center gap-1 text-[#fbd700] font-extrabold">
                                        <GraduationCap className="w-3.5 h-3.5 text-[#fbd700]"/> 
                                        {courseCount} دورة تدريبية
                                      </span>
                                    ) : (
                                      <span className="flex items-center gap-1"><PackageOpen className="w-3 h-3"/> {order.items?.length || 0} منتجات</span>
                                    )}

                                    <span className="flex items-center gap-1"><Banknote className="w-3 h-3"/> {order.paymentGateway || 'دفع إلكتروني'}</span>
                                </div>
                            </div>
                       </div>
                     
                     <div className="flex flex-wrap xl:flex-nowrap items-center justify-end w-full xl:w-auto gap-4 lg:gap-8">
                          <div className="text-left w-full sm:w-auto flex flex-col items-end sm:items-start shrink-0">
                              <div className="font-black text-2xl text-white group-hover:text-[#fbd700] transition-colors font-mono mb-1">{formatPrice(order.grandTotal ?? 0)}</div>
                              <span className={`text-[10px] uppercase tracking-wider font-black px-2 py-0.5 rounded-md ${order.paymentStatus === 'COMPLETED' ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60' : order.paymentStatus === 'REFUNDED' ? 'bg-rose-950/60 text-rose-400 border border-rose-800/60' : 'bg-amber-950/60 text-amber-400 border border-amber-800/60'}`}>
                                  {order.paymentStatus === 'COMPLETED' ? 'تم الدفع' : order.paymentStatus === 'REFUNDED' ? 'مسترجع' : 'غير مدفوع'}
                              </span>
                          </div>
                          
                          <div className="w-full sm:w-auto flex justify-end shrink-0">
                              <span className={`px-5 py-2.5 rounded-xl text-xs font-black w-32 text-center border shadow-sm ${
                                  order.status === 'COMPLETED' ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60' :
                                  order.status === 'PENDING' ? 'bg-[#fbd700]/15 text-[#fbd700] border-[#fbd700]/30' :
                                  order.status === 'PROCESSING' ? 'bg-blue-950/60 text-blue-400 border-blue-800/60' :
                                  order.status === 'CANCELLED' ? 'bg-rose-950/60 text-rose-400 border-rose-800/60' :
                                  'bg-neutral-800 text-neutral-300 border-neutral-700'
                              }`}>
                                  {OrderStatusMapping[order.status as OrderStatus] || order.status}
                              </span>
                          </div>
                          <div className="hidden sm:flex w-10 h-10 bg-[#0e0e0e] border border-neutral-800 rounded-xl flex items-center justify-center text-neutral-400 group-hover:bg-[#fbd700] group-hover:text-black group-hover:border-[#fbd700] transition-all shrink-0">
                              <ArrowRight className="w-5 h-5 rtl:rotate-180"/>
                          </div>
                     </div>
                </div>
              );
            })
          )}
      </div>
      
      {pagination.totalPages > 1 && (
        <div className="flex justify-center items-center gap-4 mt-10">
           <button 
             disabled={page === 1}
             onClick={() => setPage(p => Math.max(1, p - 1))}
             className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#141414] border border-neutral-800 text-neutral-400 hover:text-white hover:border-[#fbd700] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
           >
              <ChevronRight className="w-5 h-5" />
           </button>
           <span className="text-neutral-300 font-bold text-sm bg-[#141414] px-4 py-2 rounded-xl border border-neutral-800">
             صفحة {pagination.page} من {pagination.totalPages}
           </span>
           <button 
             disabled={page === pagination.totalPages}
             onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
             className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#141414] border border-neutral-800 text-neutral-400 hover:text-white hover:border-[#fbd700] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
           >
              <ChevronLeft className="w-5 h-5" />
           </button>
        </div>
      )}
    </div>
  );
};
