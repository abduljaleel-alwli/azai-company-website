import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { adminService } from '@client/services/adminService';
import { fetchApi } from '@client/services/api';
import { useUi } from '@client/context/UiContext';
import { CirclePower, AlertTriangle, UserX, StopCircle, CreditCard, Banknote, Truck, MonitorOff, Save, RefreshCw, Trash2, Flame, Sparkles, Database, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { preventNonNumericInput, preventNonNumericPaste } from '@client/lib/utils';
import { CURRENCY_CONFIG } from '@shared/currency';
import { useSudoMode } from '@client/hooks/useSudoMode';

const ToggleLocal = ({ active, onToggle, danger = false }: { active: boolean, onToggle: () => void, danger?: boolean }) => {
  return (
    <div 
      onClick={onToggle}
      className={`w-12 h-6 rounded-full cursor-pointer transition-colors relative shadow-inner shrink-0 ${active ? (danger ? 'bg-rose-500' : 'bg-emerald-500') : 'bg-slate-300'}`}
    >
      <motion.div 
        layout
        transition={{ type: "spring", stiffness: 700, damping: 30 }}
        className={`w-5 h-5 rounded-full bg-white absolute top-0.5 shadow-sm ${active ? 'left-0.5' : 'right-0.5'}`}
      />
    </div>
  )
}

export const ControlCenter: React.FC = () => {
  const { toast } = useUi();
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { requireSudo, SudoModal } = useSudoMode();
  
  const [formData, setFormData] = useState<any>({
    maintenanceMode: false, maintenanceMessage: '',
    allowNewRegistrations: true, pauseOrders: false,
    globalShippingFee: 0.0, freeShippingThreshold: 0.0,
    isFreeShippingThresholdEnabled: false
  });

  const { data: settingsData, isLoading: isLoadingSettings, mutate } = useSWR(
    '/admin/settings?fields=maintenanceMode,maintenanceMessage,allowNewRegistrations,pauseOrders,globalShippingFee,freeShippingThreshold,isFreeShippingThresholdEnabled',
    () => adminService.getSettings(['maintenanceMode', 'maintenanceMessage', 'allowNewRegistrations', 'pauseOrders', 'globalShippingFee', 'freeShippingThreshold', 'isFreeShippingThresholdEnabled']),
    { dedupingInterval: 60000 }
  );

  useEffect(() => {
    if (settingsData) {
      setFormData((prev: any) => ({ ...prev, ...settingsData }));
    }
  }, [settingsData]);

  const [isClearingCache, setIsClearingCache] = useState(false);
  const [clearedStats, setClearedStats] = useState<string[] | null>(null);

  const handleClearGlobalCache = async () => {
    if (isClearingCache) return;
    try {
      const confirmed = window.confirm("تحذير: هل أنت متأكد من رغبتك في حذف كل التخزين المؤقت (Cache) للموقع بالكامل؟ سيتم مسح كاش الإعدادات، المنتجات، التصنيفات، الضرائب، والتحليلات بالكامل ليعود الموقع نظيفاً بنسبة 100%.");
      if (!confirmed) return;

      setIsClearingCache(true);
      await requireSudo({ action: "CLEAR_GLOBAL_CACHE" });

      const res = await adminService.clearGlobalCache();
      setClearedStats(res.clearedCaches || []);
      toast.success("تم تفريغ وحذف التخزين المؤقت (Caching) بالكامل للنظام بنجاح!");
      mutate();
    } catch (err: any) {
      if (err.message !== "Sudo verification cancelled") {
        toast.error(err.message || "فشل تفريغ التخزين المؤقت");
      }
    } finally {
      setIsClearingCache(false);
    }
  };

  const updateField = (field: string, value: any) => setFormData((prev: any) => ({ ...prev, [field]: value }));

  const initiateSave = () => {
    handleSave();
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    window.dispatchEvent(new CustomEvent('admin-settings-save-start'));
    try {
      const payload = {
        maintenanceMode: formData.maintenanceMode,
        maintenanceMessage: formData.maintenanceMessage,
        allowNewRegistrations: formData.allowNewRegistrations,
        pauseOrders: formData.pauseOrders,
        globalShippingFee: formData.globalShippingFee,
        freeShippingThreshold: formData.freeShippingThreshold,
        isFreeShippingThresholdEnabled: formData.isFreeShippingThresholdEnabled
      };
      const sudoToken = await requireSudo(payload);
      
      await fetchApi('/admin/settings/control', {
        method: 'PATCH',
        headers: {
          'X-Idempotency-Key': crypto.randomUUID(),
          'x-sudo-token': sudoToken
        },
        body: JSON.stringify(payload)
      });
      toast('تم حفظ إعدادات مركز التحكم بنجاح', 'success');
      mutate();
    } catch (error: any) {
      if (error.message !== 'Sudo verification cancelled') {
        toast(error.message || 'حدث خطأ أثناء الحفظ', 'error');
      }
    } finally {
      setIsSaving(false);
      window.dispatchEvent(new CustomEvent('admin-settings-save-end'));
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <RefreshCw className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <>
    <motion.div 
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25 }}
      className="space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/60 pb-5">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2.5">
            <CirclePower className="w-5 h-5 text-orange-600" /> 
            مركز التحكم والطلبات
          </h3>
          <p className="text-sm text-slate-500 mt-1.5 font-medium">
            تكوين حالة المنصة، التحكم في مسار الطلبات، وإدارة صلاحيات الزوار وعمليات الشراء.
          </p>
        </div>
        <button id="tab-save-button" onClick={handleSave} disabled={isSaving} className="hidden">حفظ</button>
      </div>

      {/* Crucial Action Alarm Warning Banner */}
      <div className="bg-amber-50 border border-amber-200/60 p-4 rounded-[1rem] flex gap-3.5 shadow-sm shadow-amber-100/50">
        <div className="p-2 bg-amber-100/50 rounded-lg shrink-0">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
        </div>
        <div className="space-y-1">
          <h4 className="font-bold text-sm text-amber-900">تنويه أمني مشدد</h4>
          <p className="text-amber-700/90 text-xs font-semibold leading-relaxed">تتحكم الخيارات اللاحقة في تدفق العمليات وتسمح للمشرفين بتعديل الإعدادات الحساسة. يرجى توخي الانتباه والحرص الشديدين.</p>
        </div>
      </div>

      <div className="space-y-6">
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Option 1: allowNewRegistrations */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/50 hover:bg-slate-50/80 transition-colors gap-5 shadow-sm shadow-slate-100/50">
            <div className="space-y-1.5">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <UserX className="w-4.5 h-4.5 text-indigo-500" /> 
                السماح بإنشاء الحسابات
              </h4>
              <p className="text-xs text-slate-500 font-medium">بإيقاف هذا المفتاح، سيتم منع مستخدمين جدد من التدفق للمنصة.</p>
            </div>
            <ToggleLocal active={formData.allowNewRegistrations} onToggle={() => updateField('allowNewRegistrations', !formData.allowNewRegistrations)} />
          </div>

          {/* Option 2: pauseOrders */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/50 hover:bg-slate-50/80 transition-colors gap-5 shadow-sm shadow-slate-100/50">
            <div className="space-y-1.5">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <StopCircle className="w-4.5 h-4.5 text-yellow-500" /> 
                تجميد الطلبات الفورية
              </h4>
              <p className="text-xs text-slate-500 font-medium">يمنع إكمال عمليات الدفع مع إظهار لافتة للعملاء بتوفر الشراء لاحقاً.</p>
            </div>
            <ToggleLocal active={formData.pauseOrders} onToggle={() => updateField('pauseOrders', !formData.pauseOrders)} />
          </div>
        </div>

        {/* Pricing and Logistics Section */}
        <div className="p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/30 shadow-sm shadow-slate-100/50 space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-100/50 rounded-lg shrink-0 border border-emerald-200/60">
              <Truck className="w-4.5 h-4.5 text-emerald-600" />
            </div>
            <h4 className="font-bold text-sm text-slate-900">إعدادات الشحن وتوصيل الطلبيات</h4>
          </div>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-5 border border-slate-200/60 rounded-xl bg-white gap-5 shadow-sm shadow-slate-100/30">
            <div className="space-y-1.5">
              <h4 className="font-bold text-sm text-slate-900">تفعيل التوصيل المجاني للطلبات الكبيرة</h4>
              <p className="text-xs text-slate-500 font-medium">سيتم تطبيق الشحن المجاني عندما يتجاوز الإجمالي الحد الأدنى المحدد.</p>
            </div>
            <ToggleLocal active={formData.isFreeShippingThresholdEnabled} onToggle={() => updateField('isFreeShippingThresholdEnabled', !formData.isFreeShippingThresholdEnabled)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <label className="text-sm font-semibold text-slate-800 block">تكلفة الشحن والتوصيل الموحدة ({CURRENCY_CONFIG.symbol})</label>
              <input 
                type="number"
                min="0"
                step="0.01"
                onKeyDown={preventNonNumericInput}
                onPaste={preventNonNumericPaste}
                value={formData.globalShippingFee}
                onChange={(e) => updateField('globalShippingFee', parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 shadow-sm shadow-slate-100/50"
              />
            </div>
            
            <div className="space-y-2.5">
              <label className="text-sm font-semibold text-slate-800 block">الحد الأدنى لقيمة المشتريات ({CURRENCY_CONFIG.symbol})</label>
              <input 
                type="number"
                min="0"
                step="0.01"
                onKeyDown={preventNonNumericInput}
                onPaste={preventNonNumericPaste}
                value={formData.freeShippingThreshold}
                onChange={(e) => updateField('freeShippingThreshold', parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 shadow-sm shadow-slate-100/50"
              />
            </div>
          </div>
        </div>

        {/* Dangerous Section: Maintenance Mode */}
        <div className="flex flex-col p-6 border border-rose-200/80 rounded-[1.5rem] bg-rose-50/40 gap-5 shadow-sm shadow-rose-100/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-3">
              <div className="p-2.5 bg-white border border-rose-100 rounded-xl shrink-0 shadow-sm shadow-rose-100/50">
                <MonitorOff className="w-5 h-5 text-rose-600" />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-sm text-rose-950">وضع الصيانة الشاملة (Maintenance)</h4>
                <p className="text-xs text-rose-700 font-semibold">عند تشغيله، سيتم قفل المتجر بالكامل عن الزوار وسيتم تفعيل لافتة الإغلاق المخصصة.</p>
              </div>
            </div>
            <ToggleLocal 
              active={formData.maintenanceMode} 
              onToggle={() => updateField('maintenanceMode', !formData.maintenanceMode)} 
              danger 
            />
          </div>
          
          <AnimatePresence>
            {formData.maintenanceMode && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="border-t border-rose-200/60 pt-5 space-y-2.5 overflow-hidden"
              >
                <label className="text-sm font-semibold text-rose-900 block">رسالة الصيانة والإغلاق التوضيحية للزوار</label>
                <textarea 
                  value={formData.maintenanceMessage || ''}
                  onChange={(e) => updateField('maintenanceMessage', e.target.value)}
                  placeholder="مثال: نعتذر منكم عملائنا الكرام، نقوم بترقية الأنظمة الماليّة ونعود خلال ساعتين بخصومات إضافية..."
                  className="w-full p-4 bg-white border border-rose-200 focus:border-rose-500 rounded-xl outline-none focus:ring-4 focus:ring-rose-500/10 text-sm font-medium text-rose-900 placeholder:text-rose-400/70 transition-all shadow-sm shadow-rose-100/30 leading-relaxed resize-none min-h-[100px]"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Global Cache Purge Section (Super Admin Only) */}
        <div className="flex flex-col p-6 border-2 border-amber-300 rounded-[1.5rem] bg-linear-to-br from-amber-50/70 via-white to-orange-50/50 gap-5 shadow-md shadow-amber-100/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="p-3 bg-amber-500 text-white rounded-2xl shrink-0 shadow-md shadow-amber-500/20">
                <Flame className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-black text-base text-slate-900">حذف التخزين المؤقت (Caching) للنظام بالكامل</h4>
                  <span className="px-2 py-0.5 bg-amber-200 text-amber-900 rounded-md text-[10px] font-black uppercase">
                    SUPER ADMIN ONLY
                  </span>
                </div>
                <p className="text-xs text-slate-600 font-medium leading-relaxed max-w-2xl">
                  يقوم هذا الإجراء بحذف وتفريغ كافة أنواع التخزين المؤقت (In-Memory Caches، إعدادات المتجر، التصنيفات، المنتجات، العروض، التحليلات، وحسابات الضرائب) بالكامل بدون أي استثناء لضمان تحديث فوري ونظيف 100%.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClearGlobalCache}
              disabled={isClearingCache}
              className="px-6 py-3.5 bg-linear-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-sm rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2.5 shrink-0 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Trash2 className={`w-4.5 h-4.5 ${isClearingCache ? 'animate-spin' : ''}`} />
              <span>{isClearingCache ? 'جاري تفريغ الكاش بالكامل...' : 'حذف كل الكاش بالكامل الآن'}</span>
            </button>
          </div>

          {clearedStats && clearedStats.length > 0 && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs font-bold flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>تم تفريغ الوحدات التالية بنجاح: {clearedStats.join(' ، ')}</span>
              </div>
              <span className="text-[10px] bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded font-mono font-bold">100% CLEAN</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
    <SudoModal />
    </>
  );
};
