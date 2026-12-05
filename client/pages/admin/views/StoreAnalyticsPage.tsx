import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@client/lib/utils';
import { formatPrice, CURRENCY_CONFIG } from '@client/utils/priceUtils';
import { fetchApi } from '../../../services/api';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip as RechartsTooltip,
  CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Legend, LineChart, Line
} from 'recharts';
import {
  BarChart3, TrendingUp, TrendingDown, DollarSign, ShoppingCart, Package,
  AlertTriangle, CheckCircle2, RefreshCw, Calendar, Filter, ArrowUpRight,
  ArrowDownRight, ChevronDown, ChevronUp, Layers, Users, Percent, Truck,
  CreditCard, Award, ShieldAlert, Search, ExternalLink, Download, MapPin,
  Tag, Box, Info, Sparkles, Clock, ShoppingBag, Coins, Receipt, ShieldCheck,
  Zap, ArrowLeftRight, Activity, Star, RefreshCcw, PieChart as PieChartIcon,
  ShoppingBasket, UserCheck, Repeat, FileSpreadsheet, PercentCircle, ArrowRight
} from 'lucide-react';

interface StoreAnalyticsData {
  financial: {
    grossSales: number;
    netSales: number;
    grossProfit: number;
    grossMarginPercent: string;
    netMarginPercent: string;
    totalDiscount: number;
    discountRatePercent: string;
    totalCogs: number;
    totalTax: number;
    avgTaxPerOrder: number;
    totalShipping: number;
    avgShippingPerOrder: number;
    totalGatewayFees: number;
    refundsTotal: number;
    averageOrderValue: number;
    unitsPerTransaction: string;
    clv: number;
    revenueGrowth: string;
    netSalesGrowth: string;
    ordersGrowth: string;
    aovGrowth: string;
  };
  fulfillmentPipeline: {
    totalOrders: number;
    paidOrdersCount: number;
    refundedOrdersCount: number;
    cancelledOrdersCount: number;
    statusBreakdown: Record<string, number>;
    refundRate: string;
    cancellationRate: string;
    avgFulfillmentDays: string;
    gatewayBreakdown: Array<{
      gateway: string;
      nameAr: string;
      revenue: number;
      ordersCount: number;
      sharePercent: string;
    }>;
  };
  inventoryHealth: {
    totalProductsCount: number;
    totalInventoryValue: number;
    totalInventoryCost: number;
    lowStockCount: number;
    outOfStockCount: number;
    lowStockProducts: Array<{
      id: string;
      name: string;
      sku: string;
      stock: number;
      price: number;
      cost: number;
      image: string;
      categoryName: string;
    }>;
  };
  productPerformance: {
    topSellingProducts: Array<{
      id: string;
      name: string;
      sku: string;
      categoryName: string;
      price: number;
      cost: number;
      stock: number;
      image: string;
      unitsSold: number;
      revenue: number;
    }>;
    categoryPerformance: Array<{
      categoryName: string;
      unitsSold: number;
      revenue: number;
      sharePercent: string;
    }>;
    totalUnitsSold: number;
  };
  customerTelemetry: {
    totalStoreBuyers: number;
    newBuyersCount: number;
    repeatBuyersCount: number;
    newBuyersRevenue: number;
    repeatBuyersRevenue: number;
    repeatBuyerRate: string;
    topStoreCustomers: Array<{
      userId: string;
      email: string;
      name: string;
      avatar?: string;
      totalSpend: number;
      ordersCount: number;
    }>;
    topCities: Array<{
      city: string;
      revenue: number;
      ordersCount: number;
    }>;
  };
  couponsPerformance: {
    topCoupons: Array<{
      id: string;
      code: string;
      type: string;
      value: number;
      usageCount: number;
    }>;
    totalCouponDiscount: number;
  };
  timeSeries: Array<{
    name: string;
    sales: number;
    unitsSold: number;
    ordersCount: number;
  }>;
}

const CATEGORY_COLORS = ['#f43f5e', '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#06b6d4', '#6366f1', '#ec4899'];

