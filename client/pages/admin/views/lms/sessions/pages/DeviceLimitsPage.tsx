import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Laptop,
  ShieldCheck,
  Save,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Tv,
  Zap,
  Lock,
  LogOut,
  Fingerprint,
  Globe,
  Plus,
  Minus,
  Check,
  X,
  Info,
  ShieldAlert,
  RotateCcw,
} from "lucide-react";
import {
  useDeviceLimits,
  updateDeviceLimits,
} from "../sessions.service.js";

export const DeviceLimitsPage: React.FC = () => {
  // Global policy form states
  const [maxWeb, setMaxWeb] = useState<number>(2);
  const [maxStream, setMaxStream] = useState<number>(1);
  const [actionOnExceed, setActionOnExceed] = useState<string>("EVICT_OLDEST");
  const [enforceFingerprint, setEnforceFingerprint] = useState<boolean>(true);
  const [strictIpShift, setStrictIpShift] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // SWR Hook for policy configuration
  const {
    policy,
    isLoading: loading,
    isValidating,
    mutate: reloadData,
  } = useDeviceLimits();

  // Synchronize policy state when loaded from server
  useEffect(() => {
    if (policy && Object.keys(policy).length > 0) {
      setMaxWeb(policy.maxConcurrentWebSessions ?? 2);
      setMaxStream(policy.maxConcurrentStreamSessions ?? 1);
      setActionOnExceed(policy.actionOnExceed || "EVICT_OLDEST");
      setEnforceFingerprint(policy.enforceDeviceFingerprint ?? true);
      setStrictIpShift(policy.strictIpShiftCheck ?? false);
    }
  }, [policy]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setMsg(null);
      await updateDeviceLimits({
        maxConcurrentWebSessions: maxWeb,
        maxConcurrentStreamSessions: maxStream,
        actionOnExceed,
        enforceDeviceFingerprint: enforceFingerprint,
        strictIpShiftCheck: strictIpShift,
      } as any);
      setMsg({ type: "success", text: "تم حفظ سياسة حدود الأجهزة في قاعدة البيانات بنجاح!" });
      await reloadData();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل حفظ السياسة" });
    } finally {
      setSaving(false);
    }
  };

  // Compute security posture score for visual admin feedback
  const securityScore = React.useMemo(() => {
    let score = 50;
    if (maxWeb === 1) score += 20;
    else if (maxWeb <= 2) score += 10;
    if (maxStream === 1) score += 15;
    if (enforceFingerprint) score += 10;
    if (strictIpShift) score += 10;
    if (actionOnExceed === "BLOCK_NEW") score += 5;
    return Math.min(100, score);
  }, [maxWeb, maxStream, enforceFingerprint, strictIpShift, actionOnExceed]);

  return (
    <div className="space-y-4 sm:space-y-6 dir-rtl text-slate-800 font-sans px-2 sm:px-0" id="device-limits-page">
      {/* Executive Hero Banner Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 border border-slate-200/90 shadow-xs relative overflow-hidden">
        {/* Subtle Gradient Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-indigo-600 to-amber-500 absolute top-0 right-0 left-0" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 relative z-10">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] sm:text-xs font-black border border-rose-200/70 shadow-2xs">
                <Laptop className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Zero-Trust Concurrent Device Control</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs font-extrabold border border-emerald-200/70">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>حماية المحتوى ضد المشاركة</span>
              </span>

              {isValidating && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold border border-indigo-200/60 animate-pulse">
                  <RefreshCw className="w-3 h-3 animate-spin text-indigo-600" />
                  <span>مزامنة الخادم...</span>
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight leading-tight">
              إعدادات حدود الأجهزة والشاشات المتزامنة
            </h1>

            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-medium">
              تتيح لك هذه اللوحة ضبط السياسة العامة والتحكم بالحدود المتزامنة للأجهزة والشاشات وإعدادات الأمان ومنع مشاركة الحسابات على مستوى المنصة.
            </p>
          </div>

          {/* Quick Security Posture Metric Badge */}
          <div className="bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 flex items-center gap-3.5 shrink-0 self-start lg:self-center">
            <div className="relative flex items-center justify-center">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center font-black text-base text-slate-900 shadow-2xs">
                {securityScore}%
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-xs font-black text-slate-900">
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>مستوى الحماية</span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                {securityScore >= 80 ? "أمان مرتفع جداً" : securityScore >= 60 ? "أمان متوازن" : "أمان قياسي"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Floating System Notification Toast */}
      <AnimatePresence>
        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-between gap-3 border shadow-md ${
              msg.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900 shadow-emerald-500/5"
                : "bg-rose-50 border-rose-200 text-rose-900 shadow-rose-500/5"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {msg.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span className="leading-snug">{msg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMsg(null)}
              className="p-1 rounded-lg hover:bg-black/5 text-slate-500 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Policy Controls Form */}
      {loading ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-8 border border-slate-200/80 shadow-2xs text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 mx-auto flex items-center justify-center border border-rose-100 animate-bounce">
            <RefreshCw className="w-6 h-6 animate-spin" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-900">جاري استرجاع إعدادات حدود الأجهزة من الخادم...</h3>
            <p className="text-xs text-slate-500 mt-1">يتم تحميل السياسات العامة المطبقة على قاعدة البيانات</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Section 1: Numerical Session Limits Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Limit Card 1: Web Concurrent Sessions */}
            <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-4 relative overflow-hidden group hover:border-indigo-300 transition-all">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
                    <Laptop className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                      جلسات المتصفح والتطبيق (Web Concurrent Sessions)
                    </h3>
                    <p className="text-xs text-slate-500">
                      الحد الأقصى لعدد المتصفحات المسموح بفتحها في نفس الوقت لحساب الطالب
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-2">
                <div className="space-y-1">
                  <span className="text-xs text-slate-500 font-medium block">الحد الحالي:</span>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono flex items-baseline gap-1">
                    <span>{maxWeb}</span>
                    <span className="text-xs font-sans text-slate-500 font-bold">أجهزة</span>
                  </div>
                </div>

                {/* Stepper Controls */}
                <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setMaxWeb((v) => Math.max(1, v - 1))}
                    className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center transition-all cursor-pointer shadow-2xs active:scale-90"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-mono font-black text-sm text-slate-900">{maxWeb}</span>
                  <button
                    type="button"
                    onClick={() => setMaxWeb((v) => Math.min(10, v + 1))}
                    className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center transition-all cursor-pointer shadow-2xs active:scale-90"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Preset Badges */}
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-slate-400 font-medium">خيارات سريعة:</span>
                {[1, 2, 3, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMaxWeb(num)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer border ${
                      maxWeb === num
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {/* Limit Card 2: Stream Concurrent Video Playback */}
            <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-4 relative overflow-hidden group hover:border-rose-300 transition-all">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 shrink-0">
                    <Tv className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                      بث الفيديو والمشاهدة الحية (Stream Concurrent Playback)
                    </h3>
                    <p className="text-xs text-slate-500">
                      الحد الأقصى للشاشات المسموح لها بمشاهدة الفيديو والبث المباشر في نفس اللحظة
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-2">
                <div className="space-y-1">
                  <span className="text-xs text-slate-500 font-medium block">الحد الحالي:</span>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono flex items-baseline gap-1">
                    <span>{maxStream}</span>
                    <span className="text-xs font-sans text-slate-500 font-bold">شاشة</span>
                  </div>
                </div>

                {/* Stepper Controls */}
                <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setMaxStream((v) => Math.max(1, v - 1))}
                    className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center transition-all cursor-pointer shadow-2xs active:scale-90"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-mono font-black text-sm text-slate-900">{maxStream}</span>
                  <button
                    type="button"
                    onClick={() => setMaxStream((v) => Math.min(5, v + 1))}
                    className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center transition-all cursor-pointer shadow-2xs active:scale-90"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Preset Badges */}
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-slate-400 font-medium">خيارات سريعة:</span>
                {[1, 2, 3].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMaxStream(num)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer border ${
                      maxStream === num
                        ? "bg-rose-600 text-white border-rose-600 shadow-2xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 2: Action Strategy on Exceed */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                  استراتيجية التعامل عند تجاوز الحد المسموح (Action Strategy on Exceed)
                </h3>
                <p className="text-xs text-slate-500">
                  حدد الإجراء التلقائي الصارم الذي يتخذه السيرفر عند دخول جهاز جديد يتجاوز العدد المحدد
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {/* Strategy 1: EVICT_OLDEST */}
              <div
                onClick={() => setActionOnExceed("EVICT_OLDEST")}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between gap-3 ${
                  actionOnExceed === "EVICT_OLDEST"
                    ? "border-indigo-600 bg-indigo-50/40 shadow-xs"
                    : "border-slate-200/80 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        actionOnExceed === "EVICT_OLDEST"
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {actionOnExceed === "EVICT_OLDEST" && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="font-extrabold text-xs sm:text-sm text-slate-900">
                      إنهاء الجلسة الأقدم (Evict Oldest Session)
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black">
                    مستحسن للطلاب
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  يسمح للجهاز الجديد بالدخول ويقوم السيرفر فوراً بإسقاط وإبطال أقدم توكن جلسة نشط للمستخدم تلقائياً دون إزعاج الطالب.
                </p>
              </div>

              {/* Strategy 2: BLOCK_NEW */}
              <div
                onClick={() => setActionOnExceed("BLOCK_NEW")}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between gap-3 ${
                  actionOnExceed === "BLOCK_NEW"
                    ? "border-rose-600 bg-rose-50/40 shadow-xs"
                    : "border-slate-200/80 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        actionOnExceed === "BLOCK_NEW"
                          ? "border-rose-600 bg-rose-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {actionOnExceed === "BLOCK_NEW" && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="font-extrabold text-xs sm:text-sm text-slate-900">
                      حظر الجهاز الجديد (Block New Device Login)
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black">
                    حماية قصوى
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  يمنع أي جهاز جديد من الدخول ويعرض تنبيه أمان للطالب يطالبه بتسجيل الخروج من الأجهزة السابقة أولاً.
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Hardening Switches */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-800 flex items-center justify-center border border-slate-200 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                  إعدادات الأمان والتثبيت الجغرافي الصارم (Hardening & Geo-Lock Settings)
                </h3>
                <p className="text-xs text-slate-500">
                  تفعيل مفاتيح التشفير المتقدمة للتحقق من البصمة وبصمة المتصفح
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {/* Switch 1: Device Fingerprint */}
              <div
                onClick={() => setEnforceFingerprint(!enforceFingerprint)}
                className="p-4 rounded-2xl bg-slate-50/70 hover:bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4 transition-all cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white text-slate-700 flex items-center justify-center border border-slate-200 shrink-0 mt-0.5">
                    <Fingerprint className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="font-extrabold text-xs sm:text-sm text-slate-900 block">
                      ربط وتوثيق بصمة الجهاز (Device Fingerprint Hardening)
                    </span>
                    <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                      ربط جلسة الطالب بخصائص الجهاز والمتصفح لمنع استخدام التوكنات المسروقة على أجهزة أخرى.
                    </p>
                  </div>
                </div>

                <div
                  className={`w-12 h-6 rounded-full transition-colors relative shrink-0 p-1 ${
                    enforceFingerprint ? "bg-emerald-600" : "bg-slate-300"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white shadow-md transform transition-transform ${
                      enforceFingerprint ? "-translate-x-6" : "translate-x-0"
                    }`}
                  />
                </div>
              </div>

              {/* Switch 2: Strict IP Shift */}
              <div
                onClick={() => setStrictIpShift(!strictIpShift)}
                className="p-4 rounded-2xl bg-slate-50/70 hover:bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4 transition-all cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white text-slate-700 flex items-center justify-center border border-slate-200 shrink-0 mt-0.5">
                    <Globe className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="font-extrabold text-xs sm:text-sm text-slate-900 block">
                      رصد القفز الجغرافي الفوري وعناوين IP (Strict IP Geo-Shift Alert)
                    </span>
                    <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                      تنبيه وإبطال الجلسة في حال تغير عنوان الـ IP بشكل مفاجئ أثناء المشاهدة الحية (المجاورين أو شبكات VPN).
                    </p>
                  </div>
                </div>

                <div
                  className={`w-12 h-6 rounded-full transition-colors relative shrink-0 p-1 ${
                    strictIpShift ? "bg-emerald-600" : "bg-slate-300"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white shadow-md transform transition-transform ${
                      strictIpShift ? "-translate-x-6" : "translate-x-0"
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Form Save Action Bar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <Info className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>سيتم تطبيق جميع التعديلات فوراً على كافة حسابات الطلاب والجلسات القادمة.</span>
            </div>

            <button
              type="submit"
              disabled={saving}
              id="save-device-limits-btn"
              className="w-full sm:w-auto px-7 py-3 bg-slate-900 hover:bg-black text-white rounded-2xl text-xs font-black transition-all shadow-md active:scale-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin text-rose-400" /> : <Save className="w-4 h-4 text-rose-400" />}
              <span>حفظ التغييرات في قاعدة البيانات</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default DeviceLimitsPage;
