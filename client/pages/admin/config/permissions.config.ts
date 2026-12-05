import { 
  ShoppingCart, Package, FolderTree, Sparkles, BadgePercent, Coins, BarChart3,
  GraduationCap, BookOpenCheck, Milestone, BrainCircuit, Medal, Star, UserCheck,
  FolderKanban, Clapperboard, FileCode2, Tv2, Server, Fingerprint, Radar, Radio,
  Monitor, ShieldX, Globe2, UserCog, MessageSquareText, History, Share2, Settings2,
  Globe, Palette, CirclePower, Percent, CreditCard, Activity as ActivityIcon, UploadCloud,
  Users, PenTool, Briefcase, CalendarDays, Megaphone, KeyRound, ShieldCheck, ClipboardList,
  SendHorizontal
} from 'lucide-react';

export type AdminDomainKey = 'STORE' | 'LMS' | 'SYSTEM';

export type AdminPermission =
  // Store Domain Permissions
  | 'store:orders:manage'
  | 'store:customers:manage'
  | 'store:employees:manage'
  | 'store:products:manage'
  | 'store:categories:manage'
  | 'store:offers:manage'
  | 'store:coupons:manage'
  | 'store:finance:read'
  // Staff Workspace Dashboards
  | 'workspace:designer:read'
  | 'workspace:editor:read'
  | 'workspace:writer:read'
  | 'workspace:ads:read'
  // Customer Data & Content Domain Permissions (Granular RBAC)
  | 'content:data:read'
  | 'content:designs:manage'
  | 'content:reels:manage'
  | 'content:ads:manage'
  // LMS Domain Permissions
  | 'lms:courses:manage'
  | 'lms:reviews:manage'
  | 'lms:enrollments:manage'
  | 'lms:vaas:manage'
  | 'lms:sessions:revoke'
  | 'lms:logs:read'
  | 'lms:assets:manage'
  | 'lms:entitlements:manage'
  | 'lms:certificates:manage'
  | 'lms:analytics:read'
  // Global System Domain Permissions
  | 'system:users:manage'
  | 'system:rbac:manage'
  | 'system:config:write'
  | 'system:infra:manage'
  | 'system:logs:read';

export interface DomainSubNavItem {
  id: string;
  label: string;
  icon?: any;
  path: string;
  permission?: AdminPermission;
  badge?: string;
  disabled?: boolean;
}

export interface DomainNavItem {
  id: string;
  label: string;
  icon: any;
  path: string;
  permission: AdminPermission;
  badge?: string;
  subItems?: DomainSubNavItem[];
}

export interface DomainTheme {
  primary: string;
  headerTitleColor: string;
  tabActiveBg: string;
  headerBadgeBg: string;
  itemActiveBg: string;
  itemHoverBg: string;
  itemIconColor: string;
  itemActiveIconColor: string;
  subTreeBorder: string;
  subItemActiveBg: string;
  subItemHoverBg: string;
  subItemIconColor: string;
}

export interface DomainConfig {
  key: AdminDomainKey;
  title: string;
  englishTitle: string;
  description: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
  theme: DomainTheme;
  items: DomainNavItem[];
}

