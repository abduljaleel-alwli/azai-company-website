import React, { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useSWR from 'swr';
import { 
  FolderKanban, Users, Search, ArrowLeft, ArrowUpRight, 
  Sparkles, Palette, Video, Layers, RefreshCw, Calendar, 
  Phone, Briefcase, Plus, Filter, ExternalLink, Clock, FileText, Megaphone
} from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';
import { ar } from 'date-fns/locale';
import { cn } from '@client/lib/utils';
import { useAuth } from '@client/context/AuthContext';
import { adminService } from '@client/services/adminService';
import { CustomerWithContentCounts, StaffByRoleResponse } from '@shared/types';

export const CustomerDataDirectoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const [search, setSearch] = useState('');
  const [teamMemberFilter, setTeamMemberFilter] = useState('ALL');

  // SWR Fetching (strictly scoped by authenticated user ID & role)
  const { data, error, isLoading, mutate } = useSWR(
    user?.id ? ['/admin/customer-content/directory', user.id, user.role, search, teamMemberFilter] : null,
    () => adminService.getCustomerContentDirectory({
      search: search.trim() || undefined,
      teamMember: isAdmin && teamMemberFilter !== 'ALL' ? teamMemberFilter : undefined,
    }),
    { revalidateOnFocus: true, revalidateIfStale: true, revalidateOnMount: true }
  );

  const { data: staffData } = useSWR<StaffByRoleResponse>(
    isAdmin && user?.id ? ['/admin/users/staff-by-role', user.id] : null,
    adminService.getStaffByRole,
    { revalidateOnFocus: true, revalidateIfStale: true }
  );

  const directory: CustomerWithContentCounts[] = data?.directory || [];
  const totalClients = data?.totalClients || 0;
  const totalDesigns = data?.totalDesigns || 0;
  const totalReels = data?.totalReels || 0;

  // Safe Date Formatting
  const formatDateDisplay = (dateString?: string | null) => {
    if (!dateString) return 'لا يوجد محتوى بعد';
    try {
      const d = parseISO(dateString);
      if (!isValid(d)) return dateString;
      return format(d, 'EEEE d MMMM yyyy - hh:mm a', { locale: ar });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-500 pb-12 sm:pb-16 w-full min-w-0" dir="rtl">
      {/* ========================================================
          PAGE HEADER BANNER (AZAI Brand Identity Style)
          ======================================================== */}
      <div className="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-200/70 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-4 sm:gap-6">
        <div className="absolute top-0 right-1/4 w-[320px] sm:w-[450px] h-[320px] sm:h-[450px] bg-amber-400/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-12 w-[200px] sm:w-[250px] h-[200px] sm:h-[250px] bg-[#fbd700]/10 rounded-full blur-[70px] pointer-events-none" />

        <div className="flex items-center gap-3.5 sm:gap-4 relative z-10 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-950 text-[#fbd700] flex items-center justify-center shadow-lg shadow-slate-900/20 ring-1 ring-[#fbd700]/40 shrink-0">
            <FolderKanban className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                بيانات العملاء
              </h1>
              <span className="bg-[#fbd700]/20 text-amber-950 border border-amber-400/50 text-xs font-black px-2.5 py-0.5 rounded-full">
                نظام إدارة المحتوى CMS
              </span>
            </div>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              دليل العملاء الشامل لمتابعة وإدارة ملفات التصاميم الجرافيكية وفيديوهات الريلز الخاصة بكل عميل
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto relative z-10">
          <button
            onClick={() => mutate()}
            className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200/80 transition-all shadow-2xs hover:rotate-180 duration-500"
            title="تحديث البيانات"
          >
            <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin text-amber-600")} />
          </button>

          {isAdmin && (
            <Link
              to="/admin/customers"
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 transition-all shadow-2xs"
            >
              <Users className="w-4 h-4 text-slate-600" />
              <span>إدارة الاشتراكات والمالية</span>
            </Link>
          )}
        </div>
      </div>

      {/* ========================================================
          SUMMARY METRICS CARDS
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Clients */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden group hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">إجمالي العملاء المسجلين</span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tracking-tight">
              {totalClients}
            </span>
            <span className="text-xs text-slate-500 font-medium">عميل</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            <span>لكل عميل ملف تفصيلي مخصص لإدارة محتواه</span>
          </div>
        </div>

        {/* Total Graphic Designs */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden group hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-800">محتوى التصاميم الجرافيكية</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Palette className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-700 tracking-tight">
              {totalDesigns}
            </span>
            <span className="text-xs text-amber-700/80 font-medium">تصميم وصورة</span>
          </div>
          <div className="mt-2 text-[11px] text-amber-700/80 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>نصوص وبوستات وهويات ورسومات</span>
          </div>
        </div>

        {/* Total Reels & Videos */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden group hover:border-sky-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-800">محتوى الريلزات والفيديوهات</span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Video className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-sky-700 tracking-tight">
              {totalReels}
            </span>
            <span className="text-xs text-sky-700/80 font-medium">فيديو وريلز</span>
          </div>
          <div className="mt-2 text-[11px] text-sky-700/80 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
            <span>سيناريوهات ومونتاج ومؤثرات ومقاطع مرئية</span>
          </div>
        </div>
      </div>

      {/* ========================================================
          CUSTOMERS DIRECTORY TABLE (جدول عرض العملاء)
          ======================================================== */}
      <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_12px_40px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Table Top Controls & Search Bar */}
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-slate-900">
              قائمة العملاء وملفات المحتوى
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              انقر على زر "صفحة تفاصيل العميل" لفتح بيئة العمل المخصصة لإدارة تصاميم وريلزات العميل
            </p>
          </div>

          {/* Controls: Search and Team Member Filter */}
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            {/* Team Member Filter (Admins Only) */}
            {isAdmin && (
              <select
                value={teamMemberFilter}
                onChange={(e) => setTeamMemberFilter(e.target.value)}
                className="w-full sm:w-56 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                <option value="ALL">كل أعضاء الفريق (الكل)</option>
                {staffData?.allStaff && staffData.allStaff.map(staff => (
                  <option key={staff.id} value={staff.name}>
                    {staff.name} ({staff.role === 'DESIGNER' ? 'مصمم' : staff.role === 'VIDEO_EDITOR' ? 'مونتير' : staff.role === 'CONTENT_WRITER' ? 'كاتب' : staff.role === 'ADS_SPECIALIST' ? 'معلن' : staff.role})
                  </option>
                ))}
              </select>
            )}

            {/* Instant Search Bar */}
            <div className="relative w-full sm:w-72">
              <input
                type="text"
                placeholder="بحث باسم العميل أو الخدمة..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto custom-scrollbar min-h-[300px]">
          {isLoading ? (
            <div className="p-16 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-600">جاري تحميل بيانات العملاء...</p>
            </div>
          ) : directory.length === 0 ? (
            <div className="p-16 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <Users className="w-8 h-8" />
              </div>
              <h4 className="text-base font-bold text-slate-800">لا يوجد عملاء متاحين</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                لم يتم العثور على أي عملاء مطابقين. يمكنك إضافة عميل جديد من قسم إدارة العملاء.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-right border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">اسم العميل</th>
                  <th className="py-4 px-6">فريق العمل المخصص</th>
                  <th className="py-4 px-6 text-center">إجمالي المحتوى</th>
                  <th className="py-4 px-6 text-center">التصاميم</th>
                  <th className="py-4 px-6 text-center">الريلزات</th>
                  <th className="py-4 px-6">آخر تحديث للمحتوى</th>
                  <th className="py-4 px-6 text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {directory.map((cust) => (
                  <tr
                    key={cust.id}
                    className="hover:bg-amber-50/30 transition-colors group cursor-pointer"
                    onClick={() => navigate(`/admin/customer-data/${cust.id}`)}
                  >
                    {/* اسم العميل */}
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100/70 text-amber-950 font-black text-sm flex items-center justify-center shrink-0 border border-amber-300 shadow-2xs group-hover:scale-105 transition-transform">
                          {cust.name.slice(0, 1)}
                        </div>
                        <div>
                          <span className="font-black text-slate-900 block text-base group-hover:text-amber-800 transition-colors leading-tight">
                            {cust.name}
                          </span>
                          <span className="text-xs text-slate-500 font-medium inline-block mt-0.5">
                            {cust.service}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* فريق العمل المخصص */}
                    <td className="py-4 px-6">
                      <div className="space-y-1 text-xs">
                        {cust.contentWriter && (
                          <div className="flex items-center gap-1.5 text-emerald-800 font-bold bg-emerald-50/70 px-2 py-0.5 rounded border border-emerald-200/50 w-fit">
                            <FileText className="w-3 h-3 text-emerald-600" />
                            <span>الكاتب: {cust.contentWriter}</span>
                          </div>
                        )}
                        {cust.videoEditor && (
                          <div className="flex items-center gap-1.5 text-sky-800 font-bold bg-sky-50/70 px-2 py-0.5 rounded border border-sky-200/50 w-fit">
                            <Video className="w-3 h-3 text-sky-600" />
                            <span>المونتير: {cust.videoEditor}</span>
                          </div>
                        )}
                        {cust.designer && (
                          <div className="flex items-center gap-1.5 text-amber-800 font-bold bg-amber-50/70 px-2 py-0.5 rounded border border-amber-200/50 w-fit">
                            <Palette className="w-3 h-3 text-amber-600" />
                            <span>المصمم: {cust.designer}</span>
                          </div>
                        )}
                        {cust.adsSpecialist && (
                          <div className="flex items-center gap-1.5 text-purple-800 font-bold bg-purple-50/70 px-2 py-0.5 rounded border border-purple-200/50 w-fit">
                            <Megaphone className="w-3 h-3 text-purple-600" />
                            <span>المعلن: {cust.adsSpecialist}</span>
                          </div>
                        )}
                        {!cust.designer && !cust.videoEditor && !cust.contentWriter && !cust.adsSpecialist && (
                          <span className="text-slate-400 text-xs italic">غير مخصص</span>
                        )}
                      </div>
                    </td>

                    {/* إجمالي المحتوى */}
                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center px-3 py-1 bg-slate-100 text-slate-800 font-black text-xs rounded-lg">
                        {cust.totalContentCount} عنصر
                      </span>
                    </td>

                    {/* التصاميم */}
                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-900 border border-amber-200/80 font-black text-xs rounded-lg">
                        <Palette className="w-3.5 h-3.5 text-amber-600" />
                        <span>{cust.designsCount}</span>
                      </span>
                    </td>

                    {/* الريلزات */}
                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-50 text-sky-900 border border-sky-200/80 font-black text-xs rounded-lg">
                        <Video className="w-3.5 h-3.5 text-sky-600" />
                        <span>{cust.reelsCount}</span>
                      </span>
                    </td>

                    {/* آخر تحديث */}
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDateDisplay(cust.lastContentDate)}</span>
                      </div>
                    </td>

                    {/* زر الإجراء التفاعلي */}
                    <td className="py-4 px-6 text-center" onClick={(e) => e.stopPropagation()}>
                      <Link
                        to={`/admin/customer-data/${cust.id}`}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#fbd700] hover:bg-[#e5c400] text-slate-950 font-black text-xs rounded-xl shadow-sm transition-all group-hover:shadow-md active:scale-95"
                      >
                        <span>صفحة تفاصيل العميل</span>
                        <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
