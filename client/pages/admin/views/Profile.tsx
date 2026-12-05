import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { useAuth } from '@client/context/AuthContext';
import { authService } from '@client/services/authService';
import { fetchApi } from '@client/services/api';
import { 
  User, ShieldCheck, Mail, Phone, Lock, Smartphone, Monitor, 
  History, AlertCircle, RefreshCw, KeyRound, CheckCircle2, 
  ShieldAlert, Sparkles, Fingerprint, Clock, Activity, 
  Check, Trash2, Shield, Eye, EyeOff, Clipboard, Users
} from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { cn } from '@client/lib/utils';
import { PhoneInput } from '@client/components/PhoneInput';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

export const Profile: React.FC = () => {
   const { user, setUser } = useAuth();
   const [activeTab, setActiveTab] = useState<'general' | 'security' | 'devices' | 'audit'>('general');
   const [isLoading, setIsLoading] = useState(false);
   const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

   const [sessions, setSessions] = useState<any[]>([]);
   const [auditLogs, setAuditLogs] = useState<any[]>([]);
   const [totpSetup, setTotpSetup] = useState<{ qrCodeUrl: string, secret: string } | null>(null);
   const [backupCodes, setBackupCodes] = useState<string[]>([]);
   const [is2FAEnabled, setIs2FAEnabled] = useState(user?.is2FAEnabled || false);

   const { register, handleSubmit, reset, watch, control, formState: { errors } } = useForm({
      mode: 'onTouched'
   });
   const [totpCodeInput, setTotpCodeInput] = useState('');
   const [disablePasswordInput, setDisablePasswordInput] = useState('');
   
   // State for premium password visibility toggle
   const [showNewPassword, setShowNewPassword] = useState(false);
   const [showCurrentPassword, setShowCurrentPassword] = useState(false);
   
   // Clipboard copy interaction
   const [copiedText, setCopiedText] = useState<string | null>(null);

   const { data: fullUser, error: fetchError } = useSWR(
     'authUserFull', 
     () => authService.getProfile('full', true),
     { revalidateOnFocus: false }
   );

   useEffect(() => {
      if (fullUser) setUser(fullUser);
   }, [fullUser]);

   useEffect(() => {
      // Sync local state if context updates later
      setIs2FAEnabled(user?.is2FAEnabled || false);
      reset({
         name: user?.name || '',
         email: user?.email || '',
         phone: user?.phone || ''
      });
   }, [user, reset]);

   const [isRefreshingSessions, setIsRefreshingSessions] = useState(false);
   const fetchSessions = async () => {
      setIsRefreshingSessions(true);
      try {
         const data = await fetchApi('/admin/profile/sessions');
         setSessions(data);
      } catch(e) {} finally {
         setIsRefreshingSessions(false);
      }
   };

   const [isRefreshingAuditLogs, setIsRefreshingAuditLogs] = useState(false);
   const fetchAuditLogs = async () => {
      setIsRefreshingAuditLogs(true);
      try {
         const data = await fetchApi('/admin/profile/audit-logs');
         setAuditLogs(data);
      } catch(e) {} finally {
         setIsRefreshingAuditLogs(false);
      }
   };

   useEffect(() => {
      if (activeTab === 'devices') fetchSessions();
      if (activeTab === 'audit') fetchAuditLogs();
   }, [activeTab]);

   const onGeneralSubmit = async (data: any) => {
      if (isLoading) return;
      setIsLoading(true);
      setMessage(null);
      try {
         const updateParams: any = { name: data.name, phone: data.phone };
         if (data.email !== user?.email) updateParams.email = data.email;
         if (data.newPassword) updateParams.newPassword = data.newPassword;
         if (data.email !== user?.email || data.newPassword) {
            updateParams.password = data.currentPassword;
         }

         const updatedUser = await fetchApi('/admin/profile', {
            method: 'PUT',
            body: JSON.stringify(updateParams)
         });
         
         setUser({ ...user, ...updatedUser } as any);
         setMessage({ text: 'تم تحديث ملفك الشخصي بنجاح، وتثبيت المعايير الأمنيّة الجديدة.', type: 'success' });
         setTimeout(() => setMessage(null), 6000);
      } catch(e: any) {
         setMessage({ text: e.message || 'حدث خطأ غير متوقع أثناء معالجة وحفظ البيانات الشخصية', type: 'error' });
      }
      setIsLoading(false);
   };

   const start2FASetup = async () => {
      try {
         setIsLoading(true);
         const res = await fetchApi('/admin/profile/2fa/setup', { method: 'POST' });
         setTotpSetup(res);
      } catch(e: any) {
         setMessage({ text: e.message, type: 'error' });
      } finally { setIsLoading(false); }
   };

   const enable2FA = async () => {
      try {
         setIsLoading(true);
         const res = await fetchApi('/admin/profile/2fa/enable', { 
            method: 'POST', body: JSON.stringify({ token: totpCodeInput }) 
         });
         setBackupCodes(res.backupCodes || []);
         setIs2FAEnabled(true);
         setUser({ ...user, is2FAEnabled: true } as any);
         if (res.token) localStorage.setItem('token', res.token);
         setTotpSetup(null);
         setMessage({ text: 'تهانينا! تم تفعيل نظام درع الأمان الثنائي 2FA بنجاح لحماية حسابك.', type: 'success' });
         setTimeout(() => setMessage(null), 6000);
      } catch(e: any) {
         setMessage({ text: e.message, type: 'error' });
      } finally { setIsLoading(false); }
   };

   const disable2FA = async () => {
      try {
         setIsLoading(true);
         const res = await fetchApi('/admin/profile/2fa/disable', { 
            method: 'POST', body: JSON.stringify({ password: disablePasswordInput }) 
         });
         setIs2FAEnabled(false);
         setUser({ ...user, is2FAEnabled: false } as any);
         if (res.token) localStorage.setItem('token', res.token);
         setMessage({ text: 'تم إيقاف طبقة الحماية وجارٍ تفعيل تسجيل الدخول الاعتيادي.', type: 'success' });
         setTimeout(() => setMessage(null), 6000);
      } catch(e: any) {
         setMessage({ text: e.message, type: 'error' });
      } finally { setIsLoading(false); }
   };

   const revokeSession = async (id: string) => {
      try {
         await fetchApi(`/admin/profile/sessions/${id}/revoke`, { method: 'POST' });
         fetchSessions();
         setMessage({ text: 'تم إلغاء ترخيص الجلسة والاتصال المرتبط بنجاح.', type: 'success' });
         setTimeout(() => setMessage(null), 4000);
      } catch(e: any) {
         setMessage({ text: e.message, type: 'error' });
      }
   };

   const copySecretToClipboard = (text: string) => {
      navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(null), 2500);
   };

   const emailChanged = watch('email') && watch('email') !== user?.email;
   const newPasswordSet = !!watch('newPassword');
   const requireCurrentPassword = emailChanged || newPasswordSet;

   return (
      <div className="max-w-6xl mx-auto py-8 px-4 text-right selection:bg-indigo-50 selection:text-indigo-900" dir="rtl">
         
         {/* Decorative Background Accents */}
         <div className="absolute top-0 left-12 w-[350px] h-[350px] bg-indigo-500/5 rounded-full blur-[90px] pointer-events-none" />
         <div className="absolute top-1/3 right-12 w-[250px] h-[250px] bg-emerald-500/5 rounded-full blur-[80px] pointer-events-none" />

         {/* Luxury Header Banner card */}
         <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-[0_12px_45px_rgba(0,0,0,0.012)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 transition-all">
            <div className="absolute top-0 right-1/4 w-[250px] h-[250px] bg-slate-100 rounded-full blur-[70px] pointer-events-none" />
            
            <div className="flex items-center gap-5 relative z-10">
               {/* Ambient Animated Shield Avatar */}
               <div className="relative group">
                  <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-indigo-500 to-emerald-500 opacity-20 group-hover:opacity-35 blur-md transition-all duration-500" />
                  <div className="relative w-16 h-16 bg-gradient-to-tr from-slate-900 to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-xl shadow-slate-900/10 shrink-0 select-none">
                     {user?.name ? (
                        <span className="text-xl font-black">{user.name.charAt(0).toUpperCase()}</span>
                     ) : (
                        <User className="w-7 h-7 text-indigo-400" />
                     )}
                  </div>
               </div>
               
               <div>
                  <div className="flex items-center flex-wrap gap-2">
                     <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">{user?.name || 'مدير النظام'}</h2>
                     <span className="px-2.5 py-0.5 bg-slate-900 text-white text-[10px] font-black rounded-lg uppercase tracking-wide">المدير الفائق</span>
                     {is2FAEnabled ? (
                        <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] font-black border border-emerald-100 rounded-lg flex items-center gap-1">
                           <Shield className="w-3 h-3 text-emerald-500 fill-emerald-500/20" /> درع الأمان مفعل
                        </span>
                     ) : (
                        <span className="px-2.5 py-0.5 bg-amber-50 text-amber-800 text-[10px] font-black border border-amber-100 rounded-lg inline-flex items-center gap-1">
                           <ShieldAlert className="w-3 h-3 text-amber-500" /> أمان معتدل
                        </span>
                     )}
                  </div>
                  <p className="text-slate-400 text-xs font-bold mt-1.5 leading-relaxed">تاريخ الانضمام ودور الحساب الفائق: نظام مستقل مُحكم التشفير ومؤمن ضد الاختراق.</p>
               </div>
            </div>

            <div className="flex items-center gap-3 relative z-10 w-full md:w-auto shrink-0 self-end md:self-auto">
               <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-400 font-bold flex items-center gap-2">
                  <Fingerprint className="w-4 h-4 text-slate-500" />
                  <span>معرف الجلسة مُشفر (SHA-256)</span>
               </div>
            </div>
         </div>

         {/* Success / Error Message banner */}
         <AnimatePresence mode="wait">
            {message && (
               <motion.div 
                 initial={{ opacity: 0, y: -15, scale: 0.98 }}
                 animate={{ opacity: 1, y: 0, scale: 1 }}
                 exit={{ opacity: 0, y: -15, scale: 0.98 }}
                 transition={{ duration: 0.3 }}
                 className={cn(
                   "p-5 mb-8 rounded-[1.5rem] font-bold border flex items-start gap-3.5 text-xs shadow-sm relative overflow-hidden", 
                   message.type === 'success' 
                     ? 'bg-emerald-50/70 text-emerald-950 border-emerald-200' 
                     : 'bg-rose-50/70 text-rose-950 border-rose-200'
                 )}
               >
                  <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
                  <div className={cn("p-1.5 rounded-lg shrink-0", message.type === 'success' ? 'bg-emerald-100/70 text-emerald-600' : 'bg-rose-100/70 text-rose-500')}>
                     {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                  </div>
                  <div className="space-y-1">
                     <h4 className="font-black">{message.type === 'success' ? 'إشعار أمني ناجح' : 'فشل الإجراء'}</h4>
                     <p className="leading-relaxed opacity-90">{message.text}</p>
                  </div>
               </motion.div>
            )}
         </AnimatePresence>

         {/* Main Workspace Frame */}
         <div className="bg-white rounded-[2rem] border border-slate-200/50 shadow-[0_12px_45px_rgba(0,0,0,0.015)] overflow-hidden flex flex-col md:flex-row min-h-[620px] transition-all">
            
            {/* Elegant Sidebar Navigation */}
            <div className="w-full md:w-64 bg-slate-50/50 p-4 md:p-6 flex flex-row md:flex-col gap-2 md:gap-2.5 overflow-x-auto md:overflow-visible border-b md:border-b-0 md:border-l border-slate-200 shrink-0 scrollbar-none" style={{ scrollbarWidth: 'none' }}>
               <div className="hidden md:block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 px-3 mt-1">أدوات التحكم والأمان</div>
               
               <button 
                 type="button"
                 onClick={() => setActiveTab('general')} 
                 className={cn(
                   "whitespace-nowrap px-4 py-2.5 md:py-3 rounded-2xl font-black text-xs flex items-center justify-between gap-3 transition-all cursor-pointer group shrink-0 md:w-full", 
                   activeTab === 'general' 
                     ? 'bg-slate-900 text-white shadow-md shadow-slate-950/10' 
                     : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                 )}
               >
                  <span className="flex items-center gap-2.5">
                     <User className={cn("w-4 h-4 transition-colors", activeTab === 'general' ? 'text-indigo-400' : 'text-slate-400 group-hover:text-slate-900')} /> 
                     <span>المعلومات الشخصية</span>
                  </span>
                  <span className={cn("w-1.5 h-1.5 rounded-full hidden md:block", activeTab === 'general' ? 'bg-indigo-400' : 'bg-transparent')} />
               </button>

               <button 
                 type="button"
                 onClick={() => setActiveTab('security')} 
                 className={cn(
                   "whitespace-nowrap px-4 py-2.5 md:py-3 rounded-2xl font-black text-xs flex items-center justify-between gap-3 transition-all cursor-pointer group shrink-0 md:w-full", 
                   activeTab === 'security' 
                     ? 'bg-slate-900 text-white shadow-md shadow-slate-950/10' 
                     : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                 )}
               >
                  <span className="flex items-center gap-2.5">
                     <ShieldCheck className={cn("w-4 h-4 transition-colors", activeTab === 'security' ? 'text-emerald-400' : 'text-slate-400 group-hover:text-slate-900')} /> 
                     <span>الأمان و 2FA</span>
                  </span>
                  {is2FAEnabled ? (
                     <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 md:animate-pulse shrink-0" />
                  ) : (
                     <span className={cn("w-1.5 h-1.5 rounded-full hidden md:block", activeTab === 'security' ? 'bg-emerald-400' : 'bg-transparent')} />
                  )}
               </button>

               <button 
                 type="button"
                 onClick={() => setActiveTab('devices')} 
                 className={cn(
                   "whitespace-nowrap px-4 py-2.5 md:py-3 rounded-2xl font-black text-xs flex items-center justify-between gap-3 transition-all cursor-pointer group shrink-0 md:w-full", 
                   activeTab === 'devices' 
                     ? 'bg-slate-900 text-white shadow-md shadow-slate-950/10' 
                     : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                 )}
               >
                  <span className="flex items-center gap-2.5">
                     <Monitor className={cn("w-4 h-4 transition-colors", activeTab === 'devices' ? 'text-indigo-400' : 'text-slate-400 group-hover:text-slate-900')} /> 
                     <span>الأجهزة النشطة</span>
                  </span>
                  <span className={cn("w-1.5 h-1.5 rounded-full hidden md:block", activeTab === 'devices' ? 'bg-indigo-500' : 'bg-transparent')} />
               </button>

               <button 
                 type="button"
                 onClick={() => setActiveTab('audit')} 
                 className={cn(
                   "whitespace-nowrap px-4 py-2.5 md:py-3 rounded-2xl font-black text-xs flex items-center justify-between gap-3 transition-all cursor-pointer group shrink-0 md:w-full", 
                   activeTab === 'audit' 
                     ? 'bg-slate-900 text-white shadow-md shadow-slate-950/10' 
                     : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                 )}
               >
                  <span className="flex items-center gap-2.5">
                     <History className={cn("w-4 h-4 transition-colors", activeTab === 'audit' ? 'text-indigo-400' : 'text-slate-400 group-hover:text-slate-900')} /> 
                     <span>سجل النشاطات</span>
                  </span>
                  <span className={cn("w-1.5 h-1.5 rounded-full hidden md:block", activeTab === 'audit' ? 'bg-indigo-400' : 'bg-transparent')} />
               </button>
            </div>

            {/* Content Area Rendering with Animations */}
            <div className="flex-1 p-6 md:p-10 relative overflow-y-auto">
               <AnimatePresence mode="wait">
                  
                  {/* Tab 1: General Profile Settings */}
                  {activeTab === 'general' && (
                     <motion.div 
                       key="general" 
                       initial={{ opacity: 0, y: 15 }} 
                       animate={{ opacity: 1, y: 0 }} 
                       exit={{ opacity: 0, y: -15 }}
                       transition={{ duration: 0.25 }}
                       className="space-y-6"
                     >
                        <div>
                           <h3 className="text-lg font-black text-slate-900">المعلومات الشخصية</h3>
                           <p className="text-slate-400 text-xs font-bold mt-1">تحديث وتوثيق الاسم والبيانات الأساسية وقنوات الفوترة.</p>
                        </div>

                        <form onSubmit={handleSubmit(onGeneralSubmit)} className="space-y-6 max-w-2xl">
                           
                           {/* Inputs Grid Layout */}
                           <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                              <div className="space-y-2">
                                 <label className="text-xs font-black text-slate-500">الاسم الكامل</label>
                                 <div className="relative">
                                    <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                                       <User className="w-4 h-4 text-slate-400" />
                                    </div>
                                    <input 
                                       type="text" 
                                       {...register('name')} 
                                       placeholder="اسمك الكامل"
                                       className="w-full pl-4 pr-11 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-slate-800 outline-none focus:ring-4 focus:ring-slate-950/5 text-xs font-bold text-slate-800" 
                                    />
                                 </div>
                              </div>
                              
                              <div className="space-y-2">
                                 <div className="flex justify-between items-center text-xs font-black text-slate-500">
                                    <label>رقم الهاتف المباشر</label>
                                    <span className="text-[10px] text-slate-400 font-bold">اختياري</span>
                                 </div>
                                 <div className="relative">
                                    <Controller
                                      name="phone"
                                      control={control}
                                      render={({ field }) => (
                                        <PhoneInput
                                          {...field}
                                          placeholder="+970 59 000 0000"
                                          value={field.value || ''}
                                        />
                                      )}
                                    />
                                 </div>
                              </div>
                           </div>

                           <div className="space-y-2">
                              <label className="text-xs font-black text-slate-500">البريد الإلكتروني المعتمد</label>
                              <div className="relative">
                                 <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                                    <Mail className="w-4 h-4 text-slate-400" />
                                 </div>
                                 <input 
                                    type="email" 
                                    {...register('email')} 
                                    dir="ltr" 
                                    placeholder="yourname@gmail.com"
                                    className="w-full pl-4 pr-11 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-slate-800 outline-none focus:ring-4 focus:ring-slate-950/5 text-xs font-bold text-slate-800 select-all" 
                                 />
                              </div>
                           </div>

                           {/* Change password subsection */}
                           <div className="pt-6 border-t border-slate-100 space-y-4">
                              <div>
                                 <h4 className="font-black text-xs text-slate-900">تحديث كلمة المرور</h4>
                                 <p className="text-[11px] text-slate-400 font-bold mt-1">اترك هذا الحقل فارغاً في حال لم ترغب بتغيير كلمة المرور الحالية.</p>
                              </div>
                              <div className="relative">
                                 <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                                    <Lock className="w-4 h-4 text-slate-400" />
                                 </div>
                                 <input 
                                    type={showNewPassword ? "text" : "password"} 
                                    {...register('newPassword')} 
                                    placeholder="اكتب كلمة مرور جديدة صلبة للتعزيز" 
                                    dir="ltr" 
                                    className="w-full pl-12 pr-11 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:border-slate-800 outline-none focus:ring-4 focus:ring-slate-950/5 text-xs font-bold text-slate-800" 
                                 />
                                 <button 
                                   type="button"
                                   onClick={() => setShowNewPassword(!showNewPassword)}
                                   className="absolute inset-y-0 left-4 flex items-center text-slate-400 hover:text-slate-800 transition-colors cursor-pointer"
                                 >
                                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                 </button>
                              </div>
                           </div>

                           {/* Zero-Trust Check Validation */}
                           <AnimatePresence>
                              {requireCurrentPassword && (
                                 <motion.div 
                                   initial={{ opacity: 0, height: 0 }}
                                   animate={{ opacity: 1, height: 'auto' }}
                                   exit={{ opacity: 0, height: 0 }}
                                   className="p-5 bg-amber-50/40 border border-amber-200/60 rounded-2xl space-y-3 mt-6 overflow-hidden"
                                 >
                                    <div className="flex gap-2 text-amber-900 font-black text-xs items-center">
                                       <ShieldAlert className="w-4.5 h-4.5 text-amber-600" /> 
                                       <span>إثبات الهوية والتحقق المشدد (Zero-Trust)</span>
                                    </div>
                                    <p className="text-[11px] text-amber-800 leading-relaxed font-bold">
                                       لقد قمت بتغيير بيانات حساسة وهامة لحماية ملفك الشخصي وعمليات التسجيل التابعة لك. يجب تأكيد الملكيّة بإدخال كلمة المرور الأساسيّة المعينة حالياً لمواصلة التحديث.
                                    </p>
                                    <div className="relative">
                                       <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                                          <Lock className="w-4.5 h-4.5 text-amber-500" />
                                       </div>
                                       <input 
                                          type={showCurrentPassword ? "text" : "password"} 
                                          {...register('currentPassword', { required: requireCurrentPassword })} 
                                          placeholder="كلمة المرور الأساسية الحالية" 
                                          dir="ltr" 
                                          className="w-full pl-12 pr-11 py-3 bg-white border border-amber-300 rounded-xl focus:border-amber-600 outline-none focus:ring-4 focus:ring-amber-500/10 text-xs font-bold text-slate-800" 
                                       />
                                       <button 
                                         type="button"
                                         onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                         className="absolute inset-y-0 left-4 flex items-center text-slate-400 hover:text-slate-800 transition-colors cursor-pointer"
                                       >
                                          {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                       </button>
                                    </div>
                                 </motion.div>
                              )}
                           </AnimatePresence>

                           {/* Submit Button Block */}
                           <div className="pt-2">
                              <button 
                                disabled={isLoading} 
                                type="submit" 
                                className="w-full sm:w-auto px-8 py-3.5 bg-slate-900 hover:bg-slate-950 text-white font-black rounded-2xl shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 transition-all cursor-pointer text-xs"
                              >
                                 {isLoading ? (
                                    <span className="flex items-center gap-2">
                                       <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                                       جاري الحفظ والتشفير...
                                    </span>
                                 ) : 'حفظ ومزامنة الملف الشخصي'}
                              </button>
                           </div>
                        </form>
                     </motion.div>
                  )}

                  {/* Tab 2: Security & Multi Factor Authentication (2FA) */}
                  {activeTab === 'security' && (
                     <motion.div 
                       key="security" 
                       initial={{ opacity: 0, y: 15 }} 
                       animate={{ opacity: 1, y: 0 }} 
                       exit={{ opacity: 0, y: -15 }}
                       transition={{ duration: 0.25 }}
                       className="space-y-6"
                     >
                        <div>
                           <h3 className="text-lg font-black text-slate-900">المصادقة الثنائية ودرع الأمان 2FA</h3>
                           <p className="text-slate-400 text-xs font-bold mt-1">حصّن حساب السوبر أدمن ومنص العرض من الاختراقات المتقدمة والبرمجيات الخبيثة.</p>
                        </div>

                        {!is2FAEnabled ? (
                           !totpSetup ? (
                              <div className="border border-slate-200/60 bg-[#fafbfc] rounded-[2rem] p-8 md:p-12 text-center max-w-xl mx-auto flex flex-col items-center justify-center gap-5">
                                 <div className="w-16 h-16 rounded-3xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-xs relative">
                                    <div className="absolute -top-1 -left-1 w-3.5 h-3.5 bg-indigo-500 rounded-full animate-ping opacity-60" />
                                    <ShieldCheck className="w-8 h-8" />
                                 </div>
                                 
                                 <div>
                                    <h4 className="text-base font-black text-slate-900">حماية فائقة من هجمات انتحال الهوية</h4>
                                    <p className="text-slate-400 text-xs font-bold mt-2 max-w-[360px] leading-relaxed mx-auto">
                                       عند تفعيل ميزة درع التحقق، ستحتاج لإدخال ستة أرقام إضافية تولّد مؤقتاً عبر تطبيق التحقق (Authenticator) على هاتفك الجوال بجانب كلمة المرور.
                                    </p>
                                 </div>

                                 <button 
                                   onClick={start2FASetup} 
                                   disabled={isLoading} 
                                   className="px-6 py-3.5 bg-slate-900 hover:bg-slate-950 text-white font-black text-xs rounded-2xl shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-40"
                                 >
                                    تفعيل درع الأمان الثنائي
                                 </button>
                              </div>
                           ) : (
                              <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-indigo-100 shadow-sm max-w-xl mx-auto space-y-6">
                                 
                                 {/* Step 1: Scan layout */}
                                 <div className="border-b border-slate-100 pb-5 space-y-3">
                                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 text-[10px] font-black rounded-lg border border-indigo-100">الخطوة الأولى</span>
                                    <h4 className="text-base font-black text-slate-900">امسح كود الاستجابة السريعة (QR)</h4>
                                    <p className="text-slate-400 text-xs font-bold">افتح تطبيق Google Authenticator أو 1Password على هاتفك، وقم بالمسح أو تهيئة كود التهيئة الآمن أدناه:</p>
                                    
                                    <div className="flex flex-col items-center justify-center p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                                       <img src={totpSetup.qrCodeUrl} alt="QR Code" className="w-44 h-44 rounded-xl shadow-xs border border-slate-200 bg-white p-1" />
                                       
                                       <div className="mt-3 flex items-center gap-2 bg-white px-3.5 py-2 border border-slate-200 rounded-xl max-w-full font-mono text-xs font-black text-slate-700">
                                          <span className="truncate select-all max-w-[200px]">{totpSetup.secret}</span>
                                          <button 
                                            type="button"
                                            onClick={() => copySecretToClipboard(totpSetup.secret)} 
                                            className="p-1.5 hover:bg-slate-50 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors cursor-pointer"
                                            title="نسخ الكود"
                                          >
                                             {copiedText === totpSetup.secret ? <Check className="w-4 h-4 text-emerald-500" /> : <Clipboard className="w-4 h-4" />}
                                          </button>
                                       </div>
                                       {copiedText === totpSetup.secret && (
                                          <span className="text-[10px] text-emerald-600 font-bold mt-1">تم نسخ الرمز السري بنجاح للصبورة!</span>
                                       )}
                                    </div>
                                 </div>

                                 {/* Step 2: Verification Input Form */}
                                 <div className="space-y-4">
                                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 text-[10px] font-black rounded-lg border border-indigo-100">الخطوة الثانية</span>
                                    <h4 className="text-base font-black text-slate-900">أدخل رمز التأكيد المتولد بهاتفك</h4>
                                    
                                    <input 
                                       type="text" 
                                       value={totpCodeInput} 
                                       onChange={e => setTotpCodeInput(e.target.value)} 
                                       placeholder="######" 
                                       className="w-full text-center tracking-[0.4em] text-2xl font-mono px-4 py-3 bg-slate-50 border border-slate-200 focus:border-slate-800 rounded-2xl outline-none focus:ring-4 focus:ring-slate-900/5 text-slate-800 font-bold" 
                                       dir="ltr" 
                                    />
                                    
                                    <div className="flex gap-3 pt-4">
                                       <button 
                                         onClick={enable2FA} 
                                         disabled={isLoading || totpCodeInput.length < 6} 
                                         className="flex-1 px-4 py-3.5 bg-slate-900 hover:bg-slate-950 text-white font-black text-xs rounded-xl disabled:opacity-40 transition-colors cursor-pointer"
                                       >
                                          تأكيد وتشغيل درع الحماية
                                       </button>
                                       <button 
                                         onClick={() => setTotpSetup(null)} 
                                         className="px-5 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs rounded-xl transition-colors cursor-pointer"
                                       >
                                          تراجع وإلغاء
                                       </button>
                                    </div>
                                 </div>

                              </div>
                           )
                        ) : (
                           <div className="space-y-6">
                              
                              {/* Activated Indicator Block */}
                              <div className="bg-emerald-50/60 p-6 rounded-[2rem] border border-emerald-200 flex items-start gap-4">
                                 <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                                    <CheckCircle2 className="w-6 h-6" />
                                 </div>
                                 <div>
                                    <h3 className="text-base font-black text-emerald-900">المصادقة الثنائية نشطة جداً لحسابك</h3>
                                    <p className="text-emerald-700 text-xs font-bold mt-1 leading-relaxed">حسابك الآن مُحصن ومرتبط بتطبيق التحقق الذكي بشكل فعال. أي تسجيل دخول آخر سيتطلب الرمز لتجاوز محاولة الولوج.</p>
                                 </div>
                              </div>

                              {/* Backup/Recovery codes block */}
                              {backupCodes.length > 0 && (
                                 <div className="bg-amber-50/40 p-6 rounded-[2rem] border border-amber-200 space-y-4">
                                    <div className="flex gap-2 text-amber-950 font-black text-xs items-center">
                                       <KeyRound className="w-4 h-4 text-amber-600" />
                                       <span>رموز الاسترداد الاحتياطية الاستثنائية</span>
                                    </div>
                                    <p className="text-amber-800 text-[11px] leading-relaxed font-bold">
                                       ⚠️ تنبيه أمني عالي الأهمية: هذه الرموز ستُعرض لمرة واحدة فقط ولن يمكنك الإطلاع عليها مجدداً. قم بنسخها وحفظها في مذكرة آمنة لاستعادة الحساب في حال فقدان جوالك.
                                    </p>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
                                       {backupCodes.map((code, idx) => (
                                          <div key={idx} className="bg-white py-2 px-3 border border-amber-200 rounded-xl text-center font-mono font-black text-amber-950 select-all cursor-pointer hover:bg-amber-50 transition-colors">
                                             {code}
                                          </div>
                                       ))}
                                    </div>
                                    <button 
                                      onClick={() => setBackupCodes([])} 
                                      className="mt-2 px-5 py-2.5 bg-amber-600 text-slate-900 font-black text-xs rounded-xl transition-colors hover:bg-amber-700 cursor-pointer"
                                    >
                                       لقد قمت بحفظ وطباعة كافة رموز الاسترداد بأمان
                                    </button>
                                 </div>
                              )}

                              {/* Dangerous area: deactivate 2FA */}
                              <div className="bg-rose-50/10 p-6 rounded-[2rem] border border-rose-200 max-w-xl space-y-4">
                                 <div>
                                    <h3 className="text-sm font-black text-rose-900">تعطيل وإلغاء طبقة الأمان (منطقة خطرة)</h3>
                                    <p className="text-rose-700 text-[11px] font-bold mt-1">إن تعطيل ميزة التحقق الثنائية يقلل الحماية إلى المستوى الأساسي. لتأكيد الإلغاء، يرجى كتابة رمز المرور الخاص بحسابك.</p>
                                 </div>
                                 <div className="flex flex-col sm:flex-row gap-3">
                                    <input 
                                       type="password" 
                                       value={disablePasswordInput} 
                                       onChange={e => setDisablePasswordInput(e.target.value)} 
                                       placeholder="كلمة مرور الحساب للتثبيت" 
                                       className="flex-1 px-4 py-2 bg-white border border-rose-200 outline-none focus:border-rose-600 rounded-xl text-xs font-bold text-slate-800" 
                                       dir="ltr" 
                                    />
                                    <button 
                                      onClick={disable2FA} 
                                      disabled={isLoading || !disablePasswordInput} 
                                      className="px-6 py-2 bg-rose-600 hover:bg-rose-700 text-slate-900 font-black text-xs rounded-xl disabled:opacity-40 transition-colors cursor-pointer"
                                    >
                                       إلغاء النظام
                                    </button>
                                 </div>
                              </div>

                           </div>
                        )}
                     </motion.div>
                  )}

                  {/* Tab 3: Connected devices & Sessions */}
                  {activeTab === 'devices' && (
                     <motion.div 
                       key="devices" 
                       initial={{ opacity: 0, y: 15 }} 
                       animate={{ opacity: 1, y: 0 }} 
                       exit={{ opacity: 0, y: -15 }}
                       transition={{ duration: 0.25 }}
                       className="space-y-6"
                     >
                        <div className="flex justify-between items-center gap-4">
                           <div>
                              <h3 className="text-lg font-black text-slate-900">الأجهزة والجلسات النشطة</h3>
                              <p className="text-slate-400 text-xs font-bold mt-1">تتبع كافة الهواتف والحواسيب المرخص لها بتسجيل الدخول الفعال لوحدة التحكم.</p>
                           </div>
                           
                           <motion.button 
                              whileHover={{ scale: 1.05 }} 
                              whileTap={{ scale: 0.95 }} 
                              onClick={fetchSessions} 
                              disabled={isRefreshingSessions}
                              className="p-2.5 bg-slate-50 hover:bg-white border border-slate-200 text-slate-600 rounded-xl transition-all disabled:opacity-50 cursor-pointer shrink-0"
                              title="تحديث القائمة"
                           >
                              <RefreshCw className={cn("w-4 h-4", isRefreshingSessions && "animate-spin text-slate-900")} />
                           </motion.button>
                        </div>

                        <div className="space-y-4">
                           {sessions.map(session => {
                              const isCurrent = session.token === localStorage.getItem('refreshToken');
                              const isMobile = session.device?.includes('Mobile') || session.device?.includes('Android') || session.device?.includes('iPhone');
                              
                              return (
                                 <div 
                                   key={session.id} 
                                   className={cn(
                                     "p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden transition-all shadow-xs", 
                                     isCurrent 
                                       ? 'bg-slate-900 border-slate-950 text-white' 
                                       : 'bg-white border-slate-200/60 text-slate-800'
                                   )}
                                 >
                                    <div className="flex items-center gap-4 relative z-10">
                                       <div className={cn(
                                         "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-inner", 
                                         isCurrent 
                                           ? 'bg-white/10 text-emerald-400' 
                                           : isMobile ? 'bg-purple-50 text-purple-600' : 'bg-sky-50 text-sky-600'
                                       )}>
                                          {isMobile ? <Smartphone className="w-5 h-5 animate-pulse" /> : <Monitor className="w-5 h-5 focus:animate-bounce" />}
                                       </div>
                                       
                                       <div className="space-y-1">
                                          <div className="flex items-center flex-wrap gap-2 text-xs font-black">
                                             <span>{session.os || 'نظام غير معروف'} • {session.browser || 'متصفح مجهول'}</span>
                                             {isCurrent && (
                                                <span className="px-2 py-0.5 bg-emerald-500 text-white rounded-md text-[9px] font-black tracking-wide">
                                                   الجلسة الحالية
                                                </span>
                                             )}
                                          </div>
                                          <p className={cn("text-[10px] font-bold", isCurrent ? 'text-slate-300' : 'text-slate-400')} dir="ltr">
                                             {session.ip} • آخر تواصل: {format(new Date(session.lastActive), 'dd MMM yyyy, HH:mm', { locale: ar })}
                                          </p>
                                       </div>
                                    </div>

                                    {!isCurrent && (
                                       <button 
                                         onClick={() => revokeSession(session.id)} 
                                         className="px-4 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100/90 border border-rose-200 rounded-xl text-xs font-black transition-all cursor-pointer self-start md:self-auto shrink-0 shadow-xs"
                                       >
                                          قطع الاتصال فورا
                                       </button>
                                    )}
                                 </div>
                              );
                           })}
                           
                           {sessions.length === 0 && (
                              <div className="text-center py-16 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 font-bold flex flex-col items-center justify-center gap-3">
                                 <RefreshCw className="w-7 h-7 text-slate-300 animate-spin" />
                                 <p className="text-xs">جاري تفقد ومطابقة تفاصيل الجلسات والاتصال النشط بالخادم...</p>
                              </div>
                           )}
                        </div>
                     </motion.div>
                  )}

                  {/* Tab 4: Security Audit History Logs */}
                  {activeTab === 'audit' && (
                     <motion.div 
                       key="audit" 
                       initial={{ opacity: 0, y: 15 }} 
                       animate={{ opacity: 1, y: 0 }} 
                       exit={{ opacity: 0, y: -15 }}
                       transition={{ duration: 0.25 }}
                       className="space-y-6"
                     >
                        <div className="flex justify-between items-center gap-4">
                           <div>
                              <h3 className="text-lg font-black text-slate-900">سلسلة سجلات الأمان والاتصالات</h3>
                              <p className="text-slate-400 text-xs font-bold mt-1">تتبع مرجعي تفصيلي مبصوم زمنياً للعمليات الأمنية المنجزة لتفادي التحركات المشبوهة.</p>
                           </div>
                           
                           <motion.button 
                              whileHover={{ scale: 1.05 }} 
                              whileTap={{ scale: 0.95 }} 
                              onClick={fetchAuditLogs} 
                              disabled={isRefreshingAuditLogs}
                              className="p-2.5 bg-slate-50 hover:bg-slate-105 border border-slate-200 text-slate-600 rounded-xl transition-all disabled:opacity-50 cursor-pointer shrink-0"
                              title="تحديث البيانات"
                           >
                              <RefreshCw className={cn("w-4.5 h-4.5", isRefreshingAuditLogs && "animate-spin text-slate-900")} />
                           </motion.button>
                        </div>

                        {/* Elegant Timeline Component strictly right aligned */}
                        <div className="relative border-r-2 border-slate-100 pr-6 space-y-6">
                           {auditLogs.map((log, index) => {
                              // Simplified badge colors based on action type
                              const isFailure = log.action?.toLowerCase().includes('fail') || log.action?.toLowerCase().includes('reject') || log.action?.toLowerCase().includes('disable');
                              
                              return (
                                 <div key={log.id} className="relative">
                                    {/* Timeline point indicator */}
                                    <div className={cn(
                                      "absolute w-3.5 h-3.5 bg-white border-2 rounded-full -right-[27px] top-1.5 transition-all",
                                      isFailure ? 'border-amber-500 bg-amber-50' : 'border-indigo-600'
                                    )} />
                                    
                                    <div className="bg-white p-4.5 rounded-2xl border border-slate-200/50 shadow-sm hover:shadow-xs transition-shadow flex flex-col md:flex-row md:items-start justify-between gap-4">
                                       <div className="space-y-2">
                                          <div className="flex flex-wrap items-center gap-2">
                                             <span className={cn(
                                               "inline-block px-2.5 py-0.5 text-[10px] font-black rounded-lg",
                                               isFailure ? 'bg-amber-50 text-amber-900 border border-amber-100' : 'bg-slate-100 text-slate-800'
                                             )} dir="ltr">
                                                {log.action}
                                             </span>
                                             <span className="text-[10px] text-slate-400 font-bold">بموجب عنوان IP: {log.ipAddress || 'Unknown'}</span>
                                          </div>
                                          
                                          <div className="text-[10px] font-bold text-slate-400 truncate max-w-sm" title={log.userAgent}>
                                             {log.userAgent || 'متصفح مجهول'}
                                          </div>
                                       </div>
                                       
                                       <div className="text-[10px] font-black text-indigo-700 bg-indigo-50/50 px-2 py-1 rounded-lg self-end md:self-auto shrink-0 flex items-center gap-1" dir="ltr">
                                          <Clock className="w-3.5 h-3.5 text-indigo-500" />
                                          <span>{format(new Date(log.createdAt), 'dd MMM, HH:mm:ss')}</span>
                                       </div>
                                    </div>
                                 </div>
                              );
                           })}
                           
                           {auditLogs.length === 0 && (
                              <div className="text-center py-16 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 font-bold flex flex-col items-center justify-center gap-3">
                                 <History className="w-7 h-7 text-slate-300" />
                                 <p className="text-xs">سجل الأمان لا يحتوي على تدوينات أمنيّة مسجّلة حالياً.</p>
                              </div>
                           )}
                        </div>
                     </motion.div>
                  )}

               </AnimatePresence>
            </div>

         </div>
      </div>
   );
};