// Role-to-Permissions Mapping (Least Privilege Principle)
export const ROLE_PERMISSIONS: Record<string, AdminPermission[]> = {
  SUPER_ADMIN: [
    'store:orders:manage',
    'store:customers:manage',
    'store:employees:manage',
    'store:products:manage',
    'store:categories:manage',
    'store:offers:manage',
    'store:coupons:manage',
    'store:finance:read',
    'workspace:designer:read',
    'workspace:editor:read',
    'workspace:writer:read',
    'workspace:ads:read',
    'content:data:read',
    'content:designs:manage',
    'content:reels:manage',
    'content:ads:manage',
    'lms:courses:manage',
    'lms:reviews:manage',
    'lms:enrollments:manage',
    'lms:vaas:manage',
    'lms:sessions:revoke',
    'lms:logs:read',
    'lms:assets:manage',
    'lms:entitlements:manage',
    'lms:certificates:manage',
    'lms:analytics:read',
    'system:users:manage',
    'system:rbac:manage',
    'system:config:write',
    'system:infra:manage',
    'system:logs:read',
  ],
  ADMIN: [
    'store:orders:manage',
    'store:customers:manage',
    'store:employees:manage',
    'store:products:manage',
    'store:categories:manage',
    'store:offers:manage',
    'store:coupons:manage',
    'store:finance:read',
    'workspace:designer:read',
    'workspace:editor:read',
    'workspace:writer:read',
    'workspace:ads:read',
    'content:data:read',
    'content:designs:manage',
    'content:reels:manage',
    'content:ads:manage',
    'lms:courses:manage',
    'lms:reviews:manage',
    'lms:enrollments:manage',
    'lms:vaas:manage',
    'lms:sessions:revoke',
    'lms:logs:read',
    'lms:assets:manage',
    'lms:entitlements:manage',
    'lms:certificates:manage',
    'lms:analytics:read',
    'system:users:manage',
    'system:rbac:manage',
    'system:config:write',
    'system:infra:manage',
    'system:logs:read',
  ],
  DESIGNER: [
    'workspace:designer:read',
    'content:data:read',
    'content:designs:manage',
  ],
  VIDEO_EDITOR: [
    'workspace:editor:read',
    'content:data:read',
    'content:reels:manage',
  ],
  CONTENT_WRITER: [
    'workspace:writer:read',
    'content:data:read',
    'content:designs:manage',
    'content:reels:manage',
    'content:ads:manage',
  ],
  ADS_SPECIALIST: [
    'workspace:ads:read',
    'content:data:read',
    'content:ads:manage',
  ],
  CLIENT: [],
};

