import React, { useState, useEffect, useCallback, useMemo } from 'react';
import useSWR from 'swr';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useUi } from '@client/context/UiContext';
import { 
  FileText, ShieldAlert, MonitorOff, Activity, ShieldCheck, 
  Search, ChevronLeft, ChevronRight, AlertTriangle, 
  Fingerprint, Sliders, Clock, User as UserIcon, 
  Filter, Calendar, Eye, Shield, MapPin, Sparkles, RefreshCw, ArrowUpRight, 
  CreditCard, UserPlus, Palette, Zap, CheckCircle2, Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { fetchApi } from '@client/services/api';
import { translateAction } from '@client/utils/translations';

// Custom debounce hook for search
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

export const ActivityLogPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useUi();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // URL-driven state extraction
  const page = parseInt(searchParams.get('page') || '1', 10);
  const actionFilter = searchParams.get('action') || '';
  const searchParam = searchParams.get('search') || '';

  // Local state for the input field to allow smooth typing + debouncing
  const [searchInput, setSearchInput] = useState(searchParam);
  const debouncedSearch = useDebounce(searchInput, 500);

  // Sync debounced search to URL params
  useEffect(() => {
    if (debouncedSearch !== searchParam) {
      const newParams = new URLSearchParams(searchParams);
      if (debouncedSearch) {
        newParams.set('search', debouncedSearch);
      } else {
        newParams.delete('search');
      }
      newParams.set('page', '1'); // Reset to page 1 on search change
      setSearchParams(newParams);
    }
  }, [debouncedSearch, searchParam, searchParams, setSearchParams]);

  // Sync back if URL changes externally
  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  const updateFilters = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    // Reset to page 1 when filter changes, except when changing the page itself
    if (key !== 'page') {
      newParams.set('page', '1');
    }
    setSearchParams(newParams);
  };

  const queryParams = new URLSearchParams({
    page: page.toString(),
    limit: '20',
    ...(searchParam ? { search: searchParam } : {}),
    ...(actionFilter ? { action: actionFilter } : {})
  });

  const { data, isLoading, mutate: fetchLogs } = useSWR(
    `/admin/activity?${queryParams.toString()}`,
    () => fetchApi(`/admin/activity?${queryParams.toString()}`).catch(error => {
      toast('حدث خطأ في تصفية السجلات، تم استعادة الإعدادات الافتراضية', 'error');
      setSearchParams(new URLSearchParams());
      return { data: [], pagination: { totalPages: 1 } };
    }),
    {
      revalidateOnFocus: false,
      dedupingInterval: 10000,
    }
  );

  const totalPages = data?.pagination?.totalPages || 1;
  const logs = data?.data || [];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput !== searchParam) {
      updateFilters('search', searchInput);
    }
  };

  const getActivityTypeMeta = (actionStr: string) => {
    const action = actionStr || '';
    if (action.includes('الدفع') || action.includes('PAYMENT')) {
      return {
        category: 'مالية ودفع',
        icon: <CreditCard className="w-4 h-4 text-emerald-600" />,
        badge: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
        pillBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        iconBg: 'bg-emerald-50 border-emerald-200/60',
        accentLine: 'bg-emerald-500',
        dotColor: 'bg-emerald-500',
        gradient: 'from-emerald-500/10 to-teal-500/5'
      };
    }
    if (action.includes('مستخدم') || action.includes('USER')) {
      return {
        category: 'إدارة المستخدمين',
        icon: <UserPlus className="w-4 h-4 text-blue-600" />,
        badge: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
        pillBg: 'bg-blue-50 text-blue-700 border-blue-200/80',
        iconBg: 'bg-blue-50 border-blue-200/60',
        accentLine: 'bg-blue-500',
        dotColor: 'bg-blue-500',
        gradient: 'from-blue-500/10 to-indigo-500/5'
      };
    }
    if (action.includes('تحديث الإعدادات') || action.includes('الإعدادات العامة') || action.includes('GENERAL_SETTINGS')) {
      return {
        category: 'إعدادات المنصة',
        icon: <Sliders className="w-4 h-4 text-teal-600" />,
        badge: 'bg-teal-500/10 text-teal-700 border-teal-500/20',
        pillBg: 'bg-teal-50 text-teal-700 border-teal-200/80',
        iconBg: 'bg-teal-50 border-teal-200/60',
        accentLine: 'bg-teal-500',
        dotColor: 'bg-teal-500',
        gradient: 'from-teal-500/10 to-emerald-500/5'
      };
    }
    if (action.includes('الصيانة') || action.includes('MAINTENANCE')) {
      return {
        category: 'وضع الصيانة',
        icon: <MonitorOff className="w-4 h-4 text-rose-600" />,
        badge: 'bg-rose-500/10 text-rose-700 border-rose-500/20',
        pillBg: 'bg-rose-50 text-rose-700 border-rose-200/80',
        iconBg: 'bg-rose-50 border-rose-200/60',
        accentLine: 'bg-rose-500',
        dotColor: 'bg-rose-500',
        gradient: 'from-rose-500/10 to-pink-500/5'
      };
    }
    if (action.includes('إيقاف') || action.includes('DISABLE')) {
      return {
        category: 'تحكم بالطلبات',
        icon: <ShieldAlert className="w-4 h-4 text-amber-600" />,
        badge: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
        pillBg: 'bg-amber-50 text-amber-700 border-amber-200/80',
        iconBg: 'bg-amber-50 border-amber-200/60',
        accentLine: 'bg-amber-500',
        dotColor: 'bg-amber-500',
        gradient: 'from-amber-500/10 to-orange-500/5'
      };
    }
    if (action.includes('هوية') || action.includes('بصرية') || action.includes('BRANDING')) {
      return {
        category: 'هوية بصريّة',
        icon: <Palette className="w-4 h-4 text-indigo-600" />,
        badge: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
        pillBg: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
        iconBg: 'bg-indigo-50 border-indigo-200/60',
        accentLine: 'bg-indigo-500',
        dotColor: 'bg-indigo-500',
        gradient: 'from-indigo-500/10 to-purple-500/5'
      };
    }
    if (action.includes('البنية التحتية') || action.includes('INFRASTRUCTURE')) {
      return {
        category: 'البنية التحتية',
        icon: <Activity className="w-4 h-4 text-purple-600" />,
        badge: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
        pillBg: 'bg-purple-50 text-purple-700 border-purple-200/80',
        iconBg: 'bg-purple-50 border-purple-200/60',
        accentLine: 'bg-purple-500',
        dotColor: 'bg-purple-500',
        gradient: 'from-purple-500/10 to-fuchsia-500/5'
      };
    }
    if (action.includes('تسجيل') || action.includes('الدخول') || action.includes('LOGIN')) {
      return {
        category: 'أمان وتواجد',
        icon: <Fingerprint className="w-4 h-4 text-sky-600" />,
        badge: 'bg-sky-500/10 text-sky-700 border-sky-500/20',
        pillBg: 'bg-sky-50 text-sky-700 border-sky-200/80',
        iconBg: 'bg-sky-50 border-sky-200/60',
        accentLine: 'bg-sky-500',
        dotColor: 'bg-sky-500',
        gradient: 'from-sky-500/10 to-blue-500/5'
      };
    }
    if (action.includes('خطأ') || action.includes('ERROR')) {
      return {
        category: 'أخطاء وسجلات',
        icon: <AlertTriangle className="w-4 h-4 text-red-600" />,
        badge: 'bg-red-500/10 text-red-700 border-red-500/20',
        pillBg: 'bg-red-50 text-red-700 border-red-200/80',
        iconBg: 'bg-red-50 border-red-200/60',
        accentLine: 'bg-red-500',
        dotColor: 'bg-red-500',
        gradient: 'from-red-500/10 to-rose-500/5'
      };
    }
    return {
      category: 'نشاط عام',
      icon: <ShieldCheck className="w-4 h-4 text-slate-600" />,
      badge: 'bg-slate-500/10 text-slate-700 border-slate-500/20',
      pillBg: 'bg-slate-100 text-slate-700 border-slate-200/80',
      iconBg: 'bg-slate-50 border-slate-200/60',
      accentLine: 'bg-slate-500',
      dotColor: 'bg-slate-500',
      gradient: 'from-slate-500/10 to-slate-600/5'
    };
  };

  const filterChips = [
    { key: '', label: 'الكل' },
    { key: 'UPDATE_GENERAL_SETTINGS', label: 'إعدادات المنصة' },
    { key: 'ENABLE_MAINTENANCE_MODE', label: 'وضع الصيانة' },
    { key: 'PAUSE_ORDERS', label: 'إيقاف الطلبات' },
    { key: 'UPDATE_BRANDING', label: 'الهوية البصرية' },
    { key: 'UPDATE_INFRASTRUCTURE', label: 'البنية التحتية' },
    { key: 'SUDO_MODE_ACTIVATED', label: 'تحكم فائق' },
    { key: 'UPDATE_PAYMENT_SETTINGS', label: 'إعدادات الدفع' },
  ];

  return (
    <div className="min-h-screen w-full bg-slate-50/60 text-slate-900 font-sans pb-24 selection:bg-indigo-500/10 selection:text-indigo-600">
      
      {/* Modern Header Banner */}
      <header className="pt-8 pb-6 px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 backdrop-blur-xl relative overflow-hidden"
        >
          {/* Subtle gradient background accent */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-indigo-500/5 via-purple-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

          <div className="space-y-2 relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-700 text-xs font-semibold">
              <Shield className="w-3.5 h-3.5 text-indigo-600" />
              <span>نظام التدقيق والمراقبة الأمني Live Audit</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              سجل النشاطات والأمان
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-xl leading-relaxed">
              تتبع دقيق ولحظي لكافة العمليات الحساسة والتغييرات الإدارية المنفذة في لوحة التحكم لضمان أقصى درجات الشفافية.
            </p>
          </div>

          <div className="flex items-center gap-3 relative z-10 shrink-0">
            <button 
              onClick={() => fetchLogs()} 
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-semibold transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>تحديث السجل</span>
            </button>
            <div className="hidden sm:flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>النظام نشط</span>
            </div>
          </div>
        </motion.div>
      </header>

      <main className="px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto space-y-6">
        
        {/* Modern Filter Toolbar & Category Chips */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="space-y-3"
        >
          {/* Search form & select dropdown */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white border border-slate-200/80 p-3 sm:p-4 rounded-2xl">
            <form onSubmit={handleSearchSubmit} className="relative w-full sm:max-w-md group">
              <div className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none">
                <Search className="w-4 h-4 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
              </div>
              <input
                type="text"
                placeholder="البحث بالكلمة المفتاحية، اسم المستخدم، أو التفاصيل..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full bg-slate-50/80 hover:bg-slate-100/60 focus:bg-white border border-slate-200/80 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 rounded-xl pl-4 pr-10 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 outline-none transition-all"
              />
              {searchInput && (
                <button 
                  type="button" 
                  onClick={() => setSearchInput('')} 
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 bg-slate-200/60 px-1.5 py-0.5 rounded-md"
                >
                  مسح
                </button>
              )}
            </form>
            
            {/* Action Filter */}
            <div className="relative w-full sm:w-60 shrink-0">
              <select
                value={actionFilter}
                onChange={(e) => updateFilters('action', e.target.value)}
                className="w-full bg-slate-50/80 hover:bg-slate-100/60 focus:bg-white border border-slate-200/80 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 rounded-xl pl-9 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-700 outline-none transition-all appearance-none cursor-pointer font-medium"
              >
                <option value="">جميع أنواع النشاطات</option>
                <option value="UPDATE_GENERAL_SETTINGS">إعدادات المنصة</option>
                <option value="ENABLE_MAINTENANCE_MODE">وضع الصيانة</option>
                <option value="PAUSE_ORDERS">إيقاف الطلبات</option>
                <option value="UPDATE_BRANDING">تحديث الهوية</option>
                <option value="UPDATE_INFRASTRUCTURE">البنية التحتية</option>
                <option value="SUDO_MODE_ACTIVATED">تحكم فائق</option>
                <option value="UPDATE_PAYMENT_SETTINGS">إعدادات الدفع</option>
                <option value="ACCOUNT_MODIFIED_BY_ADMIN">تعديل حساب</option>
              </select>
              <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <Filter className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Category Chips Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 custom-scrollbar scrollbar-none">
            {filterChips.map((chip) => {
              const isActive = actionFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  onClick={() => updateFilters('action', chip.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200 shrink-0 ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                      : 'bg-white hover:bg-slate-100 text-slate-600 border border-slate-200/80'
                  }`}
                >
                  {chip.key === '' && <Layers className="w-3.5 h-3.5" />}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Activity Logs Modern Cards Feed */}
        <div className="space-y-3">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white border border-slate-200/80 rounded-2xl p-5 animate-pulse flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 w-full">
                    <div className="w-10 h-10 bg-slate-100 rounded-xl shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-slate-100 rounded-md w-1/4" />
                      <div className="h-3 bg-slate-100 rounded-md w-1/2" />
                    </div>
                  </div>
                  <div className="w-20 h-6 bg-slate-100 rounded-lg shrink-0 hidden sm:block" />
                </div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
              <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-3">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1">لا توجد سجلات مطابقة</h3>
              <p className="text-xs sm:text-sm text-slate-500 max-w-sm">
                لم نتمكن من العثور على أي نتائج تتطابق مع عمليات البحث أو التصنيف المختارة.
              </p>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {logs.map((log, idx) => {
                const translatedAction = translateAction(log.action);
                const meta = getActivityTypeMeta(translatedAction);
                return (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.25, delay: idx * 0.02 }}
                    onClick={() => navigate(`/admin/activity/${log.id}`)}
                    className="group bg-white hover:bg-slate-50/80 border border-slate-200/80 hover:border-indigo-300/80 rounded-2xl p-4 sm:p-5 transition-all duration-200 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative overflow-hidden"
                  >
                    {/* Left Accent Bar matching type color */}
                    <div className={`absolute right-0 top-0 bottom-0 w-1 ${meta.accentLine} opacity-80 group-hover:w-1.5 transition-all`} />

                    {/* Left side info */}
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0 w-full sm:w-auto">
                      {/* Modern Icon Box */}
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-transform group-hover:scale-105 ${meta.iconBg}`}>
                        {meta.icon}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                            {translatedAction}
                          </h3>
                          
                          {/* Category Pill Tag */}
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${meta.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                            <span>{meta.category}</span>
                          </span>

                          <span className="font-mono text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/60">
                            ID: {log.id.substring(0, 8)}
                          </span>
                        </div>

                        {log.details && (
                          <p className="text-xs text-slate-500 line-clamp-1 max-w-xl font-normal">
                            {log.details}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right side metadata */}
                    <div className="flex items-center gap-3 sm:gap-4 shrink-0 w-full sm:w-auto justify-between sm:justify-end pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      {/* User Badge */}
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/60 px-2.5 py-1 rounded-lg">
                        <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-xs font-medium text-slate-700 truncate max-w-[120px]">
                          {log.user || 'نظام'}
                        </span>
                      </div>

                      {/* IP Address */}
                      {log.ip && (
                        <div className="hidden md:flex items-center gap-1.5 bg-slate-50 border border-slate-200/60 px-2.5 py-1 rounded-lg">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-xs font-mono text-slate-600">{log.ip}</span>
                        </div>
                      )}

                      {/* Timestamp */}
                      <div className="flex items-center gap-1 text-slate-500 text-xs font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span dir="ltr">
                          {new Date(log.timestamp).toLocaleString('ar-SA', {
                            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                          })}
                        </span>
                      </div>

                      {/* Action Arrow */}
                      <div className="w-8 h-8 rounded-xl bg-slate-100 group-hover:bg-indigo-600 group-hover:text-white text-slate-400 flex items-center justify-center transition-all duration-200">
                        <ArrowUpRight className="w-4 h-4 transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Pagination Controls */}
        {!isLoading && totalPages > 1 && (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">
              الصفحة <span className="font-bold text-slate-800">{page}</span> من <span className="font-bold text-slate-800">{totalPages}</span>
            </p>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => updateFilters('page', Math.max(1, page - 1).toString())}
                disabled={page === 1}
                className="p-2 rounded-xl border border-slate-200/80 bg-slate-50 hover:bg-slate-100 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                let pageNum = i + 1;
                if (totalPages > 5) {
                  if (page > 3) pageNum = page - 3 + i;
                  if (pageNum > totalPages) return null;
                }
                const isActive = page === pageNum;
                return (
                  <button
                    key={pageNum}
                    onClick={() => updateFilters('page', pageNum.toString())}
                    className={`w-8 h-8 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/60'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => updateFilters('page', Math.min(totalPages, page + 1).toString())}
                disabled={page === totalPages}
                className="p-2 rounded-xl border border-slate-200/80 bg-slate-50 hover:bg-slate-100 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};




