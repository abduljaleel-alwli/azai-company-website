import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@client/context/AuthContext';
import { fetchApi } from '@client/services/api';
import { authService } from '@client/services/authService';
import { 
  User, 
  ShieldAlert, 
  Monitor, 
  LogOut, 
  CheckCircle, 
  RefreshCw, 
  KeyRound, 
  MapPin, 
  Building, 
  Mail, 
  Phone, 
  Lock, 
  Sparkles, 
  ShieldCheck, 
  Smartphone, 
  Laptop, 
  AlertCircle, 
  Save, 
  Shield, 
  Eye,
  EyeOff,
  UserCheck,
  Globe,
  Camera,
  Trash2,
  Upload
} from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateProfileSchema, changePasswordSchema, UpdateProfileInput, ChangePasswordInput } from '@shared/validations';
import { UserRole } from '@shared/types';
import { PhoneInput } from '@client/components/PhoneInput';
import { useUi } from '@client/context/UiContext';
import { motion, AnimatePresence } from 'motion/react';
import { SeoHead } from '@client/components/SeoHead';

export const MyAccount: React.FC = () => {
  const { confirm } = useUi();
  const { user, setUser } = useAuth();
  const [tab, setTab] = useState<'profile' | 'security' | 'sessions'>('profile');
  const [profileMsg, setProfileMsg] = useState({ text: '', type: '' });
  const [securityMsg, setSecurityMsg] = useState({ text: '', type: '' });
  const [userSessions, setUserSessions] = useState<any[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionMsg, setSessionMsg] = useState({ text: '', type: '' });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState({ text: '', type: '' });

  const loadSessions = async () => {
    try {
      setSessionsLoading(true);
      const res = await fetchApi('/auth/sessions');
      setUserSessions(res || []);
    } catch (e: any) {
      setSessionMsg({ text: 'فشل جلب الجلسات النشطة', type: 'error' });
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'sessions') {
      loadSessions();
    }
  }, [tab]);

  const handleRevokeSession = async (id: string) => {
    try {
      await fetchApi(`/auth/sessions/${id}`, { method: 'DELETE' });
      setSessionMsg({ text: 'تم إنهاء الجلسة بنجاح', type: 'success' });
      setUserSessions(prev => prev.filter(s => s.id !== id));
    } catch (e) {
      setSessionMsg({ text: 'فشل إنهاء الجلسة', type: 'error' });
    }
  };

  const handleLogoutOthers = async () => {
    if (!(await confirm('هل أنت تأكد من تسجيل الخروج من كافة الأجهزة الأخرى؟'))) return;
    try {
      const currentToken = localStorage.getItem('refreshToken');
      const res = await fetchApi('/auth/sessions/logout-others', {
        method: 'POST',
        body: JSON.stringify({ currentToken }),
      });
      setSessionMsg({ text: res.message || 'تم تسجيل الخروج من باقي الأجهزة', type: 'success' });
      loadSessions();
    } catch (e) {
      setSessionMsg({ text: 'فشل تسجيل الخروج من الأجهزة الأخرى', type: 'error' });
    }
  };

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    mode: 'onTouched',
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      city: user?.city || '',
      address: user?.address || ''
    }
  });

  const securityForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: ''
    }
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        city: user.city || '',
        address: user.address || ''
      });
    }
  }, [user]);

  const handleUpdateProfile = async (data: UpdateProfileInput) => {
    try {
      const updatedUser = await fetchApi('/client/account/profile', {
        method: 'PUT',
        body: JSON.stringify(data)
      });
      const mergedUser = { ...user, ...updatedUser };
      setUser(mergedUser);
      authService.setCachedProfile(mergedUser, 'full');
      setProfileMsg({ text: 'تم حفظ التعديلات بنجاح!', type: 'success' });
      setTimeout(() => setProfileMsg({ text: '', type: '' }), 3500);
    } catch (err: any) {
      if (err.errors) {
        Object.keys(err.errors).forEach((key) => {
          profileForm.setError(key as any, { type: "server", message: err.errors[key] });
        });
      }
      setProfileMsg({ text: err.message || 'حدث خطأ أثناء تحديث البيانات.', type: 'error' });
    }
  };

  const handleChangePassword = async (data: ChangePasswordInput) => {
    try {
      await fetchApi('/client/account/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword: data.currentPassword, newPassword: data.newPassword })
      });
      setSecurityMsg({ text: 'تم تغيير كلمة المرور بنجاح', type: 'success' });
      securityForm.reset();
      setTimeout(() => setSecurityMsg({ text: '', type: '' }), 3500);
    } catch (err: any) {
      if (err.errors) {
        Object.keys(err.errors).forEach((key) => {
          securityForm.setError(key as any, { type: "server", message: err.errors[key] });
        });
      }
      setSecurityMsg({ text: err.message || 'فشل تغيير كلمة المرور، يرجى التأكد من كلمة المرور الحالية.', type: 'error' });
    }
  };

  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!validTypes.includes(file.type)) {
      setAvatarMsg({ text: 'نوع الملف غير مدعوم. يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP أو GIF.', type: 'error' });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarMsg({ text: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت).', type: 'error' });
      return;
    }

    try {
      setAvatarUploading(true);
      setAvatarMsg({ text: '', type: '' });

      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Data = event.target?.result as string;
        try {
          const updatedUser = await fetchApi('/client/account/avatar', {
            method: 'PUT',
            body: JSON.stringify({ avatar: base64Data })
          });

          const mergedUser = { ...user, ...updatedUser };
          setUser(mergedUser);
          authService.setCachedProfile(mergedUser, 'full');
          setAvatarMsg({ text: 'تم تحديث صورة الملف الشخصي بنجاح!', type: 'success' });
          setTimeout(() => setAvatarMsg({ text: '', type: '' }), 4000);
        } catch (err: any) {
          setAvatarMsg({ text: err.message || 'فشل تحديث الصورة الشخصية.', type: 'error' });
        } finally {
          setAvatarUploading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setAvatarUploading(false);
      setAvatarMsg({ text: 'حدث خطأ أثناء قراءة الملف.', type: 'error' });
    }
  };

  const handleRemoveAvatar = async () => {
    if (!(await confirm('هل أنت تأكد من حذف الصورة الشخصية؟'))) return;
    try {
      setAvatarUploading(true);
      const updatedUser = await fetchApi('/client/account/avatar', {
        method: 'PUT',
        body: JSON.stringify({ avatar: null })
      });

      const mergedUser = { ...user, ...updatedUser, avatar: undefined };
      setUser(mergedUser);
      authService.setCachedProfile(mergedUser, 'full');
      setAvatarMsg({ text: 'تم حذف الصورة الشخصية بنجاح.', type: 'success' });
      setTimeout(() => setAvatarMsg({ text: '', type: '' }), 4000);
    } catch (err: any) {
      setAvatarMsg({ text: err.message || 'فشل حذف الصورة الشخصية.', type: 'error' });
    } finally {
      setAvatarUploading(false);
    }
  };

  // Helper to determine device icon
  const getDeviceIcon = (os?: string, browser?: string) => {
    const osLower = (os || '').toLowerCase();
    if (osLower.includes('ios') || osLower.includes('android') || osLower.includes('mobile')) {
      return <Smartphone className="w-5 h-5 text-amber-600" />;
    }
    if (osLower.includes('mac') || osLower.includes('windows') || osLower.includes('linux')) {
      return <Laptop className="w-5 h-5 text-amber-600" />;
    }
    return <Monitor className="w-5 h-5 text-amber-600" />;
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6 sm:space-y-8 text-neutral-100" dir="rtl">
      <SeoHead title="إعدادات الحساب الشخصي" robots="noindex, nofollow" />
      
      {/* Hero Header & Profile Summary Card */}
      <div className="relative overflow-hidden bg-[#141414] rounded-3xl border border-neutral-800 p-5 sm:p-8 shadow-xl">
        
        {/* Decorative Ambient Glow Background */}
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-[#fbd700]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            
            {/* User Avatar Circle with Interactive Camera Upload */}
            <div className="relative group shrink-0">
              <div className="relative w-22 h-22 sm:w-24 sm:h-24 rounded-3xl bg-[#0e0e0e] text-[#fbd700] flex items-center justify-center text-2xl font-black shadow-md border-2 border-[#fbd700]/40 overflow-hidden">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                ) : user?.name ? (
                  <span className="text-2xl sm:text-3xl font-black text-[#fbd700]">{user.name.trim().charAt(0).toUpperCase()}</span>
                ) : (
                  <User className="w-10 h-10 text-[#fbd700]" />
                )}

                {/* Hover Camera Overlay */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarUploading}
                  className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-all duration-200 flex flex-col items-center justify-center text-[#fbd700] text-xs font-bold gap-1 cursor-pointer"
                  title="تغيير الصورة الشخصية"
                >
                  {avatarUploading ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-[#fbd700]" />
                  ) : (
                    <>
                      <Camera className="w-5 h-5 text-[#fbd700]" />
                      <span className="text-[10px] text-white">تغيير الصورة</span>
                    </>
                  )}
                </button>
              </div>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleAvatarSelect}
              />

              {/* Delete Avatar Badge Button (if avatar exists) */}
              {user?.avatar && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  disabled={avatarUploading}
                  className="absolute -top-1.5 -right-1.5 bg-rose-600 hover:bg-rose-700 text-white p-1.5 rounded-full border-2 border-[#141414] shadow-xs transition-colors cursor-pointer"
                  title="حذف الصورة الشخصية"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              <div className="absolute -bottom-1 -left-1 bg-[#0e0e0e] text-[#fbd700] p-1 rounded-full border-2 border-[#141414] shadow-xs" title="حساب موثق">
                <CheckCircle className="w-4 h-4 text-[#fbd700]" />
              </div>
            </div>

            {/* Profile Text Details */}
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight truncate">
                  {user?.name || 'المستخدم'}
                </h1>
              </div>
              
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-neutral-400 font-medium">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-neutral-500 shrink-0" />
                  <span dir="ltr" className="truncate">{user?.email}</span>
                </span>
                {user?.phone && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-neutral-500 shrink-0" />
                    <span dir="ltr">{user?.phone}</span>
                  </span>
                )}
                {user?.city && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-neutral-500 shrink-0" />
                    <span>{user.city}</span>
                  </span>
                )}
              </div>

              {/* Mobile/Direct Avatar Upload Button */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarUploading}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-200 hover:text-white bg-[#1a1a1a] hover:bg-[#252525] px-3 py-1.5 rounded-xl border border-neutral-700 transition-all cursor-pointer disabled:opacity-50"
                >
                  {avatarUploading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#fbd700]" />
                  ) : (
                    <Camera className="w-3.5 h-3.5 text-[#fbd700]" />
                  )}
                  <span>{user?.avatar ? 'تغيير الصورة الشخصية' : 'رفع صورة شخصية'}</span>
                </button>
                {user?.avatar && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={avatarUploading}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 px-2.5 py-1.5 rounded-xl border border-transparent transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Account Verification Badge */}
          <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 border-t md:border-t-0 border-neutral-800 pt-4 md:pt-0">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-950/60 text-emerald-400 text-xs font-black border border-emerald-800/60 shadow-2xs">
              <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>حساب موثق وآمن</span>
            </div>
          </div>
        </div>
      </div>

      {/* Avatar Feedback Alert Banner */}
      {avatarMsg.text && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`p-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-3 ${
            avatarMsg.type === 'success' 
              ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/60' 
              : 'bg-rose-950/50 text-rose-300 border border-rose-800/60'
          }`}
        >
          {avatarMsg.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          )}
          <span>{avatarMsg.text}</span>
        </motion.div>
      )}

      {/* Tabs Navigation Switcher */}
      <div className="bg-[#141414] p-1.5 rounded-2xl flex flex-col sm:flex-row gap-1.5 border border-neutral-800 shadow-sm">
        <button
          type="button"
          onClick={() => { setTab('profile'); setProfileMsg({text:'',type:''}); setSecurityMsg({text:'',type:''}); }}
          className={`relative flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
            tab === 'profile' ? 'text-[#fbd700] shadow-xs font-black' : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
          }`}
        >
          {tab === 'profile' && (
            <motion.div
              layoutId="activeTabPill"
              className="absolute inset-0 bg-[#0e0e0e] rounded-xl shadow-xs border border-neutral-700"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            />
          )}
          <span className="relative z-10 flex items-center gap-2">
            <User className={`w-4 h-4 ${tab === 'profile' ? 'text-[#fbd700]' : 'text-neutral-400'}`} />
            البيانات الشخصية
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setTab('security'); setProfileMsg({text:'',type:''}); setSecurityMsg({text:'',type:''}); }}
          className={`relative flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
            tab === 'security' ? 'text-[#fbd700] shadow-xs font-black' : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
          }`}
        >
          {tab === 'security' && (
            <motion.div
              layoutId="activeTabPill"
              className="absolute inset-0 bg-[#0e0e0e] rounded-xl shadow-xs border border-neutral-700"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            />
          )}
          <span className="relative z-10 flex items-center gap-2">
            <KeyRound className={`w-4 h-4 ${tab === 'security' ? 'text-[#fbd700]' : 'text-neutral-400'}`} />
            الأمان وكلمة المرور
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setTab('sessions'); setProfileMsg({text:'',type:''}); setSecurityMsg({text:'',type:''}); }}
          className={`relative flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
            tab === 'sessions' ? 'text-[#fbd700] shadow-xs font-black' : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
          }`}
        >
          {tab === 'sessions' && (
            <motion.div
              layoutId="activeTabPill"
              className="absolute inset-0 bg-[#0e0e0e] rounded-xl shadow-xs border border-neutral-700"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            />
          )}
          <span className="relative z-10 flex items-center gap-2">
            <Monitor className={`w-4 h-4 ${tab === 'sessions' ? 'text-[#fbd700]' : 'text-neutral-400'}`} />
            الأجهزة والجلسات
          </span>
        </button>
      </div>

      {/* Main Form & Content Panels */}
      <AnimatePresence mode="wait">
        
        {/* TAB 1: Profile Details */}
        {tab === 'profile' && (
          <motion.div
            key="profile"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="bg-[#141414] rounded-3xl border border-neutral-800 p-5 sm:p-8 lg:p-10 shadow-xl"
          >
            <form onSubmit={profileForm.handleSubmit(handleUpdateProfile)} className="space-y-6 sm:space-y-8">
              
              {/* Alert Feedback */}
              {profileMsg.text && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`p-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-3 ${
                    profileMsg.type === 'success' 
                      ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/60' 
                      : 'bg-rose-950/50 text-rose-300 border border-rose-800/60'
                  }`}
                >
                  {profileMsg.type === 'success' ? (
                    <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <span>{profileMsg.text}</span>
                </motion.div>
              )}

              {/* Section Title */}
              <div className="border-b border-neutral-800 pb-5">
                <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-[#fbd700]" />
                  معلومات الحساب والشخصية
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 font-medium mt-1">
                  تأكد من إدخال معلوماتك بدقة لضمان التواصل وإصدار الفواتير والشهادات بالشكل الصحيح.
                </p>
              </div>

              {/* Responsive Inputs Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
                
                {/* Full Name */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-neutral-300 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-neutral-400" />
                    الاسم الكامل
                    <span className="text-rose-400">*</span>
                  </label>
                  <input 
                    {...profileForm.register('name')} 
                    placeholder="مثال: محمد علي"
                    className="w-full bg-[#0e0e0e] hover:bg-[#161616] focus:bg-[#161616] px-4 py-3.5 rounded-2xl text-white font-bold text-sm border border-neutral-700 focus:border-[#fbd700] focus:ring-4 focus:ring-[#fbd700]/20 transition-all outline-none placeholder-neutral-600" 
                    required 
                  />
                  {profileForm.formState.errors.name && (
                    <p className="text-rose-400 text-xs font-bold flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {profileForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                {/* Email Address */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-neutral-300 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-neutral-400" />
                    البريد الإلكتروني
                    <span className="text-rose-400">*</span>
                  </label>
                  <input 
                    type="email" 
                    {...profileForm.register('email')} 
                    placeholder="name@example.com"
                    className="w-full bg-[#0e0e0e] hover:bg-[#161616] focus:bg-[#161616] px-4 py-3.5 rounded-2xl text-white font-bold text-sm border border-neutral-700 focus:border-[#fbd700] focus:ring-4 focus:ring-[#fbd700]/20 transition-all outline-none placeholder-neutral-600" 
                    required 
                    dir="ltr" 
                  />
                  {profileForm.formState.errors.email && (
                    <p className="text-rose-400 text-xs font-bold flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {profileForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                {/* Phone Number */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-neutral-300 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-neutral-400" />
                    رقم الجوال
                  </label>
                  <Controller
                    name="phone"
                    control={profileForm.control}
                    render={({ field }) => (
                      <PhoneInput
                        {...field}
                        error={!!profileForm.formState.errors.phone}
                        placeholder="05XXXXXXXX"
                        value={field.value || ''}
                      />
                    )}
                  />
                  {profileForm.formState.errors.phone && (
                    <p className="text-rose-400 text-xs font-bold flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {profileForm.formState.errors.phone.message}
                    </p>
                  )}
                </div>

                {/* City */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-neutral-300 flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-neutral-400" />
                    المدينة
                  </label>
                  <input 
                    {...profileForm.register('city')} 
                    placeholder="القدس، رام الله، غزة، نابلس..."
                    className="w-full bg-[#0e0e0e] hover:bg-[#161616] focus:bg-[#161616] px-4 py-3.5 rounded-2xl text-white font-bold text-sm border border-neutral-700 focus:border-[#fbd700] focus:ring-4 focus:ring-[#fbd700]/20 transition-all outline-none placeholder-neutral-600" 
                  />
                  {profileForm.formState.errors.city && (
                    <p className="text-rose-400 text-xs font-bold flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {profileForm.formState.errors.city.message}
                    </p>
                  )}
                </div>

                {/* Detailed Address */}
                <div className="sm:col-span-2 space-y-2">
                  <label className="text-xs font-extrabold text-neutral-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                    العنوان التفصيلي
                  </label>
                  <input 
                    {...profileForm.register('address')} 
                    placeholder="اسم الشارع، الحي، رقم المبنى..."
                    className="w-full bg-[#0e0e0e] hover:bg-[#161616] focus:bg-[#161616] px-4 py-3.5 rounded-2xl text-white font-bold text-sm border border-neutral-700 focus:border-[#fbd700] focus:ring-4 focus:ring-[#fbd700]/20 transition-all outline-none placeholder-neutral-600" 
                  />
                  {profileForm.formState.errors.address && (
                    <p className="text-rose-400 text-xs font-bold flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {profileForm.formState.errors.address.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex items-center justify-end pt-6 border-t border-neutral-800">
                <motion.button 
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit" 
                  disabled={profileForm.formState.isSubmitting} 
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black px-8 py-3.5 rounded-2xl font-black text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {profileForm.formState.isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-black" />
                      <span>جاري التحديث...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 text-black" />
                      <span>حفظ التغييرات</span>
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>
        )}

        {/* TAB 2: Security & Password */}
        {tab === 'security' && (
          <motion.div
            key="security"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="bg-[#141414] rounded-3xl border border-neutral-800 p-5 sm:p-8 lg:p-10 shadow-xl space-y-6 sm:space-y-8"
          >
            <form onSubmit={securityForm.handleSubmit(handleChangePassword)} className="space-y-6 sm:space-y-8">
              
              {/* Alert Feedback Banner */}
              {securityMsg.text && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`p-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-3 ${
                    securityMsg.type === 'success' 
                      ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/60' 
                      : 'bg-rose-950/50 text-rose-300 border border-rose-800/60'
                  }`}
                >
                  {securityMsg.type === 'success' ? (
                    <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <span>{securityMsg.text}</span>
                </motion.div>
              )}

              {/* Section Header */}
              <div className="border-b border-neutral-800 pb-5">
                <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#fbd700]" />
                  إعدادات كلمة المرور والأمان
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 font-medium mt-1">
                  قم بتحديث كلمة المرور لحماية حسابك ومعلوماتك الشخصية.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
                {/* Inputs Fields */}
                <div className="lg:col-span-2 space-y-5">
                  
                  {/* Current Password */}
                  <div className="space-y-2">
                    <label className="text-xs font-extrabold text-neutral-300 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-neutral-400" />
                      كلمة المرور الحالية
                      <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <input 
                        {...securityForm.register('currentPassword')} 
                        type={showCurrentPassword ? "text" : "password"} 
                        required 
                        placeholder="••••••••"
                        className="w-full bg-[#0e0e0e] hover:bg-[#161616] focus:bg-[#161616] px-4 py-3.5 pl-11 rounded-2xl text-white font-bold text-sm border border-neutral-700 focus:border-[#fbd700] focus:ring-4 focus:ring-[#fbd700]/20 transition-all outline-none placeholder-neutral-600" 
                        dir="ltr" 
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1 cursor-pointer"
                        title={showCurrentPassword ? "إخفاء" : "إظهار"}
                      >
                        {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {securityForm.formState.errors.currentPassword && (
                      <p className="text-rose-400 text-xs font-bold flex items-center gap-1 mt-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {securityForm.formState.errors.currentPassword.message}
                      </p>
                    )}
                  </div>

                  {/* New Password */}
                  <div className="space-y-2">
                    <label className="text-xs font-extrabold text-neutral-300 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-neutral-400" />
                      كلمة المرور الجديدة
                      <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <input 
                        {...securityForm.register('newPassword')} 
                        type={showNewPassword ? "text" : "password"} 
                        required 
                        placeholder="••••••••"
                        className="w-full bg-[#0e0e0e] hover:bg-[#161616] focus:bg-[#161616] px-4 py-3.5 pl-11 rounded-2xl text-white font-bold text-sm border border-neutral-700 focus:border-[#fbd700] focus:ring-4 focus:ring-[#fbd700]/20 transition-all outline-none placeholder-neutral-600" 
                        dir="ltr" 
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1 cursor-pointer"
                        title={showNewPassword ? "إخفاء" : "إظهار"}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {securityForm.formState.errors.newPassword && (
                      <p className="text-rose-400 text-xs font-bold flex items-center gap-1 mt-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {securityForm.formState.errors.newPassword.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* Password Guidance Box */}
                <div className="bg-[#0e0e0e] rounded-2xl p-5 border border-neutral-800 space-y-3 self-start">
                  <div className="flex items-center gap-2 text-white font-bold text-sm">
                    <Shield className="w-4 h-4 text-[#fbd700]" />
                    شروط كلمة المرور القوية
                  </div>
                  <ul className="text-xs text-neutral-400 space-y-2 font-medium leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#fbd700] mt-1.5 shrink-0" />
                      تتكون من 8 خانات على الأقل.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#fbd700] mt-1.5 shrink-0" />
                      تتضمن حروفاً كبيرة وصغيرة وأرقاماً.
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#fbd700] mt-1.5 shrink-0" />
                      تجنب استخدام كلمات سر متوقعة أو مكررة.
                    </li>
                  </ul>
                </div>
              </div>

              {/* Submit Footer */}
              <div className="flex items-center justify-end pt-6 border-t border-neutral-800">
                <motion.button 
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit" 
                  disabled={securityForm.formState.isSubmitting} 
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black px-8 py-3.5 rounded-2xl font-black text-sm shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {securityForm.formState.isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-black" />
                      <span>جاري التحديث...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4 text-black" />
                      <span>تحديث كلمة المرور</span>
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>
        )}

        {/* TAB 3: Active Sessions & Devices */}
        {tab === 'sessions' && (
          <motion.div
            key="sessions"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="bg-[#141414] rounded-3xl border border-neutral-800 p-5 sm:p-8 lg:p-10 shadow-xl space-y-6 sm:space-y-8"
          >
            {/* Header + Revoke Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800 pb-5">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                  <Monitor className="w-5 h-5 text-[#fbd700]" />
                  الأجهزة والجلسات النشطة
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 font-medium mt-1">
                  يمكنك إدارة جميع الأجهزة والمتصفحات المتصلة بحسابك حالياً وإلغاؤها برمجياً عند الحاجة.
                </p>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleLogoutOthers}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/60 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4 text-rose-400" />
                <span>إنهاء الجلسات في الأجهزة الأخرى</span>
              </motion.button>
            </div>

            {/* Notification Banner */}
            {sessionMsg.text && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`p-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-3 ${
                  sessionMsg.type === 'success' 
                    ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/60' 
                    : 'bg-rose-950/50 text-rose-300 border border-rose-800/60'
                }`}
              >
                {sessionMsg.type === 'success' ? (
                  <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
                <span>{sessionMsg.text}</span>
              </motion.div>
            )}

            {/* Sessions List */}
            {sessionsLoading ? (
              <div className="py-12 text-center text-neutral-400 space-y-3">
                <RefreshCw className="w-7 h-7 animate-spin mx-auto text-[#fbd700]" />
                <p className="text-xs sm:text-sm font-bold">جاري تحميل الأجهزة والمشاهدات...</p>
              </div>
            ) : userSessions.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-2xl bg-[#0e0e0e] border border-neutral-800 space-y-2">
                <ShieldCheck className="w-10 h-10 text-neutral-600 mx-auto" />
                <p className="text-sm font-bold text-neutral-300">لا توجد جلسات أخرى نشطة</p>
                <p className="text-xs text-neutral-500">أنت تتصفح حالياً من هذا الجهاز فقط.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {userSessions.map((s: any) => (
                  <div 
                    key={s.id} 
                    className="p-4 sm:p-5 rounded-2xl border border-neutral-800 bg-[#0e0e0e] hover:bg-[#161616] hover:border-neutral-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5">
                      {/* Device Icon Box */}
                      <div className="w-11 h-11 rounded-xl bg-[#141414] border border-neutral-700 flex items-center justify-center shrink-0 shadow-2xs">
                        {getDeviceIcon(s.os, s.browser)}
                      </div>

                      {/* Details */}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-extrabold text-sm text-white">
                            {s.browser || 'متصفح غير معروف'}
                          </p>
                          {s.os && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-neutral-800 text-neutral-300 border border-neutral-700">
                              {s.os}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400 font-medium">
                          <span className="flex items-center gap-1" dir="ltr">
                            <Globe className="w-3.5 h-3.5 text-neutral-500" />
                            <span>{s.ip || '127.0.0.1'}</span>
                          </span>
                          <span>•</span>
                          <span>
                            آخر نشاط: {new Date(s.lastActive || s.createdAt).toLocaleString('ar-EG')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Revoke Button */}
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="w-full sm:w-auto px-4 py-2 bg-[#141414] hover:bg-rose-950/50 text-rose-400 hover:text-rose-300 border border-neutral-700 hover:border-rose-800/60 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 self-end sm:self-center"
                    >
                      إنهاء الجلسة
                    </button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
};
