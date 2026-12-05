import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  ShieldAlert, 
  Lock, 
  ArrowRight, 
  UserCheck, 
  LogOut, 
  Home, 
  Key, 
  ShieldCheck, 
  Info,
  CheckCircle2
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '@client/context/AuthContext';
import { SeoHead } from '@client/components/SeoHead';

interface ForbiddenPageProps {
  requiredRole?: string;
  requiredPermission?: string;
}

export const ForbiddenPage: React.FC<ForbiddenPageProps> = ({
  requiredRole = 'مدير النظام (Super Admin)',
  requiredPermission
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [auditId] = useState(() => `SEC-403-${Math.floor(100000 + Math.random() * 900000)}`);
  const [copied, setCopied] = useState(false);
  const [requestSent, setRequestSent] = useState(false);

  const handleCopyAudit = () => {
    navigator.clipboard.writeText(auditId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRequestAccess = () => {
    setRequestSent(true);
    setTimeout(() => setRequestSent(false), 3000);
  };

  const handleSwitchAccount = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-6 font-sans" dir="rtl">
      <SeoHead
        title="حظر أمني 403"
        robots="noindex, nofollow"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="max-w-xl w-full bg-white rounded-3xl border border-rose-100 shadow-2xl p-6 sm:p-10 relative overflow-hidden text-center"
      >
        {/* Top Security Gradient Accent Bar */}
        <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-rose-500 via-amber-500 to-rose-700" />

        {/* Security Shield Icon */}
        <div className="w-20 h-20 bg-rose-50 border border-rose-200/80 rounded-3xl flex items-center justify-center mx-auto mb-6 text-rose-600 shadow-sm relative">
          <ShieldAlert className="w-10 h-10" />
          <div className="absolute -bottom-1 -right-1 bg-rose-600 text-white rounded-full p-1 shadow-md">
            <Lock className="w-4 h-4" />
          </div>
        </div>

        {/* Security Badge */}
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black mb-4">
          <ShieldCheck className="w-4 h-4" />
          <span>حظر أمني: 403 - وصول غير مصرح به</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3 tracking-tight">
          عذراً، لا تملك صلاحية الوصول لهذه الصفحة!
        </h1>

        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed max-w-md mx-auto mb-6 font-medium">
          هذا القسم محمي بقواعد الأمان والصلاحيات. يتطلب الوصول حيازة صلاحية <span className="font-extrabold text-slate-800">[{requiredPermission || requiredRole}]</span>.
        </p>

        {/* User Context & Audit Card */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 mb-6 text-right space-y-2 text-xs">
          <div className="flex justify-between items-center text-slate-600">
            <span className="font-semibold">الحساب الحالي:</span>
            <span className="font-bold text-slate-900">{user?.name || user?.email || 'غير مسجل الدخول'}</span>
          </div>
          <div className="flex justify-between items-center text-slate-600">
            <span className="font-semibold">الرتبة الممنوحة:</span>
            <span className="font-extrabold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
              {user?.role || 'زائر'}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200/60">
            <span className="font-semibold">رمز التدقيق الأمني (Audit ID):</span>
            <button
              onClick={handleCopyAudit}
              className="font-mono text-[11px] text-slate-700 hover:text-emerald-600 flex items-center gap-1 cursor-pointer bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs"
            >
              <span>{auditId}</span>
              <span className="text-[10px] text-emerald-600 font-bold">{copied ? "تم النسخ!" : "نسخ"}</span>
            </button>
          </div>
        </div>

        {/* Access Request Status */}
        {requestSent ? (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-2xl mb-6 text-xs font-bold flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>تم إرسال طلب ترقية الصلاحيات إلى مسؤول النظام بنجاح!</span>
          </div>
        ) : (
          <div className="mb-6 flex items-center justify-center gap-2 text-xs text-slate-500 font-medium">
            <Info className="w-4 h-4 text-slate-400" />
            <span>إذا كنت تعتقد أن هذا خطأ، يمكنك طلب رفع الصلاحية أو تغيير الحساب.</span>
          </div>
        )}

        {/* Actions Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => navigate(-1)}
            className="w-full px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للخلف</span>
          </button>

          <button
            onClick={handleRequestAccess}
            disabled={requestSent}
            className="w-full px-5 py-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Key className="w-4 h-4" />
            <span>طلب ترقية الصلاحية</span>
          </button>

          <button
            onClick={handleSwitchAccount}
            className="w-full sm:col-span-2 px-5 py-3 bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-slate-500" />
            <span>تسجيل الخروج والتبديل لحساب آخر</span>
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-4 text-xs font-bold text-slate-500">
          <Link to="/" className="hover:text-slate-900 transition-colors flex items-center gap-1">
            <Home className="w-3.5 h-3.5" /> الرئيسية
          </Link>
          <span>•</span>
          <Link to="/contact" className="hover:text-slate-900 transition-colors">
            الاتصال بمدير النظام
          </Link>
        </div>
      </motion.div>
    </div>
  );
};
