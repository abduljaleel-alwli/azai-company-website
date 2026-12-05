import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { adminService } from '@client/services/adminService';
import { fetchApi } from '@client/services/api';
import { useSudoMode } from "@client/hooks/useSudoMode";
import { useUi } from '@client/context/UiContext';
import { Globe, Sparkles, Mail, MapPin, ExternalLink, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';
import { PhoneInput } from '@client/components/PhoneInput';

export const BasicInfo: React.FC = () => {
  const { toast } = useUi();
  const { requireSudo, SudoModal } = useSudoMode();
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<any>({
    siteName: '', phone: '', email: '', address: ''
  });

  const { data: settingsData, isLoading: isLoadingSettings, mutate } = useSWR(
    '/admin/settings?fields=siteName,phone,email,address',
    () => adminService.getSettings(['siteName', 'phone', 'email', 'address']),
    { dedupingInterval: 60000 }
  );

  useEffect(() => {
    if (settingsData) {
      setFormData((prev: any) => ({ ...prev, ...settingsData }));
    }
  }, [settingsData]);

  const updateField = (field: string, value: any) => setFormData((prev: any) => ({ ...prev, [field]: value }));

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    window.dispatchEvent(new CustomEvent('admin-settings-save-start'));
    try {
      const payload = {
          siteName: formData.siteName,
          phone: formData.phone,
          email: formData.email,
          address: formData.address
      };
      const sudoToken = await requireSudo(payload);
      
      await fetchApi("/admin/settings/basic-info", {
        method: "PATCH",
        headers: {
          "X-Idempotency-Key": crypto.randomUUID(),
          "x-sudo-token": sudoToken
        },
        body: JSON.stringify(payload)
      });

      toast('تم حفظ الإعدادات بنجاح ويجري تعميمها الآن', 'success');
      mutate();
    } catch (error: any) {
      if (error.message !== "Sudo verification cancelled") { toast(error.message || "حدث خطأ أثناء الحفظ", "error"); }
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
    <motion.div 
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25 }}
      className="space-y-10"
    >
      <SudoModal />
      <button id="tab-save-button" onClick={handleSave} disabled={isSaving} className="hidden">حفظ التغييرات</button>

      <div className="flex flex-col items-center sm:items-start text-center sm:text-right border-b border-slate-100 pb-8">
        <div className="flex items-center justify-center sm:justify-start gap-3 w-full">
          <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
            المعلومات الأساسية وقنوات الدعم
            <Globe className="w-6 h-6 text-indigo-600" /> 
          </h3>
        </div>
        <p className="text-[13px] text-slate-500 mt-2.5 font-bold w-full">
          تحديد الهوية اللفظية للمتجر وقنوات تواصل العملاء للحصول على الدعم والمبيعات.
        </p>
      </div>

      <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Site Name Field */}
          <div className="space-y-3.5">
            <label className="text-sm font-black text-slate-800 flex items-center justify-end w-full">
              اسم المنصة الرسمي <span className="text-[11px] text-slate-400 font-bold mr-1.5">(يظهر للجمهور)</span>
            </label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-slate-600 transition-colors">
                <Sparkles className="w-5 h-5" />
              </div>
              <input 
                type="text" 
                value={formData.siteName || ''} 
                onChange={(e) => updateField('siteName', e.target.value)} 
                placeholder="مثال: شركة أزاي | AZAI"
                className="w-full pl-12 pr-5 py-4 bg-white border border-slate-200 rounded-[1.25rem] focus:border-slate-800 outline-none focus:ring-4 focus:ring-slate-800/5 text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 text-right" 
              />
            </div>
          </div>

          {/* Customer Support Email */}
          <div className="space-y-3.5">
            <label className="text-sm font-black text-slate-800 flex items-center justify-end w-full">
              البريد الإلكتروني للعملاء
            </label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-slate-600 transition-colors">
                <Mail className="w-5 h-5" />
              </div>
              <input 
                type="email" 
                value={formData.email || ''} 
                onChange={(e) => updateField('email', e.target.value)} 
                placeholder="info@azai.com"
                className="w-full pl-12 pr-5 py-4 bg-white border border-slate-200 rounded-[1.25rem] focus:border-slate-800 outline-none focus:ring-4 focus:ring-slate-800/5 text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 text-right" 
              />
            </div>
          </div>
        </div>

        {/* Customer Phone */}
        <div className="space-y-3.5 w-full">
          <label className="text-sm font-black text-slate-800 flex items-center justify-end w-full">
            رقم الدعم الفني والمبيعات
          </label>
          <div className="relative group">
            <PhoneInput 
              value={formData.phone || ''} 
              onChange={(val) => updateField('phone', val)} 
              placeholder="+970 590 000 000"
              className="!w-full !py-4 !px-5 !text-sm !font-bold !text-slate-900 !bg-white !border-slate-200 hover:!border-slate-300 focus:!border-slate-800 !rounded-[1.25rem] focus:!ring-4 focus:!ring-slate-800/5 !transition-all text-right"
            />
          </div>
        </div>

        {/* Corporate Address */}
        <div className="space-y-3.5 w-full">
          <label className="text-sm font-black text-slate-800 flex items-center justify-end w-full">
            العنوان الفيزيائي / المقر الرئيسي للمؤسسة
          </label>
          <div className="relative group">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-slate-600 transition-colors">
              <MapPin className="w-5 h-5" />
            </div>
            <input 
              type="text" 
              value={formData.address || ''} 
              onChange={(e) => updateField('address', e.target.value)} 
              placeholder="فلسطين، القدس - شارع صلاح الدين"
              className="w-full pl-12 pr-5 py-4 bg-white border border-slate-200 rounded-[1.25rem] focus:border-slate-800 outline-none focus:ring-4 focus:ring-slate-800/5 text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 text-right" 
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
