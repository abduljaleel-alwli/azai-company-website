import React, { useMemo, useState } from 'react';
import { 
  User, 
  Mail, 
  MapPin, 
  FileText, 
  Globe, 
  Check, 
  GraduationCap, 
  Truck, 
  Edit3, 
  ChevronDown,
  CheckCircle2,
  Sparkles,
  Lock
} from 'lucide-react';
import { PhoneInput } from '@client/components/PhoneInput';
import { cn } from '@client/lib/utils';
import validator from 'validator';

export interface CustomerInformationFormProps {
  user: any;
  formData: {
    fullName: string;
    email: string;
    phone: string;
    country?: string;
    city: string;
    address: string;
    notes: string;
  };
  onChange: (field: string, value: string) => void;
  errors: Record<string, string>;
  isPhysicalOrder: boolean;
  activeSection?: 'contact' | 'shipping' | 'payment';
  onSectionChange?: (section: 'contact' | 'shipping' | 'payment') => void;
}

const COUNTRIES = [
  { code: 'PS', name: 'فلسطين', flag: '🇵🇸', dial: 'ps', cityPlaceholder: 'مثال: القدس، رام الله، غزة، نابلس...' },
  { code: 'JO', name: 'الأردن', flag: '🇯🇴', dial: 'jo', cityPlaceholder: 'مثال: عمّان، إربد، الزرقاء...' },
  { code: 'EG', name: 'مصر', flag: '🇪🇬', dial: 'eg', cityPlaceholder: 'مثال: القاهرة، الإسكندرية...' },
  { code: 'SA', name: 'المملكة العربية السعودية', flag: '🇸🇦', dial: 'sa', cityPlaceholder: 'مثال: الرياض، جدة، الدمام...' },
  { code: 'AE', name: 'الإمارات العربية المتحدة', flag: '🇦🇪', dial: 'ae', cityPlaceholder: 'مثال: دبي، أبوظبي، الشارقة...' },
  { code: 'KW', name: 'الكويت', flag: '🇰🇼', dial: 'kw', cityPlaceholder: 'مثال: مدينة الكويت، حولي...' },
  { code: 'QA', name: 'قطر', flag: '🇶🇦', dial: 'qa', cityPlaceholder: 'مثال: الدوحة، الريان...' },
  { code: 'BH', name: 'البحرين', flag: '🇧🇭', dial: 'bh', cityPlaceholder: 'مثال: المنامة، المحرق...' },
  { code: 'OM', name: 'سلطنة عُمان', flag: '🇴🇲', dial: 'om', cityPlaceholder: 'مثال: مسقط، صلالة...' },
  { code: 'OTHER', name: 'دولة أخرى', flag: '🌍', dial: 'ps', cityPlaceholder: 'أدخل اسم مدينتك ومحافظتك...' },
];

