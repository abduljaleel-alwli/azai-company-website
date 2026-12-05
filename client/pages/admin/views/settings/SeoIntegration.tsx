import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { adminService } from '@client/services/adminService';
import { fetchApi } from '@client/services/api';
import { useSudoMode } from "@client/hooks/useSudoMode";
import { useUi } from '@client/context/UiContext';
import { Search, Activity, Save, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';

export const SeoIntegration: React.FC = () => {
  const { toast } = useUi();
  const { requireSudo, SudoModal } = useSudoMode();
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [formData, setFormData] = useState<any>({
    metaDescription: '', metaKeywords: '', googleAnalyticsId: '', facebookPixelId: ''
  });

  const { data: settingsData, isLoading: isLoadingSettings, mutate } = useSWR(
    '/admin/settings?fields=metaDescription,metaKeywords,googleAnalyticsId,facebookPixelId',
    () => adminService.getSettings(['metaDescription', 'metaKeywords', 'googleAnalyticsId', 'facebookPixelId']),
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
        metaDescription: formData.metaDescription,
        metaKeywords: formData.metaKeywords,
        googleAnalyticsId: formData.googleAnalyticsId,
        facebookPixelId: formData.facebookPixelId
      };
      const sudoToken = await requireSudo(payload);
      await fetchApi('/admin/settings/integrations', {
        method: 'PATCH',
        headers: {
          'X-Idempotency-Key': crypto.randomUUID(),
          'x-sudo-token': sudoToken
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
      className="space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/60 pb-5">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2.5">
            <Search className="w-5 h-5 text-blue-600" /> 
            تحسين الأرشفة ومحركات البحث (SEO)
          </h3>
          <p className="text-sm text-slate-500 mt-1.5 font-medium">
            برز منصة تجارتك في الصفوف الأولى عبر محركات البحث وضبط أكواد أدوات القياس.
          </p>
        </div>
        <SudoModal />
      <button id="tab-save-button" onClick={handleSave} disabled={isSaving} className="hidden">حفظ</button>
      </div>

      <div className="space-y-8 pb-8 border-b border-slate-200/60">
        <div className="space-y-6 max-w-4xl">
          {/* Meta Description */}
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">وصف المتجر الافتراضي (Meta Description)</label>
            <textarea 
              value={formData.metaDescription || ''} 
              onChange={(e) => updateField('metaDescription', e.target.value)} 
              maxLength={160}
              className="w-full px-4 py-4 bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none focus:ring-4 focus:ring-blue-500/10 min-h-[100px] text-sm font-medium leading-relaxed resize-none transition-all shadow-sm shadow-slate-100/50" 
              placeholder="صف المنصة التعليمية بعبارات رصينة مثل: منصة أونلاين شاملة للدورات والشهادات المعتمدة مع تجربة تعليمية متميزة..."
            />
            <div className="flex justify-between items-center text-xs text-slate-400 font-medium px-1">
              <span>توصية غوغل: لا تتجاوز 160 حرفاً</span>
              <span dir="ltr" className="font-mono">{formData.metaDescription?.length || 0} / 160</span>
            </div>
          </div>
          
          {/* Meta Keywords */}
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">الكلمات المفتاحية للبحث (Keywords)</label>
            <input 
              type="text" 
              value={formData.metaKeywords || ''} 
              onChange={(e) => updateField('metaKeywords', e.target.value)} 
              placeholder="كابلات، أسلاك نحاسية، محولات، الجملة..."
              className="w-full px-4 py-3.5 bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none focus:ring-4 focus:ring-blue-500/10 text-sm font-medium transition-all shadow-sm shadow-slate-100/50" 
            />
            <p className="text-xs text-slate-400 font-medium px-1">افصل بين الكلمات بفواصل (,).</p>
          </div>
        </div>
      </div>

      <div className="space-y-6 pt-2">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-500" /> 
          أكواد التتبع وقياس الأداء
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/50 shadow-sm shadow-slate-100/50">
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">معرف Google Analytics (G-XXXX)</label>
            <input 
              type="text" 
              value={formData.googleAnalyticsId || ''} 
              onChange={(e) => updateField('googleAnalyticsId', e.target.value)} 
              placeholder="G-XXXXXXX"
              className="w-full px-4 py-3.5 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium font-mono transition-all shadow-sm shadow-slate-100/50" 
              dir="ltr"
            />
          </div>
          
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">معرف Facebook Pixel</label>
            <input 
              type="text" 
              value={formData.facebookPixelId || ''} 
              onChange={(e) => updateField('facebookPixelId', e.target.value)} 
              placeholder="000000000000"
              className="w-full px-4 py-3.5 bg-white border border-slate-200 focus:border-indigo-500 rounded-xl outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium font-mono transition-all shadow-sm shadow-slate-100/50" 
              dir="ltr"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
