import React, { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { useStore } from '@client/context/StoreContext';
import { useUi } from '@client/context/UiContext';
import { adminService } from '@client/services/adminService';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Gauge, LogOut, Menu, X, ChevronLeft, ChevronRight, ChevronDown, ShieldCheck,
  Search, ExternalLink, GraduationCap, Lock, Sparkles, User, Home,
  Settings, Bell, Activity, Calendar, Store, Command,
  CheckCircle2, Zap, Layers, Globe, Shield, RefreshCw, BarChart3,
  ShoppingCart, Package, FolderTree, BadgePercent, Coins, UserCheck,
  FolderKanban, Clapperboard, FileCode2, Tv2, Server, Fingerprint, Radar,
  Radio, Monitor, ShieldX, Globe2, UserCog, MessageSquareText, History,
  Share2, Settings2, Sliders, Volume2, VolumeX, CheckCheck, BellOff, Clock, ArrowUpRight, Users,
  Flame, Trash2
} from 'lucide-react';
import { 
  DOMAINS_CONFIG, 
  AdminDomainKey, 
  hasDomainPermission, 
  hasDomainAccess,
  DomainNavItem
} from '../config/permissions.config';
import { SeoHead } from '@client/components/SeoHead';
import { Portal } from '@client/components/Portal';

// Interface for Real Admin Notification
interface AdminNotificationItem {
  id: string;
  type: 'ORDER' | 'MESSAGE' | 'AUDIT' | 'SYSTEM' | 'USER' | 'INFO';
  title: string;
  desc: string;
  timestamp: string | Date;
  timeAgo: string;
  link: string;
  categoryLabel: string;
  badgeStyle: string;
  iconBgStyle: string;
  iconColorStyle: string;
  icon: any;
  unread: boolean;
}

// Helper to format dates into relative Arabic strings
const formatArabicTimeAgo = (dateInput: string | Date): string => {
  try {
    const date = new Date(dateInput);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (isNaN(diffInSeconds) || diffInSeconds < 15) return 'الآن';
    if (diffInSeconds < 60) return `منذ ${diffInSeconds} ثانية`;
    
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes === 1) return 'منذ دقيقة';
    if (diffInMinutes === 2) return 'منذ دقيقتين';
    if (diffInMinutes < 11) return `منذ ${diffInMinutes} دقائق`;
    if (diffInMinutes < 60) return `منذ ${diffInMinutes} دقيقة`;

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours === 1) return 'منذ ساعة';
    if (diffInHours === 2) return 'منذ ساعتين';
    if (diffInHours < 11) return `منذ ${diffInHours} ساعات`;
    if (diffInHours < 24) return `منذ ${diffInHours} ساعة`;

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays === 1) return 'منذ يوم';
    if (diffInDays === 2) return 'منذ يومين';
    if (diffInDays < 11) return `منذ ${diffInDays} أيام`;
    return `منذ ${diffInDays} يوم`;
  } catch {
    return 'مؤخراً';
  }
};

