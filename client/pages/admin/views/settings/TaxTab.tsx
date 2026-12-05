import React, { useState, useEffect } from 'react';
import useSWR, { mutate } from 'swr';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Percent, ShieldCheck, Calculator, AlertCircle, Save, Loader2, CheckCircle2, 
  HelpCircle, Receipt, Building2, Coins, Scale, RefreshCw, FileText, Sparkles, 
  Info, Check, Layers, ArrowRightLeft, CreditCard, Shield, Sliders
} from 'lucide-react';
import { fetchApi } from '@client/services/api';
import { CURRENCY_CONFIG } from '@shared/currency';
import { useUi } from '@client/context/UiContext';
import { useSudoMode } from '@client/hooks/useSudoMode';

export interface TaxSettingsForm {
  taxEnabled: boolean;
  taxName: string;
  taxRate: number;
  taxType: 'PERCENTAGE' | 'FLAT';
  taxInclusion: 'EXCLUSIVE' | 'INCLUSIVE';
  applyToShipping: boolean;
  taxNumber: string;
}

const ToggleLocal = ({ active, onToggle, disabled = false }: { active: boolean, onToggle: () => void, disabled?: boolean }) => {
  return (
    <div 
      onClick={!disabled ? onToggle : undefined}
      className={`w-12 h-6.5 rounded-full transition-colors relative shadow-xs shrink-0 p-0.5 flex items-center ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      } ${active ? 'bg-indigo-600' : 'bg-slate-200 hover:bg-slate-300'}`}
    >
      <motion.div 
        layout
        transition={{ type: "spring", stiffness: 600, damping: 30 }}
        className={`w-5 h-5 rounded-full bg-white shadow-sm ${active ? 'mr-auto ml-0' : 'ml-auto mr-0'}`}
      />
    </div>
  );
};

