import { adminService } from '@client/services/adminService';
import { fetchBlobApi } from '@client/services/api';
import { useUi } from '@client/context/UiContext';
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  FileDown,
  CreditCard,
  Banknote,
  Receipt,
  ArrowDownToLine,
  ArrowUpToLine,
  Briefcase,
  ChevronRight,
  ChevronLeft,
  PackageCheck,
  ArrowLeft,
  PercentCircle,
  TrendingUp,
  Calendar,
  AlertCircle,
  Sparkles,
  Filter,
  Search,
  GraduationCap,
  ShoppingBag,
  Building2,
  DollarSign,
  PieChart as PieIcon,
  RefreshCw,
  Printer,
  X,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@client/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { PaymentStatus } from '@shared/types';
import { formatPrice, formatCurrency } from '@client/utils/priceUtils';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from 'recharts';

export const FinanceTab: React.FC = () => {
  const { toast } = useUi();
  const navigate = useNavigate();

  // Filters State
  const [timeframe, setTimeframe] = useState<string>('current_month');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedGateway, setSelectedGateway] = useState<string>('');
  const [selectedStream, setSelectedStream] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Data State
  const [overview, setOverview] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({ page: 1, limit: 20, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  // Selected Invoice Modal State
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  // Load Data Callback
  const loadData = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const queryParams = {
          timeframe,
          startDate: timeframe === 'custom' ? startDate : undefined,
          endDate: timeframe === 'custom' ? endDate : undefined,
          gateway: selectedGateway || undefined,
          itemType: selectedStream || undefined,
          search: searchQuery || undefined,
        };

        const [overviewRes, transRes] = await Promise.all([
          adminService.getFinanceOverview(queryParams),
          adminService.getFinanceTransactions({
            ...queryParams,
            paymentStatus: selectedStatus || undefined,
            page,
            limit: 20,
          }),
        ]);

        setOverview(overviewRes);
        setTransactions(transRes.data || []);
        setMeta(transRes.meta || { page: 1, limit: 20, totalPages: 1, total: 0 });
      } catch (e) {
        console.error('Error loading finance data:', e);
        toast('فشل تحميل التقارير المالية والبيانات الحسابية', 'error');
      } finally {
        setLoading(false);
      }
    },
    [timeframe, startDate, endDate, selectedGateway, selectedStream, selectedStatus, searchQuery]
  );

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  // Handle Export CSV
  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams();
      params.append('timeframe', timeframe);
      if (timeframe === 'custom' && startDate) params.append('startDate', startDate);
      if (timeframe === 'custom' && endDate) params.append('endDate', endDate);
      if (selectedGateway) params.append('gateway', selectedGateway);
      if (selectedStream) params.append('itemType', selectedStream);

      const blob = await fetchBlobApi(`/admin/finance/export?${params.toString()}`);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `finance_report_${timeframe}_${new Date().getTime()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('تم تصدير التقرير المالي بنجاح (تشفير UTF-8 معتمد)', 'success');
    } catch (e) {
      console.error('Export error', e);
      toast('فشل تصدير التقرير المالي', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Handle View Invoice Page Navigation
  const handleViewInvoice = (orderId: string) => {
    navigate(`/admin/invoice/${orderId}`);
  };

  const metrics = overview?.metrics;
  const growth = overview?.growth;
  const streams = overview?.streams;
  const gateways = overview?.gateways || [];
  const timeSeries = overview?.timeSeries || [];
  const topCourses = overview?.topCourses || [];
  const topProducts = overview?.topProducts || [];

  return (
    <div className="space-y-8 pb-12 animate-fade-in" dir="rtl">
      {/* Header Banner */}
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/60 shadow-[0_12px_40px_rgba(0,0,0,0.02)] relative overflow-hidden flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="absolute top-0 right-1/3 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-[300px] h-[300px] bg-indigo-500/5 rounded-full blur-[80px] pointer-events-none" />

        <div className="flex items-center gap-4 relative z-10">
          <div className="w-16 h-16 bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-emerald-500/15 shrink-0">
            <Wallet className="w-8 h-8 text-emerald-50" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                محرك الذكاء والتقارير المالية
              </h2>
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-black rounded-lg border border-emerald-200/60 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                تدقيق مزدوج آمن 100%
              </span>
            </div>
            <p className="text-slate-500 text-xs font-bold mt-1.5 leading-relaxed">
              تحليل المبيعات، اشتراكات الدورات التعليمية، رسوم بوابات الدفع، صافي الأرباح، والالتزامات الضريبية.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full lg:w-auto relative z-10">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => window.print()}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-3.5 rounded-xl text-xs font-black transition-all cursor-pointer border border-slate-200"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            طباعة كشف
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleExportCSV}
            disabled={isExporting}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-slate-900 hover:bg-emerald-600 text-white px-5 py-3.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-lg shadow-slate-950/10"
          >
            {isExporting ? (
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
            ) : (
              <FileDown className="w-4 h-4 text-emerald-400" />
            )}
            تصدير تقرير CSV
          </motion.button>
        </div>
      </div>

      {/* Dynamic Controls Bar */}
      <div className="bg-white p-5 rounded-[2rem] border border-slate-200/60 shadow-sm space-y-4">
        {/* Timeframe selector tabs */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <Filter className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-black text-slate-700">النطاق الزمني للتقرير:</span>
          </div>

          <div className="flex flex-row overflow-x-auto gap-2 w-full md:w-auto pb-1 md:pb-0 scrollbar-none no-scrollbar select-none">
            {[
              { id: 'today', label: 'اليوم' },
              { id: 'this_week', label: 'هذا الأسبوع' },
              { id: 'current_month', label: 'الشهر الحالي' },
              { id: 'current_quarter', label: 'الربع الحالي' },
              { id: 'current_year', label: 'السنة الحالية' },
              { id: 'all', label: 'الكل (تراكمي)' },
              { id: 'custom', label: 'مخصص' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setTimeframe(f.id)}
                className={cn(
                  'px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap border cursor-pointer shrink-0 select-none',
                  timeframe === f.id
                    ? 'bg-slate-900 text-white border-transparent shadow-md shadow-slate-900/10'
                    : 'bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Date Range Picker inputs if "custom" selected */}
        {timeframe === 'custom' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-center"
          >
            <div>
              <label className="block text-[11px] font-black text-slate-500 mb-1">من تاريخ:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-500 mb-1">إلى تاريخ:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-1 pt-4 sm:pt-0">
              <button
                onClick={() => loadData(1)}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black py-2.5 rounded-xl shadow-sm cursor-pointer transition-all"
              >
                تطبيق التقييد الزمني
              </button>
            </div>
          </motion.div>
        )}

        {/* Sub Filters: Search, Gateway, Stream, Status */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search query */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            <input
              type="text"
              placeholder="بحث برقم الطلب، اسم العميل، الإيميل..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pr-10 pl-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200/80 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-slate-800"
            />
          </div>

          {/* Gateway selector */}
          <div>
            <select
              value={selectedGateway}
              onChange={(e) => setSelectedGateway(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200/80 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-slate-800"
            >
              <option value="">جميع بوابات الدفع</option>
              <option value="PAYPAL">باي بال (PayPal)</option>
              <option value="CYBERSOURCE">سايبرسورس / البنك العربي</option>
              <option value="CREDIT_CARD">بطاقة إلكترونية مباشرة</option>
              <option value="COD">الدفع عند الاستلام (COD)</option>
              <option value="MANUAL_BANK">حوالة بنكية</option>
            </select>
          </div>

          {/* Stream selector */}
          <div>
            <select
              value={selectedStream}
              onChange={(e) => setSelectedStream(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200/80 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-slate-800"
            >
              <option value="">جميع مصادر الإيرادات</option>
              <option value="COURSE">اشتراكات ومبيعات الدورات (LMS)</option>
              <option value="PRODUCT">منتجات المتجر والبضائع</option>
            </select>
          </div>

          {/* Payment Status selector */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200/80 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-slate-800"
            >
              <option value="">جميع الحالات المعتمدة</option>
              <option value="COMPLETED">مكتمل ومحصل (COMPLETED/PAID)</option>
              <option value="REFUNDED">مسترد (REFUNDED)</option>
              <option value="PENDING">بانتظار الدفع (PENDING)</option>
            </select>
          </div>
        </div>
      </div>

      {loading && !overview ? (
        <div className="bg-white rounded-[2rem] border border-slate-200/60 p-24 text-center shadow-sm">
          <div className="inline-block w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-slate-500 text-xs font-black mt-4">
            جاري التدقيق المالي، وحساب النسب التراكمية والتسويات الضريبية...
          </p>
        </div>
      ) : metrics ? (
        <>
          {/* Executive Metrics Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Card 1: Gross Income */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm relative overflow-hidden flex flex-col justify-between group hover:border-emerald-300 transition-all">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-l from-emerald-500 to-teal-400" />
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                    <ArrowDownToLine className="w-5 h-5" />
                  </div>
                  {growth?.grossRevenueGrowth !== undefined && (
                    <span
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1 border',
                        growth.grossRevenueGrowth >= 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      )}
                    >
                      {growth.grossRevenueGrowth >= 0 ? (
                        <ArrowUpRight className="w-3 h-3" />
                      ) : (
                        <ArrowDownRight className="w-3 h-3" />
                      )}
                      {Math.abs(growth.grossRevenueGrowth)}%
                    </span>
                  )}
                </div>
                <h3 className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">
                  الدخل الإجمالي المقبوض (Gross)
                </h3>
                <p className="text-2xl font-black text-slate-900 font-sans tracking-tight truncate">
                  {formatPrice(metrics.grossIncome)}
                </p>
              </div>
              <p className="text-[10px] text-slate-400 font-bold mt-4 border-t border-slate-100 pt-2 shrink-0">
                من <strong className="text-slate-700">{metrics.paidOrdersCount}</strong> عملية ناجحة ومؤكدة
              </p>
            </div>

            {/* Card 2: Net Profit */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm relative overflow-hidden flex flex-col justify-between group hover:border-emerald-300 transition-all">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-l from-indigo-500 to-blue-500" />
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  {growth?.netProfitGrowth !== undefined && (
                    <span
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1 border',
                        growth.netProfitGrowth >= 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      )}
                    >
                      {growth.netProfitGrowth >= 0 ? (
                        <ArrowUpRight className="w-3 h-3" />
                      ) : (
                        <ArrowDownRight className="w-3 h-3" />
                      )}
                      {Math.abs(growth.netProfitGrowth)}%
                    </span>
                  )}
                </div>
                <h3 className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">
                  الربح الصافي الفعلي (Net Income)
                </h3>
                <p className="text-2xl font-black text-emerald-600 font-sans tracking-tight truncate">
                  {formatPrice(metrics.netIncome)}
                </p>
              </div>
              <p className="text-[10px] text-slate-400 font-bold mt-4 border-t border-slate-100 pt-2 shrink-0">
                بعد استقطاع COGS، الرسوم والخصومات
              </p>
            </div>

            {/* Card 3: Liabilities & Fees */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm relative overflow-hidden flex flex-col justify-between group hover:border-emerald-300 transition-all">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-l from-amber-500 to-orange-400" />
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <span className="px-2 py-0.5 bg-amber-50 text-amber-700 font-extrabold text-[10px] rounded-md border border-amber-200">
                    التزامات
                  </span>
                </div>
                <h3 className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">
                  الضرائب ورسوم B2C Gateway
                </h3>
                <p className="text-2xl font-black text-slate-800 font-sans tracking-tight truncate">
                  {formatPrice(metrics.totalTax + metrics.totalGatewayFees)}
                </p>
              </div>
              <p className="text-[10px] text-slate-400 font-bold mt-4 border-t border-slate-100 pt-2 shrink-0">
                ضريبة VAT ({formatPrice(metrics.totalTax)}) + رسوم بوابة ({formatPrice(metrics.totalGatewayFees)})
              </p>
            </div>

            {/* Card 4: Refunds & Adjustments */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm relative overflow-hidden flex flex-col justify-between group hover:border-emerald-300 transition-all">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-l from-rose-500 to-red-400" />
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                    <ArrowUpToLine className="w-5 h-5" />
                  </div>
                  <span className="px-2 py-0.5 bg-rose-50 text-rose-700 font-extrabold text-[10px] rounded-md border border-rose-200">
                    مرتجع وتسويات
                  </span>
                </div>
                <h3 className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">
                  المبالغ المستردة (Refunds)
                </h3>
                <p className="text-2xl font-black text-rose-600 font-sans tracking-tight truncate">
                  {formatPrice(metrics.totalRefunds)}
                </p>
              </div>
              <p className="text-[10px] text-slate-400 font-bold mt-4 border-t border-slate-100 pt-2 shrink-0">
                عدد <strong className="text-slate-700">{metrics.refundedOrdersCount}</strong> طلب مسترد بالكامل
              </p>
            </div>
          </div>

          {/* LMS Ecosystem Streams Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Stream 1: LMS Courses */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center border border-purple-100 shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">
                    إيرادات المنصة التعليمية (LMS Courses)
                  </h4>
                  <p className="text-xl font-black text-slate-900 font-sans mt-0.5">
                    {formatPrice(streams?.lmsCourses?.revenue || 0)}
                  </p>
                </div>
              </div>
              <div className="text-left bg-purple-50/60 px-3.5 py-1.5 rounded-xl border border-purple-100">
                <span className="text-xs font-black text-purple-800 font-sans">
                  {streams?.lmsCourses?.itemsSold || 0}
                </span>
                <span className="text-[10px] font-bold text-purple-600 block">دورة مباعة</span>
              </div>
            </div>

            {/* Stream 2: Physical Store & Goods */}
            <div className="bg-white p-6 rounded-[2rem] border border-slate-200/60 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-100 shrink-0">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">
                    إيرادات متجر البضائع والمنتجات
                  </h4>
                  <p className="text-xl font-black text-slate-900 font-sans mt-0.5">
                    {formatPrice(streams?.physicalGoods?.revenue || 0)}
                  </p>
                </div>
              </div>
              <div className="text-left bg-emerald-50/60 px-3.5 py-1.5 rounded-xl border border-emerald-100">
                <span className="text-xs font-black text-emerald-800 font-sans">
                  {streams?.physicalGoods?.itemsSold || 0}
                </span>
                <span className="text-[10px] font-bold text-emerald-600 block">وحدة مباعة</span>
              </div>
            </div>
          </div>

          {/* Financial Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Area Chart: Revenue Trend (2 cols) */}
            <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/60 shadow-sm flex flex-col justify-between">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    مخطط نمو التدفقات المالية المباشرة
                  </h3>
                  <p className="text-xs text-slate-400 font-bold mt-1">تطور الإيرادات والمبيعات حسب النطاق الزمني المحدد</p>
                </div>
                <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                    إيرادات الإجمالي
                  </span>
                </div>
              </div>

              {timeSeries.length > 0 ? (
                <div className="h-[280px] w-full dir-ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timeSeries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: 'none',
                          borderRadius: '12px',
                          color: '#fff',
                          fontSize: '12px',
                          fontWeight: 'bold',
                        }}
                        formatter={(val: any) => [formatPrice(val), 'الإيراد']}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#10b981"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorRevenue)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[280px] flex items-center justify-center text-slate-400 text-xs font-bold">
                  لا توجد حركات مالية كافية لرسم المنحنى البياني
                </div>
              )}
            </div>

            {/* Gateway Breakdown & Processing Fee Table (1 col) */}
            <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/60 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-indigo-600" />
                  أداء وقنوات بوابات التحصيل
                </h3>

                <div className="space-y-3">
                  {gateways.length > 0 ? (
                    gateways.map((gw: any) => (
                      <div
                        key={gw.gatewayKey}
                        className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex justify-between items-center"
                      >
                        <div>
                          <p className="text-xs font-black text-slate-800">{gw.label}</p>
                          <span className="text-[10px] text-slate-400 font-bold">
                            {gw.orderCount} عملية • رسوم تقديرية: {formatPrice(gw.estimatedFees)}
                          </span>
                        </div>
                        <span className="text-xs font-black text-emerald-600 font-sans">
                          {formatPrice(gw.revenue)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="py-8 text-center text-xs font-bold text-slate-400">
                      لم يتم تسجيل عمليات عبر بوابات الدفع بعد
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center text-xs font-bold text-slate-500">
                <span>إجمالي عمولات البوابات:</span>
                <span className="text-slate-900 font-black font-sans">
                  {formatPrice(metrics.totalGatewayFees)}
                </span>
              </div>
            </div>
          </div>

          {/* Leaderboard Grid: Top Courses vs Top Products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Courses */}
            <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/60 shadow-sm">
              <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-purple-600" />
                أعلى الدورات التعليمية مبيعاً وإيراداً
              </h3>

              <div className="space-y-3">
                {topCourses.length > 0 ? (
                  topCourses.map((c: any, idx: number) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100 flex justify-between items-center"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-700 text-xs font-black flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <p className="text-xs font-black text-slate-800 line-clamp-1">{c.title}</p>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-xs font-black text-purple-700 font-sans block">
                          {formatPrice(c.revenue)}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">{c.salesCount} طالب</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs font-bold text-slate-400">
                    لا توجد مبيعات متوافقة في قسم الدورات التعليمية
                  </div>
                )}
              </div>
            </div>

            {/* Top Products */}
            <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/60 shadow-sm">
              <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-emerald-600" />
                أعلى منتجات المتجر طلباً وإيراداً
              </h3>

              <div className="space-y-3">
                {topProducts.length > 0 ? (
                  topProducts.map((p: any, idx: number) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100 flex justify-between items-center"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-black flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <p className="text-xs font-black text-slate-800 line-clamp-1">{p.name}</p>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-xs font-black text-emerald-700 font-sans block">
                          {formatPrice(p.revenue)}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">{p.salesCount} قطعة</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs font-bold text-slate-400">
                    لا توجد مبيعات منتجات متجر متوافقة
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Master Transaction Ledger Table */}
          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-sm overflow-hidden">
            <div className="p-6 md:p-8 border-b border-slate-150 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-base font-black text-slate-900">سجل العمليات والتحصيلات المعتمدة</h3>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  دفتر الأستاذ التفصيلي لجميع الفواتير والمقبوضات والمستردات
                </p>
              </div>
              <span className="px-3.5 py-1.5 bg-slate-100 rounded-xl text-xs font-black text-slate-600 border border-slate-200">
                إجمالي السجلات: {meta.total} عملية
              </span>
            </div>

            {/* Desktop Table View */}
            <div className="hidden lg:block overflow-x-auto min-h-[350px]">
              <table className="w-full text-right whitespace-nowrap">
                <thead className="bg-[#f8fafc] text-slate-400 text-[10px] font-black uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4">رقم الفاتورة والعميل</th>
                    <th className="px-6 py-4">التاريخ والوقت</th>
                    <th className="px-6 py-4">طريقة الدفع</th>
                    <th className="px-6 py-4">الحالة والتصنيف</th>
                    <th className="px-6 py-4">قيمة الفاتورة الصافية</th>
                    <th className="px-6 py-4 w-28">الخيارات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-xs">
                  {transactions.map((t) => {
                    const customerName = t.user?.name || t.guestName || 'عميل زائر';
                    const isRefunded = t.paymentStatus === PaymentStatus.REFUNDED;

                    return (
                      <tr
                        key={t.id}
                        onClick={() => handleViewInvoice(t.id)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                      >
                        <td className="px-6 py-4">
                          <span className="font-sans font-black text-xs text-slate-800 bg-slate-100 group-hover:bg-emerald-50 group-hover:text-emerald-700 px-2.5 py-1 rounded-md transition-all">
                            {t.orderNumber || `#${t.id.slice(-6).toUpperCase()}`}
                          </span>
                          <span className="block text-[10px] text-slate-500 mt-1 font-bold">
                            {customerName}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          <p dir="ltr" className="font-sans text-xs">
                            {new Date(t.createdAt).toLocaleDateString('ar-EG', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                          <p dir="ltr" className="text-[10px] text-slate-400 font-sans">
                            {new Date(t.createdAt).toLocaleTimeString('ar-EG', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </td>

                        <td className="px-6 py-4">
                          <span className="text-[10px] font-black px-2.5 py-1 rounded-full border bg-slate-50 text-slate-700 border-slate-200">
                            {t.paymentGateway === 'PAYPAL' ? 'باي بال' : t.paymentGateway}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={cn(
                              'text-[10px] font-black px-2.5 py-1 rounded-full border uppercase',
                              isRefunded
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            )}
                          >
                            {isRefunded ? 'مسترد بالكامل' : 'مدفوع ومصرح'}
                          </span>
                        </td>

                        <td className="px-6 py-4 font-sans text-sm font-black">
                          <span className={isRefunded ? 'text-rose-600' : 'text-emerald-600'}>
                            {isRefunded ? '-' : '+'}{formatPrice(t.grandTotal)}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <span className="text-[10px] font-black text-slate-700 bg-slate-100 group-hover:bg-slate-900 group-hover:text-white px-3 py-1.5 rounded-lg transition-all inline-flex items-center gap-1">
                            عرض الفاتورة
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile View */}
            <div className="block lg:hidden divide-y divide-slate-150">
              {transactions.map((t) => {
                const customerName = t.user?.name || t.guestName || 'عميل زائر';
                const isRefunded = t.paymentStatus === PaymentStatus.REFUNDED;

                return (
                  <div
                    key={t.id}
                    onClick={() => handleViewInvoice(t.id)}
                    className="p-5 space-y-3 hover:bg-slate-50 cursor-pointer active:bg-slate-100"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-sans font-black text-xs bg-slate-100 px-2.5 py-1 rounded-md">
                        {t.orderNumber || `#${t.id.slice(-6).toUpperCase()}`}
                      </span>
                      <span className="text-xs font-bold text-slate-500">{customerName}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span
                        className={cn(
                          'text-[10px] font-black px-2.5 py-0.5 rounded-full border',
                          isRefunded
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        )}
                      >
                        {isRefunded ? 'مسترد' : 'مقبوض'}
                      </span>
                      <span className={cn('font-sans font-black text-sm', isRefunded ? 'text-rose-600' : 'text-emerald-600')}>
                        {isRefunded ? '-' : '+'}{formatPrice(t.grandTotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {transactions.length === 0 && (
              <div className="py-20 text-center text-slate-400 font-extrabold text-xs">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                لم يتم العثور على أية معنيات أو فواتير مطابقة لخيارات الفلترة الحالية
              </div>
            )}

            {/* Pagination Controls */}
            <div className="p-5 border-t border-slate-200 bg-[#f8fafc]/50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs font-black text-slate-400">
                صفحة <strong className="text-slate-700">{meta.page}</strong> من{' '}
                <strong className="text-slate-700">{meta.totalPages}</strong> (إجمالي{' '}
                <strong className="text-slate-700">{meta.total}</strong> سجل)
              </span>

              <div className="flex items-center gap-2">
                <button
                  disabled={meta.page <= 1}
                  onClick={() => loadData(meta.page - 1)}
                  className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 transition-all text-slate-600 shadow-sm cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => loadData(meta.page + 1)}
                  className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 transition-all text-slate-600 shadow-sm cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </>
      ) : null}

    </div>
  );
};
