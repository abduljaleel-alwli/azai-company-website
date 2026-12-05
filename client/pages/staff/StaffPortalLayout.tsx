import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { UserRole } from '@shared/types';
import {
  Users,
  Palette,
  FileText,
  Megaphone,
  CalendarDays,
  CheckCircle2,
  LogOut,
  Home,
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  ShieldCheck,
  Clapperboard,
  SendHorizontal,
  ClipboardCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@client/lib/utils';
import { SeoHead } from '@client/components/SeoHead';

interface StaffPortalLayoutProps {
  requiredRole: 'VIDEO_EDITOR' | 'DESIGNER' | 'CONTENT_WRITER' | 'ADS_SPECIALIST';
}

export const StaffPortalLayout: React.FC<StaffPortalLayoutProps> = ({ requiredRole }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Guard: if user is not authorized for this portal
  const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.ADMIN;
  const isCurrentRoleMatch = user?.role === requiredRole;

  React.useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }
    // If a client or wrong role accesses, redirect them immediately to their proper portal
    if (!isSuperAdmin && !isCurrentRoleMatch) {
      if (user.role === UserRole.CLIENT) {
        navigate('/dashboard', { replace: true });
      } else if (user.role === UserRole.VIDEO_EDITOR) {
        navigate('/editor/dashboard', { replace: true });
      } else if (user.role === UserRole.DESIGNER) {
        navigate('/designer/dashboard', { replace: true });
      } else if (user.role === UserRole.CONTENT_WRITER) {
        navigate('/writer/dashboard', { replace: true });
      } else if (user.role === UserRole.ADS_SPECIALIST) {
        navigate('/ads/dashboard', { replace: true });
      }
    }
  }, [user, isSuperAdmin, isCurrentRoleMatch, navigate]);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  // Role Configuration Dictionary (Ordered cleanly with dedicated Tasks tab first)
  const ROLE_CONFIGS = {
    VIDEO_EDITOR: {
      roleTitle: 'لوحة مختص المونتاج والريلز',
      badge: 'مختص المونتاج والريلز',
      subText: 'مساحة العمل المخصصة لإنتاج الريلز ومقاطع الفيديو وجداول مهام العملاء المسندين',
      baseRoute: '/editor/dashboard',
      navItems: [
        {
          label: 'المهام وجداول العمل',
          tab: 'tasks',
          icon: ClipboardCheck,
          description: 'مهام المونتاج المزامنة مع جدول الإدارة (أسبوعي / شهري)',
        },
        {
          label: 'العملاء المسندين',
          tab: 'clients',
          icon: Users,
          description: 'قائمة العملاء التابعين لك حصراً وتفاصيل باقاتهم',
        },
        {
          label: 'محتوى وسيناريوهات الريلز',
          tab: 'reels',
          icon: Clapperboard,
          description: 'محتوى وسيناريوهات الريلز النشطة للعملاء المسندين',
        },
        {
          label: 'سجل الأرشيف والمهام المنجزة',
          tab: 'archive',
          icon: CheckCircle2,
          description: 'أرشيف المهام المنجزة وغير المنجزة بنهاية يوم العمل',
        },
        {
          label: 'التقارير اليومية للأداء',
          tab: 'daily-report',
          icon: SendHorizontal,
          description: 'توثيق وإرسال ملخص إنجاز اليوم مباشرة لإدارة النظام',
        },
      ],
    },
    DESIGNER: {
      roleTitle: 'لوحة مصمم الجرافيك',
      badge: 'مصمم الجرافيك والوسائط',
      subText: 'مساحة العمل المخصصة لتصميم البوستات والوسائط البصرية وجداول المهام',
      baseRoute: '/designer/dashboard',
      navItems: [
        {
          label: 'المهام وجداول العمل',
          tab: 'tasks',
          icon: ClipboardCheck,
          description: 'مهام التصاميم المزامنة مع جدول الإدارة (أسبوعي / شهري)',
        },
        {
          label: 'العملاء المسندين',
          tab: 'clients',
          icon: Users,
          description: 'قائمة العملاء التابعين لك حصراً وتفاصيل باقاتهم',
        },
        {
          label: 'محتوى وتوجيهات التصاميم',
          tab: 'designs',
          icon: Palette,
          description: 'توجيهات التصاميم النشطة للعملاء المسندين',
        },
        {
          label: 'سجل الأرشيف والمهام المنجزة',
          tab: 'archive',
          icon: CheckCircle2,
          description: 'أرشيف المهام المنجزة وغير المنجزة بنهاية يوم العمل',
        },
        {
          label: 'التقارير اليومية للأداء',
          tab: 'daily-report',
          icon: SendHorizontal,
          description: 'توثيق وإرسال ملخص إنجاز اليوم مباشرة لإدارة النظام',
        },
      ],
    },
    CONTENT_WRITER: {
      roleTitle: 'لوحة كاتب المحتوى والتسويق',
      badge: 'كاتب المحتوى والسيناريوهات',
      subText: 'مساحة العمل المخصصة لصياغة الكابشن وسيناريوهات الريلز وجداول النشر',
      baseRoute: '/writer/dashboard',
      navItems: [
        {
          label: 'المهام وجداول العمل',
          tab: 'tasks',
          icon: CalendarDays,
          description: 'جدول المهام والنشر المركزي المزامن (أسبوعي / شهري)',
        },
        {
          label: 'العملاء المسندين والباقات',
          tab: 'clients',
          icon: Users,
          description: 'العملاء المسندين لك حصراً وتفاصيل باقاتهم',
        },
        {
          label: 'استوديو كتابة المحتوى (CRUD)',
          tab: 'crud',
          icon: FileText,
          description: 'إنشاء وتعديل نصوص التصاميم والريلز وإرفاق الصور',
        },
        {
          label: 'سجل الأرشيف والمهام المنجزة',
          tab: 'archive',
          icon: CheckCircle2,
          description: 'أرشيف المهام المنجزة وغير المنجزة بنهاية يوم العمل',
        },
        {
          label: 'التقارير اليومية للأداء',
          tab: 'daily-report',
          icon: SendHorizontal,
          description: 'توثيق وإرسال ملخص إنجاز اليوم مباشرة لإدارة النظام',
        },
      ],
    },
    ADS_SPECIALIST: {
      roleTitle: 'لوحة مسؤول الحملات الإعلانية',
      badge: 'مسؤول الحملات والميزانيات',
      subText: 'مساحة العمل المخصصة لإدارة الإعلانات الممولة وجداول المهام المزامنة',
      baseRoute: '/ads/dashboard',
      navItems: [
        {
          label: 'لوحة الحملات والميزانيات',
          tab: 'campaigns',
          icon: Megaphone,
          description: 'ميزانيات باقات العملاء، المبلغ المخصص للإعلانات، وسجل الخصومات',
        },
        {
          label: 'المهام وجداول العمل',
          tab: 'tasks',
          icon: ClipboardCheck,
          description: 'مهام الإعلانات المزامنة مع جدول الإدارة (أسبوعي / شهري)',
        },
        {
          label: 'العملاء المسندين',
          tab: 'clients',
          icon: Users,
          description: 'العملاء المكلف بحملاتهم الإعلانية حصراً',
        },
        {
          label: 'سجل الأرشيف والمهام المنجزة',
          tab: 'archive',
          icon: CheckCircle2,
          description: 'أرشيف الحملات المنجزة والجارية بنهاية يوم العمل',
        },
        {
          label: 'التقارير اليومية للأداء',
          tab: 'daily-report',
          icon: SendHorizontal,
          description: 'توثيق وإرسال ملخص إنجاز اليوم مباشرة لإدارة النظام',
        },
      ],
    },
  };

  const currentConfig = ROLE_CONFIGS[requiredRole] || ROLE_CONFIGS.VIDEO_EDITOR;

  // Active Tab determination from search params
  const searchParams = new URLSearchParams(location.search);
  const rawTab =
    searchParams.get('tab') || (requiredRole === 'ADS_SPECIALIST' ? 'campaigns' : 'tasks');
  const currentTab = rawTab === 'schedule' ? 'tasks' : rawTab;

  return (
    <div
      className="staff-dashboard-wrapper flex flex-col md:flex-row min-h-screen md:h-screen w-full overflow-x-hidden md:overflow-hidden bg-[#f5f7f0] text-[#223012] font-sans antialiased selection:bg-[#fbd700] selection:text-[#18220b]"
      dir="rtl"
    >
      <SeoHead title={`${currentConfig.roleTitle} - AZAI Platform`} robots="noindex, nofollow" />

      {/* Subtle Pistachio & Gold atmospheric ambient washes */}
      <div className="fixed top-0 right-1/4 w-[480px] h-[480px] bg-[#96b852]/10 rounded-full blur-[130px] pointer-events-none z-0" />
      <div className="fixed bottom-0 left-1/4 w-[380px] h-[380px] bg-[#fbd700]/12 rounded-full blur-[120px] pointer-events-none z-0" />

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 bg-[#18220b]/60 z-40 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Dedicated Role Sidebar (Luxury White + Pistachio + Olive + Gold) */}
      <aside
        className={cn(
          'fixed md:sticky right-0 top-0 h-[100dvh] md:h-screen bg-white shadow-[0_0_40px_rgba(37,50,20,0.06)] border-l border-[#dbe4cc] text-[#2c3b16] flex-col z-50 transform transition-[transform,width] duration-300 flex shrink-0 overflow-x-hidden',
          'w-[min(86vw,296px)]',
          isSidebarCollapsed ? 'md:w-[88px]' : 'md:w-64 lg:w-72',
          isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'
        )}
      >
        {/* Top Header in Sidebar */}
        <div
          className={cn(
            'p-5 md:p-6 border-b border-[#e5ecda] bg-gradient-to-b from-[#eef4e2]/80 to-white shrink-0 relative flex flex-col items-start',
            isSidebarCollapsed && 'md:items-center md:justify-center'
          )}
        >
          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden absolute top-4 left-4 p-2 text-[#455c22] hover:text-[#18220b] bg-[#eef4e2] border border-[#c7d8a7] rounded-lg transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div
            className={cn(
              'flex items-center gap-3 min-w-0 w-full justify-start mt-1 md:mt-0',
              isSidebarCollapsed && 'md:justify-center'
            )}
          >
            {/* Olive-Gold Emblem Avatar */}
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm text-[#fbd700] bg-[#253214] border-2 border-[#fbd700]/45 shrink-0 overflow-hidden shadow-sm">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <span className="font-mono text-[#fbd700] text-base">
                  {user?.name?.charAt(0) || 'M'}
                </span>
              )}
            </div>

            <div className={cn('min-w-0 flex-1', isSidebarCollapsed && 'md:hidden')}>
              <h2 className="text-sm font-black text-[#18220b] truncate leading-tight select-all">
                {user?.name}
              </h2>
              <span className="inline-flex items-center gap-1.5 mt-1 text-[10px] text-[#354918] font-black bg-[#e8f0d8] border border-[#c3d6a1] px-2.5 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3 text-[#65842e]" />
                <span>{currentConfig.badge}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Sidebar Navigation - Strictly Isolated to Role Tabs */}
        <nav className="flex-1 px-3.5 md:px-4 py-5 space-y-1.5 overflow-y-auto scrollbar-none">
          <div className={cn('flex items-center justify-between px-3 mb-3', isSidebarCollapsed && 'md:hidden')}>
            <p className="text-[10px] text-[#647649] font-black tracking-wider uppercase">
              الأقسام الوظيفية المعتمدة
            </p>
            <span className="text-[9px] font-black text-[#395018] bg-[#eef4e2] border border-[#c7d8a7] px-2 py-0.5 rounded">
              عزل مخصص
            </span>
          </div>

          {currentConfig.navItems.map((item, idx) => {
            const isActive = currentTab === item.tab;
            const IconComponent = item.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  navigate(`${currentConfig.baseRoute}?tab=${item.tab}`);
                  setIsMobileMenuOpen(false);
                }}
                className={cn(
                  'w-full flex items-center p-3 md:p-3.5 rounded-2xl transition-all duration-200 relative group hover:z-30 select-none cursor-pointer justify-start',
                  isSidebarCollapsed && 'md:justify-center',
                  isActive
                    ? 'bg-gradient-to-l from-[#253214] to-[#34471b] text-[#fbd700] font-black shadow-md shadow-[#253214]/15 ring-1 ring-[#fbd700]/40'
                    : 'text-[#2c3b16] hover:text-[#18220b] hover:bg-[#eef4e2]/85 border border-transparent'
                )}
                title={isSidebarCollapsed ? item.label : undefined}
              >
                <IconComponent
                  className={cn(
                    'w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-105 ml-3',
                    isSidebarCollapsed && 'md:ml-0',
                    isActive ? 'text-[#fbd700]' : 'text-[#5b7827]'
                  )}
                />

                <div className={cn('text-right min-w-0 flex-1', isSidebarCollapsed && 'md:hidden')}>
                  <span
                    className={cn(
                      'text-xs sm:text-sm font-extrabold block leading-tight whitespace-nowrap truncate',
                      isActive ? 'text-[#fbd700]' : 'text-[#18220b]'
                    )}
                  >
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      'text-[10px] block font-medium mt-0.5 line-clamp-1',
                      isActive ? 'text-[#e8efe0]' : 'text-[#647649]'
                    )}
                  >
                    {item.description}
                  </span>
                </div>
              </button>
            );
          })}

          <div className="h-px bg-[#e5ecda] my-5" />

          <p className={cn('text-[10px] text-[#647649] font-black tracking-wider px-3 mb-2 uppercase', isSidebarCollapsed && 'md:hidden')}>
            إدارة الجلسة والتنقل
          </p>

          {/* Quick link to main site */}
          <Link
            to="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className={cn(
              'w-full flex items-center p-3 rounded-xl transition-all duration-200 relative group font-bold justify-start text-[#33441b] hover:text-[#18220b] hover:bg-[#eef4e2] border border-transparent',
              isSidebarCollapsed && 'md:justify-center'
            )}
            title={isSidebarCollapsed ? 'العودة للموقع الرئيسي' : undefined}
          >
            <Home
              className={cn(
                'w-5 h-5 shrink-0 text-[#886d00] ml-3',
                isSidebarCollapsed && 'md:ml-0'
              )}
            />
            <span className={cn('text-xs sm:text-sm whitespace-nowrap', isSidebarCollapsed && 'md:hidden')}>
              الموقع الرئيسي
            </span>
          </Link>

          {/* Admin Switcher if super admin */}
          {isSuperAdmin && (
            <Link
              to="/admin"
              onClick={() => setIsMobileMenuOpen(false)}
              className={cn(
                'w-full flex items-center p-3 rounded-xl transition-all duration-200 relative group font-bold justify-start text-[#7a5d00] bg-[#fef9dc] hover:bg-[#fdf2b5] border border-[#ebd776]',
                isSidebarCollapsed && 'md:justify-center'
              )}
              title={isSidebarCollapsed ? 'لوحة الإدارة العامة' : undefined}
            >
              <ShieldCheck
                className={cn(
                  'w-5 h-5 shrink-0 text-[#9c7800] ml-3',
                  isSidebarCollapsed && 'md:ml-0'
                )}
              />
              <span className={cn('text-xs sm:text-sm whitespace-nowrap', isSidebarCollapsed && 'md:hidden')}>
                لوحة الإدارة العامة
              </span>
            </Link>
          )}

          {/* Logout item */}
          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'w-full flex items-center p-3 rounded-xl transition-all duration-200 relative group font-bold cursor-pointer justify-start text-rose-700 hover:text-rose-800 hover:bg-rose-50 border border-transparent',
              isSidebarCollapsed && 'md:justify-center'
            )}
            title={isSidebarCollapsed ? 'تسجيل الخروج' : undefined}
          >
            <LogOut
              className={cn(
                'w-5 h-5 shrink-0 text-rose-600 ml-3',
                isSidebarCollapsed && 'md:ml-0'
              )}
            />
            <span className={cn('text-xs sm:text-sm whitespace-nowrap', isSidebarCollapsed && 'md:hidden')}>
              تسجيل الخروج
            </span>
          </button>
        </nav>

        {/* Sidebar Collapse Toggle */}
        <div className="hidden md:flex p-4 border-t border-[#e5ecda] items-center justify-center bg-[#f8faf3] shrink-0">
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="flex items-center justify-center p-2.5 bg-white hover:bg-[#eef4e2] border border-[#d6e1c3] rounded-xl text-[#3d501e] hover:text-[#18220b] transition-all cursor-pointer w-full shadow-2xs"
            title={isSidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
          >
            {isSidebarCollapsed ? (
              <ChevronLeft className="w-4 h-4" />
            ) : (
              <div className="flex items-center gap-2 justify-center text-xs font-black select-none">
                <ChevronRight className="w-4 h-4" />
                <span>طي القائمة الجانبية</span>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col z-10 relative md:h-screen md:overflow-y-auto overflow-x-hidden">
        {/* Luxury Top Bar matching Admin Layout */}
        <header className="bg-white/95 backdrop-blur-md shadow-[0_2px_18px_rgba(37,50,20,0.04)] border-b border-[#dbe4cc] px-3.5 sm:px-6 lg:px-8 py-3 sm:py-4 flex items-center justify-between gap-3 z-10 relative transition-all sticky top-0">
          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="p-2 text-[#253214] bg-[#eef4e2] border border-[#c7d8a7] rounded-xl hover:bg-[#e1ecd0] transition-all active:scale-95 shrink-0 cursor-pointer"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm font-black text-[#18220b] truncate">{currentConfig.roleTitle}</h1>
              <span className="text-[10px] font-bold text-[#5e7042] truncate block">{user?.name}</span>
            </div>
          </div>

          {/* Role Header Info */}
          <div className="hidden md:flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#253214] border border-[#fbd700]/45 flex items-center justify-center text-[#fbd700] shadow-xs shrink-0">
              <Sparkles className="w-5 h-5 text-[#fbd700]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-[#18220b] text-sm sm:text-base tracking-tight leading-tight flex items-center gap-2 flex-wrap">
                <span className="truncate">{currentConfig.roleTitle}</span>
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-[#eef4e2] text-[#354b16] border border-[#c3d6a1] shrink-0">
                  لوحة مستقلة ومعزولة
                </span>
              </h3>
              <p className="text-[11px] text-[#5e7042] font-bold mt-0.5 truncate">{currentConfig.subText}</p>
            </div>
          </div>

          {/* User Profile Badge */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-left font-sans hidden sm:block">
              <div className="text-[10px] text-[#647649] font-bold">الموظف المسجل</div>
              <div className="text-xs font-black text-[#18220b] mt-0.5">{user?.name}</div>
            </div>

            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#253214] border-2 border-[#fbd700]/50 text-[#fbd700] rounded-full flex items-center justify-center font-black text-sm select-none shadow-sm overflow-hidden shrink-0">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0) || 'M'
              )}
            </div>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="p-3.5 sm:p-6 lg:p-8 flex-1 relative z-10 w-full max-w-7xl mx-auto min-w-0 flex flex-col">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