export const CustomerInformationForm: React.FC<CustomerInformationFormProps> = ({
  user,
  formData,
  onChange,
  errors,
  isPhysicalOrder,
}) => {
  // If user is logged in, contact info is closed by default. User can toggle editing if needed.
  const [isEditingContact, setIsEditingContact] = useState<boolean>(false);

  const currentCountryCode = formData.country || 'PS';
  const selectedCountryObj = useMemo(
    () => COUNTRIES.find(c => c.code === currentCountryCode) || COUNTRIES[0],
    [currentCountryCode]
  );

  const isEmailValid = useMemo(() => {
    return validator.isEmail(formData.email.trim());
  }, [formData.email]);

  const isNameValid = useMemo(() => {
    return formData.fullName.trim().length >= 2;
  }, [formData.fullName]);

  const isCityValid = useMemo(() => {
    return formData.city.trim().length >= 2;
  }, [formData.city]);

  const isAddressValid = useMemo(() => {
    return formData.address.trim().length >= 4;
  }, [formData.address]);

  return (
    <div className="space-y-4" dir="rtl">
      {/* ========================================================================= */}
      {/* 1. CONTACT INFORMATION (معلومات الاتصال والحساب) */}
      {/* ========================================================================= */}
      <section className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
        {/* If user is logged in and not editing: Sleek closed/collapsed verified badge */}
        {user && !isEditingContact ? (
          <div className="p-4 sm:p-5 flex items-center justify-between gap-3 bg-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center font-bold text-sm shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                    {user.name || formData.fullName || 'العميل'}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                    <span>حساب مسجل ومؤكد</span>
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                  {user.email || formData.email} {formData.phone ? `• ${formData.phone}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsEditingContact(true)}
              className="text-xs font-bold text-slate-600 hover:text-slate-950 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>تعديل</span>
            </button>
          </div>
        ) : (
          /* Guest or Logged-in in Edit Mode */
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  1
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {user ? 'تعديل بيانات الحساب والتواصل' : 'بيانات التواصل والحساب'}
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {isPhysicalOrder ? 'لتنسيق توصيل الشحنة وتتبع الطلب' : 'لتفعيل محتوى الدورات وإرسال بيانات الوصول'}
                  </p>
                </div>
              </div>

              {user && isEditingContact && (
                <button
                  type="button"
                  onClick={() => setIsEditingContact(false)}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  الاسم الكامل <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    value={formData.fullName}
                    onChange={(e) => onChange('fullName', e.target.value)}
                    placeholder="مثال: أحمد عبد الله"
                    className={cn(
                      "w-full h-11 px-3.5 text-xs rounded-xl border bg-white focus:outline-hidden transition-all font-medium pr-9 pl-9",
                      errors.fullName
                        ? "border-rose-300 bg-rose-50/20 focus:ring-2 focus:ring-rose-200 text-rose-900"
                        : isNameValid
                        ? "border-emerald-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 text-slate-900"
                        : "border-slate-200 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 text-slate-900"
                    )}
                  />
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
                  {isNameValid && !errors.fullName && (
                    <Check className="w-4 h-4 text-emerald-600 absolute left-3 top-3.5" />
                  )}
                </div>
                {errors.fullName && (
                  <p className="text-[11px] font-medium text-rose-600 mt-1">{errors.fullName}</p>
                )}
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  البريد الإلكتروني <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={(e) => onChange('email', e.target.value)}
                    placeholder="name@example.com"
                    className={cn(
                      "w-full h-11 px-3.5 text-xs rounded-xl border bg-white focus:outline-hidden transition-all font-medium pr-9 pl-9",
                      errors.email
                        ? "border-rose-300 bg-rose-50/20 focus:ring-2 focus:ring-rose-200 text-rose-900"
                        : isEmailValid
                        ? "border-emerald-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 text-slate-900"
                        : "border-slate-200 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 text-slate-900"
                    )}
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
                  {isEmailValid && !errors.email && (
                    <Check className="w-4 h-4 text-emerald-600 absolute left-3 top-3.5" />
                  )}
                </div>
                {errors.email && (
                  <p className="text-[11px] font-medium text-rose-600 mt-1">{errors.email}</p>
                )}
              </div>

              {/* Phone Input */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    رقم الهاتف {isPhysicalOrder ? <span className="text-rose-500">*</span> : <span className="text-slate-400 font-normal">(اختياري لإشعارات واتساب)</span>}
                  </label>
                </div>
                <PhoneInput
                  country={selectedCountryObj.dial}
                  value={formData.phone}
                  onChange={(val) => onChange('phone', val)}
                  error={Boolean(errors.phone)}
                  placeholder="0599000000"
                />
                {errors.phone && (
                  <p className="text-[11px] font-medium text-rose-600 mt-1">{errors.phone}</p>
                )}
              </div>
            </div>

            {user && isEditingContact && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsEditingContact(false)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  حفظ وتأكيد البيانات
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ========================================================================= */}
      {/* 2. SHIPPING & DELIVERY / DIGITAL ACCESS BANNER */}
      {/* ========================================================================= */}
      {!isPhysicalOrder ? (
        /* Digital Only Order: Clean, reassuring notice - NO shipping fields requested! */
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 sm:p-5 flex items-start gap-3.5 text-slate-800">
          <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 text-amber-900 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-amber-950">
                طلب رقمي فوري (لا يتطلب عنوان شحن)
              </h3>
              <span className="text-[10px] font-bold text-amber-800 bg-amber-200/60 px-2 py-0.5 rounded-full">
                تفعيل مباشر
              </span>
            </div>
            <p className="text-xs text-amber-900/80 font-medium leading-relaxed">
              جميع محتويات هذا الطلب عبارة عن دورات تدريبية رقمية. يتم إتاحة المحتوى فوراً في لوحة تحكم حسابك والبريد الإلكتروني بمجرد إتمام الدفع.
            </p>
          </div>
        </div>
      ) : (
        /* Physical Order: Clean shipping address inputs WITHOUT any quick city selection chips */
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                2
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  عنوان الشحن والتوصيل
                </h2>
                <p className="text-[11px] text-slate-500 font-medium">
                  لتوصيل الشحنة مباشرة إلى باب منزلك أو مقر عملك
                </p>
              </div>
            </div>

            <span className="text-[10px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md flex items-center gap-1">
              <Truck className="w-3 h-3 text-slate-600" />
              <span>شحن قياسي</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            {/* Country / Region */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                الدولة / المنطقة <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={currentCountryCode}
                  onChange={(e) => onChange('country', e.target.value)}
                  className="w-full h-11 px-3.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all font-semibold pr-9 pl-8 appearance-none cursor-pointer text-slate-900"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
                <Globe className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
                <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
              </div>
            </div>

            {/* City (Clean Text Input - NO QUICK CHIPS) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                المدينة <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="city"
                  autoComplete="address-level2"
                  value={formData.city}
                  onChange={(e) => onChange('city', e.target.value)}
                  placeholder={selectedCountryObj.cityPlaceholder}
                  className={cn(
                    "w-full h-11 px-3.5 text-xs rounded-xl border bg-white focus:outline-hidden transition-all font-medium pr-9 pl-9",
                    errors.city
                      ? "border-rose-300 bg-rose-50/20 focus:ring-2 focus:ring-rose-200 text-rose-900"
                      : isCityValid
                      ? "border-emerald-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 text-slate-900"
                      : "border-slate-200 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 text-slate-900"
                  )}
                />
                <MapPin className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
                {isCityValid && !errors.city && (
                  <Check className="w-4 h-4 text-emerald-600 absolute left-3 top-3.5" />
                )}
              </div>
              {errors.city && (
                <p className="text-[11px] font-medium text-rose-600 mt-1">{errors.city}</p>
              )}
            </div>

            {/* Street Address */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                العنوان التفصيلي <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="address"
                  autoComplete="street-address"
                  value={formData.address}
                  onChange={(e) => onChange('address', e.target.value)}
                  placeholder="الحي، اسم الشارع، رقم البناية، أو أقرب معلم..."
                  className={cn(
                    "w-full h-11 px-3.5 text-xs rounded-xl border bg-white focus:outline-hidden transition-all font-medium pr-9 pl-9",
                    errors.address
                      ? "border-rose-300 bg-rose-50/20 focus:ring-2 focus:ring-rose-200 text-rose-900"
                      : isAddressValid
                      ? "border-emerald-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 text-slate-900"
                      : "border-slate-200 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 text-slate-900"
                  )}
                />
                <MapPin className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" />
                {isAddressValid && !errors.address && (
                  <Check className="w-4 h-4 text-emerald-600 absolute left-3 top-3.5" />
                )}
              </div>
              {errors.address && (
                <p className="text-[11px] font-medium text-rose-600 mt-1">{errors.address}</p>
              )}
            </div>

            {/* Optional Delivery Notes */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ملاحظات التسليم <span className="text-slate-400 font-normal">(اختياري)</span>
              </label>
              <div className="relative">
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => onChange('notes', e.target.value)}
                  placeholder="أي تعليمات إضافية لمندوب التوصيل..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all font-medium pr-9 text-slate-900 resize-none"
                />
                <FileText className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
