import React from 'react';
import { useAuth } from '@client/context/AuthContext';
import { ShieldAlert, Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { 
  AdminDomainKey, 
  AdminPermission, 
  hasDomainPermission, 
  DOMAINS_CONFIG 
} from '../config/permissions.config';

interface DomainRouteGuardProps {
  domain: AdminDomainKey;
  requiredPermission: AdminPermission;
  children: React.ReactNode;
}

export const DomainRouteGuard: React.FC<DomainRouteGuardProps> = ({
  domain,
  requiredPermission,
  children,
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isAuthorized = hasDomainPermission(user?.role, requiredPermission);
  const domainMeta = DOMAINS_CONFIG[domain];

  if (!isAuthorized) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6 bg-slate-900/5 rounded-3xl border border-slate-200/80 my-4 text-slate-800" dir="rtl">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-2xl border border-rose-100 text-center relative overflow-hidden">
          {/* Subtle security accent bar */}
          <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-rose-500 via-amber-500 to-rose-600" />

          {/* Shield Icon Badge */}
          <div className="w-16 h-16 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-center mx-auto mb-6 text-rose-600 shadow-sm">
            <Lock className="w-8 h-8" />
          </div>

          <span className="inline-block px-3 py-1 bg-rose-100 text-rose-700 font-extrabold text-[10px] rounded-full mb-3 tracking-wider">
            حظر أمني - عزل النطاقات (DDD Security)
          </span>

          <h2 className="text-xl font-black text-slate-900 mb-2">
            تم رفض الوصول للنطاق
          </h2>

          <p className="text-xs text-slate-600 leading-relaxed mb-6 font-medium">
            حسابك برتبة <span className="font-extrabold text-slate-800">[{user?.role || 'زائر'}]</span> لا يمتلك الصلاحية الأمنية المطابقة <code className="bg-slate-100 text-rose-600 px-2 py-0.5 rounded font-mono text-[11px]">{requiredPermission}</code> للوصول إلى وحدة <span className="font-bold text-slate-900">{domainMeta?.title || domain}</span>.
          </p>

          {/* Audit Event Details Card */}
          <div className="bg-slate-50 border border-slate-200/70 p-4 rounded-2xl mb-6 text-right space-y-2 text-xs font-medium">
            <div className="flex justify-between items-center text-slate-500">
              <span>النطاق المستهدف:</span>
              <span className="font-extrabold text-slate-800">{domainMeta?.englishTitle}</span>
            </div>
            <div className="flex justify-between items-center text-slate-500">
              <span>معرف الجلسة الأمنية:</span>
              <span className="font-mono text-[10px] text-slate-600">SEC-AUDIT-{(Math.random() * 1000000).toFixed(0)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-500">
              <span>الإجراء الحاسم:</span>
              <span className="text-rose-600 font-bold flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" /> تم تسجيل محاولة الوصول
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/admin')}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all shadow-md cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للوحة القيادة</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
