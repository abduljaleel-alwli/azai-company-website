import React, { useState, useMemo, useEffect } from 'react';
import { 
  ShoppingBag, 
  Tag, 
  Check, 
  Loader2, 
  Lock, 
  Truck, 
  GraduationCap, 
  Package, 
  Plus, 
  Minus, 
  Trash2, 
  User, 
  Mail, 
  MapPin, 
  FileText, 
  Globe, 
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Edit3,
  X
} from 'lucide-react';
import { formatPrice } from '@client/utils/priceUtils';
import { CartItem, PaymentGateway } from '@shared/types';
import { cn, normalizeImageUrl } from '@client/lib/utils';
import { PhoneInput } from '@client/components/PhoneInput';
import { InlineCyberSourceCard } from './InlineCyberSourceCard';
import { InlinePayPalPayment } from './InlinePayPalPayment';
import validator from 'validator';
import { InlineCashOnDelivery } from './InlineCashOnDelivery';

export interface UnifiedCheckoutConsoleProps {
  // Cart & Order Items
  items: CartItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  grandTotal: number;
  onUpdateQty?: (itemId: string, newQty: number) => void;
  onRemoveItem?: (itemId: string) => void;
  freeShippingThreshold?: number;
  taxRate?: number;
  taxInclusive?: boolean;

  // Coupon
  couponCode: string;
  couponApplied: boolean;
  couponLoading: boolean;
  couponError: string | null;
  onCouponChange: (code: string) => void;
  onApplyCoupon: () => void;
  onRemoveCoupon: () => void;

  // Customer & Shipping Form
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
  onFormChange: (field: string, value: string) => void;
  formErrors: Record<string, string>;
  hasPhysicalItems: boolean;

  // Payment
  selectedGateway: PaymentGateway | null;
  onSelectGateway: (gateway: PaymentGateway) => void;
  isCybersourceEnabled: boolean;
  isPaypalEnabled: boolean;
  isCodConfigEnabled: boolean;
  isCodEligible: boolean;
  codIneligibilityReason?: string;
  createdOrderId: string | null;
  paypalClientId: string | null;
  guestToken?: string | null;
  isPreparingOrder?: boolean;
  formReadiness?: { isReady: boolean; missingMessage: string | null };
  onInitCyberSourceOrder?: () => Promise<string | null>;
  onPaymentSuccess: (result: any) => void;
  onPaymentError: (errorMessage: string) => void;
  onPayPalCreateOrder: () => Promise<string>;
  onSubmitCodOrder: () => void;
  isSubmitting: boolean;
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

const DEFAULT_PRODUCT_IMAGE = 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=400&q=80';
const DEFAULT_COURSE_IMAGE = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=400&q=80';

const ItemThumbnail: React.FC<{
  src?: string;
  alt: string;
  isCourse: boolean;
}> = ({ src, alt, isCourse }) => {
  const fallback = isCourse ? DEFAULT_COURSE_IMAGE : DEFAULT_PRODUCT_IMAGE;
  const initialSrc = normalizeImageUrl(src) || fallback;
  const [imgSrc, setImgSrc] = useState<string>(initialSrc);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    const normalized = normalizeImageUrl(src);
    if (normalized) {
      setImgSrc(normalized);
      setHasError(false);
    } else {
      setImgSrc(fallback);
      setHasError(false);
    }
  }, [src, fallback]);

  if (hasError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
        {isCourse ? (
          <GraduationCap className="w-4 h-4 text-stone-500" />
        ) : (
          <Package className="w-4 h-4 text-stone-400" />
        )}
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      onError={() => {
        if (imgSrc !== fallback) {
          setImgSrc(fallback);
        } else {
          setHasError(true);
        }
      }}
      className="w-full h-full object-cover transition-transform duration-300"
      loading="eager"
    />
  );
};

