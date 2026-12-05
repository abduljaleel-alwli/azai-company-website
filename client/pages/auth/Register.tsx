import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { UserRole } from '@shared/types';
import { 
  UserPlus, Mail, Lock, User, ArrowRight, XOctagon, Eye, EyeOff, 
  ShieldCheck, AlertTriangle, Sparkles, CheckCircle2, ShieldAlert, Fingerprint, LockKeyhole
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerFormSchema, RegisterFormInput } from '@shared/validations';
import { useStore } from '@client/context/StoreContext';
import { RocketLaunchLineArt, FlowerBloomLineArt, TargetGoalLineArt, SparklesClusterLineArt } from '@client/components/vectors/LineArt';
import { SeoHead } from '@client/components/SeoHead';

export const Register: React.FC = () => {

  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');

  const { user, register: registerAction } = useAuth();
  const navigate = useNavigate();
  const { settings } = useStore();

  useEffect(() => {
    if (user) {
      navigate(user.role === UserRole.SUPER_ADMIN ? '/admin' : '/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const {
    register,
    handleSubmit,
    setError: setFormError,
    formState: { errors }
  } = useForm<RegisterFormInput>({
    resolver: zodResolver(registerFormSchema),
    mode: 'onBlur',
    defaultValues: {
      role: UserRole.CLIENT
    }
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState && e.getModifierState('CapsLock')) {
      setIsCapsLockOn(true);
    } else {
      setIsCapsLockOn(false);
    }
  };

  const calculatePasswordStrength = (pass: string) => {
    let score = 0;
    if (!pass) return { score: 0, label: 'غير مدخلة', color: 'bg-slate-200', textColor: 'text-slate-500', bgBox: 'bg-slate-50 border-slate-200' };
    if (pass.length >= 8) score += 25;
    if (/[A-Z]/.test(pass)) score += 25;
    if (/[0-9]/.test(pass)) score += 25;
    if (/[^A-Za-z0-9]/.test(pass)) score += 25;

    if (score <= 25) return { 
      score, 
      label: 'ضعيفة', 
      color: 'bg-gradient-to-r from-rose-500 to-red-500', 
      textColor: 'text-rose-700 bg-rose-100/80 border border-rose-200',
      bgBox: 'bg-rose-50/60 border-rose-200/70' 
    };
    if (score <= 50) return { 
      score, 
      label: 'متوسطة', 
      color: 'bg-gradient-to-r from-amber-400 to-amber-500', 
      textColor: 'text-amber-800 bg-amber-100/80 border border-amber-200',
      bgBox: 'bg-amber-50/60 border-amber-200/70' 
    };
    if (score <= 75) return { 
      score, 
      label: 'قوية', 
      color: 'bg-gradient-to-r from-emerald-400 to-emerald-600', 
      textColor: 'text-emerald-800 bg-emerald-100/80 border border-emerald-200',
      bgBox: 'bg-emerald-50/60 border-emerald-200/70' 
    };
    return { 
      score, 
      label: 'فائقة الأمان والتعقيد', 
      color: 'bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500', 
      textColor: 'text-emerald-900 bg-emerald-100 border border-emerald-300 font-black',
      bgBox: 'bg-emerald-50/90 border-emerald-300/80 shadow-xs' 
    };
  };

  const passwordStrength = calculatePasswordStrength(passwordInput);

  const onSubmit = async (data: RegisterFormInput) => {
    setIsLoading(true);
    setError('');
    try {
      await registerAction(data.name, data.email, data.password, data.role || UserRole.CLIENT);
      setRegisteredEmail(data.email);
    } catch (err: any) {
      if (err.validationErrors) {
        Object.keys(err.validationErrors).forEach((key) => {
           setFormError(key as keyof RegisterFormInput, { type: 'server', message: err.validationErrors[key] });
        });
      } else {
        setError(err.message || 'فشل التسجيل، يرجى المحاولة لاحقاً');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (registeredEmail) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 relative overflow-hidden w-full selection:bg-[#fbd700] selection:text-black font-sans" dir="rtl">
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#fbd700]/10 rounded-full blur-[140px]" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-amber-500/10 rounded-full blur-[140px]" />
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-[#141414] rounded-[2.5rem] p-8 text-center shadow-2xl border border-[#262626] relative z-10"
        >
          <div className="w-20 h-20 bg-[#1e1e1e] border border-[#333] rounded-3xl flex items-center justify-center mx-auto mb-6 text-[#fbd700] shadow-sm">
            <Mail className="w-10 h-10 animate-bounce text-[#fbd700]" />
          </div>
          
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-950/50 text-emerald-400 border border-emerald-500/30 rounded-full text-xs font-bold mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>تم إنشاء الحساب بنجاح</span>
          </span>

          <h2 className="text-2xl font-black text-white mb-2">تأكيد البريد الإلكتروني</h2>
          <p className="text-slate-300 text-xs font-medium mb-6 leading-relaxed">
            تم إرسال رابط تفعيل مشفر بنجاح إلى البريد الإلكتروني:<br />
            <strong className="text-[#fbd700] font-bold block mt-1.5 text-sm dir-ltr" dir="ltr">{registeredEmail}</strong>
          </p>
          <p className="text-slate-400 text-xs mb-8 bg-[#1a1a1a] p-3.5 rounded-2xl border border-[#2a2a2a]">
            يرجى فتح صندوق الوارد (أو مجلد الرسائل غير المرغوب فيها) والنقر على رابط التفعيل لبدء استخدام كافة صلاحيات حسابك.
          </p>
          
          <div className="space-y-3">
            <Link
              to="/verify-email"
              className="w-full py-3.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl block shadow-md transition-all text-xs"
            >
              الانتقال إلى صفحة التفعيل / إعادة الإرسال
            </Link>
            <Link
              to="/login"
              className="w-full py-3.5 bg-[#1e1e1e] hover:bg-[#252525] text-slate-200 border border-[#333] font-bold rounded-xl block text-xs transition-colors"
            >
              الانتقال لتسجيل الدخول
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  if (settings && settings.allowNewRegistrations === false) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 font-sans" dir="rtl">
        <SeoHead title="التسجيل مغلق - AZAI" robots="noindex, nofollow" />
        <div className="max-w-md w-full bg-[#141414] rounded-[2.5rem] p-8 text-center shadow-2xl border border-[#262626]">
           <XOctagon className="w-16 h-16 text-red-500 mx-auto mb-4 animate-pulse" />
           <h2 className="text-2xl font-black text-white mb-2">التسجيل مغلق مؤقتاً</h2>
           <p className="text-slate-400 text-xs mb-6 font-medium leading-relaxed">عذراً، التسجيل الجديد غير متاح حالياً بناءً على تعليمات الإدارة والأمان. يرجى المحاولة في وقت لاحق.</p>
           <Link to="/" className="inline-block px-6 py-3 bg-[#fbd700] text-black font-black rounded-xl text-xs hover:bg-[#e5c400] transition-all shadow-md">العودة للرئيسية</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 relative overflow-hidden w-full selection:bg-[#fbd700] selection:text-black font-sans" dir="rtl">
      <SeoHead title="إنشاء حساب جديد - AZAI" robots="noindex, nofollow" />
      {/* Background Tech Elements */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-15%] right-[-10%] w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[140px]" />
        <div className="absolute bottom-[-15%] left-[-10%] w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[140px]" />
        <div className="absolute inset-0 tech-grid-pattern opacity-25" />
      </div>

      {/* Top Header Navigation Bar */}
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
        className="max-w-[560px] w-full bg-[#141414] rounded-[2.5rem] p-8 md:p-10 shadow-2xl border border-[#262626] relative z-10 my-14"
      >
        {/* Header Branding */}
        <div className="text-center mb-8">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className="relative inline-flex items-center justify-center w-16 h-16 bg-[#1e1e1e] border border-[#333] rounded-2xl mb-4 text-[#fbd700] shadow-md"
          >
            <UserPlus className="w-8 h-8 text-[#fbd700]" />
            <span className="absolute -top-1 -left-1 w-4.5 h-4.5 bg-emerald-500 rounded-full flex items-center justify-center border-2 border-[#141414] shadow-xs">
              <ShieldCheck className="w-2.5 h-2.5 text-black" />
            </span>
          </motion.div>
          <h1 className="text-2xl sm:text-3xl font-black text-white mb-2 tracking-tight">إنشاء حساب جديد</h1>
          <p className="text-slate-400 font-medium text-xs max-w-[340px] mx-auto leading-relaxed">
            انضم إلى منظومة AZAI للاستفادة من الحلول البرمجية، التسويق، والدورات المتقدمة
          </p>
        </div>

        {error && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 p-4 bg-red-950/40 text-red-300 rounded-2xl text-xs font-bold border border-red-500/30 flex items-center gap-3"
          >
            <ShieldAlert className="w-4.5 h-4.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </motion.div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Full Name & Email Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 mr-1 block">الاسم الكامل</label>
              <div className="relative group">
                <User className={`absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-colors ${errors.name ? 'text-red-400' : 'text-slate-400 group-focus-within:text-[#fbd700]'}`} />
                <input 
                  type="text" 
                  {...register('name')} 
                  placeholder="محمد أحمد" 
                  className={`w-full pl-4 pr-11 py-3.5 bg-[#1a1a1a] border rounded-xl outline-none transition-all text-white placeholder-slate-500 text-sm ${errors.name ? 'border-red-500/50 focus:border-red-500' : 'border-[#333] focus:border-[#fbd700]'}`}
                  aria-invalid={!!errors.name}
                />
              </div>
              {errors.name && <p className="text-red-400 text-[11px] font-bold mr-1 mt-1">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 mr-1 block">البريد الإلكتروني</label>
              <div className="relative group">
                <Mail className={`absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-colors ${errors.email ? 'text-red-400' : 'text-slate-400 group-focus-within:text-[#fbd700]'}`} />
                <input 
                  type="email" 
                  {...register('email')} 
                  placeholder="name@example.com" 
                  className={`w-full pl-4 pr-11 py-3.5 bg-[#1a1a1a] border rounded-xl outline-none transition-all text-white placeholder-slate-500 text-sm ${errors.email ? 'border-red-500/50 focus:border-red-500' : 'border-[#333] focus:border-[#fbd700]'}`} 
                  dir="ltr"
                  aria-invalid={!!errors.email}
                />
              </div>
              {errors.email && <p className="text-red-400 text-[11px] font-bold mr-1 mt-1">{errors.email.message}</p>}
            </div>
          </div>

          {/* Password Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 mr-1 block">كلمة المرور الحصينة</label>
            <div className="relative group">
              <Lock className={`absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-colors ${errors.password ? 'text-red-400' : 'text-slate-400 group-focus-within:text-[#fbd700]'}`} />
              <input 
                type={showPassword ? "text" : "password"} 
                {...register('password', {
                  onChange: (e) => setPasswordInput(e.target.value)
                })} 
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

            {/* Live Strength Indicator */}
            {passwordInput && (
              <div className="mt-2.5 p-3 rounded-xl border border-[#333] bg-[#1a1a1a] transition-all duration-300 space-y-2">
                <div className="flex justify-between items-center text-[11px] font-bold">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>مستوى أمان كلمة المرور:</span>
                  </span>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${passwordStrength.textColor}`}>
                    {passwordStrength.label}
                  </span>
                </div>
                <div className="w-full bg-[#262626] rounded-full h-2 overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${passwordStrength.color}`} 
                    style={{ width: `${passwordStrength.score}%` }} 
                  />
                </div>
              </div>
            )}

            {errors.password && <p className="text-red-400 text-[11px] font-bold mr-1 mt-1">{errors.password.message}</p>}
          </div>

          {/* Confirm Password Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 mr-1 block">تأكيد كلمة المرور</label>
            <div className="relative group">
              <Lock className={`absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 transition-colors ${errors.confirmPassword ? 'text-red-400' : 'text-slate-400 group-focus-within:text-[#fbd700]'}`} />
              <input 
                type={showConfirmPassword ? "text" : "password"} 
                {...register('confirmPassword')} 
                onKeyDown={handleKeyDown}
                placeholder="••••••••" 
                className={`w-full pl-12 pr-11 py-3.5 bg-[#1a1a1a] border rounded-xl outline-none transition-all text-white placeholder-slate-500 text-sm ${errors.confirmPassword ? 'border-red-500/50 focus:border-red-500' : 'border-[#333] focus:border-[#fbd700]'}`} 
                dir="ltr"
                aria-invalid={!!errors.confirmPassword}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1 cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.confirmPassword && <p className="text-red-400 text-[11px] font-bold mr-1 mt-1">{errors.confirmPassword.message}</p>}
          </div>

          {isCapsLockOn && (
            <div className="text-amber-300 text-[11px] font-bold mr-1 mt-1 flex items-center gap-1.5 bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-500/30">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>تنبيه: زر الحروف الكبيرة (Caps Lock) مفعّل</span>
            </div>
          )}

          {/* Security Policy Acceptance Notice */}
          <div className="p-3 bg-[#181818] border border-[#262626] rounded-xl flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
              بضغطك على إنشاء حساب، أنت توافق على شروط الخدمة وسياسة الخصوصية وتأكيد حماية بياناتك وفق معايير الأمان العالمية.
            </p>
          </div>

          <button 
            type="submit" 
            disabled={isLoading} 
            className="w-full py-4 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl shadow-lg transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 text-sm cursor-pointer mt-2 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>جاري إنشاء الحساب والمصادقة...</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>إنشاء حسابي الآن</span>
              </>
            )}
          </button>
        </form>

        {/* Login Prompt Footer */}
        <div className="mt-8 pt-6 border-t border-[#262626] text-center">
          <p className="text-xs text-slate-400 font-medium">
            لديك حساب بالفعل في المنظومة؟{' '}
            <Link to="/login" className="text-[#fbd700] hover:underline font-black transition-colors mr-1 cursor-pointer">
              تسجيل الدخول
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

