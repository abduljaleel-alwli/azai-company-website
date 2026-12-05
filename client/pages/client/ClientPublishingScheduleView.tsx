import React, { useState } from 'react';
import useSWR from 'swr';
import { 
  CalendarDays, Package, Clock, ShieldCheck, CheckCircle2, 
  Palette, Video, Megaphone, AlertCircle, RefreshCw, Lock, 
  Calendar, Layers, Sparkles
} from 'lucide-react';
import { useAuth } from '@client/context/AuthContext';
import { cn } from '@client/lib/utils';
import { SeoHead } from '@client/components/SeoHead';
import { fetchApi } from '@client/services/api';

const fetcher = async (url: string) => {
  return fetchApi(url.replace(/^\/api/, ''), { _skipCache: true });
};

export const ClientPublishingScheduleView: React.FC = () => {
  const { user } = useAuth();
  const [filterType, setFilterType] = useState<string>('ALL');

  const { data, isLoading, error, mutate } = useSWR(
    '/api/client/publishing/my-schedule',
    fetcher,
    { revalidateOnFocus: true }
  );

  const hasActivePackage = data?.hasActivePackage;
  const client = data?.client;
  const subscription = data?.subscription;
  const stats = data?.stats;
  const contents: any[] = data?.contents || [];

  const filteredContents = contents.filter((item) => {
    if (filterType !== 'ALL' && item.contentType !== filterType) return false;
    return true;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-16 max-w-6xl mx-auto" dir="rtl">
      <SeoHead title="جدول النشر ومتابعة الباقة - AZAI" robots="noindex, nofollow" />

      {/* ========================================================
          1. HEADER & SUBSCRIPTION STATUS HERO
          ======================================================== */}
      <div className="bg-gradient-to-l from-slate-950 via-slate-900 to-slate-950 text-white p-7 md:p-9 rounded-[2.5rem] border border-[#fbd700]/30 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#fbd700]/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-12 w-[300px] h-[300px] bg-purple-500/10 rounded-full blur-[90px] pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-[#fbd700]/20 border-2 border-[#fbd700]/40 text-[#fbd700] flex items-center justify-center shadow-lg shadow-amber-950/50">
              <CalendarDays className="w-8 h-8 text-[#fbd700]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                <span className="px-3 py-1 bg-[#fbd700]/20 border border-[#fbd700]/30 text-[#fbd700] text-xs font-black rounded-full shadow-xs">
                  📅 جدول النشر وإدارة المحتوى الخاص بك
                </span>
                <span className="px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  معتمد من الإدارة (عرض فقط)
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                أهلاً بك، {user?.name || client?.name || 'عميلنا العزيز'} 👋
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm font-medium mt-1 max-w-xl leading-relaxed">
                هنا يمكنك متابعة تفاصيل باقتك النشطة، المدة المتبقية لاشتراكك، ومواعيد نشر التصاميم والريلز المقررة لحسابك يوماً بيوم.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <button
              onClick={() => mutate()}
              className="p-3 bg-white/10 hover:bg-white/15 text-white rounded-xl border border-white/10 transition cursor-pointer"
              title="تحديث الجدول"
            >
              <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
            </button>
          </div>
        </div>

        {/* Read-Only Notice */}
        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-300 font-medium">
          <Lock className="w-4 h-4 text-[#fbd700] shrink-0" />
          <span>
            <strong>صلاحيات القراءة المعتمدة:</strong> جدول النشر مصمم وموزع بإشراف إدارة المنصة لضمان أفضل جودة ومعدلات وصول لحسابك. يمتلك حسابك صلاحية <strong>العرض والمتابعة الفورية</strong> لجميع المهام المقررة.
          </span>
        </div>
      </div>

      {!hasActivePackage && !isLoading ? (
        <div className="bg-white p-12 rounded-[2rem] border border-slate-200 text-center space-y-4">
          <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-3xl mx-auto flex items-center justify-center">
            <Package className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">لا توجد باقة نشطة حالياً</h2>
          <p className="text-slate-500 text-sm max-w-md mx-auto">
            {data?.message || 'لا توجد باقة إدارة محتوى نشطة مرتبطة بحسابك في الوقت الحالي. تواصل مع فريق AZAI لتفعيل جدول النشر الخاص بك.'}
          </p>
        </div>
      ) : (
        <>
          {/* ========================================================
              2. PACKAGE DURATION & REMAINING TIME CARDS
              ======================================================== */}
          {subscription && (
            <div className="bg-white p-6 sm:p-7 rounded-[2rem] border border-slate-200/80 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-slate-400 block mb-0.5">الباقة المفعلة</span>
                  <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                    <span>{client?.service || client?.packageDetails?.packageName || 'باقة إدارة المحتوى'}</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                      {client?.status || 'جاري'}
                    </span>
                  </h3>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-left sm:text-right">
                    <span className="text-[11px] text-slate-400 block">الوقت المتبقي</span>
                    <span className={cn(
                      "text-xl font-black",
                      subscription.remainingDays > 5 ? "text-emerald-600" : "text-rose-600"
                    )}>
                      {subscription.remainingDays} يوم متبقي
                    </span>
                  </div>
                </div>
              </div>

              {/* Progress Bar for subscription */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
                  <span>تاريخ البدء: {subscription.startDateFormatted}</span>
                  <span>التقدم: {subscription.progressPercent}%</span>
                  <span>تاريخ الانتهاء: {subscription.endDateFormatted}</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-700",
                      subscription.isExpired
                        ? "bg-rose-500"
                        : "bg-gradient-to-l from-amber-400 to-[#fbd700]"
                    )}
                    style={{ width: `${Math.min(100, subscription.progressPercent)}%` }}
                  />
                </div>
              </div>

              {/* Package Quotas Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5 mb-1">
                    <Palette className="w-3.5 h-3.5 text-amber-600" />
                    تصاميم البوستات
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-slate-900">{stats?.designsCount || 0}</span>
                    <span className="text-xs text-slate-400">/ {stats?.designsQuota || 0} تصميم</span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5 mb-1">
                    <Video className="w-3.5 h-3.5 text-sky-600" />
                    مقاطع الريلز
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-slate-900">{stats?.reelsCount || 0}</span>
                    <span className="text-xs text-slate-400">/ {stats?.reelsQuota || 0} ريلز</span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5 mb-1">
                    <Megaphone className="w-3.5 h-3.5 text-purple-600" />
                    حملات الإعلانات
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-slate-900">{stats?.adsCount || 0}</span>
                    <span className="text-xs text-slate-400">/ {stats?.adsQuota || 0} حملة</span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    المنشورات المكتملة
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-emerald-600">{stats?.completedCount || 0}</span>
                    <span className="text-xs text-slate-400">منشور</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              3. SCHEDULED CALENDAR FEED VIEW
              ======================================================== */}
          <div className="bg-white p-6 sm:p-7 rounded-[2rem] border border-slate-200/80 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-amber-500" />
                  جدول النشر الزمني المعتمد
                </h3>
                <p className="text-xs text-slate-500">مواعيد وحالات نشر المحتوى الخاص بحسابك</p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setFilterType('ALL')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition",
                    filterType === 'ALL' ? "bg-white text-slate-900 shadow-2xs font-black" : "text-slate-600"
                  )}
                >
                  الكل ({contents.length})
                </button>
                <button
                  onClick={() => setFilterType('DESIGN')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1",
                    filterType === 'DESIGN' ? "bg-amber-400 text-slate-950 shadow-2xs font-black" : "text-slate-600"
                  )}
                >
                  <Palette className="w-3 h-3" />
                  تصاميم ({stats?.designsCount || 0})
                </button>
                <button
                  onClick={() => setFilterType('REEL')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1",
                    filterType === 'REEL' ? "bg-sky-500 text-white shadow-2xs font-black" : "text-slate-600"
                  )}
                >
                  <Video className="w-3 h-3" />
                  ريلز ({stats?.reelsCount || 0})
                </button>
                <button
                  onClick={() => setFilterType('AD_CAMPAIGN')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1",
                    filterType === 'AD_CAMPAIGN' ? "bg-purple-600 text-white shadow-2xs font-black" : "text-slate-600"
                  )}
                >
                  <Megaphone className="w-3 h-3" />
                  إعلانات ({stats?.adsCount || 0})
                </button>
              </div>
            </div>

            {/* Content Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredContents.map((item) => {
                const dateStr = item.scheduledDate
                  ? new Date(item.scheduledDate).toLocaleDateString('ar-EG', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'قيد التحديد';

                return (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl border border-slate-200/90 hover:border-amber-400 transition bg-slate-50/40 hover:bg-white space-y-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn(
                        "px-2.5 py-0.5 rounded-full text-[11px] font-black border flex items-center gap-1",
                        item.contentType === 'DESIGN'
                          ? "bg-amber-50 text-amber-800 border-amber-300"
                          : item.contentType === 'REEL'
                          ? "bg-sky-50 text-sky-800 border-sky-300"
                          : "bg-purple-50 text-purple-800 border-purple-300"
                      )}>
                        {item.contentType === 'DESIGN' && <Palette className="w-3 h-3" />}
                        {item.contentType === 'REEL' && <Video className="w-3 h-3" />}
                        {item.contentType === 'AD_CAMPAIGN' && <Megaphone className="w-3 h-3" />}
                        {item.contentType === 'DESIGN' ? 'تصميم بوست' : item.contentType === 'REEL' ? 'مقطع ريلز' : 'حملة إعلانية'}
                      </span>

                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-bold",
                        item.status === 'تم النشر' || item.status === 'معتمد'
                          ? "bg-emerald-100 text-emerald-800"
                          : item.status === 'جاهز للمراجعة'
                          ? "bg-purple-100 text-purple-800"
                          : "bg-slate-200 text-slate-700"
                      )}>
                        {item.status}
                      </span>
                    </div>

                    <h4 className="font-black text-slate-900 text-sm">{item.title}</h4>

                    {item.description && (
                      <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        {dateStr}
                      </span>
                      {item.creatorName && (
                        <span className="text-[10px] text-slate-400">
                          بإشراف: {item.creatorName}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredContents.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-400 text-sm">
                  لا توجد مهام أو منشورات مجدولة ضمن هذا التصنيف حالياً.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
