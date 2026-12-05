import React, { useState } from 'react';
import useSWR from 'swr';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { swrKeys } from '@client/lib/swrKeys';
import { 
  Sparkles, 
  Code, 
  TrendingUp, 
  CheckCircle2, 
  ArrowLeft, 
  Video, 
  Cpu, 
  ShoppingBag,
  Layers,
  Award,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Zap,
  Globe,
  Terminal,
  BarChart3,
  Server,
  Share2,
  Users,
  Code2, 
  Rocket, 
  Boxes, 
  ExternalLink,
  Laptop,
  Smartphone,
  Database,
  Cloud,
  Lock,
  Search,
  Target,
  Megaphone,
  Check,
  Building2,
  MessageSquare,
  Flame,
  BadgeCheck,
  Crown,
  Play,
  Lightbulb,
  Trophy,
  FolderKanban,
  Star,
  Eye,
  Heart,
  Instagram,
  Facebook,
  Youtube,
  Radio,
  PenTool,
  Palette,
  Wifi,
  BatteryCharging,
  MessageCircle,
  HelpCircle,
  Clock,
  Sparkle
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { lmsService, CourseSummary } from '@client/services/lmsService';
import { formatPrice } from '@client/utils/priceUtils';
import { storeService } from '@client/services/storeService';
import { ProductCard } from '@client/components/ProductCard';
import { CourseCard } from '@client/components/CourseCard';
import { SeoHead } from '@client/components/SeoHead';
import { Product } from '@shared/types';
import aboutAzaiImage from '@/src/assets/images/about_azai_team.webp';

export const Home: React.FC = () => {
  const { user } = useAuth();
  const { settings } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [certCodeInput, setCertCodeInput] = useState<string>('');
  const [activePillar, setActivePillar] = useState<'all' | 'tech' | 'marketing'>('all');
  const [activeTab, setActiveTab] = useState<'all' | 'software' | 'marketing'>('all');
  const [estimatorService, setEstimatorService] = useState<'software' | 'marketing' | 'hybrid'>('software');
  const [estimatorPlatform, setEstimatorPlatform] = useState<'web' | 'mobile' | 'cloud' | 'campaign'>('web');
  const [packageBilling, setPackageBilling] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');

  // =========================================================================
  // HIGH-PERFORMANCE HARDWARE-ACCELERATED HERO ANIMATION ENGINE (0 re-renders)
  // =========================================================================
  const heroMouseX = useMotionValue(0);
  const heroMouseY = useMotionValue(0);
  const heroSpringConfig = { damping: 26, stiffness: 140, mass: 0.5 };
  const smoothHeroX = useSpring(heroMouseX, heroSpringConfig);
  const smoothHeroY = useSpring(heroMouseY, heroSpringConfig);

  // Phone 3D Device Tilt & Float
  const phoneRotateY = useTransform(smoothHeroX, [-0.5, 0.5], [-9, 9]);
  const phoneRotateX = useTransform(smoothHeroY, [-0.5, 0.5], [9, -9]);
  const phoneTranslateX = useTransform(smoothHeroX, [-0.5, 0.5], [-12, 12]);
  const phoneTranslateY = useTransform(smoothHeroY, [-0.5, 0.5], [-12, 12]);

  // Social Floating Badges Multi-Layer Parallax
  const badgeInstagramX = useTransform(smoothHeroX, [-0.5, 0.5], [-24, 24]);
  const badgeInstagramY = useTransform(smoothHeroY, [-0.5, 0.5], [-22, 22]);

  const badgeTiktokX = useTransform(smoothHeroX, [-0.5, 0.5], [26, -26]);
  const badgeTiktokY = useTransform(smoothHeroY, [-0.5, 0.5], [-20, 20]);

  const badgeFacebookX = useTransform(smoothHeroX, [-0.5, 0.5], [-30, 30]);
  const badgeFacebookY = useTransform(smoothHeroY, [-0.5, 0.5], [16, -16]);

  const badgeSnapchatX = useTransform(smoothHeroX, [-0.5, 0.5], [24, -24]);
  const badgeSnapchatY = useTransform(smoothHeroY, [-0.5, 0.5], [20, -20]);

  const badgeYoutubeX = useTransform(smoothHeroX, [-0.5, 0.5], [-18, 18]);
  const badgeYoutubeY = useTransform(smoothHeroY, [-0.5, 0.5], [26, -26]);

  const badgeRoiX = useTransform(smoothHeroX, [-0.5, 0.5], [22, -22]);
  const badgeRoiY = useTransform(smoothHeroY, [-0.5, 0.5], [-24, 24]);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    heroMouseX.set(x);
    heroMouseY.set(y);
  };

  const handleHeroMouseLeave = () => {
    heroMouseX.set(0);
    heroMouseY.set(0);
  };

  // Staggered variants for Hero Typography & CTAs
  const heroContainerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.08
      }
    }
  };

  const heroItemVariants = {
    hidden: { opacity: 0, y: 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.75,
        ease: [0.16, 1, 0.3, 1]
      }
    }
  };

  const heroPillVariants = {
    hidden: { opacity: 0, scale: 0.88, y: -12 },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: {
        type: 'spring',
        stiffness: 280,
        damping: 20
      }
    }
  };

  const servicesList = [
    {
      id: 'web-dev',
      title: 'تطوير منصات الويب و SaaS',
      description: 'بناء تطبيقات ويب متقدمة، بوابات دفع، لوحات تحكم سحابية، وأنظمة إدارة بيانات فائقة السرعة والأمان.',
      icon: Globe,
      category: 'software' as const,
      badge: 'تطوير برمجيات',
      tags: ['React', 'Node.js', 'PostgreSQL', 'Cloud'],
      metrics: 'أداء 99.9% Uptime',
      ctaText: 'اطلب منصتك الآن',
      ctaLink: '/contact?service=software&platform=web'
    },
    {
      id: 'mobile-apps',
      title: 'تطوير تطبيقات الجوال (iOS / Android)',
      description: 'تطبيقات هواتف هجينة وأصلية بتجربة مستخدم سلسة وأداء عالي مع ربط متكامل بالـ APIs والإشعارات الفورية.',
      icon: Smartphone,
      category: 'software' as const,
      badge: 'تطبيقات الجوال',
      tags: ['Flutter', 'React Native', 'iOS', 'Android'],
      metrics: 'أداء Native عالي',
      ctaText: 'ابدأ تطبيقك',
      ctaLink: '/contact?service=software&platform=mobile'
    },
    {
      id: 'cloud-security',
      title: 'البنية السحابية والأمن السيبراني',
      description: 'تصميم بنية تحتية سحابية مرنة، حماية ضد هجمات DDoS، تشفير بيانات، وفحص ثغرات الأنظمة وقواعد البيانات.',
      icon: Lock,
      category: 'software' as const,
      badge: 'حماية وسحابة',
      tags: ['AWS', 'Docker', 'Zero-Trust', 'SSL/TLS'],
      metrics: 'حماية متقدمة للبيانات',
      ctaText: 'احمِ بياناتك',
      ctaLink: '/contact?service=software&platform=cloud'
    },
    {
      id: 'paid-ads',
      title: 'إدارة الحملات الإعلانية الممولة',
      description: 'إطلاق وإدارة حملات إعلانية عالية العائد (ROAS) على Meta (Facebook/Instagram), Google Ads, TikTok و Snapchat.',
      icon: Megaphone,
      category: 'marketing' as const,
      badge: 'تسويق أداء',
      tags: ['Meta Ads', 'Google Ads', 'TikTok Ads', 'Pixel Tracking'],
      metrics: 'تحقيق أعلى معدل تحويل',
      ctaText: 'ضاعف مبيعاتك',
      ctaLink: '/contact?service=marketing&platform=campaign'
    },
    {
      id: 'seo-growth',
      title: 'تحسين محركات البحث (SEO)',
      description: 'تصدر الكلمات المفتاحية الأكثر ربحية لعملك في Google، تحسين السرعة، وبناء استراتيجية محتوى تجلب عملاء مستمرين.',
      icon: Search,
      category: 'marketing' as const,
      badge: 'نمو عضوي',
      tags: ['Technical SEO', 'Keyword Strategy', 'Backlinks', 'Speed'],
      metrics: 'زيارات مستهدفة مضاعفة',
      ctaText: 'احجز تدقيق SEO',
      ctaLink: '/contact?service=marketing&platform=campaign'
    },
    {
      id: 'branding-creative',
      title: 'الهوية البصرية والمحتوى الإعلاني',
      description: 'صناعة هوية تجارية لا تُنسى، تصاميم سوشيال ميديا جذابة، وفيديوهات إعلانية مبهرة تجذب العملاء المحتملين.',
      icon: Target,
      category: 'marketing' as const,
      badge: 'هوية واستراتيجية',
      tags: ['Branding', 'Motion Video', 'Content Strategy', 'Copywriting'],
      metrics: 'بناء ولاء حقيقي للعلامة',
      ctaText: 'ابنِ هويتك الآن',
      ctaLink: '/contact?service=marketing&platform=campaign'
    }
  ];

  const filteredServices = activeTab === 'all' 
    ? servicesList 
    : servicesList.filter(s => s.category === activeTab);

  // Course & Product page pagination parameters from URL
  const coursePage = parseInt(searchParams.get('c_page') || '1', 10);
  const productPage = parseInt(searchParams.get('p_page') || '1', 10);

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;

  const hasCoursesSsr = coursePage === 1 && Boolean(initialSsrData?.homeFeaturedCourses && initialSsrData.homeFeaturedCourses.length > 0);
  const hasProductsSsr = productPage === 1 && Boolean(initialSsrData?.homeFeaturedProducts && initialSsrData.homeFeaturedProducts.length > 0);

  // 1. Fetch server-side paginated featured courses exclusively for Homepage
  const { data: coursesResponse, isLoading: isCoursesLoading } = useSWR(
    swrKeys.homeFeaturedCourses(coursePage, 4),
    () => lmsService.getFeaturedCourses({ page: coursePage, limit: 4 }),
    { 
      fallbackData: coursePage === 1 && initialSsrData?.homeFeaturedCourses ? {
        courses: initialSsrData.homeFeaturedCourses as any,
        pagination: {
          totalItems: initialSsrData.homeFeaturedCourses.length,
          totalPages: 1,
          currentPage: 1,
          limit: 4,
          pageSize: 4,
          hasNextPage: false,
          hasPrevPage: false,
          nextPage: null as any,
          prevPage: null as any
        }
      } : undefined,
      revalidateOnMount: !hasCoursesSsr,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000, 
      keepPreviousData: true 
    }
  );

  // 2. Fetch server-side paginated featured products exclusively for Homepage
  const { data: productsResponse, isLoading: isProductsLoading } = useSWR(
    swrKeys.homeFeaturedProducts(productPage, 8),
    () => storeService.getHomeFeaturedProducts({ page: productPage, limit: 8 }),
    { 
      fallbackData: productPage === 1 && initialSsrData?.homeFeaturedProducts ? {
        data: initialSsrData.homeFeaturedProducts as any,
        pagination: {
          totalItems: initialSsrData.homeFeaturedProducts.length,
          totalPages: 1,
          currentPage: 1,
          pageSize: 8,
          hasNextPage: false,
          hasPrevPage: false
        }
      } : undefined,
      revalidateOnMount: !hasProductsSsr,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000, 
      keepPreviousData: true 
    }
  );

  // Extract server-side results & metadata directly
  const displayCourses: CourseSummary[] = coursesResponse?.courses || [];
  const coursePagination = coursesResponse?.pagination || {
    totalItems: 0,
    totalPages: 1,
    currentPage: coursePage,
    pageSize: 4,
    hasNextPage: false,
    hasPrevPage: false
  };

  const displayProducts: Product[] = productsResponse?.data || [];
  const productPagination = productsResponse?.pagination || {
    totalItems: 0,
    totalPages: 1,
    currentPage: productPage,
    pageSize: 8,
    hasNextPage: false,
    hasPrevPage: false
  };

  const updateCoursePage = (page: number) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (page <= 1) next.delete('c_page');
      else next.set('c_page', String(page));
      return next;
    }, { replace: true });
  };

  const updateProductPage = (page: number) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (page <= 1) next.delete('p_page');
      else next.set('p_page', String(page));
      return next;
    }, { replace: true });
  };

  const handleVerifyCertificate = (e: React.FormEvent) => {
    e.preventDefault();
    if (certCodeInput.trim()) {
      navigate(`/verify-certificate/${encodeURIComponent(certCodeInput.trim())}`);
    }
  };

  // Specific Monthly Packages (Clean Apple-Style Minimalist Architecture)
  const packagesList = [
    {
      id: 'pkg-1',
      title: 'باقة الانطلاق',
      subtitle: 'للمشاريع والأنشطة في بداية الحضور الرقمي',
      basePrice: 1000,
      currency: '₪',
      popular: false,
      features: [
        '12 بوست بتصاميم احترافية بهوية متناسقة',
        '4 مقاطع ريلز وفيديو بدقة وجودة عالية',
        'كتابة نصوص تسويقية مقنعة للمحتوى',
        'خطة نشر أسبوعية مدروسة لأوقات التفاعل',
        'تقرير شهري شامل للأداء ومعدل الوصول',
        'دعم فني واستشارات تسويقية عبر واتساب'
      ],
      cta: 'اختيار باقة الانطلاق'
    },
    {
      id: 'pkg-2',
      title: 'باقة النمو',
      subtitle: 'لمضاعفة التفاعل والوصول إلى عملاء جدد',
      basePrice: 1400,
      currency: '₪',
      popular: false,
      features: [
        '18 بوست بتصاميم إبداعية وهوية متكاملة',
        '8 مقاطع ريلز وموشن سريعة الانتشار',
        'كتابة محتوى بيعي واستراتيجي مخصص',
        'إدارة التفاعل اليومي مع التعليقات والرسائل',
        'إعداد وإطلاق حملة إعلانية ممولة مجاناً',
        'تحليل المنافسين وبناء خطة نشر دورية',
        'تقرير أداء تفصيلي نصف شهري'
      ],
      cta: 'اختيار باقة النمو'
    },
    {
      id: 'pkg-3',
      title: 'الباقة الذهبية',
      subtitle: 'الخيار الأكثر طلباً للريادة وتصدر السوق',
      basePrice: 1800,
      currency: '₪',
      popular: true,
      features: [
        '25 بوست احترافي بهوية بصرية متقدمة',
        '12 مقطع ريلز وإنتاج سينمائي مع مؤثرات',
        'جلسة تصوير ميدانية للمنتجات والخدمات',
        'صناعة محتوى استراتيجي وتحسين الظهور',
        'إدارة شاملة لجميع المنصات والرسائل 24/7',
        'إطلاق وإدارة حملات ممولة متقدمة وموجهة',
        'استشارة تسويقية أسبوعية مع خبير النمو',
        'تقارير أداء دورية بالنتائج والعائد على الاستثمار'
      ],
      cta: 'اختيار الباقة الذهبية'
    },
    {
      id: 'pkg-4',
      title: 'باقة النخبة',
      subtitle: 'للشركات والعلامات التجارية الكبرى',
      basePrice: 2000,
      currency: '₪',
      popular: false,
      features: [
        '30 بوست متكامل مع تصاميم كاروسيل وبوسترات',
        '16 مقطع ريلز وإنتاج سينمائي وموشن جرافيك',
        'إدارة متزامنة: إنستغرام، تيك توك، فيسبوك، لينكدإن',
        'تصميم وتطوير صفحة هبوط أو متجر مصغر مجاناً',
        'إدارة حملات إعلانية بميزانيات مفتوحة',
        'مدير حساب ومستشار تسويق شخصي مخصص',
        'دعم استثنائي مباشر على مدار الساعة'
      ],
      cta: 'اختيار باقة النخبة'
    }
  ];

  return (
    <div className="flex flex-col relative bg-[#0e0e0e] min-h-screen w-full text-slate-100 font-sans selection:bg-[#fbd700] selection:text-black" dir="rtl">
      <SeoHead
        title="شركة أزاي | للحلول البرمجية والتسويق الرقمي والأنظمة السحابية"
        description={settings?.metaDescription || "شركة أزاي (AZAI) تقدم حلولاً برمجية رائدة، هندسة أنظمة سحابية متكاملة، واستراتيجيات تسويق رقمي تضمن نمو الأعمال وتحقيق أعلى عوائد استثمارية."}
        keywords={settings?.metaKeywords || "برمجيات, تسويق رقمي, متاجر إلكترونية, دورات تدريبية, أنظمة سحابية, شهادات معتمدة, AZAI, أزاي"}
      />
      
      {/* HIGH-TECH BACKGROUND GLOWS & GRID */}
      <div className="absolute inset-0 tech-grid-pattern opacity-30 pointer-events-none" />
      <div className="absolute top-20 right-1/4 w-96 h-96 bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-96 left-10 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* ========================================================================= */}
      {/* 1. HERO SECTION (Identical to Screenshots 1, 2, 3) */}
      {/* ========================================================================= */}
      <section 
        onMouseMove={handleHeroMouseMove} 
        onMouseLeave={handleHeroMouseLeave}
        className="relative min-h-[92vh] flex flex-col justify-center overflow-hidden pt-12 pb-20 border-b border-slate-800/80"
      >
        
        {/* Static Soft Ambient Glowing Aura (Zero continuous GPU blur repaints) */}
        <div className="absolute top-0 right-1/4 w-[520px] h-[520px] bg-yellow-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-[440px] h-[440px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute inset-0 circuit-pattern pointer-events-none opacity-40" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            
            {/* Right Column: Hero Typography & CTAs (7 cols) */}
            <motion.div 
              variants={heroContainerVariants}
              initial="hidden"
              animate="visible"
              className="lg:col-span-7 flex flex-col items-start text-right space-y-6"
            >
              {/* Agency Tag Pill */}
              <motion.div 
                variants={heroPillVariants}
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-yellow-400/30 bg-yellow-400/10 text-yellow-400 font-black text-xs"
              >
                <Sparkles className="w-3.5 h-3.5 fill-yellow-400" />
                <span>{settings?.siteName ? `وكالة ${settings.siteName} للدعاية والتسويق الرقمي` : 'وكالة أزاي للدعاية والتسويق الرقمي'}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-ping" />
              </motion.div>

              {/* Main Headline */}
              <motion.h1 
                variants={heroItemVariants}
                className="text-4xl sm:text-5xl md:text-6xl lg:text-[4.2rem] font-black leading-[1.12] tracking-tight text-white"
              >
                نصنع التأثير<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-500 text-glow">
                  ونحقق النمو.
                </span>
              </motion.h1>

              {/* Sub-headline */}
              <motion.p 
                variants={heroItemVariants}
                className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl font-normal"
              >
                شريكك الاستراتيجي الأول لصناعة حضور رقمي لا يُنسى. نقدم إدارة متكاملة لمنصات السوشيال ميديا، تصميم الهويات البصرية الفاخرة، الإنتاج والمونتاج الإعلاني، وتطوير المتاجر والمنصات الذكية التي تضاعف مبيعاتك.
              </motion.p>

              {/* Action Buttons */}
              <motion.div 
                variants={heroItemVariants}
                className="flex flex-col sm:flex-row items-center gap-4 pt-3 w-full sm:w-auto"
              >
                <motion.div 
                  whileHover={{ scale: 1.03, y: -2 }} 
                  whileTap={{ scale: 0.96 }} 
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  className="w-full sm:w-auto"
                >
                  <Link
                    to="/contact"
                    className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-yellow-400 to-amber-400 hover:from-yellow-300 hover:to-amber-300 text-slate-950 font-black text-sm shadow-[0_0_30px_rgba(250,204,21,0.4)] flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <span>احجز استشارتك المجانية</span>
                    <ArrowLeft className="w-4 h-4" />
                  </Link>
                </motion.div>

                <motion.a
                  href="#packages"
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-[#141824] hover:bg-[#1b2132] border border-yellow-400/40 hover:border-yellow-400 text-yellow-400 font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>استكشف باقات السوشيال ميديا</span>
                </motion.a>
              </motion.div>

              {/* Quick Trust Badges */}
              <motion.div 
                variants={heroItemVariants}
                className="pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-400 font-medium"
              >
                <motion.div whileHover={{ y: -2 }} transition={{ type: 'spring', stiffness: 350 }} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>+120 مشروع ناجح منجز</span>
                </motion.div>
                <motion.div whileHover={{ y: -2 }} transition={{ type: 'spring', stiffness: 350 }} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-yellow-400" />
                  <span>فريق متخصص معتمد</span>
                </motion.div>
                <motion.div whileHover={{ y: -2 }} transition={{ type: 'spring', stiffness: 350 }} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-400" />
                  <span>عائد استثماري مضمون</span>
                </motion.div>
              </motion.div>
            </motion.div>

            {/* Left Column: Interactive Smartphone Mockup (5 cols) with Floating Animated Social Media Icons */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
              className="lg:col-span-5 relative flex justify-center items-center py-6 sm:py-10 [perspective:1200px]"
            >
              {/* Background Ambient Glow for phone */}
              <div className="absolute w-72 sm:w-96 h-72 sm:h-96 rounded-full bg-gradient-to-tr from-yellow-500/20 via-amber-500/10 to-purple-600/15 blur-3xl -z-10 pointer-events-none" />

              {/* ========================================================= */}
              {/* FLOATING & MOVING SOCIAL MEDIA ICONS AROUND THE PHONE */}
              {/* ========================================================= */}

              {/* 1. Instagram Floating Badge (Top Left) */}
              <motion.div 
                style={{ x: badgeInstagramX, y: badgeInstagramY, willChange: 'transform' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.2 }}
                className="absolute -top-4 sm:-top-8 -left-3 sm:-left-12 z-30 group cursor-pointer"
              >
                <motion.div 
                  animate={{ 
                    y: [0, -14, 0],
                    x: [0, 4, 0],
                    rotate: [-3, 3, -3]
                  }}
                  transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                  whileHover={{ scale: 1.12, y: -4, transition: { type: 'spring', stiffness: 400, damping: 20 } }}
                  style={{ willChange: 'transform' }}
                  className="bg-[#121522]/90 backdrop-blur-xl border border-pink-500/40 hover:border-pink-400 p-2 sm:p-2.5 rounded-2xl shadow-[0_0_25px_rgba(236,72,153,0.35)] flex items-center gap-2.5 transition-all duration-300"
                >
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center shadow-md shadow-pink-500/30">
                    <Instagram className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-pink-400 font-bold flex items-center gap-1">
                      <span>Instagram</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse" />
                    </div>
                    <div className="text-xs font-black text-white font-mono">@azia.company</div>
                  </div>
                </motion.div>
              </motion.div>

              {/* 2. TikTok / Viral Reels Floating Badge (Top Right) */}
              <motion.div 
                style={{ x: badgeTiktokX, y: badgeTiktokY, willChange: 'transform' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.3 }}
                className="absolute -top-6 sm:-top-10 -right-3 sm:-right-10 z-30 group cursor-pointer"
              >
                <motion.div 
                  animate={{ 
                    y: [0, 14, 0],
                    x: [0, -5, 0],
                    rotate: [3, -3, 3]
                  }}
                  transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
                  whileHover={{ scale: 1.12, y: -4, transition: { type: 'spring', stiffness: 400, damping: 20 } }}
                  style={{ willChange: 'transform' }}
                  className="bg-[#121522]/90 backdrop-blur-xl border border-cyan-400/40 hover:border-cyan-300 p-2 sm:p-2.5 rounded-2xl shadow-[0_0_25px_rgba(6,182,212,0.35)] flex items-center gap-2.5 transition-all duration-300"
                >
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#000000] border border-cyan-400/50 text-cyan-400 flex items-center justify-center shadow-md">
                    <Video className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400" />
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-cyan-400 font-bold flex items-center gap-1">
                      <span>TikTok</span>
                      <Flame className="w-3 h-3 text-rose-500 fill-rose-500" />
                    </div>
                    <div className="text-xs font-black text-white font-mono">+1.8M مشاهدة</div>
                  </div>
                </motion.div>
              </motion.div>

              {/* 3. Facebook Floating Badge (Middle Left) */}
              <motion.div 
                style={{ x: badgeFacebookX, y: badgeFacebookY, willChange: 'transform' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.4 }}
                className="absolute top-1/3 -left-5 sm:-left-16 z-30 group cursor-pointer"
              >
                <motion.div 
                  animate={{ 
                    y: [0, 12, 0],
                    x: [0, -4, 0],
                    rotate: [2, -2, 2]
                  }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
                  whileHover={{ scale: 1.12, y: -4, transition: { type: 'spring', stiffness: 400, damping: 20 } }}
                  style={{ willChange: 'transform' }}
                  className="bg-[#121522]/90 backdrop-blur-xl border border-blue-500/40 hover:border-blue-400 p-2 sm:p-2.5 rounded-2xl shadow-[0_0_25px_rgba(59,130,246,0.35)] flex items-center gap-2 transition-all duration-300"
                >
                  <div className="w-8 h-8 sm:w-8 sm:h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                    <Facebook className="w-4 h-4 sm:w-4.5 sm:h-4.5 fill-white" />
                  </div>
                  <div className="text-right hidden sm:block">
                    <div className="text-[9px] text-blue-400 font-bold">Facebook Ads</div>
                    <div className="text-xs font-black text-white font-mono">+95K معجب</div>
                  </div>
                </motion.div>
              </motion.div>

              {/* 4. Snapchat / Yellow Orbit Badge (Middle Right) */}
              <motion.div 
                style={{ x: badgeSnapchatX, y: badgeSnapchatY, willChange: 'transform' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.45 }}
                className="absolute top-1/3 -right-5 sm:-right-16 z-30 group cursor-pointer"
              >
                <motion.div 
                  animate={{ 
                    y: [0, -12, 0],
                    x: [0, 5, 0],
                    rotate: [-3, 2, -3]
                  }}
                  transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
                  whileHover={{ scale: 1.12, y: -4, transition: { type: 'spring', stiffness: 400, damping: 20 } }}
                  style={{ willChange: 'transform' }}
                  className="bg-[#121522]/90 backdrop-blur-xl border border-yellow-400/50 hover:border-yellow-300 p-2 sm:p-2.5 rounded-2xl shadow-[0_0_25px_rgba(250,204,21,0.35)] flex items-center gap-2 transition-all duration-300"
                >
                  <div className="w-8 h-8 sm:w-8 sm:h-8 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black shadow-md">
                    <Sparkles className="w-4 h-4 fill-black" />
                  </div>
                  <div className="text-right hidden sm:block">
                    <div className="text-[9px] text-yellow-400 font-bold">Snapchat Ads</div>
                    <div className="text-xs font-black text-white font-mono">حملات تفاعلية</div>
                  </div>
                </motion.div>
              </motion.div>

              {/* 5. YouTube 4K Reels (Bottom Left) */}
              <motion.div 
                style={{ x: badgeYoutubeX, y: badgeYoutubeY, willChange: 'transform' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.5 }}
                className="absolute -bottom-4 sm:-bottom-8 -left-3 sm:-left-12 z-30 group cursor-pointer"
              >
                <motion.div 
                  animate={{ 
                    y: [0, -10, 0],
                    x: [0, -3, 0]
                  }}
                  transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
                  whileHover={{ scale: 1.12, y: -4, transition: { type: 'spring', stiffness: 400, damping: 20 } }}
                  style={{ willChange: 'transform' }}
                  className="bg-[#121522]/90 backdrop-blur-xl border border-red-500/40 hover:border-red-400 p-2 sm:p-2.5 rounded-2xl shadow-[0_0_25px_rgba(239,68,68,0.35)] flex items-center gap-2.5 transition-all duration-300"
                >
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-md">
                    <Youtube className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-red-400 font-bold">YouTube Shorts</div>
                    <div className="text-xs font-black text-white font-mono">4K Production</div>
                  </div>
                </motion.div>
              </motion.div>

              {/* 6. LinkedIn & Growth Rate (Bottom Right) */}
              <motion.div 
                style={{ x: badgeRoiX, y: badgeRoiY, willChange: 'transform' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.55 }}
                className="absolute -bottom-4 sm:-bottom-8 -right-3 sm:-right-12 z-30 group cursor-pointer"
              >
                <motion.div 
                  animate={{ 
                    y: [0, 10, 0],
                    x: [0, 4, 0]
                  }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
                  whileHover={{ scale: 1.12, y: -4, transition: { type: 'spring', stiffness: 400, damping: 20 } }}
                  style={{ willChange: 'transform' }}
                  className="bg-[#121522]/90 backdrop-blur-xl border border-emerald-500/40 hover:border-emerald-400 p-2 sm:p-2.5 rounded-2xl shadow-[0_0_25px_rgba(16,185,129,0.35)] flex items-center gap-2.5 transition-all duration-300"
                >
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-emerald-400 font-bold">نمو المبيعات</div>
                    <div className="text-xs font-black text-white font-mono">+285% ROI</div>
                  </div>
                </motion.div>
              </motion.div>

              {/* ========================================================= */}
              {/* PHONE FRAME DEVICE (Hardware-Accelerated 3D Gyro / Tilt) */}
              {/* ========================================================= */}
              <motion.div 
                style={{ 
                  rotateX: phoneRotateX, 
                  rotateY: phoneRotateY, 
                  x: phoneTranslateX, 
                  y: phoneTranslateY, 
                  transformStyle: 'preserve-3d', 
                  willChange: 'transform' 
                }}
                initial={{ opacity: 0, scale: 0.92, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
                className="w-[305px] sm:w-[340px] rounded-[44px] p-2.5 sm:p-3 bg-gradient-to-b from-slate-700 via-slate-900 to-black border-2 border-slate-700 shadow-[0_25px_70px_rgba(0,0,0,0.95)] relative z-20"
              >
                
                {/* Dynamic Island / Camera Notch */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-40 flex items-center justify-between px-3 border border-slate-800">
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center">
                    <div className="w-1 h-1 rounded-full bg-blue-900" />
                  </div>
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                </div>

                {/* Phone Screen Canvas */}
                <div className="w-full bg-[#0a0d14] rounded-[36px] overflow-hidden pt-6 pb-4 px-3.5 border border-slate-800 text-white flex flex-col space-y-3">
                  
                  {/* Status Bar */}
                  <div className="flex items-center justify-between text-[10px] text-slate-400 px-1 pt-1 font-mono">
                    <span className="font-bold text-white">9:41</span>
                    <div className="flex items-center gap-1.5">
                      <Radio className="w-2.5 h-2.5 text-slate-300" />
                      <span>5G</span>
                      <div className="w-4 h-2 rounded-xs border border-slate-400 p-0.5 flex items-center">
                        <div className="w-full h-full bg-emerald-400 rounded-xs" />
                      </div>
                    </div>
                  </div>

                  {/* Profile Header (azia company) */}
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      {/* Avatar with Animated Glowing Story Ring */}
                      <div className="relative">
                        <motion.div 
                          animate={{ rotate: 360 }}
                          transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                          style={{ willChange: 'transform' }}
                          className="w-13 h-13 rounded-full bg-gradient-to-tr from-yellow-400 via-rose-500 to-amber-300 p-0.5 shadow-lg shadow-yellow-500/20"
                        >
                          <div className="w-full h-full rounded-full bg-[#0a0d14] p-0.5 flex items-center justify-center overflow-hidden">
                            {settings?.logo ? (
                              <img 
                                src={settings.logo} 
                                alt={settings.siteName || "Logo"} 
                                className="w-full h-full object-contain rounded-full bg-slate-900" 
                              />
                            ) : (
                              <div className="w-full h-full rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center text-xs font-black text-slate-950">
                                {settings?.siteName ? settings.siteName.slice(0, 4).toUpperCase() : 'AZAI'}
                              </div>
                            )}
                          </div>
                        </motion.div>
                        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-[#0a0d14] rounded-full" />
                      </div>

                      {/* Account Identity */}
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-black text-white tracking-tight">
                            {settings?.siteName || 'azia company'}
                          </span>
                          <BadgeCheck className="w-4 h-4 text-yellow-400 fill-yellow-400/20" />
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {settings?.metaDescription ? settings.metaDescription.slice(0, 32) : 'وكالة تسويق رقمي وإعلانات 🚀'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* High Stats Counter (كبير واحترافي) */}
                  <div className="grid grid-cols-3 text-center py-2 bg-gradient-to-r from-slate-900/80 via-slate-900/95 to-slate-900/80 rounded-2xl border border-slate-800/80 shadow-inner">
                    <div className="border-l border-slate-800/80">
                      <div className="text-sm font-black text-white font-mono">1,480</div>
                      <div className="text-[9px] text-slate-400 font-medium">منشور</div>
                    </div>
                    <div className="border-l border-slate-800/80">
                      <div className="text-sm font-black text-yellow-400 font-mono">285K</div>
                      <div className="text-[9px] text-slate-400 font-medium">متابع</div>
                    </div>
                    <div>
                      <div className="text-sm font-black text-white font-mono">142</div>
                      <div className="text-[9px] text-slate-400 font-medium">يتابع</div>
                    </div>
                  </div>

                  {/* Professional Bio (بايو احترافي ومتكامل) */}
                  <div className="text-[10px] text-slate-300 leading-relaxed bg-slate-900/40 p-2.5 rounded-xl border border-slate-800/50 space-y-1">
                    <p className="font-bold text-white flex items-center gap-1">
                      <span>🚀 الشريك الاستراتيجي لنمو وتوسّع علامتك التجارية</span>
                    </p>
                    <p className="text-slate-300">
                      🎯 إدارة حسابات احترافية • إعلانات ممولة • إنتاج ريلز 4K • تصميم هويات بصرية فاخرة
                    </p>
                    <div className="flex items-center justify-between pt-0.5 text-[9px] text-yellow-400 font-bold border-t border-slate-800/50">
                      <span className="flex items-center gap-1">
                        <Crown className="w-2.5 h-2.5 text-yellow-400" />
                        +250 براند ناجح
                      </span>
                      <span className="text-slate-400 font-mono">azai.agency</span>
                    </div>
                  </div>

                  {/* Story Highlights (القصص المميزة) */}
                  <div className="flex items-center justify-between gap-1.5 pt-0.5 px-0.5 overflow-x-hidden">
                    {[
                      { title: 'آراء العملاء', icon: '🌟' },
                      { title: 'أعمالنا', icon: '🎬' },
                      { title: 'باقاتنا', icon: '🏆' },
                      { title: 'استشارات', icon: '💡' },
                    ].map((st, sIdx) => (
                      <div 
                        key={sIdx} 
                        className="flex flex-col items-center gap-1 flex-1 cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-yellow-400 via-amber-500 to-yellow-200 p-0.5 flex items-center justify-center shadow-xs">
                          <div className="w-full h-full rounded-full bg-[#0a0d14] flex items-center justify-center text-xs">
                            {st.icon}
                          </div>
                        </div>
                        <span className="text-[8px] text-slate-300 font-medium truncate w-full text-center">{st.title}</span>
                      </div>
                    ))}
                  </div>

                  {/* Micro Post Grid (6 Professional Curated Posts) */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[
                      { 
                        img: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?q=80&w=350&auto=format&fit=crop', 
                        type: 'reels', 
                        tag: 'Reels 4K',
                        likes: '14.2K'
                      },
                      { 
                        img: 'https://images.unsplash.com/photo-1542744094-3a31f272c490?q=80&w=350&auto=format&fit=crop', 
                        type: 'design', 
                        tag: 'Branding',
                        likes: '8.9K'
                      },
                      { 
                        img: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=350&auto=format&fit=crop', 
                        type: 'marketing', 
                        tag: 'Ads ROI',
                        likes: '21.5K'
                      },
                      { 
                        img: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?q=80&w=350&auto=format&fit=crop', 
                        type: 'reels', 
                        tag: 'Viral Video',
                        likes: '45.1K'
                      },
                      { 
                        img: 'https://images.unsplash.com/photo-1522542550221-31fd19575a2d?q=80&w=350&auto=format&fit=crop', 
                        type: 'carousel', 
                        tag: 'UI & Web',
                        likes: '12.8K'
                      },
                      { 
                        img: 'https://images.unsplash.com/photo-1533750516457-a7f992034fec?q=80&w=350&auto=format&fit=crop', 
                        type: 'motion', 
                        tag: '3D & Motion',
                        likes: '19.4K'
                      }
                    ].map((item, idx) => (
                      <div 
                        key={idx} 
                        className="relative aspect-square rounded-xl overflow-hidden border border-slate-800 bg-slate-900 shadow-sm cursor-pointer"
                      >
                        <img 
                          src={item.img} 
                          alt={item.tag} 
                          decoding="async"
                          loading="lazy"
                          className="w-full h-full object-cover" 
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60" />
                        
                        {/* Type Badge */}
                        <div className="absolute top-1 left-1 bg-black/70 backdrop-blur-xs px-1 py-0.5 rounded-md text-[7px] text-yellow-400 flex items-center gap-0.5 border border-yellow-400/20 font-bold">
                          {item.type === 'reels' ? (
                            <Play className="w-2 h-2 fill-yellow-400" />
                          ) : item.type === 'carousel' ? (
                            <Layers className="w-2 h-2" />
                          ) : (
                            <Sparkles className="w-2 h-2" />
                          )}
                          <span>{item.tag}</span>
                        </div>

                        {/* Engagement overlay */}
                        <div className="absolute bottom-1 right-1 flex items-center gap-0.5 text-[7px] font-black text-white bg-black/60 px-1 py-0.5 rounded-md backdrop-blur-xs">
                          <Heart className="w-2 h-2 text-rose-500 fill-rose-500" />
                          <span>{item.likes}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Call to action button inside phone */}
                  <motion.div
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  >
                    <Link 
                      to="/shop" 
                      className="w-full py-2.5 bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-slate-950 font-black text-[11px] rounded-xl text-center shadow-lg shadow-yellow-500/20 hover:brightness-110 active:scale-98 transition-all flex items-center justify-center gap-1.5"
                    >
                      <span>{settings?.siteName ? `تصفح خدمات وباقات ${settings.siteName}` : 'تصفح خدمات وباقات شركة أزاي | AZAI'}</span>
                      <Zap className="w-3 h-3 fill-slate-950" />
                    </Link>
                  </motion.div>

                </div>
              </motion.div>
            </motion.div>

          </div>
        </div>
      </section>

       {/* ========================================================================= */}
      {/* 2. SERVICES QUICK RIBBON (As in Image 1 Bottom / Image 2) */}
      {/* ========================================================================= */}
      <section className="relative -mt-6 z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="p-4 sm:p-6 bg-[#111420]/95 backdrop-blur-md border border-slate-800 rounded-3xl shadow-2xl shadow-black/80 flex flex-col md:flex-row items-center justify-between gap-6">
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 shrink-0">
              <Rocket className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">نحو حضور رقمي يترك أثراً</h3>
              <p className="text-xs text-slate-400">منظومة خدمات رقمية متكاملة لرواد الأعمال والعلامات التجارية</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {[
              { icon: <PenTool className="w-3.5 h-3.5 text-yellow-400" />, label: 'كتابة المحتوى' },
              { icon: <Video className="w-3.5 h-3.5 text-yellow-400" />, label: 'التصوير والمونتاج' },
              { icon: <Palette className="w-3.5 h-3.5 text-yellow-400" />, label: 'تصميم الهوية' },
              { icon: <MessageSquare className="w-3.5 h-3.5 text-yellow-400" />, label: 'إدارة الردود' },
              { icon: <BarChart3 className="w-3.5 h-3.5 text-yellow-400" />, label: 'تحليل الأداء' },
            ].map((s, idx) => (
              <div 
                key={idx} 
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs font-bold text-slate-300"
              >
                {s.icon}
                <span>{s.label}</span>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* 3. DUAL PILLARS INTERACTIVE OVERVIEW */}
      <section className="py-20 bg-[#121212] border-b border-[#222222] relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-black text-[#fbd700] tracking-wider uppercase mb-2 block">
              رؤيتنا وخدماتنا المتكاملة
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-4">
              ركيزتان أساسيتان لقيادة التحول الرقمي
            </h2>
            <p className="text-slate-400 text-sm font-medium leading-relaxed">
              نقدم في AZAI مزيجاً استثنائياً يجمع بين قوة التكنولوجيا البرمجية وأعلى معايير التسويق الرقمي لتحقيق نجاح حقيقي ومستدام.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-right">
            
            {/* PILLAR 1: SOFTWARE & TECH SERVICES */}
            <div className="relative p-8 rounded-3xl bg-[#161616] border border-[#2a2a2a] hover:border-[#fbd700]/50 transition-all duration-300 shadow-xl group">
              <div className="w-14 h-14 rounded-2xl bg-[#1f1f1f] border border-[#333333] text-[#fbd700] flex items-center justify-center mb-6 shadow-md group-hover:bg-[#fbd700] group-hover:text-black transition-all">
                <Code className="w-7 h-7" />
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fbd700]/10 text-[#fbd700] text-[11px] font-black mb-3 border border-[#fbd700]/20">
                <span>01. هندسة البرمجيات والتطوير</span>
              </div>
              <h3 className="text-2xl font-black text-white mb-3">تطوير الويب، التطبيقات والأنظمة السحابية</h3>
              <p className="text-slate-400 text-sm leading-relaxed mb-6 font-normal">
                بناء وتطوير حلول برمجية مخصصة للمؤسسات والشركات الناشئة: تطبيقات الهواتف الذكية (iOS & Android)، منصات الويب فائقة السرعة، أنظمة إدارة الموارد، وبنى السحابة القابلة للتوسع.
              </p>
              <ul className="space-y-2.5 mb-6 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fbd700]" />
                  <span>تطوير تطبيقات الموبايل والمواقع التفاعلية</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fbd700]" />
                  <span>أنظمة إدارة المحتوى والمنصات السحابية</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fbd700]" />
                  <span>أمان سيبراني، صيانة، وأداء عالي السرعة</span>
                </li>
              </ul>
              <Link to="/courses" className="inline-flex items-center gap-2 text-xs font-black text-[#fbd700] hover:text-white transition-colors">
                <span>استكشف المشاريع والحلول البرمجية</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

            {/* PILLAR 2: DIGITAL MARKETING SERVICES */}
            <div className="relative p-8 rounded-3xl bg-[#161616] border border-[#2a2a2a] hover:border-[#fbd700]/50 transition-all duration-300 shadow-xl group">
              <div className="w-14 h-14 rounded-2xl bg-[#1f1f1f] border border-[#333333] text-[#fbd700] flex items-center justify-center mb-6 shadow-md group-hover:bg-[#fbd700] group-hover:text-black transition-all">
                <TrendingUp className="w-7 h-7" />
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fbd700]/10 text-[#fbd700] text-[11px] font-black mb-3 border border-[#fbd700]/20">
                <span>02. التسويق الرقمي واستراتيجيات النمو</span>
              </div>
              <h3 className="text-2xl font-black text-white mb-3">إعلانات الأداء، SEO، وبناء العلامات التجارية</h3>
              <p className="text-slate-400 text-sm leading-relaxed mb-6 font-normal">
                استراتيجيات تسويق موجهة بالنتائج، إدارة الحملات الإعلانية المدفوعة على منصات التواصل ومحركات البحث، تحسين التواجد في Google (SEO)، وصناعة هوية بصرية متميزة.
              </p>
              <ul className="space-y-2.5 mb-6 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fbd700]" />
                  <span>إدارة الحملات الإعلانية على فيسبوك، إنستغرام، تيك توك، وجوجل</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fbd700]" />
                  <span>تحسين محركات البحث وتصدر نتائج البحث الأولى</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fbd700]" />
                  <span>تحليلات دقيقة لمعدلات التحويل ومضاعفة العائد الاستثماري (ROAS)</span>
                </li>
              </ul>
              <Link to="/contact" className="inline-flex items-center gap-2 text-xs font-black text-[#fbd700] hover:text-white transition-colors">
                <span>اطلب خطة تسويقية لمشروعك</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. DUAL CORE SERVICES DIRECTORY: SOFTWARE & TECH + DIGITAL MARKETING      */}
      {/* ========================================================================= */}
      <section id="services-section" className="py-20 md:py-28 bg-[#111111] border-b border-white/10 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-12 gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fbd700]/10 border border-[#fbd700]/30 text-[#fbd700] text-xs font-bold mb-3">
                <Boxes className="w-3.5 h-3.5" />
                <span>الخدمات والحلول المتكاملة</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-3">
                ركيزتان متكاملتان لنمو أعمالك
              </h2>
              <p className="text-white/60 text-sm font-medium max-w-xl leading-relaxed">
                سواء كنت تؤسس منصتك البرمجية من الصفر، أو تبحث عن استراتيجية إعلانية تضاعف مبيعاتك وأرباحك، نحن هنا لنحقق نتائج ملموسة.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex bg-[#181818] p-1.5 rounded-xl border border-white/10 text-xs font-bold self-start md:self-auto">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-4 py-2 rounded-lg transition-all ${
                  activeTab === 'all' 
                    ? 'bg-[#fbd700] text-black shadow-sm' 
                    : 'text-white/60 hover:text-white'
                }`}
              >
                جميع الخدمات
              </button>
              <button
                onClick={() => setActiveTab('software')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 ${
                  activeTab === 'software' 
                    ? 'bg-[#fbd700] text-black shadow-sm' 
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>البرمجيات والأنظمة</span>
              </button>
              <button
                onClick={() => setActiveTab('marketing')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 ${
                  activeTab === 'marketing' 
                    ? 'bg-[#fbd700] text-black shadow-sm' 
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>التسويق الرقمي</span>
              </button>
            </div>
          </div>

          {/* Services Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredServices.map((service) => {
              const Icon = service.icon;
              const isSoftware = service.category === 'software';

              return (
                <motion.div
                  key={service.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="bg-[#181818] rounded-2xl border border-white/10 hover:border-[#fbd700]/60 p-7 flex flex-col justify-between transition-all duration-300 hover:shadow-xl hover:shadow-yellow-500/5 group"
                >
                  <div>
                    {/* Header: Icon & Badge */}
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-xl bg-[#141414] border border-white/10 text-[#fbd700] flex items-center justify-center group-hover:scale-105 group-hover:border-[#fbd700]/50 transition-all duration-300">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className={`text-[11px] font-bold px-3 py-1 rounded-full border ${
                        isSoftware 
                          ? 'bg-blue-500/10 text-blue-300 border-blue-500/20' 
                          : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                      }`}>
                        {service.badge}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-xl font-bold text-white mb-3 leading-snug group-hover:text-[#fbd700] transition-colors">
                      {service.title}
                    </h3>
                    <p className="text-white/60 text-xs sm:text-sm leading-relaxed mb-6 font-normal">
                      {service.description}
                    </p>

                    {/* Tags List */}
                    <div className="flex flex-wrap gap-1.5 mb-6">
                      {service.tags.map((tag, idx) => (
                        <span 
                          key={idx}
                          className="bg-[#141414] text-white/70 text-[11px] px-2.5 py-1 rounded-lg border border-white/5 font-mono"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Footer Action & Metrics */}
                  <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                    <span className="text-[11px] text-white/50 font-medium">
                      {service.metrics}
                    </span>
                    <Link
                      to={service.ctaLink}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#fbd700] hover:text-[#ffe033] transition-colors group-hover:translate-x-[-4px]"
                    >
                      <span>{service.ctaText}</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>

        </div>
      </section>

      {/* ========================================================================= */}
      {/* 4. EXCLUSIVE MONTHLY SOCIAL MEDIA PACKAGES (Apple-Inspired Minimalist)     */}
      {/* ========================================================================= */}
      <section className="py-24 relative bg-[#0a0c12] border-y border-white/[0.06]" id="packages">
        
        {/* Subtle, soft ambient glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-white/[0.02] rounded-full blur-[140px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          {/* Calm, Apple-Style Section Heading */}
          <div className="flex flex-col items-center text-center mb-14 space-y-3">
            <span className="text-xs font-semibold tracking-wider text-yellow-400/90 uppercase">
              الباقات التسويقية
            </span>
            
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
              خطط واضحة. مصممة لنمو حقيقي.
            </h2>
            
            <p className="text-sm sm:text-base text-slate-400 max-w-xl leading-relaxed">
              اختر الخطة المناسبة لحجم نشاطك التجاري. جميع الباقات تتضمن صناعة محتوى احترافي وإشراف متواصل بدون تعقيد.
            </p>

            {/* Apple-Style Minimalist Segmented Billing Switcher */}
            <div className="pt-3">
              <div className="inline-flex p-1 bg-white/[0.04] border border-white/[0.08] rounded-full backdrop-blur-md">
                <button
                  onClick={() => setPackageBilling('monthly')}
                  className={`px-4 sm:px-5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    packageBilling === 'monthly'
                      ? 'bg-yellow-400 text-slate-950 font-bold shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  الدفع الشهري
                </button>
                <button
                  onClick={() => setPackageBilling('quarterly')}
                  className={`px-4 sm:px-5 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    packageBilling === 'quarterly'
                      ? 'bg-yellow-400 text-slate-950 font-bold shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>3 أشهر</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    packageBilling === 'quarterly' ? 'bg-slate-950/20 text-slate-950' : 'bg-emerald-500/15 text-emerald-400'
                  }`}>
                    وفر 15%
                  </span>
                </button>
                <button
                  onClick={() => setPackageBilling('yearly')}
                  className={`px-4 sm:px-5 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    packageBilling === 'yearly'
                      ? 'bg-yellow-400 text-slate-950 font-bold shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>سنوي</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    packageBilling === 'yearly' ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-400/15 text-amber-300'
                  }`}>
                    وفر 25%
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* 4 Clean Pricing Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 items-stretch mb-14">
            {packagesList.map((pkg) => {
              // Calculate discounted pricing
              let displayPrice = pkg.basePrice;
              let originalPrice: number | null = null;

              if (packageBilling === 'quarterly') {
                displayPrice = Math.round(pkg.basePrice * 0.85);
                originalPrice = pkg.basePrice;
              } else if (packageBilling === 'yearly') {
                displayPrice = Math.round(pkg.basePrice * 0.75);
                originalPrice = pkg.basePrice;
              }

              const formattedPrice = displayPrice.toLocaleString('en-US');
              const formattedOriginal = originalPrice ? originalPrice.toLocaleString('en-US') : null;
              
              const phoneClean = (settings?.phone || '+970 59-900-0000').replace(/[^0-9]/g, '') || '970599000000';
              const pkgWhatsAppUrl = `https://wa.me/${phoneClean}?text=${encodeURIComponent(
                `مرحباً وكالة أزاي، أود الاستفسار عن "${pkg.title}" (${packageBilling === 'yearly' ? 'نظام سنوي' : packageBilling === 'quarterly' ? 'نظام 3 أشهر' : 'نظام شهري'}).`
              )}`;

              return (
                <div
                  key={pkg.id}
                  className={`relative rounded-3xl p-7 flex flex-col justify-between transition-all duration-200 ${
                    pkg.popular
                      ? 'bg-white/[0.05] border-2 border-yellow-400/90 shadow-[0_0_30px_rgba(250,204,21,0.08)]'
                      : 'bg-white/[0.02] border border-white/[0.08] hover:border-white/[0.16]'
                  }`}
                >
                  {/* Subtle Most Popular Badge */}
                  {pkg.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-400 text-slate-950 font-bold text-[11px] px-3 py-0.5 rounded-full shadow-sm tracking-wide">
                      الأكثر طلباً
                    </div>
                  )}

                  <div>
                    {/* Header */}
                    <div className="mb-4">
                      <h3 className="text-lg font-bold text-white">
                        {pkg.title}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 min-h-[32px] leading-relaxed">
                        {pkg.subtitle}
                      </p>
                    </div>

                    {/* Price Block */}
                    <div className="flex items-baseline gap-1.5 mb-6">
                      <span className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight font-sans">
                        {formattedPrice}
                      </span>
                      <span className="text-sm font-semibold text-slate-300">{pkg.currency}</span>
                      <span className="text-xs text-slate-500 font-normal">/ شهر</span>

                      {formattedOriginal && (
                        <span className="mr-auto text-xs text-slate-500 line-through">
                          {formattedOriginal} ₪
                        </span>
                      )}
                    </div>

                    {/* Hairline Divider */}
                    <div className="border-t border-white/[0.08] mb-6" />

                    {/* Features List */}
                    <ul className="space-y-3.5 mb-8">
                      {pkg.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                          <Check className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Actions */}
                  <div className="space-y-2.5 pt-2">
                    <Link
                      to={`/contact?service=marketing&package=${pkg.id}&billing=${packageBilling}`}
                      className={`w-full py-3 rounded-2xl text-center text-xs font-bold transition-all block cursor-pointer active:scale-98 ${
                        pkg.popular
                          ? 'bg-yellow-400 hover:bg-yellow-300 text-slate-950 shadow-sm'
                          : 'bg-white/[0.08] hover:bg-white/[0.14] text-white border border-white/[0.08]'
                      }`}
                    >
                      {pkg.cta}
                    </Link>

                    <a
                      href={pkgWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full text-center text-[11px] font-medium text-slate-400 hover:text-emerald-400 transition-colors flex items-center justify-center gap-1.5 pt-1.5 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>أو استفسر عبر واتساب</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Apple-Style Minimal Reassurance Pillars */}
          <div className="border-t border-white/[0.08] pt-10 pb-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
              <div>
                <span className="text-xs font-bold text-white block mb-1">بدون عقود ملزمة</span>
                <span className="text-[11px] text-slate-400">إمكانية الترقية أو الإلغاء في أي وقت</span>
              </div>
              <div>
                <span className="text-xs font-bold text-white block mb-1">انطلاق خلال 48 ساعة</span>
                <span className="text-[11px] text-slate-400">بدء التنفيذ فور اعتماد خطة العمل</span>
              </div>
              <div>
                <span className="text-xs font-bold text-white block mb-1">تقارير أداء دورية</span>
                <span className="text-[11px] text-slate-400">متابعة دقيقة ومستمرة للنتائج والوصول</span>
              </div>
              <div>
                <span className="text-xs font-bold text-white block mb-1">محتوى أصلي 100%</span>
                <span className="text-[11px] text-slate-400">تصاميم وهوية حصرية تناسب مشروعك</span>
              </div>
            </div>

            {/* Quiet Enterprise Callout */}
            <div className="text-center mt-10">
              <p className="text-xs text-slate-400">
                هل تحتاج إلى خطة مخصصة لشركتك أو فروعك المتعددة؟{' '}
                <Link
                  to="/contact?service=custom-package"
                  className="text-yellow-400 hover:text-yellow-300 font-semibold underline underline-offset-4 mr-1 transition-colors"
                >
                  تواصل معنا لتصميم باقة خاصة
                </Link>
              </p>
            </div>
          </div>

        </div>
      </section>


      {/* ========================================================================= */}
      {/* 3. CORE ARCHITECTURE & SECURITY EXCELLENCE PILLARS                        */}
      {/* ========================================================================= */}
      <section className="py-20 bg-[#0e0e0e] border-b border-white/10 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono font-bold text-[#fbd700] tracking-wider uppercase mb-2 block">
              ENGINEERING & SECURITY STANDARDS
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-4">
              معايير هندسية وأمنية بمعايير عالمية
            </h2>
            <p className="text-white/60 text-sm font-medium leading-relaxed">
              نلتزم بأعلى البروتوكولات البرمجية والأمنية لنضمن لك برمجيات آمنة وقابلة للتوسع دون انقطاع.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 text-right">
            <div className="bg-[#141414] p-6 rounded-2xl border border-white/10 hover:border-[#fbd700]/40 transition-all">
              <div className="w-10 h-10 rounded-lg bg-[#fbd700]/10 text-[#fbd700] flex items-center justify-center mb-4">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">سرعة وكفاءة فائقة</h3>
              <p className="text-white/60 text-xs leading-relaxed">
                تحسين أداء الواجهات وسيرفرات الـ API بزمن استجابة أقل من 50 مللي ثانية مع تقنيات Edge Caching.
              </p>
            </div>

            <div className="bg-[#141414] p-6 rounded-2xl border border-white/10 hover:border-[#fbd700]/40 transition-all">
              <div className="w-10 h-10 rounded-lg bg-[#fbd700]/10 text-[#fbd700] flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">أمان سيبراني Zero Trust</h3>
              <p className="text-white/60 text-xs leading-relaxed">
                حماية كاملة من هجمات XSS و SQLi و CSRF مع تشفير متقدم للبيانات وقواعد وصول مقيدة.
              </p>
            </div>

            <div className="bg-[#141414] p-6 rounded-2xl border border-white/10 hover:border-[#fbd700]/40 transition-all">
              <div className="w-10 h-10 rounded-lg bg-[#fbd700]/10 text-[#fbd700] flex items-center justify-center mb-4">
                <Database className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">قواعد بيانات مهيأة للتوسع</h3>
              <p className="text-white/60 text-xs leading-relaxed">
                تصميم وتأمين قواعد البيانات لتحمّل ملايين المعاملات اللحظية مع نسخ احتياطي آلي مستمر.
              </p>
            </div>

            <div className="bg-[#141414] p-6 rounded-2xl border border-white/10 hover:border-[#fbd700]/40 transition-all">
              <div className="w-10 h-10 rounded-lg bg-[#fbd700]/10 text-[#fbd700] flex items-center justify-center mb-4">
                <Rocket className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">نشر مستمر مؤتمت CI/CD</h3>
              <p className="text-white/60 text-xs leading-relaxed">
                بيئات اختبار ونشر آمنة تضمن استقرار النظام وعدم توقف الخدمة أثناء التحديثات والتوسعات.
              </p>
            </div>
          </div>

        </div>
      </section>

            {/* ========================================================================= */}
      {/* 5. INTEGRATED MARKETING BENTO GRID (Screenshots 7, 8) */}
      {/* ========================================================================= */}
      <section className="py-24 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col items-center text-center mb-16 space-y-3">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-yellow-400/30 bg-yellow-400/10 text-yellow-400 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>الخدمات التسويقية المتكاملة</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white">
              تسويق يبني علامتك.. <span className="text-yellow-400">ويحقق مبيعات ونمواً حقيقياً</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-400 max-w-2xl">
              نجمع بين الفن والإبداع البصري وبين الأرقام والبيانات لنقدم حلولاً تسويقية متكاملة تحقق أهدافك وتتفوق على منافسيك.
            </p>
          </div>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Bento Card 1: Social Media & Growth (2 cols wide) */}
            <div className="md:col-span-2 bg-[#111420] border border-slate-800 rounded-3xl p-8 relative overflow-hidden flex flex-col justify-between group">
              <div className="absolute top-0 right-0 w-64 h-64 bg-yellow-400/5 rounded-full blur-3xl pointer-events-none" />
              <div className="space-y-4 relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400">
                  <Smartphone className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-black text-white">إدارة السوشيال ميديا وصناعة المحتوى التفاعلي</h3>
                <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                  نتولى إدارة حساباتك بشكل كامل: كتابة نصوص بيعية، جدولة المنشورات في أوقات الذروة، الرد الاحترافي على العملاء، وصناعة محتوى فيروسي ينقل علامتك لجمهور واسع.
                </p>
              </div>

              {/* Visual Stats Graph */}
              <div className="grid grid-cols-3 gap-3 pt-8 mt-6 border-t border-slate-800/80">
                <div className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800 text-center">
                  <div className="text-lg font-black text-yellow-400 font-mono">+240%</div>
                  <div className="text-[10px] text-slate-400">زيادة المتابعين</div>
                </div>
                <div className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800 text-center">
                  <div className="text-lg font-black text-emerald-400 font-mono">1.2M+</div>
                  <div className="text-[10px] text-slate-400">مشاهدات الريلز</div>
                </div>
                <div className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800 text-center">
                  <div className="text-lg font-black text-white font-mono">4.8★</div>
                  <div className="text-[10px] text-slate-400">تقييم العملاء</div>
                </div>
              </div>
            </div>

            {/* Bento Card 2: Branding & Identity (1 col) */}
            <div className="bg-[#111420] border border-slate-800 rounded-3xl p-8 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400">
                  <Palette className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-black text-white">الهوية البصرية والتصميم الإبداعي</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  نصمم هويات تجارية فاخرة تشمل الشعار، الألوان، الخطوط، نماذج المطبوعات، ودليل الهوية الكامل (Brand Guidelines).
                </p>
              </div>
              <div className="pt-6">
                <Link to="/shop?category=branding" className="text-xs font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1.5">
                  <span>استكشف تصاميم الهوية</span>
                  <ArrowLeft className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Bento Card 3: Video Production & Reels (1 col) */}
            <div className="bg-[#111420] border border-slate-800 rounded-3xl p-8 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400">
                  <Video className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-black text-white">الإنتاج وصناعة الريلز والموشن</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  مونتاج احترافي سريع الإيقاع، مؤثرات بصرية وصوتية، وتحريك موشن جرافيك 2D/3D يحبس الأنفاس ويحقق أعلى معدلات حفظ ومشاركة.
                </p>
              </div>
              <div className="pt-6">
                <Link to="/shop?category=video" className="text-xs font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1.5">
                  <span>باقات المونتاج والريلز</span>
                  <ArrowLeft className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Bento Card 4: Paid Ads (2 cols wide) */}
            <div className="md:col-span-2 bg-[#111420] border border-slate-800 rounded-3xl p-8 flex flex-col justify-between group">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-black text-white">الحملات الإعلانية الممولة (Paid Advertising)</h3>
                <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                  نطلق وندير حملاتك الإعلانية على ميتا (انستغرام وفيسبوك)، تيك توك، وسناب شات مع استهداف دقيق للعميل المهتم، وتتبع دقيق للـ ROAS والتحويلات المباشرة.
                </p>
              </div>
              <div className="pt-6 flex items-center justify-between">
                <span className="text-xs font-mono text-emerald-400 font-bold">عائد استثمار استثنائي (ROI Focused)</span>
                <Link to="/contact" className="text-xs font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1.5">
                  <span>اطلب حملتك الإعلانية</span>
                  <ArrowLeft className="w-3 h-3" />
                </Link>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* 3. FEATURED COURSES & SOLUTIONS SECTION */}
      {(isCoursesLoading || displayCourses.length > 0) && (
        <section className="py-20 md:py-28 bg-[#0e0e0e] border-b border-[#222222] relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            
            <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-8 gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#181818] text-[#fbd700] border border-[#fbd700]/30 text-xs font-bold mb-3 shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#fbd700] fill-[#fbd700]" />
                  <span>البرامج والحلول التقنية والتدريبية</span>
                </div>
                <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                  أحدث المسارات والحلول التدريبية
                </h2>
              </div>
              
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-300 bg-[#161616] px-3.5 py-1.5 rounded-full border border-[#2a2a2a]">
                  المتوفر: {coursePagination.totalItems}
                </span>
                <Link 
                  to="/courses" 
                  className="text-sm font-bold text-[#fbd700] hover:text-white transition-colors flex items-center gap-2 group"
                >
                  <span>جميع المسارات</span>
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>

            {/* REAL SERVER-PAGINATED COURSES GRID */}
            {isCoursesLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-[#141414] rounded-[24px] overflow-hidden border border-[#262626] h-[380px] animate-pulse p-4 flex flex-col justify-between">
                    <div className="w-full h-48 bg-[#202020] rounded-2xl" />
                    <div className="space-y-3">
                      <div className="h-4 bg-[#202020] rounded w-1/3" />
                      <div className="h-5 bg-[#202020] rounded w-3/4" />
                      <div className="h-4 bg-[#202020] rounded w-full" />
                    </div>
                    <div className="h-10 bg-[#202020] rounded-full w-full" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {displayCourses.map((course) => (
                  <CourseCard key={course.id} course={{ ...course, isFeatured: true }} />
                ))}
              </div>
            )}

            {/* SERVER-SIDE COURSE PAGINATION CONTROLS */}
            {coursePagination.totalPages > 1 && (
              <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[#222222]">
                <span className="text-xs font-bold text-slate-400">
                  صفحة {coursePagination.currentPage} من {coursePagination.totalPages} (إجمالي {coursePagination.totalItems})
                </span>

                <div className="flex items-center gap-2">
                  <button
                    disabled={!coursePagination.hasPrevPage}
                    onClick={() => updateCoursePage(coursePagination.currentPage - 1)}
                    className="px-4 py-2 bg-[#161616] border border-[#2a2a2a] rounded-xl text-xs font-bold text-white hover:bg-[#202020] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>السابق</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: coursePagination.totalPages }, (_, i) => i + 1).map(p => (
                      <button
                        key={p}
                        onClick={() => updateCoursePage(p)}
                        className={`w-8 h-8 rounded-xl text-xs font-bold transition-all ${
                          p === coursePagination.currentPage
                            ? 'bg-[#fbd700] text-black shadow-md'
                            : 'bg-[#161616] text-slate-300 hover:bg-[#222222] border border-[#2a2a2a]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <button
                    disabled={!coursePagination.hasNextPage}
                    onClick={() => updateCoursePage(coursePagination.currentPage + 1)}
                    className="px-4 py-2 bg-[#161616] border border-[#2a2a2a] rounded-xl text-xs font-bold text-white hover:bg-[#202020] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

          </div>
        </section>
      )}

      {/* 4. DIGITAL STORE & PRODUCTS SECTION */}
      {(isProductsLoading || displayProducts.length > 0) && (
        <section className="py-20 md:py-28 bg-[#121212] border-b border-[#222222] relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            
            <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-10 gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#181818] border border-[#fbd700]/30 text-[#fbd700] text-xs font-bold mb-3 shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#fbd700] fill-[#fbd700]" />
                  <span>المتجر والأنظمة الرقمية</span>
                </div>
                <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-2">
                  الأنظمة والحلول الرقمية الجاهزة
                </h2>
                <p className="text-slate-400 text-sm font-medium leading-relaxed">
                  قوالب برمجية، أدوات تسويق، ومستلزمات تقنية مختارة لتسريع انطلاق مشروعك.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-bold text-slate-300 bg-[#181818] px-3.5 py-1.5 rounded-full border border-[#2a2a2a]">
                  العناصر: {productPagination.totalItems}
                </span>
                <Link 
                  to="/shop" 
                  className="text-sm font-bold text-[#fbd700] hover:text-white transition-colors flex items-center gap-2 group"
                >
                  <span>تصفح المتجر بالكامل</span>
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>

            {/* REAL SERVER-PAGINATED PRODUCTS GRID */}
            {isProductsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div key={i} className="bg-[#141414] rounded-[24px] p-4 border border-[#262626] h-[340px] animate-pulse flex flex-col justify-between">
                    <div className="w-full h-44 bg-[#202020] rounded-2xl" />
                    <div className="space-y-2">
                      <div className="h-4 bg-[#202020] rounded w-1/3" />
                      <div className="h-5 bg-[#202020] rounded w-2/3" />
                    </div>
                    <div className="h-10 bg-[#202020] rounded-full w-full" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                {displayProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}

            {/* SERVER-SIDE PRODUCT PAGINATION CONTROLS */}
            {productPagination.totalPages > 1 && (
              <div className="mb-12 flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-[#161616] rounded-2xl border border-[#262626]">
                <span className="text-xs font-bold text-slate-400">
                  صفحة {productPagination.currentPage} من {productPagination.totalPages} (إجمالي {productPagination.totalItems})
                </span>

                <div className="flex items-center gap-2">
                  <button
                    disabled={!productPagination.hasPrevPage}
                    onClick={() => updateProductPage(productPagination.currentPage - 1)}
                    className="px-4 py-2 bg-[#1f1f1f] border border-[#2e2e2e] rounded-xl text-xs font-bold text-white hover:bg-[#282828] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>السابق</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: productPagination.totalPages }, (_, i) => i + 1).map(p => (
                      <button
                        key={p}
                        onClick={() => updateProductPage(p)}
                        className={`w-8 h-8 rounded-xl text-xs font-bold transition-all ${
                          p === productPagination.currentPage
                            ? 'bg-[#fbd700] text-black shadow-md'
                            : 'bg-[#1f1f1f] text-slate-300 hover:bg-[#282828] border border-[#2e2e2e]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <button
                    disabled={!productPagination.hasNextPage}
                    onClick={() => updateProductPage(productPagination.currentPage + 1)}
                    className="px-4 py-2 bg-[#1f1f1f] border border-[#2e2e2e] rounded-xl text-xs font-bold text-white hover:bg-[#282828] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                  >
                    <span>التالي</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Prominent Shop CTA */}
            <div className="text-center">
              <Link 
                to="/shop" 
                className="inline-flex items-center gap-3 px-10 py-4 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-sm rounded-xl transition-all duration-300 shadow-[0_0_25px_rgba(251,215,0,0.25)] hover:shadow-[0_0_35px_rgba(251,215,0,0.4)] transform hover:-translate-y-0.5"
              >
                <span>تصفح المتجر والأنظمة الرقمية</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* 6. INTERACTIVE PROJECT ESTIMATOR & CONSULTATION SELECTOR                   */}
      {/* ========================================================================= */}
      <section className="py-20 md:py-28 bg-[#111111] border-b border-white/10 relative overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          <div className="bg-[#181818] rounded-3xl p-8 md:p-12 border border-white/15 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#fbd700]/10 rounded-full blur-3xl pointer-events-none" />

            <div className="text-right mb-8">
              <span className="text-xs font-mono font-bold text-[#fbd700] tracking-wider uppercase mb-2 block">
                PROJECT SCOPE ESTIMATOR
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">
                حدد متطلبات مشروعك واحصل على خطة عمل سريعة
              </h2>
              <p className="text-white/60 text-xs sm:text-sm">
                اختر نوع الخدمة لتحديد النموذج الأنسب لميزانيتك والجدول الزمني لتنفيذه.
              </p>
            </div>

            <div className="space-y-6">
              {/* Step 1: Service Type */}
              <div>
                <label className="block text-xs font-bold text-white/80 mb-3">1. نوع الخدمة المطلوبة:</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => setEstimatorService('software')}
                    className={`p-4 rounded-xl border text-right transition-all flex items-center justify-between ${
                      estimatorService === 'software'
                        ? 'bg-[#141414] border-[#fbd700] text-white shadow-md'
                        : 'bg-[#141414]/50 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-white mb-1">تطوير برمجيات وأنظمة</div>
                      <div className="text-[11px] text-white/50">تطبيقات ويب، موبايل، وسحابة</div>
                    </div>
                    <Code2 className={`w-5 h-5 ${estimatorService === 'software' ? 'text-[#fbd700]' : 'text-white/30'}`} />
                  </button>

                  <button
                    onClick={() => setEstimatorService('marketing')}
                    className={`p-4 rounded-xl border text-right transition-all flex items-center justify-between ${
                      estimatorService === 'marketing'
                        ? 'bg-[#141414] border-[#fbd700] text-white shadow-md'
                        : 'bg-[#141414]/50 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-white mb-1">تسويق رقمي وحملات</div>
                      <div className="text-[11px] text-white/50">إعلانات Meta، Google، و SEO</div>
                    </div>
                    <TrendingUp className={`w-5 h-5 ${estimatorService === 'marketing' ? 'text-[#fbd700]' : 'text-white/30'}`} />
                  </button>

                  <button
                    onClick={() => setEstimatorService('hybrid')}
                    className={`p-4 rounded-xl border text-right transition-all flex items-center justify-between ${
                      estimatorService === 'hybrid'
                        ? 'bg-[#141414] border-[#fbd700] text-white shadow-md'
                        : 'bg-[#141414]/50 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-white mb-1">حل متكامل (برمجة + تسويق)</div>
                      <div className="text-[11px] text-white/50">بناء النظام وإطلاق الحملات معاً</div>
                    </div>
                    <Rocket className={`w-5 h-5 ${estimatorService === 'hybrid' ? 'text-[#fbd700]' : 'text-white/30'}`} />
                  </button>
                </div>
              </div>

              {/* Step 2: Platform / Objective */}
              <div>
                <label className="block text-xs font-bold text-white/80 mb-3">2. المنصة أو الهدف الرئيسي:</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { id: 'web', label: 'موقع ويب / منصة SaaS', icon: Globe },
                    { id: 'mobile', label: 'تطبيق هاتف (iOS / Android)', icon: Smartphone },
                    { id: 'cloud', label: 'بنية سحابية / أمن سيبراني', icon: Server },
                    { id: 'campaign', label: 'حملة نمو إعلانية ومبيعات', icon: Target },
                  ].map(p => {
                    const PIcon = p.icon;
                    return (
                      <button
                        key={p.id}
                        onClick={() => setEstimatorPlatform(p.id as any)}
                        className={`p-3 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 ${
                          estimatorPlatform === p.id
                            ? 'bg-[#fbd700] text-black border-[#fbd700]'
                            : 'bg-[#141414] text-white/70 border-white/10 hover:text-white'
                        }`}
                      >
                        <PIcon className="w-4 h-4" />
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Action & Quick Contact Output */}
              <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-right">
                  <span className="text-xs text-white/50 block">خطة التنفيذ المقترحة:</span>
                  <span className="text-sm font-bold text-[#fbd700]">
                    جلسة تخطيط تقني واستراتيجي مجانية مع مهندسي AZAI
                  </span>
                </div>

                <Link
                  to={`/contact?service=${estimatorService}&platform=${estimatorPlatform}`}
                  className="w-full sm:w-auto px-8 py-3.5 bg-[#fbd700] hover:bg-[#ffe033] text-black font-extrabold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4 text-black" />
                  <span>تأكيد الطلب وبدء الاستشارة</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>

            </div>

          </div>

        </div>
      </section>

      {/* 5. ABOUT AZAI COMPANY & IMPACT METRICS */}
      <section className="py-20 md:py-28 bg-[#0e0e0e] border-b border-[#222222] relative">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#141414] rounded-[32px] p-8 md:p-14 border border-[#262626] grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative overflow-hidden shadow-2xl">
            
            <div className="absolute -top-20 -left-20 w-72 h-72 bg-[#fbd700]/10 rounded-full blur-3xl pointer-events-none" />

            <div className="lg:col-span-5 relative">
              <div className="relative aspect-[4/5] rounded-[28px] overflow-hidden border border-[#333333] shadow-2xl">
                <img 
                  src={aboutAzaiImage} 
                  alt={settings?.siteName ? `فريق عمل ${settings.siteName}` : 'فريق عمل شركة AZAI'} 
                  loading="lazy"
                  decoding="async"
                  width={720}
                  height={965}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-4 right-4 left-4 p-3 bg-black/80 backdrop-blur-md rounded-xl border border-white/10 text-right">
                  <span className="text-xs font-black text-[#fbd700]">AZAI Company</span>
                  <p className="text-[11px] text-slate-300">Software & Marketing Transformation</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center text-right">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fbd700]/10 text-[#fbd700] text-xs font-black mb-3 w-fit border border-[#fbd700]/20">
                <Zap className="w-3.5 h-3.5 text-[#fbd700]" />
                <span>عن شركة AZAI</span>
              </div>
              
              <h2 className="text-2xl sm:text-3xl font-black text-white mb-4">
                شريكك الاستراتيجي في الحلول التقنية والتسويقية
              </h2>
              
              <div className="space-y-4 text-slate-300 font-normal text-sm leading-relaxed mb-8">
                <p>
                  تأسست <strong className="text-white font-bold">AZAI</strong> لتقديم حلول شاملة تلبي تطلعات الشركات ورواد الأعمال في العصر الرقمي. نجمع بين الخبرة الهندسية المعمقة لتطوير البرمجيات والأنظمة وبين المهارات التسويقية المتطورة لضمان وصول خدماتك للجمهور المستهدف وتحقيق أعلى معدلات العائد.
                </p>
                <p>
                  نعمل وفق معايير عالمية في الأمان البرمجي، سرعة التنفيذ، وشفافية الأداء والنتائج لمساعدتك في قيادة مجالك بثقة تامة.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-[#262626] text-center">
                <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#2a2a2a]">
                  <span className="block text-2xl font-black text-[#fbd700] font-mono">+120</span>
                  <span className="text-[11px] text-slate-400 font-bold">مشروع برمجي منجز</span>
                </div>
                <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#2a2a2a]">
                  <span className="block text-2xl font-black text-[#fbd700] font-mono">99.9%</span>
                  <span className="text-[11px] text-slate-400 font-bold">استقرار وحماية</span>
                </div>
                <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#2a2a2a]">
                  <span className="block text-2xl font-black text-[#fbd700] font-mono">3.8X</span>
                  <span className="text-[11px] text-slate-400 font-bold">متوسط نمو الإعلانات</span>
                </div>
              </div>

            </div>

          </div>
        </div>
      </section>

      {/* 6. CERTIFICATE & ACCREDITATION VERIFICATION */}
      <section className="py-16 bg-[#121212] border-b border-[#222222] relative overflow-hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="bg-[#161616] rounded-3xl p-8 border border-[#2a2a2a] shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 text-right">
            <div>
              <h3 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
                <Award className="w-5 h-5 text-[#fbd700]" />
                <span>فحص الشهادات والاعتمادات الرسمية</span>
              </h3>
              <p className="text-xs text-slate-400">أدخل رمز الشهادة أو الاعتماد الصادر من AZAI للتحقق الفوري من صحته</p>
            </div>

            <form onSubmit={handleVerifyCertificate} className="flex gap-2 w-full md:w-auto">
              <input 
                type="text" 
                placeholder="رمز الشهادة (مثال: AZAI-2026-DEV)" 
                value={certCodeInput}
                onChange={(e) => setCertCodeInput(e.target.value)}
                className="bg-[#1f1f1f] border border-[#333333] rounded-xl px-5 py-3 text-xs font-bold text-white focus:outline-none focus:border-[#fbd700] min-w-[220px]"
              />
              <button 
                type="submit" 
                className="px-6 py-3 bg-[#fbd700] text-black font-black text-xs rounded-xl hover:bg-[#e5c400] transition-colors shrink-0 shadow-md cursor-pointer"
              >
                فحص
              </button>
            </form>
          </div>
        </div>
      </section>

    </div>
  );
};
