import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, CheckCircle2, XCircle, Mail, ArrowRight, RefreshCw, Sparkles, Lightbulb, Lock } from 'lucide-react';
import { authService } from '@client/services/authService';
import { SeoHead } from '@client/components/SeoHead';

export const VerifyEmail: React.FC = () => {
  const [status, setStatus] = useState<'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get('token');

    if (token) {
      handleVerification(token);
    } else {
      setStatus('IDLE');
    }
  }, [location.search]);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleVerification = async (rawToken: string) => {
    setStatus('LOADING');
    setMessage('');
    try {
      const res = await authService.verifyEmail(rawToken);
      setStatus('SUCCESS');
      setMessage(res.message || 'تم تفعيل حسابك بنجاح! يمكنك الآن تسجيل الدخول.');
    } catch (err: any) {
      setStatus('ERROR');
      setMessage(err.message || 'رمز التفعيل غير صالح أو منتهي الصلاحية.');
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail || isResending || cooldown > 0) return;

    setIsResending(true);
    setResendMessage(null);

    try {
      const res = await authService.resendVerification(resendEmail);
      setResendMessage(res.message || 'تم إرسال رابط التفعيل إلى بريدك الإلكتروني إذا كان مسجلاً لدينا.');
      setCooldown(60); // 60s cooldown
    } catch (err: any) {
      setResendMessage(err.message || 'تعذر إرسال الطلب، يرجى المحاولة لاحقاً.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 relative overflow-hidden w-full selection:bg-[#fbd700] selection:text-black font-sans" dir="rtl">
      <SeoHead title="تأكيد وتفعيل الحساب - AZAI" robots="noindex, nofollow" />
      {/* Background Tech Effects */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[120px]" />
        <div className="absolute inset-0 tech-grid-pattern opacity-25" />
      </div>

      {/* Floating Back to Home Badge */}
      <div className="absolute top-6 left-6 z-20">
        <Link 
          to="/" 
          className="flex items-center gap-2 px-4 py-2 bg-[#181818] border border-[#2a2a2a] rounded-full text-xs font-bold text-slate-200 hover:text-white hover:border-[#fbd700]/50 transition-all duration-200 shadow-sm cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة للرئيسية</span>
        </Link>
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="max-w-[520px] w-full bg-[#141414] rounded-[2.5rem] p-8 md:p-10 shadow-2xl border border-[#262626] relative z-10 text-center my-12"
      >
        <AnimatePresence mode="wait">
          {status === 'LOADING' && (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
              <div className="w-20 h-20 bg-[#1e1e1e] border border-[#333] rounded-full flex items-center justify-center mx-auto text-[#fbd700] relative">
                <RefreshCw className="w-10 h-10 animate-spin text-[#fbd700]" />
                <span className="absolute inset-0 rounded-full border-2 border-[#fbd700]/30 animate-ping" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-white mb-2">جاري التفعيل...</h2>
                <p className="text-slate-400 text-xs font-semibold max-w-sm mx-auto">
                  نقوم بالتحقق من التوكن المشفر وتأكيد حسابك لدى خوادمنا بأمان عالي.
                </p>
              </div>
            </motion.div>
          )}

          {status === 'SUCCESS' && (
            <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="space-y-6">
              <div className="w-20 h-20 bg-emerald-950/60 border border-emerald-500/30 rounded-3xl flex items-center justify-center mx-auto text-emerald-400 shadow-lg">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-white mb-2">تم تفعيل البريد بنجاح!</h2>
                <p className="text-slate-300 text-sm font-semibold max-w-sm mx-auto leading-relaxed">
                  {message}
                </p>
              </div>
              <div className="pt-4">
                <Link
                  to="/login"
                  className="w-full py-4 px-6 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
                >
                  <Lock className="w-4 h-4" />
                  <span>متابعة وتسجيل الدخول</span>
                </Link>
              </div>
            </motion.div>
          )}

          {(status === 'ERROR' || status === 'IDLE') && (
            <motion.div key="error_or_idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
              <div className="w-20 h-20 bg-[#1e1e1e] border border-[#333] rounded-3xl flex items-center justify-center mx-auto text-[#fbd700] shadow-md">
                {status === 'ERROR' ? <XCircle className="w-10 h-10 text-red-400" /> : <ShieldCheck className="w-10 h-10 text-[#fbd700]" />}
              </div>

              <div>
                <h2 className="text-2xl font-black text-white mb-2">
                  {status === 'ERROR' ? 'تعذر تفعيل البريد' : 'تأكيد البريد الإلكتروني'}
                </h2>
                <p className="text-slate-400 text-xs font-semibold max-w-sm mx-auto leading-relaxed">
                  {status === 'ERROR' 
                    ? message 
                    : 'يمكنك طلب رابط تفعيل جديد لبريدك الإلكتروني لتستمتع بكافة خدمات المنصة.'}
                </p>
              </div>

              {/* Resend Form */}
              <form onSubmit={handleResend} className="space-y-4 pt-2 text-right">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 mr-1 block">البريد الإلكتروني للحساب</label>
                  <div className="relative group">
                    <Mail className="absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 group-focus-within:text-[#fbd700] transition-colors" />
                    <input 
                      type="email" 
                      required
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-4 pr-11 py-3.5 bg-[#1a1a1a] border border-[#333] rounded-xl outline-none focus:border-[#fbd700] transition-all text-white placeholder-slate-500 text-sm"
                      dir="ltr"
                    />
                  </div>
                </div>

                {resendMessage && (
                  <motion.div 
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 bg-amber-950/40 text-amber-300 rounded-xl text-xs font-bold border border-amber-500/30 flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{resendMessage}</span>
                  </motion.div>
                )}

                <button 
                  type="submit" 
                  disabled={isResending || cooldown > 0}
                  className="w-full py-4 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl shadow-md transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  {isResending ? (
                    <>
                      <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      <span>جاري إرسال الرابط...</span>
                    </>
                  ) : cooldown > 0 ? (
                    <span>يرجى الانتظار ({cooldown} ثانية)</span>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      <span>إعادة إرسال رابط التفعيل</span>
                    </>
                  )}
                </button>
              </form>

              <div className="pt-6 border-t border-[#262626] flex items-center justify-center gap-4 text-xs font-bold">
                <Link to="/login" className="text-slate-400 hover:text-[#fbd700] transition-colors">
                  العودة لتسجيل الدخول
                </Link>
                <span className="text-slate-600">•</span>
                <Link to="/register" className="text-slate-400 hover:text-[#fbd700] transition-colors">
                  إنشاء حساب جديد
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
