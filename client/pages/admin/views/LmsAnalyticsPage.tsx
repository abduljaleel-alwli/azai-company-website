import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@client/lib/utils';
import { useLmsAnalytics, useLmsCoursesList, LmsAnalyticsData } from '../../../services/lmsAnalytics.service';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip as RechartsTooltip,
  CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';
import {
  GraduationCap, TrendingUp, TrendingDown, DollarSign, BookOpenCheck, Users,
  Award, RefreshCw, Filter, Download, CheckCircle2, AlertTriangle, Layers,
  Star, Trophy, PlayCircle, Clock, HelpCircle, ShieldAlert, ExternalLink,
  Sparkles, Calendar, Zap, Activity, BookOpen, School, Percent, ArrowUpRight,
  ArrowDownRight, Check, BarChart3, FileSpreadsheet, ShieldCheck
} from 'lucide-react';

const QUIZ_PIE_COLORS = ['#10b981', '#f43f5e'];

export const LmsAnalyticsPage: React.FC = () => {
  const navigate = useNavigate();

  // Filter States
  const [timeframe, setTimeframe] = useState<string>('current_month');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [courseId, setCourseId] = useState<string>('ALL');
  const [instructorId, setInstructorId] = useState<string>('ALL');
  const [level, setLevel] = useState<string>('ALL');

  // SWR Data Fetching Hooks (Deduplicated & Cached)
  const { coursesList } = useLmsCoursesList();
  const { data, isLoading, isValidating, error, mutate } = useLmsAnalytics({
    timeframe,
    startDate,
    endDate,
    courseId,
    instructorId,
    level,
  });

  const handleExportSummary = () => {
    if (!data) return;
    const csvRows = [
      ['تاريخ التقرير', new Date().toISOString()],
      ['إجمالي إيراد الكورسات (ILS)', data.financial.totalCourseRevenue],
      ['متوسط الإيراد لكل طالب (ARPU)', data.financial.averageRevenuePerStudent],
      ['إجمالي تسجيلات الطلاب', data.studentEngagement.totalEnrollments],
      ['عدد الطلاب الفريدين', data.studentEngagement.uniqueStudentsCount],
      ['الطلاب النشطون', data.studentEngagement.activeLearnersCount],
      ['نسبة التفاعل النشط (%)', data.studentEngagement.activeEngagementRate],
      ['إجمالي الكورسات المكتملة', data.studentEngagement.totalCompletions],
      ['معدل إنجاز الكورسات (%)', data.studentEngagement.courseCompletionRate],
      ['إجمالي ساعات المشاهدة', data.studentEngagement.totalWatchHours],
      ['الدروس المكتملة', data.studentEngagement.totalCompletedLessons],
      ['معدل اجتياز الاختبارات (%)', data.quizIntelligence.quizPassRate],
      ['متوسط درجات الاختبارات (%)', data.quizIntelligence.averageQuizScore],
      ['إجمالي الشهادات الممنوحة', data.certificatesTelemetry.totalCertificatesIssued],
      ['نسبة الشهادات الموثقة (%)', data.certificatesTelemetry.verificationRate],
    ];
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + csvRows.map(e => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `lms_analytics_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('ar-IL', {
      style: 'currency',
      currency: 'ILS',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  return (
    <div className="space-y-8 pb-16 font-sans text-slate-800" dir="rtl">
      {/* Strategic Command Hub Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-[2.5rem] p-8 border border-indigo-500/20 shadow-2xl shadow-indigo-950/40">
        {/* Glow Elements */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-3 py-1 bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 rounded-full text-[11px] font-black tracking-wide flex items-center gap-1.5 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                محرك تحليلات LMS القيادي v2.4
              </span>
              <span className="text-slate-400 text-xs font-bold flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
              <div className="p-3 bg-gradient-to-tr from-indigo-600 to-purple-600 rounded-2xl shadow-lg shadow-indigo-500/30">
                <GraduationCap className="w-7 h-7 text-white" />
              </div>
              لوحة قيادة وتحليلات التعلم المتقدمة (LMS Intelligence)
            </h1>

            <p className="text-slate-300 text-xs font-bold max-w-2xl leading-relaxed">
              مراقبة وتحليل أداء المنصة التعليمية لحظياً: تفاعل الطلاب، معدلات إنجاز الكورسات، كفاءة التقييمات والاختبارات، ومؤشرات جودة الكادر التدريبي والشهادات.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => mutate()}
              disabled={isValidating}
              className="px-4 py-3 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-slate-200 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer backdrop-blur-md active:scale-95 shadow-md"
            >
              <RefreshCw className={`w-4 h-4 text-indigo-400 ${isValidating ? 'animate-spin' : ''}`} />
              <span>تحديث البيانات</span>
            </button>

            <button
              onClick={handleExportSummary}
              disabled={!data || isLoading}
              className="px-5 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-500/25 active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير تقرير القيادة (CSV)</span>
            </button>
          </div>
        </div>

        {/* Quick Micro Status Bar */}
        {data && (
          <div className="mt-8 pt-6 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-extrabold text-slate-300">
            <div className="flex items-center gap-2.5 bg-slate-900/60 p-3 rounded-2xl border border-slate-800/80">
              <BookOpen className="w-4 h-4 text-indigo-400" />
              <div>
                <span className="block text-[10px] text-slate-400 font-bold">الكورسات المتاحة</span>
                <span className="text-white font-black">{data.catalogPerformance.totalCoursesCount} كورس</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 bg-slate-900/60 p-3 rounded-2xl border border-slate-800/80">
              <Users className="w-4 h-4 text-emerald-400" />
              <div>
                <span className="block text-[10px] text-slate-400 font-bold">إجمالي الطلاب</span>
                <span className="text-white font-black">{data.studentEngagement.uniqueStudentsCount} طالب</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 bg-slate-900/60 p-3 rounded-2xl border border-slate-800/80">
              <Award className="w-4 h-4 text-amber-400" />
              <div>
                <span className="block text-[10px] text-slate-400 font-bold">نسبة اجتياز الاختبارات</span>
                <span className="text-white font-black">{data.quizIntelligence.quizPassRate}%</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 bg-slate-900/60 p-3 rounded-2xl border border-slate-800/80">
              <Clock className="w-4 h-4 text-purple-400" />
              <div>
                <span className="block text-[10px] text-slate-400 font-bold">ساعات التعلم المشاهدة</span>
                <span className="text-white font-black">{data.studentEngagement.totalWatchHours} ساعة</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Filter Dock */}
      <div className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.02)] space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs font-black text-slate-900">
            <Filter className="w-4 h-4 text-indigo-600" />
            <span>مركز التحكم وتصفية مؤشرات التعلم</span>
          </div>
          <span className="text-[11px] font-bold text-slate-400">تزامن حي مع قاعدة بيانات المنصة التعليمية</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Timeframe selector */}
          <div>
            <label className="block text-[11px] font-black text-slate-600 mb-1.5">الفترة الزمنية</label>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="today">اليوم (Today)</option>
              <option value="past_7_days">آخر 7 أيام (Past 7 Days)</option>
              <option value="past_30_days">آخر 30 يوماً (Past 30 Days)</option>
              <option value="current_month">الشهر الحالي (Current Month)</option>
              <option value="ytd">منذ بداية العام (YTD)</option>
              <option value="all">كل الأوقات (All Time)</option>
              <option value="custom">نطاق مخصص (Custom Date)</option>
            </select>
          </div>

          {/* Course filter */}
          <div>
            <label className="block text-[11px] font-black text-slate-600 mb-1.5">الكورس التعليمي</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="ALL">جميع الكورسات</option>
              {coursesList.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>

          {/* Level filter */}
          <div>
            <label className="block text-[11px] font-black text-slate-600 mb-1.5">مستوى الدورة</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="ALL">جميع المستويات</option>
              <option value="BEGINNER">مبتدئ (BEGINNER)</option>
              <option value="INTERMEDIATE">متوسط (INTERMEDIATE)</option>
              <option value="ADVANCED">متقدم (ADVANCED)</option>
            </select>
          </div>

          {/* Action button / custom dates */}
          {timeframe === 'custom' ? (
            <div className="flex gap-2 items-center">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-2 py-2 text-xs font-bold text-slate-900"
              />
              <span className="text-slate-400 font-bold text-xs">-</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-2 py-2 text-xs font-bold text-slate-900"
              />
            </div>
          ) : (
            <div className="flex items-end">
              <button
                onClick={() => mutate()}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-md shadow-slate-900/10"
              >
                تطبيق الفلاتر
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-bold flex items-center gap-3 shadow-xs">
          <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Analytics Content */}
      {isLoading && !data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-36 bg-slate-200/60 rounded-[2rem] animate-pulse" />
            ))}
          </div>
          <div className="h-80 bg-slate-200/60 rounded-[2rem] animate-pulse" />
        </div>
      ) : data ? (
        <div className="space-y-8">
          {/* 6 High-Density Primary Executive Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Card 1: LMS Revenue & ARPU */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-4 relative overflow-hidden group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">إجمالي إيراد الكورسات</span>
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl group-hover:scale-110 transition-transform">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>

              <div>
                <div className="text-3xl font-black text-slate-900 tracking-tight">
                  {formatCurrency(data.financial.totalCourseRevenue)}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  {Number(data.financial.revenueGrowth) >= 0 ? (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-100">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      +{data.financial.revenueGrowth}%
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-100">
                      <ArrowDownRight className="w-3.5 h-3.5" />
                      {data.financial.revenueGrowth}%
                    </span>
                  )}
                  <span className="text-[10px] text-slate-400 font-extrabold">مقارنة بالفترة السابقة</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>متوسط الإيراد لكل طالب (ARPU):</span>
                <span className="font-black text-slate-900">{formatCurrency(data.financial.averageRevenuePerStudent)}</span>
              </div>
            </motion.div>

            {/* Card 2: Enrollments & Active Learners */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-4 relative overflow-hidden group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">تسجيلات الطلاب والتعلم النشط</span>
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl group-hover:scale-110 transition-transform">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              <div>
                <div className="text-3xl font-black text-slate-900 tracking-tight">
                  {data.studentEngagement.totalEnrollments} تسجيل
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-100">
                    <Activity className="w-3.5 h-3.5" />
                    {data.studentEngagement.activeLearnersCount} متعلم نشط
                  </span>
                  <span className="text-[10px] text-slate-400 font-extrabold">
                    تفاعل {data.studentEngagement.activeEngagementRate}%
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>عدد الطلاب الفريدين:</span>
                <span className="font-black text-slate-900">{data.studentEngagement.uniqueStudentsCount} طالب</span>
              </div>
            </motion.div>

            {/* Card 3: Completion Velocity */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-4 relative overflow-hidden group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">معدل وسرعة إنجاز الكورسات</span>
                <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl group-hover:scale-110 transition-transform">
                  <BookOpenCheck className="w-5 h-5" />
                </div>
              </div>

              <div>
                <div className="text-3xl font-black text-slate-900 tracking-tight">
                  {data.studentEngagement.courseCompletionRate}%
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-100">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                    {data.studentEngagement.totalCompletions} كورس مكتمل
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>إجمالي الدروس المكتملة:</span>
                <span className="font-black text-slate-900">{data.studentEngagement.totalCompletedLessons} درس</span>
              </div>
            </motion.div>

            {/* Card 4: Quiz & Assessment Performance */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-4 relative overflow-hidden group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">تقييمات الاختبارات والامتحانات</span>
                <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl group-hover:scale-110 transition-transform">
                  <HelpCircle className="w-5 h-5" />
                </div>
              </div>

              <div>
                <div className="text-3xl font-black text-slate-900 tracking-tight">
                  {data.quizIntelligence.quizPassRate}% نجاح
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded-lg border border-purple-100">
                    <Star className="w-3.5 h-3.5 text-purple-600 fill-purple-200" />
                    متوسط الدرجات: {data.quizIntelligence.averageQuizScore}%
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>إجمالي تقديمات الاختبارات:</span>
                <span className="font-black text-slate-900">{data.quizIntelligence.totalSubmissions} محاولة</span>
              </div>
            </motion.div>

            {/* Card 5: Certificates & Accreditation */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-4 relative overflow-hidden group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">الشهادات والتوثيق الأكاديمي</span>
                <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl group-hover:scale-110 transition-transform">
                  <Award className="w-5 h-5" />
                </div>
              </div>

              <div>
                <div className="text-3xl font-black text-slate-900 tracking-tight">
                  {data.certificatesTelemetry.totalCertificatesIssued} شهادة
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-100">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    توثيق {data.certificatesTelemetry.verificationRate}%
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>صالحة: {data.certificatesTelemetry.validCertificatesCount}</span>
                <span className="text-rose-600 font-black">ملغاة: {data.certificatesTelemetry.revokedCertificatesCount}</span>
              </div>
            </motion.div>

            {/* Card 6: Content Catalog & Learning Hours */}
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-4 relative overflow-hidden group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-500 uppercase tracking-wider">ساعات التعلم والكتالوج</span>
                <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl group-hover:scale-110 transition-transform">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div>
                <div className="text-3xl font-black text-slate-900 tracking-tight">
                  {data.studentEngagement.totalWatchHours} ساعة
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-100">
                    <PlayCircle className="w-3.5 h-3.5" />
                    متوسط {data.studentEngagement.avgWatchHoursPerStudent}س/طالب
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>الكورسات المنشورة:</span>
                <span className="font-black text-slate-900">{data.catalogPerformance.totalCoursesCount} كورس</span>
              </div>
            </motion.div>
          </div>

          {/* Time-Series Learning Velocity Chart */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-indigo-600" />
                  مؤشر اتجاه التسجيلات والتعلم النشط عبر الزمن
                </h2>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  مقارنة التسجيلات الجديدة والتفاعل اللحظي للطلاب عبر الفترة الزمنية المحددة
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs font-black">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-indigo-600" />
                  <span className="text-slate-700">التسجيلات</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="text-slate-700 font-bold">التعلم النشط</span>
                </div>
              </div>
            </div>

            {data.timeSeries.length > 0 ? (
              <div className="h-80 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.timeSeries} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorEnrollments" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35}/>
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0}/>
                      </linearGradient>
                      <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#1e293b',
                        borderRadius: '16px',
                        color: '#fff',
                        fontSize: '12px',
                        fontWeight: 'bold',
                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
                      }}
                    />
                    <Area type="monotone" dataKey="enrollments" name="التسجيلات" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorEnrollments)" />
                    <Area type="monotone" dataKey="activeLearners" name="الطلاب النشطون" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorActive)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-72 flex items-center justify-center text-xs font-bold text-slate-400 bg-slate-50/80 rounded-2xl border border-dashed border-slate-200">
                لا توجد سجلات زمنية متاحة لهذه الفترة الفاصلة
              </div>
            )}
          </div>

          {/* Level Breakdown & Quiz Intelligence Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Level Difficulty Breakdown */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-6">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-600" />
                  توزيع الكورسات والتسجيلات حسب المستويات
                </h2>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  تحليل الكورسات المسجلة والإنجاز حسب مستوى الصعوبة (مبتدئ / متوسط / متقدم)
                </p>
              </div>

              {data.levelBreakdown && data.levelBreakdown.length > 0 ? (
                <div className="space-y-4">
                  {data.levelBreakdown.map((lb) => {
                    const labelArabic =
                      lb.level === 'BEGINNER' ? 'مبتدئ (Beginner)' :
                      lb.level === 'INTERMEDIATE' ? 'متوسط (Intermediate)' : 'متقدم (Advanced)';
                    return (
                      <div key={lb.level} className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-2">
                        <div className="flex justify-between items-center text-xs font-black text-slate-800">
                          <span>{labelArabic}</span>
                          <span className="text-indigo-600 font-extrabold">{lb.enrollmentsCount} طالب مسجل</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                          <div
                            className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, parseFloat(lb.completionRate))}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold">
                          <span>{lb.coursesCount} كورسات متاحة</span>
                          <span>معدل الإنجاز: {lb.completionRate}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Quiz Pass/Fail Breakdown & Hotspots */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-6">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-purple-600" />
                  تحليلات الاختبارات والنقاط الساخنة (Quiz Hotspots)
                </h2>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  توزيع نتائج الاختبارات وتحديد الكورسات الأكثر صعوبة للمراجعة الأكاديمية
                </p>
              </div>

              {data.quizIntelligence.totalSubmissions > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'اجتياز (Pass)', value: data.quizIntelligence.passedSubmissions },
                            { name: 'إعادة/رسوب (Fail)', value: data.quizIntelligence.failedSubmissions },
                          ]}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={75}
                          paddingAngle={6}
                          dataKey="value"
                        >
                          {QUIZ_PIE_COLORS.map((color, index) => (
                            <Cell key={`quiz-cell-${index}`} fill={color} />
                          ))}
                        </Pie>
                        <RechartsTooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-3 text-xs font-bold">
                    <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100 flex justify-between items-center">
                      <span className="text-emerald-800 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        محاولات ناجحة
                      </span>
                      <span className="text-emerald-950 font-black">{data.quizIntelligence.passedSubmissions}</span>
                    </div>

                    <div className="p-3 bg-rose-50 rounded-2xl border border-rose-100 flex justify-between items-center">
                      <span className="text-rose-800 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                        محاولات لم تجتز
                      </span>
                      <span className="text-rose-950 font-black">{data.quizIntelligence.failedSubmissions}</span>
                    </div>

                    <div className="p-3 bg-purple-50 rounded-2xl border border-purple-100 flex justify-between items-center">
                      <span className="text-purple-800 flex items-center gap-2">
                        <Star className="w-4 h-4 text-purple-600" />
                        متوسط الدرجة العامة
                      </span>
                      <span className="text-purple-950 font-black">{data.quizIntelligence.averageQuizScore}%</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-48 flex items-center justify-center text-xs font-bold text-slate-400 bg-slate-50 rounded-2xl">
                  لا توجد تقديمات اختبارات مسجلة حالياً
                </div>
              )}

              {/* Quiz Hotspots Table */}
              {data.quizIntelligence.quizHotspots && data.quizIntelligence.quizHotspots.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <h3 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    الكورسات الأعلى صعوبة في الاختبارات (Hotspots):
                  </h3>
                  <div className="space-y-2">
                    {data.quizIntelligence.quizHotspots.map((h) => (
                      <div key={h.courseId} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl text-xs font-bold text-slate-700">
                        <span className="truncate max-w-[200px] text-slate-900 font-black">{h.courseTitle}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] text-slate-400">{h.totalAttempts} محاولات</span>
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded-md text-[10px] font-black">
                            اجتياز {h.passRate}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Top Performing Courses Leaderboard */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  قائمة ترتيب أفضل الكورسات أداءً وإيراداً (Top Courses Leaderboard)
                </h2>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  مرتبة حسب حجم الإيرادات، عدد الطلاب المسجلين، ونسب التفاعل والإنجاز
                </p>
              </div>

              <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-100 self-start sm:self-auto">
                إجمالي الكورسات: {data.catalogPerformance.topCoursesLeaderboard.length}
              </span>
            </div>

            {data.catalogPerformance.topCoursesLeaderboard.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-black border-b border-slate-100">
                      <th className="p-3.5 rounded-r-xl">الترتيب</th>
                      <th className="p-3.5">عنوان الكورس</th>
                      <th className="p-3.5">المدرب</th>
                      <th className="p-3.5">المستوى</th>
                      <th className="p-3.5">سعر الدورة</th>
                      <th className="p-3.5">الطلاب المسجلين</th>
                      <th className="p-3.5">معدل الإنجاز</th>
                      <th className="p-3.5">التقييم</th>
                      <th className="p-3.5 rounded-l-xl">إجمالي الإيراد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold text-slate-800">
                    {data.catalogPerformance.topCoursesLeaderboard.map((course, idx) => (
                      <tr key={course.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3.5">
                          <span className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-black ${
                            idx === 0 ? 'bg-amber-400 text-slate-950 shadow-sm' :
                            idx === 1 ? 'bg-slate-300 text-slate-900' :
                            idx === 2 ? 'bg-amber-700/20 text-amber-900' : 'bg-slate-100 text-slate-600'
                          }`}>
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="block text-slate-900 font-black text-sm">{course.title}</span>
                          <span className="text-[10px] text-slate-400 font-bold">{course.modulesCount} وحدات تعليمية</span>
                        </td>
                        <td className="p-3.5 text-slate-600 font-bold">{course.instructorName}</td>
                        <td className="p-3.5">
                          <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-[10px] font-black">
                            {course.level}
                          </span>
                        </td>
                        <td className="p-3.5 font-black text-slate-800">{formatCurrency(course.price)}</td>
                        <td className="p-3.5 font-black text-indigo-600">{course.enrollmentsCount} طالب</td>
                        <td className="p-3.5">
                          <div className="flex items-center gap-2">
                            <div className="w-16 bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className="bg-emerald-500 h-2 rounded-full"
                                style={{ width: `${Math.min(100, parseFloat(course.completionRate))}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-black text-emerald-700">{course.completionRate}%</span>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <span className="inline-flex items-center gap-1 text-amber-600 font-black">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            {course.averageRating}
                          </span>
                        </td>
                        <td className="p-3.5 font-black text-indigo-600 text-sm">{formatCurrency(course.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-12 text-center text-xs font-bold text-slate-400 bg-slate-50/80 rounded-2xl border border-dashed border-slate-200">
                لا توجد كورسات متاحة لعرض القائمة حالياً
              </div>
            )}
          </div>

          {/* Instructor Telemetry Leaderboard */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(244,63,94,0.03)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <School className="w-5 h-5 text-indigo-600" />
                  أداء وقائمة الكادر التدريبي (Instructors Telemetry)
                </h2>
                <p className="text-xs text-slate-400 font-bold mt-1">
                  إحصائيات المدربين، الكورسات المقدمة، إجمالي الطلاب المسجلين والإيرادات المحققة
                </p>
              </div>
            </div>

            {data.catalogPerformance.instructorLeaderboard.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {data.catalogPerformance.instructorLeaderboard.map((inst) => (
                  <motion.div
                    whileHover={{ y: -2 }}
                    key={inst.id}
                    className="p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-4 hover:border-indigo-300 transition-all shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={inst.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(inst.name)}&background=6366f1&color=fff`}
                        alt={inst.name}
                        className="w-11 h-11 rounded-full object-cover border-2 border-indigo-100 shrink-0 shadow-xs"
                      />
                      <div className="truncate">
                        <span className="block text-xs font-black text-slate-900 truncate">{inst.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono truncate block">{inst.email}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/60 text-center">
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold">الكورسات</span>
                        <span className="text-xs font-black text-slate-800">{inst.coursesCount}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold">الطلاب</span>
                        <span className="text-xs font-black text-indigo-600">{inst.totalEnrollments}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-bold">الإيراد</span>
                        <span className="text-xs font-black text-emerald-600">{formatCurrency(inst.totalRevenue)}</span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center text-xs font-bold text-slate-400 bg-slate-50/80 rounded-2xl border border-dashed border-slate-200">
                لا توجد بيانات مدربين مسجلة حالياً
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
