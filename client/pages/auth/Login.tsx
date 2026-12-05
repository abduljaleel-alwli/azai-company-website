import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { 
  Mail, Lock, ArrowLeft, LogIn, KeyRound, Eye, EyeOff, Sparkles, Shield, User, 
  Lightbulb, CheckCircle2, ArrowRight, ShieldCheck, LockKeyhole, AlertTriangle, UserPlus, Fingerprint, Activity,
  Palette, Clapperboard, PenTool, Megaphone
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, LoginInput, forgotPasswordSchema, ForgotPasswordInput } from '@shared/validations';
import { authService } from '@client/services/authService';
import { useStore } from '@client/context/StoreContext';
import { GraduationCapLineArt, StarBurstLineArt, ShieldCheckLineArt, SparklesClusterLineArt } from '@client/components/vectors/LineArt';
import { SeoHead } from '@client/components/SeoHead';

type PortalRole = 'DESIGNER' | 'VIDEO_EDITOR' | 'CONTENT_WRITER' | 'ADS_SPECIALIST' | 'ADMIN' | 'CLIENT';

const DevDemoAccounts = import.meta.env.DEV
  ? React.lazy(() => import('./DevDemoAccounts'))
  : null;

interface PortalConfig {
  id: PortalRole;
  label: string;
  badge: string;
  desc: string;
  targetDashboard: string;
  targetPath: string;
  activeTabStyle: string;
  badgeStyle: string;
  icon: any;
}

const PORTAL_CONFIGS: PortalConfig[] = [
  {
    id: 'DESIGNER',
    label: '🎨 المصمم',
    badge: '🎨 بوابة المصمم المعتمد',
    desc: 'لوحة إدارة وتصميم المنشورات والملفات البصرية للعملاء',
    targetDashboard: 'لوحة تحكم المصمم (Designer Workspace)',
    targetPath: '/designer/dashboard',
    activeTabStyle: 'bg-purple-600 text-white shadow-md shadow-purple-600/30 border-purple-500',
    badgeStyle: 'bg-purple-950/40 border-purple-500/40 text-purple-300',
    icon: Palette,
  },
  {
    id: 'VIDEO_EDITOR',
    label: '🎬 المونتاج',
    badge: '🎬 بوابة مختص المونتاج والريلز',
    desc: 'لوحة إنتاج ومونتاج مقاطع الريلز والفيديوهات للعملاء',
    targetDashboard: 'لوحة تحكم المونتاج والريلز (Video Editor Workspace)',
    targetPath: '/editor/dashboard',
    activeTabStyle: 'bg-rose-600 text-white shadow-md shadow-rose-600/30 border-rose-500',
    badgeStyle: 'bg-rose-950/40 border-rose-500/40 text-rose-300',
    icon: Clapperboard,
  },
  {
    id: 'CONTENT_WRITER',
    label: '✍️ كاتب المحتوى',
    badge: '✍️ بوابة كاتب المحتوى',
    desc: 'لوحة صياغة الكابشن التسويقي وتوجيهات النصوص للعملاء',
    targetDashboard: 'لوحة تحكم كاتب المحتوى (Content Writer Workspace)',
    targetPath: '/writer/dashboard',
    activeTabStyle: 'bg-sky-600 text-white shadow-md shadow-sky-600/30 border-sky-500',
    badgeStyle: 'bg-sky-950/40 border-sky-500/40 text-sky-300',
    icon: PenTool,
  },
  {
    id: 'ADS_SPECIALIST',
    label: '📢 الإعلانات',
    badge: '📢 بوابة مختص الإعلانات الممولة',
    desc: 'لوحة إدارة حملات الإعلانات الممولة وجداول النشر المرتبطة بها فقط',
    targetDashboard: 'لوحة تحكم مختص الإعلانات (Ads Specialist Workspace)',
    targetPath: '/ads/dashboard',
    activeTabStyle: 'bg-fuchsia-600 text-white shadow-md shadow-fuchsia-600/30 border-fuchsia-500',
    badgeStyle: 'bg-fuchsia-950/40 border-fuchsia-500/40 text-fuchsia-300',
    icon: Megaphone,
  },
  {
    id: 'ADMIN',
    label: '👑 الإدارة',
    badge: '👑 الإدارة المركزية الشاملة',
    desc: 'لوحة القيادة الشاملة، إدارة المتجر، التقارير المالية، وتعيين الفريق',
    targetDashboard: 'لوحة الإدارة المركزية الشاملة (Admin Overview)',
    targetPath: '/admin',
    activeTabStyle: 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/30 border-amber-400',
    badgeStyle: 'bg-amber-950/40 border-amber-500/40 text-amber-300',
    icon: ShieldCheck,
  },
  {
    id: 'CLIENT',
    label: '👤 العميل',
    badge: '👤 بوابة حساب العميل',
    desc: 'بوابة العميل لمتابعة الخدمات، الطلبات، والاشتراكات',
    targetDashboard: 'بوابة العميل والطلبات (Client Dashboard)',
    targetPath: '/dashboard',
    activeTabStyle: 'bg-[#fbd700] text-slate-950 font-black shadow-md shadow-[#fbd700]/30 border-[#fbd700]',
    badgeStyle: 'bg-[#fbd700]/10 border-[#fbd700]/30 text-[#fbd700]',
    icon: User,
  },
];

