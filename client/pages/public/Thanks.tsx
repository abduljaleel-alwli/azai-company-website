import React, { useState, useEffect } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { 
  Check, 
  Copy, 
  CheckCheck, 
  Eye, 
  EyeOff, 
  KeyRound, 
  GraduationCap, 
  Package, 
  Truck, 
  CreditCard, 
  ArrowRight, 
  ArrowLeft,
  Printer, 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  ShieldCheck, 
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ShoppingBag
} from 'lucide-react';
import { motion } from 'motion/react';
import { useStore } from '@client/context/StoreContext';
import { useAuth } from '@client/context/AuthContext';
import { formatPrice } from '@client/utils/priceUtils';
import { SeoHead } from '@client/components/SeoHead';
import { normalizeImageUrl } from '@client/lib/utils';

export const Thanks: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { settings } = useStore();
  const { user: authUser } = useAuth();

  // 1. Extract state passed from Checkout or fallback to session/local storage
  const [orderData, setOrderData] = useState<any>(() => {
    if (location.state && (location.state.order || location.state.orderNumber || location.state.rawPassword)) {
      try {
        sessionStorage.setItem('last_order_data', JSON.stringify(location.state));
        localStorage.setItem('last_order_data', JSON.stringify(location.state));
      } catch (e) {}
      return location.state;
    }
    try {
      const saved = sessionStorage.getItem('last_order_data') || localStorage.getItem('last_order_data');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  });

  const [isPasswordVisible, setIsPasswordVisible] = useState(true);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedOrderNumber, setCopiedOrderNumber] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Normalize user & customer attributes reliably from all sources
  let storedUser: any = null;
  try {
    const raw = localStorage.getItem('rasees_user');
    if (raw) storedUser = JSON.parse(raw);
  } catch (e) {}

  const order = orderData?.order || {};
  const orderNumber = order.orderNumber || orderData?.orderNumber || order.id || 'ORD-COMPLETED';
  const rawPassword = orderData?.rawPassword || orderData?.user?.rawPassword || null;
  const user = orderData?.user || authUser || storedUser || {};

  const customerEmail = 
    orderData?.customer?.email || 
    order.guestEmail || 
    order.customerEmail || 
    order.email || 
    user?.email || 
    storedUser?.email || 
    authUser?.email || 
    '';

  const customerName = 
    orderData?.customer?.fullName || 
    orderData?.customer?.name || 
    order.guestName || 
    order.customerName || 
    order.name || 
    user?.name || 
    storedUser?.name || 
    authUser?.name || 
    'العميل الكريم';

  const customerPhone = 
    orderData?.customer?.phone || 
    order.phone || 
    order.guestPhone || 
    user?.phone || 
    storedUser?.phone || 
    '';

  const customerCity = 
    orderData?.customer?.city || 
    order.city || 
    user?.city || 
    storedUser?.city || 
    '';

  const customerAddress = 
    orderData?.customer?.address || 
    order.address || 
    user?.address || 
    storedUser?.address || 
    '';

  const items = orderData?.items || order.items || [];
  const grandTotal = Number(orderData?.grandTotal ?? order.grandTotal ?? order.total ?? 0);
  const subtotal = Number(orderData?.subtotal ?? order.subtotal ?? grandTotal);
  const discountAmount = Number(orderData?.discount ?? order.discountAmount ?? order.discount ?? 0);
  const shippingFee = Number(orderData?.shipping ?? order.historicalShippingFee ?? order.shippingFee ?? 0);
  const taxAmount = Number(orderData?.tax ?? order.historicalTax ?? order.tax ?? 0);
  const paymentGateway = orderData?.paymentGateway || order.paymentGateway || 'CYBERSOURCE';

  const gatewayMap: Record<string, string> = {
    CYBERSOURCE: 'البطاقة الائتمانية / البنك العربي',
    PAYPAL: 'بايبال (PayPal)',
    COD: 'الدفع عند الاستلام',
  };
  const paymentLabel = gatewayMap[paymentGateway.toString().toUpperCase()] || paymentGateway || 'دفع إلكتروني';

  const hasCourses = items.some((it: any) => it.itemType === 'COURSE' || it.courseId);
  const hasPhysical = items.some((it: any) => it.itemType === 'PRODUCT' || it.productId || (!it.courseId && it.itemType !== 'COURSE'));

  const handleCopyPassword = () => {
    if (!rawPassword) return;
    navigator.clipboard.writeText(rawPassword);
    setCopiedPassword(true);
    setTimeout(() => setCopiedPassword(false), 2500);
  };

  const handleCopyEmail = () => {
    if (!customerEmail) return;
    navigator.clipboard.writeText(customerEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const handleCopyOrderNumber = () => {
    navigator.clipboard.writeText(orderNumber);
    setCopiedOrderNumber(true);
    setTimeout(() => setCopiedOrderNumber(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-[#fafafc] text-stone-900 selection:bg-stone-900 selection:text-white" dir="rtl">
      <SeoHead 
        title={`شكراً لتسوقك معنا | ${settings?.siteName || 'المتجر'}`} 
        description="تم تأكيد طلبك بنجاح وتفاصيل عملية الشراء."
        robots="noindex, nofollow" 
      />

      {/* Apple Minimalist Header */}
      <header className="border-b border-black/[0.05] bg-white/80 backdrop-blur-xl sticky top-0 z-30 transition-all print:hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group focus:outline-none" title={settings?.siteName || 'الرئيسية'}>
            {settings?.logo ? (
              <img
                src={settings.logo}
                alt={settings?.siteName || 'Logo'}
                className="h-7 sm:h-8 max-w-[130px] sm:max-w-[160px] object-contain transition-opacity group-hover:opacity-85"
              />
            ) : (
              <span className="text-base sm:text-lg font-semibold tracking-tight text-stone-900 group-hover:text-stone-600 transition-colors">
                {settings?.siteName || 'المتجر'}
              </span>
            )}
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={handlePrint}
              type="button"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-medium text-stone-700 hover:text-stone-900 bg-stone-100/80 hover:bg-stone-200/80 transition-all cursor-pointer border border-stone-200/80 shrink-0"
              title="طباعة إيصال الطلب"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الإيصال</span>
            </button>

            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 transition-all shadow-2xs shrink-0"
            >
              <span>متابعة التسوق</span>
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-0" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-14 printable-invoice-container">
        {/* Printable Official Invoice Header (Visible Strictly When Printing) */}
        <div className="hidden print:block mb-8 border-b-2 border-stone-800 pb-6 print-avoid-break">
          <div className="flex justify-between items-start">
            <div>
              {settings?.logo ? (
                <img
                  src={normalizeImageUrl(settings.logo)}
                  alt={settings?.siteName || 'Logo'}
                  className="h-12 w-auto max-w-[200px] object-contain mb-2"
                />
              ) : (
                <h1 className="text-2xl font-bold text-stone-900 mb-1">{settings?.siteName || 'شركة AZAI'}</h1>
              )}
              <p className="text-xs text-stone-600 font-medium">فاتورة ضريبية / إشعار تأكيد واستلام الطلب</p>
              {settings?.taxNumber && (
                <p className="text-xs text-stone-500 mt-0.5">الرقم الضريبي: <span className="font-mono">{settings.taxNumber}</span></p>
              )}
            </div>
            <div className="text-left text-xs space-y-1">
              <div className="text-sm font-bold font-mono text-stone-900">#{orderNumber}</div>
              <div className="text-stone-600">
                {new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}
              </div>
              <div className="text-stone-500 font-medium">{paymentLabel}</div>
            </div>
          </div>
        </div>

        <div className="space-y-6 sm:space-y-8">

          {/* 1. Hero Confirmation Section */}
          <motion.div 
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="text-center space-y-4"
          >
            {/* Apple Animated Success Ring */}
            <div className="mx-auto w-16 h-16 sm:w-20 sm:h-20 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 rounded-full flex items-center justify-center shadow-xs">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15, duration: 0.35, ease: 'easeOut' }}
              >
                <Check className="w-8 h-8 sm:w-10 sm:h-10 stroke-[2.5]" />
              </motion.div>
            </div>

            <div className="space-y-2 max-w-xl mx-auto">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900">
                شكراً لك، تم تأكيد طلبك بنجاح!
              </h1>
              <p className="text-sm text-stone-500 font-normal leading-relaxed">
                تم استلام طلبك وجاري معالجته بكل عناية. تم إرسال إشعار التأكيد وتفاصيل الفاتورة إلى بريدك الإلكتروني.
              </p>
            </div>

            {/* Order Reference Pill */}
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-stone-200/90 rounded-full text-xs text-stone-600 shadow-2xs">
              <span className="text-stone-400 font-medium">رقم الطلب:</span>
              <span className="font-mono font-bold text-stone-900 tracking-wide dir-ltr">{orderNumber}</span>
              <button
                type="button"
                onClick={handleCopyOrderNumber}
                className="p-1 hover:text-stone-900 transition-colors text-stone-400 cursor-pointer"
                title="نسخ رقم الطلب"
              >
                {copiedOrderNumber ? <CheckCheck className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </motion.div>

          {/* 2. Auto-Generated Account & Password Card (Apple Style) */}
          {rawPassword && (
            <motion.section 
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-stone-200/90 rounded-3xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-5 relative overflow-hidden"
            >
              {/* Subtle top accent line */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500" />

              <div className="flex items-start gap-4">
                <div className="w-11 h-11 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 mt-0.5">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-semibold text-stone-900">
                    تم إنشاء حسابك تلقائياً
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-500 font-normal leading-relaxed">
                    لتسهيل متابعة شحناتك والوصول الفوري لدوراتك في أي وقت، تم إنشاء حساب خاص بك. يرجى حفظ بيانات الدخول التالية:
                  </p>
                </div>
              </div>

              {/* Credentials Box */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {/* Email Box */}
                <div className="bg-[#f8f8fa] border border-stone-200/70 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <span className="text-[11px] font-medium text-stone-400 block">البريد الإلكتروني للحساب</span>
                    <span className="text-xs sm:text-sm font-semibold text-stone-900 block truncate" dir="ltr">
                      {customerEmail || user?.email || 'البريد المسجل'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    disabled={!customerEmail && !user?.email}
                    className="shrink-0 p-2 text-stone-400 hover:text-stone-900 bg-white border border-stone-200/80 rounded-xl transition-all shadow-2xs cursor-pointer disabled:opacity-40"
                    title="نسخ البريد الإلكتروني"
                  >
                    {copiedEmail ? <CheckCheck className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Box */}
                <div className="bg-[#f8f8fa] border border-stone-200/70 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-stone-400 block">كلمة المرور المؤقتة</span>
                      <span className="text-[10px] px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded font-medium">جديد</span>
                    </div>
                    <span className="text-xs sm:text-sm font-mono font-bold text-stone-900 block tracking-wider dir-ltr">
                      {isPasswordVisible ? rawPassword : '••••••••••••'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                      className="p-2 text-stone-400 hover:text-stone-700 bg-white border border-stone-200/80 rounded-xl transition-all shadow-2xs cursor-pointer"
                      title={isPasswordVisible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    >
                      {isPasswordVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyPassword}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 rounded-xl transition-all shadow-2xs cursor-pointer"
                      title="نسخ كلمة المرور"
                    >
                      {copiedPassword ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Friendly Note & Direct Link to Account Management */}
              <div className="p-3 bg-stone-50/80 border border-stone-200/60 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs text-stone-600">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>
                    يمكنك استخدام هذه البيانات لتسجيل الدخول لاحقاً، وبإمكانك <strong>تعديل كلمة المرور في أي وقت</strong> من خلال ملفك الشخصي.
                  </span>
                </div>
                <Link
                  to="/dashboard/account"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-stone-900 hover:text-stone-700 underline underline-offset-4 decoration-stone-300 hover:decoration-stone-900 transition-all shrink-0 cursor-pointer"
                >
                  <span>تعديل كلمة المرور في ملفي الشخصي</span>
                  <ExternalLink className="w-3 h-3 rtl:rotate-180" />
                </Link>
              </div>
            </motion.section>
          )}

          {/* 3. LMS Courses Immediate Access Callout */}
          {hasCourses && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.45 }}
              className="bg-white border border-stone-200/90 rounded-3xl p-6 sm:p-7 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5"
            >
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 bg-sky-50 border border-sky-100 text-sky-600 rounded-2xl flex items-center justify-center shrink-0 mt-0.5">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-stone-900">
                    دوراتك التدريبية جاهزة للبدء الآن!
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-500 font-normal leading-relaxed">
                    تم تفعيل اشتراكك الفوري في محتوى الدورات. يمكنك بدء المشاهدة والتعلم فوراً من حسابك.
                  </p>
                </div>
              </div>

              <Link
                to="/dashboard/courses"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 transition-all shadow-2xs shrink-0"
              >
                <span>بدء التعلم الآن</span>
                <ChevronLeft className="w-4 h-4 rtl:rotate-0" />
              </Link>
            </motion.section>
          )}

          {/* 4. Order Details & Financial Summary Card */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.45 }}
            className="bg-white border border-stone-200/90 rounded-3xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-6"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <h3 className="text-base font-semibold text-stone-900">
                ملخص العناصر المشتراة
              </h3>
              <span className="text-xs text-stone-400 font-medium">
                {items.length} {items.length === 1 ? 'عنصر' : 'عناصر'}
              </span>
            </div>

            {/* Items List */}
            <div className="divide-y divide-stone-100">
              {items.map((item: any, idx: number) => {
                const isCourse = item.itemType === 'COURSE' || Boolean(item.courseId);
                const title = item.title || item.name || item.courseDetails?.title || 'عنصر في الطلب';
                const image = item.image || item.courseDetails?.thumbnail || '';
                const price = Number(item.price || item.currentPrice || item.historicalItemPrice || 0);
                const qty = Number(item.quantity || 1);

                return (
                  <div key={item.id || idx} className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-stone-50 border border-stone-100 overflow-hidden shrink-0 flex items-center justify-center">
                        {image ? (
                          <img
                            src={normalizeImageUrl(image)}
                            alt={title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          isCourse ? <GraduationCap className="w-5 h-5 text-stone-400" /> : <Package className="w-5 h-5 text-stone-400" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-stone-900 truncate block">
                            {title}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                            isCourse ? 'bg-sky-50 text-sky-700 border border-sky-100' : 'bg-stone-100 text-stone-700'
                          }`}>
                            {isCourse ? 'دورة تدريبية' : 'منتج مادي'}
                          </span>
                        </div>
                        <span className="text-[11px] text-stone-400 block">
                          الكمية: {qty}
                        </span>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <span className="text-xs sm:text-sm font-semibold text-stone-900 block font-mono">
                        {formatPrice(price * qty)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Financial Breakdown */}
            <div className="border-t border-stone-100 pt-5 space-y-2.5 text-xs text-stone-500">
              <div className="flex justify-between">
                <span>المجموع الفرعي:</span>
                <span className="font-semibold text-stone-800 font-mono">{formatPrice(subtotal)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>الخصم المطبق:</span>
                  <span className="font-mono">-{formatPrice(discountAmount)}</span>
                </div>
              )}

              {hasPhysical && (
                <div className="flex justify-between">
                  <span>الشحن والتوصيل:</span>
                  <span className="font-semibold text-stone-800 font-mono">
                    {shippingFee === 0 ? 'مجاني' : formatPrice(shippingFee)}
                  </span>
                </div>
              )}

              {taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>ضريبة القيمة المضافة (VAT):</span>
                  <span className="font-semibold text-stone-800 font-mono">{formatPrice(taxAmount)}</span>
                </div>
              )}

              <div className="border-t border-stone-200/80 pt-3 flex justify-between items-center text-sm sm:text-base font-bold text-stone-900">
                <span>المبلغ الإجمالي:</span>
                <span className="text-base sm:text-lg font-mono tracking-tight text-stone-950">{formatPrice(grandTotal)}</span>
              </div>
            </div>

            {/* Delivery & Customer Info Grid */}
            <div className="border-t border-stone-100 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-stone-600">
              <div className="bg-[#f8f8fa] p-4 rounded-2xl space-y-2 border border-stone-200/60">
                <span className="font-semibold text-stone-900 block flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-stone-400" />
                  <span>بيانات المستلم</span>
                </span>
                <div className="space-y-1 pt-0.5">
                  <p className="text-stone-800 font-semibold">{customerName}</p>
                  {customerPhone && (
                    <p className="text-stone-500 font-mono dir-ltr text-right flex items-center gap-1.5 justify-end">
                      <span>{customerPhone}</span>
                      <Phone className="w-3 h-3 text-stone-400 shrink-0" />
                    </p>
                  )}
                  {customerEmail && (
                    <p className="text-stone-500 dir-ltr text-right flex items-center gap-1.5 justify-end">
                      <span>{customerEmail}</span>
                      <Mail className="w-3 h-3 text-stone-400 shrink-0" />
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-[#f8f8fa] p-4 rounded-2xl space-y-2 border border-stone-200/60">
                <span className="font-semibold text-stone-900 block flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-stone-400" />
                  <span>عنوان التوصيل</span>
                </span>
                {hasPhysical ? (
                  <div className="space-y-1 pt-0.5">
                    <p className="text-stone-800 font-semibold">{customerCity || 'العنوان المسجل لدى المتجر'}</p>
                    {customerAddress && (
                      <p className="text-stone-500 leading-relaxed">{customerAddress}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-stone-500 leading-relaxed pt-0.5">
                    تسليم رقمي فوري — متاح ومفعل مباشرة عبر حسابك في المنصة.
                  </p>
                )}
              </div>
            </div>
          </motion.section>

          {/* 5. Navigation Actions Footer */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.45 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4 print:hidden"
          >
            <Link
              to="/dashboard/orders"
              className="w-full sm:w-auto px-6 py-3 bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-semibold rounded-full transition-all shadow-xs text-center flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>متابعة الطلب في حسابي</span>
              <ChevronLeft className="w-4 h-4 rtl:rotate-0" />
            </Link>

            <button
              onClick={handlePrint}
              type="button"
              className="w-full sm:w-auto px-5 py-3 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200/90 text-xs sm:text-sm font-semibold rounded-full transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-stone-500" />
              <span>طباعة الإيصال / الفاتورة</span>
            </button>

            <Link
              to="/shop"
              className="w-full sm:w-auto px-6 py-3 bg-transparent hover:bg-stone-100/60 text-stone-600 text-xs sm:text-sm font-medium rounded-full transition-all text-center"
            >
              <span>العودة للمتجر</span>
            </Link>
          </motion.div>

        </div>
      </main>
    </div>
  );
};
