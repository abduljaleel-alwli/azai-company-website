import React from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { X, Trash2, ShoppingBag, ArrowLeft, GraduationCap, Package, Plus, Minus } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { cn } from '@client/lib/utils';
import { getProductPricing, formatPrice } from '@client/utils/priceUtils';

export const CartDrawer: React.FC<{ isOpen: boolean, onClose: () => void }> = ({ isOpen, onClose }) => {
  const { cart, products, removeFromCart, updateCartQty, settings } = useStore();
  const { user } = useAuth();
  const navigate = useNavigate();

  const cartDetails = cart.map(item => {
    if (item.itemType === 'COURSE' || item.courseId) {
      return {
        id: item.courseId || item.productId,
        name: item.courseDetails?.title || 'دورة تدريبية',
        image: item.courseDetails?.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=600&auto=format&fit=crop',
        currentPrice: item.courseDetails?.price || 0,
        quantity: item.quantity || 1,
        stock: 999,
        itemType: 'COURSE'
      };
    }
    const product = products.find(p => p.id === item.productId);
    if (!product) return null;
    const pricing = getProductPricing(product, user);
    return { ...product, quantity: item.quantity, currentPrice: pricing.currentPrice, itemType: 'PRODUCT' };
  }).filter(Boolean) as (any)[];

  const subTotal = cartDetails.reduce((acc, item) => acc + (item.currentPrice * item.quantity), 0);
  const globalShippingFee = settings?.globalShippingFee || 0;
  const freeShippingThreshold = settings?.freeShippingThreshold || 0;
  const isFreeShippingThresholdEnabled = settings?.isFreeShippingThresholdEnabled || false;
  let deliveryFee = cart.length > 0 ? globalShippingFee : 0;
  if (isFreeShippingThresholdEnabled && subTotal >= freeShippingThreshold) {
    deliveryFee = 0;
  }
  const total = subTotal + deliveryFee;

  const handleCheckoutClick = () => {
    onClose();
    navigate('/cart');
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-[9998]"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 left-0 w-full max-w-md bg-[#121212] shadow-2xl z-[9999] flex flex-col border-r border-[#262626] h-[100dvh] overflow-hidden"
            dir="rtl"
          >
            {/* Header */}
            <div className="bg-[#181818] border-b border-[#262626] px-6 py-5 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#222] border border-[#333] flex items-center justify-center shadow-xs">
                  <ShoppingBag className="w-5 h-5 text-[#fbd700]" />
                </div>
                <h2 className="text-xl font-black text-white tracking-tight">السلة ({cart.length})</h2>
              </div>
              <button 
                onClick={onClose} 
                className="w-10 h-10 rounded-full bg-[#222] border border-[#333] hover:bg-[#333] hover:border-[#444] flex items-center justify-center transition-all text-slate-400 hover:text-white shadow-xs cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Body / Items */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cartDetails.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-60 mt-10">
                  <div className="w-24 h-24 bg-[#1e1e1e] rounded-full flex items-center justify-center mb-2 border border-[#2a2a2a]">
                    <ShoppingBag className="w-10 h-10 text-slate-500" />
                  </div>
                  <p className="text-slate-400 font-bold text-lg">السلة فارغة حالياً</p>
                  <button onClick={onClose} className="mt-2 text-[#fbd700] font-bold text-sm hover:underline cursor-pointer">مواصلة التصفح</button>
                </div>
              ) : (
                <div className="space-y-4">
                  {cartDetails.map(item => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 20, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={cn(
                        "bg-[#181818] p-4 rounded-[24px] border border-[#282828] shadow-md flex gap-4 items-center relative overflow-hidden group transition-all",
                        item.itemType === 'COURSE' ? "border-purple-900/50 bg-purple-950/10 hover:border-purple-600" : "hover:border-[#fbd700]/50"
                      )}
                    >
                      <div className="w-20 h-20 bg-[#121212] rounded-xl p-2 shrink-0 flex items-center justify-center border border-[#2a2a2a] relative">
                        <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-lg" />
                        {item.itemType === 'COURSE' && (
                          <div className="absolute -top-1.5 -right-1.5 bg-[#fbd700] text-black p-1 rounded-full text-[10px] shadow-xs">
                            <GraduationCap className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                      
                      <div className="flex-1 flex flex-col h-full items-start justify-between py-0.5">
                        <div className="text-right w-full flex flex-col items-start mb-2">
                          <Link 
                            to={item.itemType === 'COURSE' ? `/courses/${item.id}` : `/product/${item.id}`} 
                            onClick={onClose} 
                            className="font-black text-white text-sm mb-1 leading-tight hover:text-[#fbd700] transition-colors line-clamp-2"
                          >
                            {item.name}
                          </Link>
                          <div className="flex flex-wrap items-center justify-start gap-1.5 mt-0.5">
                             {item.itemType === 'COURSE' ? (
                               <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#fbd700] bg-[#fbd700]/10 px-2 py-0.5 rounded-md border border-[#fbd700]/30">
                                 <GraduationCap className="w-3 h-3" /> دورة تدريبية
                               </span>
                             ) : (
                               <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-md border border-amber-400/20">
                                 <Package className="w-3 h-3" /> منتج رقمي/خدمة
                               </span>
                             )}
                             {item.stock === 0 && item.itemType !== 'COURSE' && (
                               <span className="text-[10px] bg-red-950/40 text-red-400 px-2 py-0.5 rounded-md font-bold border border-red-800">نفد</span>
                             )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between w-full mt-auto pt-1">
                          <div className="text-base font-black text-[#fbd700] font-mono">
                             {formatPrice(item.currentPrice * item.quantity)}
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Quantity buttons for products */}
                            {item.itemType === 'PRODUCT' && (
                              <div className="flex items-center bg-[#141414] border border-[#333] rounded-lg p-0.5">
                                <button
                                  onClick={() => updateCartQty(item.id, item.quantity - 1)}
                                  disabled={item.quantity <= 1}
                                  className="w-6 h-6 rounded-md flex items-center justify-center text-slate-300 hover:bg-[#252525] disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                                  title="تقليل الكمية"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-7 text-center font-black text-xs text-white font-mono">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() => updateCartQty(item.id, item.quantity + 1)}
                                  disabled={item.quantity >= (item.stock || 99)}
                                  className="w-6 h-6 rounded-md flex items-center justify-center text-slate-300 hover:bg-[#252525] disabled:opacity-30 disabled:hover:bg-transparent transition-all cursor-pointer"
                                  title="زيادة الكمية"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}

                            {/* Remove button */}
                            <button 
                              onClick={() => removeFromCart(item.id)} 
                              className="w-7 h-7 rounded-lg bg-[#1e1e1e] border border-[#333] text-slate-400 flex items-center justify-center hover:bg-red-950/40 hover:border-red-800 hover:text-red-400 transition-all shrink-0 cursor-pointer"
                              title="حذف العنصر"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer / Summary */}
            {cartDetails.length > 0 && (
              <div className="bg-[#181818] border-t border-[#262626] rounded-t-[32px] p-6 shrink-0 relative shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
                <div className="space-y-3 mb-5">
                  <div className="flex justify-between items-center text-slate-400 font-bold text-sm">
                     <span>المجموع الفرعي</span>
                     <span className="text-white text-base font-mono">{formatPrice(subTotal)}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400 font-bold text-sm">
                     <span>رسوم التوصيل / المعالجة</span>
                     <span className={cn("text-sm font-black font-mono", deliveryFee === 0 ? "text-emerald-400" : "text-white")}>
                       {deliveryFee === 0 ? `مجاني (${formatPrice(0)})` : formatPrice(deliveryFee)}
                     </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#2a2a2a] mb-6 flex justify-between items-end">
                   <span className="font-black text-lg text-white">المجموع النهائي</span>
                   <span className="text-2xl font-black text-[#fbd700] font-mono">{formatPrice(total)}</span>
                </div>

                <button 
                   onClick={handleCheckoutClick}
                   disabled={settings?.pauseOrders}
                   className={cn(
                     "w-full py-4 rounded-2xl bg-[#fbd700] hover:bg-[#e5c400] shadow-lg active:scale-[0.98] transition-all text-black font-black text-base flex items-center justify-center gap-2 group cursor-pointer",
                     settings?.pauseOrders && "opacity-50 cursor-not-allowed"
                   )}
                >
                   {settings?.pauseOrders ? 'الطلبات متوقفة مؤقتاً' : 'إتمام الطلب الآن'}
                   <ArrowLeft className="w-4.5 h-4.5 group-hover:-translate-x-1 transition-transform" />
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};
