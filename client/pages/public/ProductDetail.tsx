import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import useSWR from 'swr';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { useUi } from '@client/context/UiContext';
import { 
  ShoppingCart, 
  Heart, 
  ShieldCheck, 
  Truck, 
  RotateCcw, 
  ChevronLeft, 
  Home, 
  Lock, 
  Package, 
  Check, 
  Zap,
  Barcode
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ProductCard } from '@client/components/ProductCard';
import { SeoHead } from '@client/components/SeoHead';
import { ProductImageGallery } from '@client/components/ProductImageGallery';
import { ProductShareMenu } from '@client/components/ProductShareMenu';
import { PaymentMethodsBadges } from '@client/components/PaymentMethodsBadges';
import { getProductPricing, formatPrice } from '@client/utils/priceUtils';
import { storeService } from '@client/services/storeService';
import { swrKeys } from '@client/lib/swrKeys';
import { cn } from '@client/lib/utils';

export const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products, categories, addToCart, wishlist, toggleWishlist, settings } = useStore();
  const { openCart } = useUi();
  const { user } = useAuth();
  
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'overview' | 'specs' | 'shipping'>('overview');
  const [showStickyBar, setShowStickyBar] = useState(false);
  const mainActionsRef = useRef<HTMLDivElement>(null);

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;
  const ssrProduct = initialSsrData?.productDetail && (initialSsrData.productDetail.id === id || (initialSsrData.productDetail as any).sku === id)
    ? initialSsrData.productDetail as any
    : null;

  const productKey = id ? swrKeys.productDetail(id) : null;
  const { data: fetchedProduct, isLoading: swrLoading } = useSWR(
    productKey,
    () => storeService.getProduct(id!),
    {
      fallbackData: ssrProduct || undefined,
      revalidateOnMount: !ssrProduct,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
    }
  );

  const product = fetchedProduct || products.find(p => p.id === id);
  const loading = !product && swrLoading;

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    let related = products.filter(p => p.categoryId === product.categoryId && p.id !== product.id);
    if (related.length < 4) {
      const otherProducts = products.filter(p => p.categoryId !== product.categoryId && p.id !== product.id);
      related = [...related, ...otherProducts].slice(0, 4);
    } else {
      related = related.slice(0, 4);
    }
    return related;
  }, [products, product]);
  
  const categoryName = categories.find(c => c.id === product?.categoryId)?.name;
  const pricing = product ? getProductPricing(product, user) : null;
  const inWishlist = product ? wishlist?.includes(product.id) : false;

  // Track scroll position for sticky bottom bar on mobile
  useEffect(() => {
    const handleScroll = () => {
      if (!mainActionsRef.current) return;
      const rect = mainActionsRef.current.getBoundingClientRect();
      setShowStickyBar(rect.bottom < 0);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleInstantBuy = () => {
    if (!product || product.stock <= 0) return;
    addToCart(product, quantity);
    navigate('/checkout');
  };

  return (
    <>
      <SeoHead
        title={product?.name}
        description={product?.description?.slice(0, 160) || (product ? `اشترِ ${product.name} بأفضل سعر وضمان جودة.` : undefined)}
        image={product?.image}
        type="product"
      />

      {loading ? (
        <div className="text-center py-28 min-h-[70vh] flex flex-col items-center justify-center gap-4">
          <div className="w-10 h-10 border-3 border-white/10 border-t-[#fbd700] rounded-full animate-spin" />
          <p className="text-xs text-white/50 font-medium">جاري تحميل تفاصيل المنتج...</p>
        </div>
      ) : !product ? (
        <div className="max-w-md mx-auto my-24 p-8 text-center bg-[#141414] rounded-3xl border border-white/10 shadow-xl">
          <Package className="w-12 h-12 text-[#fbd700]/70 mx-auto mb-3 stroke-1" />
          <h2 className="text-xl font-bold text-white mb-2">عذراً، المنتج غير متوفر</h2>
          <p className="text-sm text-white/60 mb-6">قد يكون هذا المنتج قد تم حذفه أو أن الرابط غير صحيح.</p>
          <Link
            to="/shop"
            className="inline-flex items-center justify-center px-6 py-2.5 bg-[#fbd700] text-black rounded-xl text-sm font-bold hover:bg-[#ffe033] transition-colors cursor-pointer"
          >
            تصفح جميع المنتجات
          </Link>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-6 md:py-10 pb-24 sm:pb-12 relative z-10 font-sans text-slate-100" dir="rtl">
          
          {/* Breadcrumbs Navigation */}
          <div className="flex items-center justify-between gap-4 mb-6 sm:mb-8 flex-wrap">
            <nav aria-label="مسار التصفح" className="flex items-center gap-2 text-xs text-white/50 font-medium flex-wrap">
              <Link to="/" className="hover:text-[#fbd700] transition-colors flex items-center gap-1">
                <Home className="w-3.5 h-3.5" />
                <span>الرئيسية</span>
              </Link>
              <ChevronLeft className="w-3.5 h-3.5 text-white/20 rtl:rotate-0" />
              <Link to="/shop" className="hover:text-[#fbd700] transition-colors">
                المتجر
              </Link>
              {categoryName && (
                <>
                  <ChevronLeft className="w-3.5 h-3.5 text-white/20 rtl:rotate-0" />
                  <Link 
                    to={`/shop?category=${product.categoryId}`} 
                    className="hover:text-[#fbd700] transition-colors text-white/70"
                  >
                    {categoryName}
                  </Link>
                </>
              )}
              <ChevronLeft className="w-3.5 h-3.5 text-white/20 rtl:rotate-0" />
              <span className="text-[#fbd700] font-semibold truncate max-w-[220px] sm:max-w-xs">
                {product.name}
              </span>
            </nav>
          </div>

          {/* Main Product Showcase Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 mb-16 items-start">
            
            {/* Image Stage Column */}
            <div className="lg:col-span-6 xl:col-span-6 lg:sticky lg:top-24">
              <ProductImageGallery
                image={product.image}
                name={product.name}
                hasDiscount={pricing?.hasDiscount}
                discountPercentage={pricing?.discountPercentage}
                stock={product.stock}
              />
            </div>

            {/* Information & Actions Column */}
            <div className="lg:col-span-6 xl:col-span-6 flex flex-col">
              
              {/* Header Bar with Category, Wishlist, and Share Button */}
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {categoryName && (
                    <Link 
                      to={`/shop?category=${product.categoryId}`}
                      className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#181818] border border-white/10 text-white/80 hover:text-[#fbd700] hover:border-[#fbd700]/30 transition-colors"
                    >
                      {categoryName}
                    </Link>
                  )}
                  {product.stock > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>متوفر في المخزون</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
                      نفد من المخزون
                    </span>
                  )}
                </div>

                {/* Salla v4 Circular Action Buttons: Share + Wishlist */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Advanced Social Share Pill Button */}
                  <ProductShareMenu
                    title={product.name}
                    description={product.description}
                  />

                  {/* Wishlist Circular Button */}
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    title={inWishlist ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                    aria-label={inWishlist ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                    className={cn(
                      "w-10 h-10 rounded-full border flex items-center justify-center transition-all duration-200 active:scale-95 shadow-md cursor-pointer",
                      inWishlist
                        ? "border-rose-500/40 bg-rose-500/20 text-rose-400 shadow-rose-500/10"
                        : "border-white/10 bg-[#181818] text-white/70 hover:text-[#fbd700] hover:border-[#fbd700]/40 hover:bg-[#222]"
                    )}
                  >
                    <Heart className="w-4 h-4" fill={inWishlist ? "currentColor" : "none"} />
                  </button>
                </div>
              </div>

              {/* Product Title */}
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-snug mb-2">
                {product.name}
              </h1>

              {/* Model Number (Barcode Style) */}
              <div className="flex items-center gap-2 text-xs text-white/50 font-mono mb-5 pb-4 border-b border-white/10">
                <Barcode className="w-4 h-4 text-[#fbd700]/70 stroke-1" />
                <span>رقم الموديل:</span>
                <span className="text-white/90 font-semibold">{product.sku || product.id.slice(-6).toUpperCase()}</span>
              </div>

              {/* Price Display Card */}
              <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-[#141414] border border-white/10 shadow-lg">
                <div className="flex items-baseline gap-3 flex-wrap mb-1.5">
                  <span className="text-3xl sm:text-4xl font-black text-[#fbd700] font-mono tracking-tight">
                    {pricing ? formatPrice(pricing.currentPrice) : formatPrice(product.price)}
                  </span>
                  
                  {pricing?.hasDiscount && (
                    <>
                      <span className="text-lg text-white/40 line-through font-normal">
                        {formatPrice(pricing.originalPrice)}
                      </span>
                      <span className="px-2.5 py-0.5 bg-rose-500/20 text-rose-300 text-xs font-bold rounded-lg border border-rose-500/30">
                        وفرت {formatPrice(pricing.originalPrice - pricing.currentPrice)} ({pricing.discountPercentage}%)
                      </span>
                    </>
                  )}

                  {pricing?.isRoleDiscount && (
                    <span className="px-2.5 py-0.5 bg-[#fbd700]/15 text-[#fbd700] border border-[#fbd700]/30 text-xs font-bold rounded-lg">
                      خصم خاص للحسابات المعتمدة
                    </span>
                  )}
                </div>

                <div className="text-xs text-white/50 flex items-center gap-2 flex-wrap">
                  <span>شامل الضريبة</span>
                  <span>•</span>
                  <span className="text-white/80 font-medium">شحن مجاني للطلبات المؤهلة</span>
                </div>
              </div>

              {/* Clean Product Description */}
              <div className="text-white/70 text-sm sm:text-base leading-relaxed mb-6 font-normal">
                {product.description}
              </div>

              {/* Quantity Selector and Purchase Buttons */}
              <div ref={mainActionsRef} className="space-y-3 mb-6 sm:mb-8">
                <div className="flex items-center gap-2 sm:gap-3">
                  {/* Quantity Selector */}
                  <div className="flex items-center bg-[#181818] rounded-xl sm:rounded-2xl border border-white/10 h-11 sm:h-13 shadow-md shrink-0">
                    <button 
                      type="button"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))} 
                      disabled={product.stock === 0}
                      className="w-9 sm:w-11 h-full flex items-center justify-center font-bold text-white/60 hover:text-white hover:bg-white/10 rounded-r-xl sm:rounded-r-2xl transition-all disabled:opacity-20 active:scale-95 cursor-pointer"
                      aria-label="تقليل الكمية"
                    >
                      -
                    </button>
                    <span className="w-8 sm:w-10 text-center font-bold text-white text-xs sm:text-sm select-none">
                      {quantity}
                    </span>
                    <button 
                      type="button"
                      onClick={() => setQuantity(Math.min(product.stock, quantity + 1))} 
                      disabled={product.stock === 0 || quantity >= product.stock}
                      className="w-9 sm:w-11 h-full flex items-center justify-center font-bold text-white/60 hover:text-white hover:bg-white/10 rounded-l-xl sm:rounded-l-2xl transition-all disabled:opacity-20 active:scale-95 cursor-pointer"
                      aria-label="زيادة الكمية"
                    >
                      +
                    </button>
                  </div>

                  {/* Add to Cart Button */}
                  <button 
                    type="button"
                    onClick={() => { addToCart(product, quantity); openCart(); }}
                    disabled={product.stock === 0}
                    className="grow h-11 sm:h-13 bg-[#fbd700] hover:bg-[#ffe033] text-black font-extrabold rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 sm:gap-2.5 transition-all active:scale-[0.99] text-sm sm:text-base shadow-lg shadow-[#fbd700]/10 disabled:opacity-40 disabled:bg-white/10 disabled:text-white/40 disabled:shadow-none px-3 cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    <span className="truncate">{product.stock > 0 ? 'إضافة إلى السلة' : 'نفد من المخزون'}</span>
                  </button>
                </div>

                {/* Direct Buy Now Button */}
                {product.stock > 0 && (
                  <button
                    type="button"
                    onClick={handleInstantBuy}
                    className="w-full h-11 sm:h-12 bg-white/10 hover:bg-white/15 text-white border border-white/15 hover:border-white/30 font-bold rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-[0.99] text-xs sm:text-sm shadow-md cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#fbd700] fill-[#fbd700]" />
                    <span>شراء فوري مباشر</span>
                  </button>
                )}
              </div>

              {/* Payment Methods Badges Strip */}
              <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#141414] border border-white/10 shadow-md mb-6 sm:mb-8">
                <div className="flex items-center justify-between gap-2 text-xs text-white/50 mb-2.5 sm:mb-3 flex-wrap">
                  <div className="flex items-center gap-1.5 text-white/90 font-medium">
                    <Lock className="w-3.5 h-3.5 text-[#fbd700] shrink-0" />
                    <span className="text-[11px] sm:text-xs">دفع إلكتروني آمن ومحمي 100%</span>
                  </div>
                  <span className="text-[10px] sm:text-[11px] text-white/40">خيارات دفع فورية ومتعددة</span>
                </div>
                {/* Visual Card Badges Only */}
                <PaymentMethodsBadges enableCod={settings?.enableCod} />
              </div>

              {/* Friendly Trust Indicators */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3 pt-5 sm:pt-6 border-t border-white/10 text-center">
                <div className="flex flex-col items-center gap-0.5 sm:gap-1 p-1.5 sm:p-2">
                  <Truck className="w-4 h-4 sm:w-5 sm:h-5 text-[#fbd700] mb-0.5 sm:mb-1 stroke-[1.75]" />
                  <span className="text-[11px] sm:text-xs font-bold text-white leading-tight">توصيل سريع</span>
                  <span className="text-[10px] sm:text-[11px] text-white/50">لباب منزلك</span>
                </div>
                <div className="flex flex-col items-center gap-0.5 sm:gap-1 p-1.5 sm:p-2 border-x border-white/10">
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#fbd700] mb-0.5 sm:mb-1 stroke-[1.75]" />
                  <span className="text-[11px] sm:text-xs font-bold text-white leading-tight">منتج أصلي 100%</span>
                  <span className="text-[10px] sm:text-[11px] text-white/50">ضمان الجودة</span>
                </div>
                <div className="flex flex-col items-center gap-0.5 sm:gap-1 p-1.5 sm:p-2">
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 text-[#fbd700] mb-0.5 sm:mb-1 stroke-[1.75]" />
                  <span className="text-[11px] sm:text-xs font-bold text-white leading-tight">استرجاع مرن</span>
                  <span className="text-[10px] sm:text-[11px] text-white/50">خلال 14 يوماً</span>
                </div>
              </div>

            </div>
          </div>

          {/* Product Deep Dive Information Tabs */}
          <div className="mb-20">
            {/* Tabs Header */}
            <div className="flex items-center gap-3 border-b border-white/10 overflow-x-auto no-scrollbar mb-8">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={cn(
                  'pb-3.5 px-4 text-sm sm:text-base font-bold transition-all relative whitespace-nowrap cursor-pointer',
                  activeTab === 'overview'
                    ? 'text-[#fbd700]'
                    : 'text-white/50 hover:text-white/80'
                )}
              >
                <span>تفاصيل المنتج</span>
                {activeTab === 'overview' && (
                  <motion.div
                    layoutId="activeTabUnderline"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#fbd700]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('specs')}
                className={cn(
                  'pb-3.5 px-4 text-sm sm:text-base font-bold transition-all relative whitespace-nowrap cursor-pointer',
                  activeTab === 'specs'
                    ? 'text-[#fbd700]'
                    : 'text-white/50 hover:text-white/80'
                )}
              >
                <span>المواصفات</span>
                {activeTab === 'specs' && (
                  <motion.div
                    layoutId="activeTabUnderline"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#fbd700]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('shipping')}
                className={cn(
                  'pb-3.5 px-4 text-sm sm:text-base font-bold transition-all relative whitespace-nowrap cursor-pointer',
                  activeTab === 'shipping'
                    ? 'text-[#fbd700]'
                    : 'text-white/50 hover:text-white/80'
                )}
              >
                <span>الشحن والاسترجاع</span>
                {activeTab === 'shipping' && (
                  <motion.div
                    layoutId="activeTabUnderline"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#fbd700]"
                  />
                )}
              </button>
            </div>

            {/* Tab 1: Overview */}
            {activeTab === 'overview' && (
              <motion.div 
                initial={{ opacity: 0, y: 6 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="bg-[#141414] rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 border border-white/10 shadow-xl space-y-5 sm:space-y-6"
              >
                <div className="max-w-3xl">
                  <h3 className="text-base sm:text-xl font-bold text-white mb-2.5 sm:mb-3">عن هذا المنتج</h3>
                  <p className="text-white/70 text-sm sm:text-base leading-relaxed font-normal mb-3 sm:mb-4">
                    {product.description}
                  </p>
                  <p className="text-white/70 text-sm sm:text-base leading-relaxed font-normal">
                    تم اختيار وتجهيز هذا المنتج بعناية فائقة ليوفر لك تجربة استثنائية وعملية، حيث يُصنع وفق معايير الجودة لضمان أداء يدوم وتفاصيل راقية ترضي تطلعاتك.
                  </p>
                </div>
              </motion.div>
            )}

            {/* Tab 2: Specifications Table */}
            {activeTab === 'specs' && (
              <motion.div 
                initial={{ opacity: 0, y: 6 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="bg-[#141414] rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 border border-white/10 shadow-xl"
              >
                <h3 className="text-base sm:text-lg font-bold text-white mb-4 sm:mb-6">مواصفات المنتج</h3>
                <div className="divide-y divide-white/10 max-w-3xl">
                  <div className="py-2.5 sm:py-3.5 flex justify-between items-center text-xs sm:text-sm gap-2">
                    <span className="text-white/50 font-medium">اسم المنتج</span>
                    <span className="text-white font-semibold text-right">{product.name}</span>
                  </div>
                  <div className="py-2.5 sm:py-3.5 flex justify-between items-center text-xs sm:text-sm gap-2">
                    <span className="text-white/50 font-medium">التصنيف</span>
                    <span className="text-white font-semibold">{categoryName || 'عام'}</span>
                  </div>
                  <div className="py-2.5 sm:py-3.5 flex justify-between items-center text-xs sm:text-sm gap-2">
                    <span className="text-white/50 font-medium">رقم الموديل</span>
                    <span className="text-[#fbd700] font-mono font-semibold">{product.sku || product.id.slice(-8).toUpperCase()}</span>
                  </div>
                  <div className="py-2.5 sm:py-3.5 flex justify-between items-center text-xs sm:text-sm gap-2">
                    <span className="text-white/50 font-medium">حالة التوفر</span>
                    <span className="text-emerald-400 font-semibold">
                      {product.stock > 0 ? `متوفر جاهز للشحن (${product.stock} قطعة)` : 'نفد من المخزون'}
                    </span>
                  </div>
                  <div className="py-2.5 sm:py-3.5 flex justify-between items-center text-xs sm:text-sm gap-2">
                    <span className="text-white/50 font-medium">الضمان</span>
                    <span className="text-white font-semibold">ضمان جودة وأصالة معتمد 100%</span>
                  </div>
                  <div className="py-2.5 sm:py-3.5 flex justify-between items-center text-xs sm:text-sm gap-2">
                    <span className="text-white/50 font-medium">الاستبدال والاسترجاع</span>
                    <span className="text-white font-semibold">متاح خلال 14 يوماً من الاستلام</span>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Tab 3: Shipping & Returns */}
            {activeTab === 'shipping' && (
              <motion.div 
                initial={{ opacity: 0, y: 6 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="bg-[#141414] rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 border border-white/10 shadow-xl space-y-5 sm:space-y-6"
              >
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2.5 sm:mb-3">الشحن والتسليم</h3>
                  <p className="text-white/70 text-xs sm:text-base leading-relaxed mb-3 sm:mb-4">
                    نحرص على إيصال طلبك بأمان وسرعة. يتم تجهيز وتغليف الطلبات خلال وقت قياسي من تأكيد الشراء.
                  </p>
                  <ul className="space-y-2 sm:space-y-2.5 text-xs sm:text-sm text-white/70">
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#fbd700] shrink-0" />
                      <span>توصيل سريع ومباشر لكافة المناطق والمدن.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#fbd700] shrink-0" />
                      <span>شحن مجاني لكافة الطلبات المؤهلة عند استيفاء الحد الأدنى.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#fbd700] shrink-0" />
                      <span>تغليف آمن ومحكم للحفاظ على سلامة المنتج.</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-4 sm:pt-6 border-t border-white/10">
                  <h3 className="text-base sm:text-lg font-bold text-white mb-2.5 sm:mb-3">سياسة الاستبدال والاسترجاع</h3>
                  <p className="text-white/70 text-xs sm:text-base leading-relaxed mb-2 sm:mb-3">
                    يمكنك استبدال أو إرجاع المنتج بكل سهولة ويسر خلال 14 يوماً من تاريخ استلام الطلب شريطة أن يكون بحالته الأصلية.
                  </p>
                  <p className="text-[11px] sm:text-xs text-white/50">
                    فريق خدمة العملاء جاهز دائماً لمساعدتك والإجابة على أي استفسار.
                  </p>
                </div>
              </motion.div>
            )}
          </div>

          {/* Related Products Grid */}
          {relatedProducts.length > 0 && (
            <section className="pt-8 sm:pt-10 border-t border-white/10">
              <div className="flex items-center justify-between mb-6 sm:mb-8 flex-wrap gap-3">
                <div>
                  <h2 className="text-lg sm:text-2xl font-bold text-white mb-0.5 sm:mb-1">
                    منتجات قد تعجبك
                  </h2>
                  <p className="text-[11px] sm:text-sm text-white/50">
                    مختارات بعناية لتناسب ذوقك واختياراتك
                  </p>
                </div>
                <Link
                  to="/shop"
                  className="text-xs sm:text-sm font-bold text-white/70 hover:text-[#fbd700] flex items-center gap-1 transition-colors"
                >
                  <span>عرض الكل</span>
                  <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 rtl:rotate-0" />
                </Link>
              </div>

              {/* 2-column mobile, 3-column tablet, 4-column desktop */}
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
                {relatedProducts.map(p => <ProductCard key={p.id} product={p} />)}
              </div>
            </section>
          )}

        </div>
      )}

      {/* Sticky Bottom Floating Bar for Mobile */}
      <AnimatePresence>
        {showStickyBar && product && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-0 left-0 right-0 z-40 bg-[#0e0e0e]/95 backdrop-blur-md border-t border-white/10 px-4 py-3 sm:hidden shadow-2xl flex items-center justify-between gap-3"
            dir="rtl"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={product.image}
                alt={product.name}
                className="w-11 h-11 rounded-xl object-contain bg-[#181818] border border-white/10 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{product.name}</div>
                <div className="text-xs font-extrabold text-[#fbd700] font-mono">
                  {pricing ? formatPrice(pricing.currentPrice) : formatPrice(product.price)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => { addToCart(product, quantity); openCart(); }}
              disabled={product.stock === 0}
              className="h-10 px-5 bg-[#fbd700] hover:bg-[#ffe033] text-black font-bold rounded-xl flex items-center justify-center gap-2 text-xs shrink-0 shadow-md active:scale-95 disabled:opacity-40 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{product.stock > 0 ? 'إضافة للسلة' : 'نفد'}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
