import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  FileQuestion, 
  Home, 
  ArrowRight, 
  Search, 
  ShoppingBag, 
  GraduationCap, 
  HelpCircle, 
  Send, 
  CheckCircle2, 
  ShieldAlert,
  Compass
} from 'lucide-react';
import { motion } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';
import { Portal } from '@client/components/Portal';

interface NotFoundPageProps {
  scope?: 'public' | 'admin' | 'dashboard';
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ scope = 'public' }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [reported, setReported] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [reportNotes, setReportNotes] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (scope === 'admin') {
      navigate(`/admin/products?search=${encodeURIComponent(searchQuery)}`);
    } else {
      navigate(`/shop?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  const handleSendReport = (e: React.FormEvent) => {
    e.preventDefault();
    setIsReporting(true);
    setTimeout(() => {
      setIsReporting(false);
      setReported(true);
      setTimeout(() => {
        setShowReportModal(false);
        setReported(false);
        setReportNotes('');
      }, 2000);
    }, 600);
  };

  const getHomePath = () => {
    if (scope === 'admin') return '/admin';
    if (scope === 'dashboard') return '/dashboard';
    return '/';
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6 md:p-10 font-sans" dir="rtl">
      <SeoHead
        title="الصفحة غير موجودة 404"
        robots="noindex, nofollow"
      />
      <motion.div 
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-2xl w-full bg-white rounded-3xl border border-slate-200/90 shadow-xl p-6 sm:p-10 relative overflow-hidden text-center"
      >
        {/* Background Decorative Element */}
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-[#fbd700]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-60 h-60 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Status Header Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold mb-6">
          <FileQuestion className="w-4 h-4 text-amber-600" />
          <span>رمز الخطأ: 404 | الصفحة غير موجودة</span>
        </div>

        {/* Visual 404 Display */}
        <div className="relative my-2 flex justify-center items-center">
          <span className="text-7xl sm:text-9xl font-black tracking-tight text-slate-100 select-none">
            404
          </span>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-amber-50 border border-amber-200/60 rounded-3xl flex items-center justify-center text-[#0e0e0e] shadow-sm">
              <Compass className="w-10 h-10 sm:w-12 sm:h-12 animate-pulse text-[#0e0e0e]" />
            </div>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-4 mb-2 tracking-tight">
          عذراً، هذه الصفحة غير مسارها أو لا وجود لها!
        </h1>

        <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-lg mx-auto mb-8 font-medium">
          الرابط الذي حاولت الوصول إليه ربما تم حذفه، أو تغيير اسمه، أو أنك أدخلت عنواناً غير صحيح.
        </p>

        {/* Quick Search Bar */}
        <form onSubmit={handleSearch} className="max-w-md mx-auto mb-8 relative">
          <div className="relative flex items-center">
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={scope === 'admin' ? "ابحث في اللوحة عن المبيعات أو المنتجات..." : "ابحث عن الدورات، المنتجات، أو الخدمات..."}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-3.5 pr-11 pl-28 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#fbd700]/50 focus:border-[#fbd700] transition-all font-medium"
            />
            <Search className="w-5 h-5 text-slate-400 absolute right-3.5 pointer-events-none" />
            <button
              type="submit"
              className="absolute left-2 top-2 bottom-2 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-xs px-4 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-[#fbd700]/30"
            >
              <span>بحث</span>
            </button>
          </div>
        </form>

        {/* Quick Access Links */}
        <div className="border-t border-slate-100 pt-6 mb-8">
          <p className="text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-4">
            صفحات مقترحة قد تهمك
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Link 
              to={getHomePath()} 
              className="flex items-center justify-center gap-2 p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200/60 rounded-2xl text-xs font-bold text-slate-700 transition-all"
            >
              <Home className="w-4 h-4 text-[#0e0e0e]" />
              <span>الرئيسية</span>
            </Link>

            <Link 
              to="/shop" 
              className="flex items-center justify-center gap-2 p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200/60 rounded-2xl text-xs font-bold text-slate-700 transition-all"
            >
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span>المتجر</span>
            </Link>

            <Link 
              to="/courses" 
              className="flex items-center justify-center gap-2 p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200/60 rounded-2xl text-xs font-bold text-slate-700 transition-all"
            >
              <GraduationCap className="w-4 h-4 text-amber-600" />
              <span>الدورات</span>
            </Link>

            <Link 
              to="/contact" 
              className="flex items-center justify-center gap-2 p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200/60 rounded-2xl text-xs font-bold text-slate-700 transition-all"
            >
              <HelpCircle className="w-4 h-4 text-slate-700" />
              <span>الدعم الفني</span>
            </Link>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto px-6 py-3 bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للصفحة السابقة</span>
          </button>

          <Link
            to={getHomePath()}
            className="w-full sm:w-auto px-6 py-3 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 shadow-md border border-[#fbd700]/30"
          >
            <Home className="w-4 h-4 text-[#fbd700]" />
            <span>الذهاب للرئيسية</span>
          </Link>

          <button
            onClick={() => setShowReportModal(true)}
            className="w-full sm:w-auto px-4 py-3 text-slate-500 hover:text-slate-800 font-semibold text-xs transition-colors cursor-pointer underline underline-offset-4"
          >
            الإبلاغ عن رابط مفقود
          </button>
        </div>
      </motion.div>

      {/* Report Modal */}
      {showReportModal && (
        <Portal>
          <div className="fixed inset-0 z-[99995] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 relative text-right"
            >
              <div className="flex items-center gap-3 mb-4 text-[#0e0e0e]">
                <div className="p-2.5 bg-amber-50 rounded-2xl border border-amber-200/60">
                  <ShieldAlert className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-lg">الإبلاغ عن رابط معطوب</h3>
                  <p className="text-slate-500 text-xs font-medium">ساعدنا في تحسين تجربة الملاحة في المنصة</p>
                </div>
              </div>

              {reported ? (
                <div className="py-8 text-center text-emerald-600 space-y-2">
                  <CheckCircle2 className="w-12 h-12 mx-auto animate-bounce" />
                  <p className="font-bold text-sm text-slate-900">شكرًا لك! تم استلام بلاغك بنجاح وسيتم علاجه.</p>
                </div>
              ) : (
                <form onSubmit={handleSendReport} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      الرابط المفقود
                    </label>
                    <input 
                      type="text" 
                      readOnly 
                      value={window.location.href}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono text-slate-600 dir-ltr select-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      تفاصيل إضافية (اختياري)
                    </label>
                    <textarea 
                      rows={3}
                      value={reportNotes}
                      onChange={(e) => setReportNotes(e.target.value)}
                      placeholder="كيف وصلت إلى هنا أو ما الذي كنت تبحث عنه؟"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#fbd700]/50 focus:border-[#fbd700]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowReportModal(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={isReporting}
                      className="px-5 py-2.5 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer shadow-sm border border-[#fbd700]/30 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5 text-[#fbd700]" />
                      <span>{isReporting ? "جاري الإرسال..." : "إرسال البلاغ"}</span>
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
