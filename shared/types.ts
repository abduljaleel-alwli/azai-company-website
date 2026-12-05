export enum UserRole {
  CLIENT = 'CLIENT',
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  DESIGNER = 'DESIGNER',
  CONTENT_WRITER = 'CONTENT_WRITER',
  VIDEO_EDITOR = 'VIDEO_EDITOR',
  ADS_SPECIALIST = 'ADS_SPECIALIST'
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isApproved: boolean; 
  accountStatus?: 'ACTIVE' | 'SUSPENDED' | 'BANNED';
  phone?: string;
  city?: string;
  address?: string;
  avatar?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  price: number; // Public price
  specialPrice?: number; // Price tailored to current logged in user category
  image: string;
  isFeatured?: boolean;
  
  isOffer?: boolean;
  isFeaturedOffer?: boolean;
  offerPrice?: number;
}

export interface Portfolio {
  id: string;
  title: string;
  description: string;
  image: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  isActive?: boolean;
  sortOrder?: number;
  parentId?: string | null;
}

export interface CartItem {
  productId?: string;
  courseId?: string;
  itemType?: 'PRODUCT' | 'COURSE';
  quantity: number;
}

export enum OrderStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SHIPPED = 'SHIPPED',
  DELIVERING = 'DELIVERING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export const OrderStatusMapping: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'قيد الانتظار (بانتظار الدفع)',
  [OrderStatus.PROCESSING]: 'قيد التنفيذ (تم الدفع بنجاح)',
  [OrderStatus.SHIPPED]: 'تم الشحن',
  [OrderStatus.DELIVERING]: 'قيد التوصيل',
  [OrderStatus.COMPLETED]: 'مكتمل',
  [OrderStatus.CANCELLED]: 'ملغي'
};

export enum PaymentStatus {
  PENDING = 'PENDING',
  AUTHORIZED = 'AUTHORIZED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED'
}

export enum PaymentGateway {
  PAYPAL = 'PAYPAL',
  CYBERSOURCE = 'CYBERSOURCE',
  COD = 'COD'
}

export interface Order {
  id: string;
  orderNumber?: string;
  userId: string;
  user?: { name: string; email: string; phone?: string; };
  items: (CartItem & { historicalItemPrice: number; product?: Product; })[];
  total: number;
  historicalShippingFee: number;
  historicalTax: number;
  discountValue: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentGateway: PaymentGateway;
  transactionId?: string;
  paymentReference?: string;
  version: number;
  createdAt: string;
}

export interface Message {
  id: string;
  name: string;
  email: string;
  subject: string;
  content: string;
  isRead: boolean;
  replies: { content: string; date: string }[];
  createdAt: string;
}

export interface SiteSettings {
  siteName: string;
  phone: string;
  email: string;
  address: string;
  socialLinks: any;
  visitorsCount?: number;
  socialClicks?: number;
  logo?: string;
  favicon?: string;
  
  metaDescription?: string;
  metaKeywords?: string;
  
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  allowNewRegistrations?: boolean;
  pauseOrders?: boolean;
  globalShippingFee?: number;
  freeShippingThreshold?: number;
  isFreeShippingThresholdEnabled?: boolean;
  enableCod?: boolean;
  enablePaypal?: boolean;
  enableCybersource?: boolean;
  
  googleAnalyticsId?: string;
  facebookPixelId?: string;
  
  themePrimaryColor?: string;
  defaultCurrency?: string;
  defaultCurrencySymbol?: string;
}

export type CustomerStatus = 'جاري' | 'متوقف' | 'مجدد';

