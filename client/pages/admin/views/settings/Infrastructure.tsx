import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { fetchApi } from '@client/services/api';
import { useUi } from '@client/context/UiContext';
import { UploadCloud, Mail, Activity, Save, RefreshCw, Server } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSudoMode } from '@client/hooks/useSudoMode';

export const Infrastructure: React.FC = () => {
  const { toast } = useUi();
  const [isSaving, setIsSaving] = useState(false);
  const { requireSudo, SudoModal } = useSudoMode();
  
  const [formData, setFormData] = useState<any>({
    smtpHost: '', smtpPort: '', smtpUser: '', smtpPass: '', emailFrom: '',
    storageProvider: 'local', s3Bucket: '', s3Region: '', s3AccessKey: '', s3SecretKey: '',
    webhookUrl: '', webhookSecret: ''
  });

  const { data: settingsData, isLoading, mutate } = useSWR(
    '/admin/settings/infrastructure?fields=smtpHost,smtpPort,smtpUser,emailFrom',
    () => fetchApi('/admin/settings/infrastructure?fields=smtpHost,smtpPort,smtpUser,emailFrom'),
    { 
      dedupingInterval: 60000,
      revalidateOnFocus: false, // Prevent duplicate requests on window focus
      revalidateIfStale: false
    }
  );

  useEffect(() => {
    if (settingsData) {
      setFormData((prev: any) => {
        // Only update if there are actual changes to prevent unnecessary re-renders
        const isDifferent = Object.keys(settingsData).some(key => prev[key] !== settingsData[key]);
        return isDifferent ? { ...prev, ...settingsData } : prev;
      });
    }
  }, [settingsData]);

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
        smtpHost: formData.smtpHost,
        smtpPort: formData.smtpPort,
        smtpUser: formData.smtpUser,
        smtpPass: formData.smtpPass,
        emailFrom: formData.emailFrom
      };
      
      const sudoToken = await requireSudo(payload);
      
      await fetchApi('/admin/settings/infrastructure', {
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
            <Server className="w-5 h-5 text-indigo-600" /> 
            البنية التحتية والبريد
          </h3>
          <p className="text-sm text-slate-500 mt-1.5 font-medium">
            تكوين خدمات التراسل وإعدادات التخزين السحابي وخطافات الويب (Webhooks).
          </p>
        </div>
        <button id="tab-save-button" onClick={handleSave} disabled={isSaving} className="hidden">حفظ</button>
      </div>

      <div className="space-y-6">
        <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2 mb-2">
          <Mail className="w-4.5 h-4.5 text-indigo-500" /> إعدادات خادم البريد (SMTP)
        </h4>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/50 shadow-sm shadow-slate-100/50">
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">عنوان الخادم (SMTP Host)</label>
            <input 
              type="text" 
              value={formData.smtpHost || ''} 
              onChange={(e) => updateField('smtpHost', e.target.value)} 
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium text-slate-900 font-mono transition-all hover:border-slate-300 shadow-sm shadow-slate-100/50" 
              placeholder="smtp.example.com" 
              dir="ltr"
            />
          </div>
          
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">المنفذ (SMTP Port)</label>
            <input 
              type="text" 
              value={formData.smtpPort || ''} 
              onChange={(e) => updateField('smtpPort', e.target.value)} 
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium text-slate-900 font-mono transition-all hover:border-slate-300 shadow-sm shadow-slate-100/50" 
              placeholder="587" 
              dir="ltr"
            />
          </div>
          
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">اسم المستخدم (SMTP User)</label>
            <input 
              type="text" 
              value={formData.smtpUser || ''} 
              onChange={(e) => updateField('smtpUser', e.target.value)} 
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium text-slate-900 font-mono transition-all hover:border-slate-300 shadow-sm shadow-slate-100/50" 
              placeholder="user@example.com" 
              dir="ltr"
            />
          </div>
          
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-slate-800 block">كلمة المرور (SMTP Pass)</label>
            <input 
              type="password" 
              value={formData.smtpPass || ''} 
              onChange={(e) => updateField('smtpPass', e.target.value)} 
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium text-slate-900 font-mono transition-all hover:border-slate-300 shadow-sm shadow-slate-100/50" 
              placeholder="••••••••" 
              dir="ltr"
            />
          </div>
          
          <div className="space-y-2.5 md:col-span-2">
            <label className="text-sm font-semibold text-slate-800 block">المرسل الافتراضي (Email From)</label>
            <input 
              type="email" 
              value={formData.emailFrom || ''} 
              onChange={(e) => updateField('emailFrom', e.target.value)} 
              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm font-medium text-slate-900 font-mono transition-all hover:border-slate-300 shadow-sm shadow-slate-100/50" 
              placeholder="noreply@brand.com" 
              dir="ltr"
            />
          </div>
        </div>
      </div>

      {/* Storage Settings (Quarantined: Coming Soon) */}
      <div className="space-y-4 relative mt-8">
        {/* Overlay for Coming Soon */}
        <div className="absolute inset-0 z-10 bg-slate-50/50 backdrop-blur-[3px] rounded-[1.5rem] flex flex-col items-center justify-center border border-slate-200/50 shadow-inner">
          <div className="bg-white px-6 py-2.5 rounded-full shadow-sm border border-slate-200/80">
            <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <UploadCloud className="w-4.5 h-4.5 text-indigo-500" />
              قريباً في الإصدارات القادمة
            </span>
          </div>
        </div>
        
        <div className="pointer-events-none opacity-40 select-none space-y-4">
          <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2 mb-2">
            <UploadCloud className="w-4.5 h-4.5 text-slate-500" /> إعدادات تخزين الملفات (Storage)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/50 shadow-sm shadow-slate-100/50">
            <div className="space-y-2.5 md:col-span-2">
              <label className="text-sm font-semibold text-slate-800 block">مزود التخزين (Storage Provider)</label>
              <select 
                disabled
                value={formData.storageProvider || 'local'} 
                onChange={(e) => updateField('storageProvider', e.target.value)}
                className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl outline-none text-sm font-medium text-slate-600 disabled:cursor-not-allowed"
              >
                <option value="local">تخزين محلي (Local Disk)</option>
                <option value="s3">تخزين سحابي (AWS S3 Compatible)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Webhooks Integration (Quarantined: Coming Soon) */}
      <div className="space-y-4 relative mt-8">
        {/* Overlay for Coming Soon */}
        <div className="absolute inset-0 z-10 bg-slate-50/50 backdrop-blur-[3px] rounded-[1.5rem] flex flex-col items-center justify-center border border-slate-200/50 shadow-inner">
          <div className="bg-white px-6 py-2.5 rounded-full shadow-sm border border-slate-200/80">
            <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Activity className="w-4.5 h-4.5 text-indigo-500" />
              قريباً في الإصدارات القادمة
            </span>
          </div>
        </div>
        
        <div className="pointer-events-none opacity-40 select-none space-y-4">
          <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2 mb-2">
            <Activity className="w-4.5 h-4.5 text-slate-500" /> إعدادات الويب هوك (Webhooks)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/50 shadow-sm shadow-slate-100/50">
            <div className="space-y-2.5">
              <label className="text-sm font-semibold text-slate-800 block">رابط الاستلام (Webhook URL)</label>
              <input 
                disabled
                type="text" 
                value={formData.webhookUrl || ''} 
                onChange={(e) => updateField('webhookUrl', e.target.value)} 
                className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl outline-none text-sm font-medium text-slate-600 font-mono disabled:cursor-not-allowed"
                placeholder="https://api.example.com/webhook" 
                dir="ltr"
              />
            </div>
            
            <div className="space-y-2.5">
              <label className="text-sm font-semibold text-slate-800 block">الرمز السري (Webhook Secret)</label>
              <input 
                disabled
                type="password" 
                value={formData.webhookSecret || ''} 
                onChange={(e) => updateField('webhookSecret', e.target.value)} 
                className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl outline-none text-sm font-medium text-slate-600 font-mono disabled:cursor-not-allowed"
                placeholder="••••••••" 
                dir="ltr"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
    
    <SudoModal />
    </>
  );
};
