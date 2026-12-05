import React from 'react';
import useSWR from 'swr';
import { useAuth } from '@client/context/AuthContext';
import { ShoppingCart, Zap, Percent, Star, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { ProductCard } from '@client/components/ProductCard';
import { SeoHead } from '@client/components/SeoHead';
import { storeService } from '@client/services/storeService';
import { Product } from '@shared/types';

export const Offers: React.FC = () => {
  const { user } = useAuth();

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;
  const hasOffersSsr = Boolean(initialSsrData?.offers && initialSsrData.offers.length > 0);

  // Fetch offers using SWR + storeService caching to eliminate double fetching & over-fetching
  const cacheKey = ['/api/store/offers', user?.id || 'guest', user?.role || 'CLIENT'];
  const { data: offersResponse, isLoading } = useSWR(
    cacheKey,
    () => storeService.getOffers({ limit: 50 }),
    {
      fallbackData: initialSsrData?.offers ? { data: initialSsrData.offers, total: initialSsrData.offers.length } : undefined,
      revalidateOnMount: !hasOffersSsr,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateIfStale: false,
      dedupingInterval: 30000
    }
  );

  const offerProducts: Product[] = offersResponse?.data || [];

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-slate-100 pt-24 pb-32 w-full overflow-hidden font-sans selection:bg-[#fbd700] selection:text-black" dir="rtl">
      <SeoHead
        title="العروض والباقات التسويقية والبرمجية"
        description="استفد من أقوى التخفيضات والباقات التدريبية والبرمجية والعروض الترويجية الحصرية من AZAI."
      />
      {/* --- Abstract Background Elements --- */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[140px]" />
        <div className="absolute top-[20%] left-[-10%] w-[500px] h-[500px] bg-amber-500/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[20%] w-[800px] h-[800px] bg-[#fbd700]/5 rounded-full blur-[150px]" />
        <div className="absolute inset-0 tech-grid-pattern opacity-25" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* --- Hero Header Section --- */}
        <div className="flex flex-col items-center text-center mb-16 md:mb-24 relative">
          {/* Floating Badges */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="absolute top-0 right-10 md:right-32 hidden md:flex flex-col items-center gap-2 pointer-events-none"
          >
            <div className="w-14 h-14 bg-[#181818] border border-[#2a2a2a] rounded-2xl shadow-xl flex items-center justify-center rotate-12">
              <Percent className="w-6 h-6 text-[#fbd700]" />
            </div>
            <div className="w-10 h-10 bg-[#fbd700] text-black rounded-full shadow-lg flex items-center justify-center -rotate-12 translate-x-4">
              <Zap className="w-5 h-5 fill-black" />
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="absolute bottom-10 left-10 md:left-24 hidden md:flex flex-col items-center gap-2 pointer-events-none"
          >
            <div className="w-16 h-16 bg-[#181818] border border-[#2a2a2a] rounded-[2rem] shadow-xl flex items-center justify-center -rotate-12">
              <Star className="w-7 h-7 text-[#fbd700] fill-[#fbd700]" />
            </div>
          </motion.div>

          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#181818] border border-[#fbd700]/30 rounded-full text-xs font-black text-[#fbd700] mb-8 tracking-widest uppercase shadow-md"
          >
            <Sparkles className="w-4 h-4 text-[#fbd700]" />
            باقات وعروض استثنائية للنمو الرقمي
          </motion.div>

          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.7, ease: "easeOut" }}
            className="text-4xl sm:text-5xl md:text-6xl font-black text-white mb-6 tracking-tight relative leading-tight"
          >
            العروض <span className="text-[#fbd700]">والباقات الحصرية</span>
          </motion.h1>
          
          <motion.p 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.7, ease: "easeOut" }}
            className="text-base md:text-xl text-slate-300 font-normal max-w-3xl leading-relaxed"
          >
            استفد من أقوى العروض والحزم المتكاملة التي تجمع بين تطوير البرمجيات السحابية واستراتيجيات التسويق الرقمي عالي العائد.
          </motion.p>
        </div>

        {/* --- Products Section --- */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-[#141414] border border-[#262626] rounded-3xl p-4 h-80 animate-pulse flex flex-col justify-between">
                <div className="bg-[#222] h-44 rounded-2xl w-full" />
                <div className="space-y-2">
                  <div className="bg-[#222] h-4 rounded-md w-3/4" />
                  <div className="bg-[#1a1a1a] h-3 rounded-md w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : offerProducts.length > 0 ? (
          <div className="relative">
            <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8 z-10">
              {offerProducts.map((p, idx) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ delay: (idx % 4) * 0.1, duration: 0.6, ease: "easeOut" }}
                >
                  <ProductCard product={p} />
                </motion.div>
              ))}
            </div>
          </div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl mx-auto text-center py-20 md:py-28 bg-[#141414] rounded-[2.5rem] border border-[#262626] shadow-2xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#fbd700]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />
            
            <div className="relative z-10">
              <div className="w-20 h-20 bg-[#1e1e1e] border border-[#333] rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-xl rotate-3">
                <ShoppingCart className="w-8 h-8 text-[#fbd700]" />
              </div>
              <h2 className="text-2xl md:text-3xl font-black text-white mb-3 tracking-tight">لا توجد عروض ترويجية نشطة حالياً</h2>
              <p className="text-sm md:text-base text-slate-400 font-normal">نعمل باستمرار على إطلاق حزم تقنية وتسويقية متجددة، ترقبوا عروضنا القادمة قريباً!</p>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

