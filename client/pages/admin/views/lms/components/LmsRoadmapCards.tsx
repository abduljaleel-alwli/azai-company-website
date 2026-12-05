import React from "react";
import { Milestone, BrainCircuit, Sparkles, Clock, ArrowRight, ShieldCheck, HelpCircle } from "lucide-react";

export const LmsRoadmapCards: React.FC = () => {
  return (
    <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 rounded-2xl p-6 text-white shadow-lg border border-indigo-800/40 relative overflow-hidden my-6">
      {/* Background Decorative Accents */}
      <div className="absolute -top-12 -left-12 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-indigo-700/40 relative z-10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-base text-white flex items-center gap-2">
              <span>خارطة التوسعات القادمة للتعليم (Roadmap)</span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold border border-indigo-500/30">
                ميزات قيد التطوير
              </span>
            </h3>
            <p className="text-xs text-indigo-200/70 mt-0.5">
              تم نقل أدوات التقييم والمسارات المتقدمة إلى هذا المكان المخصص لمنع الازدحام في شجرة القائمة الجانبية.
            </p>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5 relative z-10">
        {/* Card 1: منظم المسارات التعليمية */}
        <div className="bg-slate-800/60 hover:bg-slate-800/80 backdrop-blur-md p-5 rounded-xl border border-indigo-500/20 transition-all flex flex-col justify-between group">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 group-hover:scale-105 transition-transform">
                <Milestone className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 text-[11px] font-bold border border-indigo-500/30 flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-indigo-400" />
                <span>قريباً في الإصدار القادم</span>
              </span>
            </div>

            <div>
              <h4 className="font-extrabold text-sm text-white group-hover:text-indigo-300 transition-colors">
                منظم المسارات التعليمية (Learning Tracks)
              </h4>
              <p className="text-xs text-slate-300/80 mt-1.5 leading-relaxed">
                تجميع الكورسات والمساقات المتقاربة في مسارات مهارية متكاملة (Career Tracks)، مع تحديد الشروط التجميعية ومتطلبات الفتح المتسلسل للكورسات.
              </p>
            </div>

            <div className="pt-2">
              <span className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider block mb-2">
                الميزات المخطط إطلاقها:
              </span>
              <ul className="text-xs text-slate-300 space-y-1.5">
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                  <span>تخطيط المسار الوظيفي وتحديد متطلبات فتح الكورس السابق.</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                  <span>إصدار شهادات دبلومة تخصصية عند اكتمال المسار بالكامل.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Card 2: مدير الاختبارات والتقييم */}
        <div className="bg-slate-800/60 hover:bg-slate-800/80 backdrop-blur-md p-5 rounded-xl border border-indigo-500/20 transition-all flex flex-col justify-between group">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="p-3 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 group-hover:scale-105 transition-transform">
                <BrainCircuit className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 text-[11px] font-bold border border-purple-500/30 flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-purple-400" />
                <span>قريباً في الإصدار القادم</span>
              </span>
            </div>

            <div>
              <h4 className="font-extrabold text-sm text-white group-hover:text-purple-300 transition-colors">
                مدير الاختبارات والتقييم (Quizzes & Assessment)
              </h4>
              <p className="text-xs text-slate-300/80 mt-1.5 leading-relaxed">
                أنظمة تقييم متطورة تشمل بنك أسئلة شاملاً، اختبارات متدرجة الصعوبة بوقت محدد، وتصحيحاً آلياً مشروطاً لمنح الشهادات الأكاديمية.
              </p>
            </div>

            <div className="pt-2">
              <span className="text-[11px] font-bold text-purple-300 uppercase tracking-wider block mb-2">
                الميزات المخطط إطلاقها:
              </span>
              <ul className="text-xs text-slate-300 space-y-1.5">
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                  <span>بنك أسئلة متكامل (Multiple Choice, Essay, True/False).</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                  <span>ربط نسبة النجاح في الاختبار شرطاً لإصدار شهادة الدورة.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