export const DOMAINS_CONFIG: Record<AdminDomainKey, DomainConfig> = {
  STORE: {
    key: 'STORE',
    title: 'إدارة المتجر والعملاء',
    englishTitle: 'AZAI Store & Clients Domain',
    description: 'المنتجات، قاعدة العملاء، الطلبات، الكوبونات، والمبيعات المالية',
    accentColor: 'amber',
    badgeBg: 'bg-amber-400/15 border-amber-400/30 text-amber-900 font-extrabold',
    badgeText: 'المتجر وAZAI',
    theme: {
      primary: 'amber',
      headerTitleColor: 'text-amber-800 font-black',
      tabActiveBg: 'bg-[#fbd700] text-slate-950 font-black shadow-md shadow-amber-400/30 ring-1 ring-amber-400/50',
      headerBadgeBg: 'bg-amber-100 border-amber-300 text-amber-900 font-extrabold',
      itemActiveBg: 'bg-amber-500/15 text-slate-950 border-r-4 border-[#fbd700] font-black shadow-2xs',
      itemHoverBg: 'hover:bg-amber-50/80 hover:text-slate-950',
      itemIconColor: 'text-amber-600',
      itemActiveIconColor: 'text-amber-700',
      subTreeBorder: 'border-amber-400/60',
      subItemActiveBg: 'bg-amber-200/50 text-slate-950 font-black border-r-2 border-[#fbd700] shadow-2xs',
      subItemHoverBg: 'hover:bg-amber-50/90 hover:text-slate-950',
      subItemIconColor: 'text-amber-600',
    },
    items: [
      { id: 'store-analytics', label: 'لوحة المتجر', icon: BarChart3, path: 'store-analytics', permission: 'store:finance:read' },
      { id: 'orders', label: 'الطلبات والمبيعات', icon: ShoppingCart, path: 'orders', permission: 'store:orders:manage' },
      { id: 'customers', label: 'قاعدة العملاء / إدارة العملاء', icon: Users, path: 'customers', permission: 'store:customers:manage' },
      { id: 'employees', label: 'الموظفين', icon: Briefcase, path: 'employees', permission: 'store:employees:manage' },
      { id: 'designer-dashboard', label: 'لوحة تحكم المصمم', icon: Palette, path: 'designer-dashboard', permission: 'workspace:designer:read' },
      { id: 'editor-dashboard', label: 'لوحة تحكم المونتاج والريلز', icon: Clapperboard, path: 'editor-dashboard', permission: 'workspace:editor:read' },
      { id: 'writer-dashboard', label: 'لوحة تحكم كاتب المحتوى', icon: PenTool, path: 'writer-dashboard', permission: 'workspace:writer:read' },
      { id: 'ads-dashboard', label: 'لوحة تحكم مختص الإعلانات', icon: Megaphone, path: 'ads-dashboard', permission: 'workspace:ads:read' },
      { id: 'customer-data', label: 'بيانات ومحتوى العملاء', icon: FolderKanban, path: 'customer-data', permission: 'content:data:read' },
      { id: 'publishing-schedule', label: 'جدول النشر والتوزيع الذكي', icon: CalendarDays, path: 'publishing-schedule', permission: 'content:data:read', badge: 'جدولة' },
      { id: 'staff-reports', label: 'تقارير أداء الموظفين', icon: SendHorizontal, path: 'staff-reports', permission: 'store:employees:manage', badge: 'فوري' },
      { id: 'products', label: 'كتالوج المنتجات', icon: Package, path: 'products', permission: 'store:products:manage' },
      { id: 'categories', label: 'تصنيفات المنتجات', icon: FolderTree, path: 'categories', permission: 'store:categories:manage' },
      { id: 'offers', label: 'العروض الحصرية', icon: Sparkles, path: 'offers', permission: 'store:offers:manage' },
      { id: 'coupons', label: 'تخفيضات الكوبونات', icon: BadgePercent, path: 'coupons', permission: 'store:coupons:manage' },
      { id: 'finance', label: 'التقارير المالية', icon: Coins, path: 'finance', permission: 'store:finance:read' },
    ],
  },
  LMS: {
    key: 'LMS',
    title: 'المنصة التعليمية',
    englishTitle: 'LMS Educational Domain',
    description: 'الدورات، المساقات، استحقاقات الطلاب، الأصول الرقمية، والبث المحمي VaaS',
    accentColor: 'indigo',
    badgeBg: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-600',
    badgeText: 'التعليم',
    theme: {
      primary: 'indigo',
      headerTitleColor: 'text-indigo-600 font-black',
      tabActiveBg: 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25 ring-1 ring-indigo-500/30',
      headerBadgeBg: 'bg-indigo-50 border-indigo-200 text-indigo-700 font-extrabold',
      itemActiveBg: 'bg-indigo-50/90 text-indigo-950 border-r-4 border-indigo-600 font-extrabold shadow-2xs',
      itemHoverBg: 'hover:bg-indigo-50/60 hover:text-indigo-900',
      itemIconColor: 'text-indigo-500/90',
      itemActiveIconColor: 'text-indigo-600',
      subTreeBorder: 'border-indigo-300/80',
      subItemActiveBg: 'bg-indigo-100/70 text-indigo-950 font-black border-r-2 border-indigo-600 shadow-2xs',
      subItemHoverBg: 'hover:bg-indigo-50/80 hover:text-indigo-900',
      subItemIconColor: 'text-indigo-500',
    },
    items: [
      { id: 'lms-analytics', label: 'لوحة التعليم', icon: BarChart3, path: 'lms-analytics', permission: 'lms:analytics:read' },
      { 
        id: 'lms-curriculum', 
        label: 'المناهج والدورات', 
        icon: GraduationCap, 
        path: 'lms/curriculum', 
        permission: 'lms:courses:manage',
        subItems: [
          { id: 'lms-curriculum-tree', label: 'إدارة الكورسات والدروس', icon: BookOpenCheck, path: 'lms/curriculum/tree', permission: 'lms:courses:manage' },
          { id: 'lms-curriculum-tracks', label: 'مسارات التعلم والمساقات', icon: Milestone, path: 'lms/curriculum/tracks', permission: 'lms:courses:manage' },
          { id: 'lms-curriculum-quizzes', label: 'بنك الأسئلة والاختبارات', icon: BrainCircuit, path: 'lms/curriculum/quizzes', permission: 'lms:courses:manage' },
          { id: 'lms-curriculum-certificates', label: 'قوالب الشهادات والاعتماد', icon: Medal, path: 'lms/curriculum/certificates', permission: 'lms:courses:manage' },
          { id: 'lms-curriculum-reviews', label: 'إدارة تقييمات الدورات', icon: Star, path: 'lms/curriculum/reviews', permission: 'lms:courses:manage' },
        ]
      },
      { 
        id: 'lms-entitlements', 
        label: 'صلاحيات واستحقاقات الطلاب', 
        icon: UserCheck, 
        path: 'lms/entitlements', 
        permission: 'lms:entitlements:manage' 
      },
      { 
        id: 'lms-assets', 
        label: 'مستودع الأصول الرقمية', 
        icon: FolderKanban, 
        path: 'lms/assets', 
        permission: 'lms:assets:manage',
        subItems: [
          { id: 'lms-assets-bunny', label: 'سحابة فيديو Bunny.net (VaaS Stream)', icon: Clapperboard, path: 'lms/assets/bunny', permission: 'lms:assets:manage', badge: 'Bunny' },
          { id: 'lms-assets-platform', label: 'أصول المنصة العامة (Platform Assets)', icon: FileCode2, path: 'lms/assets/platform', permission: 'lms:assets:manage' },
        ]
      },
      { 
        id: 'lms-vaas', 
        label: 'مُشغل البث VaaS', 
        icon: Tv2, 
        path: 'lms/vaas', 
        permission: 'lms:vaas:manage', 
        badge: 'VaaS 2.0',
        subItems: [
          { id: 'lms-vaas-providers', label: 'مزودو البث والشبكات', icon: Server, path: 'lms/vaas/providers-networks', permission: 'lms:vaas:manage' },
          { id: 'lms-vaas-watermark', label: 'قواعد العلامات المائية', icon: Fingerprint, path: 'lms/vaas/watermark-rules', permission: 'lms:vaas:manage' },
        ]
      },
      { 
        id: 'lms-sessions-security', 
        label: 'الجلسات والأمان اللحظي', 
        icon: Radar, 
        path: 'lms/sessions-security', 
        permission: 'lms:sessions:revoke',
        subItems: [
          { id: 'lms-sessions-active', label: 'البث والجلسات الحية النشطة', icon: Radio, path: 'lms/sessions-security/active-sessions', permission: 'lms:sessions:revoke' },
          { id: 'lms-sessions-limits', label: 'حدود الأجهزة المتزامنة', icon: Monitor, path: 'lms/sessions-security/device-limits', permission: 'lms:sessions:revoke' },
          { id: 'lms-sessions-logs', label: 'سجل وإلغاء الجلسات المشبوهة', icon: ShieldX, path: 'lms/sessions-security/suspicious-logs', permission: 'lms:sessions:revoke' },
          { id: 'lms-sessions-ip-alerts', label: 'تنبيهات قفز IP الجغرافي', icon: Globe2, path: 'lms/sessions-security/geo-hopping-alerts', permission: 'lms:sessions:revoke' },
        ]
      },
    ],
  },
  SYSTEM: {
    key: 'SYSTEM',
    title: 'إدارة النظام',
    englishTitle: 'Core System Domain',
    description: 'إدارة المستخدمين، RBAC، الإعدادات، والسجلات الفائقة',
    accentColor: 'sky',
    badgeBg: 'bg-sky-500/10 border-sky-500/20 text-sky-600',
    badgeText: 'النظام',
    theme: {
      primary: 'sky',
      headerTitleColor: 'text-sky-600 font-black',
      tabActiveBg: 'bg-sky-600 text-white shadow-md shadow-sky-500/25 ring-1 ring-sky-500/30',
      headerBadgeBg: 'bg-sky-50 border-sky-200 text-sky-700 font-extrabold',
      itemActiveBg: 'bg-sky-50/90 text-sky-950 border-r-4 border-sky-600 font-extrabold shadow-2xs',
      itemHoverBg: 'hover:bg-sky-50/60 hover:text-sky-900',
      itemIconColor: 'text-sky-500/90',
      itemActiveIconColor: 'text-sky-600',
      subTreeBorder: 'border-sky-300/80',
      subItemActiveBg: 'bg-sky-100/70 text-sky-950 font-black border-r-2 border-sky-600 shadow-2xs',
      subItemHoverBg: 'hover:bg-sky-50/80 hover:text-sky-900',
      subItemIconColor: 'text-sky-500',
    },
    items: [
      { id: 'permissions', label: 'إدارة الصلاحيات واللوحات (RBAC)', icon: KeyRound, path: 'permissions', permission: 'system:rbac:manage', badge: 'أمان' },
      { id: 'users', label: 'إدارة المستخدمين والحسابات', icon: UserCog, path: 'users', permission: 'system:users:manage' },
      { id: 'portfolio', label: 'معرض الأعمال والمشاريع', icon: FolderKanban, path: 'portfolio', permission: 'system:config:write' },
      { id: 'messages', label: 'الوارد ورسائل الدعم', icon: MessageSquareText, path: 'messages', permission: 'system:users:manage' },
      { id: 'activity', label: 'سجل نشاطات النظام', icon: History, path: 'activity', permission: 'system:logs:read' },
      { id: 'social', label: 'روابط والتواصل', icon: Share2, path: 'social', permission: 'system:config:write' },
      { id: 'profile', label: 'الملف الشخصي والأمان', icon: Fingerprint, path: 'profile', permission: 'system:users:manage' },
      { 
        id: 'settings', 
        label: 'إعدادات المنصة الشاملة', 
        icon: Settings2, 
        path: 'settings', 
        permission: 'system:config:write',
        subItems: [
          { id: 'settings-basic', label: 'المعلومات الأساسية', icon: Globe, path: 'settings/basic-info', permission: 'system:config:write' },
          { id: 'settings-appearance', label: 'الهوية والمظهر', icon: Palette, path: 'settings/appearance', permission: 'system:config:write' },
          { id: 'settings-control', label: 'مركز التحكم والطلبات', icon: CirclePower, path: 'settings/control', permission: 'system:config:write' },
          { id: 'settings-tax', label: 'المركز الضريبي', icon: Percent, path: 'settings/tax', permission: 'system:config:write' },
          { id: 'settings-payment', label: 'بوابات الدفع', icon: CreditCard, path: 'settings/payment', permission: 'system:config:write' },
          { id: 'settings-seo', label: 'SEO والربط التقني', icon: ActivityIcon, path: 'settings/seo', permission: 'system:config:write' },
          { id: 'settings-infrastructure', label: 'البنية التحتية والبريد', icon: UploadCloud, path: 'settings/infrastructure', permission: 'system:config:write' },
        ]
      },
    ],
  },
};

/**
 * Helper to verify whether a given user role possesses a specific permission
 */
export function hasDomainPermission(role: string | undefined, permission: AdminPermission): boolean {
  if (!role) return false;
  if (role === 'SUPER_ADMIN') return true;
  const userPermissions = ROLE_PERMISSIONS[role] || [];
  return userPermissions.includes(permission);
}

/**
 * Helper to verify if user has access to at least 1 item in a domain
 */
export function hasDomainAccess(role: string | undefined, domainKey: AdminDomainKey): boolean {
  if (!role) return false;
  if (role === 'SUPER_ADMIN') return true;
  const domain = DOMAINS_CONFIG[domainKey];
  if (!domain) return false;
  return domain.items.some(item => hasDomainPermission(role, item.permission));
}
