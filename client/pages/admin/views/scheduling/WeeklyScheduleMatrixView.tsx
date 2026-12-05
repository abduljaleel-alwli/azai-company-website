import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CalendarDays, ChevronRight, ChevronLeft, Palette, Video, 
  Megaphone, PenTool, Users, Clock, Sparkles, Filter, 
  Search, CheckCircle2, AlertCircle, ShieldCheck, Printer, 
  RefreshCw, ExternalLink, User, FolderKanban, Info, Layers
} from 'lucide-react';
import { adminService } from '@client/services/adminService';
import { WeeklyMatrixResponse, CustomerContentType } from '@shared/types';
import { cn } from '@client/lib/utils';
import { Link } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';

interface WeeklyScheduleMatrixViewProps {
  initialRoleFilter?: 'ALL' | 'DESIGNER' | 'VIDEO_EDITOR' | 'ADS_SPECIALIST' | 'CONTENT_WRITER';
  fixedRoleMode?: boolean; // When embedded in a specific staff workspace
  teamMemberName?: string;
  showTitleHeader?: boolean;
  readOnlyMode?: boolean;
  onClientSelect?: (clientId: string) => void;
}

export const WeeklyScheduleMatrixView: React.FC<WeeklyScheduleMatrixViewProps> = ({
  initialRoleFilter = 'ALL',
  fixedRoleMode = false,
  teamMemberName,
  showTitleHeader = true,
  readOnlyMode = false,
  onClientSelect,
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const effectiveReadOnly = readOnlyMode || !isAdmin;
  // Active Role Filter
  const [roleFilter, setRoleFilter] = useState<string>(initialRoleFilter);

  // Active Week Date State (starts with Saturday)
  const [activeDate, setActiveDate] = useState<Date>(new Date());
  const [searchClient, setSearchClient] = useState<string>('');

  // Calculate Saturday local YYYY-MM-DD string for API (avoids UTC shift)
  const saturdayDateStr = useMemo(() => {
    const d = new Date(activeDate);
    const day = d.getDay(); // 0: Sun, 1: Mon, ... 6: Sat
    const daysSinceSat = (day + 1) % 7;
    d.setDate(d.getDate() - daysSinceSat);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, [activeDate]);

  // Fetch Matrix Data (Strictly scoped per authenticated user)
  const { data, isLoading, mutate } = useSWR<WeeklyMatrixResponse>(
    user?.id
      ? ['/admin/customer-content/weekly-matrix', user.id, user.role, saturdayDateStr, roleFilter, teamMemberName]
      : null,
    () => adminService.getWeeklyScheduleMatrix({
      weekStart: saturdayDateStr,
      roleFilter: roleFilter !== 'ALL' ? roleFilter : undefined,
      teamMember: teamMemberName || undefined,
    }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const weekDays = data?.weekDays || [];
  const clientRows = data?.clientRows || [];
  const dailyTotals = data?.dailyTotals || {};

  // Filter client rows by search
  const filteredClientRows = useMemo(() => {
    if (!searchClient.trim()) return clientRows;
    const q = searchClient.trim().toLowerCase();
    return clientRows.filter(r => 
      r.client.name.toLowerCase().includes(q) ||
      (r.client.service && r.client.service.toLowerCase().includes(q)) ||
      (r.client.designer && r.client.designer.toLowerCase().includes(q)) ||
      (r.client.videoEditor && r.client.videoEditor.toLowerCase().includes(q)) ||
      (r.client.contentWriter && r.client.contentWriter.toLowerCase().includes(q))
    );
  }, [clientRows, searchClient]);

  // Navigate Weeks
  const handlePrevWeek = () => {
    const nextD = new Date(activeDate);
    nextD.setDate(nextD.getDate() - 7);
    setActiveDate(nextD);
  };

  const handleNextWeek = () => {
    const nextD = new Date(activeDate);
    nextD.setDate(nextD.getDate() + 7);
    setActiveDate(nextD);
  };

  const handleGoToCurrentWeek = () => {
    setActiveDate(new Date());
  };

  // Helper for role badge icon
  const getTaskIcon = (type: CustomerContentType) => {
    switch (type) {
      case 'DESIGN':
        return <Palette className="w-3 h-3 text-amber-600" />;
      case 'REEL':
        return <Video className="w-3 h-3 text-sky-600" />;
      case 'AD_CAMPAIGN':
        return <Megaphone className="w-3 h-3 text-purple-600" />;
      default:
        return <Sparkles className="w-3 h-3 text-slate-500" />;
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full min-w-0" dir="rtl">
      {/* ========================================================
          1. HEADER & CONTROLS TOOLBAR
          ======================================================== */}
      {showTitleHeader && (
        <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="p-1.5 bg-amber-100 text-amber-900 rounded-lg shrink-0">
                <CalendarDays className="w-4 h-4" />
              </span>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                الجدول الأسبوعي لمواعيد النشر لكل عميل
              </h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold border border-slate-200 tabular-nums">
                {data?.totalActiveClientsThisWeek || 0} عميل نشط هذا الأسبوع
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              متابعة مواعيد نشر العملاء يوماً بيوم وتوزيع المخرجات على المصممين والمونتيرين وأخصائيي الإعلانات وكُتّاب المحتوى.
            </p>
          </div>

          {/* Quick Refresh & Print */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => mutate()}
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin text-amber-500")} />
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
              title="طباعة جدول الأسبوع"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة</span>
            </button>
          </div>
        </div>
      )}

      {/* Week Navigator & Role Selector Bar */}
      <div className="bg-white p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5 sm:gap-4">
        {/* Left Side: Week Navigator */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 max-w-full">
            <button
              onClick={handlePrevWeek}
              title="الأسبوع السابق"
              className="p-2 hover:bg-white rounded-xl text-slate-700 transition cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="px-2.5 sm:px-4 py-1 text-center min-w-[140px] sm:min-w-[190px]">
              <span className="text-xs font-black text-slate-900 block">
                {weekDays[0] && weekDays[6]
                  ? `أسبوع ${weekDays[0].dayNumber} ${weekDays[0].dayName} - ${weekDays[6].dayNumber} ${weekDays[6].dayName}`
                  : 'جاري التحميل...'}
              </span>
              <span className="text-[10px] text-slate-500 font-medium tabular-nums">
                {weekDays[0]?.dateStr} إلى {weekDays[6]?.dateStr}
              </span>
            </div>

            <button
              onClick={handleNextWeek}
              title="الأسبوع التالي"
              className="p-2 hover:bg-white rounded-xl text-slate-700 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleGoToCurrentWeek}
            className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            الأسبوع الحالي
          </button>
        </div>

        {/* Right Side: Role Tabs (Design, Video/Reels, Ads, Content Writer) */}
        {!fixedRoleMode && (
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl flex-wrap">
            <button
              onClick={() => setRoleFilter('ALL')}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer",
                roleFilter === 'ALL' ? "bg-slate-950 text-white shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
              )}
            >
              كافة الأدوار
            </button>

            <button
              onClick={() => setRoleFilter('DESIGNER')}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5",
                roleFilter === 'DESIGNER' ? "bg-amber-400 text-slate-950 shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>المصمم</span>
              <span className="text-[10px] bg-amber-500/30 px-1.5 rounded-md font-black">
                {data?.totalDesigns || 0}
              </span>
            </button>

            <button
              onClick={() => setRoleFilter('VIDEO_EDITOR')}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5",
                roleFilter === 'VIDEO_EDITOR' ? "bg-sky-500 text-white shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Video className="w-3.5 h-3.5" />
              <span>المونتاج والريلز</span>
              <span className="text-[10px] bg-sky-600/50 px-1.5 rounded-md font-black">
                {data?.totalReels || 0}
              </span>
            </button>

            <button
              onClick={() => setRoleFilter('ADS_SPECIALIST')}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5",
                roleFilter === 'ADS_SPECIALIST' ? "bg-purple-600 text-white shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>الإعلانات الممولة</span>
              <span className="text-[10px] bg-purple-700/50 px-1.5 rounded-md font-black">
                {data?.totalAds || 0}
              </span>
            </button>

            <button
              onClick={() => setRoleFilter('CONTENT_WRITER')}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5",
                roleFilter === 'CONTENT_WRITER' ? "bg-emerald-600 text-white shadow-2xs font-black" : "text-slate-600 hover:text-slate-900"
              )}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>كاتب المحتوى</span>
            </button>
          </div>
        )}

        {/* Client Search + Read-Only Indicator */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {effectiveReadOnly && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eef4e2] text-[#2e3f16] border border-[#c7d8a7] text-[11px] font-black">
              <ShieldCheck className="w-3.5 h-3.5 text-[#5c7a29]" />
              <span>للقراءة فقط (مزامن مع جدول الإدارة)</span>
            </span>
          )}
          <div className="relative min-w-[180px]">
            <input
              type="text"
              value={searchClient}
              onChange={(e) => setSearchClient(e.target.value)}
              placeholder="بحث باسم العميل أو الباقة..."
              className="w-full text-xs font-bold pl-3 pr-8 py-2 rounded-xl border border-[#cad6b5] bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 placeholder-slate-400"
              style={{ color: '#0f172a', backgroundColor: '#ffffff' }}
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
          </div>
        </div>
      </div>

      {/* ========================================================
          2. THE MASTER WEEKLY MATRIX TABLE
          ======================================================== */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#dbe4cc] shadow-sm overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full min-w-[880px] text-right text-xs border-collapse">
            {/* Table Header */}
            <thead>
              <tr className="bg-[#253214] text-white border-b border-[#3a4d20]">
                <th className="p-3 sm:p-3.5 font-black min-w-[145px] sm:min-w-[205px] sticky right-0 bg-[#1e290f] z-10 text-[#fbd700]">
                  العميل والباقة المعتمدة
                </th>

                {weekDays.map((d) => (
                  <th
                    key={`th-${d.dateStr}`}
                    className={cn(
                      "p-3 text-center min-w-[125px] font-black border-r border-[#3a4d20]",
                      d.isWeekend && "bg-rose-950/75 text-rose-200"
                    )}
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[13px]">{d.dayName}</span>
                      <span className="text-[10px] font-bold text-[#dbe4cc]/80 tabular-nums">
                        {d.dayNumber}/{d.month}
                      </span>
                      {d.isWeekend && (
                        <span className="text-[9px] px-1.5 py-0.2 bg-rose-500/20 text-rose-300 rounded font-black mt-0.5 border border-rose-500/40">
                          عطلة رسمية
                        </span>
                      )}
                    </div>
                  </th>
                ))}

                <th className="p-3 text-center font-black min-w-[100px] border-r border-[#3a4d20] bg-[#1e290f] text-[#fbd700]">
                  إجمالي الأسبوع
                </th>
              </tr>
            </thead>

            {/* Table Body: Each row is a Client */}
            <tbody className="divide-y divide-slate-100">
              {filteredClientRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-slate-400 font-bold">
                    <CalendarDays className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    لا توجد مهام أو مواعيد نشر مجدولة للعملاء في هذا الأسبوع المحدد.
                  </td>
                </tr>
              ) : (
                filteredClientRows.map((row) => (
                  <tr key={`client-row-${row.client.id}`} className="hover:bg-slate-50/70 transition-colors">
                    {/* Client Info Cell (Sticky Right) */}
                    <td className="p-3.5 sticky right-0 bg-white hover:bg-[#f7faef] z-10 border-b border-[#e9efe0] shadow-[2px_0_5px_rgba(0,0,0,0.02)]">
                      <div className="space-y-1">
                        {effectiveReadOnly ? (
                          onClientSelect ? (
                            <button
                              type="button"
                              onClick={() => onClientSelect(row.client.id)}
                              className="font-black text-[#18220b] hover:text-[#6f8f2f] transition flex items-center gap-1.5 group cursor-pointer text-right"
                            >
                              <span>{row.client.name}</span>
                              <ExternalLink className="w-3 h-3 text-[#7a8f54] group-hover:text-[#5c7a29]" />
                            </button>
                          ) : (
                            <div className="font-black text-[#18220b]">{row.client.name}</div>
                          )
                        ) : (
                          <Link
                            to={`/admin/customer-data/${row.client.id}`}
                            className="font-black text-slate-900 hover:text-amber-600 transition flex items-center gap-1.5 group"
                          >
                            <span>{row.client.name}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-amber-500" />
                          </Link>
                        )}
                        <div className="text-[11px] text-slate-500 font-medium">
                          {row.client.packageDetails?.packageName || row.client.service}
                        </div>
                        {/* Assigned Staff Preview */}
                        <div className="flex items-center gap-2 pt-1 text-[10px] text-slate-400 font-semibold">
                          {row.client.designer && (
                            <span title={`المصمم: ${row.client.designer}`}>🎨 {row.client.designer}</span>
                          )}
                          {row.client.videoEditor && (
                            <span title={`المونتير: ${row.client.videoEditor}`}>🎬 {row.client.videoEditor}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* 7 Days of the Week */}
                    {weekDays.map((d) => {
                      const dayTasks = row.days[d.dateStr] || [];

                      return (
                        <td
                          key={`cell-${row.client.id}-${d.dateStr}`}
                          className={cn(
                            "p-2 align-top border-r border-slate-100",
                            d.isWeekend ? "bg-rose-50/25" : "bg-white"
                          )}
                        >
                          {d.isWeekend ? (
                            <div className="h-full min-h-[50px] flex items-center justify-center">
                              <span className="text-[10px] text-rose-300 font-bold">
                                —
                              </span>
                            </div>
                          ) : dayTasks.length === 0 ? (
                            <div className="h-full min-h-[50px] flex items-center justify-center text-slate-200 text-xs">
                              —
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {dayTasks.map((t) => (
                                <div
                                  key={`t-badge-${t.id}`}
                                  className={cn(
                                    "p-1.5 rounded-xl border text-right transition shadow-2xs",
                                    t.contentType === 'DESIGN' && "bg-amber-50/90 border-amber-300 text-amber-950",
                                    t.contentType === 'REEL' && "bg-sky-50/90 border-sky-300 text-sky-950",
                                    t.contentType === 'AD_CAMPAIGN' && "bg-purple-50/90 border-purple-300 text-purple-950"
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-0.5">
                                    <span className="text-[10px] font-black flex items-center gap-1">
                                      {getTaskIcon(t.contentType)}
                                      <span>#{t.serialNumber}</span>
                                    </span>
                                    <span className={cn(
                                      "text-[9px] px-1 rounded font-bold",
                                      t.status === 'تم النشر' && "bg-emerald-100 text-emerald-800",
                                      t.status === 'معتمد' && "bg-blue-100 text-blue-800",
                                      t.status === 'جاهز للمراجعة' && "bg-purple-100 text-purple-800",
                                      t.status === 'قيد التنفيذ' && "bg-amber-200 text-amber-900"
                                    )}>
                                      {t.status}
                                    </span>
                                  </div>
                                  <p className="text-[10px] font-bold truncate line-clamp-1">
                                    {t.title}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}

                    {/* Total Tasks this week */}
                    <td className="p-3 text-center border-r border-slate-100 font-black text-slate-900">
                      <div className="flex flex-col items-center">
                        <span className="text-sm font-black text-slate-900">
                          {row.totalWeekTasks}
                        </span>
                        <div className="flex items-center gap-1 text-[9px] text-slate-400 font-bold mt-0.5">
                          {row.designsCount > 0 && <span className="text-amber-700">{row.designsCount} تصميم</span>}
                          {row.reelsCount > 0 && <span className="text-sky-700">{row.reelsCount} ريلز</span>}
                          {row.adsCount > 0 && <span className="text-purple-700">{row.adsCount} إعلان</span>}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            {/* Bottom Row: Daily Team Workload Meter */}
            <tfoot>
              <tr className="bg-slate-100/90 border-t-2 border-slate-300 text-slate-800 font-black">
                <td className="p-3.5 sticky right-0 bg-slate-100 z-10 font-black text-slate-900">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-amber-600" />
                    <span>مقياس الحمل والمهام اليومية للفرق:</span>
                  </div>
                </td>

                {weekDays.map((d) => {
                  const dayStat = dailyTotals[d.dateStr] || { total: 0, designs: 0, reels: 0, ads: 0 };
                  const isHighLoad = dayStat.total >= 8;

                  return (
                    <td
                      key={`total-${d.dateStr}`}
                      className={cn(
                        "p-2.5 text-center border-r border-slate-200",
                        d.isWeekend && "bg-rose-100/50 text-rose-800"
                      )}
                    >
                      {d.isWeekend ? (
                        <span className="text-[11px] font-bold text-rose-600">0 (عطلة)</span>
                      ) : (
                        <div>
                          <span className={cn(
                            "text-sm font-black block",
                            isHighLoad ? "text-amber-700" : "text-slate-900"
                          )}>
                            {dayStat.total} مهمة
                          </span>
                          <span className="text-[9px] font-bold text-slate-500 block mt-0.5">
                            ({dayStat.designs} ت • {dayStat.reels} ر • {dayStat.ads} إ)
                          </span>
                        </div>
                      )}
                    </td>
                  );
                })}

                <td className="p-2.5 text-center border-r border-slate-200 font-black text-slate-950 text-sm">
                  {data?.totalWeekTasks || 0} مهمة
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
