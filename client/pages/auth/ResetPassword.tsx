import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useUi } from '../../context/UiContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { fetchApi } from '../../services/api.js';
import { Lock, Eye, EyeOff, Loader2, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { hasUppercase, hasLowercase, hasNumber, hasSpecialChar } from '../../../shared/validations.js';
import { SeoHead } from '@client/components/SeoHead';

export const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { toast } = useUi();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      navigate(user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Strict Validation States
  const validations = {
    length: password.length >= 8,
    upper: hasUppercase(password),
    lower: hasLowercase(password),
    number: hasNumber(password),
    special: hasSpecialChar(password),
  };
  
  const isValid = Object.values(validations).every(Boolean);

  useEffect(() => {
    if (!token) {
      toast('رابط غير صالح أو مفقود', 'error');
    }
  }, [token, toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!token) {
      toast('لا يمكن إكمال العملية: الرمز مفقود', 'error');
      return;
    }

    if (!isValid) {
      toast('يرجى استيفاء جميع شروط كلمة المرور', 'error');
      return;
    }

    setIsLoading(true);
    try {
      const data = await fetchApi('/auth/recovery/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setIsSuccess(true);
      toast(data.message || 'تمت العملية بنجاح', 'success');
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (err: any) {
      // Could be token expired, invalid token, or rate limit
      toast(err.message || 'فشلت عملية الاستعادة. قد يكون الرابط منتهي الصلاحية.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const ValidationItem = ({ isValid, text }: { isValid: boolean, text: string }) => (
    <div className={`flex items-center gap-2 text-xs transition-colors ${isValid ? 'text-[#fbd700]' : 'text-slate-500'}`}>
      {isValid ? <CheckCircle2 className="w-4 h-4 text-[#fbd700]" /> : <XCircle className="w-4 h-4 text-slate-500" />}
      <span>{text}</span>
    </div>
  );

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 font-sans" dir="rtl">
        <SeoHead title="رابط غير صالح - AZAI" robots="noindex, nofollow" />
        <div className="max-w-md w-full bg-[#141414] rounded-[2.5rem] p-8 text-center shadow-2xl border border-[#262626] space-y-4">
          <div className="mx-auto h-16 w-16 bg-red-950/40 border border-red-500/30 text-red-400 rounded-full flex items-center justify-center">
            <XCircle className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-black text-white">رابط غير صالح</h2>
          <p className="text-slate-400 text-xs font-medium">الرابط المستخدم غير صالح أو منتهي الصلاحية.</p>
          <Link to="/forgot-password" className="inline-flex items-center justify-center px-6 py-3 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl text-xs transition-all shadow-md">
            طلب رابط جديد
          </Link>
        </div>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 font-sans" dir="rtl">
        <SeoHead title="تم إعادة التعيين بنجاح - AZAI" robots="noindex, nofollow" />
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-[#141414] rounded-[2.5rem] p-8 shadow-2xl border border-[#262626] text-center space-y-6"
        >
          <div className="mx-auto w-16 h-16 bg-[#1e1e1e] border border-[#333] text-[#fbd700] rounded-2xl flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-[#fbd700]" />
          </div>
          <h2 className="text-2xl font-black text-white">تم بنجاح!</h2>
          <p className="text-slate-400 text-xs leading-relaxed">
            تمت إعادة تعيين كلمة المرور الخاصة بك بنجاح. سيتم توجيهك إلى صفحة تسجيل الدخول...
          </p>
          <Link to="/login" className="block w-full py-3.5 text-xs font-black rounded-xl text-black bg-[#fbd700] hover:bg-[#e5c400] transition-all shadow-md">
            تسجيل الدخول الآن
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 relative overflow-hidden w-full selection:bg-[#fbd700] selection:text-black font-sans" dir="rtl">
      <SeoHead title="إعادة تعيين كلمة المرور - AZAI" robots="noindex, nofollow" />
      {/* Background Tech Elements */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-15%] right-[-10%] w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[140px]" />
        <div className="absolute bottom-[-15%] left-[-10%] w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[140px]" />
        <div className="absolute inset-0 tech-grid-pattern opacity-25" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="max-w-md w-full bg-[#141414] rounded-[2.5rem] p-8 md:p-10 shadow-2xl border border-[#262626] relative z-10 my-12"
      >
        <div className="text-center mb-8">
          <div className="mx-auto h-16 w-16 bg-[#1e1e1e] border border-[#333] text-[#fbd700] rounded-2xl flex items-center justify-center mb-4 shadow-md">
            <ShieldCheck className="h-8 w-8 text-[#fbd700]" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">كلمة مرور جديدة</h2>
          <p className="mt-2 text-xs font-medium text-slate-400 max-w-[300px] mx-auto leading-relaxed">
            يرجى إدخال كلمة المرور الجديدة الخاصة بك لتأمين حسابك.
          </p>
        </div>

        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-bold text-slate-300 mr-1">
              كلمة المرور الجديدة
            </label>
            <div className="relative group">
              <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                <Lock className="h-4.5 w-4.5 text-slate-400 group-focus-within:text-[#fbd700] transition-colors" />
              </div>
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-12 pr-11 py-3.5 bg-[#1a1a1a] border border-[#333] placeholder-slate-500 text-white rounded-xl focus:outline-none focus:border-[#fbd700] text-sm transition-all"
                placeholder="********"
              />
              <button
                type="button"
                className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff className="h-4.5 w-4.5" />
                ) : (
                  <Eye className="h-4.5 w-4.5" />
                )}
              </button>
            </div>
            
            <div className="mt-4 p-4 bg-[#1a1a1a] rounded-xl border border-[#262626] space-y-2">
              <p className="text-xs font-bold text-slate-300 mb-2">متطلبات الأمان:</p>
              <ValidationItem isValid={validations.length} text="8 أحرف على الأقل" />
              <ValidationItem isValid={validations.upper} text="حرف كبير واحد (A-Z)" />
              <ValidationItem isValid={validations.lower} text="حرف صغير واحد (a-z)" />
              <ValidationItem isValid={validations.number} text="رقم واحد (0-9)" />
              <ValidationItem isValid={validations.special} text="رمز خاص (!@#$%^&*)" />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoading || !isValid}
              className="w-full py-4 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl shadow-lg transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                'تعيين كلمة المرور'
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
