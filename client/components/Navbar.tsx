import React, { Suspense } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShoppingCart, User as UserIcon, LogOut, Menu, X, Heart, UserPlus, Sparkles } from 'lucide-react';
import { useAuth } from '@client/context/AuthContext';
import { useStore } from '@client/context/StoreContext';
import { useUi } from '@client/context/UiContext';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@client/lib/utils';
import { UserRole } from '@shared/types';
import { prefetchRoute } from '@client/lib/routePrefetch';

const CartDrawer = React.lazy(() => import('./CartDrawer').then(m => ({ default: m.CartDrawer })));

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { cart, wishlist, settings } = useStore();
  const { isCartOpen, openCart, closeCart, toast } = useUi();
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const navigate = useNavigate();

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const wishlistCount = wishlist?.length || 0;

  const handleLogout = async () => {
    setIsMenuOpen(false);
    await logout();
    toast('تم تسجيل الخروج بنجاح', 'success');
    navigate('/', { replace: true });
  };

  const getRoleDashboardInfo = (role?: string) => {
    switch (role) {
      case UserRole.SUPER_ADMIN:
      case UserRole.ADMIN:
        return { path: '/admin', label: 'لوحة الإدارة' };
      case UserRole.VIDEO_EDITOR:
        return { path: '/editor/dashboard', label: 'لوحة المونتاج' };
      case UserRole.DESIGNER:
        return { path: '/designer/dashboard', label: 'لوحة المصمم' };
      case UserRole.CONTENT_WRITER:
        return { path: '/writer/dashboard', label: 'لوحة كاتب المحتوى' };
      case UserRole.ADS_SPECIALIST:
        return { path: '/ads/dashboard', label: 'لوحة الإعلانات' };
      default:
        return { path: '/dashboard', label: 'لوحة العميل' };
    }
  };

  const userDashboard = getRoleDashboardInfo(user?.role);

  return (
    <nav className="bg-[#0e0e0e]/90 backdrop-blur-xl border-b border-[#222222] sticky top-0 z-50 transition-all duration-300 shadow-2xl shadow-black/40" id="main-nav" dir="rtl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20 items-center">
          {/* Logo */}
          <Link 
            to="/" 
            className="flex items-center gap-3 group" 
            id="logo-link"
            onMouseEnter={() => prefetchRoute('home')}
            onFocus={() => prefetchRoute('home')}
          >
            {settings?.logo ? (
              <img src={settings.logo} alt={settings.siteName || "AZAI"} className="h-10 max-w-[150px] object-contain transition-transform group-hover:scale-105" />
            ) : (
              <>
                <div className="relative flex items-center justify-center w-11 h-11 bg-gradient-to-br from-[#1c1c1c] to-[#121212] border border-[#fbd700]/40 rounded-2xl text-[#fbd700] shadow-md group-hover:border-[#fbd700] group-hover:shadow-[0_0_20px_rgba(251,215,0,0.3)] transition-all">
                  <span className="font-black text-lg tracking-tighter text-[#fbd700]">AZ</span>
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#fbd700] animate-pulse"></span>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xl font-black text-white group-hover:text-[#fbd700] transition-colors tracking-tight">
                      {settings?.siteName || 'AZAI'}
                    </span>
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-[#fbd700]/15 text-[#fbd700] border border-[#fbd700]/30 tracking-wider">
                      TECH & MARKETING
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400 tracking-wider">
                    {settings?.metaDescription ? settings.metaDescription.slice(0, 36) : 'حلول البرمجيات والتسويق الرقمي'}
                  </span>
                </div>
              </>
            )}
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center space-x-1 space-x-reverse rtl:space-x-reverse bg-[#151515] p-1.5 rounded-full border border-[#262626]">
            {[
              { path: '/', label: 'الرئيسية' },
              { path: '/courses', label: 'الدورات' },
              { path: '/shop', label: 'المتجر' },
              { path: '/offers', label: 'العروض' },
              { path: '/portfolio', label: 'أعمالنا' },
              { path: '/contact', label: 'تواصل' }
            ].map(link => (
              <NavLink 
                key={link.path} 
                to={link.path} 
                onMouseEnter={() => prefetchRoute(link.path)}
                onFocus={() => prefetchRoute(link.path)}
                className={({ isActive }) => 
                  cn("px-4 py-2 text-xs font-bold rounded-full transition-all duration-200", 
                     isActive 
                      ? "text-black bg-[#fbd700] shadow-[0_0_15px_rgba(251,215,0,0.4)]" 
                      : "text-slate-300 hover:text-white hover:bg-[#242424]")
                }
              >
                {link.label}
              </NavLink>
            ))}
            {(user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.ADMIN) && (
              <NavLink 
                to="/admin" 
                onMouseEnter={() => prefetchRoute('admin')}
                onFocus={() => prefetchRoute('admin')}
                className="px-4 py-2 text-xs font-bold text-[#fbd700] hover:text-black hover:bg-[#fbd700] rounded-full transition-all border border-[#fbd700]/30"
              >
                لوحة الإدارة
              </NavLink>
            )}
          </div>

          {/* Icons & Actions */}
          <div className="hidden md:flex items-center gap-4">
            <Link 
              to="/wishlist" 
              onMouseEnter={() => prefetchRoute('wishlist')}
              onFocus={() => prefetchRoute('wishlist')}
              className="relative p-2.5 rounded-xl bg-[#181818] border border-[#2a2a2a] text-slate-400 hover:text-[#fbd700] hover:border-[#fbd700]/50 transition-all"
              title="المفضلة"
            >
              <Heart className="w-4 h-4" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex flex-col items-center justify-center w-4 h-4 text-[9px] font-black leading-none text-black bg-[#fbd700] rounded-full shadow-sm">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <button 
              onClick={() => openCart()} 
              onMouseEnter={() => prefetchRoute('cart')}
              className="relative p-2.5 rounded-xl bg-[#181818] border border-[#2a2a2a] text-slate-400 hover:text-[#fbd700] hover:border-[#fbd700]/50 transition-all cursor-pointer"
              title="سلة الطلبات"
            >
              <ShoppingCart className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex flex-col items-center justify-center w-4 h-4 text-[9px] font-black leading-none text-black bg-[#fbd700] rounded-full shadow-sm">
                  {cartCount}
                </span>
              )}
            </button>

            <div className="h-5 w-px bg-[#262626] mx-1" />

            {user ? (
              <div className="flex items-center gap-3">
                <Link 
                  to={userDashboard.path} 
                  onMouseEnter={() => prefetchRoute(userDashboard.path)}
                  onFocus={() => prefetchRoute(userDashboard.path)}
                  className="flex flex-col items-end group"
                >
                  <span className="text-xs font-bold text-white group-hover:text-[#fbd700] transition-colors">{user.name}</span>
                  <span className="text-[10px] text-amber-400 font-bold">{userDashboard.label}</span>
                </Link>
                <Link 
                  to={userDashboard.path} 
                  onMouseEnter={() => prefetchRoute(userDashboard.path)}
                  onFocus={() => prefetchRoute(userDashboard.path)}
                  className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#1a1a1a] border border-[#333333] text-[#fbd700] cursor-pointer hover:border-[#fbd700] transition-all overflow-hidden shrink-0"
                >
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-4 h-4 text-slate-300" />
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="تسجيل الخروج"
                  className="p-2 text-slate-400 hover:text-rose-400 transition-colors bg-[#181818] border border-[#2a2a2a] rounded-xl hover:border-rose-500/40 cursor-pointer"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link 
                  to="/login" 
                  onMouseEnter={() => prefetchRoute('login')}
                  onFocus={() => prefetchRoute('login')}
                  className="px-4 py-2 text-xs font-bold text-slate-300 hover:text-white transition-colors rounded-xl hover:bg-[#1f1f1f]"
                >
                  دخول
                </Link>
                <Link 
                  to="/register" 
                  onMouseEnter={() => prefetchRoute('register')}
                  onFocus={() => prefetchRoute('register')}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-black text-black bg-[#fbd700] hover:bg-[#e5c400] rounded-xl transition-all shadow-[0_0_20px_rgba(251,215,0,0.25)] hover:shadow-[0_0_25px_rgba(251,215,0,0.4)]"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>انضم إلينا</span>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center gap-3">
            <Link 
              to="/wishlist" 
              onMouseEnter={() => prefetchRoute('wishlist')}
              className="relative p-2 text-slate-400"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1 -right-1 flex items-center justify-center w-4 h-4 text-[9px] font-black leading-none text-black bg-[#fbd700] rounded-full shadow-sm">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <button 
              onClick={() => openCart()} 
              onMouseEnter={() => prefetchRoute('cart')}
              className="relative p-2 text-slate-400"
            >
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex items-center justify-center w-4 h-4 text-[9px] font-black leading-none text-black bg-[#fbd700] rounded-full shadow-sm">
                  {cartCount}
                </span>
              )}
            </button>
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-2 text-white bg-[#1a1a1a] rounded-xl border border-[#2a2a2a]">
              {isMenuOpen ? <X className="w-5 h-5 text-[#fbd700]" /> : <Menu className="w-5 h-5 text-white" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-[#121212] border-t border-[#262626] flex flex-col"
          >
            <div className="px-4 py-6 space-y-2">
              {[
                { path: '/', label: 'الرئيسية' },
                { path: '/courses', label: 'الدورات' },
                { path: '/shop', label: 'المتجر' },
                { path: '/offers', label: 'العروض' },
                { path: '/portfolio', label: 'أعمالنا' },
                { path: '/contact', label: 'تواصل' }
              ].map(link => (
                <NavLink 
                  key={link.path} 
                  to={link.path} 
                  onClick={() => setIsMenuOpen(false)} 
                  onMouseEnter={() => prefetchRoute(link.path)}
                  className={({ isActive }) => 
                    cn("block px-4 py-3 text-sm font-bold rounded-xl transition-colors", 
                       isActive ? "bg-[#fbd700] text-black" : "text-slate-300 hover:text-white hover:bg-[#1e1e1e]")
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              
              <div className="pt-4 mt-4 border-t border-[#262626] flex flex-col gap-3">
                {user ? (
                   <>
                    <div className="flex items-center gap-3 px-3 py-2 bg-[#181818] rounded-xl border border-[#2a2a2a]">
                      <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#222222] text-[#fbd700] overflow-hidden shrink-0">
                         {user.avatar ? (
                           <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                         ) : (
                           <UserIcon className="w-5 h-5 text-slate-300" />
                         )}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{user.name}</p>
                        <p className="text-xs text-slate-400">{user.email}</p>
                      </div>
                    </div>
                    <Link 
                      to={userDashboard.path} 
                      onClick={() => setIsMenuOpen(false)} 
                      onMouseEnter={() => prefetchRoute(userDashboard.path)}
                      className="px-4 py-3 text-xs font-black text-black bg-[#fbd700] hover:bg-[#e5c400] rounded-xl text-center shadow-md flex items-center justify-center gap-2"
                    >
                      <span>الذهاب إلى {userDashboard.label}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="px-4 py-3 text-xs font-bold text-rose-400 bg-rose-950/30 border border-rose-900/40 rounded-xl text-center cursor-pointer"
                    >
                      تسجيل الخروج
                    </button>
                   </>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <Link 
                      to="/register" 
                      onClick={() => setIsMenuOpen(false)} 
                      onMouseEnter={() => prefetchRoute('register')}
                      className="w-full text-center px-4 py-3 rounded-xl bg-[#fbd700] text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>إنشاء حساب جديد</span>
                    </Link>
                    <Link 
                      to="/login" 
                      onClick={() => setIsMenuOpen(false)} 
                      onMouseEnter={() => prefetchRoute('login')}
                      className="w-full text-center px-4 py-3 rounded-xl bg-[#1e1e1e] text-slate-200 font-bold text-xs hover:bg-[#252525] border border-[#2c2c2c]"
                    >
                      تسجيل الدخول
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer isOpen={isCartOpen} onClose={() => closeCart()} />
        </Suspense>
      )}
    </nav>
  );
};
