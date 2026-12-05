import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { UserRole } from '@shared/types';
import { useStore } from '@client/context/StoreContext';
import { 
  ShoppingBag, 
  User, 
  Award, 
  Home, 
  LogOut, 
  Lightbulb, 
  Menu, 
  X, 
  ChevronRight, 
  ChevronLeft, 
  Copy, 
  Check, 
  Sparkles, 
  ShieldAlert, 
  Coins, 
  ArrowLeft,
  Crown,
  Mail,
  GraduationCap,
  CalendarDays
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { authService } from '@client/services/authService';
import { Portal } from '@client/components/Portal';

export const ClientLayout: React.FC = () => {
  const { user, logout, guestPasswordFlash, setGuestPasswordFlash } = useAuth();
  const { settings } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [greeting, setGreeting] = useState('مرحباً بك');
  const [hoveredItem, setHoveredItem] = useState<{ label: string; rect: DOMRect } | null>(null);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verificationFeedback, setVerificationFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleResendVerification = async () => {
    if (!user?.email || isResendingVerification || resendCooldown > 0) return;
    setIsResendingVerification(true);
    setVerificationFeedback(null);
    try {
      const res = await authService.resendVerification(user.email);
      setVerificationFeedback(res.message || 'تم إرسال رابط التفعيل إلى بريدك الإلكتروني.');
      setResendCooldown(60);
    } catch (err: any) {
      setVerificationFeedback(err.message || 'تعذر إرسال الرابط، حاول لاحقاً.');
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleCloseGuestModal = () => {
    setGuestPasswordFlash(null);
  };

  const handleCopyGuestPassword = () => {
    if (guestPasswordFlash) {
      navigator.clipboard.writeText(guestPasswordFlash);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Strict RBAC Redirection: Staff roles must NEVER enter or render ClientLayout
  useEffect(() => {
    if (!user) return;
    if (user.role === UserRole.VIDEO_EDITOR) {
      navigate('/editor/dashboard', { replace: true });
    } else if (user.role === UserRole.DESIGNER) {
      navigate('/designer/dashboard', { replace: true });
    } else if (user.role === UserRole.CONTENT_WRITER) {
      navigate('/writer/dashboard', { replace: true });
    } else if (user.role === UserRole.ADS_SPECIALIST) {
      navigate('/ads/dashboard', { replace: true });
    } else if (user.role === UserRole.SUPER_ADMIN || user.role === UserRole.ADMIN) {
      navigate('/admin', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 5) {
      setGreeting('طاب مساؤك وسهرتك');
    } else if (hour < 12) {
      setGreeting('صباح الخير والمسرات');
    } else if (hour < 17) {
      setGreeting('أهلاً بك، طاب يومك');
    } else {
      setGreeting('مساء الخير والأنوار');
    }
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const handleCopyId = () => {
    if (user?.id) {
      navigator.clipboard.writeText(user.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const currentPath = location.pathname;
  const isAdmin = user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.ADMIN;

  // Navigation Items
  const navItems = [
    {
      label: 'جدول النشر والباقة',
      path: '/dashboard/schedule',
      icon: CalendarDays,
      match: 'schedule'
    },
    {
      label: 'الطلبات',
      path: '/dashboard/orders',
      icon: ShoppingBag,
      match: 'orders'
    },
    {
      label: 'الدورات',
      path: '/dashboard/courses',
      icon: GraduationCap,
      match: 'courses'
    },
    {
      label: 'الشهادات',
      path: '/dashboard/certificates',
      icon: Award,
      match: 'certificates'
    },
    {
      label: 'الملف الشخصي',
      path: '/dashboard/account',
      icon: User,
      match: 'account'
    }
  ];

  return (
    <div className="flex flex-col md:flex-row min-h-screen md:h-screen w-full overflow-x-hidden md:overflow-hidden bg-[#0a0a0a] text-slate-100 font-sans antialiased selection:bg-[#fbd700] selection:text-black" dir="rtl">
      
      {/* Ambient background glow effects */}
      <div className="fixed top-0 right-1/4 w-[400px] h-[400px] bg-[#fbd700]/5 rounded-full blur-[140px] pointer-events-none z-0" />
      <div className="fixed bottom-0 left-1/4 w-[350px] h-[350px] bg-[#fbd700]/5 rounded-full blur-[120px] pointer-events-none z-0" />

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 bg-black/80 z-40 backdrop-blur-md" 
            onClick={() => setIsMobileMenuOpen(false)} 
          />
        )}
      </AnimatePresence>

      {/* Sidebar - Responsive drawer on mobile, collapsible rail/sidebar on desktop */}
      <aside 
        className={`fixed md:sticky right-0 top-0 h-[100dvh] md:h-screen w-[min(86vw,288px)] ${
          isSidebarCollapsed ? 'md:w-[88px]' : 'md:w-64 lg:w-72'
        } bg-[#111111] shadow-2xl border-l border-neutral-800 text-neutral-300 flex-col z-50 transform ${
          isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
        } transition-[transform,width] duration-300 flex shrink-0 overflow-x-hidden`}
      >
        {/* Unified Top Profile Container in Sidebar */}
        <div className={`p-5 md:p-6 border-b border-neutral-800/80 bg-gradient-to-b from-[#161616] to-transparent shrink-0 relative flex flex-col items-start ${
          isSidebarCollapsed ? 'md:items-center md:justify-center' : ''
        }`}>
          {/* Mobile Close Button */}
          <button 
            type="button" 
            onClick={() => setIsMobileMenuOpen(false)} 
            className="md:hidden absolute top-4 left-4 p-2 text-neutral-400 hover:text-white bg-neutral-900 border border-neutral-700 rounded-lg transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className={`flex items-center gap-3.5 min-w-0 w-full justify-start ${isSidebarCollapsed ? 'md:justify-center' : ''} mt-1 md:mt-0`}>
            {/* Animated Glow Wrapper around Avatar */}
            <div className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm text-[#fbd700] bg-[#0e0e0e] border border-[#fbd700]/30 shrink-0 overflow-hidden shadow-sm">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <span className="font-mono text-[#fbd700]">{user?.name?.charAt(0) || 'U'}</span>
              )}
            </div>
            
            <div className={`min-w-0 ${isSidebarCollapsed ? 'md:hidden' : ''}`}>
              <h2 className="text-sm font-black text-white truncate leading-tight select-all">{user?.name}</h2>
              <span className="inline-flex items-center gap-1.5 mt-1 text-[10px] text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"></span>
                <span>متصل الآن</span>
              </span>
            </div>
          </div>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto scrollbar-none">
          <p className={`text-[10px] text-neutral-500 font-black tracking-wider px-3 mb-2.5 uppercase font-sans ${isSidebarCollapsed ? 'md:hidden' : ''}`}>لوحة تحكم العميل</p>
          
          {navItems.map((item, idx) => {
            const isActive = currentPath.includes(item.match);
            const IconComponent = item.icon;
            return (
              <button 
                key={idx}
                type="button"
                onClick={() => { navigate(item.path); setIsMobileMenuOpen(false); setHoveredItem(null); }}
                className={`w-full flex items-center p-3 rounded-xl transition-all duration-300 relative group hover:z-30 select-none justify-start ${
                  isSidebarCollapsed ? 'md:justify-center' : ''
                } ${
                  isActive 
                    ? 'text-[#fbd700] bg-[#fbd700]/10 border border-[#fbd700]/30 font-black shadow-xs' 
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60 border border-transparent'
                }`}
                onMouseEnter={(e) => {
                  if (isSidebarCollapsed) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoveredItem({ label: item.label, rect });
                  }
                }}
                onMouseLeave={() => setHoveredItem(null)}
              >
                {/* Active subtle Right Bar */}
                {isActive && (
                  <motion.div 
                    layoutId="sidebar-bar-indicator"
                    className="absolute right-0 top-2 bottom-2 w-1.5 bg-[#fbd700] rounded-l-full shadow-[0_0_8px_#fbd700]"
                    transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                  />
                )}

                <IconComponent className={`w-5 h-5 shrink-0 transition-transform duration-300 group-hover:scale-105 ml-3 ${
                  isSidebarCollapsed ? 'md:ml-0' : ''
                } ${isActive ? 'text-[#fbd700]' : 'text-neutral-500 group-hover:text-neutral-300'}`} />
                
                <span className={`text-xs sm:text-sm font-bold tracking-tight ${isSidebarCollapsed ? 'md:hidden' : ''}`}>{item.label}</span>
              </button>
            );
          })}

          <div className="h-px bg-neutral-800 my-6"></div>

          <p className={`text-[10px] text-neutral-500 font-black tracking-wider px-3 mb-2.5 uppercase font-sans ${isSidebarCollapsed ? 'md:hidden' : ''}`}>الإعدادات والتنقل</p>

          {/* Return to store item */}
          <Link 
            to="/" 
            onClick={() => setIsMobileMenuOpen(false)}
            className={`w-full flex items-center p-3 rounded-xl transition-all duration-300 relative group font-bold justify-start ${
              isSidebarCollapsed ? 'md:justify-center' : ''
            } text-neutral-300 hover:text-white hover:bg-neutral-800/60 border border-transparent`}
            onMouseEnter={(e) => {
              if (isSidebarCollapsed) {
                const rect = e.currentTarget.getBoundingClientRect();
                setHoveredItem({ label: 'العودة للمتجر واكتشاف المنتجات', rect });
              }
            }}
            onMouseLeave={() => setHoveredItem(null)}
          >
            <Home className={`w-5 h-5 shrink-0 ml-3 ${isSidebarCollapsed ? 'md:ml-0' : ''} text-[#fbd700]`} />
            <span className={`text-xs sm:text-sm ${isSidebarCollapsed ? 'md:hidden' : ''}`}>العودة للمتجر</span>
          </Link>

          {/* Logout item */}
          <button 
            type="button"
            onClick={() => {
              setHoveredItem(null);
              handleLogout();
            }} 
            className={`w-full flex items-center p-3 rounded-xl transition-all duration-300 relative group font-bold justify-start ${
              isSidebarCollapsed ? 'md:justify-center' : ''
            } text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 border border-transparent cursor-pointer`}
            onMouseEnter={(e) => {
              if (isSidebarCollapsed) {
                const rect = e.currentTarget.getBoundingClientRect();
                setHoveredItem({ label: 'تسجيل مغادرة وتأمين الحساب', rect });
              }
            }}
            onMouseLeave={() => setHoveredItem(null)}
          >
            <LogOut className={`w-5 h-5 shrink-0 ml-3 ${isSidebarCollapsed ? 'md:ml-0' : ''} text-rose-400`} />
            <span className={`text-xs sm:text-sm ${isSidebarCollapsed ? 'md:hidden' : ''}`}>تسجيل الخروج</span>
          </button>
        </nav>

        {/* Desktop Sidebar Collapse Toggle Switcher */}
        <div className="hidden md:flex p-4 border-t border-neutral-800 items-center justify-center bg-[#141414] shrink-0">
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="flex items-center justify-center p-2.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/80 rounded-xl text-neutral-400 hover:text-white transition-all cursor-pointer w-full"
            title={isSidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
          >
            {isSidebarCollapsed ? (
              <ChevronLeft className="w-4 h-4" />
            ) : (
              <div className="flex items-center gap-2 justify-center text-xs font-extrabold select-none">
                <ChevronRight className="w-4 h-4" />
                <span>تصغير مساحة الواجهة</span>
              </div>
            )}
          </button>
        </div>
      </aside> 

      {/* Main Page Area Container */}
      <div className="client-main-scroll flex-1 min-w-0 flex flex-col z-10 relative md:h-screen md:overflow-y-auto overflow-x-hidden">
         
         {/* Floating/Sticky Luxurious Dark Header */}
         <header className="bg-[#111111] shadow-md border-b border-neutral-800 px-3.5 sm:px-6 lg:px-10 py-3.5 sm:py-5 flex items-center justify-between gap-3 z-10 relative transition-all sticky top-0">
            
            {/* Mobile View Navigation Toggle */}
            <div className="md:hidden flex items-center gap-2.5 min-w-0">
               <button 
                 type="button"
                 onClick={() => setIsMobileMenuOpen(true)} 
                 className="p-2 text-neutral-300 hover:text-white bg-neutral-900 border border-neutral-800 rounded-xl hover:bg-neutral-800 transition-all active:scale-95 shrink-0 cursor-pointer"
               >
                  <Menu className="w-5 h-5" />
               </button>
               
               <Link to="/" className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-[#0e0e0e] border border-[#fbd700]/30 flex items-center justify-center shrink-0">
                    <Sparkles className="w-3.5 h-3.5 text-[#fbd700]" />
                  </div>
                  {settings?.logo ? (
                      <img src={settings.logo} alt={settings.siteName || "Logo"} className="h-6 max-w-[90px] object-contain" />
                  ) : (
                      <h1 className="font-black text-sm tracking-wide text-white truncate">
                          {settings?.siteName || ''}
                      </h1>
                  )}
               </Link>
            </div>

            {/* Desktop Left-to-Right Header contents (Greeting, Welcome phrase) */}
            <div className="hidden md:flex items-center gap-3.5 min-w-0">
               <div className="w-10 h-10 rounded-xl bg-[#0e0e0e] border border-[#fbd700]/40 flex items-center justify-center text-[#fbd700] shadow-[0_0_15px_rgba(251,215,0,0.15)] shrink-0">
                  <Sparkles className="w-5 h-5 text-[#fbd700] animate-pulse" />
               </div>
               <div className="min-w-0">
                  <h3 className="font-black text-white text-sm sm:text-base tracking-tight leading-tight truncate">
                    {greeting}، <span className="text-[#fbd700]">{user?.name?.split(' ')[0] || 'عزيزنا'}</span>
                  </h3>
                  <p className="text-[10px] sm:text-xs text-neutral-400 font-bold mt-0.5 font-sans truncate">نرحب بك في مساحتك الشخصية لمتابعة معاملاتك وتفاصيل العضوية</p>
               </div>
            </div>

            {/* Profile badge, Quick account info */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-left font-sans hidden sm:block">
                <div className="text-[10px] text-neutral-500 font-bold">البريد الإلكتروني المسجل</div>
                <div className="text-xs font-semibold text-neutral-300 mt-0.5 select-all">{user?.email}</div>
              </div>

              <Link to="/dashboard/account" className="w-9 h-9 sm:w-11 sm:h-11 bg-[#0e0e0e] border border-[#fbd700]/40 text-[#fbd700] rounded-full flex items-center justify-center font-black text-sm select-none shadow-[0_0_12px_rgba(251,215,0,0.15)] shrink-0 hover:scale-105 transition-transform duration-300 overflow-hidden cursor-pointer" title="الملف الشخصي">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user?.name?.charAt(0) || 'U'
                )}
              </Link>
            </div>
         </header>

         {/* Content Wrapper Section with dynamic fade up animation on render */}
         <main className="p-3.5 sm:p-6 lg:p-10 flex-1 relative z-10 w-full max-w-7xl mx-auto min-w-0 flex flex-col">
            {user && !user.isEmailVerified && user.role !== UserRole.SUPER_ADMIN && user.role !== UserRole.ADMIN && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 md:p-5 bg-amber-950/30 border border-amber-500/30 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-center gap-3.5">
                   <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-[#fbd700] flex items-center justify-center shrink-0 border border-amber-500/20">
                      <Mail className="w-5 h-5 text-[#fbd700]" />
                   </div>
                   <div>
                      <h4 className="font-extrabold text-xs md:text-sm text-white">بريدك الإلكتروني بحاجة للتأكيد</h4>
                      <p className="text-[11px] md:text-xs text-neutral-300 mt-0.5 font-bold">
                        تأكيد البريد الإلكتروني (<span className="font-mono text-[#fbd700]" dir="ltr">{user.email}</span>) إلزامي للوصول لكافة الخدمات وإدارة الطلبات.
                      </p>
                      {verificationFeedback && (
                        <p className="text-[11px] text-[#fbd700] font-extrabold mt-1 animate-pulse">{verificationFeedback}</p>
                      )}
                   </div>
                </div>
                <button
                   type="button"
                   onClick={handleResendVerification}
                   disabled={isResendingVerification || resendCooldown > 0}
                   className="w-full sm:w-auto px-5 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-xl transition-all shadow-sm border border-transparent cursor-pointer disabled:opacity-50 shrink-0 flex items-center justify-center gap-2"
                >
                   {isResendingVerification ? (
                     <span>جاري الإرسال...</span>
                   ) : resendCooldown > 0 ? (
                     <span>يرجى الانتظار ({resendCooldown}ث)</span>
                   ) : (
                     <>
                       <Mail className="w-3.5 h-3.5 text-black" />
                       <span>إعادة إرسال رابط التفعيل</span>
                     </>
                   )}
                </button>
              </motion.div>
            )}
            <Outlet />
         </main>
      </div>

      {/* Floating Tooltip Portal for Collapsed Sidebar */}
      {hoveredItem && (
        <div 
          style={{
            position: 'fixed',
            top: hoveredItem.rect.top + hoveredItem.rect.height / 2,
            right: window.innerWidth - hoveredItem.rect.right + hoveredItem.rect.width + 12,
            transform: 'translateY(-50%)',
          }}
          className="z-[9999] px-3.5 py-2 bg-[#0e0e0e] text-[#fbd700] text-[10px] font-bold rounded-xl shadow-xl border border-[#fbd700]/30 pointer-events-none whitespace-nowrap animate-in fade-in slide-in-from-left-2 duration-150"
          dir="rtl"
        >
          {hoveredItem.label}
        </div>
      )}

      {/* Guest Auto-Registration Success Modal */}
      <Portal>
        <AnimatePresence>
          {guestPasswordFlash && (
            <div className="fixed inset-0 z-[99995] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/80 backdrop-blur-md" 
                onClick={handleCloseGuestModal}
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative w-full max-w-lg bg-[#141414] overflow-hidden rounded-3xl border border-neutral-800 shadow-2xl flex flex-col"
                dir="rtl"
              >
                <div className="bg-[#0e0e0e] border-b border-neutral-800 p-6 flex flex-col items-center text-center text-white">
                  <div className="w-16 h-16 bg-[#fbd700]/10 border border-[#fbd700]/30 rounded-full flex items-center justify-center mb-4 text-[#fbd700]">
                    <ShieldAlert className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-black text-white mb-2">تم تأمين حسابك بنجاح</h2>
                  <p className="text-neutral-400 text-sm">تم إنشاء حساب تلقائي لتأمين طلبك وتسهيل متابعته.</p>
                </div>
                
                <div className="p-8">
                  <div className="bg-[#0e0e0e] border border-neutral-800 rounded-2xl p-6 mb-6">
                    <p className="text-neutral-300 text-sm mb-3">هذه هي كلمة المرور المؤقتة الخاصة بك. <strong>لن تظهر هذه الرسالة مرة أخرى أبداً.</strong> الرجاء نسخها والاحتفاظ بها مؤقتاً.</p>
                    
                    <div className="flex items-center gap-3">
                      <div className="flex-1 bg-[#161616] border border-neutral-700 rounded-xl p-4 flex items-center justify-center shadow-inner">
                        <span className="font-mono text-xl tracking-widest text-[#fbd700] font-black select-all">{guestPasswordFlash}</span>
                      </div>
                      <button 
                        onClick={handleCopyGuestPassword} 
                        className="h-[60px] px-5 bg-[#fbd700] hover:bg-[#e5c400] text-black rounded-xl border border-transparent transition-all flex items-center justify-center min-w-[60px] cursor-pointer"
                        title="نسخ كلمة المرور"
                      >
                        {copied ? <Check className="w-6 h-6 text-emerald-950 font-black" /> : <Copy className="w-6 h-6" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 mt-8">
                    <button 
                      onClick={() => {
                        handleCloseGuestModal();
                        navigate('/dashboard/account');
                      }}
                      className="w-full py-4 rounded-xl bg-[#fbd700] hover:bg-[#e5c400] text-black font-black flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
                    >
                      <span>الذهاب لإعدادات الحساب لتغييرها الآن</span>
                      <ArrowLeft className="w-5 h-5 pointer-events-none text-black" />
                    </button>
                    <button 
                      onClick={handleCloseGuestModal}
                      className="w-full py-3 rounded-xl bg-transparent hover:bg-neutral-800 text-neutral-400 hover:text-white font-bold transition-all text-sm cursor-pointer"
                    >
                      لقد قمت بنسخها، ذكرني لاحقاً
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>
    </div>
  );
};
