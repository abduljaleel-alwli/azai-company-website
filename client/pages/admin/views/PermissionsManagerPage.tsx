import React, { useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { 
  KeyRound, ShieldCheck, UserCheck, Plus, Search, Filter, 
  Users, Edit3, CheckCircle2, Lock, Ban, AlertCircle, RefreshCw,
  FolderKanban, Check, X, ShieldAlert, Sparkles, UserPlus, Clock
} from 'lucide-react';
import { useUi } from '@client/context/UiContext';
import { useAuth } from '@client/context/AuthContext';
import { UserRole } from '@shared/types';
import { cn } from '@client/lib/utils';
import { SeoHead } from '@client/components/SeoHead';
import { fetchApi } from '@client/services/api';

const fetcher = (url: string) => fetchApi(url.replace(/^\/api/, ''));

const ROLES_INFO: Record<string, { title: string; badge: string; desc: string; color: string; icon: string }> = {
  SUPER_ADMIN: {
    title: 'المدير الفائق (Super Admin)',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    desc: 'تحكم كامل وشامل في كافة خصائص ومسارات المنصة والمتجر والأنظمة.',
    color: 'emerald',
    icon: '👑',
  },
  ADMIN: {
    title: 'مدير النظام (Admin)',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
    desc: 'إدارة متقدمة للطلبات، المبيعات، المنتجات، وإسناد الجداول والعملاء.',
    color: 'amber',
    icon: '⭐',
  },
  DESIGNER: {
    title: 'المصمم المعتمد (Designer)',
    badge: 'bg-purple-100 text-purple-800 border-purple-300',
    desc: 'إدارة تصاميم المنشورات والملفات البصرية للعملاء المسندين إليه فقط.',
    color: 'purple',
    icon: '🎨',
  },
  VIDEO_EDITOR: {
    title: 'مختص المونتاج والريلز (Video Editor)',
    badge: 'bg-rose-100 text-rose-800 border-rose-300',
    desc: 'إنتاج ومونتاج مقاطع الريلز والفيديوهات للعملاء المسندين إليه فقط.',
    color: 'rose',
    icon: '🎬',
  },
  CONTENT_WRITER: {
    title: 'كاتب المحتوى والتسويق (Content Writer)',
    badge: 'bg-sky-100 text-sky-800 border-sky-300',
    desc: 'صياغة الكابشن والنصوص التسويقية للعملاء المسندين مع رؤية الجداول.',
    color: 'sky',
    icon: '✍️',
  },
  ADS_SPECIALIST: {
    title: 'مختص الإعلانات الممولة (Ads Specialist)',
    badge: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300',
    desc: 'الاطلاع على جداول وحملات الإعلانات فقط مع حجب التصاميم والمونتاج.',
    color: 'fuchsia',
    icon: '📢',
  },
  CLIENT: {
    title: 'العميل (Client)',
    badge: 'bg-slate-100 text-slate-800 border-slate-300',
    desc: 'بوابة العميل للاطلاع على جدول النشر المعتمد، تفاصيل الباقة، والوقت المتبقي.',
    color: 'slate',
    icon: '👤',
  },
};

export const PermissionsManagerPage: React.FC = () => {
  const { toast } = useUi();
  const { user: currentUser } = useAuth();
  const { mutate: globalMutate } = useSWRConfig();
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');

  // Modals State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedUserForAssignment, setSelectedUserForAssignment] = useState<any | null>(null);

  // New User Form State
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'DESIGNER',
    phone: '',
    city: '',
    assignedClientIds: [] as string[],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Assigned Clients State for Modal
  const [assignedClientIds, setAssignedClientIds] = useState<string[]>([]);
  const [isSavingAssignments, setIsSavingAssignments] = useState(false);

  // Fetch users & managed clients (scoped by currentUser ID)
  const { data: usersData, mutate: mutateUsers, isLoading: isUsersLoading } = useSWR(
    currentUser?.id
      ? `/api/admin/users?limit=100${roleFilter !== 'ALL' ? `&role=${roleFilter}` : ''}${search ? `&search=${encodeURIComponent(search)}` : ''}`
      : null,
    fetcher,
    { revalidateIfStale: true, revalidateOnMount: true }
  );

  const { data: clientsData, mutate: mutateClients } = useSWR(
    currentUser?.id ? '/api/admin/customers' : null,
    fetcher,
    { revalidateIfStale: true, revalidateOnMount: true }
  );

  const users: any[] = usersData?.data || [];
  const allClients: any[] = clientsData?.customers || [];

  // Open Assignment Modal
  const handleOpenAssignmentModal = async (targetUser: any) => {
    setSelectedUserForAssignment(targetUser);
    try {
      const json = await fetchApi(`/admin/users/${targetUser.id}/assigned-clients`);
      const clientIds = (json?.clients || []).map((c: any) => c.id);
      setAssignedClientIds(clientIds);
    } catch {
      setAssignedClientIds([]);
    }
  };

  // Save Client Assignments
  const handleSaveAssignments = async () => {
    if (!selectedUserForAssignment) return;
    try {
      setIsSavingAssignments(true);
      await fetchApi(`/admin/users/${selectedUserForAssignment.id}/assigned-clients`, {
        method: 'PUT',
        body: JSON.stringify({ clientIds: assignedClientIds }),
      });

      toast(`تم ربط ${assignedClientIds.length} عميل بالموظف ${selectedUserForAssignment.name} بنجاح`, 'success');
      setSelectedUserForAssignment(null);
      await Promise.all([
        mutateClients(),
        mutateUsers(),
        globalMutate(
          (key) => {
            if (typeof key === 'string') return key.includes('/admin/customer');
            if (Array.isArray(key) && typeof key[0] === 'string') return key[0].includes('/admin/customer');
            return false;
          },
          undefined,
          { revalidate: true }
        ),
      ]);
    } catch (err: any) {
      toast(err.message || 'حدث خطأ أثناء حفظ التعيينات', 'error');
    } finally {
      setIsSavingAssignments(false);
    }
  };

  // Handle Create User Submit
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      await fetchApi('/admin/users', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });

      toast(`تم إنشاء حساب ${createForm.name} بنجاح بصلاحية ${ROLES_INFO[createForm.role]?.title || createForm.role}`, 'success');
      setIsCreateModalOpen(false);
      setCreateForm({
        name: '',
        email: '',
        password: '',
        role: 'DESIGNER',
        phone: '',
        city: '',
        assignedClientIds: [],
      });
      mutateUsers();
      mutateClients();
    } catch (err: any) {
      toast(err.message || 'خطأ أثناء إنشاء الحساب', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle User Status (Active / Suspended)
  const handleToggleStatus = async (user: any) => {
    const newStatus = user.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await fetchApi(`/admin/users/${user.id}/role`, {
        method: 'PUT',
        body: JSON.stringify({ accountStatus: newStatus }),
      });

      toast(`تم ${newStatus === 'ACTIVE' ? 'تفعيل' : 'تعطيل'} حساب ${user.name} بنجاح`, 'success');
      mutateUsers();
    } catch (err: any) {
      toast(err.message || 'حدث خطأ أثناء تعديل الحالة', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-16" dir="rtl">
      <SeoHead title="إدارة الصلاحيات واللوحات المستقلة (RBAC) - AZAI" robots="noindex, nofollow" />

      {/* ========================================================
          HERO BANNER
          ======================================================== */}
      <div className="bg-gradient-to-l from-slate-950 via-slate-900 to-slate-950 text-white p-7 md:p-9 rounded-[2.5rem] border border-amber-500/30 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-amber-500/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-12 w-[300px] h-[300px] bg-sky-500/10 rounded-full blur-[90px] pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border-2 border-amber-400/40 text-amber-300 flex items-center justify-center shadow-lg shadow-amber-950/50">
              <KeyRound className="w-8 h-8 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                <span className="px-3 py-1 bg-amber-500/25 border border-amber-400/40 text-amber-300 text-xs font-black rounded-full shadow-xs">
                  🛡️ مركز إدارة الصلاحيات واللوحات المستقلة (RBAC)
                </span>
                <span className="px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  عزل أمني تام
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                إدارة الحسابات، الصلاحيات، وإسناد العملاء
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm font-medium mt-1 max-w-2xl leading-relaxed">
                إنشاء، تفعيل، وتعطيل حسابات الموظفين والعملاء، وتخصيص قوائم العملاء لكل موظف لضمان عدم رؤية الموظف إلا لعملائه المسندين فقط.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <button
              onClick={() => { mutateUsers(); mutateClients(); }}
              className="p-3 bg-white/10 hover:bg-white/15 text-white rounded-xl border border-white/10 transition cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={cn("w-4 h-4", isUsersLoading && "animate-spin")} />
            </button>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex-1 md:flex-initial px-5 py-3 bg-[#fbd700] hover:bg-[#e5c400] text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition active:scale-95 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>إنشاء حساب موظف / عميل جديد</span>
            </button>
          </div>
        </div>

        {/* Security Summary Cards */}
        <div className="mt-6 pt-5 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-white/5 rounded-xl border border-white/10">
            <span className="text-slate-400 block text-[11px]">قاعدة عزل الجداول</span>
            <span className="font-bold text-amber-300 flex items-center gap-1 mt-0.5">
              <Lock className="w-3.5 h-3.5" /> عرض فقط لغير المدير
            </span>
          </div>
          <div className="p-3 bg-white/5 rounded-xl border border-white/10">
            <span className="text-slate-400 block text-[11px]">تعدد الموظفين</span>
            <span className="font-bold text-emerald-300 flex items-center gap-1 mt-0.5">
              <Users className="w-3.5 h-3.5" /> ربط مخصص بالعميل
            </span>
          </div>
          <div className="p-3 bg-white/5 rounded-xl border border-white/10">
            <span className="text-slate-400 block text-[11px]">لوحة الإعلانات</span>
            <span className="font-bold text-fuchsia-300 flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5" /> حجب التصاميم والمونتاج
            </span>
          </div>
          <div className="p-3 bg-white/5 rounded-xl border border-white/10">
            <span className="text-slate-400 block text-[11px]">لوحة العميل</span>
            <span className="font-bold text-sky-300 flex items-center gap-1 mt-0.5">
              <Clock className="w-3.5 h-3.5" /> مدة الباقة والمتبقي
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================
          ROLE DEFINITION TILES (PORTAL TILES)
          ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(ROLES_INFO).map(([key, info]) => (
          <div
            key={key}
            className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs hover:border-amber-400 transition space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">{info.icon}</span>
              <span className={cn("px-2.5 py-0.5 rounded-full text-xs font-bold border", info.badge)}>
                {key}
              </span>
            </div>
            <h3 className="font-black text-slate-900 text-sm">{info.title}</h3>
            <p className="text-slate-500 text-xs leading-relaxed">{info.desc}</p>
          </div>
        ))}
      </div>

      {/* ========================================================
          USER ACCOUNTS DIRECTORY & SCOPE ASSIGNMENT TABLE
          ======================================================== */}
      <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-xs p-6 space-y-6">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-[#fbd700] flex items-center justify-center font-black">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">سجل المستخدمين وتعيين الصلاحيات</h2>
              <p className="text-xs text-slate-500">إدارة حسابات الفريق وربط كل موظف بقائمة عملائه المخصصين</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder="بحث بالاسم أو البريد..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9 pl-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold w-48 sm:w-60 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <option value="ALL">كافة الأدوار والصلاحيات</option>
              <option value="DESIGNER">مصمم (DESIGNER)</option>
              <option value="VIDEO_EDITOR">مختص مونتاج (VIDEO_EDITOR)</option>
              <option value="CONTENT_WRITER">كاتب محتوى (CONTENT_WRITER)</option>
              <option value="ADS_SPECIALIST">مختص إعلانات (ADS_SPECIALIST)</option>
              <option value="CLIENT">عميل (CLIENT)</option>
              <option value="ADMIN">مدير (ADMIN)</option>
            </select>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-bold">
                <th className="py-3 px-3">المستخدم</th>
                <th className="py-3 px-3">الدور / اللوحة المخصصة</th>
                <th className="py-3 px-3">الحالة التشغيلية</th>
                <th className="py-3 px-3">العملاء المخصصين</th>
                <th className="py-3 px-3 text-center">إجراءات المدير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const roleMeta = ROLES_INFO[u.role] || ROLES_INFO.CLIENT;
                const isSelf = currentUser?.id === u.id;

                // Find assigned clients for this user (FK ID OR trimmed case-insensitive name/email)
                const norm = (val?: string | null) => (val || '').trim().toLowerCase();
                const assigned = allClients.filter((c) => {
                  const uName = norm(u.name);
                  const uEmail = norm(u.email);
                  if (u.role === 'DESIGNER') return (c.designerId && c.designerId === u.id) || (uName && norm(c.designer) === uName) || (uEmail && norm(c.designer) === uEmail);
                  if (u.role === 'VIDEO_EDITOR') return (c.videoEditorId && c.videoEditorId === u.id) || (uName && norm(c.videoEditor) === uName) || (uEmail && norm(c.videoEditor) === uEmail);
                  if (u.role === 'CONTENT_WRITER') return (c.contentWriterId && c.contentWriterId === u.id) || (uName && norm(c.contentWriter) === uName) || (uEmail && norm(c.contentWriter) === uEmail);
                  if (u.role === 'ADS_SPECIALIST') return (c.adsSpecialistId && c.adsSpecialistId === u.id) || (uName && norm(c.adsSpecialist) === uName) || (uEmail && norm(c.adsSpecialist) === uEmail);
                  if (u.role === 'CLIENT') return c.clientUserId === u.id || (uEmail && norm(c.clientEmail) === uEmail) || (u.phone && norm(c.phone) === norm(u.phone));
                  return false;
                });

                return (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-3">
                      <div className="font-black text-slate-900 text-sm">{u.name}</div>
                      <div className="text-slate-400 text-[11px] font-mono">{u.email}</div>
                    </td>

                    <td className="py-3.5 px-3">
                      <span className={cn("px-2.5 py-1 rounded-full text-xs font-bold border inline-flex items-center gap-1", roleMeta.badge)}>
                        <span>{roleMeta.icon}</span>
                        <span>{roleMeta.title}</span>
                      </span>
                    </td>

                    <td className="py-3.5 px-3">
                      {u.accountStatus === 'ACTIVE' || !u.accountStatus ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> نشط ومفعل
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                          <Ban className="w-3 h-3" /> معطل / محظور
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md text-xs">
                          {assigned.length} عميل
                        </span>
                        <button
                          onClick={() => handleOpenAssignmentModal(u)}
                          className="text-[11px] font-bold text-amber-700 hover:text-amber-900 hover:underline cursor-pointer"
                        >
                          تخصيص العملاء
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleOpenAssignmentModal(u)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1"
                          title="ربط العملاء المخصصين"
                        >
                          <FolderKanban className="w-3.5 h-3.5 text-amber-600" />
                          <span>إسناد</span>
                        </button>

                        {!isSelf && (
                          <button
                            onClick={() => handleToggleStatus(u)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1",
                              u.accountStatus === 'ACTIVE' || !u.accountStatus
                                ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                                : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
                            )}
                          >
                            {u.accountStatus === 'ACTIVE' || !u.accountStatus ? (
                              <>
                                <Ban className="w-3.5 h-3.5" />
                                <span>تعطيل</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>تفعيل</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    لا يوجد مستخدمين مطابقين لمعايير البحث
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================
          MODAL 1: CREATE USER / EMPLOYEE / CLIENT
          ======================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">إنشاء حساب جديد وتعيين الصلاحيات</h3>
                  <p className="text-xs text-slate-500">خاص بلوحة الإدارة فقط</p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحمد المصمم"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني (اسم الدخول) *</label>
                <input
                  type="email"
                  required
                  placeholder="user@azai.com"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الدور والصلاحية (اللوحة المخصصة) *</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="DESIGNER">🎨 المصمم المعتمد (لوحة التصاميم فقط)</option>
                  <option value="VIDEO_EDITOR">🎬 مختص المونتاج والريلز (لوحة الفيديوهات فقط)</option>
                  <option value="CONTENT_WRITER">✍️ كاتب المحتوى والتسويق (لوحة النصوص والكابشن)</option>
                  <option value="ADS_SPECIALIST">📢 مختص الإعلانات الممولة (لوحة الإعلانات فقط)</option>
                  <option value="CLIENT">👤 عميل (بوابة العميل وجدول النشر الخاص به)</option>
                  <option value="ADMIN">⭐ مدير نظام (Admin)</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  {ROLES_INFO[createForm.role]?.desc}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف (اختياري)</label>
                  <input
                    type="text"
                    placeholder="059xxxxxxx"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المدينة (اختياري)</label>
                  <input
                    type="text"
                    placeholder="غزة / رام الله"
                    value={createForm.city}
                    onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-slate-950 text-xs font-black rounded-xl shadow-md transition active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? 'جاري الإنشاء...' : 'حفظ وتفعيل الحساب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2: ASSIGN CLIENTS TO STAFF/CLIENT
          ======================================================== */}
      {selectedUserForAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-black">
                  <FolderKanban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    إسناد العملاء المخصصين لـ: {selectedUserForAssignment.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    الصلاحية: {ROLES_INFO[selectedUserForAssignment.role]?.title || selectedUserForAssignment.role}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUserForAssignment(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200/80 text-xs text-amber-800 leading-relaxed">
              <strong>قاعدة تقييد النطاق (RBAC Scope):</strong> لن يتمكن هذا الموظف من رؤية أو التعامل إلا مع العملاء المحددين أدناه. ستحجب عنه بيانات أي عميل آخر تماماً.
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">حدد العملاء المسندين ({assignedClientIds.length} محدد):</label>
              <div className="max-h-60 overflow-y-auto space-y-2 border border-slate-200 rounded-2xl p-3 bg-slate-50">
                {allClients.map((client) => {
                  const isChecked = assignedClientIds.includes(client.id);
                  return (
                    <label
                      key={client.id}
                      className={cn(
                        "flex items-center justify-between p-3 rounded-xl border transition cursor-pointer text-xs",
                        isChecked
                          ? "bg-white border-amber-400 shadow-2xs font-bold text-slate-900"
                          : "bg-white/60 border-slate-200 text-slate-600 hover:bg-white"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAssignedClientIds([...assignedClientIds, client.id]);
                            } else {
                              setAssignedClientIds(assignedClientIds.filter((id) => id !== client.id));
                            }
                          }}
                          className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400"
                        />
                        <div>
                          <div className="font-black text-slate-900">{client.name}</div>
                          <div className="text-[11px] text-slate-400">{client.service} - {client.phone}</div>
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold">
                        {client.status}
                      </span>
                    </label>
                  );
                })}

                {allClients.length === 0 && (
                  <div className="py-6 text-center text-slate-400 text-xs">
                    لا يوجد عملاء مسجلين حالياً في المنصة
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedUserForAssignment(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveAssignments}
                disabled={isSavingAssignments}
                className="px-6 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-slate-950 text-xs font-black rounded-xl shadow-md transition active:scale-95 disabled:opacity-50"
              >
                {isSavingAssignments ? 'جاري الحفظ...' : 'حفظ التعيينات وتحديث الصلاحيات'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