export const getRoleBadgeInfo = (role?: string) => {
  switch (role) {
    case 'SUPER_ADMIN':
      return { label: 'المدير الفائق', code: 'SUPER ADMIN', badgeColor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
    case 'ADMIN':
      return { label: 'مدير النظام', code: 'ADMIN', badgeColor: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
    case 'DESIGNER':
      return { label: 'المصمم المعتمد', code: 'DESIGNER', badgeColor: 'bg-purple-500/20 text-purple-400 border-purple-500/30' };
    case 'VIDEO_EDITOR':
      return { label: 'مختص المونتاج والريلز', code: 'VIDEO EDITOR', badgeColor: 'bg-rose-500/20 text-rose-400 border-rose-500/30' };
    case 'CONTENT_WRITER':
      return { label: 'كاتب المحتوى والتسويق', code: 'CONTENT WRITER', badgeColor: 'bg-sky-500/20 text-sky-400 border-sky-500/30' };
    default:
      return { label: 'عضو الفريق', code: role || 'STAFF', badgeColor: 'bg-slate-500/20 text-slate-300 border-slate-500/30' };
  }
};

export const AdminLayout: React.FC = () => {
  const { logout, user } = useAuth();
  const { settings } = useStore();
  const { toast } = useUi();
  const navigate = useNavigate();
  const location = useLocation();

  const canAccessOverview = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const roleInfo = getRoleBadgeInfo(user?.role);

  // Portal Account Isolation: Clients attempting to access Admin Layout are instantly redirected
  useEffect(() => {
    if (user && user.role === 'CLIENT') {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  // Sidebar & Navigation States
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activeDomainFilter, setActiveDomainFilter] = useState<AdminDomainKey | 'ALL'>('ALL');
  const [hoveredItem, setHoveredItem] = useState<{ label: string; rect: DOMRect } | null>(null);
  const [expandedTreeItems, setExpandedTreeItems] = useState<Record<string, boolean>>({});

  // Command Palette & Search State
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Global Cache Purge State (Super Admin)
  const [showPurgeModal, setShowPurgeModal] = useState(false);
  const [isPurgingCache, setIsPurgingCache] = useState(false);

  const handleGlobalPurge = async () => {
    try {
      setIsPurgingCache(true);
      await adminService.clearGlobalCache();
      setShowPurgeModal(false);
      toast('تم تفريغ وحذف التخزين المؤقت بالكامل بنجاح!', 'success');
    } catch (err: any) {
      toast('فشل في تفريغ الكاش: ' + (err.message || 'خطأ غير متوقع'), 'error');
    } finally {
      setIsPurgingCache(false);
    }
  };

  // Top Bar Dropdowns & Scroll State
  const [isScrolled, setIsScrolled] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  // Real Notifications Engine States
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<'ALL' | 'ORDER' | 'MESSAGE' | 'AUDIT'>('ALL');
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_notif_sound') !== 'false';
  });
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('admin_read_notif_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const prevUnreadCountRef = useRef<number>(0);

  // Play Web Audio Chime Sound
  const playChimeSound = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, ctx.currentTime); // E5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // Ignore autoplay policy restriction
    }
  }, []);

  // Fetch Real Admin Notifications from API
  const fetchNotifications = useCallback(async (showLoadingSpinner = false) => {
    if (showLoadingSpinner) setNotifLoading(true);
    try {
      const data = await adminService.getNotifications({ limit: 30 });
      if (data && Array.isArray(data.notifications)) {
        const items: AdminNotificationItem[] = data.notifications.map((n: any) => {
          let categoryLabel = 'النظام';
          let badgeStyle = 'bg-slate-50 text-slate-700 border-slate-200/80';
          let iconBgStyle = 'bg-slate-100/80 text-slate-700';
          let iconColorStyle = 'text-slate-600';
          let icon = Bell;

          if (n.type === 'ORDER') {
            categoryLabel = 'الطلبات';
            badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
            iconBgStyle = 'bg-emerald-100/80 text-emerald-700';
            iconColorStyle = 'text-emerald-600';
            icon = ShoppingCart;
          } else if (n.type === 'MESSAGE') {
            categoryLabel = 'الرسائل';
            badgeStyle = 'bg-sky-50 text-sky-700 border-sky-200/80';
            iconBgStyle = 'bg-sky-100/80 text-sky-700';
            iconColorStyle = 'text-sky-600';
            icon = MessageSquareText;
          } else if (n.type === 'AUDIT') {
            categoryLabel = 'السجلات';
            badgeStyle = 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
            iconBgStyle = 'bg-indigo-100/80 text-indigo-700';
            iconColorStyle = 'text-indigo-600';
            icon = Activity;
          } else if (n.type === 'USER') {
            categoryLabel = 'المستخدمين';
            badgeStyle = 'bg-purple-50 text-purple-700 border-purple-200/80';
            iconBgStyle = 'bg-purple-100/80 text-purple-700';
            iconColorStyle = 'text-purple-600';
            icon = Users;
          }

          return {
            id: n.id,
            type: n.type || 'INFO',
            title: n.title,
            desc: n.desc,
            timestamp: n.createdAt,
            timeAgo: formatArabicTimeAgo(n.createdAt),
            link: n.link || '/admin',
            categoryLabel,
            badgeStyle,
            iconBgStyle,
            iconColorStyle,
            icon,
            unread: !n.isRead,
          };
        });

        // Chime sound if new unread items arrived
        const unreadCnt = data.unreadCount ?? items.filter(i => i.unread).length;
        if (prevUnreadCountRef.current > 0 && unreadCnt > prevUnreadCountRef.current && isSoundEnabled) {
          playChimeSound();
        }
        prevUnreadCountRef.current = unreadCnt;

        setNotifications(items);
      }
    } catch (err) {
      // Non-critical background polling - keep existing items without crashing
      console.warn('Notice: Background notifications refresh deferred:', err);
    } finally {
      setNotifLoading(false);
    }
  }, [isSoundEnabled, playChimeSound]);

  // Initial & Auto-Polling Notifications (Every 30 seconds, paused when tab is hidden)
  useEffect(() => {
    fetchNotifications(true);
    const interval = setInterval(() => {
      if (!document.hidden) {
        fetchNotifications(false);
      }
    }, 30000);
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchNotifications(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchNotifications]);

  const markAllNotificationsAsRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
    try {
      await adminService.markAllNotificationsAsRead();
    } catch (err) {
      console.error('Failed marking all notifications as read:', err);
    }
  };

  const markSingleNotificationAsRead = async (id: string, linkTarget?: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, unread: false } : n));
    try {
      await adminService.markNotificationAsRead(id);
    } catch (err) {
      console.error('Failed marking notification as read:', err);
    }
    setIsNotificationsOpen(false);
    if (linkTarget) {
      navigate(linkTarget);
    }
  };

  const toggleNotificationSound = () => {
    const nextVal = !isSoundEnabled;
    setIsSoundEnabled(nextVal);
    localStorage.setItem('admin_notif_sound', String(nextVal));
  };

  const unreadCount = notifications.filter(n => n.unread).length;
  const filteredNotifications = notifCategoryFilter === 'ALL' 
    ? notifications 
    : notifications.filter(n => n.type === notifCategoryFilter);

  // Scroll detection for sticky header elevation
  const handleScroll = (e: React.UIEvent<HTMLElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    if (scrollTop > 10) {
      if (!isScrolled) setIsScrolled(true);
    } else {
      if (isScrolled) setIsScrolled(false);
    }
  };

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleTreeItem = (itemId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedTreeItems(prev => ({
      ...prev,
      [itemId]: !prev[itemId]
    }));
  };

  const isSubPathActive = (subPath: string) => {
    return location.pathname.includes(subPath);
  };

  const isItemOrSubActive = (item: DomainNavItem) => {
    if (location.pathname.includes(item.path)) return true;
    if (item.subItems) {
      return item.subItems.some(sub => location.pathname.includes(sub.path));
    }
    return false;
  };

  // Keyboard shortcut (Ctrl+K / Cmd+K) for quick search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
      if (e.key === 'Escape') {
        if (isSearchOpen) setIsSearchOpen(false);
        if (isUserMenuOpen) setIsUserMenuOpen(false);
        if (isNotificationsOpen) setIsNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, isUserMenuOpen, isNotificationsOpen]);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    } else {
      setSearchQuery('');
    }
  }, [isSearchOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const overviewNavItem = {
    id: 'overview',
    label: 'اللوحة الرئيسية',
    icon: Gauge,
    path: '.',
    permission: 'store:orders:manage' as const,
  };

  const domainKeys: AdminDomainKey[] = ['STORE', 'LMS', 'SYSTEM'];
  const accessibleDomainKeys = domainKeys.filter(k => hasDomainAccess(user?.role, k));

  // Flatten all searchable navigation items
  const getAllSearchableItems = () => {
    const items: Array<{ label: string; path: string; domainTitle: string; icon: any; disabled?: boolean }> = [];
    if (canAccessOverview) {
      items.push({ label: 'اللوحة الرئيسية (Overview)', path: '/admin', domainTitle: 'النظام الشامل', icon: Gauge });
    }

    accessibleDomainKeys.forEach(key => {
      const domain = DOMAINS_CONFIG[key];
      if (!hasDomainAccess(user?.role, key)) return;

      domain.items.forEach(item => {
        if (!hasDomainPermission(user?.role, item.permission)) return;

        if (item.subItems && item.subItems.length > 0) {
          item.subItems.forEach(sub => {
            items.push({
              label: `${item.label} ⇽ ${sub.label}`,
              path: sub.path.startsWith('/admin') ? sub.path : `/admin/${sub.path}`,
              domainTitle: domain.title,
              icon: sub.icon || item.icon,
              disabled: sub.disabled
            });
          });
        } else {
          items.push({
            label: item.label,
            path: item.path.startsWith('/admin') ? item.path : `/admin/${item.path}`,
            domainTitle: domain.title,
            icon: item.icon
          });
        }
      });
    });

    return items;
  };

  const searchableItems = getAllSearchableItems();
  const filteredSearchItems = searchQuery.trim() === '' 
    ? searchableItems.slice(0, 8) 
    : searchableItems.filter(item => 
        item.label.toLowerCase().includes(searchQuery.toLowerCase()) || 
        item.domainTitle.toLowerCase().includes(searchQuery.toLowerCase())
      );

  const getBreadcrumbInfo = () => {
    const path = location.pathname;
    if (path === '/admin' || path === '/admin/') {
      return { domain: 'الرئيسية', page: 'اللوحة الرئيسية' };
    }

    for (const key of domainKeys) {
      const dom = DOMAINS_CONFIG[key];
      for (const item of dom.items) {
        if (item.subItems) {
          const matchedSub = item.subItems.find(s => path.includes(s.path));
          if (matchedSub) {
            return { domain: dom.title, page: `${item.label} / ${matchedSub.label}` };
          }
        }
        if (path.includes(item.path)) {
          return { domain: dom.title, page: item.label };
        }
      }
    }

    return { domain: 'الإدارة', page: 'لوحة التحكم' };
  };

  const breadcrumb = getBreadcrumbInfo();

  return (
    <div className="min-h-screen lg:h-screen w-full bg-[#f4f6f9] text-slate-800 flex admin-dashboard-wrapper font-sans relative overflow-x-hidden lg:overflow-hidden" dir="rtl">
      <SeoHead
        title={`لوحة التحكم - ${breadcrumb.page}`}
        robots="noindex, nofollow"
      />
      {/* Soft Ambient Radial Background Lighting */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Quick Search Modal / Command Palette (Shopify ⌘K Style) */}
      <Portal>
        <AnimatePresence>
          {isSearchOpen && (
            <div className="fixed inset-0 z-[99990] flex items-start justify-center pt-12 sm:pt-20 px-4">
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-md"
                onClick={() => setIsSearchOpen(false)}
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.96, y: -16 }} 
                animate={{ opacity: 1, scale: 1, y: 0 }} 
                exit={{ opacity: 0, scale: 0.96, y: -16 }} 
                transition={{ duration: 0.2, ease: 'easeOut' }} 
                className="relative w-full max-w-2xl bg-white rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-slate-200/80 overflow-hidden z-10"
              >
                {/* Command Palette Input Header */}
                <div className="p-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50/70">
                  <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100/80 shadow-2xs">
                    <Search className="w-4.5 h-4.5" />
                  </div>
                  <input 
                    ref={searchInputRef}
                    type="text"
                    placeholder="ابحث عن الطلبات، المنتجات، الكورسات، أو الإعدادات..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-slate-900 font-bold text-sm focus:outline-none placeholder:text-slate-400 placeholder:font-normal"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <kbd className="hidden sm:inline-block px-2 py-1 bg-white border border-slate-200 shadow-2xs rounded-lg text-[10px] font-black text-slate-500">
                      ⌘K
                    </kbd>
                    <button 
                      onClick={() => setIsSearchOpen(false)}
                      className="p-1.5 bg-slate-200/60 hover:bg-slate-200 rounded-xl text-slate-600 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Command Results */}
                <div className="max-h-96 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                  {filteredSearchItems.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 font-bold text-xs flex flex-col items-center justify-center gap-2">
                      <Search className="w-8 h-8 text-slate-300" />
                      <span>لم يتم العثور على نتائج تطابق "{searchQuery}"</span>
                    </div>
                  ) : (
                    filteredSearchItems.map((item, idx) => {
                      const ItemIcon = item.icon;
                      if (item.disabled) {
                        return (
                          <div key={idx} className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100 opacity-60 flex items-center justify-between cursor-not-allowed">
                            <div className="flex items-center gap-3">
                              <ItemIcon className="w-4 h-4 text-slate-400" />
                              <span className="text-xs font-bold text-slate-400">{item.label}</span>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md">قريباً</span>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={idx}
                          onClick={() => {
                            setIsSearchOpen(false);
                            navigate(item.path);
                          }}
                          className="w-full p-3 rounded-2xl hover:bg-slate-100/80 transition-all flex items-center justify-between group cursor-pointer text-right"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center transition-all shadow-2xs">
                              <ItemIcon className="w-4.5 h-4.5" />
                            </div>
                            <div>
                              <p className="text-xs font-black text-slate-900 group-hover:text-emerald-950 transition-colors">{item.label}</p>
                              <p className="text-[10px] font-bold text-slate-400">{item.domainTitle}</p>
                            </div>
                          </div>
                          <ChevronLeft className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 group-hover:-translate-x-0.5 transition-all" />
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Command Palette Footer */}
                <div className="p-3 bg-slate-50 border-t border-slate-100 text-[11px] font-bold text-slate-400 flex items-center justify-between px-4">
                  <span>استخدم أسهم الكيبورد للتنقل واضغط <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-black text-slate-600">Enter</kbd> للانتقال</span>
                  <span className="text-emerald-600 font-extrabold flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    <span>بحث سريع</span>
                  </span>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

      {/* Mobile Drawer Navigation (Shopify Soft UI Style) */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/40 z-[400] lg:hidden backdrop-blur-sm"
              onClick={() => setIsSidebarOpen(false)}
            />
            <motion.aside 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="fixed right-0 top-0 w-[min(88vw,320px)] bg-white border-l border-slate-200/80 h-[100dvh] flex flex-col z-[410] shadow-2xl overflow-y-auto"
            >
              {/* Drawer Store Header */}
              <div className="p-4.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-slate-950 text-white flex items-center justify-center font-black text-sm shadow-md shadow-slate-900/20 ring-1 ring-[#fbd700]/40">
                    <Store className="w-5 h-5 text-[#fbd700]" />
                  </div>
                  <div>
                    <span className="text-xs font-black tracking-tight text-slate-900 block leading-tight">
                      {settings?.storeName || settings?.siteName || 'شركة AZAI'}
                    </span>
                    <span className="text-[10px] font-extrabold text-amber-700 flex items-center gap-1 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#fbd700] animate-pulse" />
                      <span>متصل (AZAI Live)</span>
                    </span>
                  </div>
                </div>
                <button 
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-2 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 transition-colors text-slate-500 cursor-pointer shadow-2xs"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Search Trigger */}
              <div className="p-3.5 border-b border-slate-100 bg-slate-50/30">
                <button
                  type="button"
                  onClick={() => {
                    setIsSidebarOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="w-full py-2.5 px-3.5 bg-white border border-slate-200/80 hover:border-amber-400 rounded-2xl text-slate-600 text-xs font-bold flex items-center justify-between transition-all cursor-pointer shadow-2xs"
                >
                  <div className="flex items-center gap-2.5">
                    <Search className="w-4 h-4 text-amber-600" />
                    <span>البحث السريع...</span>
                  </div>
                  <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px] font-extrabold text-slate-400">Ctrl+K</kbd>
                </button>
              </div>

              {/* Domain Switcher Pills (Only if multiple domains are accessible) */}
              {accessibleDomainKeys.length > 1 && (
                <div className="p-3 border-b border-slate-100 flex gap-1.5 overflow-x-auto custom-scrollbar bg-slate-50/30">
                  <button
                    onClick={() => setActiveDomainFilter('ALL')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                      activeDomainFilter === 'ALL' ? 'bg-slate-900 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    الكل
                  </button>
                  {accessibleDomainKeys.map(key => {
                    const dom = DOMAINS_CONFIG[key];
                    const isActive = activeDomainFilter === key;
                    return (
                      <button
                        key={key}
                        onClick={() => setActiveDomainFilter(key)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                          isActive ? dom.theme.tabActiveBg : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {dom.badgeText}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Navigation Items */}
              <div className="flex-1 overflow-y-auto py-4 px-3 space-y-5 custom-scrollbar">
                {/* Home / Overview (Admin only) */}
                {canAccessOverview && (
                  <NavLink
                    to="."
                    end
                    onClick={() => setIsSidebarOpen(false)}
                    className={({ isActive }) => `
                      w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-2xl font-black transition-all text-xs
                      ${isActive ? 'bg-slate-900 text-white shadow-md shadow-slate-900/15' : 'text-slate-600 hover:bg-slate-100/80'}
                    `}
                  >
                    <Gauge className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
                    <span>{overviewNavItem.label}</span>
                  </NavLink>
                )}

                {/* Domain Sections */}
                {domainKeys.map((domainKey) => {
                  const domain = DOMAINS_CONFIG[domainKey];
                  const hasAccess = hasDomainAccess(user?.role, domainKey);
                  if (!hasAccess) return null;
                  if (activeDomainFilter !== 'ALL' && activeDomainFilter !== domainKey) return null;

                  const isStaff = user?.role === 'DESIGNER' || user?.role === 'VIDEO_EDITOR' || user?.role === 'CONTENT_WRITER' || user?.role === 'ADS_SPECIALIST';
                  const domainTitle = isStaff
                    ? (user?.role === 'DESIGNER'
                        ? 'مساحة عمل المصمم المعتمد'
                        : user?.role === 'VIDEO_EDITOR'
                        ? 'مساحة عمل المونتاج والريلز'
                        : user?.role === 'ADS_SPECIALIST'
                        ? 'مساحة عمل مسؤول الحملات الإعلانية'
                        : 'مساحة عمل كاتب المحتوى')
                    : domain.title;
                  const domainBadge = isStaff
                    ? (user?.role === 'DESIGNER'
                        ? '🎨 المصمم'
                        : user?.role === 'VIDEO_EDITOR'
                        ? '🎬 المونتاج'
                        : user?.role === 'ADS_SPECIALIST'
                        ? '📢 الإعلانات'
                        : '✍️ الكاتب')
                    : domain.badgeText;

                  return (
                    <div key={domainKey} className="space-y-1.5">
                      <div className="flex items-center justify-between px-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                        <span className="text-slate-900 font-black">{domainTitle}</span>
                        <span className={`px-2 py-0.5 rounded-md border text-[9px] font-extrabold ${domain.theme.headerBadgeBg}`}>
                          {domainBadge}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {domain.items.map(item => {
                          const isPermitted = hasDomainPermission(user?.role, item.permission);
                          if (!isPermitted) return null;

                          const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
                          const activeParent = isItemOrSubActive(item);
                          const isExpanded = expandedTreeItems[item.id] ?? activeParent;
                          const ItemIcon = item.icon;

                          if (hasSubItems) {
                            return (
                              <div key={item.id} className="space-y-1">
                                <button
                                  type="button"
                                  onClick={(e) => toggleTreeItem(item.id, e)}
                                  className={`
                                    w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl font-extrabold text-xs transition-all cursor-pointer
                                    ${activeParent ? domain.theme.itemActiveBg : `text-slate-600 ${domain.theme.itemHoverBg}`}
                                  `}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <ItemIcon className={`w-4 h-4 shrink-0 ${activeParent ? domain.theme.itemActiveIconColor : domain.theme.itemIconColor}`} />
                                    <span className="truncate">{item.label}</span>
                                  </div>
                                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                </button>

                                {isExpanded && (
                                  <div className={`mr-4 pr-3 border-r-2 ${domain.theme.subTreeBorder} space-y-1 py-1`}>
                                    {item.subItems!.map(sub => {
                                      const SubIcon = sub.icon || GraduationCap;
                                      const isActive = isSubPathActive(sub.path);

                                      if (sub.disabled) {
                                        return (
                                          <div
                                            key={sub.id}
                                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold bg-slate-100/90 text-slate-400 cursor-not-allowed opacity-80"
                                          >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                              <SubIcon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                              <span className="truncate line-through">{sub.label}</span>
                                            </div>
                                            <span className="px-1.5 py-0.5 bg-amber-500 text-white text-[9px] font-black rounded">قريباً</span>
                                          </div>
                                        );
                                      }
                                      return (
                                        <NavLink
                                          key={sub.id}
                                          to={sub.path}
                                          onClick={() => setIsSidebarOpen(false)}
                                          className={`
                                            w-full flex items-center justify-between px-3 py-2 rounded-xl font-extrabold text-xs transition-all
                                            ${isActive ? domain.theme.subItemActiveBg : `text-slate-600 ${domain.theme.subItemHoverBg}`}
                                          `}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isActive ? domain.theme.itemActiveIconColor : domain.theme.subItemIconColor}`} />
                                            <span className="truncate">{sub.label}</span>
                                          </div>
                                        </NavLink>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          }

                          return (
                            <NavLink
                              key={item.id}
                              to={item.path}
                              onClick={() => setIsSidebarOpen(false)}
                              className={({ isActive }) => `
                                w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl font-extrabold text-xs transition-all
                                ${isActive ? domain.theme.itemActiveBg : `text-slate-600 ${domain.theme.itemHoverBg}`}
                              `}
                            >
                              <div className="flex items-center gap-3">
                                <ItemIcon className={`w-4 h-4 shrink-0 ${isItemOrSubActive(item) ? domain.theme.itemActiveIconColor : domain.theme.itemIconColor}`} />
                                <span>{item.label}</span>
                              </div>
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Drawer Logout */}
              <div className="p-4 border-t border-slate-100 bg-slate-50/50">
                <button 
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-rose-600 font-black bg-rose-50 hover:bg-rose-100 border border-rose-200/60 rounded-2xl text-xs transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Soft UI Sidebar */}
      <aside className={`hidden lg:flex bg-white border-l border-slate-200/70 h-screen flex-col sticky top-0 z-30 shrink-0 transition-all duration-300 shadow-[8px_0_30px_rgba(0,0,0,0.02)] ${isSidebarCollapsed ? 'w-20' : 'lg:w-64 xl:w-72'}`}>
        
        {/* Store Header & Switcher */}
        <div className={`border-b border-slate-100 shrink-0 transition-all ${isSidebarCollapsed ? 'p-3 flex flex-col items-center' : 'p-3.5'}`}>
          {!isSidebarCollapsed ? (
            <div className="flex items-center justify-between w-full gap-2 p-2 bg-slate-50 rounded-2xl border border-slate-200/70 shadow-2xs hover:border-slate-300 transition-all group">
              <div className="flex items-center gap-3 min-w-0">
                {settings?.logo ? (
                  <img src={settings.logo} alt="Logo" className="w-9 h-9 rounded-xl object-contain border border-slate-200 shrink-0 bg-white p-1" />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-slate-950 text-white flex items-center justify-center shrink-0 shadow-md shadow-slate-900/15 ring-1 ring-[#fbd700]/40 group-hover:scale-105 transition-transform">
                    <Store className="w-4.5 h-4.5 text-[#fbd700]" />
                  </div>
                )}
                <div className="truncate text-right min-w-0">
                  <h2 className="text-xs font-black text-slate-900 truncate leading-tight">
                    {settings?.storeName || settings?.siteName || 'شركة AZAI'}
                  </h2>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#fbd700]" />
                    <span className="text-[10px] font-extrabold text-slate-500 truncate">AZAI Pro Admin</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsSidebarCollapsed(true)}
                className="p-1.5 hover:bg-white rounded-xl text-slate-400 hover:text-slate-700 transition-colors shrink-0 cursor-pointer shadow-2xs"
                title="تصغير القائمة"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-10 h-10 rounded-2xl bg-slate-950 text-white flex items-center justify-center shadow-md shadow-slate-900/15 ring-1 ring-[#fbd700]/40">
                <Store className="w-5 h-5 text-[#fbd700]" />
              </div>
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed(false)}
                className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                title="توسيع القائمة"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Soft UI Domain Filter Control (Only if multiple domains accessible) */}
        {!isSidebarCollapsed && accessibleDomainKeys.length > 1 && (
          <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-1 bg-slate-200/60 p-1 rounded-2xl text-[10px] font-extrabold shadow-inner">
              <button
                onClick={() => setActiveDomainFilter('ALL')}
                className={`flex-1 py-1.5 rounded-xl transition-all text-center cursor-pointer ${
                  activeDomainFilter === 'ALL' ? 'bg-slate-900 text-white shadow-sm font-black' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                الكل
              </button>
              {accessibleDomainKeys.map(key => {
                const dom = DOMAINS_CONFIG[key];
                return (
                  <button
                    key={key}
                    onClick={() => setActiveDomainFilter(key)}
                    className={`flex-1 py-1.5 rounded-xl transition-all text-center cursor-pointer ${
                      activeDomainFilter === key ? dom.theme.tabActiveBg : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {dom.badgeText}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Navigation Section Items Tree */}
        <div className={`flex-grow py-3 space-y-3 custom-scrollbar transition-all overflow-y-auto ${isSidebarCollapsed ? 'px-2' : 'px-3'}`}>
          {/* Main Dashboard Link (Home / الرئيسية - Admin only) */}
          {canAccessOverview && (
            <div className="space-y-1">
              <NavLink
                to="."
                end
                className={({ isActive }) => `
                  w-full flex items-center rounded-2xl font-extrabold text-xs transition-all relative group
                  ${isActive ? 'bg-slate-900 text-white shadow-md shadow-slate-900/15' : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'}
                  ${isSidebarCollapsed ? 'justify-center p-3' : 'px-3.5 py-2.5 gap-3'}
                `}
                onMouseEnter={(e) => {
                  if (isSidebarCollapsed) setHoveredItem({ label: overviewNavItem.label, rect: e.currentTarget.getBoundingClientRect() });
                }}
                onMouseLeave={() => setHoveredItem(null)}
              >
                {({ isActive }) => (
                  <>
                    <Gauge className={`w-4.5 h-4.5 shrink-0 ${isActive ? 'text-[#fbd700]' : 'text-slate-500 group-hover:text-slate-800'}`} />
                    {!isSidebarCollapsed && <span>{overviewNavItem.label}</span>}
                  </>
                )}
              </NavLink>
            </div>
          )}

          {/* Domain Category Trees */}
          {domainKeys.map((domainKey) => {
            const domain = DOMAINS_CONFIG[domainKey];
            const hasAccess = hasDomainAccess(user?.role, domainKey);
            if (!hasAccess) return null;
            if (activeDomainFilter !== 'ALL' && activeDomainFilter !== domainKey) return null;

            const isStaff = user?.role === 'DESIGNER' || user?.role === 'VIDEO_EDITOR' || user?.role === 'CONTENT_WRITER';
            const domainTitle = isStaff
              ? (user?.role === 'DESIGNER' ? 'مساحة عمل المصمم المعتمد' : user?.role === 'VIDEO_EDITOR' ? 'مساحة عمل المونتاج والريلز' : 'مساحة عمل كاتب المحتوى')
              : domain.title;
            const domainBadge = isStaff
              ? (user?.role === 'DESIGNER' ? '🎨 المصمم' : user?.role === 'VIDEO_EDITOR' ? '🎬 المونتاج' : '✍️ الكاتب')
              : domain.badgeText;

            return (
              <div key={domainKey} className="space-y-1.5">
                {!isSidebarCollapsed && (
                  <div className="flex items-center justify-between px-2.5 pt-1 text-[9px] font-black uppercase tracking-wider text-slate-400">
                    <span className={isStaff ? 'text-slate-900 font-black' : domain.theme.headerTitleColor}>{domainTitle}</span>
                    <span className={`px-1.5 py-0.5 rounded-md border text-[8px] font-extrabold ${domain.theme.headerBadgeBg}`}>
                      {domainBadge}
                    </span>
                  </div>
                )}

                {domain.items.map(item => {
                  const isPermitted = hasDomainPermission(user?.role, item.permission);
                  if (!isPermitted) return null;

                  const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
                  const activeParent = isItemOrSubActive(item);
                  const isExpanded = expandedTreeItems[item.id] ?? activeParent;
                  const ItemIcon = item.icon;

                  if (isSidebarCollapsed) {
                    const firstEnabledSub = item.subItems?.find(s => !s.disabled) || item.subItems?.[0];
                    return (
                      <NavLink
                        key={item.id}
                        to={hasSubItems ? (firstEnabledSub?.path || item.path) : item.path}
                        className={({ isActive }) => `
                          w-full flex items-center justify-center p-3 rounded-2xl font-bold text-xs transition-all relative
                          ${isActive || activeParent ? domain.theme.itemActiveBg : `text-slate-600 ${domain.theme.itemHoverBg}`}
                        `}
                        onMouseEnter={(e) => {
                          setHoveredItem({ label: item.label, rect: e.currentTarget.getBoundingClientRect() });
                        }}
                        onMouseLeave={() => setHoveredItem(null)}
                      >
                        {({ isActive }) => (
                          <ItemIcon className={`w-4.5 h-4.5 shrink-0 ${isActive || activeParent ? domain.theme.itemActiveIconColor : domain.theme.itemIconColor}`} />
                        )}
                      </NavLink>
                    );
                  }

                  if (hasSubItems) {
                    return (
                      <div key={item.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={(e) => toggleTreeItem(item.id, e)}
                          className={`
                            w-full flex items-center justify-between rounded-2xl font-extrabold text-xs transition-all relative px-3.5 py-2.5 cursor-pointer
                            ${activeParent ? domain.theme.itemActiveBg : `text-slate-600 ${domain.theme.itemHoverBg}`}
                          `}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <ItemIcon className={`w-4 h-4 shrink-0 ${activeParent ? domain.theme.itemActiveIconColor : domain.theme.itemIconColor}`} />
                            <span className="truncate">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.badge && (
                              <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[8px] font-extrabold rounded">
                                {item.badge}
                              </span>
                            )}
                            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                          </div>
                        </button>

                        {isExpanded && (
                          <div className={`mr-4 pr-2.5 border-r-2 ${domain.theme.subTreeBorder} space-y-1 my-1`}>
                            {item.subItems!.map(sub => {
                              const SubIcon = sub.icon || GraduationCap;
                              const isActive = isSubPathActive(sub.path);

                              if (sub.disabled) {
                                return (
                                  <div
                                    key={sub.id}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold bg-slate-100/80 text-slate-400 cursor-not-allowed select-none opacity-80"
                                    title="هذا القسم قيد التطوير"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <SubIcon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                                      <span className="truncate line-through decoration-slate-300">{sub.label}</span>
                                    </div>
                                    <span className="px-1.5 py-0.5 bg-amber-500 text-white text-[9px] font-extrabold rounded shrink-0">
                                      قريباً
                                    </span>
                                  </div>
                                );
                              }

                              return (
                                <NavLink
                                  key={sub.id}
                                  to={sub.path}
                                  className={`
                                    w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all
                                    ${isActive ? domain.theme.subItemActiveBg : `text-slate-600 ${domain.theme.subItemHoverBg}`}
                                  `}
                                >
                                  <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isActive ? domain.theme.itemActiveIconColor : domain.theme.subItemIconColor}`} />
                                  <span className="truncate">{sub.label}</span>
                                </NavLink>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      className={({ isActive }) => `
                        w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl font-extrabold text-xs transition-all relative
                        ${isActive ? domain.theme.itemActiveBg : `text-slate-600 ${domain.theme.itemHoverBg}`}
                      `}
                      onMouseEnter={(e) => {
                        if (isSidebarCollapsed) setHoveredItem({ label: item.label, rect: e.currentTarget.getBoundingClientRect() });
                      }}
                      onMouseLeave={() => setHoveredItem(null)}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ItemIcon className={`w-4 h-4 shrink-0 ${isItemOrSubActive(item) ? domain.theme.itemActiveIconColor : domain.theme.itemIconColor}`} />
                        {!isSidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </div>
                      {!isSidebarCollapsed && item.badge && (
                        <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 text-[8px] font-extrabold rounded shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer (Shopify Settings & User Card) */}
        <div className={`border-t border-slate-100 shrink-0 bg-slate-50/70 transition-all ${isSidebarCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3 space-y-2'}`}>
          {!isSidebarCollapsed ? (
            <>
              {/* Fixed Settings Direct Link (Admin only) */}
              {canAccessOverview && (
                <NavLink
                  to="settings"
                  className={({ isActive }) => `
                    w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl font-extrabold text-xs transition-all
                    ${isActive ? 'bg-slate-900 text-white shadow-md' : 'text-slate-700 bg-white border border-slate-200/80 hover:bg-slate-100/70 shadow-2xs'}
                  `}
                >
                  <div className="flex items-center gap-2.5">
                    <Settings2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>إعدادات لوحة التحكم</span>
                  </div>
                  <span className="text-[10px] bg-slate-100 font-bold px-1.5 py-0.5 rounded text-slate-500">النظام</span>
                </NavLink>
              )}

              {/* User Identity Mini Card */}
              <div className="flex items-center justify-between p-2 bg-white rounded-2xl border border-slate-200/60 shadow-2xs w-full">
                <div className="flex items-center gap-2.5 min-w-0">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-xl object-cover border border-slate-200 shrink-0" />
                  ) : (
                    <div className="w-8 h-8 bg-amber-400/20 text-amber-950 rounded-xl flex items-center justify-center font-black text-xs shrink-0 border border-amber-400/40">
                      {user?.name?.slice(0, 2).toUpperCase() || 'AZ'}
                    </div>
                  )}
                  <div className="truncate text-right">
                    <p className="text-xs font-black text-slate-800 truncate leading-tight">{user?.name || roleInfo.label}</p>
                    <p className="text-[9px] text-amber-700 font-extrabold truncate mt-0.5">{roleInfo.label} • {roleInfo.code}</p>
                  </div>
                </div>

                <button 
                  onClick={handleLogout}
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              {canAccessOverview && (
                <NavLink
                  to="settings"
                  className={({ isActive }) => `
                    w-10 h-10 flex items-center justify-center rounded-xl transition-all
                    ${isActive ? 'bg-slate-900 text-emerald-400' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'}
                  `}
                  title="الإعدادات"
                >
                  <Settings2 className="w-4 h-4" />
                </NavLink>
              )}
              <button
                onClick={handleLogout}
                className="w-10 h-10 flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-all cursor-pointer shadow-2xs"
                title="تسجيل الخروج"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main onScroll={handleScroll} className="flex-1 min-w-0 flex flex-col h-full w-full overflow-y-auto overflow-x-hidden relative bg-[#f4f6f9]">
        
        {/* Soft UI Top Header Navbar (Shopify Style) */}
        <header
          className={`sticky top-0 z-40 transition-all duration-300 ${
            isScrolled
              ? 'bg-white/98 backdrop-blur-xl border-b border-slate-200/80 py-2.5 px-3 sm:px-6 lg:px-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)]'
              : 'bg-[#f4f6f9] border-b border-slate-200/60 py-3 px-3 sm:px-6 lg:px-8'
          }`}
        >
          <div className="flex items-center justify-between gap-3 max-w-[1700px] mx-auto w-full">
            
            {/* Left Section: Mobile Menu Trigger + Breadcrumb + Page Title */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <button 
                className="p-2 text-slate-700 hover:bg-white hover:shadow-2xs border border-transparent hover:border-slate-200 lg:hidden rounded-2xl transition-all cursor-pointer shrink-0 active:scale-95"
                onClick={() => setIsSidebarOpen(true)}
                title="فتح القائمة الرئيسية"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="min-w-0 flex flex-col">
                {/* Domain & Hierarchy Pill */}
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-400 font-extrabold mb-0.5">
                  <span className="hidden sm:inline-flex items-center gap-1 text-slate-600 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                    <span>شركة AZAI</span>
                  </span>
                  <span className="hidden sm:inline text-slate-300">/</span>
                  <span className="px-2.5 py-0.5 bg-white border border-slate-200/80 rounded-full font-black text-[10px] text-slate-700 shadow-2xs truncate flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#fbd700]" />
                    <span>{breadcrumb.domain}</span>
                  </span>
                </div>

                {/* Page Heading */}
                <h1 className="text-sm sm:text-base md:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2 truncate">
                  <span className="truncate">{breadcrumb.page}</span>
                </h1>
              </div>
            </div>

            {/* Right Section: Quick Actions, Notifications & User Avatar Menu */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Quick Search Icon Button */}
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="p-2 text-slate-600 bg-white/80 hover:bg-white border border-slate-200/80 hover:border-slate-300 rounded-2xl transition-all shadow-2xs cursor-pointer active:scale-95"
                title="البحث السريع (Ctrl+K)"
              >
                <Search className="w-4.5 h-4.5" />
              </button>

              {/* Live Notifications Bell Dropdown */}
              <div className="relative" ref={notificationsRef}>
                <button
                  onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                  className={`p-2 rounded-2xl transition-all cursor-pointer active:scale-95 relative border ${
                    isNotificationsOpen ? 'bg-white border-emerald-400 text-emerald-600 shadow-2xs' : 'bg-white/80 border-slate-200/80 text-slate-600 hover:bg-white'
                  }`}
                  title="التنبيهات والرسائل الإدارية"
                >
                  <Bell className="w-4.5 h-4.5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center ring-2 ring-white shadow-xs animate-pulse">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {isNotificationsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                      className="fixed inset-x-3 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:left-0 sm:mt-2 sm:w-96 bg-white border border-slate-200/90 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.12)] z-50 overflow-hidden text-right"
                    >
                      {/* Header bar */}
                      <div className="p-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-slate-900">التنبيهات اللحظية</span>
                          {unreadCount > 0 ? (
                            <span className="px-2 py-0.5 bg-rose-50 text-rose-600 border border-rose-100 text-[10px] font-black rounded-full">
                              {unreadCount} غير مقروءة
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] font-extrabold rounded-full">
                              الكل مقروء
                            </span>
                          )}
                        </div>

                        {/* Top Controls */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={toggleNotificationSound}
                            className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                              isSoundEnabled ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-100 border-slate-200 text-slate-400'
                            }`}
                            title={isSoundEnabled ? 'صوت التنبيهات مفعّل' : 'صوت التنبيهات مكتوم'}
                          >
                            {isSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => fetchNotifications(true)}
                            disabled={notifLoading}
                            className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-600 transition-all cursor-pointer shadow-2xs"
                            title="تحديث التنبيهات الآن"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${notifLoading ? 'animate-spin text-emerald-600' : ''}`} />
                          </button>

                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllNotificationsAsRead}
                              className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-emerald-700 font-extrabold text-[10px] flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                              title="تحديد الكل كمقروء"
                            >
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="hidden sm:inline">قراءة الكل</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Filter Tabs */}
                      <div className="p-2 bg-slate-100/60 border-b border-slate-100 flex items-center gap-1 overflow-x-auto custom-scrollbar">
                        <button
                          onClick={() => setNotifCategoryFilter('ALL')}
                          className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-black whitespace-nowrap transition-all cursor-pointer ${
                            notifCategoryFilter === 'ALL' ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200/80'
                          }`}
                        >
                          الكل ({notifications.length})
                        </button>
                        <button
                          onClick={() => setNotifCategoryFilter('ORDER')}
                          className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-black whitespace-nowrap transition-all cursor-pointer ${
                            notifCategoryFilter === 'ORDER' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200/80'
                          }`}
                        >
                          الطلبات
                        </button>
                        <button
                          onClick={() => setNotifCategoryFilter('MESSAGE')}
                          className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-black whitespace-nowrap transition-all cursor-pointer ${
                            notifCategoryFilter === 'MESSAGE' ? 'bg-sky-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200/80'
                          }`}
                        >
                          الرسائل
                        </button>
                        <button
                          onClick={() => setNotifCategoryFilter('AUDIT')}
                          className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-black whitespace-nowrap transition-all cursor-pointer ${
                            notifCategoryFilter === 'AUDIT' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200/80'
                          }`}
                        >
                          السجلات
                        </button>
                      </div>

                      {/* Notifications List */}
                      <div className="py-1 space-y-1 max-h-80 overflow-y-auto custom-scrollbar p-2">
                        {notifLoading && filteredNotifications.length === 0 ? (
                          <div className="p-6 space-y-3">
                            <div className="h-10 bg-slate-100 rounded-2xl animate-pulse" />
                            <div className="h-10 bg-slate-100 rounded-2xl animate-pulse" />
                            <div className="h-10 bg-slate-100 rounded-2xl animate-pulse" />
                          </div>
                        ) : filteredNotifications.length === 0 ? (
                          <div className="p-8 text-center text-slate-400 font-bold text-xs flex flex-col items-center justify-center gap-2">
                            <BellOff className="w-8 h-8 text-slate-300" />
                            <span>لا توجد تنبيهات متطابقة حالياً</span>
                          </div>
                        ) : (
                          filteredNotifications.map((notif) => {
                            const NotifIcon = notif.icon;
                            return (
                              <button
                                key={notif.id}
                                onClick={() => markSingleNotificationAsRead(notif.id, notif.link)}
                                className={`w-full p-2.5 rounded-2xl transition-all border text-right flex items-start gap-3 group cursor-pointer ${
                                  notif.unread 
                                    ? 'bg-slate-50/90 border-slate-200/80 shadow-2xs hover:bg-emerald-50/40 hover:border-emerald-200' 
                                    : 'bg-white border-transparent hover:bg-slate-50'
                                }`}
                              >
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5 ${notif.iconBgStyle}`}>
                                  <NotifIcon className="w-4.5 h-4.5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-1 mb-0.5">
                                    <div className="flex items-center gap-1.5 truncate">
                                      {notif.unread && (
                                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                      )}
                                      <p className="text-xs font-black text-slate-900 truncate">{notif.title}</p>
                                    </div>
                                    <span className="text-[9px] font-bold text-slate-400 shrink-0 flex items-center gap-1">
                                      <Clock className="w-2.5 h-2.5" />
                                      {notif.timeAgo}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-bold text-slate-500 line-clamp-2 leading-relaxed">{notif.desc}</p>
                                  <div className="mt-1.5 flex items-center justify-between">
                                    <span className={`px-2 py-0.5 rounded-md border text-[9px] font-extrabold ${notif.badgeStyle}`}>
                                      {notif.categoryLabel}
                                    </span>
                                    <span className="text-[10px] font-extrabold text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                                      عرض التفاصيل
                                      <ChevronLeft className="w-3 h-3" />
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>

                      {/* Dropdown Footer Links */}
                      <div className="p-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs font-black">
                        <Link 
                          to="/admin/activity" 
                          onClick={() => setIsNotificationsOpen(false)}
                          className="text-slate-600 hover:text-slate-900 flex items-center gap-1 transition-colors"
                        >
                          <Activity className="w-3.5 h-3.5 text-indigo-600" />
                          <span>سجل الأنشطة</span>
                        </Link>

                        <Link 
                          to="/admin/messages" 
                          onClick={() => setIsNotificationsOpen(false)}
                          className="text-emerald-600 hover:text-emerald-700 flex items-center gap-1 transition-colors"
                        >
                          <span>صندوق الرسائل</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Admin / Super Admin Clear All Cache Button */}
              {(user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN') && (
                <button
                  type="button"
                  onClick={() => setShowPurgeModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-linear-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-2xl text-xs font-black shadow-xs hover:shadow-md transition-all active:scale-95 cursor-pointer"
                  title="حذف كل التخزين المؤقت (Cache) للنظام بالكامل"
                >
                  <Flame className="w-4 h-4 animate-pulse shrink-0" />
                  <span className="hidden md:inline">حذف الكاش</span>
                </button>
              )}

              {/* View Online Store Link (Icon Only) */}
              <Link
                to="/"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 bg-white/80 hover:bg-white border border-slate-200/80 hover:border-slate-300 text-slate-600 rounded-2xl transition-all shadow-2xs active:scale-95 cursor-pointer flex items-center justify-center"
                title="معاينة المتجر"
              >
                <ExternalLink className="w-4.5 h-4.5" />
              </Link>

              {/* User Avatar Profile Menu Dropdown */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className={`flex items-center gap-2 p-1.5 rounded-2xl transition-all cursor-pointer active:scale-95 border ${
                    isUserMenuOpen
                      ? 'bg-white border-emerald-400 shadow-2xs'
                      : 'bg-white/80 border-slate-200/80 hover:bg-white'
                  }`}
                  title="حساب المدير"
                >
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-xl object-cover shrink-0 border border-slate-200" />
                  ) : (
                    <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs">
                      {user?.name?.charAt(0) || 'A'}
                    </div>
                  )}
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* User Dropdown Menu Popover */}
                <AnimatePresence>
                  {isUserMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.15, ease: 'easeOut' }}
                      className="fixed left-3 top-16 sm:top-auto sm:absolute sm:left-0 sm:mt-2 w-[calc(100vw-1.5rem)] max-w-[270px] sm:w-64 bg-white border border-slate-200/90 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.1)] z-50 p-2 overflow-hidden"
                    >
                      {/* User Card Header */}
                      <div className="p-3 bg-slate-900 rounded-2xl text-white mb-2 shadow-sm relative overflow-hidden">
                        <div className="flex items-center gap-3 relative z-10">
                          {user?.avatar ? (
                            <img src={user.avatar} alt={user.name} className="w-10 h-10 rounded-xl object-cover border border-slate-700" />
                          ) : (
                            <div className="w-10 h-10 bg-emerald-500 text-slate-950 rounded-xl flex items-center justify-center font-black text-sm">
                              {user?.name?.charAt(0) || 'A'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-black truncate">{user?.name || roleInfo.label}</p>
                            <p className="text-[10px] text-slate-300 font-bold truncate">{user?.email}</p>
                            <span className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-extrabold border ${roleInfo.badgeColor}`}>
                              {roleInfo.label} ({roleInfo.code})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Dropdown Quick Options */}
                      <div className="space-y-1">
                        <Link
                          to="/admin/profile"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <User className="w-4 h-4 text-emerald-600" />
                          <span>الملف الشخصي والأمان</span>
                        </Link>

                        {canAccessOverview && (
                          <Link
                            to="/admin/settings"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Settings className="w-4 h-4 text-indigo-600" />
                            <span>إعدادات النظام</span>
                          </Link>
                        )}

                        {(user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN') && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              setShowPurgeModal(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer text-right"
                          >
                            <Flame className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>حذف الكاش بالكامل</span>
                          </button>
                        )}

                        <div className="my-1 border-t border-slate-100" />

                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            handleLogout();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-black text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-rose-600" />
                          <span>تسجيل الخروج</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        {/* View Outlet Container */}
        <div className="p-3 sm:p-6 md:p-8 flex-grow relative max-w-[1700px] w-full min-w-0 mx-auto">
          <Outlet />
        </div>
      </main>

      {/* Global Cache Purge Confirmation Modal */}
      <Portal>
        <AnimatePresence>
          {showPurgeModal && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" dir="rtl">
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-amber-100 text-amber-600 rounded-2xl shrink-0">
                    <Flame className="w-6 h-6 animate-bounce" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 text-base">تفريغ وحذف الكاش بالكامل</h3>
                    <p className="text-xs text-slate-500 font-bold">تطهير التخزين المؤقت للنظام بدون أي استثناء</p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 font-medium leading-relaxed bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/60">
                  سيتم مسح كاش كافة الإعدادات، المنتجات، التصنيفات، العروض، التحليلات، وحسابات الضرائب في الخادم والمتصفح لضمان أن كل البيانات تعمل بحالتها الحقيقية المباشرة من قاعدة البيانات.
                </p>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPurgeModal(false)}
                    disabled={isPurgingCache}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleGlobalPurge}
                    disabled={isPurgingCache}
                    className="px-5 py-2.5 bg-linear-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-black rounded-xl shadow-md shadow-amber-500/25 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isPurgingCache ? 'animate-spin' : ''}`} />
                    <span>{isPurgingCache ? 'جاري الحذف والتطهير...' : 'تأكيد وحذف كل الكاش'}</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </Portal>

      {/* Floating Tooltip for Collapsed Desktop Sidebar */}
      {hoveredItem && (
        <div 
          style={{
            position: 'fixed',
            top: hoveredItem.rect.top + hoveredItem.rect.height / 2,
            right: window.innerWidth - hoveredItem.rect.right + hoveredItem.rect.width + 12,
            transform: 'translateY(-50%)',
          }}
          className="z-[60] px-3 py-1.5 bg-slate-900 text-white text-xs font-black rounded-xl shadow-2xl border border-slate-800 pointer-events-none whitespace-nowrap"
          dir="rtl"
        >
          {hoveredItem.label}
        </div>
      )}
    </div>
  );
};
