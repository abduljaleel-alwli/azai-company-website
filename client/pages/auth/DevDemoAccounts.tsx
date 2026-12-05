import React from 'react';
import { ShieldCheck } from 'lucide-react';

export type DevPortalTarget =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'DESIGNER'
  | 'VIDEO_EDITOR'
  | 'CONTENT_WRITER'
  | 'ADS_SPECIALIST'
  | 'CLIENT';

interface DevAccountOption {
  role: DevPortalTarget;
  portalSelect: 'ADMIN' | 'DESIGNER' | 'VIDEO_EDITOR' | 'CONTENT_WRITER' | 'ADS_SPECIALIST' | 'CLIENT';
  titleAr: string;
  roleCode: string;
  email: string;
  password: string;
  accentClass: string;
}

const DEV_DEMO_OPTIONS: DevAccountOption[] = [
  {
    role: 'SUPER_ADMIN',
    portalSelect: 'ADMIN',
    titleAr: 'المدير العام',
    roleCode: 'SUPER_ADMIN',
    email: 'admin@azai.com',
    password: 'Password123!',
    accentClass: 'border-amber-500/40 text-amber-300 hover:bg-amber-950/30',
  },
  {
    role: 'ADMIN',
    portalSelect: 'ADMIN',
    titleAr: 'مدير النظام',
    roleCode: 'ADMIN',
    email: 'manager@azai.com',
    password: 'Password123!',
    accentClass: 'border-yellow-500/40 text-yellow-300 hover:bg-yellow-950/30',
  },
  {
    role: 'DESIGNER',
    portalSelect: 'DESIGNER',
    titleAr: 'مصمم جرافيك',
    roleCode: 'DESIGNER',
    email: 'designer@azai.com',
    password: 'Password123!',
    accentClass: 'border-purple-500/40 text-purple-300 hover:bg-purple-950/30',
  },
  {
    role: 'VIDEO_EDITOR',
    portalSelect: 'VIDEO_EDITOR',
    titleAr: 'مختص المونتاج',
    roleCode: 'VIDEO_EDITOR',
    email: 'editor@azai.com',
    password: 'Password123!',
    accentClass: 'border-rose-500/40 text-rose-300 hover:bg-rose-950/30',
  },
  {
    role: 'CONTENT_WRITER',
    portalSelect: 'CONTENT_WRITER',
    titleAr: 'كاتب المحتوى',
    roleCode: 'CONTENT_WRITER',
    email: 'writer@azai.com',
    password: 'Password123!',
    accentClass: 'border-sky-500/40 text-sky-300 hover:bg-sky-950/30',
  },
  {
    role: 'ADS_SPECIALIST',
    portalSelect: 'ADS_SPECIALIST',
    titleAr: 'مختص الإعلانات',
    roleCode: 'ADS_SPECIALIST',
    email: 'ads@azai.com',
    password: 'Password123!',
    accentClass: 'border-fuchsia-500/40 text-fuchsia-300 hover:bg-fuchsia-950/30',
  },
  {
    role: 'CLIENT',
    portalSelect: 'CLIENT',
    titleAr: 'العميل / الطالب',
    roleCode: 'CLIENT',
    email: 'client@azai.com',
    password: 'Password123!',
    accentClass: 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/30',
  },
];

interface DevDemoAccountsProps {
  onFillCredentials: (
    portal: 'ADMIN' | 'DESIGNER' | 'VIDEO_EDITOR' | 'CONTENT_WRITER' | 'ADS_SPECIALIST' | 'CLIENT',
    email: string,
    password: string
  ) => void;
}

const DevDemoAccounts: React.FC<DevDemoAccountsProps> = ({ onFillCredentials }) => {
  return (
    <div
      className="mt-5 p-4 bg-[#141414] border border-dashed border-[#fbd700]/40 rounded-2xl"
      data-testid="dev-demo-accounts"
    >
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <span className="text-[11px] font-black text-[#fbd700] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>حسابات تجريبية — وضع التطوير فقط (Dev Only)</span>
        </span>
        <span className="text-[10px] text-slate-400">
          تعبئة الحقول فقط — التحقق يتم عبر المصادقة الحقيقية
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {DEV_DEMO_OPTIONS.map((account) => (
          <button
            key={account.email}
            type="button"
            onClick={() => onFillCredentials(account.portalSelect, account.email, account.password)}
            className={`p-2.5 bg-[#1a1a1a] border rounded-xl text-right transition cursor-pointer ${account.accentClass}`}
          >
            <span className="text-[11px] font-black block leading-tight">{account.titleAr}</span>
            <span className="text-[9px] text-slate-400 font-mono block mt-0.5 dir-ltr truncate">
              {account.email}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default DevDemoAccounts;
