import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { 
  CreditCard, 
  Save, 
  Banknote, 
  Loader2, 
  ShieldAlert, 
  ShieldCheck, 
  CheckCircle2, 
  RefreshCw, 
  Key, 
  Lock, 
  Eye, 
  EyeOff, 
  Globe, 
  HelpCircle, 
  ExternalLink,
  Sparkles,
  Info,
  Check,
  Copy,
  Zap,
  Building2
} from 'lucide-react';
import { useUi } from '../../../../context/UiContext.js';
import { fetchApi } from '../../../../services/api.js';
import { useSudoMode } from '../../../../hooks/useSudoMode.js';
import { motion, AnimatePresence } from 'motion/react';

const ToggleSwitch = ({ 
  active, 
  onToggle, 
  disabled = false,
  activeColor = 'bg-brand-accent'
}: { 
  active: boolean; 
  onToggle: () => void; 
  disabled?: boolean;
  activeColor?: string;
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={!disabled ? onToggle : undefined}
      disabled={disabled}
      className={`w-13 h-7 rounded-full transition-all relative shrink-0 p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/40 ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      } ${active ? activeColor : 'bg-slate-300 hover:bg-slate-400/80'}`}
    >
      <motion.div 
        layout
        transition={{ type: "spring", stiffness: 600, damping: 30 }}
        className={`w-6 h-6 rounded-full bg-white shadow-md flex items-center justify-center ${
          active ? 'mr-auto' : 'ml-auto'
        }`}
      >
        {active ? (
          <Check className="w-3.5 h-3.5 text-brand-accent stroke-[3]" />
        ) : (
          <div className="w-2 h-2 rounded-full bg-slate-300" />
        )}
      </motion.div>
    </button>
  );
};

