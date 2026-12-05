import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Product } from '@shared/types';
import { ShoppingBag, Heart, Eye, ArrowLeft, X, Sparkles } from 'lucide-react';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { useUi } from '@client/context/UiContext';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@client/lib/utils';
import { storeService } from '@client/services/storeService';
import { CategoryIcon } from '@client/components/CategoryIcon';
import { getProductPricing, formatPrice } from '@client/utils/priceUtils';

const QuickViewModal: React.FC<{ product: Product | null; onClose: () => void; loading: boolean }> = ({ product, onClose, loading }) => {
  const { addToCart, categories } = useStore();
  const { user } = useAuth();
  const { openCart } = useUi();
  if (!product && !loading) return null;

  const categoryReq = product ? categories.find(c => c.id === product.categoryId) : null;
  const pricing = getProductPricing(product, user);

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md overflow-y-auto"
        onClick={onClose} 
        dir="rtl"
      >
        <motion.div 
          onClick={e => e.stopPropagation()}
          initial={{ scale: 0.96, opacity: 0, y: 10 }} 
          animate={{ scale: 1, opacity: 1, y: 0 }} 
          exit={{ scale: 0.96, opacity: 0, y: 10 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden max-h-[90vh] max-w-3xl w-full flex flex-col md:flex-row relative shadow-2xl"
        >
          <button 
            onClick={onClose} 
            className="absolute top-4 left-4 z-10 w-9 h-9 bg-black/60 hover:bg-[#fbd700] hover:text-black rounded-full text-white/70 transition-all flex items-center justify-center border border-white/15 shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>
          
          {loading ? (
             <div className="flex-1 flex flex-col items-center justify-center p-12 min-h-[350px]">
                <div className="w-8 h-8 border-2 border-[#fbd700]/20 border-t-[#fbd700] rounded-full animate-spin mb-4" />
                <div className="text-white/50 font-medium text-xs tracking-wide">جاري جلب التفاصيل...</div>
             </div>
          ) : product ? (
            <>
              <div className="w-full md:w-1/2 h-64 md:h-auto relative bg-[#1a1a1a] overflow-hidden">
                <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
              </div>
              <div className="w-full md:w-1/2 p-8 flex flex-col justify-between bg-[#141414]">
                 <div>
                   {categoryReq && (
                     <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-full text-white/70 text-[11px] font-semibold mb-4">
                       <CategoryIcon iconString={categoryReq.image} className="w-3.5 h-3.5 text-[#fbd700]" fallbackClassName="w-3.5 h-3.5 text-[#fbd700]" />
                       <span>{categoryReq.name}</span>
                     </div>
                   )}
                   <h2 className="text-2xl font-bold text-white mb-3 tracking-tight">{product.name}</h2>
                   <p className="text-white/60 font-normal text-sm leading-relaxed mb-6 line-clamp-4">{product.description}</p>
                 </div>

                 <div>
                   <div className="flex items-baseline gap-3 mb-6 pb-6 border-b border-white/10">
                     {pricing.hasDiscount ? (
                       <>
                         <span className="text-2xl font-extrabold text-[#fbd700] font-mono">{formatPrice(pricing.currentPrice)}</span>
                         <span className="text-sm font-medium text-white/40 line-through">{formatPrice(pricing.originalPrice)}</span>
                         <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[10px] px-2.5 py-0.5 rounded-full">
                           خصم {pricing.discountPercentage}%
                         </span>
                       </>
                     ) : (
                       <span className="text-2xl font-extrabold text-[#fbd700] font-mono">{formatPrice(pricing.currentPrice)}</span>
                     )}
                   </div>

                   <div className="flex gap-3">
                     <button 
                       onClick={() => { addToCart(product); openCart(); onClose(); }} 
                       className="flex-1 py-3.5 bg-[#fbd700] text-black font-bold text-sm rounded-xl hover:bg-[#ffe033] transition-all flex items-center justify-center gap-2 shadow-sm active:scale-98"
                     >
                       <ShoppingBag className="w-4 h-4" />
                       إضافة للسلة
                     </button>
                     <Link 
                       to={`/product/${product.id}`} 
                       onClick={onClose}
                       className="py-3.5 px-5 bg-white/5 text-white font-medium text-sm rounded-xl border border-white/10 hover:bg-white/10 transition-all text-center"
                     >
                       التفاصيل
                     </Link>
                   </div>
                 </div>
              </div>
            </>
          ) : null}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

interface ProductCardProps {
  product: Product;
  layout?: 'grid' | 'list';
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, layout = 'grid' }) => {
  const { addToCart, wishlist, toggleWishlist, categories } = useStore();
  const { user } = useAuth();
  const { openCart } = useUi();
  const [quickViewData, setQuickViewData] = useState<Product | null>(null);
  
  const categoryReq = categories.find(c => c.id === product.categoryId);
  const [isQuickViewLoading, setIsQuickViewLoading] = useState(false);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  const pricing = getProductPricing(product, user);
  const inWishlist = wishlist?.includes(product.id);

  const handleQuickView = async (e: React.MouseEvent) => {
     e.preventDefault();
     setIsQuickViewOpen(true);
     setIsQuickViewLoading(true);
     try {
       const data = await storeService.getProduct(product.id);
       setQuickViewData(data);
     } catch (error) {
       console.error("Failed to load quick view", error);
     } finally {
       setIsQuickViewLoading(false);
     }
  };

  return (
    <>
      {isQuickViewOpen && (
        <QuickViewModal product={quickViewData} loading={isQuickViewLoading} onClose={() => setIsQuickViewOpen(false)} />
      )}
      <motion.div 
        whileHover={{ y: -4 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className={cn(
          "group relative bg-[#141414] rounded-2xl border border-white/10 overflow-hidden hover:border-[#fbd700]/50 hover:shadow-xl hover:shadow-yellow-500/5 transition-all duration-300 flex h-full",
          layout === 'list' ? "flex-col sm:flex-row" : "flex-col"
        )}
        id={`product-${product.id}`}
        dir="rtl"
      >
        {/* Top / Image Frame */}
        <div className={cn(
          "relative overflow-hidden bg-[#1a1a1a] shrink-0",
          layout === 'list' ? "w-full sm:w-[280px] h-[240px] sm:h-auto sm:min-h-[220px]" : "w-full h-[260px]"
        )}>
           <Link to={`/product/${product.id}`} className="block w-full h-full">
             <img 
                src={product.image} 
                alt={product.name} 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out" 
             />
           </Link>

           {/* Badges Box */}
           <div className="absolute top-3.5 right-3.5 flex flex-col gap-1.5 z-10 pointer-events-none">
              {product.isFeatured && (
                 <span className="bg-[#fbd700] text-black font-bold text-[10px] px-2.5 py-1 rounded-full shadow-xs">
                    مميز
                 </span>
              )}
              {pricing.hasDiscount && (
                 <span className="bg-rose-500 text-white font-bold text-[10px] px-2.5 py-1 rounded-full shadow-xs">
                    -{pricing.discountPercentage}%
                 </span>
              )}
              {!pricing.hasDiscount && pricing.isOffer && (
                 <span className="bg-amber-400/20 text-amber-300 border border-amber-400/40 font-semibold text-[10px] px-2.5 py-1 rounded-full shadow-xs">
                    عرض خاص
                 </span>
              )}
           </div>

           {/* Minimal Action Overlay */}
           <div className="absolute top-3.5 left-3.5 flex flex-col gap-2 z-10 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-all duration-300">
              <button 
                 onClick={(e) => {
                    e.preventDefault();
                    toggleWishlist(product.id);
                 }}
                 className="w-8 h-8 bg-black/70 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center hover:bg-black hover:border-rose-400 transition-all shadow-xs"
                 aria-label="إضافة للمفضلة"
              >
                 <Heart className={cn("w-3.5 h-3.5 transition-colors", inWishlist ? "text-rose-500 fill-rose-500" : "text-white/70 hover:text-rose-400")} />
              </button>
              <button 
                 onClick={handleQuickView}
                 className="w-8 h-8 bg-black/70 backdrop-blur-md border border-white/15 rounded-full flex items-center justify-center hover:bg-black hover:border-[#fbd700] transition-all shadow-xs cursor-pointer"
                 aria-label="عرض سريع"
              >
                 <Eye className="w-3.5 h-3.5 text-white/70 hover:text-[#fbd700] transition-colors" />
              </button>
           </div>
        </div>

        {/* Content Half */}
        <div className="flex flex-col flex-grow p-5 bg-[#141414] relative z-10 justify-between">
           <div>
             {categoryReq && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-white/5 border border-white/5 rounded-md text-[10px] font-medium text-white/70 mb-2.5">
                   <CategoryIcon iconString={categoryReq.image} className="w-3 h-3 text-[#fbd700]" fallbackClassName="w-3 h-3 text-[#fbd700]" />
                   <span>{categoryReq.name}</span>
                </div>
             )}
             
             <Link to={`/product/${product.id}`} className="block group-hover:text-[#fbd700] transition-colors">
               <h3 className="text-base font-bold text-white mb-1.5 line-clamp-1 leading-snug">{product.name}</h3>
             </Link>
             <p className="text-white/50 text-xs font-normal leading-relaxed line-clamp-2 mb-4">{product.description}</p>
           </div>

           <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-3">
              <div className="flex flex-col">
                 {pricing.hasDiscount ? (
                   <>
                      <span className="text-[10px] font-medium text-white/40 line-through">
                         {formatPrice(pricing.originalPrice)}
                      </span>
                      <span className="text-base font-extrabold text-[#fbd700] font-mono">
                         {formatPrice(pricing.currentPrice)}
                      </span>
                   </>
                 ) : (
                   <span className="text-base font-extrabold text-[#fbd700] font-mono">
                      {formatPrice(pricing.currentPrice)}
                   </span>
                 )}
              </div>

              <button 
                 onClick={(e) => {
                    e.preventDefault();
                    addToCart(product);
                    openCart();
                 }}
                 className="px-3.5 py-2 bg-[#fbd700] hover:bg-[#ffe033] text-black font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors duration-200 active:scale-95 shadow-xs"
                 aria-label="إضافة للسلة"
              >
                 <ShoppingBag className="w-3.5 h-3.5" />
                 <span>إضافة</span>
              </button>
           </div>
        </div>
      </motion.div>
    </>
  );
};
