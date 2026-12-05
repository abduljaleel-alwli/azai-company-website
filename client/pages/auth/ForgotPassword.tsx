import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useUi } from '../../context/UiContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { fetchApi } from '../../services/api.js';
import { Mail, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';

export const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const { toast } = useUi();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate(user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast('يرجى إدخال البريد الإلكتروني', 'error');
      return;
    }

    setIsLoading(true);
    try {
      // The backend returns a generic success message to prevent email enumeration
      const data = await fetchApi('/auth/recovery/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setIsSent(true);
      toast(data.message || 'تم إرسال الرابط', 'success');
    } catch (err: any) {
      toast(err.message || 'حدث خطأ. يرجى المحاولة لاحقاً', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0e0e0e] text-slate-100 relative overflow-hidden w-full selection:bg-[#fbd700] selection:text-black font-sans" dir="rtl">
      <SeoHead title="استعادة كلمة المرور - AZAI" robots="noindex, nofollow" />
      {/* Background Tech Elements */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-15%] right-[-10%] w-[600px] h-[600px] bg-[#fbd700]/5 rounded-full blur-[140px]" />
        <div className="absolute bottom-[-15%] left-[-10%] w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[140px]" />
        <div className="absolute inset-0 tech-grid-pattern opacity-25" />
      </div>

      {/* Top Navigation */}
      <div className="absolute top-6 left-6 right-6 z-20 flex items-center justify-between max-w-7xl mx-auto">
        <Link 
          to="/" 
          className="flex items-center gap-2 px-4 py-2 bg-[#181818] border border-[#2a2a2a] rounded-full text-xs font-bold text-slate-200 hover:text-white hover:border-[#fbd700]/50 transition-all duration-200 shadow-sm cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة للرئيسية</span>
        </Link>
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
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">استعادة كلمة المرور</h2>
          <p className="mt-2 text-xs font-medium text-slate-400 max-w-[300px] mx-auto leading-relaxed">
            أدخل بريدك الإلكتروني وسنرسل لك رابطاً مشفراً لإعادة التعيين بأمان.
          </p>
        </div>

        {!isSent ? (
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-xs font-bold text-slate-300 mr-1">
                البريد الإلكتروني
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <Mail className="h-4.5 w-4.5 text-slate-400 group-focus-within:text-[#fbd700] transition-colors" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-4 pr-11 py-3.5 bg-[#1a1a1a] border border-[#333] placeholder-slate-500 text-white rounded-xl focus:outline-none focus:border-[#fbd700] text-sm transition-all"
                  placeholder="name@example.com"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black rounded-xl shadow-lg transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  'إرسال رابط الاستعادة'
                )}
              </button>
            </div>
          </form>
        ) : (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 bg-[#181818] rounded-2xl border border-[#262626] text-center space-y-4"
          >
            <div className="mx-auto w-12 h-12 bg-emerald-950/60 border border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center">
              <Mail className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">تحقق من بريدك الإلكتروني</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              إذا كان البريد الإلكتروني مسجلاً لدينا، فستتلقى رابط إعادة التعيين خلال دقائق. الرابط صالح لمدة 15 دقيقة فقط.
            </p>
          </motion.div>
        )}

        <div className="mt-8 pt-6 border-t border-[#262626] text-center">
          <Link to="/login" className="inline-flex items-center justify-center gap-2 text-xs font-bold text-[#fbd700] hover:underline transition-colors">
            <ArrowRight className="w-4 h-4" />
            العودة لتسجيل الدخول
          </Link>
        </div>
      </motion.div>
    </div>
  );
};