export const TaxTab: React.FC = () => {
  const { toast } = useUi();
  const { requireSudo, SudoModal } = useSudoMode();

  const { data: settings, isLoading, error, mutate: revalidateTax } = useSWR('/admin/settings/tax', () =>
    fetchApi('/admin/settings/tax'),
    { dedupingInterval: 60000, revalidateOnFocus: false }
  );

  const [form, setForm] = useState<TaxSettingsForm>({
    taxEnabled: true,
    taxName: 'ضريبة القيمة المضافة (VAT)',
    taxRate: 15.0,
    taxType: 'PERCENTAGE',
    taxInclusion: 'EXCLUSIVE',
    applyToShipping: false,
    taxNumber: '310123456700003'
  });

  const [isSaving, setIsSaving] = useState(false);

  // Live Simulator state
  const [simSubtotal, setSimSubtotal] = useState<number>(100);
  const [simShipping, setSimShipping] = useState<number>(25);

  useEffect(() => {
    if (settings) {
      setForm({
        taxEnabled: settings.taxEnabled ?? true,
        taxName: settings.taxName || 'ضريبة القيمة المضافة (VAT)',
        taxRate: Number(settings.taxRate) || 15.0,
        taxType: settings.taxType === 'FLAT' ? 'FLAT' : 'PERCENTAGE',
        taxInclusion: settings.taxInclusion === 'INCLUSIVE' ? 'INCLUSIVE' : 'EXCLUSIVE',
        applyToShipping: !!settings.applyToShipping,
        taxNumber: settings.taxNumber || ''
      });
    }
  }, [settings]);

  // Live Simulation Calculations
  const calculateSim = () => {
    const subtotal = Math.max(0, Number(simSubtotal) || 0);
    const shipping = Math.max(0, Number(simShipping) || 0);

    if (!form.taxEnabled || form.taxRate <= 0) {
      return {
        taxable: 0,
        taxAmount: 0,
        grandTotal: subtotal + shipping,
        notes: 'التحصيل الضريبي معطل حالياً. لن تتم إضافة أية رسوم ضريبية عند الشراء.'
      };
    }

    const taxableBase = subtotal + (form.applyToShipping ? shipping : 0);
    let rawTax = 0;

    if (form.taxInclusion === 'INCLUSIVE') {
      if (form.taxType === 'PERCENTAGE') {
        rawTax = taxableBase - (taxableBase / (1 + (form.taxRate / 100)));
      } else {
        rawTax = Math.min(taxableBase, form.taxRate);
      }
      const taxAmount = Math.round((rawTax + Number.EPSILON) * 100) / 100;
      const grandTotal = subtotal + shipping;
      return {
        taxable: taxableBase,
        taxAmount,
        grandTotal,
        notes: 'الأسعار معلنة شاملة للضريبة. يتم تبيان قيمة الضريبة توضيحياً بالفاتورة دون زيادة على الإجمالي.'
      };
    } else {
      if (form.taxType === 'PERCENTAGE') {
        rawTax = (taxableBase * form.taxRate) / 100;
      } else {
        rawTax = form.taxRate;
      }
      const taxAmount = Math.round((rawTax + Number.EPSILON) * 100) / 100;
      const grandTotal = subtotal + shipping + taxAmount;
      return {
        taxable: taxableBase,
        taxAmount,
        grandTotal,
        notes: 'الضريبة غير شاملة. تُحسب وتُضاف كبند مستقل فوق إجمالي المنتجات ورسوم التوصيل.'
      };
    }
  };

  const simResult = calculateSim();

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSaving) return;

    try {
      setIsSaving(true);
      window.dispatchEvent(new CustomEvent('admin-settings-save-start'));

      // Trigger Sudo Mode Security Verification
      const sudoToken = await requireSudo(form);

      await fetchApi('/admin/settings/tax', {
        method: 'POST',
        headers: {
          'x-sudo-token': sudoToken
        },
        body: JSON.stringify(form)
      });

      toast('تم حفظ وإعادة تعيين القواعد الضريبية بنجاح!', 'success');
      mutate('/admin/settings/tax');
    } catch (err: any) {
      if (err.message !== 'Sudo verification cancelled') {
        toast(err.message || 'حدث خطأ أثناء حفظ الإعدادات', 'error');
      }
    } finally {
      setIsSaving(false);
      window.dispatchEvent(new CustomEvent('admin-settings-save-end'));
    }
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[350px] gap-4 p-8 text-center" dir="rtl">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div>
          <h4 className="text-sm font-black text-slate-900">تعذر تحميل بيانات المركز الضريبي</h4>
          <p className="text-xs font-bold text-slate-500 mt-1">{error.message || 'حدث خطأ غير متوقع أثناء الجلب'}</p>
        </div>
        <button
          type="button"
          onClick={() => revalidateTax()}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[350px] gap-3">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-xs font-bold text-slate-500">جاري تحميل إعدادات المركز الضريبي...</p>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-8" 
      dir="rtl"
    >
      <SudoModal />

      {/* Hidden save button triggered programmatically by SettingsLayout global save button */}
      <button id="tab-save-button" onClick={handleSubmit} disabled={isSaving} className="hidden" type="button">
        حفظ التغييرات
      </button>

      {/* Tab Header - Clean Uniform Dashboard Style */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/60 pb-6">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Percent className="w-5 h-5" />
            </div>
            المركز الضريبي والنظام المالي
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-semibold">
            ضبط المعايير الضريبية، المسمى الرسمي، الرقم الضريبي، ونموذج احتساب الفواتير.
          </p>
        </div>

        <div>
          {form.taxEnabled ? (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              التحصيل الضريبي مفعّل
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              التحصيل متوقف
            </span>
          )}
        </div>
      </div>

      {/* Streamlined Compliance Banner */}
      <div className="bg-slate-50/80 rounded-2xl p-4 sm:p-5 border border-slate-200/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs text-indigo-600">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-900">محرك التطبيق الضريبي المباشر</h4>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              تُطبق القواعد المعرفة أدناه فوراً على السلة، الفواتير، وبوابات الدفع الإلكتروني.
            </p>
          </div>
        </div>
        <div className="text-xs font-semibold text-slate-600 bg-white px-3 py-1.5 rounded-lg border border-slate-200/80 shrink-0 flex items-center gap-2">
          <Scale className="w-3.5 h-3.5 text-indigo-500" />
          موثق بالسجل الأمني
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Settings Panel */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Tax Master Activation Card */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  form.taxEnabled ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' : 'bg-slate-100 text-slate-400 border border-slate-200'
                }`}>
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">تفعيل النظام الضريبي</h4>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    تفعيل أو تجميد احتساب وتطبيق الضرائب على جميع المبيعات
                  </p>
                </div>
              </div>
              <ToggleLocal 
                active={form.taxEnabled} 
                onToggle={() => setForm(f => ({ ...f, taxEnabled: !f.taxEnabled }))} 
              />
            </div>
          </div>

          {/* Official Parameters & Legal Info Card */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <Receipt className="w-4 h-4 text-indigo-600" />
              <h4 className="text-sm font-bold text-slate-900">البيانات والمعايير الرسمية</h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Tax Name */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  اسم المسمى الضريبي <span className="text-slate-400 font-medium">(يظهر بالفاتورة)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-3.5 flex items-center pointer-events-none text-slate-400">
                    <FileText className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={form.taxName}
                    onChange={e => setForm(f => ({ ...f, taxName: e.target.value }))}
                    placeholder="مثال: ضريبة القيمة المضافة (VAT)"
                    className="w-full bg-white border border-slate-200 rounded-xl pr-10 pl-4 py-2.5 text-xs font-semibold text-slate-900 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/5 outline-none transition-all hover:border-slate-300"
                  />
                </div>
              </div>

              {/* Tax Number */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  الرقم الضريبي للمنشأة <span className="text-slate-400 font-medium">(TRN)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-3.5 flex items-center pointer-events-none text-slate-400">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={form.taxNumber}
                    onChange={e => setForm(f => ({ ...f, taxNumber: e.target.value }))}
                    placeholder="310123456700003"
                    className="w-full bg-white border border-slate-200 rounded-xl pr-10 pl-4 py-2.5 text-xs font-bold text-slate-900 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/5 outline-none transition-all hover:border-slate-300 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Tax Type Switcher */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  نوع الضريبة
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/60">
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, taxType: 'PERCENTAGE' }))}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      form.taxType === 'PERCENTAGE'
                        ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    نسبة مئوية (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, taxType: 'FLAT' }))}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      form.taxType === 'FLAT'
                        ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    مبلغ ثابت ({CURRENCY_CONFIG.symbol})
                  </button>
                </div>
              </div>

              {/* Tax Rate Value Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  {form.taxType === 'PERCENTAGE' ? 'نسبة الضريبة (%)' : `قيمة الضريبة الثابتة (${CURRENCY_CONFIG.symbol})`}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.taxRate}
                    onChange={e => setForm(f => ({ ...f, taxRate: parseFloat(e.target.value) || 0 }))}
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/5 outline-none transition-all hover:border-slate-300"
                  />
                  <span className="absolute inset-y-0 left-3.5 flex items-center text-xs font-bold text-slate-400 pointer-events-none">
                    {form.taxType === 'PERCENTAGE' ? '%' : CURRENCY_CONFIG.symbol}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Tax Inclusion Model & Rules Card */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs space-y-5">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <Layers className="w-4 h-4 text-indigo-600" />
              <h4 className="text-sm font-bold text-slate-900">نموذج الاحتساب والتطبيقات</h4>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-800">
                طريقة احتساب وعرض الضريبة
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Exclusive Option */}
                <div
                  onClick={() => setForm(f => ({ ...f, taxInclusion: 'EXCLUSIVE' }))}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    form.taxInclusion === 'EXCLUSIVE'
                      ? 'border-indigo-600 bg-indigo-50/30 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        form.taxInclusion === 'EXCLUSIVE' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                      }`}>
                        {form.taxInclusion === 'EXCLUSIVE' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                      <span className="text-xs font-bold text-slate-900">غير شاملة (Exclusive)</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700">
                      + إضافية
                    </span>
                  </div>
                  <p className="text-[11.5px] font-medium text-slate-500 leading-relaxed">
                    تُحسب الضريبة وتُضاف كبند مستقل فوق إجمالي المشتريات والتوصيل عند الدفع.
                  </p>
                </div>

                {/* Inclusive Option */}
                <div
                  onClick={() => setForm(f => ({ ...f, taxInclusion: 'INCLUSIVE' }))}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    form.taxInclusion === 'INCLUSIVE'
                      ? 'border-indigo-600 bg-indigo-50/30 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        form.taxInclusion === 'INCLUSIVE' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                      }`}>
                        {form.taxInclusion === 'INCLUSIVE' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                      <span className="text-xs font-bold text-slate-900">شاملة الضريبة (Inclusive)</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700">
                      متضمنة
                    </span>
                  </div>
                  <p className="text-[11.5px] font-medium text-slate-500 leading-relaxed">
                    أسعار المنتجات معلنة شاملة للضريبة، وتستخرج قيمتها توضيحياً بالفاتورة.
                  </p>
                </div>
              </div>
            </div>

            {/* Shipping Tax Toggle */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h5 className="text-xs font-bold text-slate-900">تطبيق الضريبة على الشحن والتوصيل</h5>
                <p className="text-[11.5px] font-medium text-slate-500 mt-0.5">إخضاع رسوم الشحن والتوصيل لاحتساب الضريبة</p>
              </div>
              <ToggleLocal 
                active={form.applyToShipping} 
                onToggle={() => setForm(f => ({ ...f, applyToShipping: !f.applyToShipping }))} 
              />
            </div>
          </div>
        </div>

        {/* Live Calculation Simulator Sandbox */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-28">
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                <Calculator className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">محاكي الاحتساب اللحظي</h4>
                <p className="text-xs text-slate-500 font-medium">تجربة ومعاينة نتائج القواعد الضريبية</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  المشتريات التجريبية ({CURRENCY_CONFIG.symbol})
                </label>
                <input
                  type="number"
                  min="0"
                  value={simSubtotal}
                  onChange={e => setSimSubtotal(Number(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-indigo-600 transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  رسوم الشحن التجريبية ({CURRENCY_CONFIG.symbol})
                </label>
                <input
                  type="number"
                  min="0"
                  value={simShipping}
                  onChange={e => setSimShipping(Number(e.target.value) || 0)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-indigo-600 transition-all"
                />
              </div>
            </div>

            {/* Simulated Receipt Component */}
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-2.5 text-xs">
              <div className="flex justify-between items-center text-slate-600">
                <span className="font-medium">المجموع الفرعي:</span>
                <span className="font-bold text-slate-900">{simSubtotal.toFixed(2)} {CURRENCY_CONFIG.symbol}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span className="font-medium">رسوم التوصيل:</span>
                <span className="font-bold text-slate-900">{simShipping.toFixed(2)} {CURRENCY_CONFIG.symbol}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span className="font-medium">الوعاء الخاضع للضريبة:</span>
                <span className="font-bold text-slate-900">{simResult.taxable.toFixed(2)} {CURRENCY_CONFIG.symbol}</span>
              </div>
              <div className="flex justify-between items-center text-indigo-700 pt-1.5 border-t border-slate-200/60 font-semibold">
                <span>
                  {form.taxName || 'الضريبة'} ({form.taxType === 'PERCENTAGE' ? `${form.taxRate}%` : `${form.taxRate} ${CURRENCY_CONFIG.symbol}`}):
                </span>
                <span className="font-bold text-indigo-700">{simResult.taxAmount.toFixed(2)} {CURRENCY_CONFIG.symbol}</span>
              </div>
              <div className="flex justify-between items-center text-sm font-black text-slate-900 pt-2 border-t border-slate-300/80">
                <span>المجموع المستحق النهائي:</span>
                <span className="text-emerald-600 font-bold">{simResult.grandTotal.toFixed(2)} {CURRENCY_CONFIG.symbol}</span>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-[11.5px] font-medium text-slate-600 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{simResult.notes}</span>
            </div>
          </div>
        </div>
      </form>
    </motion.div>
  );
};


