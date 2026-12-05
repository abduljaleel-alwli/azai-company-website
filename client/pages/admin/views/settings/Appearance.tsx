import { MediaPickerModal } from "@client/components/media/MediaPickerModal";
import { FolderGit2 } from "lucide-react";
import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { adminService } from '@client/services/adminService';
import { fetchApi } from '@client/services/api';
import { useSudoMode } from "@client/hooks/useSudoMode";
import { useUi } from '@client/context/UiContext';
import { Palette, UploadCloud, Check, MonitorOff, ChevronLeft, ChevronRight, Save, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';

export const Appearance: React.FC = () => {
  const { toast } = useUi();
  const { requireSudo, SudoModal } = useSudoMode();
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<"logo" | "favicon" | null>(null);
  const [formData, setFormData] = useState<any>({
    logo: '', favicon: '', themePrimaryColor: '#f298b3', siteName: ''
  });
  
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);

  const { data: settingsData, isLoading: isLoadingSettings, mutate } = useSWR(
    '/admin/settings?fields=logo,favicon,themePrimaryColor,siteName',
    () => adminService.getSettings(['logo', 'favicon', 'themePrimaryColor', 'siteName']),
    { dedupingInterval: 60000 }
  );

  useEffect(() => {
    if (settingsData) {
      setFormData((prev: any) => ({ ...prev, ...settingsData }));
    }
    return () => {
      // Cleanup object URLs on unmount to prevent memory leaks
      if (formData.logo && formData.logo.startsWith('blob:')) URL.revokeObjectURL(formData.logo);
      if (formData.favicon && formData.favicon.startsWith('blob:')) URL.revokeObjectURL(formData.favicon);
    };
  }, [settingsData]);

  const updateField = (field: string, value: any) => setFormData((prev: any) => ({ ...prev, [field]: value }));

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'logo' | 'favicon') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast('حجم الصورة يجب أن لا يتجاوز 2 ميجابايت', 'error');
      return;
    }

    if (field === 'logo') setLogoFile(file);
    if (field === 'favicon') setFaviconFile(file);

    // Revoke old object URL if it exists
    if (formData[field] && formData[field].startsWith('blob:')) {
       URL.revokeObjectURL(formData[field]);
    }

    const objectUrl = URL.createObjectURL(file);
    setFormData((prev: any) => ({ ...prev, [field]: objectUrl }));
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    window.dispatchEvent(new CustomEvent('admin-settings-save-start'));
    try {
      const payload = {
        themePrimaryColor: formData.themePrimaryColor,
        logo: formData.logo,
        favicon: formData.favicon
      };
      const sudoToken = await requireSudo(payload);
      
      await fetchApi("/admin/settings/appearance", {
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
      <div className="animate-pulse space-y-6">
         <div className="h-10 w-48 bg-slate-200 rounded-lg"></div>
         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-32 bg-slate-200 rounded-xl"></div>
            <div className="h-32 bg-slate-200 rounded-xl"></div>
         </div>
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
            <Palette className="w-5 h-5 text-indigo-600" /> 
            الهوية والمظهر العام
          </h3>
          <p className="text-sm text-slate-500 mt-1.5 font-medium">
            تخصيص الهوية البصرية الرئيسية للمنصة بما يعكس علامتك التجارية.
          </p>
        </div>
        <SudoModal />
      <button id="tab-save-button" onClick={handleSave} disabled={isSaving} className="hidden">حفظ</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-2">
        {/* Brand Logo Upload Box */}
        <div className="flex flex-col gap-5 p-6 rounded-[1.5rem] border border-slate-200/70 bg-slate-50/50 hover:bg-slate-50/80 transition-colors shadow-sm shadow-slate-100/50">
          <div className="space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">شعار المنصة الرسمي</span>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">الشعار الأساسي المعروض في واجهة المتجر وفواتير المشتريات. يفضل استخدام صيغة PNG أو SVG بخلفية شفافة وحجم أقل من 2MB.</p>
          </div>
          
          <div className="flex items-center gap-5">
            <div className="w-24 h-24 rounded-2xl border border-slate-200/80 bg-white flex items-center justify-center overflow-hidden p-3 relative group shadow-sm shrink-0">
              {formData.logo ? (
                <img src={formData.logo} alt="Logo" className="max-w-full max-h-full object-contain transition-transform group-hover:scale-105 duration-300" />
              ) : (
                <UploadCloud className="w-8 h-8 text-slate-300" />
              )}
            </div>
            
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setPickerTarget("logo")} className="inline-flex items-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl text-xs font-semibold hover:bg-purple-700 transition-all shadow-sm"><FolderGit2 className="w-4 h-4" /> اختيار من مستودع الأصول</button>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-all shadow-sm cursor-pointer select-none">
                <UploadCloud className="w-4 h-4" />
                رفع شعار جديد
                <input 
                  type="file" 
                  accept="image/png, image/jpeg, image/webp, image/svg+xml" 
                  onChange={(e) => handleImageUpload(e, 'logo')} 
                  className="hidden" 
                />
              </label></div>{formData.logo && (
                <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" /> تم تحميل الشعار بنجاح
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Browser Favicon Upload Box */}
        <div className="flex flex-col gap-5 p-6 rounded-[1.5rem] border border-slate-200/70 bg-slate-50/50 hover:bg-slate-50/80 transition-colors shadow-sm shadow-slate-100/50">
          <div className="space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">أيقونة المتصفح (Favicon)</span>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">الأيقونة المعروضة في شريط المتصفح العلوي ومفضلة الهواتف الذكية. يفضل دقة مربعة متطابقة 1:1.</p>
          </div>
          <div className="flex items-center gap-5">
            <div className="w-24 h-24 rounded-2xl border border-slate-200/80 bg-white flex items-center justify-center overflow-hidden p-3 relative group shadow-sm shrink-0">
              {formData.favicon ? (
                <img src={formData.favicon} alt="Favicon" className="w-full h-full object-contain transition-transform group-hover:scale-105 duration-300" />
              ) : (
                <MonitorOff className="w-7 h-7 text-slate-300" />
              )}
            </div>
            
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setPickerTarget("favicon")} className="inline-flex items-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl text-xs font-semibold hover:bg-purple-700 transition-all shadow-sm"><FolderGit2 className="w-4 h-4" /> اختيار من مستودع الأصول</button>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-all shadow-sm cursor-pointer select-none">
                <UploadCloud className="w-4 h-4" />
                رفع أيقونة جديدة
                <input 
                  type="file" 
                  accept="image/png, image/jpeg, image/webp, image/x-icon" 
                  onChange={(e) => handleImageUpload(e, 'favicon')} 
                  className="hidden" 
                />
              </label></div>{formData.favicon && (
                <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" /> تم تفعيل الأيقونة
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <span className="text-sm font-semibold text-slate-900">معاينة المتصفح المخصصة الحية</span>
            <span className="text-[11px] text-slate-400 font-medium">(مزامنة ذكية للمدخلات)</span>
          </div>
          <div className="border border-slate-200/80 rounded-[1.5rem] overflow-hidden bg-slate-100 flex flex-col w-full shadow-sm">
            <div className="h-10 px-4 flex items-center gap-3 bg-slate-200/70 select-none">
              <div className="flex gap-1.5 shrink-0">
                <div className="w-3 h-3 rounded-full bg-red-400/90"/>
                <div className="w-3 h-3 rounded-full bg-yellow-400/90"/>
                <div className="w-3 h-3 rounded-full bg-green-400/90"/>
              </div>
              
              <div className="flex-1 flex max-w-[210px] bg-white h-8 mt-2 rounded-t-lg items-center px-4 gap-2 shadow-xs relative z-10 select-none">
                {formData.favicon ? (
                  <img src={formData.favicon} alt="Favicon" className="w-3.5 h-3.5 object-contain" />
                ) : (
                  <div className="w-3.5 h-3.5 bg-emerald-500 rounded-full" />
                )}
                <span className="text-[11px] font-semibold text-slate-700 truncate">
                  {formData.siteName || 'اسم المنصة التخيلي'}
                </span>
              </div>
            </div>
            <div className="h-9 bg-white border-b border-slate-200/60 flex items-center px-4 gap-3 relative z-0">
              <div className="flex gap-2">
                <ChevronLeft className="w-4 h-4 text-slate-400" />
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
              <div className="flex-1 max-w-[280px] h-6 bg-slate-50 border border-slate-200 rounded-full flex items-center px-3 text-[10px] font-medium text-slate-500 truncate">
                https://{formData.siteName ? 'store.' + encodeURIComponent(formData.siteName.slice(0,10)) : 'yourbrand'}.com
              </div>
            </div>
            <div className="p-5 bg-white/70 backdrop-blur-md min-h-[120px] flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  {formData.logo ? (
                    <img src={formData.logo} alt="Logo preview" className="h-5 object-contain" />
                  ) : (
                    <span className="text-xs font-bold text-slate-800">{formData.siteName || 'Logo'}</span>
                  )}
                </div>
                <div className="flex gap-2.5">
                  <div className="w-8 h-2 rounded-md bg-slate-200" />
                  <div className="w-8 h-2 rounded-md bg-slate-200" />
                </div>
              </div>
              <div className="pt-3 flex items-center justify-between">
                <div className="space-y-2">
                  <div className="w-24 h-2.5 bg-slate-300 rounded-sm" />
                  <div className="w-28 h-2 bg-slate-200 rounded-sm" />
                </div>
                <div 
                  className="px-4 py-2 rounded-lg text-[10px] font-bold text-slate-900 shrink-0 shadow-sm"
                  style={{ backgroundColor: formData.themePrimaryColor || '#f298b3' }}
                >
                  تصفح المنتجات
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <span className="text-sm font-semibold text-slate-900">لون العلامة التجارية الأساسي</span>
            <span className="text-[11px] text-slate-400 font-medium">(أزرار، روابط، مكونات)</span>
          </div>
          <div className="flex items-center gap-5 p-6 border border-slate-200/70 rounded-[1.5rem] bg-slate-50/50 shadow-sm shadow-slate-100/50">
            <input 
              type="color" 
              value={formData.themePrimaryColor || '#f298b3'} 
              onChange={(e) => updateField('themePrimaryColor', e.target.value)} 
              className="w-16 h-16 rounded-2xl cursor-pointer border-0 bg-transparent p-0 overflow-hidden shadow-sm hover:scale-105 transition-transform" 
            />
            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-slate-900 block">اللون الأساسي للواجهات</span>
              <div className="text-xs text-slate-500 font-mono bg-white px-2.5 py-1 rounded-lg border border-slate-200 inline-block" dir="ltr">{formData.themePrimaryColor || '#f298b3'}</div>
            </div>
          </div>
        </div>
      </div>

      {pickerTarget && (
        <MediaPickerModal
          isOpen={pickerTarget !== null}
          onClose={() => setPickerTarget(null)}
          allowedTypes={["IMAGE"]}
          title={pickerTarget === "logo" ? "اختر شعار المنصة من مستودع الأصول" : "اختر أيقونة المتصفح من مستودع الأصول"}
          onSelect={(asset) => {
            const selectedUrl = asset.url || asset.thumbnailUrl || "";
            if (selectedUrl) {
              if (pickerTarget === "logo") updateField("logo", selectedUrl);
              if (pickerTarget === "favicon") updateField("favicon", selectedUrl);
              toast("تم تطبيق الصورة من مستودع الأصول بنجاح", "success");
            }
            setPickerTarget(null);
          }}
        />
      )}
    </motion.div>
  );
};