export interface ManagedCustomer {
  id: string;
  name: string;
  phone: string;
  service: string;
  paidAmount: number;
  remainingAmount: number;
  packageBudget?: number;
  adsBudget?: number;
  startDate: string;
  endDate: string;
  employee: string;
  designer?: string | null;
  designerId?: string | null;
  videoEditor?: string | null;
  videoEditorId?: string | null;
  contentWriter?: string | null;
  contentWriterId?: string | null;
  adsSpecialist?: string | null;
  adsSpecialistId?: string | null;
  clientUserId?: string | null;
  clientEmail?: string | null;
  status: CustomerStatus;
  notes?: string | null;
  packageDetails?: ClientPackageDetails;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerStats {
  totalClients: number;
  totalPaid: number;
  totalRemaining: number;
  activeCount: number;
  stoppedCount: number;
  renewedCount: number;
  uniqueEmployees: string[];
  uniqueDesigners?: string[];
  uniqueVideoEditors?: string[];
  uniqueContentWriters?: string[];
  uniqueAdsSpecialists?: string[];
}

export interface StaffUserOption {
  id: string;
  name: string;
  email: string;
  role: UserRole | string;
  phone?: string | null;
  avatar?: string | null;
}

export interface StaffByRoleResponse {
  contentWriters: StaffUserOption[];
  videoEditors: StaffUserOption[];
  designers: StaffUserOption[];
  adsSpecialists: StaffUserOption[];
  coordinators: StaffUserOption[];
  allStaff: StaffUserOption[];
}

export interface ClientPackageDetails {
  packageName: string;
  designsCount: number;
  reelsCount: number;
  adsCount: number;
  packageBudget?: number;
  adsBudget?: number;
  startDate?: string;
  endDate?: string;
  customNotes?: string;
  userNotes?: string;
  lastDistributedAt?: string | null;
}

export interface AdCampaignRecord {
  id: string;
  clientId: string;
  serialNumber: number;
  title: string;
  platform?: string | null;
  budgetSpent: number;
  startDate: string;
  endDate: string;
  status: string;
  notes?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
  remainingAfter?: number;
}

export interface AdsClientSummary {
  id: string;
  name: string;
  phone?: string;
  service: string;
  status: string;
  packageName: string;
  packageBudget: number;
  adsBudget: number;
  totalSpent: number;
  remainingBudget: number;
  utilizationPercent: number;
  isOverBudget: boolean;
  campaignsCount: number;
  startDate: string;
  endDate: string;
  adsSpecialist?: string | null;
  adsSpecialistId?: string | null;
  userNotes?: string;
  campaigns?: AdCampaignRecord[];
}

export interface AdsClientLedgerResponse {
  client: AdsClientSummary;
  campaigns: AdCampaignRecord[];
  summary: {
    packageBudget: number;
    adsBudget: number;
    totalSpent: number;
    remainingBudget: number;
    utilizationPercent: number;
    isOverBudget: boolean;
    campaignsCount: number;
  };
}

export type CustomerContentType = 'DESIGN' | 'REEL' | 'AD_CAMPAIGN';

export type ContentStatus = 
  | 'قيد التنفيذ'
  | 'جاهز للمراجعة'
  | 'تم الإنجاز'
  | 'معتمد'
  | 'تم النشر'
  | 'مؤجل';

export interface CustomerContentItem {
  id: string;
  clientId: string;
  serialNumber: number;
  contentType: CustomerContentType;
  title: string;
  description?: string | null;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  attachments?: string | null;
  status: string;
  platform?: string | null;
  dimensions?: string | null;
  scheduledDate?: string | null;
  creatorName?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  client?: {
    id: string;
    name: string;
    phone: string;
    service: string;
    designer?: string | null;
    videoEditor?: string | null;
    contentWriter?: string | null;
    employee?: string;
    packageDetails?: ClientPackageDetails;
  };
}

export interface CustomerWithContentCounts extends ManagedCustomer {
  designsCount: number;
  reelsCount: number;
  adsCount?: number;
  totalContentCount: number;
  lastContentDate?: string | null;
  packageDetails?: ClientPackageDetails;
}

export interface WeeklyMatrixDay {
  dateStr: string;
  dayName: string;
  dayNumber: number;
  month: number;
  year: number;
  isWeekend: boolean;
  label: string;
}

export interface WeeklyMatrixClientRow {
  client: ManagedCustomer & { packageDetails: ClientPackageDetails };
  days: Record<string, Array<{
    id: string;
    serialNumber: number;
    contentType: CustomerContentType;
    title: string;
    status: string;
    creatorName?: string | null;
    notes?: string | null;
    mediaUrl?: string | null;
  }>>;
  totalWeekTasks: number;
  designsCount: number;
  reelsCount: number;
  adsCount: number;
}

export interface WeeklyMatrixResponse {
  weekInfo: {
    startDate: string;
    endDate: string;
    saturdayDate: string;
  };
  weekDays: WeeklyMatrixDay[];
  clientRows: WeeklyMatrixClientRow[];
  dailyTotals: Record<string, { total: number; designs: number; reels: number; ads: number }>;
  totalActiveClientsThisWeek: number;
  totalWeekTasks: number;
  totalDesigns: number;
  totalReels: number;
  totalAds: number;
}

export interface MonthlyMatrixDay {
  dateStr: string;
  dayNumber: number;
  dayName: string;
  month: number;
  year: number;
  isFriday: boolean;
  isToday: boolean;
}

export interface MonthlyMatrixClientRow {
  client: ManagedCustomer & { packageDetails: ClientPackageDetails };
  designsQuota: number;
  reelsQuota: number;
  adsQuota: number;
  scheduledDesigns: number;
  scheduledReels: number;
  scheduledAds: number;
  totalScheduled: number;
  days: Record<string, Array<{
    id: string;
    serialNumber: number;
    contentType: CustomerContentType;
    title: string;
    status: string;
    creatorName?: string | null;
    notes?: string | null;
    mediaUrl?: string | null;
  }>>;
}

export interface MonthlyMatrixResponse {
  month: number;
  year: number;
  daysInMonth: MonthlyMatrixDay[];
  clientRows: MonthlyMatrixClientRow[];
  dailyTotals: Record<string, {
    total: number;
    designs: number;
    reels: number;
    ads: number;
    loadLevel?: 'HOLIDAY' | 'ZERO' | 'OPTIMAL' | 'MODERATE' | 'HIGH';
    staffBreakdown?: Record<string, number>;
  }>;
  monthStats: {
    totalClients: number;
    totalScheduledTasks: number;
    totalDesigns: number;
    totalReels: number;
    totalAds: number;
    singleTaskCompliantCount?: number;
    totalViolationsCount?: number;
    isFullyCompliant?: boolean;
  };
  singleTaskViolations?: Array<{
    clientId: string;
    clientName: string;
    dateStr: string;
    tasksCount: number;
    types: string[];
  }>;
}

export interface PublishingCalendarResponse {
  month: number;
  year: number;
  items: CustomerContentItem[];
  stats: {
    total: number;
    designs: number;
    reels: number;
    ads: number;
    completed: number;
    inProgress: number;
  };
}

export * from './currency';
