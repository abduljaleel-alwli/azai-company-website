import React, { useState, useEffect, useMemo } from 'react';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { 
  Mail, 
  Phone, 
  MapPin, 
  Send, 
  CheckCircle2, 
  Sparkles, 
  Clock, 
  MessageSquare, 
  HeartHandshake, 
  ChevronLeft, 
  Terminal, 
  Shield, 
  Zap, 
  Crown, 
  Code2, 
  TrendingUp, 
  Rocket, 
  X, 
  Layers,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { contactMessageSchema, ContactMessageInput } from '@shared/validations';
import { Link, useSearchParams } from 'react-router-dom';
import { SeoHead } from '@client/components/SeoHead';

// Known packages lookup dictionary
const KNOWN_PACKAGES: Record<string, { id: string; title: string; subtitle: string; basePrice: number; currency: string }> = {
  'pkg-1': {
    id: 'pkg-1',
    title: 'باقة الانطلاق',
    subtitle: 'للمشاريع والأنشطة في بداية الحضور الرقمي',
    basePrice: 1000,
    currency: '₪'
  },
  'pkg-2': {
    id: 'pkg-2',
    title: 'باقة النمو',
    subtitle: 'لمضاعفة التفاعل والوصول إلى عملاء جدد',
    basePrice: 1400,
    currency: '₪'
  },
  'pkg-3': {
    id: 'pkg-3',
    title: 'الباقة الذهبية',
    subtitle: 'الخيار الأكثر طلباً للريادة وتصدر السوق',
    basePrice: 1800,
    currency: '₪'
  },
  'pkg-4': {
    id: 'pkg-4',
    title: 'باقة النخبة',
    subtitle: 'للشركات والعلامات التجارية الكبرى',
    basePrice: 2000,
    currency: '₪'
  },
  'custom-package': {
    id: 'custom-package',
    title: 'باقة مخصصة للشركات',
    subtitle: 'تصميم خطة تسويقية خاصة تلبي متطلبات فروعك ونشاطك',
    basePrice: 0,
    currency: '₪'
  }
};

// Known billing cycles
const KNOWN_BILLING: Record<string, { label: string; discountPercent: number }> = {
  'monthly': { label: 'نظام شهري', discountPercent: 0 },
  'quarterly': { label: 'نظام 3 أشهر (خصم 15%)', discountPercent: 15 },
  'yearly': { label: 'نظام سنوي (خصم 25%)', discountPercent: 25 }
};

// Known services lookup
const KNOWN_SERVICES: Record<string, string> = {
  'software': 'تطوير برمجيات وأنظمة سحابية',
  'marketing': 'تسويق رقمي وإعلانات ممولة',
  'hybrid': 'حل متكامل (برمجة + تسويق)',
  'web-dev': 'تطوير منصات الويب و SaaS',
  'mobile-apps': 'تطوير تطبيقات الجوال (iOS / Android)',
  'cloud-security': 'البنية السحابية والأمن السيبراني',
  'paid-ads': 'إدارة الحملات الإعلانية الممولة',
  'seo-growth': 'تحسين محركات البحث (SEO)',
  'branding-creative': 'الهوية البصرية والمحتوى الإعلاني'
};

// Known platforms lookup
const KNOWN_PLATFORMS: Record<string, string> = {
  'web': 'موقع ويب / منصة SaaS',
  'mobile': 'تطبيق هاتف (iOS / Android)',
  'cloud': 'بنية سحابية / أمن سيبراني',
  'campaign': 'حملة نمو إعلانية ومبيعات'
};

export const Contact: React.FC = () => {
  const { settings, submitMessage } = useStore();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  // Extract query parameters
  const rawPackage = searchParams.get('package');
  const rawBilling = searchParams.get('billing');
  const rawService = searchParams.get('service');
  const rawPlatform = searchParams.get('platform');

  // Resolved context data
  const selectedPackage = useMemo(() => {
    if (rawPackage && KNOWN_PACKAGES[rawPackage]) {
      return KNOWN_PACKAGES[rawPackage];
    }
    if (rawService === 'custom-package') {
      return KNOWN_PACKAGES['custom-package'];
    }
    return null;
  }, [rawPackage, rawService]);

  const selectedBilling = useMemo(() => {
    if (rawBilling && KNOWN_BILLING[rawBilling]) {
      return KNOWN_BILLING[rawBilling];
    }
    return KNOWN_BILLING['monthly'];
  }, [rawBilling]);

  const selectedServiceLabel = useMemo(() => {
    if (rawService && KNOWN_SERVICES[rawService]) {
      return KNOWN_SERVICES[rawService];
    }
    return null;
  }, [rawService]);

  const selectedPlatformLabel = useMemo(() => {
    if (rawPlatform && KNOWN_PLATFORMS[rawPlatform]) {
      return KNOWN_PLATFORMS[rawPlatform];
    }
    return null;
  }, [rawPlatform]);

  // Determine if this inquiry is coming from the Estimator or a Package
  const isPackageContext = Boolean(selectedPackage);
  const isEstimatorContext = Boolean(!isPackageContext && (selectedServiceLabel || selectedPlatformLabel));

  // Compute calculated package price if applicable
  const packageEffectivePrice = useMemo(() => {
    if (!selectedPackage || selectedPackage.basePrice === 0) return null;
    const discount = selectedBilling.discountPercent / 100;
    return Math.round(selectedPackage.basePrice * (1 - discount));
  }, [selectedPackage, selectedBilling]);

  // Initial Form Generation based on URL Context
  const initialValues = useMemo(() => {
    let defaultSubject = '';
    let defaultContent = '';

    if (isPackageContext && selectedPackage) {
      if (selectedPackage.id === 'custom-package') {
        defaultSubject = 'طلب تصميم باقة تسويقية خاصة للشركات';
        defaultContent = `مرحباً فريق أزاي،\n\nنحتاج إلى تصميم باقة تسويقية مخصصة تلبي متطلبات نشاطنا التجاري وفروعنا:\n\n• اسم المؤسسة / النشاط: \n• الخدمات التسويقية المطلوبة: \n• الميزانية الشهرية المقترحة: \n• ملاحظات إضافية: `;
      } else {
        defaultSubject = `طلب اشتراك: ${selectedPackage.title} (${selectedBilling.label})`;
        const priceText = packageEffectivePrice ? `${packageEffectivePrice.toLocaleString('en-US')} ${selectedPackage.currency} / شهرياً` : '';
        defaultContent = `مرحباً فريق أزاي،\n\nأود الاستفسار والاشتراك في "${selectedPackage.title}" بنظام "${selectedBilling.label}" ${priceText ? `(${priceText})` : ''}.\n\n• اسم النشاط التجاري / المشروع: \n• حسابات السوشيال ميديا الحالية (إن وجدت): \n• الأهداف الرئيسية للحملة: \n• ملاحظات أو استفسارات إضافية: `;
      }
    } else if (isEstimatorContext) {
      const sLabel = selectedServiceLabel || 'تطوير برمجيات وتسويق';
      const pLabel = selectedPlatformLabel || 'مشروع متكامل';
      defaultSubject = `طلب مشروع: ${sLabel} - ${pLabel}`;
      defaultContent = `مرحباً فريق أزاي،\n\nأرغب في الحصول على خطة عمل ودراسة تقنية لمشروعي وفق المتطلبات المحددة:\n\n• نوع الخدمة: ${sLabel}\n• المنصة / الهدف الرئيسي: ${pLabel}\n• نبذة ومواصفات المشروع: \n• الجمهور المستهدف / السوق: \n• الجدول الزمني أو الميزانية المتوقعة (إن وجدت): `;
    }

    return {
      name: user?.name || '',
      email: user?.email || '',
      subject: defaultSubject,
      content: defaultContent,
      bot_catch: ''
    };
  }, [isPackageContext, selectedPackage, selectedBilling, packageEffectivePrice, isEstimatorContext, selectedServiceLabel, selectedPlatformLabel, user]);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<ContactMessageInput>({
    resolver: zodResolver(contactMessageSchema),
    mode: 'onBlur',
    defaultValues: initialValues
  });

  // Re-sync default values when search parameters or logged-in user changes
  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  const clearSelectionContext = () => {
    setSearchParams({}, { replace: true });
    reset({
      name: user?.name || '',
      email: user?.email || '',
      subject: '',
      content: '',
      bot_catch: ''
    });
  };

  const onSubmit = async (data: ContactMessageInput) => {
    setServerError('');
    try {
      await submitMessage(data);
      setIsSubmitted(true);
      reset({
        name: user?.name || '',
        email: user?.email || '',
        subject: '',
        content: '',
        bot_catch: ''
      });
      setTimeout(() => setIsSubmitted(false), 7000);
    } catch (err: any) {
      if (err.validationErrors) {
        Object.keys(err.validationErrors).forEach((key) => {
          setError(key as keyof ContactMessageInput, { type: 'server', message: err.validationErrors[key] });
        });
      } else {
        setServerError(err.message || 'فشل إرسال الرسالة، يرجى المحاولة لاحقاً.');
      }
    }
  };

  return (
    <div className="relative min-h-screen bg-[#0e0e0e] text-slate-100 flex flex-col justify-between py-10 md:py-16 overflow-hidden w-full font-sans selection:bg-[#fbd700] selection:text-black" dir="rtl">
      <SeoHead
        title="اتصل بنا والتواصل المباشر | AZAI"
        description="تواصل مع فريق خبراء AZAI لمناقشة مشروعك البرمجي، باقات السوشيال ميديا، أو طلب استشارة تقنية وتسويقية متخصصة."
      />
      
      {/* Tech Grid Background & Subtle Glows */}
      <div className="absolute inset-0 tech-grid-pattern opacity-25 pointer-events-none" />
      <div className="absolute top-20 right-10 w-96 h-96 bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 left-10 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col my-auto">
        
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-6">
          <Link to="/" className="hover:text-[#fbd700] transition-colors">
            الرئيسية
          </Link>
          <ChevronLeft className="w-3.5 h-3.5 text-slate-600" />
          <span className="text-white font-bold">تواصل معنا</span>
          {(isPackageContext || isEstimatorContext) && (
            <>
              <ChevronLeft className="w-3.5 h-3.5 text-slate-600" />
              <span className="text-[#fbd700] font-bold">
                {isPackageContext ? 'طلب باقة تسويقية' : 'طلب خطة مشروع'}
              </span>
            </>
          )}
        </div>

        {/* Hero Header Section */}
        <div className="flex flex-col items-center text-center max-w-3xl mx-auto mb-10 md:mb-14">
          <div className="inline-flex items-center gap-2 bg-[#181818] border border-[#fbd700]/30 text-[#fbd700] px-4 py-1.5 rounded-full text-xs font-black mb-4 shadow-md">
            <Zap className="w-3.5 h-3.5 text-[#fbd700] fill-[#fbd700]" />
            <span>AZAI Client Engagement & Project Hub</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight mb-4">
            {isPackageContext 
              ? `طلب ${selectedPackage?.title} وبدء التنفيذ`
              : isEstimatorContext 
              ? 'تأكيد متطلبات مشروعك والحصول على خطة عمل'
              : 'تواصل مع خبرائنا لبدء مشروعك القادم'}
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl font-normal">
            {isPackageContext
              ? 'تم ربط الباقة التسويقية المختارة بنموذج التواصل مباشرة. املأ بياناتك وسيقوم مستشار التسويق بالتواصل معك خلال ساعات العمل القادمة.'
              : isEstimatorContext
              ? 'تم تثبيت اختياراتك من حاسبة المتطلبات. املأ بيانات التواصل ليقوم مهندسونا بإعداد خطة العمل والجدول الزمني المخصص لمشروعك.'
              : 'سواء كنت ترغب في تطوير نظام برمجي متكامل، إطلاق تطبيق موبايل، أو بناء استراتيجية تسويق رقمي تضاعف مبيعاتك، فريقنا التقني جاهز لمساعدتك.'}
          </p>
        </div>

        {/* Main 2-Column Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          
          {/* Right Column (Info Cards - 5 cols on lg) */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            
            {/* Phone Card */}
            <div className="bg-[#141414] border border-[#262626] rounded-3xl p-6 shadow-lg hover:border-[#fbd700]/50 transition-all flex items-center justify-between gap-4 group">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 block">الهاتف والدعم المباشر</span>
                <a 
                  href={`tel:${settings.phone}`} 
                  className="text-lg sm:text-xl font-black font-mono text-white group-hover:text-[#fbd700] transition-colors block" 
                  dir="ltr"
                >
                  {settings.phone}
                </a>
                <span className="text-[11px] text-slate-400 font-medium block">متاح عبر الهاتف وواتساب للأعمال</span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#1e1e1e] border border-[#333333] flex items-center justify-center text-[#fbd700] shrink-0 group-hover:bg-[#fbd700] group-hover:text-black transition-all">
                <Phone className="w-5 h-5" />
              </div>
            </div>

            {/* Email Card */}
            <div className="bg-[#141414] border border-[#262626] rounded-3xl p-6 shadow-lg hover:border-[#fbd700]/50 transition-all flex items-center justify-between gap-4 group">
              <div className="space-y-1 overflow-hidden">
                <span className="text-xs font-bold text-slate-400 block">البريد الإلكتروني للشركات</span>
                <a 
                  href={`mailto:${settings.email}`} 
                  className="text-base sm:text-lg font-bold text-white group-hover:text-[#fbd700] transition-colors truncate block"
                >
                  {settings.email}
                </a>
                <span className="text-[11px] text-slate-400 font-medium block">استقبال طلبات المشاريع وعروض الأسعار</span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#1e1e1e] border border-[#333333] flex items-center justify-center text-[#fbd700] shrink-0 group-hover:bg-[#fbd700] group-hover:text-black transition-all">
                <Mail className="w-5 h-5" />
              </div>
            </div>

            {/* Address Card */}
            <div className="bg-[#141414] border border-[#262626] rounded-3xl p-6 shadow-lg hover:border-[#fbd700]/50 transition-all flex items-center justify-between gap-4 group">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 block">المقر ومناطق الخدمة</span>
                <p className="text-sm font-bold text-white leading-relaxed">
                  {settings.address}
                </p>
                <span className="text-[11px] text-slate-400 font-medium block">نقدم خدماتنا محلياً ودولياً عن بعد ووجاهياً</span>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#1e1e1e] border border-[#333333] flex items-center justify-center text-[#fbd700] shrink-0 group-hover:bg-[#fbd700] group-hover:text-black transition-all">
                <MapPin className="w-5 h-5" />
              </div>
            </div>

            {/* Security & Reliability Promise */}
            <div className="bg-gradient-to-br from-[#181818] to-[#121212] rounded-3xl p-6 border border-[#2a2a2a] shadow-md relative overflow-hidden">
              <div className="relative z-10 flex items-start gap-3.5">
                <div className="p-2.5 bg-[#fbd700]/10 rounded-2xl text-[#fbd700] border border-[#fbd700]/20 shrink-0">
                  <Shield className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-black text-white">التزام الخصوصية والسرية</h4>
                  <p className="text-xs text-slate-300 leading-relaxed font-normal">
                    تخضع جميع استشارات ومشاريع عملائنا لاتفاقيات سرية وعدم إفصاح تضمن حماية أفكارك وبياناتك بالكامل.
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* Left Column (Contact Form - 7 cols on lg) */}
          <div className="lg:col-span-7 bg-[#141414] border border-[#262626] rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden flex flex-col w-full">
            
            <AnimatePresence>
              {isSubmitted && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="absolute inset-0 bg-[#141414]/98 z-20 flex flex-col items-center justify-center text-center p-8 sm:p-12 space-y-4"
                >
                  <div className="w-20 h-20 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-3xl flex items-center justify-center shadow-lg animate-bounce">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-white">تم استلام طلبك بنجاح!</h3>
                  <p className="text-sm text-slate-300 max-w-md leading-relaxed font-medium">
                    شكراً لتواصلك مع AZAI. سيقوم فريقنا المتخصص بمراجعة تفاصيل طلبك والرد عليك بأقرب وقت ممكن.
                  </p>
                  <button 
                    onClick={() => setIsSubmitted(false)} 
                    className="mt-6 px-6 py-3 bg-[#fbd700] hover:bg-[#e5c400] text-black rounded-xl text-xs font-black transition-all shadow-md cursor-pointer"
                  >
                    إرسال استفسار آخر
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Apple-Style Context Indicator Banner */}
            {(isPackageContext || isEstimatorContext) && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 bg-[#1b1b1b] border border-yellow-400/30 rounded-2xl p-4 sm:p-5 relative shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 shrink-0 mt-0.5">
                      {isPackageContext ? (
                        <Crown className="w-5 h-5 text-[#fbd700]" />
                      ) : (
                        <Rocket className="w-5 h-5 text-[#fbd700]" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-xs font-black text-white">
                          {isPackageContext ? 'الباقة التسويقية المحددة:' : 'متطلبات المشروع المحددة:'}
                        </span>
                        <span className="px-2.5 py-0.5 bg-yellow-400 text-black text-[11px] font-black rounded-lg">
                          {isPackageContext ? selectedPackage?.title : selectedServiceLabel}
                        </span>
                        {isPackageContext && selectedPackage?.id !== 'custom-package' && (
                          <span className="px-2.5 py-0.5 bg-white/10 text-white text-[11px] font-bold rounded-lg">
                            {selectedBilling.label}
                          </span>
                        )}
                        {isEstimatorContext && selectedPlatformLabel && (
                          <span className="px-2.5 py-0.5 bg-white/10 text-white text-[11px] font-bold rounded-lg">
                            {selectedPlatformLabel}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {isPackageContext 
                          ? (packageEffectivePrice 
                              ? `القيمة: ${packageEffectivePrice.toLocaleString('en-US')} ${selectedPackage?.currency} / شهرياً • تم تجهيز تفاصيل الباقة بنموذج الرسالة أدناه.`
                              : selectedPackage?.subtitle)
                          : 'تم تجهيز نموذج الرسالة ومواصفات الخدمة والمنصة المختارة تلقائياً لتسهيل طلبك.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={clearSelectionContext}
                    className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
                    title="إلغاء التحديد والعودة للاستفسار العام"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Form Header */}
            <div className="mb-6 space-y-1 border-b border-[#242424] pb-4">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <Terminal className="w-5 h-5 text-[#fbd700]" />
                <span>
                  {isPackageContext ? 'بيانات تأكيد الاشتراك بالباقة' : isEstimatorContext ? 'بيانات استلام خطة العمل' : 'إرسال استفسار أو طلب مشروع'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 font-medium">املأ البيانات أدناه ليتواصل معك الفريق المتخصص</p>
            </div>

            {serverError && (
              <div className="mb-6 p-4 bg-rose-950/40 text-rose-400 rounded-2xl text-xs font-bold border border-rose-800 text-center">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 w-full">
              
              {/* Honeypot Spam Protection (Invisible to real users, traps bots) */}
              <input 
                type="text" 
                {...register('bot_catch')} 
                tabIndex={-1} 
                autoComplete="off" 
                className="hidden opacity-0 pointer-events-none absolute -z-10" 
                aria-hidden="true" 
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Name Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">الاسم أو اسم المؤسسة *</label>
                  <input 
                    type="text"
                    {...register('name')}
                    className={`w-full bg-[#1c1c1c] border rounded-2xl px-4 py-3.5 text-white text-xs sm:text-sm placeholder-slate-500 focus:bg-[#222222] focus:outline-none transition-all ${errors.name ? 'border-rose-500 focus:border-rose-500' : 'border-[#333333] focus:border-[#fbd700]'}`} 
                    placeholder="الاسم الكامل" 
                    aria-invalid={!!errors.name}
                  />
                  {errors.name && <p className="text-rose-400 text-xs font-bold">{errors.name.message}</p>}
                </div>

                {/* Email Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">البريد الإلكتروني *</label>
                  <input 
                    type="email" 
                    {...register('email')}
                    className={`w-full bg-[#1c1c1c] border rounded-2xl px-4 py-3.5 text-white text-xs sm:text-sm placeholder-slate-500 focus:bg-[#222222] focus:outline-none transition-all ${errors.email ? 'border-rose-500 focus:border-rose-500' : 'border-[#333333] focus:border-[#fbd700]'}`} 
                    placeholder="email@example.com" 
                    dir="ltr"
                    aria-invalid={!!errors.email}
                  />
                  {errors.email && <p className="text-rose-400 text-xs font-bold">{errors.email.message}</p>}
                </div>
              </div>

              {/* Subject Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">نوع الخدمة أو الموضوع *</label>
                <input 
                  type="text" 
                  {...register('subject')}
                  className={`w-full bg-[#1c1c1c] border rounded-2xl px-4 py-3.5 text-white text-xs sm:text-sm placeholder-slate-500 focus:bg-[#222222] focus:outline-none transition-all ${errors.subject ? 'border-rose-500 focus:border-rose-500' : 'border-[#333333] focus:border-[#fbd700]'}`} 
                  placeholder="مثال: تطوير متجر إلكتروني، إدارة حملة إعلانية، استشارة" 
                  aria-invalid={!!errors.subject}
                />
                {errors.subject && <p className="text-rose-400 text-xs font-bold">{errors.subject.message}</p>}
              </div>

              {/* Content Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">تفاصيل المشروع أو الاستفسار *</label>
                <textarea 
                  rows={6} 
                  {...register('content')}
                  className={`w-full bg-[#1c1c1c] border rounded-2xl px-4 py-3.5 text-white text-xs sm:text-sm placeholder-slate-500 focus:bg-[#222222] focus:outline-none transition-all resize-none font-sans leading-relaxed ${errors.content ? 'border-rose-500 focus:border-rose-500' : 'border-[#333333] focus:border-[#fbd700]'}`} 
                  placeholder="اشرح متطلباتك، أهدافك، أو التحدي الذي ترغب في حله..." 
                  aria-invalid={!!errors.content}
                />
                {errors.content && <p className="text-rose-400 text-xs font-bold">{errors.content.message}</p>}
              </div>

              {/* Submit Button */}
              <button 
                type="submit" 
                disabled={isSubmitting}
                className="w-full bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-sm rounded-2xl py-4 flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(251,215,0,0.25)] hover:shadow-[0_0_35px_rgba(251,215,0,0.4)] transition-all active:scale-[0.99] group disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {isSubmitting 
                    ? 'جاري إرسال الطلب بأمان...' 
                    : isPackageContext 
                    ? 'تأكيد طلب الباقة وإرسال التفاصيل' 
                    : isEstimatorContext 
                    ? 'طلب خطة العمل والاستشارة المجانية' 
                    : 'إرسال الطلب الآن'}
                </span>
                <Send className="w-4 h-4 scale-x-[-1] group-hover:-translate-x-1 transition-transform text-black" />
              </button>

            </form>
          </div>

        </div>
      </div>
    </div>
  );
};

