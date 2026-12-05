import React, { useState, useEffect } from 'react';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { ShoppingBag, X, ArrowRight, Minus, Plus, Trash2, ArrowLeft, GraduationCap, Package, Sparkles, AlertCircle, ShieldAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@client/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { getProductPricing, formatPrice } from '@client/utils/priceUtils';
import { lmsService } from '@client/services/lmsService';
import { SeoHead } from '@client/components/SeoHead';

export const Cart: React.FC = () => {
  const { cart, products, removeFromCart, updateCartQty, clearCart, settings } = useStore();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [courseBlockedError, setCourseBlockedError] = useState<{
    message: string;
    blockedCourses: Array<{ courseId: string; courseTitle: string; reason: string; code?: string }>;
  } | null>(null);

  const cartDetails = cart.map(item => {
    if (item.itemType === 'COURSE' || item.courseId) {
      return {
        id: item.courseId || item.productId,
        name: item.courseDetails?.title || 'دورة تدريبية',
        image: item.courseDetails?.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=600&auto=format&fit=crop',
        currentPrice: item.courseDetails?.price || 0,
        quantity: item.quantity || 1,
        stock: 999,
        itemType: 'COURSE' as const
      };
    }
    const product = products.find(p => p.id === item.productId);
    if (!product) return null;
    const pricing = getProductPricing(product, user);
    return { ...product, quantity: item.quantity, currentPrice: pricing.currentPrice, itemType: 'PRODUCT' as const };
  }).filter(Boolean) as (any)[];

  const courseIdsInCart = cartDetails
    .filter(i => i.itemType === 'COURSE')
    .map(i => i.id);

  useEffect(() => {
    if (courseIdsInCart.length === 0) {
      setCourseBlockedError(null);
      return;
    }

    let isMounted = true;
    lmsService.checkCourseEligibility(courseIdsInCart, user?.email).then(res => {
      if (isMounted) {
        if (!res.eligible) {
          setCourseBlockedError({
            message: res.message || "تنبيه أمني: تعذر إكمال الشراء بسبب وجود اشتراك فعال أو طلب معلق.",
            blockedCourses: res.blockedCourses || []
          });
        } else {
          setCourseBlockedError(null);
        }
      }
    }).catch(err => {
      console.error("Cart eligibility check error:", err);
    });

    return () => { isMounted = false; };
  }, [courseIdsInCart.sort().join(','), user?.email]);

  const productsTotal = cartDetails.filter(i => i.itemType === 'PRODUCT').reduce((acc, item) => acc + (item.currentPrice * item.quantity), 0);
  const coursesTotal = cartDetails.filter(i => i.itemType === 'COURSE').reduce((acc, item) => acc + (item.currentPrice * item.quantity), 0);
  const subTotal = productsTotal + coursesTotal;

  if (cart.length === 0) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center relative z-10 px-4 py-20" dir="rtl">
        <SeoHead title="سلة المشتريات فارغة" robots="noindex, nofollow" />
        <div className="max-w-md w-full text-center bg-[#141414] border border-[#262626] rounded-3xl p-8 sm:p-10 shadow-2xl relative overflow-hidden">
          <div className="w-24 h-24 bg-[#181818] rounded-3xl flex items-center justify-center mx-auto mb-6 border border-[#282828] shadow-inner text-[#fbd700]">
            <ShoppingBag className="w-12 h-12 text-[#fbd700]" />
          </div>
          <h1 className="text-3xl font-black text-white mb-3 tracking-tight">سلة المشتريات فارغة</h1>
          <p className="text-slate-400 mb-8 font-medium text-sm">ابدأ بالتسوق لإضافة المنتجات أو المساقات التدريبية إلى السلة.</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/shop" className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-2xl transition-all shadow-[0_0_20px_rgba(251,215,0,0.2)]">
               تصفح المتجر <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </Link>
            <Link to="/courses" className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#181818] hover:bg-[#222] border border-[#333] text-white font-bold rounded-2xl transition-all">
               تصفح الدورات <GraduationCap className="w-4 h-4 text-[#fbd700]" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-slate-100 font-sans pb-24 dir-rtl relative overflow-hidden">
      {/* Background Ambient Effects */}
      <div className="absolute inset-0 tech-grid-pattern opacity-15 pointer-events-none z-0" />
      <div className="absolute top-1/4 -right-40 w-96 h-96 bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/3 -left-40 w-96 h-96 bg-purple-600/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 relative z-10">
        <SeoHead title="سلة المشتريات" robots="noindex, nofollow" />

        <div className="flex items-center gap-4 mb-8">
          <div className="w-14 h-14 bg-[#141414] border border-[#262626] rounded-2xl flex items-center justify-center shadow-lg">
             <ShoppingBag className="w-7 h-7 text-[#fbd700]" />
          </div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">مراجعة سلة المشتريات</h1>
            <p className="text-xs sm:text-sm text-slate-400 font-medium mt-1">تتضمن عناصر السلة منتجات وخدمات رقمية ودورات تدريبية</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-5">
            {courseBlockedError && (
              <div className="p-5 bg-rose-950/40 border border-rose-500/40 rounded-3xl shadow-lg text-rose-200 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-rose-900/60 rounded-2xl text-rose-400 border border-rose-500/30 shrink-0">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-base text-rose-100">تنبيه: اشتراك مسبق</h3>
                    <p className="text-xs font-semibold text-rose-300">{courseBlockedError.message}</p>
                  </div>
                </div>
                
                <div className="space-y-2 pt-2 border-t border-rose-500/30">
                  {courseBlockedError.blockedCourses.map(b => (
                    <div key={b.courseId} className="flex flex-col sm:flex-row sm:items-center justify-between bg-[#141414] p-3.5 rounded-2xl border border-rose-500/30 text-xs gap-3">
                      <span className="font-bold text-slate-200">{b.reason}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => removeFromCart(b.courseId)}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl transition-all shadow-xs cursor-pointer"
                        >
                          إزالة الدورة من السلة
                        </button>
                        <Link
                          to={`/courses/${b.courseId}`}
                          className="px-3 py-1.5 bg-[#1e1e1e] hover:bg-[#282828] text-slate-300 font-bold rounded-xl transition-all border border-[#333]"
                        >
                          انتقال للدورة
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <AnimatePresence>
              {cartDetails.map(item => (
                <motion.div 
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  key={item.id} 
                  className={cn(
                    "bg-[#141414] border p-5 rounded-3xl shadow-xl flex flex-col md:flex-row gap-5 transition-all relative overflow-hidden",
                    item.itemType === 'COURSE' 
                      ? "border-purple-900/40 bg-gradient-to-r from-purple-950/20 via-[#141414] to-[#141414] hover:border-purple-600/60"
                      : item.stock === 0 ? "border-rose-900/40 bg-rose-950/20" : "border-[#262626] hover:border-[#fbd700]/40 hover:shadow-2xl"
                  )}
                >
                   <div className="w-24 h-24 shrink-0 bg-[#181818] border border-[#282828] rounded-2xl p-2 relative flex items-center justify-center">
                     <img src={item.image} alt={item.name} className="w-full h-full object-contain rounded-xl" />
                     {item.itemType === 'COURSE' ? (
                       <div className="absolute -top-2 -right-2 bg-[#fbd700] text-black p-1 rounded-full shadow-sm border border-black/30">
                         <GraduationCap className="w-3.5 h-3.5" />
                       </div>
                     ) : item.stock === 0 ? (
                       <div className="absolute -top-3 -right-3 bg-rose-600 text-white text-[10px] font-black px-2 py-1 rounded-full shadow-sm border border-rose-700">نفد</div>
                     ) : null}
                   </div>

                   <div className="grow flex flex-col justify-center">
                      <div className="mb-2">
                        {item.itemType === 'COURSE' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-950/60 text-purple-300 border border-purple-500/40 mb-2">
                            <GraduationCap className="w-3.5 h-3.5 text-purple-400" />
                            <span>مساق تدريبي (وصول رقمي فوري)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#1a1a1a] text-[#fbd700] border border-[#fbd700]/30 mb-2">
                            <Package className="w-3.5 h-3.5 text-[#fbd700]" />
                            <span>منتج متجر رقمي/مادي</span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg sm:text-xl font-black text-white mb-2 leading-tight">
                        <Link 
                          to={item.itemType === 'COURSE' ? `/courses/${item.id}` : `/product/${item.id}`} 
                          className="hover:text-[#fbd700] transition-colors"
                        >
                          {item.name}
                        </Link>
                      </h3>
                      <div className="flex flex-wrap items-center gap-4 text-sm font-bold">
                         <span className="text-[#fbd700] font-mono text-xl font-black">{formatPrice(item.currentPrice)}</span>
                         {item.itemType === 'COURSE' ? (
                           <span className="text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2.5 py-0.5 rounded-lg text-xs font-semibold">
                             تفعيل مباشر بالحساب
                           </span>
                         ) : item.stock > 0 ? (
                           <span className="text-slate-400 bg-[#181818] border border-[#282828] px-2.5 py-0.5 rounded-lg text-xs">متوفر: {item.stock}</span>
                         ) : null}
                      </div>
                   </div>

                   <div className="flex flex-row md:flex-col items-center justify-between md:justify-center gap-4 shrink-0">
                      {item.itemType === 'COURSE' ? (
                        <div className="px-3 py-2 bg-[#181818] rounded-xl border border-[#282828] text-xs font-bold text-slate-300 text-center">
                          اشتراك شخصي (1)
                        </div>
                      ) : (
                        <div className="flex items-center bg-[#181818] rounded-xl border border-[#282828] overflow-hidden">
                           <button 
                             onClick={() => updateCartQty(item.id, item.quantity - 1)}
                             className="w-9 h-9 flex items-center justify-center bg-[#181818] hover:bg-[#252525] hover:text-white transition-colors text-slate-400 disabled:opacity-30 cursor-pointer"
                             disabled={item.quantity <= 1}
                           ><Minus className="w-3.5 h-3.5"/></button>
                           <span className="w-10 text-center font-black text-white font-mono text-sm">{item.quantity}</span>
                           <button 
                             onClick={() => updateCartQty(item.id, item.quantity + 1)}
                             className="w-9 h-9 flex items-center justify-center bg-[#181818] hover:bg-[#252525] hover:text-white transition-colors text-slate-400 disabled:opacity-30 cursor-pointer"
                             disabled={item.quantity >= item.stock}
                           ><Plus className="w-3.5 h-3.5"/></button>
                        </div>
                      )}

                      <button 
                        onClick={() => removeFromCart(item.id)}
                        className="text-slate-400 hover:text-rose-400 w-10 h-10 flex items-center justify-center rounded-xl bg-[#181818] border border-[#282828] hover:bg-rose-950/40 hover:border-rose-500/40 transition-all cursor-pointer"
                        title="إزالة من السلة"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                   </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Summary Details */}
          <div className="lg:col-span-4 bg-[#141414] border border-[#262626] rounded-3xl p-6 sm:p-8 shadow-xl sticky top-24 space-y-6">
            <h2 className="text-xl font-black text-white tracking-tight border-b border-[#262626] pb-4">إجمالي السلة</h2>
            <div className="space-y-3.5 text-sm font-bold border-b border-[#262626] pb-6">
              {productsTotal > 0 && (
                <div className="flex justify-between text-slate-300">
                  <span className="flex items-center gap-2"><Package className="w-4 h-4 text-[#fbd700]"/> مجموع المنتجات</span>
                  <span className="text-white font-mono font-black">{formatPrice(productsTotal)}</span>
                </div>
              )}
              {coursesTotal > 0 && (
                <div className="flex justify-between text-slate-300">
                  <span className="flex items-center gap-2"><GraduationCap className="w-4 h-4 text-purple-400"/> مجموع الدورات</span>
                  <span className="text-white font-mono font-black">{formatPrice(coursesTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-400 pt-3 border-t border-[#222] text-sm">
                <span>المجموع الفرعي</span>
                <span className="text-white font-mono font-black">{formatPrice(subTotal)}</span>
              </div>
            </div>
            
            <div>
               <div className="flex justify-between items-end">
                 <span className="text-slate-400 font-bold">الإجمالي المتوقع</span>
                 <span className="text-3xl font-black text-[#fbd700] font-mono">{formatPrice(subTotal)}</span>
               </div>
               <p className="text-xs text-slate-400 font-medium mt-3 text-right bg-[#181818] p-3.5 rounded-2xl border border-[#282828] leading-relaxed">
                 الضرائب، خصومات أكواد الكوبونات، ورسوم الشحن للمنتجات سيتم حسابها في خطوة الدفع القادمة.
               </p>
            </div>

            <button 
               onClick={() => navigate('/checkout')}
               disabled={cartDetails.some(c => c.stock === 0) || settings?.pauseOrders || Boolean(courseBlockedError)}
               className="w-full py-4.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-2xl flex items-center justify-center gap-3 text-base transition-all active:scale-95 disabled:bg-[#202020] disabled:text-slate-500 disabled:opacity-50 shadow-[0_0_25px_rgba(251,215,0,0.25)] cursor-pointer"
            >
               المتابعة للدفع الآمن <ArrowLeft className="w-5 h-5" />
            </button>
            
            {cartDetails.some(c => c.stock === 0) && (
               <p className="text-center text-xs font-bold text-rose-400 bg-rose-950/40 p-2.5 rounded-xl border border-rose-500/40">
                  يرجى إزالة المنتجات التي نفدت من المخزون للمتابعة.
               </p>
            )}

          </div>

        </div>
      </div>
    </div>
  );
};
