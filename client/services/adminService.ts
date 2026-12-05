import { fetchApi } from './api';
import { clearAllClientCache } from './storeService';

const inFlightOffersPromises = new Map<string, Promise<any>>();
const offersCacheMap = new Map<string, { data: any; timestamp: number }>();
const OFFERS_CACHE_TTL_MS = 15 * 1000; // 15 seconds cache

export const clearAllAdminCache = () => {
  inFlightOffersPromises.clear();
  offersCacheMap.clear();
};

export const adminService = {
  getOverview: (timeframe: string = 'all') => fetchApi(`/admin/overview?timeframe=${timeframe}`),
  getMessages: () => fetchApi('/admin/messages'),
  deleteMessage: (id: string) => fetchApi(`/admin/messages/${id}`, { method: 'DELETE' }),
  replyToMessage: (id: string, content: string) => fetchApi(`/admin/messages/${id}/reply`, { method: 'POST', body: JSON.stringify({ content }) }),
  markMessageRead: (id: string) => fetchApi(`/admin/messages/${id}/read`, { method: 'PUT' }),
  getOrders: (params?: { page?: number; limit?: number; search?: string; status?: string; paymentStatus?: string; itemType?: string }) => {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([_, v]) => v !== undefined && v !== '' && v !== null).reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})).toString() : '';
    return fetchApi(`/admin/orders${qs}`);
  },
  updateOrderStatus: (id: string, data: { status?: string; paymentStatus?: string; version: number; reason?: string }) => fetchApi(`/admin/orders/${id}/status`, { method: 'PUT', body: JSON.stringify(data) }),
  syncOrderLmsAccess: (id: string, data: { action: 'enroll' | 'revoke'; courseId?: string }) => fetchApi(`/admin/orders/${id}/lms-sync`, { method: 'POST', body: JSON.stringify(data) }),
  bulkUpdateOrders: (data: { orderIds: string[]; status?: string; paymentStatus?: string }) => fetchApi(`/admin/orders/bulk-update`, { method: 'POST', body: JSON.stringify(data) }),
  getUsers: () => fetchApi('/admin/users'),
  getPendingUsers: () => fetchApi('/admin/users/pending'),
  updateUserRole: (id: string, role: string) => fetchApi(`/admin/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }),
  getStaffByRole: () => fetchApi('/admin/users/staff-by-role'),

  uploadImage: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return fetchApi('/admin/upload', {
      method: 'POST',
      body: formData
    });
  },
  getOffers: (params?: { 
    page?: number; 
    limit?: number; 
    search?: string; 
    onlyOffers?: boolean; 
    isFeaturedOffer?: boolean; 
    categoryId?: string; 
    minPrice?: number | string;
    maxPrice?: number | string;
    stockStatus?: string;
    sortBy?: string;
    order?: 'asc' | 'desc';
    fields?: string[] 
  }, forceRefresh = false) => {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([_, v]) => v !== undefined && v !== '' && v !== null).reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})).toString() : '';
    const cacheKey = qs || 'default';
    const now = Date.now();

    if (!forceRefresh && offersCacheMap.has(cacheKey)) {
      const cached = offersCacheMap.get(cacheKey)!;
      if (now - cached.timestamp < OFFERS_CACHE_TTL_MS) {
        return Promise.resolve(cached.data);
      }
    }

    if (!forceRefresh && inFlightOffersPromises.has(cacheKey)) {
      return inFlightOffersPromises.get(cacheKey)!;
    }

    const promise = fetchApi(`/admin/offers${qs}`)
      .then(data => {
        offersCacheMap.set(cacheKey, { data, timestamp: Date.now() });
        return data;
      })
      .finally(() => {
        inFlightOffersPromises.delete(cacheKey);
      });

    inFlightOffersPromises.set(cacheKey, promise);
    return promise;
  },
  updateOffer: (id: string, data: any) => {
    offersCacheMap.clear();
    return fetchApi(`/admin/offers/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  getProducts: (params?: { page?: number; limit?: number; search?: string; categoryId?: string; minPrice?: number; maxPrice?: number }) => {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([_, v]) => v !== undefined && v !== '').reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})).toString() : '';
    return fetchApi(`/admin/products${qs}`);
  },
  getProduct: (id: string) => fetchApi(`/admin/products/${id}`),
  addProduct: (data: any) => fetchApi('/admin/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: string, data: any) => fetchApi(`/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: (id: string) => fetchApi(`/admin/products/${id}`, { method: 'DELETE' }),
  addCategory: (data: any) => fetchApi('/admin/categories', { method: 'POST', body: JSON.stringify(data) }),
  updateCategory: (id: string, data: any) => fetchApi(`/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCategory: (id: string) => fetchApi(`/admin/categories/${id}`, { method: 'DELETE' }),
  getSettings: (fields?: string[]) => {
    const qs = fields && fields.length > 0 ? `?fields=${fields.join(',')}` : '';
    return fetchApi(`/admin/settings${qs}`);
  },
  getInfrastructureSettings: () => fetchApi('/admin/settings/infrastructure'),
  updateSettings: (data: any) => fetchApi('/admin/settings', { method: 'PUT', body: JSON.stringify(data) }),
  getFinanceOverview: (params?: { timeframe?: string; startDate?: string; endDate?: string; gateway?: string; search?: string; itemType?: string }) => {
    const cleanParams = params ? Object.entries(params).filter(([_, v]) => v !== undefined && v !== '').reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {}) : {};
    const qs = Object.keys(cleanParams).length > 0 ? '?' + new URLSearchParams(cleanParams).toString() : '';
    return fetchApi(`/admin/finance/overview${qs}`);
  },
  getFinanceTransactions: (params?: { page?: number; limit?: number; timeframe?: string; startDate?: string; endDate?: string; gateway?: string; paymentStatus?: string; itemType?: string; search?: string }) => {
    const cleanParams = params ? Object.entries(params).filter(([_, v]) => v !== undefined && v !== '').reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {}) : {};
    const qs = Object.keys(cleanParams).length > 0 ? '?' + new URLSearchParams(cleanParams).toString() : '';
    return fetchApi(`/admin/finance/transactions${qs}`);
  },
  getFinanceInvoice: (id: string) => fetchApi(`/admin/finance/invoice/${id}`),
  getActivityLogs: (params?: any) => {
    const qs = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return fetchApi(`/admin/activity${qs}`);
  },
  getActivityLog: (id: string) => fetchApi(`/admin/activity/${id}`),

  // High-performance Notification endpoints
  getNotifications: (params?: { unreadOnly?: boolean; limit?: number; page?: number; type?: string }) => {
    const cleanParams: any = {};
    if (params?.unreadOnly) cleanParams.unreadOnly = 'true';
    if (params?.limit) cleanParams.limit = String(params.limit);
    if (params?.page) cleanParams.page = String(params.page);
    if (params?.type) cleanParams.type = params.type;
    const qs = Object.keys(cleanParams).length > 0 ? '?' + new URLSearchParams(cleanParams).toString() : '';
    return fetchApi(`/admin/notifications${qs}`);
  },
  markNotificationAsRead: (id: string) => fetchApi(`/admin/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsAsRead: () => fetchApi('/admin/notifications/read-all', { method: 'POST' }),
  clearNotifications: () => fetchApi('/admin/notifications', { method: 'DELETE' }),

  // Full Global System Cache Purge (Server + Client + Storage + SWR event)
  clearGlobalCache: async () => {
    // 1. Call server endpoint to purge all server-side caches
    const res = await fetchApi('/admin/cache/clear-all', { method: 'POST' });
    
    // 2. Clear all client-side service in-memory caches
    clearAllAdminCache();
    clearAllClientCache();

    // 3. Purge cached items from localStorage while preserving auth session tokens
    try {
      const keysToRemove = [
        'rasees_products',
        'rasees_categories',
        'rasees_settings',
        'checkout_customer_data'
      ];
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } catch (e) {}

    // 4. Force mutate and revalidate active SWR keys via window event
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('global-cache-cleared'));
      }
    } catch (e) {}

    return res;
  },

  // Customer Management APIs
  getCustomers: (params?: { search?: string; status?: string; employee?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' }) => {
    const qs = params
      ? '?' +
        new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
            .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
        ).toString()
      : '';
    return fetchApi(`/admin/customers${qs}`);
  },
  createCustomer: (data: any) =>
    fetchApi('/admin/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCustomer: (id: string, data: any) =>
    fetchApi(`/admin/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteCustomer: (id: string) =>
    fetchApi(`/admin/customers/${id}`, {
      method: 'DELETE',
    }),

  // Customer Content System APIs
  getCustomerContentDirectory: (params?: { search?: string; teamMember?: string }) => {
    const qParams: Record<string, string> = {};
    if (params?.search) qParams.search = params.search;
    if (params?.teamMember && params.teamMember !== 'ALL') qParams.teamMember = params.teamMember;
    const qs = Object.keys(qParams).length > 0 ? '?' + new URLSearchParams(qParams).toString() : '';
    return fetchApi(`/admin/customer-content/directory${qs}`);
  },
  getCustomerContentFeed: (params?: { type?: string; status?: string; clientId?: string; search?: string; page?: number; limit?: number }) => {
    const qs = params
      ? '?' +
        new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
            .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
        ).toString()
      : '';
    return fetchApi(`/admin/customer-content/feed${qs}`);
  },
  getCustomerContent: (clientId: string, params?: { type?: string; status?: string; search?: string }) => {
    const qs = params
      ? '?' +
        new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
            .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
        ).toString()
      : '';
    return fetchApi(`/admin/customer-content/client/${clientId}${qs}`);
  },
  createCustomerContent: (clientId: string, data: any) =>
    fetchApi(`/admin/customer-content/client/${clientId}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCustomerContentItem: (id: string, data: any) =>
    fetchApi(`/admin/customer-content/item/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteCustomerContentItem: (id: string) =>
    fetchApi(`/admin/customer-content/item/${id}`, {
      method: 'DELETE',
    }),
  uploadCustomerContentMedia: async (files: File | File[]) => {
    const formData = new FormData();
    if (Array.isArray(files)) {
      files.forEach((file) => formData.append('files', file));
    } else {
      formData.append('file', files);
    }
    return fetchApi('/admin/customer-content/upload', {
      method: 'POST',
      body: formData,
    });
  },

  // Smart Publishing & Task Scheduling Engine APIs
  autoScheduleCustomerContent: (clientId: string, data: {
    packageName?: string;
    designsCount: number;
    reelsCount: number;
    adsCount: number;
    startDate?: string;
    endDate?: string;
    preferredHour?: number;
    clearExisting?: boolean;
    userNotes?: string;
  }) =>
    fetchApi(`/admin/customer-content/client/${clientId}/auto-schedule`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateCustomerPackageDetails: (clientId: string, data: {
    packageName?: string;
    designsCount?: number;
    reelsCount?: number;
    adsCount?: number;
    userNotes?: string;
    startDate?: string;
    endDate?: string;
  }) =>
    fetchApi(`/admin/customer-content/client/${clientId}/package-details`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  rescheduleContentItem: (id: string, data: {
    scheduledDate: string | null;
    notes?: string;
    status?: string;
  }) =>
    fetchApi(`/admin/customer-content/item/${id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  getPublishingCalendar: (params?: {
    month?: number;
    year?: number;
    clientId?: string;
    contentType?: string;
  }) => {
    const qs = params
      ? '?' +
        new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
            .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
        ).toString()
      : '';
    return fetchApi(`/admin/customer-content/calendar${qs}`);
  },

  getWeeklyScheduleMatrix: (params?: {
    weekStart?: string;
    roleFilter?: string;
    teamMember?: string;
    clientId?: string;
  }) => {
    const qs = params
      ? '?' +
        new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
            .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
        ).toString()
      : '';
    return fetchApi(`/admin/customer-content/weekly-matrix${qs}`);
  },

  getMonthlyScheduleMatrix: (params?: {
    year?: number;
    month?: number;
    search?: string;
    teamMember?: string;
    status?: string;
    clientId?: string;
    startDate?: string;
    endDate?: string;
    roleFilter?: string;
  }) => {
    const qs = params
      ? '?' +
        new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
            .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
        ).toString()
      : '';
    return fetchApi(`/admin/customer-content/monthly-matrix${qs}`);
  },

  toggleDayItem: (data: {
    clientId: string;
    dateStr: string;
    contentType: 'DESIGN' | 'REEL' | 'AD_CAMPAIGN';
    active: boolean;
    title?: string;
    notes?: string;
    preferredHour?: number;
  }) =>
    fetchApi('/admin/customer-content/toggle-day-item', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  batchAutoSchedule: (data: {
    year: number;
    month: number;
    clientIds?: string[];
    clearExisting?: boolean;
  }) =>
    fetchApi('/admin/customer-content/batch-auto-schedule', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Daily Performance Reports APIs (Staff Portals & Admin Reports)
  submitStaffDailyReport: (data: {
    tasksSummary: string;
    completedCount?: number;
    inProgressCount?: number;
    challenges?: string;
    hoursWorked?: number;
    reportDate?: string;
  }) =>
    fetchApi('/admin/staff-reports', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMyStaffDailyReports: (limit?: number) =>
    fetchApi(`/admin/staff-reports/my-reports${limit ? `?limit=${limit}` : ''}`),

  getStaffReports: (params?: {
    role?: string;
    staffId?: string;
    date?: string;
    range?: 'today' | 'week' | 'month' | 'all';
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = params
      ? '?' +
        new URLSearchParams(
          Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
            .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
        ).toString()
      : '';
    return fetchApi(`/admin/staff-reports${qs}`);
  },

  reviewStaffReport: (id: string, data: { status: 'APPROVED' | 'REVIEWED'; managerFeedback?: string }) =>
    fetchApi(`/admin/staff-reports/${id}/review`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Ads Control Panel: Client Package Budget, Ads Allocation & Campaign Spend Deduction APIs
  getAdsClients: (params?: { search?: string }) => {
    const qs = params?.search ? `?search=${encodeURIComponent(params.search)}` : '';
    return fetchApi(`/admin/ad-campaigns/clients${qs}`);
  },
  createAdsClient: (data: {
    name: string;
    phone?: string;
    packageName: string;
    packageBudget: number;
    adsBudget: number;
    startDate?: string;
    endDate?: string;
    notes?: string;
  }) =>
    fetchApi('/admin/ad-campaigns/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getClientAdLedger: (clientId: string) =>
    fetchApi(`/admin/ad-campaigns/client/${clientId}`),
  updateClientAdsBudget: (
    clientId: string,
    data: {
      clientName?: string;
      packageName?: string;
      packageBudget?: number;
      adsBudget?: number;
      notes?: string;
    }
  ) =>
    fetchApi(`/admin/ad-campaigns/client/${clientId}/budget`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  createClientAdCampaign: (
    clientId: string,
    data: {
      title?: string;
      platform?: string;
      budgetSpent: number;
      startDate: string;
      endDate: string;
      status?: string;
      notes?: string;
    }
  ) =>
    fetchApi(`/admin/ad-campaigns/client/${clientId}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateAdCampaignItem: (
    id: string,
    data: {
      title?: string;
      platform?: string;
      budgetSpent?: number;
      startDate?: string;
      endDate?: string;
      status?: string;
      notes?: string;
    }
  ) =>
    fetchApi(`/admin/ad-campaigns/item/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteAdCampaignItem: (id: string) =>
    fetchApi(`/admin/ad-campaigns/item/${id}`, {
      method: 'DELETE',
    }),
};
