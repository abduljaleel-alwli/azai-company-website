import React from "react";
import { Lock, Sparkles, Clock, Ban, GitFork, Layers, CheckCircle2 } from "lucide-react";

export const TrackBuilderPage: React.FC = () => {
  return (
    <div className="relative min-h-[500px] dir-rtl select-none overflow-hidden rounded-2xl border border-amber-300/80 shadow-lg" id="track-builder-page">
      {/* Background Blurred Content Layer */}
      <div className="filter blur-md opacity-30 pointer-events-none p-6 space-y-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200">
          <h2 className="text-2xl font-bold text-slate-800">منظم المسارات التعليمية</h2>
          <p className="text-sm text-slate-500">تخطيط وتجميع الكورسات والمسارات الشاملة للطلاب</p>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="h-32 bg-slate-200 rounded-xl"></div>
          <div className="h-32 bg-slate-200 rounded-xl"></div>
          <div className="h-32 bg-slate-200 rounded-xl"></div>
        </div>
      </div>

      {/* Full-Cover Overwrite Blur & Lock Overlay */}
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xl z-50 flex items-center justify-center p-6">
        <div className="bg-white/95 backdrop-blur-2xl rounded-3xl p-8 max-w-lg w-full text-center space-y-6 border border-amber-300 shadow-2xl relative overflow-hidden">
          <div className="h-2 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 absolute top-0 right-0 left-0" />

          {/* Lock Icon Badge */}
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center mx-auto shadow-xl shadow-amber-500/30 ring-8 ring-amber-100">
            <Lock className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black">
              <Ban className="w-3.5 h-3.5 text-amber-700" />
              <span>قسم معطل بالكامل • Disabled Section</span>
            </span>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center justify-center gap-2">
              <GitFork className="w-6 h-6 text-amber-600" />
              <span>منظم المسارات التعليمية</span>
            </h2>
            <p className="text-slate-600 text-xs leading-relaxed font-semibold">
              تم إيقاف دخول واستخدام هذا القسم بشكل كامل وحاسم. لا يمكن الوصول لأي أداة أو إنشاء مسارات حالياً.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-4 text-right space-y-2 text-xs">
            <div className="font-bold text-amber-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>يجري تطوير المحرك الجديد:</span>
            </div>
            <ul className="text-slate-600 space-y-1 pr-4 list-disc text-[11px]">
              <li>ربط تسلسلي ذكي بين المساقات المتطلب السابق.</li>
              <li>خطط تعليمية مخصصة حسب التخصص والفرع.</li>
              <li>تتبع نسبي متقدم لنسبة إنجاز المسار ككل.</li>
            </ul>
          </div>

          <div className="pt-2">
            <span className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-amber-400 font-extrabold text-xs rounded-xl shadow-md border border-slate-800">
              <Clock className="w-4 h-4 text-amber-400 animate-spin" />
              <span>قريباً جداً • Coming Soon</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrackBuilderPage;