export const PaymentGateways = () => {
  const [formData, setFormData] = useState<any>({
    enableCod: true,
    enablePaypal: true,
    paypalMode: 'sandbox',
    paypalClientId: '',
    paypalClientSecret: '',
    paypalWebhookId: '',
    hasClientSecret: false,
    enableCybersource: false,
    cybersourceMode: 'test',
    cybersourceMerchantId: '',
    cybersourceKeyId: '',
    cybersourceSecretKey: '',
    cybersourceProfileId: '',
    hasCybersourceSecretKey: false
  });
  const [isSaving, setIsSaving] = useState(false);
  const [showPaypalSecret, setShowPaypalSecret] = useState(false);
  const [showCyberSecret, setShowCyberSecret] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const { toast } = useUi();
  const { requireSudo, SudoModal } = useSudoMode();

  const { data: settingsData, isLoading, error, mutate } = useSWR(
    '/admin/settings/payment?fields=enableCod,enablePaypal,paypalMode,paypalClientId,paypalWebhookId,hasClientSecret,enableCybersource,cybersourceMode,cybersourceMerchantId,cybersourceKeyId,cybersourceProfileId,hasCybersourceSecretKey,hasCybersourceSecret',
    () => fetchApi('/admin/settings/payment?fields=enableCod,enablePaypal,paypalMode,paypalClientId,paypalWebhookId,hasClientSecret,enableCybersource,cybersourceMode,cybersourceMerchantId,cybersourceKeyId,cybersourceProfileId,hasCybersourceSecretKey,hasCybersourceSecret'),
    { 
      dedupingInterval: 60000,
      revalidateOnFocus: false,
      revalidateIfStale: false
    }
  );

  useEffect(() => {
    if (settingsData) {
      setFormData((prev: any) => ({
        ...prev,
        enableCod: settingsData.enableCod ?? prev.enableCod,
        enablePaypal: settingsData.enablePaypal ?? prev.enablePaypal,
        paypalMode: settingsData.paypalMode ?? prev.paypalMode,
        paypalClientId: settingsData.paypalClientId ?? prev.paypalClientId,
        paypalWebhookId: settingsData.paypalWebhookId ?? prev.paypalWebhookId,
        hasClientSecret: Boolean(settingsData.hasClientSecret),
        enableCybersource: settingsData.enableCybersource ?? prev.enableCybersource,
        cybersourceMode: settingsData.cybersourceMode ?? prev.cybersourceMode,
        cybersourceMerchantId: settingsData.cybersourceMerchantId ?? prev.cybersourceMerchantId,
        cybersourceKeyId: settingsData.cybersourceKeyId ?? prev.cybersourceKeyId,
        cybersourceProfileId: settingsData.cybersourceProfileId ?? prev.cybersourceProfileId,
        hasCybersourceSecretKey: Boolean(settingsData.hasCybersourceSecretKey || settingsData.hasCybersourceSecret)
      }));
    }
  }, [settingsData]);

  const updateField = (field: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  const copyToClipboard = (text: string, fieldId: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    toast('تم نسخ النص إلى الحافظة', 'success');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    window.dispatchEvent(new CustomEvent('admin-settings-save-start'));
    try {
      const payload: any = { ...formData };
      
      // If secrets are empty or untouched, exclude them to preserve existing database keys
      if (!payload.paypalClientSecret || !payload.paypalClientSecret.trim()) {
        delete payload.paypalClientSecret;
      }
      if (!payload.cybersourceSecretKey || !payload.cybersourceSecretKey.trim()) {
        delete payload.cybersourceSecretKey;
      }

      const sudoToken = await requireSudo(payload);
      
      await fetchApi('/admin/settings/payment', {
        method: 'PATCH',
        headers: {
          'x-sudo-token': sudoToken
        },
        body: JSON.stringify(payload)
      });
      toast('تم حفظ إعدادات الدفع بنجاح', 'success');
      
      // Clear entered raw secret values in local form state while retaining their saved status
      setFormData((prev: any) => ({
        ...prev,
        paypalClientSecret: '',
        cybersourceSecretKey: '',
        hasClientSecret: payload.paypalClientSecret ? true : prev.hasClientSecret,
        hasCybersourceSecretKey: payload.cybersourceSecretKey ? true : prev.hasCybersourceSecretKey
      }));

      await mutate();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('payment-settings-updated'));
        window.dispatchEvent(new CustomEvent('global-cache-cleared'));
      }
    } catch (err: any) {
      if (err.message !== 'Sudo verification cancelled') {
        toast(err.message || 'حدث خطأ أثناء الحفظ', 'error');
      }
    } finally {
      setIsSaving(false);
      window.dispatchEvent(new CustomEvent('admin-settings-save-end'));
    }
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] gap-4 p-8 text-center bg-white rounded-3xl border border-slate-200/80 shadow-sm" dir="rtl">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shadow-xs">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div className="max-w-md">
          <h4 className="text-base font-black text-slate-900">تعذر تحميل بيانات بوابات الدفع</h4>
          <p className="text-xs font-semibold text-slate-500 mt-1.5 leading-relaxed">{error.message || 'حدث خطأ أثناء الاتصال بالخادم'}</p>
        </div>
        <button
          type="button"
          onClick={() => mutate()}
          className="flex items-center gap-2 px-5 py-2.5 bg-brand-accent text-white rounded-xl text-xs font-bold hover:bg-brand-accent/90 transition-all shadow-sm cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12 bg-white rounded-3xl border border-slate-200/80">
        <Loader2 className="w-9 h-9 animate-spin text-brand-accent" />
        <span className="text-xs font-bold text-slate-500 mt-3">جاري تحميل إعدادات بوابات الدفع...</span>
      </div>
    );
  }

  const activeGatewaysCount = [formData.enableCod, formData.enablePaypal, formData.enableCybersource].filter(Boolean).length;

  return (
    <>
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="space-y-8"
        dir="rtl"
      >
        {/* Top Header Card with Quick Stats */}
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-xs relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-brand-accent/10 text-brand-accent flex items-center justify-center shrink-0 border border-brand-accent/20">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                    بوابات الدفع الإلكتروني والبطاقات
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium">
                    إدارة قنوات التحصيل والدفع المباشر، المفاتيح الأمنية، وبيئات العمل (Sandbox / Live).
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Summary Pill & Save Trigger */}
            <div className="flex items-center gap-3 self-start lg:self-center">
              <div className="flex items-center gap-2 px-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-2xl text-xs font-bold text-slate-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{activeGatewaysCount} من 3 بوابات مفعلة</span>
              </div>
              
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-2 px-5 py-2.5 bg-brand-accent hover:bg-brand-accent/90 text-white rounded-2xl text-xs font-bold transition-all shadow-sm hover:shadow-md disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>حفظ التعديلات</span>
                  </>
                )}
              </button>
            </div>
          </div>
          
          <button id="tab-save-button" onClick={handleSave} disabled={isSaving} className="hidden">حفظ</button>
        </div>

        {/* Gateway Selection Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Arab Bank CyberSource Card */}
          <div className={`p-6 rounded-3xl border transition-all relative flex flex-col justify-between ${
            formData.enableCybersource 
              ? 'border-emerald-300 bg-emerald-50/40 shadow-sm shadow-emerald-100/60 ring-1 ring-emerald-400/30' 
              : 'border-slate-200/80 bg-white hover:border-slate-300 shadow-xs'
          }`}>
            <div>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  formData.enableCybersource ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30' : 'bg-slate-100 text-slate-500'
                }`}>
                  <Building2 className="w-6 h-6" />
                </div>
                <ToggleSwitch 
                  active={formData.enableCybersource} 
                  onToggle={() => updateField('enableCybersource', !formData.enableCybersource)}
                  activeColor="bg-emerald-600"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <h4 className="font-black text-sm text-slate-900">البنك العربي (CyberSource)</h4>
                  {formData.enableCybersource && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      formData.cybersourceMode === 'live'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}>
                      {formData.cybersourceMode === 'live' ? 'Live' : 'Test'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  الدفع المباشر بالبطاقات (Visa / Mastercard / Apple Pay) مع دعم المصادقة البنكية 3D Secure.
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
              <span className={formData.enableCybersource ? 'text-emerald-700' : 'text-slate-400'}>
                {formData.enableCybersource ? '✓ جاهزة لاستقبال البطاقات' : 'معطلة حالياً'}
              </span>
              <span className="text-[10px] font-mono text-slate-400">REST API</span>
            </div>
          </div>

          {/* PayPal Card */}
          <div className={`p-6 rounded-3xl border transition-all relative flex flex-col justify-between ${
            formData.enablePaypal 
              ? 'border-blue-300 bg-blue-50/40 shadow-sm shadow-blue-100/60 ring-1 ring-blue-400/30' 
              : 'border-slate-200/80 bg-white hover:border-slate-300 shadow-xs'
          }`}>
            <div>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  formData.enablePaypal ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30' : 'bg-slate-100 text-slate-500'
                }`}>
                  <Globe className="w-6 h-6" />
                </div>
                <ToggleSwitch 
                  active={formData.enablePaypal} 
                  onToggle={() => updateField('enablePaypal', !formData.enablePaypal)}
                  activeColor="bg-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <h4 className="font-black text-sm text-slate-900">بوابة (PayPal)</h4>
                  {formData.enablePaypal && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      formData.paypalMode === 'live'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}>
                      {formData.paypalMode === 'live' ? 'Live' : 'Sandbox'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  استقبال المدفوعات العالمية عبر حسابات PayPal وبطاقات الائتمان الدولية.
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
              <span className={formData.enablePaypal ? 'text-blue-700' : 'text-slate-400'}>
                {formData.enablePaypal ? '✓ مفعلة للمتجر' : 'معطلة حالياً'}
              </span>
              <span className="text-[10px] font-mono text-slate-400">PayPal JS SDK</span>
            </div>
          </div>

          {/* Cash on Delivery Card */}
          <div className={`p-6 rounded-3xl border transition-all relative flex flex-col justify-between ${
            formData.enableCod 
              ? 'border-indigo-300 bg-indigo-50/40 shadow-sm shadow-indigo-100/60 ring-1 ring-indigo-400/30' 
              : 'border-slate-200/80 bg-white hover:border-slate-300 shadow-xs'
          }`}>
            <div>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  formData.enableCod ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30' : 'bg-slate-100 text-slate-500'
                }`}>
                  <Banknote className="w-6 h-6" />
                </div>
                <ToggleSwitch 
                  active={formData.enableCod} 
                  onToggle={() => updateField('enableCod', !formData.enableCod)}
                  activeColor="bg-indigo-600"
                />
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-sm text-slate-900">الدفع عند الاستلام (COD)</h4>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  السماح للزبائن بالدفع نقداً لمندوب الشحن والتوصيل عند استلام المنتجات المادية.
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
              <span className={formData.enableCod ? 'text-indigo-700' : 'text-slate-400'}>
                {formData.enableCod ? '✓ مفعلة للمنتجات المادية' : 'معطلة حالياً'}
              </span>
              <span className="text-[10px] font-bold text-slate-400">Manual Cash</span>
            </div>
          </div>
        </div>

        {/* CyberSource Detailed Settings Section */}
        <AnimatePresence>
          {formData.enableCybersource && (
            <motion.div
              initial={{ opacity: 0, y: -12, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -12, height: 0 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden"
            >
              <div className="p-6 sm:p-8 bg-white border border-emerald-200/90 rounded-3xl shadow-xs space-y-7 relative">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-base font-black text-slate-900">
                        إعدادات ربط البنك العربي (CyberSource Unified Checkout)
                      </h4>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        قم بإدخال بيانات اعتماد الـ REST API الصادرة من بوابة CyberSource الرسمية.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                      PCI-DSS SAQ A Compliant
                    </span>
                  </div>
                </div>

                {/* Form Inputs Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Mode Selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      بيئة العمل (Mode) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.cybersourceMode || 'test'}
                      onChange={(e) => updateField('cybersourceMode', e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 text-xs font-bold text-slate-900 transition-all outline-none"
                    >
                      <option value="test">🧪 بيئة الاختبار (Test / Sandbox)</option>
                      <option value="live">🚀 بيئة الإنتاج المباشرة (Live / Production)</option>
                    </select>
                    <p className="text-[11px] text-slate-400 font-medium">
                      اختر &quot;Live&quot; فقط عند تفعيل الحساب الفعلي والمباشر من البنك العربي.
                    </p>
                  </div>

                  {/* Merchant ID */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-800">
                        معرف التاجر (Merchant ID) <span className="text-rose-500">*</span>
                      </label>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        value={formData.cybersourceMerchantId || ''}
                        onChange={(e) => updateField('cybersourceMerchantId', e.target.value)}
                        placeholder="e.g. your_merchant_id"
                        className="w-full px-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 text-xs font-bold text-slate-900 font-mono transition-all outline-none text-left"
                        dir="ltr"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">
                      اسم الحساب أو معرف التاجر المسجل في CyberSource.
                    </p>
                  </div>

                  {/* Key ID */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      معرف المفتاح (Key ID / Serial Number) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formData.cybersourceKeyId || ''}
                        onChange={(e) => updateField('cybersourceKeyId', e.target.value)}
                        placeholder="e.g. 7c9d...b14"
                        className="w-full px-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 text-xs font-bold text-slate-900 font-mono transition-all outline-none text-left"
                        dir="ltr"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 font-medium">
                      المعرف التسلسلي لمفتاح الـ REST API المنشأ في لوحة CyberSource.
                    </p>
                  </div>

                  {/* Shared Secret Key */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-slate-800">
                        المفتاح السري المشترك (Shared Secret Key) <span className="text-rose-500">*</span>
                      </label>
                      {formData.hasCybersourceSecretKey && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-lg">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          محفوظ ومحمي
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showCyberSecret ? "text" : "password"}
                        value={formData.cybersourceSecretKey || ''}
                        onChange={(e) => updateField('cybersourceSecretKey', e.target.value)}
                        placeholder={formData.hasCybersourceSecretKey ? '••••••••••••••••••••••••••••••••' : 'أدخل Shared Secret Key'}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 text-xs font-bold text-slate-900 font-mono transition-all outline-none text-left"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCyberSecret(!showCyberSecret)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer transition-colors"
                      >
                        {showCyberSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {formData.hasCybersourceSecretKey 
                        ? '✓ المفتاح السري محفوظ في الخادم. اتركه فارغاً للإبقاء عليه دون تغيير.'
                        : 'المفتاح السري المستخدم في توقيع الـ HTTP Signatures وتأمين الاتصال.'}
                    </p>
                  </div>
                </div>

                {/* Instructions & Help Banner */}
                <div className="p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl text-xs text-emerald-950 space-y-2">
                  <div className="font-black flex items-center gap-2 text-emerald-900">
                    <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>توجيهات وإرشادات بوابة البنك العربي (CyberSource):</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1.5 text-emerald-900/90 leading-relaxed font-medium">
                    <li>
                      <strong>بيئة الاختبار (Test Mode):</strong> يتم الاتصال بنقطة النهاية <code className="bg-emerald-100/80 px-1.5 py-0.5 rounded text-[11px] font-mono">apitest.cybersource.com</code> لاختبار تجربة الدفع بأمان.
                    </li>
                    <li>
                      <strong>بيئة العمل الحية (Live Mode):</strong> يتطلب تفعيل الحساب الحقيقي من البنك العربي وإرفاق الطرفيات البنكية لحساب التاجر.
                    </li>
                  </ul>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PayPal Detailed Settings Section */}
        <AnimatePresence>
          {formData.enablePaypal && (
            <motion.div
              initial={{ opacity: 0, y: -12, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -12, height: 0 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden"
            >
              <div className="p-6 sm:p-8 bg-white border border-blue-200/90 rounded-3xl shadow-xs space-y-7 relative">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-700 border border-blue-200/80 flex items-center justify-center shrink-0">
                      <Globe className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-base font-black text-slate-900">
                        إعدادات ربط حساب PayPal
                      </h4>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        قم بإدخال بيانات تطبيق PayPal Developer لاستقبال المدفوعات الدولية.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold px-3 py-1 rounded-xl bg-blue-50 text-blue-800 border border-blue-200">
                      PayPal Smart Buttons
                    </span>
                  </div>
                </div>

                {/* Form Inputs Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Mode */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      بيئة العمل (Mode) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.paypalMode || 'sandbox'}
                      onChange={(e) => updateField('paypalMode', e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 text-xs font-bold text-slate-900 transition-all outline-none"
                    >
                      <option value="sandbox">🧪 بيئة الاختبار (Sandbox)</option>
                      <option value="live">🚀 بيئة الإنتاج المباشرة (Live)</option>
                    </select>
                    <p className="text-[11px] text-slate-400 font-medium">
                      بيئة الاختبار تتيح فحص الدفع باستخدام حسابات تجريبية من PayPal Developer.
                    </p>
                  </div>

                  {/* Client ID */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Client ID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.paypalClientId || ''}
                      onChange={(e) => updateField('paypalClientId', e.target.value)}
                      placeholder="PayPal REST App Client ID"
                      className="w-full px-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 text-xs font-bold text-slate-900 font-mono transition-all outline-none text-left"
                      dir="ltr"
                    />
                    <p className="text-[11px] text-slate-400 font-medium">
                      معرف التطبيق العام من لوحة PayPal Developer Apps.
                    </p>
                  </div>

                  {/* Client Secret */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-slate-800">
                        Client Secret <span className="text-rose-500">*</span>
                      </label>
                      {formData.hasClientSecret && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-lg">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          محفوظ ومحمي
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showPaypalSecret ? "text" : "password"}
                        value={formData.paypalClientSecret || ''}
                        onChange={(e) => updateField('paypalClientSecret', e.target.value)}
                        placeholder={formData.hasClientSecret ? '••••••••••••••••••••••••••••••••' : 'أدخل PayPal Client Secret'}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 text-xs font-bold text-slate-900 font-mono transition-all outline-none text-left"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPaypalSecret(!showPaypalSecret)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer transition-colors"
                      >
                        {showPaypalSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {formData.hasClientSecret 
                        ? '✓ المفتاح السري محفوظ في الخادم. اتركه فارغاً للإبقاء عليه دون تغيير.'
                        : 'المفتاح السري الخاص بالتطبيق للتحقق من المعاملات.'}
                    </p>
                  </div>

                  {/* Webhook ID */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Webhook ID <span className="text-slate-400 font-normal">(اختياري)</span>
                    </label>
                    <input
                      type="text"
                      value={formData.paypalWebhookId || ''}
                      onChange={(e) => updateField('paypalWebhookId', e.target.value)}
                      placeholder="PayPal Webhook ID"
                      className="w-full px-4 py-3 bg-slate-50/60 border border-slate-200 rounded-2xl focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 text-xs font-bold text-slate-900 font-mono transition-all outline-none text-left"
                      dir="ltr"
                    />
                    <p className="text-[11px] text-slate-400 font-medium">
                      معرف الـ Webhook لمزامنة تحديثات المعاملات تلقائياً.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Security & Compliance Footer Card */}
        <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-slate-600">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-xs shrink-0">
              <Lock className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <span className="font-black text-slate-800 block">حماية مشفرة ومصادقة إدارية (Sudo Mode)</span>
              <span className="text-[11px] text-slate-500">
                جميع المفاتيح السرية يتم تشفيرها وتخزينها بأمان تام مع طلب تأكيد المدير قبل التعديل.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2.5 bg-brand-accent hover:bg-brand-accent/90 text-white rounded-2xl text-xs font-bold transition-all shadow-xs cursor-pointer shrink-0"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>حفظ الإعدادات</span>
          </button>
        </div>
      </motion.div>
      <SudoModal />
    </>
  );
};

