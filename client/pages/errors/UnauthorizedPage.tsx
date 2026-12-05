import React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { LogIn, UserPlus, ArrowRight, Home, Shield, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';

export const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLoginRedirect = () => {
    const redirectUrl = encodeURIComponent(location.pathname + location.search);
    navigate(`/login?redirect=${redirectUrl}`);
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-6 font-sans" dir="rtl">
      <SeoHead
        title="تسجيل الدخول مطلوب 401"
        robots="noindex, nofollow"
      />
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-md w-full bg-white rounded-3xl border border-slate-200/90 shadow-2xl p-6 sm:p-10 relative overflow-hidden text-center"
      >
        {/* Decorative Light Blob */}
        <div className="absolute -top-20 -left-20 w-48 h-48 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Lock Icon */}
        <div className="w-20 h-20 bg-amber-50 border border-amber-200/80 rounded-3xl flex items-center justify-center mx-auto mb-6 text-amber-600 shadow-sm">
          <Lock className="w-10 h-10" />
        </div>

        {/* Status Badge */}
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-black mb-4">
          <Shield className="w-4 h-4 text-amber-600" />
          <span>رمز الخطأ: 401 | تسجيل الدخول مطلوب</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3 tracking-tight">
          يلزم تسجيل الدخول لمتابعة التصفح
        </h1>

        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed max-w-sm mx-auto mb-8 font-medium">
          عذراً، هذه الصفحة أو الخدمة متاحة فقط للأعضاء المسجلين. يرجى تسجيل الدخول بحسابك أو إنشاء حساب جديد للوصول لمحتوياتك.
        </p>

        {/* Primary Action Buttons */}
        <div className="space-y-3 mb-6">
          <button
            onClick={handleLoginRedirect}
            className="w-full py-3.5 px-6 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-xs sm:text-sm rounded-2xl transition-all shadow-md border border-[#fbd700]/30 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-[#fbd700]" />
            <span>تسجيل الدخول الآن</span>
          </button>

          <Link
            to="/register"
            className="w-full py-3.5 px-6 bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-bold text-xs sm:text-sm rounded-2xl transition-all flex items-center justify-center gap-2"
          >
            <UserPlus className="w-4 h-4 text-slate-600" />
            <span>إنشاء حساب جديد</span>
          </Link>
        </div>

        {/* Secondary Navigation */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-500">
          <button
            onClick={() => navigate(-1)}
            className="hover:text-slate-900 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للخلف</span>
          </button>

          <Link to="/" className="hover:text-slate-900 transition-colors flex items-center gap-1">
            <Home className="w-3.5 h-3.5" />
            <span>الصفحة الرئيسية</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
};
