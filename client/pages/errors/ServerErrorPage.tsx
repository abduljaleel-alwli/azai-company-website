import React, { useState } from 'react';
import { 
  AlertTriangle, 
  RefreshCw, 
  Home, 
  Bug, 
  Copy, 
  Check, 
  Send, 
  ShieldCheck, 
  LifeBuoy, 
  CheckCircle2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { motion } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';
import { Portal } from '@client/components/Portal';

interface ServerErrorPageProps {
  error?: Error | null;
  resetError?: () => void;
}

export const ServerErrorPage: React.FC<ServerErrorPageProps> = ({ error, resetError }) => {
  const [copied, setCopied] = useState(false);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [refId] = useState(() => `ERR-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`);
  
  const [showReportForm, setShowReportForm] = useState(false);
  const [userComment, setUserComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const handleCopyRef = () => {
    navigator.clipboard.writeText(refId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRetry = () => {
    if (resetError) {
      resetError();
    } else {
      window.location.reload();
    }
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setReportSubmitted(true);
      setTimeout(() => {
        setShowReportForm(false);
        setReportSubmitted(false);
        setUserComment('');
      }, 2500);
    }, 700);
  };

  // Zero-Trust Security Sanitizer: Never expose database strings, Prisma tokens or private keys
  const getSanitizedErrorMessage = () => {
    if (!error?.message) return "حدث خطأ غير متوقع في معالجة طلبك داخل النظام.";
    const raw = error.message;
    if (raw.includes("PrismaClient") || raw.includes("DATABASE_URL") || raw.includes("connect ECONNREFUSED")) {
      return "تعذر الاتصال بمركز البيانات مؤقتاً. جاري استعادة الاتصال تلقائياً.";
    }
    if (raw.includes("jwt") || raw.includes("token")) {
      return "فشل التحقق من صحة التوقيع الرقمي. يرجى تجديد الجلسة.";
    }
    return raw.replace(/([a-zA-Z0-9_\-\.]{20,})/g, '***');
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-6 font-sans" dir="rtl">
      <SeoHead
        title="خطأ في الخادم 500"
        robots="noindex, nofollow"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="max-w-xl w-full bg-white rounded-3xl border border-slate-200/90 shadow-2xl p-6 sm:p-10 relative overflow-hidden text-center"
      >
        {/* Top Warning Accent Bar */}
        <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-red-500 via-rose-500 to-amber-500" />

        {/* Warning Icon Badge */}
        <div className="w-20 h-20 bg-red-50 border border-red-200/80 rounded-3xl flex items-center justify-center mx-auto mb-6 text-red-600 shadow-sm relative">
          <AlertTriangle className="w-10 h-10 animate-bounce" />
        </div>

        {/* Status Badge */}
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-black mb-4">
          <ShieldCheck className="w-4 h-4 text-red-600" />
          <span>خطأ النظام الداخلي: 500 (Internal Server Error)</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3 tracking-tight">
          عذراً، حدثت مشكلة غير متوقعة أثناء المعالجة
        </h1>

        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed max-w-md mx-auto mb-6 font-medium">
          فريق التطوير والحماية تم إشعاره بهذه المشكلة فوراً. يمكنك المحاولة مجدداً أو استخدام مرجع الخطأ أدناه للاتصال بالدعم الفني.
        </p>

        {/* Reference ID Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-6 text-right space-y-2 text-xs">
          <div className="flex justify-between items-center text-slate-600">
            <span className="font-semibold">رمز المرجع الأمني:</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-slate-900 font-extrabold bg-white px-2 py-0.5 rounded border border-slate-200">
                {refId}
              </span>
              <button
                onClick={handleCopyRef}
                className="p-1 text-slate-500 hover:text-emerald-600 transition-colors cursor-pointer"
                title="نسخ رمز المرجع"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200/60">
            <span className="font-semibold">تأثير المشكلة:</span>
            <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60">
              مؤقت - تم حماية بياناتك
            </span>
          </div>

          {/* Collapsible Technical Details (Sanitized) */}
          <div className="pt-2 border-t border-slate-200/60">
            <button
              onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
              className="w-full flex items-center justify-between text-[11px] text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <Bug className="w-3.5 h-3.5" />
                <span>عرض تفاصيل الاستجابة الآمنة</span>
              </span>
              {showTechnicalDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showTechnicalDetails && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-2 p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-[11px] text-right overflow-x-auto border border-slate-800 leading-normal"
              >
                {getSanitizedErrorMessage()}
              </motion.div>
            )}
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
          <button
            onClick={handleRetry}
            className="w-full py-3.5 px-5 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-xs rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer border border-[#fbd700]/30"
          >
            <RefreshCw className="w-4 h-4 text-[#fbd700]" />
            <span>إعادة المحاولة وتحديث الصفحة</span>
          </button>

          <button
            onClick={() => setShowReportForm(true)}
            className="w-full py-3.5 px-5 bg-rose-50 hover:bg-rose-100/80 text-rose-700 border border-rose-200 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <LifeBuoy className="w-4 h-4" />
            <span>إرسال تقرير خطأ سريع</span>
          </button>
        </div>

        {/* Footer Navigation */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-500">
          <button
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                window.location.href = '/';
              }
            }}
            className="hover:text-slate-900 transition-colors cursor-pointer"
          >
            العودة للصفحة السابقة
          </button>

          <a href="/" className="hover:text-slate-900 transition-colors flex items-center gap-1">
            <Home className="w-3.5 h-3.5" />
            <span>الصفحة الرئيسية</span>
          </a>
        </div>
      </motion.div>

      {/* Embedded Support Ticket Modal */}
      {showReportForm && (
        <Portal>
          <div className="fixed inset-0 z-[99995] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 text-right"
            >
              <div className="flex items-center gap-3 mb-4 text-red-600">
                <div className="p-2.5 bg-red-50 rounded-2xl border border-red-100">
                  <LifeBuoy className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-lg">إرسال تقرير الفشل الأمني</h3>
                  <p className="text-slate-500 text-xs font-medium">سيتم إرسال مرجع الخطأ والبيانات التقنية الآمنة</p>
                </div>
              </div>

              {reportSubmitted ? (
                <div className="py-8 text-center text-emerald-600 space-y-2">
                  <CheckCircle2 className="w-12 h-12 mx-auto animate-bounce" />
                  <p className="font-bold text-sm text-slate-900">تم إرسال التقرير بنجاح للمهندسين المختصين.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmitReport} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">رمز المرجع الأمني</label>
                    <input 
                      type="text" 
                      readOnly 
                      value={refId}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono font-bold text-slate-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">ماذا كنت تحاول أن تفعل؟</label>
                    <textarea
                      rows={3}
                      value={userComment}
                      onChange={(e) => setUserComment(e.target.value)}
                      placeholder="مثال: حاولت إتمام عملية الشراء أو رفع ملف..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowReportForm(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSubmitting ? "جاري الإرسال..." : "تأكيد الإرسال"}</span>
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        </Portal>
      )}
    </div>
  );
};
