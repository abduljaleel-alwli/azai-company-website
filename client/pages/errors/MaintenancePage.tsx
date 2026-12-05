import React, { useState } from 'react';
import { Wrench, Clock, RefreshCw, Shield, CheckCircle2, PhoneCall } from 'lucide-react';
import { motion } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';

export const MaintenancePage: React.FC = () => {
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        setStatusMessage('تم الانتهاء من أعمال الصيانة! جاري التوجيه...');
        setTimeout(() => {
          window.location.href = '/';
        }, 1200);
      } else {
        setStatusMessage('أعمال الترقية والصيانة مستمرة حالياً. شكرًا لانتظارك.');
      }
    } catch {
      setStatusMessage('أعمال الترقية والصيانة مستمرة حالياً. شكرًا لانتظارك.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center p-4 sm:p-6 font-sans" dir="rtl">
      <SeoHead
        title="وضع الصيانة الدورية"
        robots="noindex, nofollow"
      />
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-xl w-full bg-slate-800/80 backdrop-blur-md rounded-3xl border border-slate-700/80 shadow-2xl p-6 sm:p-10 text-center relative overflow-hidden"
      >
        {/* Glow Accent */}
        <div className="absolute -top-32 -right-32 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Maintenance Badge Icon */}
        <div className="w-20 h-20 bg-amber-500/10 border border-amber-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 text-amber-400 shadow-inner">
          <Wrench className="w-10 h-10 animate-pulse" />
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-700/80 border border-slate-600 text-amber-300 text-xs font-bold mb-4">
          <Shield className="w-4 h-4 text-amber-400" />
          <span>وضع الصيانة والترقية الدورية</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-white mb-3 tracking-tight">
          المنظومة قيد الصيانة والتحسين الآن
        </h1>

        <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-md mx-auto mb-6 font-medium">
          نقوم حالياً بإجراء تحديثات أمنية وتسريع أداء خوادم المنصة لتقديم أفضل تجربة لك. سنعود للعمل بكامل طاقتنا في أقرب وقت.
        </p>

        {/* Status Indicator Card */}
        <div className="bg-slate-900/80 border border-slate-700 rounded-2xl p-4 mb-6 text-right space-y-2 text-xs">
          <div className="flex justify-between items-center text-slate-400">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" /> الوقت المتوقع للعودة:
            </span>
            <span className="font-extrabold text-amber-300">خلال دقائق معدودة</span>
          </div>
          <div className="flex justify-between items-center text-slate-400 pt-1 border-t border-slate-800">
            <span>حالة النظام:</span>
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> حماية البيانات آمنة 100%
            </span>
          </div>
        </div>

        {statusMessage && (
          <div className="mb-6 p-3 bg-slate-900 border border-amber-500/30 text-amber-300 rounded-xl text-xs font-bold">
            {statusMessage}
          </div>
        )}

        {/* Primary Action Button */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={handleCheckStatus}
            disabled={checking}
            className="w-full sm:w-auto px-6 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? "جاري فحص الاتصال..." : "التحقق من حالة التشغيل"}</span>
          </button>

          <a
            href="https://wa.me/"
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto px-6 py-3.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2"
          >
            <PhoneCall className="w-4 h-4 text-emerald-400" />
            <span>الدعم الفني الطارئ</span>
          </a>
        </div>
      </motion.div>
    </div>
  );
};
