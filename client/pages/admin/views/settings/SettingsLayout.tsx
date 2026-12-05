import React, { useState, useEffect, useRef, Suspense } from 'react';
import useSWR from 'swr';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Globe, Palette, CirclePower, Activity, UploadCloud, Settings, AlertTriangle, ShieldCheck, CreditCard, Save, Percent, Loader2, RefreshCw } from 'lucide-react';
import { adminService } from '@client/services/adminService';
import { useUi } from '@client/context/UiContext';

// Skeleton fallback for tab loading
const SettingsTabSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse p-2" dir="rtl">
    <div className="flex items-center justify-between border-b border-slate-100 pb-5">
      <div className="space-y-2">
        <div className="h-6 w-48 bg-slate-200 rounded-lg" />
        <div className="h-4 w-72 bg-slate-100 rounded-lg" />
      </div>
      <div className="h-8 w-24 bg-slate-100 rounded-full" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
      <div className="h-32 bg-slate-100 rounded-2xl" />
      <div className="h-32 bg-slate-100 rounded-2xl" />
      <div className="h-32 bg-slate-100 rounded-2xl col-span-1 md:col-span-2" />
    </div>
  </div>
);

// Tab Error Boundary to catch render errors cleanly
class SettingsTabErrorBoundary extends React.Component<any, any> {
  public state = {
    hasError: false,
    error: null as Error | null
  };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Settings Tab Error:", error, errorInfo);
  }

  componentDidUpdate(prevProps: any) {
    const self = this as any;
    if (prevProps.tabKey !== self.props.tabKey && self.state.hasError) {
      self.setState({ hasError: false, error: null });
    }
  }

  render() {
    const self = this as any;
    if (self.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[350px] p-8 text-center space-y-4" dir="rtl">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shadow-xs">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">عذراً، حدث خطأ أثناء تحميل هذا القسم</h3>
            <p className="text-xs font-bold text-slate-500 mt-1 max-w-md">
              {self.state.error?.message || "تعذر تحميل المكونات المطلوبة. يرجى إعادة المحاولة."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => self.setState({ hasError: false, error: null })}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            إعادة محاولة التحميل
          </button>
        </div>
      );
    }
    return self.props.children;
  }
}

const TABS = [
  { id: 'basic-info', label: 'المعلومات الأساسية', subtitle: 'الاسم، البريد الهاتفي، والمقر الجغرافي', icon: Globe, path: '/admin/settings/basic-info' },
  { id: 'appearance', label: 'الهوية والمظهر', subtitle: 'الشعارات، أيقونات التصفح، والألوان', icon: Palette, path: '/admin/settings/appearance' },
  { id: 'control', label: 'مركز التحكم والطلبات', subtitle: 'وضع الصيانة، التسجيل، ورسوم التوصيل', icon: CirclePower, path: '/admin/settings/control', warning: true },
  { id: 'tax', label: 'المركز الضريبي', subtitle: 'إدارة النسبة، النموذج الشامل، والنظام الذكي', icon: Percent, path: '/admin/settings/tax', secure: true },
  { id: 'payment', label: 'بوابات الدفع', subtitle: 'بوابات الدفع الإلكتروني والبطاقات', icon: CreditCard, path: '/admin/settings/payment', secure: true },
  { id: 'seo', label: 'SEO والربط التقني', subtitle: 'تحسين محركات البحث، وجلسات التتبع', icon: Activity, path: '/admin/settings/seo' },
  { id: 'infrastructure', label: 'البنية التحتية والبريد', subtitle: 'SMTP، التخزين السحابي، والويب هوك', icon: UploadCloud, path: '/admin/settings/infrastructure', secure: true },
];