export const StoreAnalyticsPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<StoreAnalyticsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filters State
  const [timeframe, setTimeframe] = useState<string>('current_month');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('ALL');
  const [orderStatus, setOrderStatus] = useState<string>('ALL');
  const [paymentGateway, setPaymentGateway] = useState<string>('ALL');
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState<boolean>(false);

  // Categories Dropdown state
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);

  // Fetch categories list for filters
  useEffect(() => {
    fetchApi('/store/categories')
      .then((res: any) => {
        if (Array.isArray(res)) setCategories(res);
        else if (res && Array.isArray(res.categories)) setCategories(res.categories);
      })
      .catch(() => {});
  }, []);

  const fetchAnalytics = useCallback(async (isManualRefresh = false) => {
    const params = new URLSearchParams();
    params.append('timeframe', timeframe);
    if (timeframe === 'custom') {
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
    }
    if (categoryId !== 'ALL') params.append('categoryId', categoryId);
    if (orderStatus !== 'ALL') params.append('orderStatus', orderStatus);
    if (paymentGateway !== 'ALL') params.append('paymentGateway', paymentGateway);

    const queryKey = params.toString();

    if (isManualRefresh) setIsRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const response = await fetchApi(`/admin/store-analytics?${queryKey}`, {
        _skipCache: isManualRefresh
      });

      if (response) {
        setData(response);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error('Failed to load store analytics', err);
      setError(err?.message || 'تعذر تحميل استخبارات المتجر الإستراتيجية. يرجى التحقق من الاتصال.');
    } finally {
      setLoading(false);
      if (isManualRefresh) {
        setTimeout(() => setIsRefreshing(false), 500);
      }
    }
  }, [timeframe, startDate, endDate, categoryId, orderStatus, paymentGateway]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExportSummary = () => {
    if (!data) return;
    const csvRows = [
      ['Metric', 'Value'],
      ['Gross Store Sales', data.financial.grossSales],
      ['Net Store Sales', data.financial.netSales],
      ['Gross Profit', data.financial.grossProfit],
      ['Gross Profit Margin (%)', data.financial.grossMarginPercent],
      ['Net Profit Margin (%)', data.financial.netMarginPercent],
      ['Total COGS', data.financial.totalCogs],
      ['Total Discounts', data.financial.totalDiscount],
      ['Discount Rate (%)', data.financial.discountRatePercent],
      ['Total Shipping Revenue', data.financial.totalShipping],
      ['Total Tax Collected', data.financial.totalTax],
      ['Total Gateway Fees', data.financial.totalGatewayFees],
      ['Total Orders', data.fulfillmentPipeline.totalOrders],
      ['Paid Orders Count', data.fulfillmentPipeline.paidOrdersCount],
      ['Average Order Value (AOV)', data.financial.averageOrderValue],
      ['Units Per Transaction (UPT)', data.financial.unitsPerTransaction],
      ['Customer Lifetime Value (CLV)', data.financial.clv],
      ['Repeat Buyer Rate (%)', data.customerTelemetry.repeatBuyerRate],
      ['Total Products Count', data.inventoryHealth.totalProductsCount],
      ['Total Inventory Value', data.inventoryHealth.totalInventoryValue],
      ['Out of Stock Count', data.inventoryHealth.outOfStockCount],
      ['Low Stock Count', data.inventoryHealth.lowStockCount],
      ['Average Fulfillment Days', data.fulfillmentPipeline.avgFulfillmentDays],
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `store_intelligence_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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

  const timeframes = [
    { id: 'today', label: 'اليوم' },
    { id: 'past_7_days', label: '7 أيام' },
    { id: 'current_month', label: 'هذا الشهر' },
    { id: 'ytd', label: 'السنة الحالية' },
    { id: 'all', label: 'كافة الفترات' },
    { id: 'custom', label: 'تحديد تاريخ' }
  ];

  if (error) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center gap-5 text-center p-8 bg-white rounded-[2.5rem] border border-rose-100 shadow-[0_12px_40px_rgba(244,63,94,0.04)] max-w-lg mx-auto my-12" dir="rtl">
        <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 mb-2">
          <AlertTriangle className="w-8 h-8 animate-bounce" />
        </div>
        <h3 className="font-black text-slate-800 text-xl md:text-2xl">تعذر تحميل استخبارات المتجر الإستراتيجية</h3>
        <p className="text-slate-500 text-xs leading-relaxed max-w-sm">{error}</p>
        <button onClick={() => fetchAnalytics(true)} className="mt-2 px-6 py-3.5 bg-slate-900 text-white rounded-xl text-xs font-black hover:bg-slate-800 transition-all flex items-center gap-2 cursor-pointer shadow-lg">
          <RefreshCw className="w-4 h-4" />
          إعادة المحاولة
        </button>
      </div>
    );
  }

  // Skeleton Loader
  if (loading && !data) {
    return (
      <div className="space-y-8 p-2" dir="rtl">
        <div className="h-28 bg-slate-100 rounded-[2.5rem] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-36 bg-slate-100 rounded-[2.5rem] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="h-96 bg-slate-100 rounded-[2.5rem] animate-pulse xl:col-span-2" />
          <div className="h-96 bg-slate-100 rounded-[2.5rem] animate-pulse" />
        </div>
      </div>
    );
  }

  const fin = data?.financial || {
    grossSales: 0, netSales: 0, grossProfit: 0, grossMarginPercent: '0.0', netMarginPercent: '0.0',
    totalDiscount: 0, discountRatePercent: '0.0', totalCogs: 0, totalTax: 0, avgTaxPerOrder: 0,
    totalShipping: 0, avgShippingPerOrder: 0, totalGatewayFees: 0, refundsTotal: 0,
    averageOrderValue: 0, unitsPerTransaction: '0.00', clv: 0, revenueGrowth: '0.0', netSalesGrowth: '0.0',
    ordersGrowth: '0.0', aovGrowth: '0.0'
  };

  const pipe = data?.fulfillmentPipeline || {
    totalOrders: 0, paidOrdersCount: 0, refundedOrdersCount: 0, cancelledOrdersCount: 0,
    statusBreakdown: {}, refundRate: '0.0', cancellationRate: '0.0', avgFulfillmentDays: '1.8',
    gatewayBreakdown: []
  };

  const inv = data?.inventoryHealth || {
    totalProductsCount: 0, totalInventoryValue: 0, totalInventoryCost: 0,
    lowStockCount: 0, outOfStockCount: 0, lowStockProducts: []
  };

  const prod = data?.productPerformance || {
    topSellingProducts: [], categoryPerformance: [], totalUnitsSold: 0
  };

  const cust = data?.customerTelemetry || {
    totalStoreBuyers: 0, newBuyersCount: 0, repeatBuyersCount: 0, newBuyersRevenue: 0,
    repeatBuyersRevenue: 0, repeatBuyerRate: '0.0', topStoreCustomers: [], topCities: []
  };

  const coup = data?.couponsPerformance || {
    topCoupons: [], totalCouponDiscount: 0
  };

  const timeSeries = data?.timeSeries || [];

  return (
    <div className="space-y-8 pb-16 relative font-sans" dir="rtl">

      {/* Atmospheric Background Accents */}
      <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-rose-500/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/3 left-10 w-[400px] h-[400px] bg-amber-500/5 rounded-full blur-[140px] pointer-events-none" />

      {/* 1. Executive Header Command Hub */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-[0_12px_35px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="flex items-center gap-5 relative z-10">
          <div className="relative">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-rose-600 via-amber-500 to-indigo-600 opacity-20 blur-sm" />
            <div className="relative w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-slate-900/10">
              <ShoppingBag className="w-8 h-8 text-rose-400" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
                لوحة قيادة المتجر الإستراتيجية (Store Intelligence Dashboard)
              </h1>
              <span className="px-3 py-1 bg-rose-50 text-rose-800 text-[10px] font-black rounded-lg border border-rose-200/60 flex items-center gap-1.5">
                <span className="w-2 h-2 bg-rose-500 rounded-full animate-ping" />
                تحليلات المتجر اللحظية المباشرة
              </span>
            </div>
            <p className="text-slate-500 text-xs font-bold leading-relaxed">
              {getArabicDate()} • تحليلات عميقة لمبيعات المتجر، ربحية الكتالوج، خطوط الإمداد، وحصص بوابات الدفع.
            </p>
          </div>
        </div>

        <div className="relative z-10 flex w-full lg:w-auto items-center justify-between lg:justify-end gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <button
            onClick={handleExportSummary}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-black rounded-2xl border border-rose-200 transition-all cursor-pointer"
            title="تصدير تقرير متجر شامل CSV"
          >
            <Download className="w-4 h-4 text-rose-600" />
            <span>تصدير التقرير (CSV)</span>
          </button>

          <button
            onClick={() => fetchAnalytics(true)}
            disabled={isRefreshing}
            className="flex items-center justify-center gap-2.5 px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-2xl shadow-lg shadow-slate-950/10 transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={cn("w-4 h-4 text-rose-400 transition-transform", isRefreshing && "animate-spin")} />
            <span>{isRefreshing ? "جاري التحديث..." : "تحديث الإحصائيات"}</span>
          </button>
        </div>
      </div>

      {/* 2. Dynamic Timeframe & Filter Control Deck */}
      <div className="bg-white p-5 md:p-6 rounded-[2.5rem] border border-slate-200/80 shadow-[0_10px_30px_rgba(0,0,0,0.01)] space-y-5">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-6 bg-rose-500 rounded-full" />
            <div>
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest">تصفية الخط الزمني والكتالوج</h3>
              <p className="text-[10px] text-slate-400 font-bold">اختر النطاق الزمني والتصنيف لتحديد أداء المبيعات</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {/* Timeframe Selector Pills */}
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
                  {timeframe === tf.id && <Calendar className="w-3.5 h-3.5 text-rose-400" />}
                  {tf.label}
                </button>
              ))}
            </div>

            {/* Advanced Filters Button */}
            <button
              onClick={() => setIsAdvancedFiltersOpen(!isAdvancedFiltersOpen)}
              className={cn(
                "px-4 py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 border cursor-pointer select-none bg-white",
                isAdvancedFiltersOpen || categoryId !== 'ALL' || orderStatus !== 'ALL' || paymentGateway !== 'ALL'
                  ? "border-rose-500 bg-rose-50/30 text-rose-950 font-black"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              )}
            >
              <Filter className="w-3.5 h-3.5 text-rose-600" />
              <span>مصفيات الكتالوج والدفع</span>
              {(categoryId !== 'ALL' || orderStatus !== 'ALL' || paymentGateway !== 'ALL') && (
                <span className="flex items-center justify-center bg-rose-600 text-white rounded-full w-4.5 h-4.5 text-[9px] font-black">
                  {(categoryId !== 'ALL' ? 1 : 0) + (orderStatus !== 'ALL' ? 1 : 0) + (paymentGateway !== 'ALL' ? 1 : 0)}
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
                  <Calendar className="w-4 h-4 text-rose-600" /> النطاق الزمني المخصص:
                </span>
                <div className="flex items-center gap-3 w-full md:w-auto">
                  <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-4 py-2 bg-white border rounded-xl text-xs font-bold text-slate-800" />
                  <span className="text-slate-400 font-bold">إلى</span>
                  <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-4 py-2 bg-white border rounded-xl text-xs font-bold text-slate-800" />
                  <button onClick={() => fetchAnalytics(false)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-black hover:bg-slate-800 cursor-pointer">
                    تطبيق
                  </button>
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
                    <label className="block text-xs font-black text-slate-700 mb-2">التصنيف التجاري</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                    >
                      <option value="ALL">جميع التصنيفات</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-2">حالة الطلب التنفيذية</label>
                    <select
                      value={orderStatus}
                      onChange={(e) => setOrderStatus(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                    >
                      <option value="ALL">جميع الحالات</option>
                      <option value="PENDING">قيد الانتظار (PENDING)</option>
                      <option value="PROCESSING">قيد التجهيز (PROCESSING)</option>
                      <option value="SHIPPED">تم الشحن (SHIPPED)</option>
                      <option value="DELIVERED">تم التسليم (DELIVERED)</option>
                      <option value="COMPLETED">مكتمل ومسدد (COMPLETED)</option>
                      <option value="CANCELLED">ملغي (CANCELLED)</option>
                      <option value="REFUNDED">مسترجع (REFUNDED)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-2">بوابة الدفع الإلكتروني</label>
                    <select
                      value={paymentGateway}
                      onChange={(e) => setPaymentGateway(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                    >
                      <option value="ALL">جميع البوابات</option>
                      <option value="PAYPAL">PayPal (بايبال)</option>
                      <option value="CYBERSOURCE">Cybersource (بطاقات)</option>
                      <option value="COD">الدفع عند الاستلام (COD)</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-200">
                  <button
                    onClick={() => { setCategoryId("ALL"); setOrderStatus("ALL"); setPaymentGateway("ALL"); }}
                    className="text-xs font-black text-rose-600 hover:underline cursor-pointer"
                  >
                    إعادة ضبط المصفيات
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 3. Executive Financial KPI Strip (6 High-Density Summary Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        
        {/* Card 1: Gross Sales */}
        <div className="bg-gradient-to-br from-rose-500/10 via-white to-white border border-rose-200/80 p-5 rounded-[2rem] shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="w-10 h-10 bg-rose-600 text-white rounded-xl flex items-center justify-center shadow-md shadow-rose-600/20">
              <DollarSign className="w-5 h-5" />
            </div>
            {fin.revenueGrowth !== undefined && (
              <span className={cn(
                "flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black border",
                parseFloat(fin.revenueGrowth) >= 0 ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-rose-100 text-rose-800 border-rose-200"
              )}>
                {parseFloat(fin.revenueGrowth) >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {Math.abs(parseFloat(fin.revenueGrowth))}%
              </span>
            )}
          </div>
          <div className="mt-4">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-rose-600" /> إجمالي المبيعات
            </p>
            <div className="text-xl font-black text-slate-900 truncate">{formatCurrency(fin.grossSales)}</div>
            <p className="text-[10px] text-slate-500 font-bold mt-1.5">القيم الإجمالية قبل Deductions</p>
          </div>
        </div>

        {/* Card 2: Net Profit & Net Margin */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-[2rem] shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="w-10 h-10 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] font-black rounded-md border border-emerald-200">
              هامش صافي %{fin.netMarginPercent}
            </span>
          </div>
          <div className="mt-4">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">صافي الربح الفعلي</p>
            <div className="text-xl font-black text-slate-900 truncate">{formatCurrency(fin.netSales)}</div>
            <p className="text-[10px] text-slate-400 font-bold mt-1.5">بعد COGS والخصومات والرسوم</p>
          </div>
        </div>

        {/* Card 3: Gross Profit & COGS */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-[2rem] shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="w-10 h-10 bg-blue-50 text-blue-700 border border-blue-100 rounded-xl flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 bg-blue-50 text-blue-800 text-[10px] font-black rounded-md border border-blue-200">
              هامش إجمالي %{fin.grossMarginPercent}
            </span>
          </div>
          <div className="mt-4">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">إجمالي الربح التجاري</p>
            <div className="text-xl font-black text-slate-900 truncate">{formatCurrency(fin.grossProfit)}</div>
            <p className="text-[10px] text-slate-400 font-bold mt-1.5">تكلفة البضاعة: {formatCurrency(fin.totalCogs)}</p>
          </div>
        </div>

        {/* Card 4: Average Order Value (AOV) */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-[2rem] shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="w-10 h-10 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-xl flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            {fin.aovGrowth !== undefined && (
              <span className={cn(
                "flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black border",
                parseFloat(fin.aovGrowth) >= 0 ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-rose-100 text-rose-800 border-rose-200"
              )}>
                {parseFloat(fin.aovGrowth) >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {Math.abs(parseFloat(fin.aovGrowth))}%
              </span>
            )}
          </div>
          <div className="mt-4">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">متوسط قيمة السلة (AOV)</p>
            <div className="text-xl font-black text-slate-900 truncate">{formatCurrency(fin.averageOrderValue)}</div>
            <p className="text-[10px] text-slate-400 font-bold mt-1.5">من أصل {pipe.paidOrdersCount} طلب مدفوع</p>
          </div>
        </div>

        {/* Card 5: Basket Density (UPT) */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-[2rem] shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="w-10 h-10 bg-purple-50 text-purple-700 border border-purple-100 rounded-xl flex items-center justify-center">
              <ShoppingBasket className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 bg-purple-50 text-purple-800 text-[10px] font-black rounded-md border border-purple-200">
              UPT Basket
            </span>
          </div>
          <div className="mt-4">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">قطع لكل معاملة</p>
            <div className="text-xl font-black text-slate-900 truncate">{fin.unitsPerTransaction} قطعة</div>
            <p className="text-[10px] text-slate-400 font-bold mt-1.5">إجمالي المبيعات {prod.totalUnitsSold} قطعة</p>
          </div>
        </div>

        {/* Card 6: Customer CLV & Repeat Rate */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-[2rem] shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="w-10 h-10 bg-amber-50 text-amber-700 border border-amber-100 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <span className="px-2 py-0.5 bg-amber-50 text-amber-800 text-[10px] font-black rounded-md border border-amber-200">
              معدل تكرار %{cust.repeatBuyerRate}
            </span>
          </div>
          <div className="mt-4">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-1">القيمة الدائمة (CLV)</p>
            <div className="text-xl font-black text-slate-900 truncate">{formatCurrency(fin.clv)}</div>
            <p className="text-[10px] text-slate-400 font-bold mt-1.5">إجمالي {cust.totalStoreBuyers} عميل مسجل</p>
          </div>
        </div>

      </div>

      {/* 4. Financial Deductions & Cost Matrix Strip */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5 text-rose-600" />
            <div>
              <h3 className="text-base font-black text-slate-900">هيكلية الخصومات، التكاليف، والضرائب (Financial Deductions & Margin Matrix)</h3>
              <p className="text-slate-400 text-xs font-bold mt-0.5">تفصيل الخصومات المقدمة، تكاليف البضائع، وإيرادات الشحن والضرائب المحتسبة</p>
            </div>
          </div>
          <span className="text-xs font-black text-slate-700 bg-slate-100 px-3 py-1 rounded-xl">
            معدل الخصم الكلي: %{fin.discountRatePercent}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pt-2">
          
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-1">
            <span className="text-slate-500 text-[11px] font-black block">إجمالي الخصومات والعروض</span>
            <div className="text-lg font-black text-rose-600">{formatCurrency(fin.totalDiscount)}</div>
            <p className="text-[10px] text-slate-400 font-bold">نسبة %{fin.discountRatePercent} من المبيعات</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-1">
            <span className="text-slate-500 text-[11px] font-black block">تكلفة البضاعة المباعة (COGS)</span>
            <div className="text-lg font-black text-slate-800">{formatCurrency(fin.totalCogs)}</div>
            <p className="text-[10px] text-emerald-700 font-bold">
              هامش ربح إجمالي: %{fin.grossMarginPercent}
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-1">
            <span className="text-slate-500 text-[11px] font-black block">إيرادات الشحن والتوصيل</span>
            <div className="text-lg font-black text-indigo-700">{formatCurrency(fin.totalShipping)}</div>
            <p className="text-[10px] text-slate-400 font-bold">متوسط الشحن: {formatCurrency(fin.avgShippingPerOrder)}/طلب</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-1">
            <span className="text-slate-500 text-[11px] font-black block">إجمالي الضرائب المجمعة</span>
            <div className="text-lg font-black text-blue-700">{formatCurrency(fin.totalTax)}</div>
            <p className="text-[10px] text-slate-400 font-bold">متوسط الضريبة: {formatCurrency(fin.avgTaxPerOrder)}/طلب</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-1">
            <span className="text-slate-500 text-[11px] font-black block">رسوم بوابات الدفع</span>
            <div className="text-lg font-black text-amber-700">{formatCurrency(fin.totalGatewayFees)}</div>
            <p className="text-[10px] text-slate-400 font-bold">اقتطاعات العمليات الإلكترونية</p>
          </div>

        </div>
      </div>

      {/* 5. Order Fulfillment Pipeline & Gateway Share */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-rose-100 text-rose-800 rounded-xl flex items-center justify-center">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">مسار تنفيذ طلبات المتجر وسرعة التوصيل</h2>
              <p className="text-slate-500 text-xs font-bold mt-0.5">حالة الطلبات الحية، توزيع بوابات الدفع، ومتوسط سرعة التجهيز والتوصيل</p>
            </div>
          </div>

          <button onClick={() => navigate('/admin/orders')} className="text-xs font-black text-rose-700 hover:underline flex items-center gap-1 cursor-pointer">
            <span>إدارة جميع الطلبات</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Order Lifecycle Pipeline Grid */}
        <div>
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">دورة حياة حالة الطلبات (Order Status Pipeline)</h3>
            <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              متوسط سرعة التسليم: {pipe.avgFulfillmentDays} يوم
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            
            <div className="p-3.5 bg-amber-50/50 border border-amber-200/60 rounded-2xl text-center">
              <span className="text-[10px] font-black text-amber-800 block">بانتظار المراجعة</span>
              <span className="text-lg font-black text-amber-900">{formatNum(pipe.statusBreakdown?.PENDING || 0)}</span>
            </div>

            <div className="p-3.5 bg-blue-50/50 border border-blue-200/60 rounded-2xl text-center">
              <span className="text-[10px] font-black text-blue-800 block">قيد التجهيز</span>
              <span className="text-lg font-black text-blue-900">{formatNum(pipe.statusBreakdown?.PROCESSING || 0)}</span>
            </div>

            <div className="p-3.5 bg-indigo-50/50 border border-indigo-200/60 rounded-2xl text-center">
              <span className="text-[10px] font-black text-indigo-800 block">تم الشحن</span>
              <span className="text-lg font-black text-indigo-900">{formatNum(pipe.statusBreakdown?.SHIPPED || 0)}</span>
            </div>

            <div className="p-3.5 bg-emerald-50/50 border border-emerald-200/60 rounded-2xl text-center">
              <span className="text-[10px] font-black text-emerald-800 block">تم التوصيل</span>
              <span className="text-lg font-black text-emerald-900">{formatNum(pipe.statusBreakdown?.DELIVERED || 0)}</span>
            </div>

            <div className="p-3.5 bg-teal-50/50 border border-teal-200/60 rounded-2xl text-center">
              <span className="text-[10px] font-black text-teal-800 block">مكتمل ومسدد</span>
              <span className="text-lg font-black text-teal-900">{formatNum(pipe.statusBreakdown?.COMPLETED || 0)}</span>
            </div>

            <div className="p-3.5 bg-rose-50/50 border border-rose-200/60 rounded-2xl text-center">
              <span className="text-[10px] font-black text-rose-800 block">ملغى / مسترجع</span>
              <span className="text-lg font-black text-rose-900">{formatNum((pipe.statusBreakdown?.CANCELLED || 0) + (pipe.statusBreakdown?.REFUNDED || 0))}</span>
            </div>

          </div>
        </div>

        {/* Payment Gateways Distribution */}
        <div className="pt-2">
          <h3 className="text-xs font-black text-slate-700 mb-3 uppercase tracking-wider">توزيع الإيراد والطلبات حسب بوابات الدفع الإلكتروني</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {pipe.gatewayBreakdown && pipe.gatewayBreakdown.length > 0 ? (
              pipe.gatewayBreakdown.map((gw, idx) => (
                <div key={idx} className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/60 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white rounded-xl border border-slate-200 text-slate-700">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-900">{gw.nameAr}</p>
                      <p className="text-[10px] text-slate-500 font-bold">{formatNum(gw.ordersCount)} طلبات مدفوعة</p>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="text-sm font-black text-slate-900">{formatCurrency(gw.revenue)}</p>
                    <p className="text-[10px] font-black text-rose-600">%{gw.sharePercent}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 font-bold p-4 text-center col-span-4">لا توجد بيانات بوابات دفع مسجلة بالفترة</p>
            )}
          </div>
        </div>

      </div>

      {/* 6. Product & Inventory Intelligence Workspace */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 text-amber-900 rounded-xl flex items-center justify-center">
              <Box className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">ذكاء المخزون الكتالوجي والأفضل مبيعاً</h2>
              <p className="text-slate-500 text-xs font-bold mt-0.5">تقييم المخزون المتاح، المنتجات الأكثر إيراداً، والتنبيهات الحرجة لنفاذ المنتجات</p>
            </div>
          </div>

          <button onClick={() => navigate('/admin/products')} className="text-xs font-black text-slate-700 hover:underline flex items-center gap-1 cursor-pointer">
            <span>إدارة كتالوج المنتجات</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Inventory Summary Banner */}
        <div className="p-4 bg-slate-900 text-white rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs font-black">تقييم الكتالوج التجاري والمخزون الحالي</p>
              <p className="text-[11px] text-slate-400 font-bold">إجمالي {formatNum(inv.totalProductsCount)} منتج مسجل بالكتالوج</p>
            </div>
          </div>

          <div className="flex items-center gap-6 self-stretch md:self-auto justify-between border-t md:border-t-0 pt-3 md:pt-0 border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">القيمة المبيعية الكلية</span>
              <span className="text-sm font-black text-emerald-400">{formatCurrency(inv.totalInventoryValue)}</span>
            </div>
            <div className="w-px h-6 bg-slate-800" />
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">تكلفة شراء الكتالوج</span>
              <span className="text-sm font-black text-slate-300">{formatCurrency(inv.totalInventoryCost)}</span>
            </div>
            <div className="w-px h-6 bg-slate-800" />
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-black rounded-lg">
                نافذ: {inv.outOfStockCount}
              </span>
              <span className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black rounded-lg">
                حرج: {inv.lowStockCount}
              </span>
            </div>
          </div>
        </div>

        {/* Top Selling Products vs Low Stock Split */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
          
          {/* Top Selling Products */}
          <div className="space-y-3">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" /> المنتجات الأكثر مبيعاً وإيراداً
            </h3>

            <div className="space-y-2">
              {prod.topSellingProducts && prod.topSellingProducts.length > 0 ? (
                prod.topSellingProducts.map((p, i) => (
                  <div key={p.id || i} className="p-3.5 bg-slate-50/70 hover:bg-slate-50 rounded-2xl border border-slate-200/60 flex items-center justify-between gap-3 transition-all">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={cn(
                        "w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0",
                        i === 0 ? "bg-amber-400 text-slate-950" : i === 1 ? "bg-slate-300 text-slate-900" : i === 2 ? "bg-amber-700/20 text-amber-900" : "bg-slate-100 text-slate-600"
                      )}>
                        {i + 1}
                      </span>
                      {p.image && (
                        <img src={p.image} alt={p.name} className="w-9 h-9 rounded-xl object-cover border border-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-500 font-bold mt-0.5">{p.categoryName} • مباع {formatNum(p.unitsSold)} قطعة</p>
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <span className="text-xs font-black text-slate-900 block">{formatCurrency(p.revenue)}</span>
                      <span className="text-[10px] text-slate-400 font-bold">المخزون: {p.stock} قطعة</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 font-bold p-4 text-center">لا توجد سجلات مبيعات منتجات بالفترة المحددة</p>
              )}
            </div>
          </div>

          {/* Low Stock Products Alerts */}
          <div className="space-y-3">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" /> تنبيهات سرعة نفاذ المخزون الحرج (≤ 5)
            </h3>

            <div className="space-y-2">
              {inv.lowStockProducts && inv.lowStockProducts.length > 0 ? (
                inv.lowStockProducts.map((p) => (
                  <div key={p.id} className="p-3.5 bg-amber-50/40 rounded-2xl border border-amber-200/60 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {p.image && (
                        <img src={p.image} alt={p.name} className="w-9 h-9 rounded-xl object-cover border border-amber-200 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-500 font-bold">SKU: {p.sku} • {p.categoryName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={cn(
                        "px-2.5 py-1 text-[10px] font-black rounded-lg border",
                        p.stock === 0 ? "bg-rose-100 text-rose-900 border-rose-200" : "bg-amber-100 text-amber-900 border-amber-200"
                      )}>
                        {p.stock === 0 ? "نافذ بالكامل" : `متبقي ${p.stock} قطع`}
                      </span>
                      <button onClick={() => navigate(`/admin/products/${p.id}/edit`)} className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-emerald-600 font-bold p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 text-center">
                  جميع المنتجات بالمتجر تتمتع بمستويات مخزون آمنة أعلى من الحد الحرج.
                </p>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* 7. Category Performance & Sales Trend Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* Main Sales Trend & Volume Area Chart */}
        <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm xl:col-span-2 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-black text-slate-900 text-base">المسار الزمني لمبيعات وتدفق طلبات المتجر</h3>
              <p className="text-slate-400 text-xs font-bold mt-1">تتبع التزامن اللحظي بين القيمة المبيعية والإجمالي العددي للطلبات</p>
            </div>

            <div className="flex gap-4 items-center bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span className="font-black text-slate-700">المبيعات ({CURRENCY_CONFIG.symbol})</span>
              </div>
              <div className="w-px h-3 bg-slate-200" />
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="font-black text-slate-700">عدد الطلبات</span>
              </div>
            </div>
          </div>

          <div className="h-[340px] w-full pt-2" dir="ltr">
            {timeSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeSeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '16px', color: '#fff' }} />
                  <Area yAxisId="left" type="monotone" dataKey="sales" name="المبيعات" stroke="#f43f5e" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
                  <Area yAxisId="right" type="monotone" dataKey="ordersCount" name="عدد الطلبات" stroke="#f59e0b" strokeWidth={2} strokeDasharray="3 3" fillOpacity={1} fill="url(#colorOrders)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400 bg-slate-50 rounded-2xl">
                لا توجد بيانات تسلسل زمني مسجلة بالفترة المحددة
              </div>
            )}
          </div>
        </div>

        {/* Category Revenue Share & Top Cities */}
        <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-6 flex flex-col justify-between">
          <div>
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-base">توزيع الأقسام والمدن الشرائية</h3>
              <p className="text-slate-400 text-xs font-bold mt-0.5">حصة التصنيفات من المبيعات وأهم المدن طلبياً</p>
            </div>

            {/* Category Bars */}
            <div className="mt-5 space-y-3">
              {prod.categoryPerformance && prod.categoryPerformance.length > 0 ? (
                prod.categoryPerformance.slice(0, 5).map((cat, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800">{cat.categoryName}</span>
                      <span className="text-rose-600 font-black">{formatCurrency(cat.revenue)} (%{cat.sharePercent})</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Number(cat.sharePercent))}%`,
                          backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 font-bold p-3 text-center">لا توجد بيانات تصنيفات مباعة</p>
              )}
            </div>
          </div>

          {/* Top Cities */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">أبرز المدن والمناطق الجغرافية:</span>
            {cust.topCities && cust.topCities.length > 0 ? (
              cust.topCities.map((c, i) => (
                <div key={i} className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-600" /> {c.city}
                  </span>
                  <span className="font-black text-slate-900">{formatCurrency(c.revenue)}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 font-bold">لا توجد بيانات مدن مسجلة</p>
            )}
          </div>
        </div>

      </div>

      {/* 8. Customer Cohorts & Coupons Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Top Store Customers LTV */}
        <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-5">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-rose-100 text-rose-900 rounded-xl flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">نخبة كبار عملاء المتجر (Top Store LTV Buyers)</h2>
                <p className="text-slate-500 text-xs font-bold mt-0.5">العملاء الأكثر إنفاقاً وطلباً لمنتجات المتجر</p>
              </div>
            </div>

            <button onClick={() => navigate('/admin/users')} className="text-xs font-black text-slate-700 hover:underline cursor-pointer">
              إدارة العملاء
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-2">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 flex items-center justify-between">
              <div>
                <span className="text-slate-500 text-[10px] font-black uppercase block">المشترون الجدد</span>
                <span className="text-lg font-black text-slate-900">{cust.newBuyersCount} عميل</span>
              </div>
              <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                {formatCurrency(cust.newBuyersRevenue)}
              </span>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 flex items-center justify-between">
              <div>
                <span className="text-slate-500 text-[10px] font-black uppercase block">المشترون المكررون</span>
                <span className="text-lg font-black text-slate-900">{cust.repeatBuyersCount} عميل</span>
              </div>
              <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
                {formatCurrency(cust.repeatBuyersRevenue)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-black">
                  <th className="pb-3 pr-4">العميل</th>
                  <th className="pb-3">البريد الإلكتروني</th>
                  <th className="pb-3 text-center">عدد طلبات المتجر</th>
                  <th className="pb-3 text-left pl-4">إجمالي إنفاق المتجر (LTV)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cust.topStoreCustomers && cust.topStoreCustomers.length > 0 ? (
                  cust.topStoreCustomers.map((user, idx) => (
                    <tr key={user.userId || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 pr-4 font-black text-slate-900 flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-900 text-white font-black text-[10px] flex items-center justify-center">
                          {user.name ? user.name.charAt(0) : 'ع'}
                        </div>
                        <span>{user.name}</span>
                      </td>
                      <td className="py-3.5 text-slate-500 font-bold">{user.email || 'حساب زائر'}</td>
                      <td className="py-3.5 text-center font-black text-slate-800">{user.ordersCount} طلبات</td>
                      <td className="py-3.5 text-left pl-4 font-black text-rose-600">{formatCurrency(user.totalSpend)}</td>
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

        {/* Coupons & Offers Performance */}
        <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-4 flex justify-between items-center">
            <div>
              <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                <Tag className="w-4 h-4 text-amber-500" /> الكوبونات الأكثر استخداماً
              </h3>
              <p className="text-slate-400 text-xs font-bold mt-0.5">إجمالي الخصومات: {formatCurrency(coup.totalCouponDiscount)}</p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {coup.topCoupons && coup.topCoupons.length > 0 ? (
              coup.topCoupons.map((c, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-200/60">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-1 bg-slate-900 text-white rounded-lg font-mono text-xs font-black">
                      {c.code}
                    </span>
                    <span className="text-slate-500 text-xs font-bold">
                      {c.type === 'PERCENTAGE' ? `${c.value}% خصم` : `${formatCurrency(c.value)} خصم`}
                    </span>
                  </div>
                  <span className="text-xs font-black text-indigo-600">{c.usageCount} استخدام</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 font-bold p-6 text-center bg-slate-50 rounded-2xl">
                لم يتم تسجيل استخدام كوبونات خصم بالفترة
              </p>
            )}
          </div>
        </div>

      </div>

    </div>
  );
};

export default StoreAnalyticsPage;
