import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useSWR from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { UserRole } from '@shared/types';
import { 
  Search, Filter, ShieldAlert, Ban, CheckCircle, Clock, CalendarDays, 
  ChevronRight, ChevronLeft, MoreVertical, ShieldBan, Info, X, MapPin, Phone,
  Users as UsersIcon, UserCheck, Sparkles, RefreshCw, AlertCircle, Layers, Mail, CheckCircle2
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@client/lib/utils';
import { useUi } from '@client/context/UiContext';
import { Portal } from '@client/components/Portal';
import { fetchApi } from '@client/services/api';

const fetcher = (url: string) => fetchApi(url.replace(/^\/api/, ''));

export const Users: React.FC = () => {
  const { toast } = useUi();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // SSE for real-time updates
  useEffect(() => {
    const token = localStorage.getItem('token');
    const evtSource = new EventSource(`/api/admin/sse?token=${token}`);
    evtSource.onmessage = (event) => {
      if (event.data === 'update') {
        mutateUsers();
      }
    };
    return () => evtSource.close();
  }, []);

  const queryObj = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    ...(search && { search }),
    ...(roleFilter && { role: roleFilter }),
    ...(statusFilter && { status: statusFilter }),
  });

  const { data, mutate: mutateUsers, isLoading } = useSWR(`/api/admin/users?${queryObj.toString()}`, fetcher);
  
  const users = data?.data || [];
  const totalPages = data?.totalPages || 1;
  const totalUsers = data?.total || 0;

  const [selectedUser, setSelectedUser] = useState<any>(null); // For details drawer
  const [confirmAction, setConfirmAction] = useState<{ type: 'ROLE' | 'STATUS', userId: string, newValue: string, userName: string } | null>(null);
  
  const handleActionConfirm = async () => {
    if (!confirmAction) return;
    const { type, userId, newValue } = confirmAction;
    try {
      const body = type === 'ROLE' ? { role: newValue } : { accountStatus: newValue };
      await fetchApi(`/admin/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify(body)
      });
      mutateUsers();
    } catch (e: any) {
      toast(e.message || "حدث خطأ أثناء التحديث", "error");
    } finally {
      setConfirmAction(null);
    }
  };

  // Safe client-side local pagination & filtering metrics to show visual context
  const batchStats = React.useMemo(() => {
    const total = users.length;
    const professionals = users.filter((u: any) => u.role === 'SUPER_ADMIN').length;
    const active = users.filter((u: any) => u.accountStatus === 'ACTIVE' || !u.accountStatus).length;
    const restricted = users.filter((u: any) => u.accountStatus === 'SUSPENDED' || u.accountStatus === 'BANNED').length;
    return { total, professionals, active, restricted };
  }, [users]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12" dir="rtl">
       
       {/* Luxury Header Card */}
       <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-200/50 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-emerald-700lue-500/5 rounded-full blur-[70px] pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-14 h-14 bg-gradient-to-tr from-slate-900 to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-lg shadow-slate-950/10 shrink-0">
                <UsersIcon className="w-6 h-6 text-emerald-400" />
             </div>
             <div>
                <div className="flex items-center gap-2">
                   <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">إدارة المستخدمين والصلاحيات</h2>
                   <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-black rounded-lg border border-emerald-200">متصل بالكامل</span>
                </div>
                <p className="text-slate-400 text-xs font-bold mt-1.5">تحديث صلاحيات الحرفيين، موازنة مستويات التسعير الفرعية ومراقبة الضوابط الأمنية</p>
             </div>
          </div>

          <div className="flex items-center gap-2 relative z-10 w-full md:w-auto shrink-0">
             <button 
               onClick={() => mutateUsers()}
               className="p-3.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl transition-all cursor-pointer shadow-sm flex items-center justify-center"
               title="قراءة وتحديث قاعدة البيانات"
             >
                <RefreshCw className="w-4 h-4" />
             </button>
          </div>
       </div>

       {/* Professional Upgrades Banner */}
       <div className="bg-gradient-to-l from-orange-50 to-amber-50/30 rounded-[2rem] border border-orange-100 p-6 md:p-8 relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xs">
          <div className="absolute -top-12 -right-12 w-44 h-44 bg-orange-200/20 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-orange-600 shrink-0 border border-orange-100 shadow-sm">
                <Sparkles className="w-5 h-5 text-orange-600 animate-pulse" />
             </div>
             <div>
                <h3 className="font-black text-md text-orange-950">طلبات ترقية الحسابات المهنية</h3>
                <p className="text-orange-800 font-bold mt-1 text-[11px] leading-relaxed">راجع حسابات المستخدمين والطلاب الجدد وعاين بياناتهم المعتمدة لإدارة صلاحيات الوصول بالمنصة.</p>
             </div>
          </div>
          
          <motion.button 
             whileHover={{ scale: 1.02 }}
             whileTap={{ scale: 0.98 }}
             onClick={() => navigate('/admin/lms/entitlements')} 
             className="w-full md:w-auto shrink-0 bg-gradient-to-tr from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-slate-900 font-black text-xs px-6 py-3.5 rounded-xl transition-all shadow-md shadow-orange-650/10 cursor-pointer relative z-10"
          >
             الذهاب لقائمة الطلبات
          </motion.button>
       </div>

       {/* Stats Grid */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Card 1: Total Users */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">إجمالي الحسابات المسجلة</p>
                <p className="text-2xl font-black text-slate-800">
                    {totalUsers} <span className="text-xs text-slate-400 font-bold">مستفيد</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/60 flex items-center justify-center text-slate-600 shrink-0">
                <UsersIcon className="w-5 h-5 text-slate-700" />
             </div>
          </div>

          {/* Card 2: Tech professionals total in batch */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">الحرفيين المعتمدين بالصفحة</p>
                <p className="text-2xl font-black text-emerald-600">
                    {batchStats.professionals} <span className="text-xs text-emerald-500 font-bold">عضو فني</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <UserCheck className="w-5 h-5" />
             </div>
          </div>

          {/* Card 3: Active accounts in batch */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">حسابات نشطة وصالحة</p>
                <p className="text-2xl font-black text-blue-600">
                    {batchStats.active} <span className="text-xs text-blue-400 font-bold">نشط بالصفحة</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-emerald-700lue-50 border border-blue-100 flex items-center justify-center text-blue-500 shrink-0">
                <CheckCircle className="w-5 h-5" />
             </div>
          </div>

          {/* Card 4: Restricted / Blocked accounts in batch */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">الحظر والإيقاف المؤقت</p>
                <p className="text-2xl font-black text-rose-600">
                    {batchStats.restricted} <span className="text-xs text-rose-500 font-black">حالة مقيدة</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 shrink-0">
                <ShieldBan className="w-5 h-5 text-rose-500" />
             </div>
          </div>
       </div>

       {/* Filters & Search */}
       <div className="bg-white p-6 rounded-3xl border border-slate-200/50 shadow-sm flex flex-col lg:flex-row gap-4 items-stretch justify-between relative overflow-hidden">
          <div className="relative flex-1">
             <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
             <input 
               type="text" 
               placeholder="بحث بالاسم، البريد الإلكتروني أو رقم الهاتف..." 
               className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 placeholder:text-slate-400 transition-all text-right"
               value={search}
               onChange={(e) => { setSearch(e.target.value); setPage(1); }}
             />
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3">
             {/* Role Filter dropdown */}
             <div className="relative sm:w-48">
                <Filter className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                <select 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all cursor-pointer appearance-none text-right"
                  value={roleFilter}
                  onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                >
                  <option value="">جميع الفئات والصفات</option>
                  <option value="CLIENT">عميل (Client)</option>
                  <option value="DESIGNER">مصمم (Designer)</option>
                  <option value="VIDEO_EDITOR">مختص مونتاج (Video Editor)</option>
                  <option value="CONTENT_WRITER">كاتب محتوى (Writer)</option>
                  <option value="ADS_SPECIALIST">مختص إعلانات (Ads)</option>
                  <option value="ADMIN">مسؤول (Admin)</option>
                  <option value="SUPER_ADMIN">مدير النظام</option>
                </select>
             </div>

             {/* Status Filter dropdown */}
             <div className="relative sm:w-48 block">
                <Filter className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                <select 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 py-3.5 outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 font-bold text-xs text-slate-800 transition-all cursor-pointer text-right"
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                >
                  <option value="">حالات الحساب (الكل)</option>
                  <option value="ACTIVE">نشط</option>
                  <option value="SUSPENDED">موقوف</option>
                  <option value="BANNED">محظور</option>
                </select>
             </div>
          </div>
       </div>

       {/* Users Table */}
       <div className="bg-white rounded-[2.5rem] border border-slate-200/50 shadow-[0_12px_30px_rgba(0,0,0,0.01)] overflow-hidden">
          {isLoading ? (
             <div className="py-24 text-center">
                <div className="inline-block w-8 h-8 border-3 border-emerald-200 border-t-emerald-500 rounded-full animate-spin" />
                <p className="text-slate-400 text-xs font-bold mt-4">جاري تحميل سجلات العملاء ومزامنة التراخيص...</p>
             </div>
          ) : (
             <div className="overflow-x-auto min-h-[400px]">
                <table className="w-full min-w-[1000px] text-right table-auto">
                   <thead className="bg-[#f8fafc] text-slate-400 text-[10px] font-black uppercase tracking-widest leading-none border-b border-slate-200/60 sticky top-0 z-10">
                      <tr>
                        <th className="px-6 py-5">العميل والمستفيد</th>
                        <th className="px-6 py-5">الصفة والفئة التسعيرية</th>
                        <th className="px-6 py-5">الحالة والامتياز الأمني</th>
                        <th className="px-6 py-5">الانتساب / الولوج الأخير</th>
                        <th className="px-6 py-5 text-center w-28">الخيارات</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100">
                      {users.map((u: any, idx: number) => (
                        <motion.tr 
                          key={u.id} 
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, delay: Math.min(idx * 0.025, 0.4) }}
                          className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                        >
                          <td className="px-6 py-5" onClick={() => setSelectedUser(u)}>
                             <div className="flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-slate-100 to-slate-50 border border-slate-200 flex items-center justify-center text-slate-700 font-black text-sm shadow-inner shrink-0 group-hover:border-slate-300 transition-colors">
                                   {u.name ? u.name.charAt(0).toUpperCase() : '?'}
                                </div>
                                <div>
                                   <p className="text-xs font-black text-slate-800 leading-tight group-hover:text-emerald-700 transition-colors">{u.name}</p>
                                   <p className="text-[10px] text-slate-400 mt-1 font-mono tracking-wide" dir="ltr">{u.email}</p>
                                </div>
                             </div>
                          </td>

                          {/* Role Control */}
                          <td className="px-6 py-5">
                             <div className="flex flex-col items-start gap-1">
                                {u.role === 'SUPER_ADMIN' ? (
                                   <span className="inline-flex items-center gap-1.5 bg-emerald-700 text-emerald-100 text-[10px] font-black px-2.5 py-1.5 rounded-lg border border-emerald-800">
                                      <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                                      مدير فائق (Super Admin)
                                   </span>
                                ) : (
                                   <select 
                                     className="bg-slate-50 border border-slate-200 hover:bg-slate-100 text-[11px] font-black rounded-lg px-2.5 py-1.5 outline-none cursor-pointer transition-all focus:ring-2 focus:ring-emerald-500/10 text-slate-800"
                                     value={u.role}
                                     onChange={(e) => setConfirmAction({ type: 'ROLE', userId: u.id, newValue: e.target.value, userName: u.name })}
                                   >
                                     <option value={UserRole.CLIENT}>عميل (Client)</option>
                                     <option value={UserRole.DESIGNER}>مصمم (Designer)</option>
                                     <option value={UserRole.VIDEO_EDITOR}>مختص مونتاج (Video Editor)</option>
                                     <option value={UserRole.CONTENT_WRITER}>كاتب محتوى (Writer)</option>
                                     <option value={UserRole.ADS_SPECIALIST}>مختص إعلانات (Ads)</option>
                                     <option value={UserRole.ADMIN}>مسؤول (Admin)</option>
                                     <option value={UserRole.SUPER_ADMIN}>مدير فائق (Super Admin)</option>
                                    </select>
                                )}
                                
                                {!u.isApproved && (
                                  <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-orange-700 bg-orange-50 border border-orange-100 px-2 py-0.5 rounded mt-1 animate-pulse">
                                     بانتظار الاعتماد المالي
                                  </span>
                                )}
                             </div>
                          </td>

                          {/* Status Control */}
                          <td className="px-6 py-5">
                             <div className="flex flex-col items-start gap-1.5">
                                <select 
                                  className={`text-[11px] font-black rounded-lg px-2.5 py-1.5 outline-none cursor-pointer transition-all border ${
                                    u.accountStatus === 'BANNED' ? 'bg-red-50 border-red-200/60 text-red-700 hover:bg-red-100/50' :
                                    u.accountStatus === 'SUSPENDED' ? 'bg-orange-50 border-orange-200/65 text-orange-700 hover:bg-orange-100/50' :
                                    'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100/60'
                                  }`}
                                  value={u.accountStatus || 'ACTIVE'}
                                  onChange={(e) => setConfirmAction({ type: 'STATUS', userId: u.id, newValue: e.target.value, userName: u.name })}
                                >
                                  <option value="ACTIVE">نشط صالح</option>
                                  <option value="SUSPENDED">إيقاف مؤقت</option>
                                  <option value="BANNED">حظر نهائي</option>
                                </select>

                                {u.isEmailVerified ? (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    بريد مؤكد
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                                    <Mail className="w-3 h-3 text-amber-600" />
                                    بريد غير مؤكد
                                  </span>
                                )}
                             </div>
                          </td>

                          {/* Timestamps */}
                          <td className="px-6 py-5 text-[10px] font-bold text-slate-400">
                             <div className="flex items-center gap-2 text-slate-600 mb-1">
                                <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                                <span>انضم: {format(new Date(u.createdAt), 'yyyy/MM/dd')}</span>
                             </div>
                             <div className="flex items-center gap-2 text-slate-400">
                                <Clock className="w-3.5 h-3.5" />
                                <span>دخول: {u.lastLogin ? format(new Date(u.lastLogin), 'yyyy/MM/dd HH:mm') : 'غير متوفر'}</span>
                             </div>
                          </td>

                          {/* Details action */}
                          <td className="px-6 py-5 text-center">
                             <div className="flex justify-center">
                                <button 
                                  onClick={() => setSelectedUser(u)} 
                                  className="w-10 h-10 rounded-xl bg-slate-50 text-slate-500 border border-slate-200 hover:bg-slate-900 hover:text-white hover:border-transparent transition-all flex items-center justify-center cursor-pointer shadow-sm"
                                  title="الملف التدقيقي الشامل"
                                >
                                  <Info className="w-4 h-4" />
                                </button>
                             </div>
                          </td>
                        </motion.tr>
                      ))}
                      {users.length === 0 && (
                        <tr>
                           <td colSpan={5} className="text-center py-24 text-slate-400">
                              <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                              <p className="font-black text-sm text-slate-500">لا يوجد عملاء ومستخدمون يطابقون هذه الفئة</p>
                              <p className="text-xs text-slate-400 font-bold mt-1">يرجى تعديل شروط البحث أو الفلاتر بالأعلى.</p>
                           </td>
                        </tr>
                      )}
                   </tbody>
                </table>
             </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
             <div className="p-5 border-t border-slate-200 bg-[#f8fafc]/50 flex justify-between items-center flex-col sm:flex-row gap-4">
                <span className="font-bold text-xs text-slate-400">
                  عرض الصفحة <strong className="text-slate-800">{page}</strong> من <strong className="text-slate-800">{totalPages}</strong> <span className="mx-1">•</span> إجمالي المفهرسين <strong className="text-slate-800">{totalUsers}</strong> عميل نشط
                </span>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setPage(page - 1)} 
                    disabled={page <= 1} 
                    className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
                  >
                     <ChevronRight className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => setPage(page + 1)} 
                    disabled={page >= totalPages} 
                    className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-slate-600 shadow-sm cursor-pointer"
                  >
                     <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
             </div>
          )}
       </div>

       {/* Elegant Confirmation Modal */}
       <Portal>
         <AnimatePresence>
           {confirmAction && (
             <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 overflow-y-auto">
               <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setConfirmAction(null)} />
               
               <motion.div 
                 initial={{ scale: 0.95, opacity: 0, y: 15 }} 
                 animate={{ scale: 1, opacity: 1, y: 0 }} 
                 exit={{ scale: 0.95, opacity: 0, y: 15 }} 
                 className="bg-white rounded-[2.5rem] p-8 max-w-md w-full relative z-10 shadow-2xl overflow-hidden border border-slate-100"
               >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/5 rounded-full blur-2xl pointer-events-none" />
                  
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-5 border ${confirmAction.type === 'STATUS' && confirmAction.newValue === 'BANNED' ? 'bg-red-50 border-red-150 text-red-600' : 'bg-orange-50 border-orange-100 text-orange-600'}`}>
                     <ShieldAlert className="w-6 h-6 animate-pulse" />
                  </div>
                  
                  <h3 className="text-lg font-black text-slate-800 mb-2">تأكيد الإجراء الحساس</h3>
                  
                  <p className="text-slate-500 text-xs leading-relaxed mb-6 font-bold">
                    هل أنت متأكد من رغبتك في {confirmAction.type === 'ROLE' ? 'تعديل الصلاحيات الفنية لـ' : 'تحديث مستوى الحماية لـ'} العميل <span className="font-extrabold text-slate-800 underline">"{confirmAction.userName}"</span>؟ 
                    هذا التعديل سيغير فئة تسعير الكود والكتالوج في لوحات الحساب فوراً.
                  </p>
                  
                  <div className="flex gap-3">
                    <button 
                      onClick={handleActionConfirm} 
                      className="flex-grow bg-slate-900 hover:bg-emerald-700 text-white py-3.5 rounded-xl text-xs font-black transition-colors cursor-pointer shadow-md"
                    >
                       تأكيد الإجراء وتحديث الكتالوج
                    </button>
                    <button 
                      onClick={() => setConfirmAction(null)} 
                      className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 py-3.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                       إلغاء التعديل
                    </button>
                  </div>
               </motion.div>
             </div>
           )}
         </AnimatePresence>
       </Portal>

       {/* User Details Drawer Slider */}
       <Portal>
         <AnimatePresence>
           {selectedUser && (
             <>
               <motion.div 
                 initial={{ opacity: 0 }} 
                 animate={{ opacity: 1 }} 
                 exit={{ opacity: 0 }} 
                 className="fixed inset-0 bg-slate-900/40 z-[99998] backdrop-blur-md" 
                 onClick={() => setSelectedUser(null)} 
               />
               
               <motion.div 
                 initial={{ x: '-100%' }} 
                 animate={{ x: 0 }} 
                 exit={{ x: '-100%' }} 
                 transition={{ type: 'spring', damping: 25, stiffness: 220 }} 
                 className="fixed top-0 left-0 h-full w-full max-w-md bg-white z-[99999] shadow-2xl border-r border-slate-100 overflow-y-auto"
               >
                 <div className="p-8 relative">
                   {/* Top ambient orb */}
                   <div className="absolute top-0 right-0 w-44 h-44 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
                   
                   <div className="flex justify-between items-center mb-8 relative z-10">
                     <h2 className="text-lg font-black text-slate-800">الملف الشامل للعميل</h2>
                     <button 
                       onClick={() => setSelectedUser(null)} 
                       className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 rounded-xl transition-colors cursor-pointer"
                     >
                       <X className="w-5 h-5" />
                     </button>
                   </div>
                   
                   <div className="flex flex-col items-center mb-8 text-center relative z-10">
                     <div className="w-24 h-24 rounded-[2rem] bg-gradient-to-tr from-emerald-500 to-emerald-600 flex items-center justify-center text-slate-900 font-black text-4xl mb-4 shadow-lg shadow-emerald-500/10 border border-white p-1">
                       <span className="drop-shadow-sm">{selectedUser.name ? selectedUser.name.charAt(0).toUpperCase() : '?'}</span>
                     </div>
                     <h3 className="text-lg font-black text-slate-800">{selectedUser.name}</h3>
                     <p className="text-slate-400 text-xs mt-1.5 font-mono" dir="ltr">{selectedUser.email}</p>
                   </div>

                   <div className="space-y-6 relative z-10">
                      {/* Phone & Location */}
                      <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/50">
                         <h4 className="text-[10px] font-black text-slate-400 mb-4 uppercase tracking-widest">التواصل والعنوان المسجل</h4>
                         <div className="space-y-3.5 text-xs text-slate-700">
                           <div className="flex items-center gap-3">
                              <Phone className="w-4 h-4 text-emerald-600" /> 
                              <span className="font-bold font-sans">{selectedUser.phone || 'رقم هاتف غير مدرج'}</span>
                           </div>
                           <div className="flex items-center gap-3">
                              <MapPin className="w-4 h-4 text-slate-400" /> 
                              <span className="font-bold">{selectedUser.city || 'المدينة غير مسجلة'} - {selectedUser.address || 'تفاصيل العنوان غير مسجلة'}</span>
                           </div>
                         </div>
                      </div>

                      {/* Audit record card */}
                      <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/50">
                         <h4 className="text-[10px] font-black text-slate-400 mb-4 uppercase tracking-widest">سجل التدقيق الإلكتروني</h4>
                         <div className="space-y-3.5 text-xs">
                           <div className="flex justify-between border-b border-slate-200 pb-2.5">
                              <span className="text-slate-500 font-bold">تاريخ الانضمام للنظام</span>
                              <span className="font-black text-slate-800 font-sans">{format(new Date(selectedUser.createdAt), 'yyyy/MM/dd')}</span>
                           </div>
                           <div className="flex justify-between border-b border-slate-200 pb-2.5">
                              <span className="text-slate-500 font-bold">توقيت الولوج الأخير</span>
                              <span className="font-black text-slate-800 font-sans">{selectedUser.lastLogin ? format(new Date(selectedUser.lastLogin), 'yyyy/MM/dd HH:mm') : 'غير متوفر'}</span>
                           </div>
                           <div className="flex justify-between pb-1 inline-flex w-full items-center">
                              <span className="text-slate-500 font-bold">الحالة الأمنية للاعتماد</span>
                              <span className={cn(
                                "font-black text-[10px] px-2.5 py-1 rounded-lg border",
                                selectedUser.isApproved ? "bg-emerald-50 text-emerald-800 border-emerald-200/50" : "bg-orange-50 text-orange-850 border-orange-100"
                              )}>
                                {selectedUser.isApproved ? 'حساب معتمد وصالح' : 'قيد المراجعة والمعاينة'}
                              </span>
                           </div>
                         </div>
                      </div>
                   </div>
                 </div>
               </motion.div>
             </>
           )}
         </AnimatePresence>
       </Portal>
    </div>
  );
};