export const SettingsLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useUi();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const lastClickTimeRef = useRef(0);

  const { data: settingsData } = useSWR(
    '/admin/settings?fields=maintenanceMode',
    () => adminService.getSettings(['maintenanceMode']),
    { dedupingInterval: 60000 }
  );

  const maintenanceMode = settingsData?.maintenanceMode || false;

  useEffect(() => {
    if (location.pathname === '/admin/settings' || location.pathname === '/admin/settings/') {
      navigate('/admin/settings/basic-info', { replace: true });
    }
  }, [location, navigate]);

  // Listen to save lifecycle events dispatched by setting tab views
  useEffect(() => {
    const handleSaveStart = () => {
      isSubmittingRef.current = true;
      setIsSubmitting(true);
    };

    const handleSaveEnd = () => {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    };

    window.addEventListener('admin-settings-save-start', handleSaveStart);
    window.addEventListener('admin-settings-save-end', handleSaveEnd);

    return () => {
      window.removeEventListener('admin-settings-save-start', handleSaveStart);
      window.removeEventListener('admin-settings-save-end', handleSaveEnd);
    };
  }, []);

  const handleGlobalSave = () => {
    const now = Date.now();

    // Strict atomic lock & debounce window check (1000ms minimum threshold)
    if (isSubmittingRef.current || isSubmitting || (now - lastClickTimeRef.current < 1000)) {
      return;
    }

    const saveBtn = document.getElementById("tab-save-button") as HTMLButtonElement | null;
    
    if (!saveBtn) {
      toast('لا توجد تغييرات معلقة للحفظ في هذه الصفحة', 'info');
      return;
    }

    if (saveBtn.disabled) {
      return;
    }

    // Acquire lock synchronously prior to state updates
    isSubmittingRef.current = true;
    lastClickTimeRef.current = now;
    setIsSubmitting(true);

    try {
      saveBtn.click();
    } catch (err) {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }

    // Safety fallback timer to unlock after 20 seconds if an unhandled error occurs
    setTimeout(() => {
      if (isSubmittingRef.current) {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
    }, 20000);
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-5rem)] w-full">
      {/* Top Header Card */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-slate-200/60 mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-l from-slate-50/50 to-transparent pointer-events-none" />
        <div className="flex items-center gap-5 relative z-10">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[1.25rem] bg-[#111827] flex items-center justify-center shrink-0 shadow-lg shadow-slate-900/20">
            <Settings className="w-7 h-7 sm:w-8 sm:h-8 text-yellow-400" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              إعدادات المنصة العامة
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-500 mt-1.5 leading-relaxed max-w-xl">
              إدارة هوية متجرك، الربط التقني، تحسين محركات البحث، وصلاحيات الوصول الفورية.
            </p>
          </div>
        </div>
        
        <button 
          type="button"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          aria-disabled={isSubmitting}
          onClick={handleGlobalSave}
          className={`flex items-center justify-center gap-3 px-8 py-4 bg-[#111827] text-white text-sm font-black rounded-xl shadow-lg shadow-slate-900/20 transition-all cursor-pointer w-full sm:w-auto relative z-10 ${
            isSubmitting ? 'opacity-75 cursor-not-allowed pointer-events-none' : 'hover:bg-black active:scale-[0.98]'
          }`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 text-yellow-400 animate-spin shrink-0" />
              <span>جاري حفظ التغييرات...</span>
            </>
          ) : (
            <>
              <Save className="w-5 h-5 text-yellow-400 shrink-0" />
              <span>حفظ ونشر التغييرات</span>
            </>
          )}
        </button>
      </motion.div>

      {maintenanceMode && (
         <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 bg-gradient-to-l from-rose-50/80 to-white border border-rose-200/60 p-5 rounded-[1.5rem] flex items-center gap-4 shadow-sm shadow-rose-100/50 relative overflow-hidden"
          >
            <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-rose-500" />
            <div className="w-12 h-12 bg-white rounded-xl shadow-sm shadow-rose-100 flex items-center justify-center shrink-0 border border-rose-100/80">
              <AlertTriangle className="w-6 h-6 text-rose-600" />
            </div>
            <div className="flex-1">
               <h4 className="text-sm font-black text-rose-900">وضع الصيانة قيد التفعيل</h4>
               <p className="text-xs font-bold text-rose-700/80 mt-1">المنصة مغلقة حالياً أمام الزوار. يمكنك إيقاف هذا الوضع من قسم مركز التحكم.</p>
            </div>
         </motion.div>
      )}

      <div className="flex flex-col xl:flex-row gap-8 items-start flex-1 relative z-10 pb-12">
        {/* Sidebar Navigation */}
        <div className="w-full xl:w-[380px] shrink-0 flex flex-col gap-4 xl:sticky xl:top-28">
          {TABS.map((tab) => (
            <NavLink
              key={tab.id}
              to={tab.path}
              className={({ isActive }) => 
                `relative flex items-center justify-between p-5 rounded-[1.5rem] transition-all duration-300 group overflow-hidden ${
                  isActive 
                    ? 'bg-[#111827] text-white shadow-xl shadow-slate-900/10 xl:scale-[1.02]' 
                    : 'bg-white text-slate-700 hover:bg-slate-50 hover:scale-[1.01] border border-slate-200/60 shadow-sm shadow-slate-100/50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex-1 pl-4">
                    <h4 className={`text-sm font-black transition-colors ${isActive ? 'text-white' : 'text-slate-900'}`}>
                      {tab.label}
                    </h4>
                    <p className={`text-[11.5px] font-bold mt-1.5 leading-relaxed transition-colors ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                      {tab.subtitle}
                    </p>
                  </div>
                  
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    isActive 
                      ? 'bg-slate-800' 
                      : 'bg-slate-50 group-hover:bg-slate-100 border border-slate-100'
                  }`}>
                    <tab.icon className={`w-5 h-5 transition-colors ${
                      isActive 
                        ? 'text-yellow-400' 
                        : 'text-slate-400 group-hover:text-slate-600'
                    }`} />
                  </div>

                  {/* Absolute Indicators */}
                  {(tab.warning || tab.secure) && (
                    <div className="absolute top-4 left-4 flex gap-1.5">
                      {tab.warning && (
                        <div className="w-2 h-2 rounded-full bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.5)]" title="إعدادات حساسة" />
                      )}
                      {tab.secure && (
                        <ShieldCheck className="w-4 h-4 text-purple-400 opacity-60" title="إعدادات آمنة" />
                      )}
                    </div>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>

        {/* Main Content Card */}
        <div className="flex-1 w-full bg-white rounded-[2rem] border border-slate-200/60 p-6 md:p-8 xl:p-10 min-h-[600px] shadow-sm shadow-slate-200/30 relative">
          <SettingsTabErrorBoundary tabKey={location.pathname}>
            <Suspense fallback={<SettingsTabSkeleton />}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="relative z-10 w-full"
              >
                <Outlet />
              </motion.div>
            </Suspense>
          </SettingsTabErrorBoundary>
        </div>
      </div>
    </div>
  );
};
