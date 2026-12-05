import React, { useState, useEffect, useCallback } from 'react';
import useSWR from 'swr';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useUi } from '@client/context/UiContext';
import { 
  FileText, ShieldAlert, MonitorOff, Activity, ShieldCheck, AlertTriangle, 
  Fingerprint, Sliders, ChevronRight, User, Info, Calendar, Globe, Clock, Hash, Network, Smartphone, Shield, Code, ArrowRight, Copy, Check,
  CreditCard, UserPlus, Palette
} from 'lucide-react';
import { adminService } from '@client/services/adminService';
import { motion } from 'motion/react';
import { translateAction } from '@client/utils/translations';

export const ActivityLogDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useUi();
  const [copied, setCopied] = useState(false);

  const { data: log, isLoading } = useSWR(
    id ? `/admin/activity/${id}` : null,
    () => adminService.getActivityLog(id!).catch(error => {
      toast('حدث خطأ أثناء جلب تفاصيل السجل، أو السجل غير موجود', 'error');
      navigate('/admin/activity');
      throw error;
    }),
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000,
    }
  );

  const handleCopyDetails = () => {
    if (!log?.details) return;
    navigator.clipboard.writeText(log.details);
    setCopied(true);
    toast('تم نسخ تفاصيل السجل بنجاح', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const getActivityTypeMeta = (actionStr: string = '') => {
    const action = actionStr || '';
    if (action.includes('الدفع') || action.includes('PAYMENT')) {
      return {
        category: 'مالية ودفع',
        icon: <CreditCard className="w-5 h-5 text-emerald-600" />,
        badge: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
        iconBg: 'bg-emerald-50 border-emerald-200/60',
        dotColor: 'bg-emerald-500',
      };
    }
    if (action.includes('مستخدم') || action.includes('USER')) {
      return {
        category: 'إدارة المستخدمين',
        icon: <UserPlus className="w-5 h-5 text-blue-600" />,
        badge: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
        iconBg: 'bg-blue-50 border-blue-200/60',
        dotColor: 'bg-blue-500',
      };
    }
    if (action.includes('تحديث الإعدادات') || action.includes('الإعدادات العامة') || action.includes('GENERAL_SETTINGS')) {
      return {
        category: 'إعدادات المنصة',
        icon: <Sliders className="w-5 h-5 text-teal-600" />,
        badge: 'bg-teal-500/10 text-teal-700 border-teal-500/20',
        iconBg: 'bg-teal-50 border-teal-200/60',
        dotColor: 'bg-teal-500',
      };
    }
    if (action.includes('الصيانة') || action.includes('MAINTENANCE')) {
      return {
        category: 'وضع الصيانة',
        icon: <MonitorOff className="w-5 h-5 text-rose-600" />,
        badge: 'bg-rose-500/10 text-rose-700 border-rose-500/20',
        iconBg: 'bg-rose-50 border-rose-200/60',
        dotColor: 'bg-rose-500',
      };
    }
    if (action.includes('إيقاف') || action.includes('DISABLE')) {
      return {
        category: 'تحكم بالطلبات',
        icon: <ShieldAlert className="w-5 h-5 text-amber-600" />,
        badge: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
        iconBg: 'bg-amber-50 border-amber-200/60',
        dotColor: 'bg-amber-500',
      };
    }
    if (action.includes('هوية') || action.includes('بصرية') || action.includes('BRANDING')) {
      return {
        category: 'هوية بصريّة',
        icon: <Palette className="w-5 h-5 text-indigo-600" />,
        badge: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
        iconBg: 'bg-indigo-50 border-indigo-200/60',
        dotColor: 'bg-indigo-500',
      };
    }
    if (action.includes('البنية التحتية') || action.includes('INFRASTRUCTURE')) {
      return {
        category: 'البنية التحتية',
        icon: <Activity className="w-5 h-5 text-purple-600" />,
        badge: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
        iconBg: 'bg-purple-50 border-purple-200/60',
        dotColor: 'bg-purple-500',
      };
    }
    if (action.includes('تسجيل') || action.includes('الدخول') || action.includes('LOGIN')) {
      return {
        category: 'أمان وتواجد',
        icon: <Fingerprint className="w-5 h-5 text-sky-600" />,
        badge: 'bg-sky-500/10 text-sky-700 border-sky-500/20',
        iconBg: 'bg-sky-50 border-sky-200/60',
        dotColor: 'bg-sky-500',
      };
    }
    if (action.includes('خطأ') || action.includes('ERROR')) {
      return {
        category: 'أخطاء وسجلات',
        icon: <AlertTriangle className="w-5 h-5 text-red-600" />,
        badge: 'bg-red-500/10 text-red-700 border-red-500/20',
        iconBg: 'bg-red-50 border-red-200/60',
        dotColor: 'bg-red-500',
      };
    }
    return {
      category: 'نشاط عام',
      icon: <ShieldCheck className="w-5 h-5 text-slate-600" />,
      badge: 'bg-slate-500/10 text-slate-700 border-slate-500/20',
      iconBg: 'bg-slate-50 border-slate-200/60',
      dotColor: 'bg-slate-500',
    };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-slate-50/60 pt-8 pb-24 px-4 sm:px-8 lg:px-12">
        <div className="max-w-7xl mx-auto animate-pulse space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-slate-200/80 rounded-xl"></div>
            <div className="h-6 w-48 bg-slate-200/80 rounded-lg"></div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 h-[420px] bg-white rounded-2xl border border-slate-200/80"></div>
            <div className="space-y-6">
              <div className="h-48 bg-white rounded-2xl border border-slate-200/80"></div>
              <div className="h-48 bg-white rounded-2xl border border-slate-200/80"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!log) return null;

  const translatedAction = translateAction(log.action);
  const meta = getActivityTypeMeta(translatedAction);

  return (
    <div className="min-h-screen w-full bg-slate-50/60 text-slate-900 font-sans pb-24 selection:bg-indigo-500/10 selection:text-indigo-600">
      
      {/* Detail View Header Bar */}
      <header className="pt-8 pb-6 px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 p-4 sm:p-5 rounded-2xl"
        >
          <div className="flex items-center gap-3">
            <Link 
              to="/admin/activity" 
              className="group flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-600 transition-all active:scale-95 shrink-0"
            >
              <ChevronRight className="w-5 h-5 transition-transform group-hover:-translate-x-0.5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">
                  تفاصيل السجل الأمني
                </h1>
                <span className="font-mono text-xs text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-2.5 py-0.5 rounded-md">
                  #{log.id}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                عرض كامل التفاصيل والبيانات الملتقطة أثناء تنفيذ الإجراء
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${meta.badge}`}>
              <span className={`w-2 h-2 rounded-full ${meta.dotColor}`} />
              <span>{meta.category}</span>
            </span>
          </div>
        </motion.div>
      </header>

      <main className="px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Main Content Area */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Primary Action Card */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-6 border-b border-slate-100">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border shrink-0 ${meta.iconBg}`}>
                  {meta.icon}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-bold text-slate-900">{translatedAction}</h2>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${meta.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                      <span>{meta.category}</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span dir="ltr">
                        {new Date(log.timestamp).toLocaleDateString('ar-SA', {
                          year: 'numeric', month: 'long', day: 'numeric'
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span dir="ltr">
                        {new Date(log.timestamp).toLocaleTimeString('ar-SA', {
                          hour: '2-digit', minute: '2-digit', second: '2-digit'
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payload Terminal Box */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Code className="w-4 h-4 text-indigo-600" />
                    حمولة البيانات (Payload Captured)
                  </h3>
                  {log.details && (
                    <button
                      onClick={handleCopyDetails}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 bg-slate-100 hover:bg-slate-200/70 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'تم النسخ' : 'نسخ النص'}</span>
                    </button>
                  )}
                </div>

                <div className="bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-800 font-mono text-xs relative overflow-hidden">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800 text-slate-500 text-[11px]">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                    </div>
                    <span>JSON / Plaintext</span>
                  </div>

                  {log.details ? (
                    <pre className="text-emerald-400 leading-relaxed whitespace-pre-wrap break-all overflow-x-auto max-h-96 custom-scrollbar">
                      {log.details}
                    </pre>
                  ) : (
                    <div className="flex items-center gap-2 py-4 text-slate-500">
                      <FileText className="w-4 h-4" />
                      <span>/* No payload details captured for this event */</span>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>

          </div>

          {/* Sidebar Context Cards */}
          <div className="space-y-6">
            
            {/* User Info Card */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.15 }}
              className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4"
            >
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2 pb-3 border-b border-slate-100">
                <User className="w-4 h-4 text-indigo-600" />
                معلومات المنفذ
              </h3>
              
              {log.user && typeof log.user === 'object' ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm shrink-0">
                      {log.user.name?.charAt(0).toUpperCase() || log.user.email?.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{log.user.name || 'مجهول الهوية'}</p>
                      <p className="text-xs text-slate-500 truncate">{log.user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-xs">
                    <span className="text-slate-500 font-medium">مستوى الصلاحية</span>
                    <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md uppercase">
                      {log.user.role || 'Admin'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="w-8 h-8 rounded-full bg-slate-200/80 text-slate-600 flex items-center justify-center font-bold text-xs shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">{log.user || 'مستخدم النظام'}</span>
                </div>
              )}
            </motion.div>

            {/* Network Context Card */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.2 }}
              className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4"
            >
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2 pb-3 border-b border-slate-100">
                <Network className="w-4 h-4 text-emerald-600" />
                سياق الاتصال والشبكة
              </h3>
              
              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-semibold text-slate-400 block mb-1">عنوان IP</span>
                  <div className="flex items-center justify-between bg-slate-50 border border-slate-200/60 px-3 py-2 rounded-xl text-xs font-mono text-slate-800">
                    <span>{log.ip || 'غير مسجل'}</span>
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {log.userAgent && (
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block mb-1">معلومات المتصفح (User Agent)</span>
                    <div className="bg-slate-50 border border-slate-200/60 p-3 rounded-xl text-[11px] font-mono text-slate-600 break-all leading-relaxed max-h-32 overflow-y-auto custom-scrollbar flex items-start gap-2">
                      <Smartphone className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{log.userAgent}</span>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>

          </div>

        </div>
      </main>
    </div>
  );
};


