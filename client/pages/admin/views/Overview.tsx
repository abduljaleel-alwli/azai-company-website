import React, { useState, useEffect } from "react";
import useSWR from "swr";
import { cn } from "@client/lib/utils";
import { useNavigate } from "react-router-dom";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Legend
} from "recharts";
import {
  TrendingUp, Users, Package, ShoppingCart, Wallet,
  ArrowUpRight, ArrowDownRight, Activity, AlertCircle, Percent,
  CreditCard, Award, UserPlus, MapPin, Layers, Box, ChevronDown, ChevronUp,
  Calendar, Zap, Sparkles, Filter, RefreshCw, GraduationCap, BookOpen,
  CheckCircle2, FileCheck, ShieldCheck, BarChart3, Download,
  Laptop, Smartphone, Tablet, ExternalLink, Star, Crown, ArrowLeftRight, Search
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { formatPrice, CURRENCY_CONFIG } from "@client/utils/priceUtils";
import { useStore } from "@client/context/StoreContext";
import { useUi } from "@client/context/UiContext";
import { fetchApi, fetchBlobApi } from "@client/services/api";

const DONUT_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#6366f1", "#ec4899", "#8b5cf6"];

export const Overview: React.FC = () => {
  const navigate = useNavigate();
  const { settings } = useStore();
  const { toast } = useUi();
  const [timeframe, setTimeframe] = useState("current_month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [paymentGateways, setPaymentGateways] = useState<string[]>([]);
  const [city, setCity] = useState("");
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"ALL" | "LMS" | "STORE">("ALL");

  // Load saved filters
  useEffect(() => {
    try {
      const saved = localStorage.getItem("overview_filters_unified_hub");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.timeframe) setTimeframe(parsed.timeframe);
        if (parsed.customStart) setCustomStart(parsed.customStart);
        if (parsed.customEnd) setCustomEnd(parsed.customEnd);
        if (parsed.roles) setRoles(parsed.roles);
        if (parsed.paymentGateways) setPaymentGateways(parsed.paymentGateways);
        if (parsed.city) setCity(parsed.city);
      }
    } catch (e) {}
  }, []);

  // Save filters
  useEffect(() => {
    try {
      localStorage.setItem("overview_filters_unified_hub", JSON.stringify({
        timeframe, customStart, customEnd, roles, paymentGateways, city
      }));
    } catch (e) {}
  }, [timeframe, customStart, customEnd, roles, paymentGateways, city]);

  // Executive Data Fetching
  const queryParams = new URLSearchParams({
    timeframe,
    startDate: customStart,
    endDate: customEnd,
    roles: roles.join(','),
    paymentGateways: paymentGateways.join(','),
    city
  }).toString();

  const { data, isLoading, error, mutate } = useSWR(
    `/api/admin/overview?${queryParams}`,
    (url) => fetchApi(url.replace(/^\/api/, "")),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );

  const timeframes = [
    { id: "today", label: "اليوم" },
    { id: "this_week", label: "7 أيام" },
    { id: "current_month", label: "هذا الشهر" },
    { id: "current_quarter", label: "الربع الحالي" },
    { id: "current_year", label: "السنة الحالية" },
    { id: "all", label: "كافة الفترات" },
    { id: "custom", label: "تحديد تاريخ" }
  ];

  const handleRefreshAll = async () => {
    setIsRefreshing(true);
    try {
      await mutate();
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams({ timeframe });
      if (customStart) params.set("startDate", customStart);
      if (customEnd) params.set("endDate", customEnd);

      const blob = await fetchBlobApi(`/admin/finance/export?${params.toString()}`);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `executive_finance_${timeframe}_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast("تم تصدير التقرير المالي بنجاح", "success");
    } catch (err: any) {
      toast(err?.message || "حدث خطأ أثناء تصدير التقرير المالي", "error");
    }
  };

  const formatCurrency = (val: any) => formatPrice(val);
  const formatNum = (val: any) => parseFloat(val || 0).toLocaleString('ar-SA', { maximumFractionDigits: 1 });

  const getArabicDate = () => {
    return new Date().toLocaleDateString('ar-SA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (error) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center gap-5 text-center p-8 bg-white rounded-[2.5rem] border border-rose-100 shadow-[0_12px_40px_rgba(244,63,94,0.04)] max-w-lg mx-auto my-12" dir="rtl">
        <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 mb-2">
          <AlertCircle className="w-8 h-8 animate-bounce" />
        </div>
        <h3 className="font-black text-slate-800 text-xl md:text-2xl">تعذر جلب بيانات مركز الاستخبارات الإستراتيجية</h3>
        <p className="text-slate-500 text-sm leading-relaxed max-w-sm">{error.message || "يرجى التثبت من صلاحيات الوصول بالمنظومة وإعادة المحاولة"}</p>
        <button onClick={handleRefreshAll} className="mt-2 px-6 py-3.5 bg-slate-900 text-white rounded-xl text-xs font-black hover:bg-slate-800 transition-all flex items-center gap-2 cursor-pointer shadow-lg">
          <RefreshCw className="w-4 h-4" />
          تحديث الاتصال
        </button>
      </div>
    );
  }

  // Skeletal Loading
  if (isLoading && !data) {
    return (
      <div className="space-y-8 p-2" dir="rtl">
        <div className="h-28 bg-slate-100 rounded-[2rem] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-44 bg-slate-100 rounded-[2rem] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="h-96 bg-slate-100 rounded-[2rem] animate-pulse xl:col-span-2" />
          <div className="h-96 bg-slate-100 rounded-[2rem] animate-pulse" />
        </div>
      </div>
    );
  }

  // Safe Extract Data
  const financial = data?.financial || {};
  const engineShares = data?.engineShares || { lms: {}, store: {}, offers: {} };
  const lms = data?.lms || { topCourses: [], topInstructors: [] };
  const store = data?.store || { topSellingProducts: [], lowStockProducts: [], topCities: [], paymentGatewaysBreakdown: [] };
  const crossSynergy = data?.crossDomainSynergy || {};
  const users = data?.users || { growth: {}, topCustomers: [] };
  const traffic = data?.traffic || { deviceBreakdown: [] };
  const timeSeries = data?.timeSeries || [];
  const alerts = data?.alerts || [];

  return (
    <div className="space-y-8 pb-16 relative" dir="rtl">
      
      {/* Glow Atmosphere Accents */}
      <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/3 left-10 w-[350px] h-[350px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* 1. Alerts Banner */}
      <AnimatePresence>
        {alerts && alerts.length > 0 && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex flex-col gap-3">
            {alerts.map((alert: any, idx: number) => (
              <div
                key={idx}
                className={cn(
                  "p-4 px-5 rounded-2xl border flex items-center justify-between gap-4 shadow-xs transition-all bg-white",
                  alert.type === "warning" ? "border-amber-200 bg-amber-50/20 text-amber-950" : "border-emerald-200 bg-emerald-50/20 text-emerald-950"
                )}
              >
                <div className="flex items-center gap-3.5">
                  <span className={cn(
                    "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 font-bold",
                    alert.type === "warning" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                  )}>
                    <AlertCircle className="w-4 h-4" />
                  </span>
                  <p className="font-extrabold text-xs md:text-sm">{alert.text}</p>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">تنبيه النظام</span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Executive Header Hub */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-[0_12px_35px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="flex items-center gap-5 relative z-10">
          <div className="relative">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 opacity-20 blur-sm" />
            <div className="relative w-15 h-15 bg-slate-900 rounded-2xl flex items-center justify-center text-white shadow-md">
              <ShieldCheck className="w-8 h-8 text-emerald-400" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">مركز الاستخبارات الإستراتيجية (Executive Intelligence)</h1>
              <span className="px-3 py-1 bg-emerald-50 text-emerald-800 text-[10px] font-black rounded-lg border border-emerald-200/60 flex items-center gap-1.5">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
                تحليلات حية موحدة
              </span>
            </div>
            <p className="text-slate-500 text-xs font-bold leading-relaxed">
              {getArabicDate()} • رؤية تنفذية شمولية لأداء متجر ومنظومة {settings?.siteName || ''} الرقمية معاً.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex w-full lg:w-auto items-center justify-between lg:justify-end gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <button
            onClick={handleExportCsv}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-black rounded-2xl border border-emerald-200 transition-all cursor-pointer"
            title="تصدير تقرير مالي كامل Excel/CSV"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>تصدير التقرير</span>
          </button>

          <button 
            onClick={handleRefreshAll}
            disabled={isRefreshing}
            className="flex items-center justify-center gap-2.5 px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-2xl shadow-lg shadow-slate-950/10 transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={cn("w-4 h-4 text-emerald-400 transition-transform", isRefreshing && "animate-spin")} />
            <span>{isRefreshing ? "جاري التحديث..." : "تحديث الإحصائيات"}</span>
          </button>
        </div>
      </div>

      {/* 3. Global Control & Dynamic Filters Deck */}
      <div className="bg-white p-5 md:p-6 rounded-[2.5rem] border border-slate-200/80 shadow-[0_10px_30px_rgba(0,0,0,0.01)] space-y-5">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-5 bg-emerald-500 rounded-full" />
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">تصفية الفترة والأنظمة</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {/* Timeframe Selector */}
            <div className="flex flex-wrap gap-1 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/50 w-full md:w-auto overflow-x-auto">
              {timeframes.map((tf) => (
                <button
                  key={tf.id}
                  onClick={() => setTimeframe(tf.id)}
                  className={cn(
                    "px-4 py-2.5 rounded-xl text-xs font-black transition-all duration-200 cursor-pointer select-none flex items-center gap-1.5 whitespace-nowrap",
                    timeframe === tf.id
                      ? "bg-slate-900 text-white shadow-sm font-black"
                      : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                  )}
                >
                  {timeframe === tf.id && <Calendar className="w-3.5 h-3.5 text-emerald-400" />}
                  {tf.label}
                </button>
              ))}
            </div>

            {/* Advanced Filters Button */}
            <button
              onClick={() => setIsAdvancedFiltersOpen(!isAdvancedFiltersOpen)}
              className={cn(
                "px-4 py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 border cursor-pointer select-none bg-white",
                isAdvancedFiltersOpen || roles.length > 0 || paymentGateways.length > 0 || city.trim() !== ""
                  ? "border-emerald-500 bg-emerald-50/30 text-emerald-950 font-black"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              )}
            >
              <Filter className="w-3.5 h-3.5 text-emerald-600" />
              <span>تصفية جغرافية ومتقدمة</span>
              {(roles.length > 0 || paymentGateways.length > 0 || city.trim() !== "") && (
                <span className="flex items-center justify-center bg-emerald-600 text-white rounded-full w-4.5 h-4.5 text-[9px] font-black">
                  {roles.length + paymentGateways.length + (city.trim() !== "" ? 1 : 0)}
                </span>
              )}
              {isAdvancedFiltersOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
            </button>
          </div>
        </div>

        {/* Custom Range Drawer */}
        <AnimatePresence>
          {timeframe === "custom" && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex flex-col md:flex-row items-start md:items-center gap-4">
                <span className="text-xs font-black text-slate-600 flex items-center gap-2 shrink-0">
                  <Calendar className="w-4 h-4 text-emerald-600" /> النطاق الزمني المخصص:
                </span>
                <div className="flex items-center gap-3 w-full md:w-auto">
                  <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="px-4 py-2 bg-white border rounded-xl text-xs font-bold text-slate-800" />
                  <span className="text-slate-400 font-bold">إلى</span>
                  <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="px-4 py-2 bg-white border rounded-xl text-xs font-bold text-slate-800" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Advanced Filters Panel */}
        <AnimatePresence>
          {isAdvancedFiltersOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-2">فئة الحساب المشتري</label>
                    <div className="flex gap-2">
                      {['CLIENT', 'SUPER_ADMIN'].map(r => (
                        <button
                          key={r}
                          onClick={() => setRoles(prev => prev.includes(r) ? prev.filter(x => x !== r) : [...prev, r])}
                          className={cn("px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer", roles.includes(r) ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200")}
                        >
                          {r === 'CLIENT' ? 'عملاء المنصة' : 'المدراء'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-2">بوابات الدفع الإلكتروني</label>
                    <div className="flex gap-2">
                      {['PAYPAL', 'CYBERSOURCE'].map(p => (
                        <button
                          key={p}
                          onClick={() => setPaymentGateways(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])}
                          className={cn("px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer", paymentGateways.includes(p) ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200")}
                        >
                          {p === 'PAYPAL' ? 'PayPal' : 'CyberSource'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-2">المنطقة والمدينة الجغرافية</label>
                    <div className="relative">
                      <input type="text" placeholder="القدس، رام الله، غزة، نابلس..." value={city} onChange={e => setCity(e.target.value)} className="w-full pl-4 pr-10 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold" />
                      <MapPin className="absolute right-3.5 top-2.5 w-4 h-4 text-emerald-600" />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-200">
                  <button onClick={() => { setRoles([]); setPaymentGateways([]); setCity(""); }} className="text-xs font-black text-rose-600 hover:underline">
                    إعادة ضبط المصفيات
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 4. Top Executive Financial & KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Gross Revenue */}
        <div className="bg-gradient-to-br from-emerald-500/10 via-white to-white border border-emerald-200/80 p-6 rounded-[2.5rem] shadow-sm relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-md shadow-emerald-500/20">
              <Wallet className="w-6 h-6" />
            </div>
            {financial.revenueGrowth !== undefined && (
              <span className={cn(
                "flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black border",
                parseFloat(financial.revenueGrowth) >= 0 ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-rose-100 text-rose-800 border-rose-200"
              )}>
                {parseFloat(financial.revenueGrowth) >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                {Math.abs(parseFloat(financial.revenueGrowth))}%
              </span>
            )}
          </div>
          <div className="mt-6">
            <p className="text-slate-400 text-[11px] font-black uppercase mb-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-emerald-600" /> إجمالي الإيرادات المالية
            </p>
            <div className="text-2xl md:text-3xl font-black text-slate-900">{formatCurrency(financial.grossRevenue)}</div>
            <p className="text-[10px] text-slate-500 font-bold mt-2">متوسط القيمة الدائمة للعميل LTV: <span className="font-black text-slate-800">{formatCurrency(financial.platformLTV)}</span></p>
          </div>
        </div>

        {/* Net Profit */}
        <div className="bg-white border border-slate-200/80 p-6 rounded-[2.5rem] shadow-sm relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-2xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
            {financial.profitGrowth !== undefined && (
              <span className={cn(
                "flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black border",
                parseFloat(financial.profitGrowth) >= 0 ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"
              )}>
                {parseFloat(financial.profitGrowth) >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {Math.abs(parseFloat(financial.profitGrowth))}%
              </span>
            )}
          </div>
          <div className="mt-6">
            <p className="text-slate-400 text-[11px] font-black uppercase mb-1">صافي الأرباح المحتسبة</p>
            <div className="text-2xl md:text-3xl font-black text-slate-900">{formatCurrency(financial.netProfit)}</div>
            <p className="text-[10px] text-slate-400 font-bold mt-2">بعد الخصومات ورسوم البوابات والـ COGS</p>
          </div>
        </div>

        {/* Average Order Value (AOV) */}
        <div className="bg-white border border-slate-200/80 p-6 rounded-[2.5rem] shadow-sm relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-2xl flex items-center justify-center">
              <CreditCard className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">متوسط الشراء</span>
          </div>
          <div className="mt-6">
            <p className="text-slate-400 text-[11px] font-black uppercase mb-1">متوسط قيمة السلة (AOV)</p>
            <div className="text-2xl md:text-3xl font-black text-slate-900">{formatCurrency(financial.averageOrderValue)}</div>
            <p className="text-[10px] text-slate-400 font-bold mt-2">معدل الشراء لكل معاملة مكتملة بالمتجر</p>
          </div>
        </div>

        {/* Conversion Rate */}
        <div className="bg-white border border-slate-200/80 p-6 rounded-[2.5rem] shadow-sm relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 bg-blue-50 text-blue-700 border border-blue-100 rounded-2xl flex items-center justify-center">
              <Percent className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-blue-600">التحويل</span>
          </div>
          <div className="mt-6">
            <p className="text-slate-400 text-[11px] font-black uppercase mb-1">معدل تحويل الزوار للشراء</p>
            <div className="text-2xl md:text-3xl font-black text-slate-900">%{store.cartConversionRate}</div>
            <p className="text-[10px] text-slate-400 font-bold mt-2">الزيارات الكلية: <span className="font-black text-slate-800">{formatNum(traffic.totalVisitors)} زائر</span></p>
          </div>
        </div>

      </div>

      {/* 5. Dual-Engine Architecture Section (LMS vs Store Split & Synergy) */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base md:text-lg font-black text-slate-900">تكامل المحركين (LMS Platform & E-Commerce Store)</h2>
              <p className="text-slate-500 text-xs font-bold mt-0.5">توزيع المبيعات والإيرادات والتفاعل التكاملي بين الدورات والمنتجات الفيزيائية</p>
            </div>
          </div>

          {/* Engine Filter Tabs */}
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab("ALL")}
              className={cn("px-4 py-2 rounded-lg text-xs font-black transition-all cursor-pointer", activeTab === "ALL" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900")}
            >
              المحركان معاً
            </button>
            <button
              onClick={() => setActiveTab("LMS")}
              className={cn("px-4 py-2 rounded-lg text-xs font-black transition-all cursor-pointer", activeTab === "LMS" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900")}
            >
              منصة الدورات (LMS)
            </button>
            <button
              onClick={() => setActiveTab("STORE")}
              className={cn("px-4 py-2 rounded-lg text-xs font-black transition-all cursor-pointer", activeTab === "STORE" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900")}
            >
              متجر المنتجات (Store)
            </button>
          </div>
        </div>

        {/* Visual Revenue Share Bar */}
        <div className="space-y-3">
          <div className="flex justify-between items-center text-xs font-black">
            <span className="text-slate-700">توزيع مصادر الإيرادات عبر المحركات</span>
            <span className="text-slate-400">مجموع العوائد: {formatCurrency(financial.grossRevenue)}</span>
          </div>

          <div className="h-4 bg-slate-100 rounded-full overflow-hidden flex p-0.5 gap-1">
            <div
              style={{ width: `${engineShares.lms?.sharePercent || 0}%` }}
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              title={`دورات تعليمية: ${engineShares.lms?.sharePercent}%`}
            />
            <div
              style={{ width: `${engineShares.store?.sharePercent || 0}%` }}
              className="bg-blue-500 h-full rounded-full transition-all duration-500"
              title={`منتجات المتجر: ${engineShares.store?.sharePercent}%`}
            />
            <div
              style={{ width: `${engineShares.offers?.sharePercent || 0}%` }}
              className="bg-amber-500 h-full rounded-full transition-all duration-500"
              title={`عروض واشتراكات: ${engineShares.offers?.sharePercent}%`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <div>
                  <p className="text-xs font-black text-slate-800">دورات الأكاديمية (LMS)</p>
                  <p className="text-[10px] text-slate-500 font-bold">{formatNum(engineShares.lms?.itemsSold)} تسجيل دورة</p>
                </div>
              </div>
              <div className="text-left">
                <p className="text-sm font-black text-slate-900">{formatCurrency(engineShares.lms?.revenue)}</p>
                <p className="text-[10px] font-black text-emerald-700">%{engineShares.lms?.sharePercent}</p>
              </div>
            </div>

            <div className="bg-blue-50/40 p-4 rounded-2xl border border-blue-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-blue-500" />
                <div>
                  <p className="text-xs font-black text-slate-800">منتجات المتجر (Store)</p>
                  <p className="text-[10px] text-slate-500 font-bold">{formatNum(engineShares.store?.itemsSold)} قطعة مباعة</p>
                </div>
              </div>
              <div className="text-left">
                <p className="text-sm font-black text-slate-900">{formatCurrency(engineShares.store?.revenue)}</p>
                <p className="text-[10px] font-black text-blue-700">%{engineShares.store?.sharePercent}</p>
              </div>
            </div>

            <div className="bg-amber-50/40 p-4 rounded-2xl border border-amber-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <div>
                  <p className="text-xs font-black text-slate-800">عروض وباقات خاصة</p>
                  <p className="text-[10px] text-slate-500 font-bold">{formatNum(engineShares.offers?.itemsSold)} باقة منفذة</p>
                </div>
              </div>
              <div className="text-left">
                <p className="text-sm font-black text-slate-900">{formatCurrency(engineShares.offers?.revenue)}</p>
                <p className="text-[10px] font-black text-amber-700">%{engineShares.offers?.sharePercent}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Cross-Domain Synergy Card */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 text-white rounded-2xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-500/20 border border-emerald-500/40 rounded-xl flex items-center justify-center text-emerald-400">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">مؤشر التكامل الشرائي (Cross-Domain Synergy)</h3>
              <p className="text-slate-400 text-xs font-bold mt-0.5">الطلاب المشتركون بالدورات الذين قاموا أيضاً بشراء مستلزمات ومنتجات من المتجر</p>
            </div>
          </div>

          <div className="flex items-center gap-6 self-stretch md:self-auto justify-between border-t md:border-t-0 pt-3 md:pt-0 border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">الطلاب المشترون المزدوجون</span>
              <span className="text-lg font-black text-emerald-400">{formatNum(crossSynergy.crossUserCount)} طالب</span>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">إجمالي الإنفاق المزدوج</span>
              <span className="text-lg font-black text-white">{formatCurrency(crossSynergy.crossRevenue)}</span>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">نسبة التبني التكاملي</span>
              <span className="text-lg font-black text-amber-400">%{crossSynergy.crossAdoptionRate}</span>
            </div>
          </div>
        </div>

      </div>

      {/* 6. LMS Engine Intelligence Workspace */}
      {(activeTab === "ALL" || activeTab === "LMS") && (
        <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-100 text-emerald-800 rounded-xl flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">استخبارات منصة الأكاديمية (LMS Intelligence)</h2>
                <p className="text-slate-500 text-xs font-bold mt-0.5">معدلات إنجاز الطلاب، الاختبارات، الشهادات المعتمدة، والدورات الأكثر إقبالاً</p>
              </div>
            </div>

            <button onClick={() => navigate('/admin/lms/curriculum')} className="text-xs font-black text-emerald-700 hover:underline flex items-center gap-1">
              <span>إدارة المناهج والمسارات</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* LMS Metric Mini Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60">
              <span className="text-slate-500 text-[11px] font-black block mb-1">إجمالي الاشتراكات النشطة</span>
              <div className="text-xl font-black text-slate-900">{formatNum(lms.totalEnrollmentsCount)} <span className="text-xs text-slate-500">طالب</span></div>
              <p className="text-[10px] text-emerald-700 font-bold mt-1">نمو الفترات: +{lms.enrollmentGrowth}%</p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60">
              <span className="text-slate-500 text-[11px] font-black block mb-1">معدل إكمال الدورات</span>
              <div className="text-xl font-black text-emerald-700">%{lms.courseCompletionRate}</div>
              <p className="text-[10px] text-slate-500 font-bold mt-1">إجمالي المكتملين: {formatNum(lms.completedEnrollmentsCount)} طالب</p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60">
              <span className="text-slate-500 text-[11px] font-black block mb-1">نسبة اجتياز الاختبارات</span>
              <div className="text-xl font-black text-blue-700">%{lms.quizPassRate}</div>
              <p className="text-[10px] text-slate-500 font-bold mt-1">إجمالي الاختبارات المقدمة: {formatNum(lms.totalQuizSubmissionsCount)}</p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60">
              <span className="text-slate-500 text-[11px] font-black block mb-1">الشهادات الصادرة والمنتجة</span>
              <div className="text-xl font-black text-slate-900">{formatNum(lms.validCertificatesCount)} <span className="text-xs text-slate-500">شهادة</span></div>
              <p className="text-[10px] text-emerald-700 font-bold mt-1">المصدرة بالفترة: {formatNum(lms.periodCertificatesCount)}</p>
            </div>

          </div>

          {/* Top Courses & Top Instructors Split */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
            
            {/* Top Courses */}
            <div className="space-y-3">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" /> الدورات الأعلى إقبالاً وإيراداً
              </h3>

              <div className="space-y-2">
                {lms.topCourses && lms.topCourses.length > 0 ? (
                  lms.topCourses.map((c: any, i: number) => (
                    <div key={c.id || i} className="p-3.5 bg-slate-50/70 hover:bg-slate-50 rounded-2xl border border-slate-200/60 flex items-center justify-between gap-3 transition-all">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-black flex items-center justify-center shrink-0">{i + 1}</span>
                        <div>
                          <p className="text-xs font-black text-slate-900 line-clamp-1">{c.title}</p>
                          <p className="text-[10px] text-slate-500 font-bold flex items-center gap-2 mt-0.5">
                            <span>{formatNum(c.enrollmentsCount)} طالب مسجل</span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 text-amber-600 font-black"><Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {c.avgRating}</span>
                          </p>
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-xs font-black text-slate-900 block">{formatCurrency(c.revenue)}</span>
                        <span className="text-[10px] text-slate-400 font-bold">{formatCurrency(c.price)} / الاشتراك</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 font-bold p-4 text-center">لا توجد بيانات دورات متاحة بالفترة المحددة</p>
                )}
              </div>
            </div>

            {/* Top Instructors */}
            <div className="space-y-3">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" /> نخبة المحاضرين والمعلمين
              </h3>

              <div className="space-y-2">
                {lms.topInstructors && lms.topInstructors.length > 0 ? (
                  lms.topInstructors.map((ins: any, i: number) => (
                    <div key={ins.id || i} className="p-3.5 bg-slate-50/70 hover:bg-slate-50 rounded-2xl border border-slate-200/60 flex items-center justify-between gap-3 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-slate-900 text-white font-black text-xs flex items-center justify-center shrink-0">
                          {ins.name ? ins.name.charAt(0) : 'م'}
                        </div>
                        <div>
                          <p className="text-xs font-black text-slate-900">{ins.name}</p>
                          <p className="text-[10px] text-slate-500 font-bold">{ins.coursesCount} دورات تدريبية • {formatNum(ins.totalStudents)} طالب</p>
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-xs font-black text-emerald-800">{formatCurrency(ins.totalRevenue)}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 font-bold p-4 text-center">لا توجد إحصائيات للمدرسين حالياً</p>
                )}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* 7. E-Commerce Store Intelligence Workspace */}
      {(activeTab === "ALL" || activeTab === "STORE") && (
        <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 text-blue-800 rounded-xl flex items-center justify-center">
                <ShoppingCart className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">استخبارات المتجر الإلكتروني (Store Intelligence)</h2>
                <p className="text-slate-500 text-xs font-bold mt-0.5">دورة حياة الطلبات، سرعة تصريف المخزون، والمنتجات الأكثر مبيعاً</p>
              </div>
            </div>

            <button onClick={() => navigate('/admin/orders')} className="text-xs font-black text-blue-700 hover:underline flex items-center gap-1">
              <span>عرض سجل الطلبات</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Order Lifecycle Status Grid */}
          <div>
            <h3 className="text-xs font-black text-slate-700 mb-3 uppercase tracking-wider">حالة الطلبات ودورة التجهيز (Order Status Lifecycle)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              
              <div className="p-3.5 bg-amber-50/50 border border-amber-200/60 rounded-2xl text-center">
                <span className="text-[10px] font-black text-amber-800 block">بانتظار المراجعة</span>
                <span className="text-lg font-black text-amber-900">{formatNum(store.statusBreakdown?.PENDING)}</span>
              </div>

              <div className="p-3.5 bg-blue-50/50 border border-blue-200/60 rounded-2xl text-center">
                <span className="text-[10px] font-black text-blue-800 block">قيد التجهيز</span>
                <span className="text-lg font-black text-blue-900">{formatNum(store.statusBreakdown?.PROCESSING)}</span>
              </div>

              <div className="p-3.5 bg-indigo-50/50 border border-indigo-200/60 rounded-2xl text-center">
                <span className="text-[10px] font-black text-indigo-800 block">تم الشحن</span>
                <span className="text-lg font-black text-indigo-900">{formatNum(store.statusBreakdown?.SHIPPED)}</span>
              </div>

              <div className="p-3.5 bg-emerald-50/50 border border-emerald-200/60 rounded-2xl text-center">
                <span className="text-[10px] font-black text-emerald-800 block">تم التوصيل</span>
                <span className="text-lg font-black text-emerald-900">{formatNum(store.statusBreakdown?.DELIVERED)}</span>
              </div>

              <div className="p-3.5 bg-teal-50/50 border border-teal-200/60 rounded-2xl text-center">
                <span className="text-[10px] font-black text-teal-800 block">مكتمل ومسدد</span>
                <span className="text-lg font-black text-teal-900">{formatNum(store.statusBreakdown?.COMPLETED)}</span>
              </div>

              <div className="p-3.5 bg-rose-50/50 border border-rose-200/60 rounded-2xl text-center">
                <span className="text-[10px] font-black text-rose-800 block">ملغى / مسترجع</span>
                <span className="text-lg font-black text-rose-900">{formatNum((store.statusBreakdown?.CANCELED || 0) + (store.statusBreakdown?.REFUNDED || 0))}</span>
              </div>

            </div>
          </div>

          {/* Top Products & Low Stock Split */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
            
            {/* Top Selling Products */}
            <div className="space-y-3">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-600" /> المنتجات الأكثر مبيعاً
              </h3>

              <div className="space-y-2">
                {store.topSellingProducts && store.topSellingProducts.length > 0 ? (
                  store.topSellingProducts.map((p: any, i: number) => (
                    <div key={p.id || i} className="p-3.5 bg-slate-50/70 hover:bg-slate-50 rounded-2xl border border-slate-200/60 flex items-center justify-between gap-3 transition-all">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-800 text-xs font-black flex items-center justify-center shrink-0">{i + 1}</span>
                        <div>
                          <p className="text-xs font-black text-slate-900 line-clamp-1">{p.name}</p>
                          <p className="text-[10px] text-slate-500 font-bold mt-0.5">{p.categoryName} • تم بيع {formatNum(p.count)} قطعة</p>
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-xs font-black text-slate-900 block">{formatCurrency(p.revenue)}</span>
                        <span className="text-[10px] text-slate-400 font-bold">المخزون المتبقي: {p.stock}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 font-bold p-4 text-center">لا توجد مبيعات منتجات بالخط الزمني المحسوب</p>
                )}
              </div>
            </div>

            {/* Low Stock Alerts Grid */}
            <div className="space-y-3">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600" /> تنبيهات سرعة نفاذ المخزون
              </h3>

              <div className="space-y-2">
                {store.lowStockProducts && store.lowStockProducts.length > 0 ? (
                  store.lowStockProducts.map((p: any) => (
                    <div key={p.id} className="p-3.5 bg-amber-50/40 rounded-2xl border border-amber-200/60 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-black text-slate-900">{p.name}</p>
                        <p className="text-[10px] text-slate-500 font-bold">{p.category?.name || "منتج عام"}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="px-2.5 py-1 bg-amber-100 text-amber-900 text-[10px] font-black rounded-lg border border-amber-200">
                          متبقي {p.stock} قطع فقط
                        </span>
                        <button onClick={() => navigate(`/admin/products`)} className="p-1.5 bg-white border rounded-lg text-slate-600 hover:bg-slate-100">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-emerald-600 font-bold p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 text-center">
                    جميع المنتجات في المتجر تتمتع بمستويات مخزون آمنة (أكثر من 5 قطع).
                  </p>
                )}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* 8. Interactive Multi-Chart Visualizations */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* Main Revenue & Traffic Trend Area Chart */}
        <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm xl:col-span-2 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-black text-slate-900 text-base">المسار الزمني للإيرادات وحركة الزوار</h3>
              <p className="text-slate-400 text-xs font-bold mt-1">تتبع التزامن الفعلي بين تدفق الزيارات وتوليد العوائد المالية بالمنظومة</p>
            </div>

            <div className="flex gap-4 items-center bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="font-black text-slate-700">الإيرادات ({CURRENCY_CONFIG.symbol})</span>
              </div>
              <div className="w-px h-3 bg-slate-200" />
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="font-black text-slate-700">الزوار الفريدون</span>
              </div>
            </div>
          </div>

          <div className="h-[360px] w-full pt-2" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '16px', color: '#fff' }} />
                <Area yAxisId="left" type="monotone" dataKey="revenue" name="الإيرادات" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                <Area yAxisId="right" type="monotone" dataKey="visitors" name="الزوار" stroke="#3b82f6" strokeWidth={2} strokeDasharray="3 3" fillOpacity={1} fill="url(#colorVisitors)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Device & Geographic Distribution */}
        <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-6 flex flex-col justify-between">
          <div>
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-base">توزيع الأجهزة والمناطق</h3>
              <p className="text-slate-400 text-xs font-bold mt-0.5">أنواع الأجهزة المستخدمة وأبرز المدن الشرائية</p>
            </div>

            {/* Device breakdown list */}
            <div className="mt-5 space-y-3">
              {traffic.deviceBreakdown && traffic.deviceBreakdown.length > 0 ? (
                traffic.deviceBreakdown.map((dev: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                    <div className="flex items-center gap-2.5">
                      {dev.device === 'جوال' ? <Smartphone className="w-4 h-4 text-blue-600" /> : dev.device === 'أجهزة لوحية' ? <Tablet className="w-4 h-4 text-amber-600" /> : <Laptop className="w-4 h-4 text-emerald-600" />}
                      <span className="text-xs font-black text-slate-800">{dev.device}</span>
                    </div>
                    <span className="text-xs font-black text-slate-900">{formatNum(dev.count)} زائر</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 font-bold p-3 text-center">لا توجد بيانات أجهزة مسجلة</p>
              )}
            </div>
          </div>

          {/* Top Cities List */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">أعلى المدن تحقيقاً للمبيعات:</span>
            {store.topCities && store.topCities.length > 0 ? (
              store.topCities.map((c: any, i: number) => (
                <div key={i} className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5"><MapPin className="w-3 h-3 text-emerald-600" /> {c.name}</span>
                  <span className="font-black text-slate-900">{formatCurrency(c.revenue)}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 font-bold">لا توجد بيانات مدن مسجلة</p>
            )}
          </div>
        </div>

      </div>

      {/* 9. Top Customers Leaderboard */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-5">
        <div className="flex justify-between items-center border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 text-amber-900 rounded-xl flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">نخبة كبار العملاء والطلاب (Top Customers LTV)</h2>
              <p className="text-slate-500 text-xs font-bold mt-0.5">الحسابات الأكثر إنفاقاً وتفاعلاً مع المنظومة</p>
            </div>
          </div>

          <button onClick={() => navigate('/admin/users')} className="text-xs font-black text-slate-700 hover:underline">
            إدارة كافة المستخدمين
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-black">
                <th className="pb-3 pr-4">العميل / الطالب</th>
                <th className="pb-3">البريد الإلكتروني</th>
                <th className="pb-3 text-center">عدد المعاملات</th>
                <th className="pb-3 text-left pl-4">إجمالي الإنفاق الكلي (LTV)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.topCustomers && users.topCustomers.length > 0 ? (
                users.topCustomers.map((cust: any, idx: number) => (
                  <tr key={cust.id || idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 pr-4 font-black text-slate-900 flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-slate-900 text-white font-black text-[10px] flex items-center justify-center">
                        {cust.name ? cust.name.charAt(0) : 'ع'}
                      </div>
                      <span>{cust.name}</span>
                    </td>
                    <td className="py-3.5 text-slate-500 font-bold">{cust.email}</td>
                    <td className="py-3.5 text-center font-black text-slate-800">{cust.ordersCount} طلبات</td>
                    <td className="py-3.5 text-left pl-4 font-black text-emerald-800">{formatCurrency(cust.totalSpend)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400 font-bold">لا يوجد كبار عملاء مسجلين بالفترة الحالية</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default Overview;