export const UnifiedCheckoutConsole: React.FC<UnifiedCheckoutConsoleProps> = ({
  items,
  subtotal,
  discount,
  shipping,
  tax,
  grandTotal,
  onUpdateQty,
  onRemoveItem,
  freeShippingThreshold = 0,
  taxRate = 0,
  taxInclusive = false,
  couponCode,
  couponApplied,
  couponLoading,
  couponError,
  onCouponChange,
  onApplyCoupon,
  onRemoveCoupon,
  user,
  formData,
  onFormChange,
  formErrors,
  hasPhysicalItems,
  selectedGateway,
  onSelectGateway,
  isCybersourceEnabled,
  isPaypalEnabled,
  isCodConfigEnabled,
  isCodEligible,
  codIneligibilityReason,
  createdOrderId,
  paypalClientId,
  guestToken,
  isPreparingOrder = false,
  formReadiness,
  onInitCyberSourceOrder,
  onPaymentSuccess,
  onPaymentError,
  onPayPalCreateOrder,
  onSubmitCodOrder,
  isSubmitting
}) => {
  // Mobile summary accordion toggle
  const [isMobileSummaryOpen, setIsMobileSummaryOpen] = useState<boolean>(false);
  // Contact info edit toggle for logged-in user
  const [isEditingContact, setIsEditingContact] = useState<boolean>(false);
  // Coupon input toggle
  const [showPromoInput, setShowPromoInput] = useState<boolean>(Boolean(couponApplied));

  const totalItemCount = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  }, [items]);

  const currentCountryCode = formData.country || 'PS';
  const selectedCountryObj = useMemo(
    () => COUNTRIES.find(c => c.code === currentCountryCode) || COUNTRIES[0],
    [currentCountryCode]
  );

  const remainingForFreeShipping = freeShippingThreshold > 0 ? Math.max(0, freeShippingThreshold - subtotal) : 0;

  // Validation states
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
    <div className="w-full bg-white rounded-2xl sm:rounded-3xl border border-black/[0.08] shadow-[0_2px_16px_rgba(0,0,0,0.03)] overflow-hidden transition-all" dir="rtl">
      
      {/* ========================================================================= */}
      {/* 1. INNOVATIVE APPLE-STYLE MOBILE SUMMARY BAR (< lg) */}
      {/* ========================================================================= */}
      <div className="lg:hidden border-b border-black/[0.06] bg-stone-50/70">
        <button
          type="button"
          onClick={() => setIsMobileSummaryOpen(prev => !prev)}
          className="w-full px-4 sm:px-6 py-3.5 flex items-center justify-between text-stone-800 hover:text-stone-950 transition-colors select-none cursor-pointer"
          aria-expanded={isMobileSummaryOpen}
        >
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-stone-500" />
            <span className="text-xs sm:text-sm font-semibold text-stone-900">ملخص الطلب</span>
            <span className="text-xs text-stone-400 font-normal">
              ({totalItemCount} {totalItemCount === 1 ? 'عنصر' : 'عناصر'})
            </span>
            {isMobileSummaryOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-stone-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
            )}
          </div>
          <span className="text-sm sm:text-base font-semibold text-stone-950 tracking-tight">
            {formatPrice(grandTotal)}
          </span>
        </button>

        {/* Expandable Mobile Items List & Breakdown */}
        {isMobileSummaryOpen && (
          <div className="px-4 sm:px-6 pb-5 pt-1 space-y-4 border-t border-black/[0.04] bg-stone-50/90 animate-in fade-in duration-200">
            {/* Items list */}
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-0.5 pt-2">
              {items.map((item, idx) => {
                const isCourse = item.itemType === 'COURSE' || (item as any).courseId;
                const itemTitle = (item as any).name || (item as any).title || (item as any).product?.name || (isCourse ? 'دورة تدريبية' : 'منتج');
                const itemPrice = Number(item.price) || 0;
                const itemQty = Math.max(1, Number(item.quantity) || 1);
                const itemId = String(item.id || (item as any).productId || (item as any).courseId);
                const itemImage = (item as any).image || (item as any).product?.image || (item as any).thumbnail;

                return (
                  <div key={itemId || idx} className="flex items-center justify-between gap-3 text-xs bg-white p-2.5 rounded-xl border border-black/[0.04]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-lg overflow-hidden border border-black/[0.06] bg-stone-100 shrink-0">
                        <ItemThumbnail src={itemImage} alt={itemTitle} isCourse={Boolean(isCourse)} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-stone-900 truncate text-xs">{itemTitle}</p>
                        <p className="text-[11px] text-stone-400">{itemQty} × {formatPrice(itemPrice)}</p>
                      </div>
                    </div>
                    <span className="font-semibold text-stone-900 shrink-0 text-xs">{formatPrice(itemPrice * itemQty)}</span>
                  </div>
                );
              })}
            </div>

            {/* Mobile Coupon Input */}
            <div className="pt-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={couponApplied || couponLoading}
                  value={couponCode}
                  onChange={(e) => onCouponChange(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (couponCode.trim() && !couponLoading && !couponApplied) onApplyCoupon();
                    }
                  }}
                  placeholder="رمز القسيمة..."
                  className="grow h-10 px-3 text-xs rounded-xl border border-stone-200 bg-white font-mono uppercase font-medium focus:outline-none focus:border-stone-900"
                />
                {couponApplied ? (
                  <button
                    type="button"
                    onClick={onRemoveCoupon}
                    className="h-10 px-3.5 bg-rose-50 text-rose-700 rounded-xl text-xs font-medium border border-rose-200 transition-colors"
                  >
                    إزالة
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!couponCode.trim() || couponLoading}
                    onClick={onApplyCoupon}
                    className="h-10 px-4 bg-stone-900 text-white rounded-xl text-xs font-medium disabled:opacity-40 transition-colors"
                  >
                    {couponLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'تطبيق'}
                  </button>
                )}
              </div>
              {couponError && (
                <p className="text-[11px] text-rose-600 mt-1">{couponError}</p>
              )}
            </div>

            {/* Mobile Financial Breakdown */}
            <div className="space-y-1.5 pt-2 border-t border-black/[0.04] text-xs text-stone-600">
              <div className="flex justify-between">
                <span>المجموع الفرعي</span>
                <span className="text-stone-900 font-medium">{formatPrice(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>الخصم</span>
                  <span>-{formatPrice(discount)}</span>
                </div>
              )}
              {hasPhysicalItems && (
                <div className="flex justify-between">
                  <span>التوصيل</span>
                  <span className="text-stone-900 font-medium">{shipping === 0 ? 'مجاني' : formatPrice(shipping)}</span>
                </div>
              )}
              {taxRate > 0 && (
                <div className="flex justify-between text-stone-400 text-[11px]">
                  <span>ضريبة القيمة المضافة ({taxRate}%)</span>
                  <span>{formatPrice(tax)}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 2. MAIN TWO-COLUMN RESPONSIVE LAYOUT */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-black/[0.06]">
        
        {/* ----------------------------------------------------------------------- */}
        {/* COLUMN 1 (lg:col-span-7): خطوات إتمام الطلب والدفع */}
        {/* ----------------------------------------------------------------------- */}
        <div className="lg:col-span-7 p-5 sm:p-7 lg:p-8 space-y-7">
          
          {/* Main Title (Desktop / Universal) */}
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-stone-900 tracking-tight">
              إتمام الطلب والدفع
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              تأكيد بيانات التواصل وطريقة الدفع بكل سلاسة وأمان
            </p>
          </div>

          {/* ===================================================================== */}
          {/* SECTION A: بيانات التواصل */}
          {/* ===================================================================== */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-black/[0.05]">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-stone-400" />
                <h2 className="text-sm font-semibold text-stone-900">
                  بيانات التواصل
                </h2>
              </div>

              {user && !isEditingContact && (
                <button
                  type="button"
                  onClick={() => setIsEditingContact(true)}
                  className="text-xs font-medium text-stone-500 hover:text-stone-900 transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>تعديل</span>
                </button>
              )}

              {user && isEditingContact && (
                <button
                  type="button"
                  onClick={() => setIsEditingContact(false)}
                  className="text-xs font-medium text-stone-500 hover:text-stone-900 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              )}
            </div>

            {/* Authenticated User Preview Card */}
            {user && !isEditingContact ? (
              <div className="p-3.5 sm:p-4 rounded-xl bg-stone-50 border border-black/[0.05] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-700 shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-stone-900 truncate">
                      {user.name || formData.fullName || 'العميل'}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate mt-0.5">
                      {user.email || formData.email} {formData.phone ? `• ${formData.phone}` : ''}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* Guest Form or Logged-In User in Edit Mode */
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Full Name */}
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      الاسم الكامل <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        name="name"
                        autoComplete="name"
                        value={formData.fullName}
                        onChange={(e) => onFormChange('fullName', e.target.value)}
                        placeholder="مثال: أحمد عبد الله"
                        className={cn(
                          "w-full h-11 px-3 text-sm rounded-xl border bg-white focus:outline-none transition-all pr-9 pl-3",
                          formErrors.fullName
                            ? "border-rose-300 bg-rose-50/20 text-rose-900 focus:border-rose-500"
                            : isNameValid
                            ? "border-stone-300 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                            : "border-stone-200 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                        )}
                      />
                      <User className="w-4 h-4 text-stone-400 absolute right-3 top-3.5 pointer-events-none" />
                    </div>
                    {formErrors.fullName && (
                      <p className="text-[11px] text-rose-600 mt-1">{formErrors.fullName}</p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      البريد الإلكتروني <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        value={formData.email}
                        onChange={(e) => onFormChange('email', e.target.value)}
                        placeholder="name@example.com"
                        className={cn(
                          "w-full h-11 px-3 text-sm rounded-xl border bg-white focus:outline-none transition-all pr-9 pl-3",
                          formErrors.email
                            ? "border-rose-300 bg-rose-50/20 text-rose-900 focus:border-rose-500"
                            : isEmailValid
                            ? "border-stone-300 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                            : "border-stone-200 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                        )}
                      />
                      <Mail className="w-4 h-4 text-stone-400 absolute right-3 top-3.5 pointer-events-none" />
                    </div>
                    {formErrors.email && (
                      <p className="text-[11px] text-rose-600 mt-1">{formErrors.email}</p>
                    )}
                  </div>

                  {/* Phone */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      رقم الهاتف {hasPhysicalItems ? <span className="text-rose-500">*</span> : <span className="text-stone-400 font-normal">(اختياري للإشعارات)</span>}
                    </label>
                    <PhoneInput
                      country={selectedCountryObj.dial}
                      value={formData.phone}
                      onChange={(val) => onFormChange('phone', val)}
                      error={Boolean(formErrors.phone)}
                      placeholder="0599000000"
                    />
                    {formErrors.phone && (
                      <p className="text-[11px] text-rose-600 mt-1">{formErrors.phone}</p>
                    )}
                  </div>
                </div>

                {user && isEditingContact && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setIsEditingContact(false)}
                      className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-medium transition-all cursor-pointer"
                    >
                      حفظ التعديلات
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ===================================================================== */}
          {/* SECTION B: عنوان الشحن والتوصيل أو التسليم الرقمي */}
          {/* ===================================================================== */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-black/[0.05]">
              <div className="flex items-center gap-2">
                {hasPhysicalItems ? (
                  <Truck className="w-4 h-4 text-stone-400" />
                ) : (
                  <GraduationCap className="w-4 h-4 text-stone-400" />
                )}
                <h2 className="text-sm font-semibold text-stone-900">
                  {hasPhysicalItems ? 'عنوان التوصيل' : 'طريقة الاستلام'}
                </h2>
              </div>
              {hasPhysicalItems && (
                <span className="text-[11px] text-stone-500 font-medium">توصيل قياسي</span>
              )}
            </div>

            {!hasPhysicalItems ? (
              /* Digital Courses: Minimalist Reassurance */
              <div className="p-3.5 sm:p-4 rounded-xl bg-stone-50 border border-black/[0.05] flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-stone-600 shrink-0 mt-0.5">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-medium text-stone-900">
                    تفعيل رقمي فوري
                  </p>
                  <p className="text-[11px] sm:text-xs text-stone-500 leading-relaxed">
                    لا يتطلب هذا الطلب عنوان شحن. سيتم إتاحة الدورة مباشرة في حسابك وإرسال التفاصيل إلى بريدك الإلكتروني فور إتمام الدفع.
                  </p>
                </div>
              </div>
            ) : (
              /* Physical Goods Shipping Form */
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Country */}
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      الدولة <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        value={currentCountryCode}
                        onChange={(e) => onFormChange('country', e.target.value)}
                        className="w-full h-11 px-3 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 transition-all font-normal pr-9 pl-7 appearance-none cursor-pointer text-stone-900"
                      >
                        {COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.name}
                          </option>
                        ))}
                      </select>
                      <Globe className="w-4 h-4 text-stone-400 absolute right-3 top-3.5 pointer-events-none" />
                      <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-4 pointer-events-none" />
                    </div>
                  </div>

                  {/* City */}
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      المدينة <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        name="city"
                        autoComplete="address-level2"
                        value={formData.city}
                        onChange={(e) => onFormChange('city', e.target.value)}
                        placeholder={selectedCountryObj.cityPlaceholder}
                        className={cn(
                          "w-full h-11 px-3 text-sm rounded-xl border bg-white focus:outline-none transition-all pr-9 pl-3",
                          formErrors.city
                            ? "border-rose-300 bg-rose-50/20 text-rose-900 focus:border-rose-500"
                            : isCityValid
                            ? "border-stone-300 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                            : "border-stone-200 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                        )}
                      />
                      <MapPin className="w-4 h-4 text-stone-400 absolute right-3 top-3.5 pointer-events-none" />
                    </div>
                    {formErrors.city && (
                      <p className="text-[11px] text-rose-600 mt-1">{formErrors.city}</p>
                    )}
                  </div>

                  {/* Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      العنوان بالتفصيل <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        name="address"
                        autoComplete="street-address"
                        value={formData.address}
                        onChange={(e) => onFormChange('address', e.target.value)}
                        placeholder="اسم الشارع، رقم البناية، أو أقرب معلم..."
                        className={cn(
                          "w-full h-11 px-3 text-sm rounded-xl border bg-white focus:outline-none transition-all pr-9 pl-3",
                          formErrors.address
                            ? "border-rose-300 bg-rose-50/20 text-rose-900 focus:border-rose-500"
                            : isAddressValid
                            ? "border-stone-300 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                            : "border-stone-200 focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 text-stone-900"
                        )}
                      />
                      <MapPin className="w-4 h-4 text-stone-400 absolute right-3 top-3.5 pointer-events-none" />
                    </div>
                    {formErrors.address && (
                      <p className="text-[11px] text-rose-600 mt-1">{formErrors.address}</p>
                    )}
                  </div>

                  {/* Notes */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      ملاحظات التوصيل <span className="text-stone-400 font-normal">(اختياري)</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formData.notes}
                        onChange={(e) => onFormChange('notes', e.target.value)}
                        placeholder="أي تعليمات خاصة لمندوب الشحن..."
                        className="w-full h-11 px-3 text-sm rounded-xl border border-stone-200 bg-white focus:outline-none focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 transition-all font-normal pr-9 text-stone-900"
                      />
                      <FileText className="w-4 h-4 text-stone-400 absolute right-3 top-3.5 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ===================================================================== */}
          {/* SECTION C: وسيلة الدفع */}
          {/* ===================================================================== */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-black/[0.05]">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-stone-400" />
                <h2 className="text-sm font-semibold text-stone-900">
                  طريقة الدفع
                </h2>
              </div>
              <span className="text-[11px] text-stone-400 font-normal">دفع آمن ومحمي</span>
            </div>

            {/* Apple-Style Gateway Selection List */}
            <div className="space-y-2.5">
              
              {/* 1. Credit / Debit Card (CyberSource / Arab Bank) */}
              {isCybersourceEnabled && (
                <div
                  className={cn(
                    "rounded-xl border transition-all overflow-hidden",
                    selectedGateway === PaymentGateway.CYBERSOURCE
                      ? "border-stone-900 bg-stone-50/40 ring-1 ring-stone-900/5"
                      : "border-stone-200 hover:border-stone-300 bg-white"
                  )}
                >
                  <div
                    onClick={() => onSelectGateway(PaymentGateway.CYBERSOURCE)}
                    className="p-4 flex items-center justify-between cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3">
                      {/* Apple-style Radio Dot */}
                      <div
                        className={cn(
                          "w-4 h-4 rounded-full border flex items-center justify-center transition-all",
                          selectedGateway === PaymentGateway.CYBERSOURCE
                            ? "border-stone-900"
                            : "border-stone-300 bg-white"
                        )}
                      >
                        {selectedGateway === PaymentGateway.CYBERSOURCE && (
                          <div className="w-2 h-2 rounded-full bg-stone-900" />
                        )}
                      </div>

                      <div>
                        <p className="text-xs sm:text-sm font-medium text-stone-900">
                          بطاقة ائتمان أو خصم
                        </p>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          دفع إلكتروني آمن ومباشر عبر البنك العربي
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="px-1.5 py-0.5 bg-white border border-stone-200 rounded text-[10px] font-bold text-blue-700">
                        Visa
                      </span>
                      <span className="px-1.5 py-0.5 bg-white border border-stone-200 rounded text-[10px] font-bold text-amber-600">
                        Mastercard
                      </span>
                    </div>
                  </div>

                  {/* Inline CyberSource Card Container */}
                  {selectedGateway === PaymentGateway.CYBERSOURCE && (
                    <div className="p-4 sm:p-5 border-t border-stone-200/80 bg-white animate-in fade-in duration-150">
                      <InlineCyberSourceCard
                        orderId={createdOrderId}
                        items={items}
                        couponCode={couponCode}
                        total={grandTotal}
                        guestToken={guestToken}
                        isPreparingOrder={isPreparingOrder}
                        missingRequirementsMessage={!formReadiness?.isReady ? formReadiness?.missingMessage : null}
                        onRequestCreateOrder={onInitCyberSourceOrder}
                        payerData={{
                          name: (formData.fullName.trim() || user?.name || 'عميل').trim(),
                          email: (formData.email.trim() || user?.email || '').trim(),
                          phone: (formData.phone.trim() || user?.phone || '').trim(),
                          country: formData.country,
                          city: (formData.city.trim() || (!hasPhysicalItems ? 'تسليم رقمي' : '')).trim(),
                          address: (formData.address.trim() || (!hasPhysicalItems ? 'محتوى رقمي' : '')).trim()
                        }}
                        onSuccess={onPaymentSuccess}
                        onError={onPaymentError}
                        isProcessing={isSubmitting}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 2. PayPal */}
              {isPaypalEnabled && (
                <div
                  className={cn(
                    "rounded-xl border transition-all overflow-hidden",
                    selectedGateway === PaymentGateway.PAYPAL
                      ? "border-stone-900 bg-stone-50/40 ring-1 ring-stone-900/5"
                      : "border-stone-200 hover:border-stone-300 bg-white"
                  )}
                >
                  <div
                    onClick={() => onSelectGateway(PaymentGateway.PAYPAL)}
                    className="p-4 flex items-center justify-between cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "w-4 h-4 rounded-full border flex items-center justify-center transition-all",
                          selectedGateway === PaymentGateway.PAYPAL
                            ? "border-stone-900"
                            : "border-stone-300 bg-white"
                        )}
                      >
                        {selectedGateway === PaymentGateway.PAYPAL && (
                          <div className="w-2 h-2 rounded-full bg-stone-900" />
                        )}
                      </div>

                      <div>
                        <p className="text-xs sm:text-sm font-medium text-stone-900">
                          باي بال (PayPal)
                        </p>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          الدفع بحساب باي بال أو بالبطاقات الدولية
                        </p>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 bg-blue-50/70 border border-blue-200/60 rounded text-[11px] font-bold text-blue-900">
                      PayPal
                    </span>
                  </div>

                  {/* Inline PayPal Container */}
                  {selectedGateway === PaymentGateway.PAYPAL && (
                    <div className="p-4 sm:p-5 border-t border-stone-200/80 bg-white animate-in fade-in duration-150">
                      <InlinePayPalPayment
                        clientId={paypalClientId}
                        orderId={createdOrderId}
                        total={grandTotal}
                        payerData={{
                          name: (formData.fullName.trim() || user?.name || 'عميل').trim(),
                          email: (formData.email.trim() || user?.email || '').trim(),
                          phone: (formData.phone.trim() || user?.phone || '').trim(),
                          country: formData.country,
                          city: (formData.city.trim() || (!hasPhysicalItems ? 'تسليم رقمي' : '')).trim(),
                          address: (formData.address.trim() || (!hasPhysicalItems ? 'محتوى رقمي' : '')).trim()
                        }}
                        onSuccess={onPaymentSuccess}
                        onError={onPaymentError}
                        createOrderHandler={onPayPalCreateOrder}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 3. Cash on Delivery (COD) */}
              {isCodConfigEnabled && (
                <div
                  className={cn(
                    "rounded-xl border transition-all overflow-hidden",
                    !isCodEligible
                      ? "opacity-50 bg-stone-50/50 cursor-not-allowed border-stone-200"
                      : selectedGateway === PaymentGateway.COD
                      ? "border-stone-900 bg-stone-50/40 ring-1 ring-stone-900/5"
                      : "border-stone-200 hover:border-stone-300 bg-white"
                  )}
                >
                  <div
                    onClick={() => {
                      if (isCodEligible) onSelectGateway(PaymentGateway.COD);
                    }}
                    className={cn(
                      "p-4 flex items-center justify-between select-none",
                      isCodEligible ? "cursor-pointer" : "cursor-not-allowed"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "w-4 h-4 rounded-full border flex items-center justify-center transition-all",
                          !isCodEligible
                            ? "border-stone-300 bg-stone-100"
                            : selectedGateway === PaymentGateway.COD
                            ? "border-stone-900"
                            : "border-stone-300 bg-white"
                        )}
                      >
                        {selectedGateway === PaymentGateway.COD && isCodEligible && (
                          <div className="w-2 h-2 rounded-full bg-stone-900" />
                        )}
                      </div>

                      <div>
                        <p className={cn("text-xs sm:text-sm font-medium", !isCodEligible ? "text-stone-400" : "text-stone-900")}>
                          الدفع عند الاستلام
                        </p>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          {!isCodEligible
                            ? 'متاح فقط للطلبات التي تحتوي على منتجات للشحن'
                            : 'السداد نقداً أو بالبطاقة عند وصول الشحنة'}
                        </p>
                      </div>
                    </div>

                    <span className="text-[10px] text-stone-600 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-full">
                      عند التوصيل
                    </span>
                  </div>

                  {selectedGateway === PaymentGateway.COD && (
                    <div className="p-4 sm:p-5 border-t border-stone-200/80 bg-white space-y-4 animate-in fade-in duration-150">
                      <InlineCashOnDelivery
                        isEligible={isCodEligible}
                        ineligibilityReason={codIneligibilityReason}
                        total={grandTotal}
                      />

                      {/* Apple-style Confirm Order CTA */}
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={onSubmitCodOrder}
                        className="w-full h-11 sm:h-12 bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white rounded-xl font-medium text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>جاري تسجيل الطلب...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4 stroke-[2.5]" />
                            <span>تأكيد الطلب • {formatPrice(grandTotal)}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------------------- */}
        {/* COLUMN 2 (lg:col-span-5): ملخص الطلب بنمط Apple الهادئ (Desktop) */}
        {/* ----------------------------------------------------------------------- */}
        <div className="hidden lg:block lg:col-span-5 p-6 lg:p-8 bg-stone-50/60 space-y-6">
          <div className="sticky top-20 space-y-6">
            
            {/* Summary Header */}
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.06]">
              <h2 className="text-sm font-semibold text-stone-900">ملخص الطلب</h2>
              <span className="text-xs text-stone-400 font-normal">
                {totalItemCount} {totalItemCount === 1 ? 'عنصر' : 'عناصر'}
              </span>
            </div>

            {/* Items List */}
            <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {items.length === 0 ? (
                <div className="py-8 text-center text-stone-400 text-xs">
                  سلة المشتريات فارغة
                </div>
              ) : (
                items.map((item, index) => {
                  const isCourse = item.itemType === 'COURSE' || (item as any).courseId;
                  const itemTitle = (item as any).name || (item as any).title || (item as any).product?.name || (isCourse ? 'دورة تدريبية' : 'منتج');
                  const itemPrice = Number(item.price) || 0;
                  const itemQty = Math.max(1, Number(item.quantity) || 1);
                  const itemId = String(item.id || (item as any).productId || (item as any).courseId);
                  const itemImage = (item as any).image || 
                    (item as any).product?.image || 
                    ((item as any).product?.images && (item as any).product.images[0]) || 
                    (item as any).thumbnail || 
                    (item as any).courseDetails?.thumbnail;

                  return (
                    <div
                      key={itemId || index}
                      className="flex items-start gap-3 p-2 rounded-xl bg-white border border-black/[0.04] transition-all"
                    >
                      {/* Thumbnail */}
                      <div className="relative w-12 h-12 rounded-lg border border-black/[0.06] bg-stone-100 overflow-hidden shrink-0">
                        <ItemThumbnail
                          src={itemImage}
                          alt={itemTitle}
                          isCourse={Boolean(isCourse)}
                        />
                        {itemQty > 1 && (
                          <span className="absolute -top-1 -right-1 min-w-[18px] h-4 bg-stone-900 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-1">
                            {itemQty}
                          </span>
                        )}
                      </div>

                      {/* Details & Minimal Stepper */}
                      <div className="grow min-w-0">
                        <p className="text-xs font-medium text-stone-900 truncate leading-snug" title={itemTitle}>
                          {itemTitle}
                        </p>
                        
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {formatPrice(itemPrice)}
                        </p>

                        {/* Minimalist Quantity Stepper */}
                        {onUpdateQty && !isCourse && (
                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex items-center border border-stone-200 rounded-md bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() => {
                                  if (itemQty > 1) {
                                    onUpdateQty(itemId, itemQty - 1);
                                  } else if (onRemoveItem) {
                                    onRemoveItem(itemId);
                                  }
                                }}
                                className="w-5 h-5 flex items-center justify-center text-stone-500 hover:text-stone-900 transition-colors cursor-pointer"
                                title={itemQty === 1 ? 'حذف' : 'إنقاص'}
                              >
                                {itemQty === 1 ? <Trash2 className="w-2.5 h-2.5 text-rose-500" /> : <Minus className="w-2.5 h-2.5" />}
                              </button>
                              <span className="w-5 text-center text-[11px] font-medium text-stone-800 select-none">
                                {itemQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(itemId, itemQty + 1)}
                                className="w-5 h-5 flex items-center justify-center text-stone-500 hover:text-stone-900 transition-colors cursor-pointer"
                                title="زيادة"
                              >
                                <Plus className="w-2.5 h-2.5" />
                              </button>
                            </div>

                            {onRemoveItem && (
                              <button
                                type="button"
                                onClick={() => onRemoveItem(itemId)}
                                className="text-[10px] text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
                              >
                                حذف
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Line Total */}
                      <div className="text-left shrink-0 pt-0.5">
                        <span className="text-xs font-semibold text-stone-900">
                          {formatPrice(itemPrice * itemQty)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Free Shipping Progress Indicator (if physical) */}
            {hasPhysicalItems && freeShippingThreshold > 0 && (
              <div className="p-3 bg-white border border-black/[0.04] rounded-xl space-y-1.5">
                <div className="flex items-center justify-between text-xs text-stone-700">
                  <span className="flex items-center gap-1.5 text-[11px]">
                    <Truck className="w-3.5 h-3.5 text-stone-500" />
                    {remainingForFreeShipping > 0
                      ? `تبقّى ${formatPrice(remainingForFreeShipping)} للشحن المجاني`
                      : 'طلبك مؤهل للشحن المجاني'}
                  </span>
                </div>
                <div className="w-full h-1 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-stone-900 transition-all duration-300 rounded-full"
                    style={{
                      width: `${Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))}%`
                    }}
                  />
                </div>
              </div>
            )}

            {/* Discreet Apple-Style Coupon Section */}
            <div className="pt-2 border-t border-black/[0.05]">
              {!showPromoInput && !couponApplied ? (
                <button
                  type="button"
                  onClick={() => setShowPromoInput(true)}
                  className="text-xs font-medium text-stone-600 hover:text-stone-950 flex items-center gap-1.5 py-1 transition-colors cursor-pointer"
                >
                  <Tag className="w-3.5 h-3.5 text-stone-400" />
                  <span>هل لديك قسيمة خصم ترويجية؟</span>
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      disabled={couponApplied || couponLoading}
                      value={couponCode}
                      onChange={(e) => onCouponChange(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (couponCode.trim() && !couponLoading && !couponApplied) onApplyCoupon();
                        }
                      }}
                      placeholder="أدخل رمز القسيمة..."
                      className="grow h-9 px-3 text-xs rounded-xl border border-stone-200 bg-white font-mono uppercase focus:outline-none focus:border-stone-900 font-medium text-stone-900"
                    />
                    {couponApplied ? (
                      <button
                        type="button"
                        onClick={onRemoveCoupon}
                        className="h-9 px-3 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-medium border border-rose-200 transition-colors"
                      >
                        إزالة
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!couponCode.trim() || couponLoading}
                        onClick={onApplyCoupon}
                        className="h-9 px-4 bg-stone-900 text-white rounded-xl text-xs font-medium hover:bg-stone-800 disabled:opacity-40 transition-colors"
                      >
                        {couponLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'تطبيق'}
                      </button>
                    )}
                  </div>
                  {couponError && (
                    <p className="text-[11px] text-rose-600 font-medium">{couponError}</p>
                  )}
                  {couponApplied && (
                    <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>تم تطبيق القسيمة بنجاح!</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Financial Breakdown */}
            <div className="space-y-2.5 pt-3 border-t border-black/[0.06] text-xs text-stone-500 font-normal">
              <div className="flex items-center justify-between">
                <span>المجموع الفرعي</span>
                <span className="font-medium text-stone-900">{formatPrice(subtotal)}</span>
              </div>

              {discount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 font-medium">
                  <span>قيمة الخصم</span>
                  <span>-{formatPrice(discount)}</span>
                </div>
              )}

              {hasPhysicalItems && (
                <div className="flex items-center justify-between">
                  <span>الشحن والتوصيل</span>
                  <span className="font-medium text-stone-900">
                    {shipping === 0 ? 'مجاني' : formatPrice(shipping)}
                  </span>
                </div>
              )}

              {taxRate > 0 && (
                <div className="flex items-center justify-between text-stone-400 text-[11px]">
                  <span>
                    ضريبة القيمة المضافة ({taxRate}%) {taxInclusive ? '(مشمولة)' : ''}
                  </span>
                  <span>{formatPrice(tax)}</span>
                </div>
              )}
            </div>

            {/* Apple-Style Grand Total Row */}
            <div className="pt-3 border-t border-black/[0.08] flex items-baseline justify-between">
              <div>
                <span className="text-sm font-semibold text-stone-900 block">الإجمالي</span>
                <span className="text-[11px] text-stone-400 font-normal block">
                  {taxInclusive ? 'شامل الضريبة' : 'النهائي المطلوب'}
                </span>
              </div>
              <span className="text-2xl font-semibold text-stone-950 tracking-tight">
                {formatPrice(grandTotal)}
              </span>
            </div>

            {/* Discreet Security Footer */}
            <div className="pt-2 flex items-center justify-center gap-1.5 text-stone-400 text-xs select-none">
              <Lock className="w-3.5 h-3.5" />
              <span>معاملة مشفرة ومحمية بالكامل</span>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};
