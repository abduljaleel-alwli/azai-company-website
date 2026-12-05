import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, CheckCircle2, Wifi, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';

export const OfflinePage: React.FC = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleTestConnection = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      if (navigator.onLine) {
        setIsOnline(true);
      }
    }, 800);
  };

  return (
    <>
      <SeoHead
        title="انقطاع الاتصال بالإنترنت"
        robots="noindex, nofollow"
      />
      {isOnline ? (
        <div className="min-h-[80vh] flex items-center justify-center p-4 font-sans" dir="rtl">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-8 max-w-md w-full border border-emerald-100 shadow-xl text-center"
          >
            <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto mb-4 animate-bounce" />
            <h2 className="text-xl font-black text-slate-900 mb-2">تم استعادة الاتصال بالإنترنت!</h2>
            <p className="text-slate-500 text-xs mb-6 font-semibold">يمكنك الآن مواصلة تصفح خدمات وتطبيقات المنصة بسهولة.</p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-xs rounded-xl shadow-md cursor-pointer border border-[#fbd700]/30 transition-all"
            >
              تحديث الصفحة الآن
            </button>
          </motion.div>
        </div>
      ) : (
        <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-6 font-sans" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-md w-full bg-white rounded-3xl border border-slate-200/90 shadow-2xl p-6 sm:p-10 text-center relative overflow-hidden"
      >
        <div className="w-20 h-20 bg-slate-100 border border-slate-200 rounded-3xl flex items-center justify-center mx-auto mb-6 text-slate-700 shadow-sm">
          <WifiOff className="w-10 h-10 text-slate-600" />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-black mb-4">
          <ShieldAlert className="w-4 h-4 text-slate-500" />
          <span>انقطاع شبكة الاتصال المحلية</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3 tracking-tight">
          تعذر الاتصال بالشبكة!
        </h1>

        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed max-w-xs mx-auto mb-8 font-medium">
          يبدو أن شبكة الإنترنت منقطعة حالياً. يرجى التحقق من اتصال المودم أو بيانات الهاتف المحمول ثم إعادة المحاولة.
        </p>

        <button
          onClick={handleTestConnection}
          disabled={checking}
          className="w-full py-3.5 px-6 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-xs sm:text-sm rounded-2xl transition-all shadow-lg border border-[#fbd700]/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {checking ? (
            <RefreshCw className="w-4 h-4 animate-spin text-[#fbd700]" />
          ) : (
            <Wifi className="w-4 h-4 text-[#fbd700]" />
          )}
          <span>{checking ? "جاري الفحص..." : "إعادة فحص الاتصال"}</span>
        </button>
      </motion.div>
    </div>
    )}
    </>
  );
};