export const Login: React.FC = () => {
  const [selectedPortal, setSelectedPortal] = useState<PortalRole>('DESIGNER');
  const [error, setError] = useState('');
  const [redirectNotice, setRedirectNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [is2FARequired, setIs2FARequired] = useState(false);
  const [isUsingBackupCode, setIsUsingBackupCode] = useState(false);
  const [preAuthToken, setPreAuthToken] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isUnverifiedEmail, setIsUnverifiedEmail] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);
  
  const { user, login, verify2FA } = useAuth();
  const { settings } = useStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (user) {
      if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'DESIGNER') {
        navigate('/designer/dashboard', { replace: true });
      } else if (user.role === 'VIDEO_EDITOR') {
        navigate('/editor/dashboard', { replace: true });
      } else if (user.role === 'CONTENT_WRITER') {
        navigate('/writer/dashboard', { replace: true });
      } else if (user.role === 'ADS_SPECIALIST') {
        navigate('/ads/dashboard', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [user, navigate]);

  const {
    register,
    handleSubmit,
    setError: setFormError,
    setValue,
    getValues,
    formState: { errors }
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('banned') === 'true') {
      setError('تم إنهاء جلستك: حسابك معلق أو محظور حالياً. يرجى مراجعة إدارة الدعم الفني.');
    }

    if (params.get('redirect') === '/checkout') {
      const savedCheckout = localStorage.getItem('checkout_customer_data');
      if (savedCheckout) {
        try {
          const parsed = JSON.parse(savedCheckout);
          if (parsed.email) {
            setValue('email', parsed.email);
            setRedirectNotice('البريد الإلكتروني مسجل مسبقاً! يرجى تسجيل الدخول لمتابعة طلبك. تم حفظ قسيمة الخصم والسلة تلقائياً.');
          } else {
            setRedirectNotice('يرجى تسجيل الدخول لمتابعة عملية الدفع، وتم حفظ بيانات طلبك وقسيمة الخصم تلقائياً.');
          }
        } catch (e) {
          setRedirectNotice('يرجى تسجيل الدخول لمتابعة عملية الدفع.');
        }
      }
    }
  }, [location, setValue]);

  const handleSelectPortal = (portalId: PortalRole) => {
    setSelectedPortal(portalId);
    setError('');
  };

  const handleFillDevCredentials = (portalId: PortalRole, email: string, password: string) => {
    setSelectedPortal(portalId);
    setError('');
    setValue('email', email, { shouldValidate: true, shouldDirty: true });
    setValue('password', password, { shouldValidate: true, shouldDirty: true });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState && e.getModifierState('CapsLock')) {
      setIsCapsLockOn(true);
    } else {
      setIsCapsLockOn(false);
    }
  };

  const onSubmit = async (data: LoginInput) => {
    if (isLoading) return;
    setIsLoading(true);
    setError('');
    
    let loginResult: any = null;
    try {
      if (is2FARequired) {
         if (!data.totpCode || data.totpCode.trim() === '') {
            setFormError('totpCode', { type: 'manual', message: 'الرجاء إدخال رمز المصادقة' });
            setIsLoading(false);
            return;
         }
         if (preAuthToken) {
           loginResult = await verify2FA(preAuthToken, data.totpCode);
         }
      } else {
         loginResult = await login(data.email, data.password, data.totpCode);
         if (loginResult && loginResult.requires2FA) {
           setIs2FARequired(true);
           setPreAuthToken(loginResult.preAuthToken);
           setIsLoading(false);
           return;
         }
      }
      
      const params = new URLSearchParams(location.search);
      const redirect = params.get('redirect');
      if (redirect) {
         navigate(redirect);
      } else {
         const loggedRole = loginResult?.user?.role;
         if (loggedRole === 'SUPER_ADMIN' || loggedRole === 'ADMIN') {
           navigate('/admin');
         } else if (loggedRole === 'DESIGNER') {
           navigate('/designer/dashboard');
         } else if (loggedRole === 'VIDEO_EDITOR') {
           navigate('/editor/dashboard');
         } else if (loggedRole === 'CONTENT_WRITER') {
           navigate('/writer/dashboard');
         } else if (loggedRole === 'ADS_SPECIALIST') {
           navigate('/ads/dashboard');
         } else {
           navigate('/dashboard');
         }
      }
    } catch (err: any) {
      if (err.is2FA) {
        setIs2FARequired(true);
      } else if (err.validationErrors) {
        Object.keys(err.validationErrors).forEach((key) => {
           setFormError(key as keyof LoginInput, { type: 'server', message: err.validationErrors[key] });
        });
      } else {
        const errMsg = err.message || '';
        if (errMsg.includes('تأكيد بريدك') || errMsg.includes('تأكيد البريد') || errMsg.includes('Email not verified')) {
           setError(errMsg);
           setIsUnverifiedEmail(true);
        } else if (errMsg.includes('Invalid credentials')) {
           setError('كلمة المرور خاطئة أو البريد الإلكتروني غير مسجل بالمنظومة.');
        } else {
           setError(errMsg || 'فشل تسجيل الدخول، يرجى إعادة المحاولة لاحقاً');
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    const userEmail = getValues('email');
    if (!userEmail || isResendingVerification) return;
    setIsResendingVerification(true);
    setResendNotice(null);
    try {
      const res = await authService.resendVerification(userEmail);
      setResendNotice(res.message || 'تم إرسال رابط التفعيل بنجاح.');
    } catch (e: any) {
      setResendNotice(e.message || 'تعذر إرسال رابط التفعيل حالياً.');
    } finally {
      setIsResendingVerification(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 relative overflow-hidden w-full selection:bg-[#fbd700] selection:text-black font-sans" dir="rtl">
      <SeoHead title="تسجيل الدخول الآمن - AZAI" robots="noindex, nofollow" />
      {/* Background Tech Elements */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-15%] right-[-10%] w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[140px]" />
        <div className="absolute bottom-[-15%] left-[-10%] w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[140px]" />
        <div className="absolute inset-0 tech-grid-pattern opacity-25" />
      </div>

      {/* Floating Top Navigation & Security Badge */}
      <div className="absolute top-6 left-6 right-6 z-20 flex items-center justify-between max-w-7xl mx-auto">
        <Link 
          to="/" 
          className="flex items-center gap-2 px-4 py-2 bg-[#181818] border border-[#2a2a2a] rounded-full text-xs font-bold text-slate-200 hover:text-white hover:border-[#fbd700]/50 transition-all duration-200 shadow-sm cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة للرئيسية</span>
        </Link>

        <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 bg-emerald-950/40 border border-emerald-500/30 rounded-full text-[11px] font-bold text-emerald-400 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>اتصال آمن ومشفّر SSL 256-bit</span>
        </div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="max-w-[500px] w-full bg-[#141414] rounded-[2.5rem] p-8 md:p-10 shadow-2xl border border-[#262626] relative z-10 my-12"
      >
        {/* Security Status Header */}
        <div className="text-center mb-8">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className="relative inline-flex items-center justify-center w-16 h-16 bg-[#1e1e1e] border border-[#333] rounded-2xl mb-4 text-[#fbd700] shadow-md"
          >
            <LockKeyhole className="w-8 h-8 text-[#fbd700]" />
            <span className="absolute -top-1 -left-1 w-4.5 h-4.5 bg-emerald-500 rounded-full flex items-center justify-center border-2 border-[#141414] shadow-xs">
              <ShieldCheck className="w-2.5 h-2.5 text-black" />
            </span>
          </motion.div>
          
          <h1 className="text-2xl sm:text-3xl font-black text-white mb-2 tracking-tight">تسجيل الدخول الآمن</h1>
          <p className="text-slate-400 font-medium text-xs max-w-[320px] mx-auto leading-relaxed">
            بوابة AZAI الموحدة للخدمات التقنية والتسويقية والأكاديمية
          </p>
        </div>

        {/* Notices & Alerts */}
        {redirectNotice && !error && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-4 bg-[#1e1e1e] text-[#fbd700] rounded-2xl text-xs font-bold border border-[#fbd700]/30 flex items-start gap-3"
          >
            <Sparkles className="w-4 h-4 shrink-0 text-[#fbd700] animate-pulse mt-0.5" />
            <span className="leading-relaxed">{redirectNotice}</span>
          </motion.div>
        )}

        {error && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-4 bg-red-950/40 text-red-300 rounded-2xl text-xs font-bold border border-red-500/30 flex flex-col gap-2"
          >
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>

            {isUnverifiedEmail && (
              <div className="mt-2 pt-2 border-t border-red-500/30 flex flex-col items-start gap-2">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={isResendingVerification}
                  className="px-3.5 py-2 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isResendingVerification ? (
                    <span>جاري إرسال رابط التفعيل...</span>
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5" />
                      <span>إعادة إرسال رابط التفعيل الآن</span>
                    </>
                  )}
                </button>
                {resendNotice && (
                  <p className="text-emerald-400 text-[11px] font-bold mt-1">{resendNotice}</p>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* Role Portal Selector Bar (Direct Linking of Interfaces) */}
        <div className="mb-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#fbd700]" />
              اختر بوابة الدخول المخصصة:
            </span>
            <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full">
              ربط فوري بالصلاحيات
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 p-1.5 bg-[#181818] rounded-2xl border border-[#262626]">
            {PORTAL_CONFIGS.map((portal) => {
              const isSelected = selectedPortal === portal.id;
              const IconComponent = portal.icon;
              return (
                <button
                  key={portal.id}
                  type="button"
                  onClick={() => handleSelectPortal(portal.id)}
                  className={`py-2 px-1 rounded-xl text-center transition-all cursor-pointer flex flex-col items-center gap-1 text-[11px] font-bold ${
                    isSelected ? portal.activeTabStyle : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <IconComponent className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] truncate max-w-full">{portal.label}</span>
                </button>
              );
            })}
          </div>

          {/* Current Portal Active Description Card */}
          {(() => {
            const current = PORTAL_CONFIGS.find(p => p.id === selectedPortal) || PORTAL_CONFIGS[0];
            const CurrentIcon = current.icon;
            return (
              <div className={`p-3.5 rounded-2xl border text-xs flex items-start gap-3 transition-all ${current.badgeStyle}`}>
                <CurrentIcon className="w-5 h-5 shrink-0 mt-0.5 text-current" />
                <div className="space-y-1 text-right w-full">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-black text-xs text-white">{current.badge}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-black/40 text-slate-300 rounded-full font-mono dir-ltr">
                      {current.targetPath}
                    </span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    {current.desc}
                  </p>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1 font-bold pt-0.5">
                    <span>الوجهة المباشرة بعد تسجيل الدخول:</span>
                    <span className="text-[#fbd700] underline">{current.targetDashboard}</span>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className={is2FARequired ? "hidden" : "space-y-4.5"}>
              {/* Username or Email Field */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 mr-1 block">اسم المستخدم أو البريد الإلكتروني</label>
                <div className="relative group">
                  <User className={`absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-colors ${errors.email ? 'text-red-400' : 'text-slate-400 group-focus-within:text-[#fbd700]'}`} />
                  <input 
                    type="text" 
                    {...register('email')}
                    placeholder="name@company.com"
                    className={`w-full pl-4 pr-11 py-3.5 bg-[#1a1a1a] border rounded-xl outline-none transition-all text-white placeholder-slate-500 text-sm ${errors.email ? 'border-red-500/50 focus:border-red-500' : 'border-[#333] focus:border-[#fbd700]'}`}
                    dir="ltr"
                    aria-invalid={!!errors.email}
                  />
                </div>
                {errors.email && (
                  <p className="text-red-400 text-[11px] font-bold mr-1 mt-1 flex items-center gap-1">
                    <span>{errors.email.message}</span>
                  </p>
                )}
              </div>

              {/* Password Field */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between mr-1 mb-1">
                   <label className="text-xs font-bold text-slate-300">كلمة المرور</label>
                   <Link to="/forgot-password" className="text-[11px] text-[#fbd700] hover:underline transition-colors font-bold cursor-pointer">
                     نسيت كلمة المرور؟
                   </Link>
                </div>
                <div className="relative group">
                  <Lock className={`absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-colors ${errors.password ? 'text-red-400' : 'text-slate-400 group-focus-within:text-[#fbd700]'}`} />
                  <input 
                    type={showPassword ? "text" : "password"} 
                    {...register('password')}
                    onKeyDown={handleKeyDown}
                    placeholder="••••••••"
                    className={`w-full pl-12 pr-11 py-3.5 bg-[#1a1a1a] border rounded-xl outline-none transition-all text-white placeholder-slate-500 text-sm ${errors.password ? 'border-red-500/50 focus:border-red-500' : 'border-[#333] focus:border-[#fbd700]'}`}
                    dir="ltr"
                    aria-invalid={!!errors.password}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {isCapsLockOn && (
                  <div className="text-amber-300 text-[11px] font-bold mr-1 mt-1 flex items-center gap-1.5 bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-500/30">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <span>تنبيه: زر الحروف الكبيرة (Caps Lock) مفعّل</span>
                  </div>
                )}

                {errors.password && (
                  <p className="text-red-400 text-[11px] font-bold mr-1 mt-1 flex items-center gap-1">
                    <span>{errors.password.message}</span>
                  </p>
                )}
              </div>
          </div>
          
          {is2FARequired && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
              <div className="p-4 bg-[#1e1e1e] border border-[#333] rounded-2xl text-center">
                <Fingerprint className="w-8 h-8 text-[#fbd700] mx-auto mb-2 animate-pulse" />
                <h3 className="text-sm font-black text-white mb-1">المصادقة الثنائية المطلوبة (2FA)</h3>
                <p className="text-slate-400 text-xs font-medium">
                  {isUsingBackupCode ? 'أدخل أحد رموز الاسترداد الاحتياطية المصرح بها' : 'أدخل الرمز الرقمي المكون من 6 أرقام من تطبيق التوثيق الخاص بك'}
                </p>
              </div>

              <div className="relative group">
                <KeyRound className={`absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-colors ${errors.totpCode ? 'text-red-400' : 'text-slate-400 group-focus-within:text-[#fbd700]'}`} />
                <input 
                  type="text" 
                  {...register('totpCode')}
                  placeholder={isUsingBackupCode ? "XXXXXXXX" : "123456"}
                  className={`w-full pl-4 pr-11 py-3.5 text-center tracking-[0.3em] text-xl font-mono bg-[#1a1a1a] border rounded-xl outline-none transition-all text-white placeholder-slate-500 ${errors.totpCode ? 'border-red-500/50 focus:border-red-500' : 'border-[#333] focus:border-[#fbd700]'}`}
                  dir="ltr"
                  autoComplete={isUsingBackupCode ? "off" : "one-time-code"}
                />
              </div>
              {errors.totpCode && <p className="text-red-400 text-xs font-bold mt-1 text-center">{errors.totpCode.message}</p>}
              
              <div className="flex flex-col gap-2 pt-2">
                <button 
                   type="button" 
                   onClick={() => { setIsUsingBackupCode(!isUsingBackupCode); setFormError('totpCode', { message: '' }); }} 
                   className="text-xs text-[#fbd700] hover:underline font-bold mx-auto block cursor-pointer transition-colors"
                >
                   {isUsingBackupCode ? 'استخدام رمز المصادقة التطبيقي (Authenticator)' : 'فقدت هاتفك؟ استخدام رمز الاسترداد الاحتياطي'}
                </button>

                <button 
                  type="button" 
                  onClick={() => setIs2FARequired(false)} 
                  className="text-xs text-slate-400 hover:text-white mx-auto block cursor-pointer transition-colors"
                >
                  العودة لتسجيل الدخول العادي
                </button>
              </div>
            </motion.div>
          )}

          <button 
            type="submit" 
            disabled={isLoading}
            className="w-full py-4 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl shadow-lg transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 text-sm cursor-pointer mt-3"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>جاري التحقق والمصادقة...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>
                  {selectedPortal === 'DESIGNER' && 'دخول إلى لوحة تحكم المصمم ⇽'}
                  {selectedPortal === 'VIDEO_EDITOR' && 'دخول إلى لوحة تحكم المونتاج والريلز ⇽'}
                  {selectedPortal === 'CONTENT_WRITER' && 'دخول إلى لوحة تحكم كاتب المحتوى ⇽'}
                  {selectedPortal === 'ADS_SPECIALIST' && 'دخول إلى لوحة تحكم مختص الإعلانات ⇽'}
                  {selectedPortal === 'ADMIN' && 'دخول إلى لوحة الإدارة الشاملة ⇽'}
                  {selectedPortal === 'CLIENT' && 'دخول آمن إلى حسابي ⇽'}
                </span>
              </>
            )}
          </button>
        </form>

        {import.meta.env.DEV && DevDemoAccounts && (
          <React.Suspense fallback={null}>
            <DevDemoAccounts onFillCredentials={handleFillDevCredentials} />
          </React.Suspense>
        )}

        {/* Primary Register Prompt */}
        <div className="mt-6 p-4.5 bg-[#181818] border border-[#262626] rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-right">
          <div>
            <h4 className="text-xs font-black text-white">ليس لديك حساب بعد؟</h4>
            <p className="text-[11px] text-slate-400 font-medium mt-0.5">سجل حسابك الآن في ثوانٍ للاستفادة من كافة الخدمات</p>
          </div>
          <Link
            to="/register"
            className="px-4 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black rounded-xl text-xs font-black transition-all shadow-sm flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>إنشاء حساب جديد</span>
          </Link>
        </div>

      </motion.div>
    </div>
  );
};
