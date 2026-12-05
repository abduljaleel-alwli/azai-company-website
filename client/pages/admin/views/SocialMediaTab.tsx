import { useStore } from '@client/context/StoreContext';
import { useUi } from '@client/context/UiContext';
import { fetchApi } from '@client/services/api';
import React, { useState, useMemo } from 'react';
import { 
  Trash2, Share2, Plus, Edit2, ChevronRight, ChevronLeft, 
  ChevronUp, ChevronDown, CheckCircle, XCircle, Settings, 
  Link as LinkIcon, BarChart, Info, ShieldAlert, Sparkles, 
  RefreshCw, Save, ArrowDown, ArrowUp, ToggleLeft, ToggleRight,
  Globe, Check, ExternalLink, HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Portal } from '@client/components/Portal';

const cn = (...classes: any[]) => classes.filter(Boolean).join(' ');

interface SocialLink {
  id: string;
  platform: string;
  icon?: string;
  url: string;
  isActive: boolean;
  isCustom?: boolean;
}

const PREDEFINED_PLATFORMS = [
  { id: 'instagram', name: 'إنستقرام', defaultCampaign: 'instagram', icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>` },
  { id: 'twitter', name: 'إكس (تويتر)', defaultCampaign: 'twitter_x', icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>` },
  { id: 'tiktok', name: 'تيك توك', defaultCampaign: 'tiktok', icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>` },
  { id: 'facebook', name: 'فيسبوك', defaultCampaign: 'facebook', icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>` },
  { id: 'youtube', name: 'يوتيوب', defaultCampaign: 'youtube', icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.1C2.5 7.1 2.5 7.1 2.5 7.1C2.7 6.1 3.5 5.3 4.5 5.1C6.2 4.7 12 4.7 12 4.7S17.8 4.7 19.5 5.1C20.5 5.3 21.3 6.1 21.5 7.1C21.9 8.8 21.9 12 21.9 12S21.9 15.2 21.5 16.9C21.3 17.9 20.5 18.7 19.5 18.9C17.8 19.3 12 19.3 12 19.3S6.2 19.3 4.5 18.9C3.5 18.7 2.7 17.9 2.5 16.9C2.1 15.2 2.1 12 2.1 12S2.1 8.8 2.5 7.1Z"/><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"/></svg>` },
  { id: 'snapchat', name: 'سناب شات', defaultCampaign: 'snapchat', icon: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C10.5 2 9 3 9 4.5C9 5.5 9.5 6.5 10 7C9.5 7 8 6.5 7 6.5C5.5 6.5 4.5 8 4.5 9.5C4.5 11 5 12 6 12.5L5.5 13C4 13.5 3 14.5 3 16C3 17 3.5 18 4.5 18L5 18C4.5 18.5 4 19.5 4.5 20.5C5 21 6 22 7.5 22C8.5 22 9.5 21.5 10 21L12 20.5L14 21C14.5 21.5 15.5 22 16.5 22C18 22 18.5 21 19 20.5C19.5 19.5 19 18.5 18.5 18L19 18C20.5 18 21 17 21 16C21 14.5 20 13.5 18.5 13L18 12.5C19 12 19.5 11 19.5 9.5C19.5 8 18.5 6.5 17 6.5C16 6.5 14.5 7 14 7C14.5 6.5 15 5.5 15 4.5C15 3 13.5 2 12 2Z"/></svg>` },
  { id: 'whatsapp', name: 'واتساب', defaultCampaign: '', icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>` },
];

export const SocialMediaTab: React.FC = () => {
  const { toast } = useUi();
  const { settings: siteSettings, updateSettings } = useStore();
  
  const [links, setLinks] = React.useState<SocialLink[]>([]);
  const [isSaving, setIsSaving] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState('');
  const [platformSelectorOpen, setPlatformSelectorOpen] = React.useState(false);
  const [utmModal, setUtmModal] = React.useState<{ isOpen: boolean, linkIndex: number, source: string, medium: string, campaign: string } | null>(null);

  React.useEffect(() => {
    if (siteSettings?.socialLinks) {
       try { 
         const parsed = typeof siteSettings.socialLinks === 'string' ? JSON.parse(siteSettings.socialLinks) : siteSettings.socialLinks;
         const mapped = Array.isArray(parsed) ? parsed.map((p: any, i: number) => ({
           id: p.id || `social-${i}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
           platform: p.platform || 'Custom',
           icon: p.icon || '',
           url: p.url || '',
           isActive: p.isActive !== undefined ? p.isActive : true,
           isCustom: p.isCustom !== undefined ? p.isCustom : (!PREDEFINED_PLATFORMS.some(x => x.name === p.platform))
         })) : [];
         setLinks(mapped);
       } catch(e){}
    }
  }, [siteSettings]);

  const handleSave = async () => {
    try {
      setIsSaving(true);
      for (const link of links) {
        const isSecureUrl = (url: string) => url.startsWith('https://') || url.startsWith('mailto:') || url.startsWith('tel:');
        if (link.url && !isSecureUrl(link.url)) {
          toast(`الرابط الخاص بمنصة ${link.platform} غير آمن. يرجى البدء بـ https:// أو mailto: أو tel:`, 'error');
          setIsSaving(false);
          return;
        }
      }
      const newSettings = { socialLinks: JSON.stringify(links) };
      const data = await fetchApi('/admin/settings/social-media', {
        method: 'PATCH',
        body: JSON.stringify(newSettings)
      });
      updateSettings(data);
      setSuccessMsg('تم حفظ التعديلات بنجاح وبدأ تفعيلها فوراً بالمنصة');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch(e) {
      toast('حدث خطأ أثناء حفظ الإعدادات الاجتماعية', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const addPredefinedPlatform = (pf: typeof PREDEFINED_PLATFORMS[0]) => {
    setLinks([...links, { 
      id: `social-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`, 
      platform: pf.name, 
      url: 'https://', 
      isActive: true,
      icon: pf.icon,
      isCustom: false
    }]);
    setPlatformSelectorOpen(false);
    toast(`تمت إضافة منصة ${pf.name}. أدخل الرابط واضغط حفظ`, 'success');
  };

  const addCustomPlatform = () => {
    setLinks([...links, { 
      id: `social-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`, 
      platform: 'منصة مخصصة جديدة', 
      url: 'https://', 
      isActive: true,
      icon: '',
      isCustom: true
    }]);
    setPlatformSelectorOpen(false);
    toast('تمت إضافة كارد منصة مخصصة. اكتب اسم ومسار الأيقونة', 'success');
  };

  const updateLink = (index: number, field: keyof SocialLink, value: any) => {
     const newLinks = [...links];
     newLinks[index] = { ...newLinks[index], [field]: value };
     setLinks(newLinks);
  };

  const removeLink = (index: number) => {
     const name = links[index]?.platform;
     setLinks(links.filter((_, i) => i !== index));
     toast(`تمت إزالة منصة ${name} مؤقتاً. احفظ التعديلات للإلغاء الفعلي`, 'info');
  };

  const moveUp = (index: number) => {
    if (index === 0) return;
    const newLinks = [...links];
    [newLinks[index - 1], newLinks[index]] = [newLinks[index], newLinks[index - 1]];
    setLinks(newLinks);
  };

  const moveDown = (index: number) => {
    if (index === links.length - 1) return;
    const newLinks = [...links];
    [newLinks[index + 1], newLinks[index]] = [newLinks[index], newLinks[index + 1]];
    setLinks(newLinks);
  };

  const openUtmBuilder = (index: number) => {
    const link = links[index];
    if (!link.url || (!link.url.startsWith('https://') && !link.url.startsWith('http://'))) {
      toast('يرجى وضع رابط تتبع يبدأ بـ https أولاً للاستفادة من محلل UTM', 'error');
      return;
    }
    let campaign = '';
    try {
      const urlObj = new URL(link.url);
      campaign = urlObj.searchParams.get('utm_campaign') || '';
    } catch(e) {}
    
    if (!campaign) {
       const predefined = PREDEFINED_PLATFORMS.find(p => p.name === link.platform);
       campaign = predefined ? predefined.defaultCampaign : 'social_link';
    }

    setUtmModal({
      isOpen: true,
      linkIndex: index,
      source: 'azai_company',
      medium: 'footer_social',
      campaign: campaign
    });
  };

  const applyUtm = () => {
    if (!utmModal) return;
    const link = links[utmModal.linkIndex];
    try {
      const urlObj = new URL(link.url);
      if (utmModal.source) urlObj.searchParams.set('utm_source', utmModal.source);
      else urlObj.searchParams.delete('utm_source');
      
      if (utmModal.medium) urlObj.searchParams.set('utm_medium', utmModal.medium);
      else urlObj.searchParams.delete('utm_medium');
      
      if (utmModal.campaign) urlObj.searchParams.set('utm_campaign', utmModal.campaign);
      else urlObj.searchParams.delete('utm_campaign');
      
      updateLink(utmModal.linkIndex, 'url', urlObj.toString());
      toast('تم صياغة وربط الكامبين التابع لـ UTM بنجاح', 'success');
      setUtmModal(null);
    } catch (e) {
      toast('تأكد من إدخال اسم نطاق صحيح لاستخراج UTM', 'error');
    }
  };

  // Safe Dynamic Light-mode Statistics for premium view
  const summaryStats = useMemo(() => {
    const total = links.length;
    const active = links.filter(l => l.isActive).length;
    const utmTracked = links.filter(l => l.url.includes('utm_')).length;
    const insecure = links.filter(l => l.url && !(l.url.startsWith('https://') || l.url.startsWith('mailto:') || l.url.startsWith('tel:'))).length;
    return { total, active, utmTracked, insecure };
  }, [links]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 text-right" dir="rtl">
       
       {/* Luxurious Elite Header */}
       <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-[0_12px_40px_rgba(0,0,0,0.015)] relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="absolute top-0 right-1/4 w-[450px] h-[450px] bg-slate-100 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-12 w-[250px] h-[250px] bg-emerald-500/5 rounded-full blur-[70px] pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-14 h-14 bg-gradient-to-tr from-slate-900 to-slate-800 rounded-2xl flex items-center justify-center text-slate-900 shadow-lg shadow-slate-950/10 shrink-0">
                <Share2 className="w-6 h-6 text-emerald-400" />
             </div>
             <div>
                <div className="flex items-center gap-2">
                   <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">قنوات التواصل والروابط الاجتماعية</h2>
                   <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-black rounded-lg border border-emerald-100">تكامل فوري</span>
                </div>
                <p className="text-slate-400 text-xs font-bold mt-1.5">تحكّم بترتيب تفعيل وأولوية عرض منصات التواصل الاجتماعي الخاصة بمتجرك في الواجهات مع تعقّب الحملات</p>
             </div>
          </div>

          <div className="flex items-center gap-2 relative z-10 w-full md:w-auto shrink-0 self-end md:self-auto">
             <div className="text-xs text-slate-400 font-bold bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                تحديث متزامن وتأثير لحظي
             </div>
          </div>
       </div>

       {/* Elegant Analytical Stat Widgets */}
       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Total Registered Links */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">المنصات المسجلة</p>
                <p className="text-2xl font-black text-slate-800 font-mono">
                    {summaryStats.total} <span className="text-xs text-slate-400 font-bold font-sans">منصة كلية</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                <Globe className="w-5 h-5 text-slate-700" />
             </div>
          </div>

          {/* Active Links */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">المنصات النشطة بالواجهة</p>
                <p className="text-2xl font-black text-emerald-600 font-mono">
                    {summaryStats.active} <span className="text-xs text-emerald-400 font-bold font-sans">تظهر للزوار</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <Check className="w-5 h-5" />
             </div>
          </div>

          {/* UTM Tracked Campaign links */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">روابط بتعقّب UTM نشط</p>
                <p className="text-2xl font-black text-indigo-600 font-mono">
                    {summaryStats.utmTracked} <span className="text-xs text-indigo-400 font-bold font-sans">حملة مسجلة</span>
                </p>
             </div>
             <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                <BarChart className="w-5 h-5" />
             </div>
          </div>

          {/* Insecure flagged links */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between group hover:shadow-md transition-all relative overflow-hidden">
             {summaryStats.insecure > 0 && (
                <div className="absolute top-0 left-0 w-1.5 h-full bg-rose-500 animate-pulse" />
             )}
             <div>
                <p className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">مؤشرات الأمان والبروتوكول</p>
                <p className={`text-2xl font-black font-mono ${summaryStats.insecure > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {summaryStats.insecure} <span className="text-xs text-slate-400 font-bold font-sans">روابط غير آمنة</span>
                </p>
             </div>
             <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${summaryStats.insecure > 0 ? 'bg-amber-50 border border-amber-100 text-amber-600' : 'bg-slate-50 border border-slate-200 text-slate-500'}`}>
                <ShieldAlert className="w-5 h-5" />
             </div>
          </div>
       </div>

       {/* Security Guidelines */}
       <div className="bg-emerald-700lue-50/50 rounded-3xl border border-blue-100 p-5 flex items-start gap-4 text-xs font-bold text-blue-900 shadow-xs relative overflow-hidden">
          <div className="absolute top-[-30px] right-[-30px] w-20 h-20 bg-emerald-700lue-500/10 rounded-full blur-xl pointer-events-none" />
          <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5 animate-bounce" />
          <div>
             <h4 className="font-black text-blue-950 mb-1">توجيه التوثيق والبروتوكولات الآمنة</h4>
             <p className="text-blue-800 leading-relaxed font-bold">
                يرجى التأكد من أن جميع عناوين الروابط تبدأ ببروتوكول تصفح متكامل <code className="bg-emerald-700lue-100/70 text-blue-950 px-1.5 py-0.5 rounded font-mono">https://</code> أو صيغة المراسلة الخاصة بالدعم الفني <code className="bg-emerald-700lue-100/70 text-blue-950 px-1.5 py-0.5 rounded font-mono">mailto:</code> أو روابط الاتصال بالهاتف <code className="bg-emerald-700lue-100/70 text-blue-950 px-1.5 py-0.5 rounded font-mono">tel:</code>. روابط الـ HTTP غير الآمنة قد تحجب من قبل متصفحات زوار المتجر وتؤثر على معدل التحول.
             </p>
          </div>
       </div>

       {/* Success Banner */}
       <AnimatePresence>
          {successMsg && (
             <motion.div 
               initial={{ opacity: 0, y: -10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-2xl font-black flex justify-center items-center gap-2.5 text-xs shadow-xs"
             >
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span>{successMsg}</span>
             </motion.div>
          )}
       </AnimatePresence>

       {/* Links Dynamic Board and Cards */}
       <div className="space-y-6">
          <AnimatePresence initial={false}>
             {links.map((link, index) => {
                const isSecure = !link.url || link.url.startsWith('https://') || link.url.startsWith('mailto:') || link.url.startsWith('tel:');
                
                return (
                   <motion.div 
                     layout
                     initial={{ opacity: 0, y: 15 }}
                     animate={{ opacity: 1, y: 0 }}
                     exit={{ opacity: 0, scale: 0.95 }}
                     transition={{ duration: 0.2 }}
                     key={link.id} 
                     className={cn(
                       "bg-white rounded-3xl border transition-all relative overflow-hidden group shadow-sm hover:shadow-md",
                       link.isActive 
                         ? isSecure ? 'border-slate-200 bg-white' : 'border-amber-300 bg-white'
                         : 'border-slate-200 bg-slate-50/40 opacity-75'
                     )}
                   >
                      <div className="p-6 md:p-8 flex flex-col md:flex-row gap-6">
                         
                         {/* Ordering Controls Widget on the Left/Right depending on RTL */}
                         <div className="flex flex-row md:flex-col justify-center items-center gap-1 bg-slate-50 p-1.5 md:p-1 rounded-2xl border border-slate-200 self-center md:self-auto shrink-0">
                            <button 
                              type="button"
                              onClick={() => { moveUp(index); }} 
                              disabled={index === 0} 
                              className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-300 transition-all cursor-pointer"
                              title="نقل خطوة للأعلى"
                            >
                               <ChevronUp className="w-5 h-5" />
                            </button>
                            
                            <span className="text-[10px] font-mono font-black text-slate-400 select-none px-2 py-0.5">
                               {index + 1}
                            </span>

                            <button 
                              type="button"
                              onClick={() => { moveDown(index); }} 
                              disabled={index === links.length - 1} 
                              className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-300 transition-all cursor-pointer"
                              title="نقل خطوة للأسفل"
                            >
                               <ChevronDown className="w-5 h-5" />
                            </button>
                         </div>

                         {/* Core Link Editor Body */}
                         <div className="flex-1 space-y-4">
                            
                            {/* Card Horizontal Header */}
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
                               <div className="flex items-center gap-3">
                                  {/* Dynamic SVG / Lucide Icon container */}
                                  {link.icon ? (
                                    <div 
                                      className="w-11 h-11 bg-slate-50 text-slate-800 border border-slate-200 rounded-2xl flex items-center justify-center shadow-inner shrink-0 group-hover:bg-slate-900 group-hover:text-white transition-colors [&>svg]:w-5 [&>svg]:h-5" 
                                      dangerouslySetInnerHTML={{ __html: link.icon }} 
                                    />
                                  ) : (
                                    <div className="w-11 h-11 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center shadow-inner shrink-0">
                                       <LinkIcon className="w-5 h-5" />
                                    </div>
                                  )}
                                  
                                  <div>
                                     {link.isCustom ? (
                                        <div className="flex items-center gap-1.5">
                                           <input 
                                             value={link.platform}
                                             onChange={(e) => updateLink(index, 'platform', e.target.value)}
                                             placeholder="اسم المنصة المخصصة"
                                             className="text-base font-black text-slate-800 border-b border-dashed border-slate-300 focus:border-slate-900 outline-none bg-transparent py-0.5 w-44"
                                           />
                                           <span className="px-1.5 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 text-[9px] font-black rounded-lg">رابط مخصص</span>
                                        </div>
                                     ) : (
                                        <h3 className="text-base font-black text-slate-900">{link.platform}</h3>
                                     )}
                                     <p className="text-[10px] text-slate-400 font-bold mt-1">منصة توصيل اجتماعي وتتبع مستخدمين</p>
                                  </div>
                               </div>

                               <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                                  {/* Active Switch button */}
                                  <button 
                                    type="button"
                                    onClick={() => updateLink(index, 'isActive', !link.isActive)} 
                                    className={cn(
                                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border shadow-xs active:scale-95",
                                      link.isActive 
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100" 
                                        : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100"
                                    )}
                                  >
                                    <span className={cn("w-2 h-2 rounded-full", link.isActive ? "bg-emerald-500 animate-pulse" : "bg-slate-400")} />
                                    {link.isActive ? 'مفعلة بالمتجر' : 'معطلة مؤقتاً'}
                                  </button>

                                  {/* Delete link container */}
                                  <button 
                                    type="button"
                                    onClick={() => removeLink(index)} 
                                    className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-xl transition-all cursor-pointer active:scale-95 ml-1"
                                    title="حذف المنصة"
                                  >
                                     <Trash2 className="w-4 h-4" />
                                  </button>
                               </div>
                            </div>

                            {/* Link inputs and details */}
                            <div className="flex flex-col gap-4">
                               <div className="flex flex-col md:flex-row gap-3">
                                  {/* Link Destination Input */}
                                  <div className="flex-1 relative">
                                     <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none">
                                        <LinkIcon className="h-4 w-4 text-slate-400" />
                                     </div>
                                     <input 
                                        value={link.url}
                                        dir="ltr"
                                        onChange={(e) => updateLink(index, 'url', e.target.value)}
                                        placeholder="https://yourpage.com/profile"
                                        className={cn(
                                          "w-full py-3.5 pl-4 pr-11 border rounded-2xl text-left outline-none transition-all font-mono text-xs focus:ring-4 placeholder:text-slate-400",
                                          !isSecure && link.url.length > 0 
                                            ? 'border-amber-300 focus:border-amber-500 bg-amber-50/20 focus:ring-amber-500/10' 
                                            : 'border-slate-200 focus:border-slate-800 bg-slate-50/50 focus:ring-slate-900/5'
                                        )}
                                     />
                                  </div>
                                  
                                  {/* UTM Maker Trigger Button */}
                                  <button 
                                     type="button"
                                     onClick={() => openUtmBuilder(index)} 
                                     className="whitespace-nowrap px-4 py-3.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-black rounded-2xl flex items-center justify-center gap-1.5 transition-all text-xs cursor-pointer shadow-xs active:scale-95"
                                  >
                                     <BarChart className="w-4 h-4 text-indigo-600" />
                                     <span>إنشاء تتبع UTM</span>
                                  </button>
                               </div>

                               {/* Dynamic Unsecure Notification Warning */}
                               {!isSecure && link.url.length > 0 && (
                                  <div className="p-3 bg-amber-50/40 border border-amber-100 rounded-xl flex items-start gap-2.5 text-[11px] font-bold text-amber-900">
                                     <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                     <p>بروتوكول الرابط المكتوب لا يتضمن مصادقة تصفح كاملة. نقترح أن يبدأ بـ http أو https أو عنوان mailto: / tel: لضمان التوافق مع متصفحات آبل وجوجل كروم.</p>
                                  </div>
                               )}

                               {/* Interactive custom icon rendering layout */}
                               {link.isCustom && (
                                  <div className="flex flex-col gap-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                     <div className="flex items-center justify-between text-[11px] font-black text-slate-500">
                                        <label>كود أيقونة المنصة للتصميم (منسق بصيغة SVG ومساحة 20px)</label>
                                        <span className="text-indigo-600">كود مدمج بالكامل</span>
                                     </div>
                                     <textarea 
                                        value={link.icon}
                                        dir="ltr"
                                        onChange={(e) => updateLink(index, 'icon', e.target.value)}
                                        placeholder="مثال: <svg xmlns='http://www.w3.org/2000/svg' ...>...</svg>"
                                        className="w-full p-4 border border-slate-200 focus:border-slate-800 bg-white rounded-xl text-left outline-none font-mono text-xs h-[75px] resize-none focus:ring-4 focus:ring-slate-950/5 transition-all"
                                     />
                                  </div>
                                )}
                            </div>

                         </div>
                      </div>
                   </motion.div>
                );
             })}
          </AnimatePresence>

          {/* Empty State visual card */}
          {links.length === 0 && (
             <div className="text-center text-slate-400 font-bold bg-[#fafbfc] p-12 md:p-16 rounded-3xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-4">
                <div className="w-20 h-20 bg-white rounded-3xl border border-slate-200 shadow-sm flex items-center justify-center text-slate-300">
                   <Share2 className="w-8 h-8 text-slate-400/80" />
                </div>
                <div>
                   <p className="font-black text-slate-700 text-sm">قائمة قنوات التواصل لا تحتوي على أي مدخلات</p>
                   <p className="text-xs text-slate-400 font-bold mt-1 max-w-[280px] mx-auto leading-relaxed">قم بالنقر على خيار "أضف منصة تواصل" المدرج بالأسفل لبدء دمج منصات التواصل الخاصة بالأكاديمية والطلاب.</p>
                </div>
             </div>
          )}
       </div>

       {/* Form Footer Action triggers */}
       <div className="flex flex-col sm:flex-row gap-4 border-t border-slate-100 pt-8 mt-12">
          {/* Add Platform Dialog component (Opens a beautifully aligned secure Modal) */}
          <div className="flex-1">
             <button 
               type="button"
               onClick={() => setPlatformSelectorOpen(true)} 
               className="w-full py-4 px-4 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-800 font-extrabold hover:bg-emerald-100 hover:border-emerald-300 transition-all flex justify-center items-center gap-2 cursor-pointer text-xs active:scale-95"
             >
               <Plus className="w-4 h-4 text-emerald-600" />
               <span>إضافة قناة جديدة بالمتجر</span>
             </button>
             
             <Portal>
                <AnimatePresence>
                   {platformSelectorOpen && (
                     <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto" dir="rtl">
                        {/* Backdrop modal support */}
                        <motion.div 
                          initial={{ opacity: 0, y: 10, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.95 }}
                          className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col text-right max-h-[90vh] border border-slate-250 relative z-50"
                        >
                           <div className="bg-slate-900 text-white px-6 py-4 border-b border-slate-850 flex items-center justify-between shrink-0">
                             <div className="flex items-center gap-2"><Share2 className="w-4 h-4 text-emerald-400 shrink-0" /><span className="text-base font-black text-slate-900">إضافة قناة تواصل</span></div><button type="button" onClick={() => setPlatformSelectorOpen(false)} className="p-1 px-2.5 bg-white/10 hover:bg-white/20 text-slate-300 hover:text-slate-900 rounded-lg text-[11px] font-black transition-colors cursor-pointer">إغلاق</button>
                           </div>
                           <div className="p-6 overflow-y-auto max-h-[50vh] grid grid-cols-2 sm:grid-cols-3 gap-3 flex-1">
                             {PREDEFINED_PLATFORMS.map(pf => (
                               <button 
                                 key={pf.id} 
                                 type="button"
                                 onClick={() => addPredefinedPlatform(pf)} 
                                 className="flex flex-col items-center justify-center gap-2.5 p-3.5 rounded-2xl hover:bg-emerald-50 hover:text-emerald-990 hover:border-emerald-200 text-slate-700 transition-all border border-slate-100 cursor-pointer active:scale-95 text-center bg-slate-50/50 group"
                               >
                                  <div className="w-10 h-10 rounded-xl bg-white group-hover:bg-emerald-100/40 flex items-center justify-center text-slate-650 shadow-sm [&>svg]:w-5 [&>svg]:h-5 group-hover:text-emerald-600 transition-colors" dangerouslySetInnerHTML={{ __html: pf.icon }} />
                                  <span className="text-[11px] font-black">{pf.name}</span>
                               </button>
                             ))}
                             <button 
                               type="button"
                               onClick={addCustomPlatform} 
                               className="col-span-full flex items-center justify-center gap-2.5 p-4 mt-2 rounded-2xl bg-slate-50 hover:bg-emerald-50 hover:border-emerald-250 hover:text-emerald-900 text-slate-600 transition-all border border-dashed border-slate-300 cursor-pointer font-black text-xs active:scale-95"
                             >
                                <Plus className="w-4 h-4 text-emerald-500" />
                                <span>إنشاء منصة تواصل مخصصة بالكامل</span>
                             </button>
                           </div>
                        </motion.div>
                     </div>
                   )}
                </AnimatePresence>
             </Portal>
          </div>
          
          {/* Main Save changes execution button */}
          <button 
            type="button"
            disabled={isSaving} 
            onClick={handleSave} 
            className="flex-1 bg-slate-900 text-white font-black py-4 px-4 rounded-2xl shadow-lg shadow-slate-950/5 hover:bg-slate-950 hover:shadow-slate-950/10 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0 flex justify-center items-center gap-2 transition-all cursor-pointer text-xs"
          >
            {isSaving ? (
               <>
                  <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>جاري تطبيق النشر والمزامنة...</span>
               </>
            ) : (
               <>
                  <Save className="w-4.5 h-4.5 text-emerald-400" />
                  <span>حفظ التعديلات ونشرها للمتصفحين</span>
               </>
            )}
          </button>
       </div>

       {/* Beautiful Redesigned UTM Modal */}
       <Portal>
         <AnimatePresence>
            {utmModal && (
              <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto" dir="rtl">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col text-right"
                >
                  {/* Modal Header */}
                  <div className="bg-indigo-900/95 p-6 text-white relative">
                    <div className="absolute top-5 left-5">
                       <button 
                         type="button"
                         onClick={() => setUtmModal(null)} 
                         className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors cursor-pointer"
                       >
                         <XCircle className="w-5 h-5 text-indigo-300" />
                        </button>
                    </div>
                    <h3 className="text-lg md:text-xl font-black mb-1.5 flex items-center gap-2">
                       <BarChart className="w-5 h-5 text-emerald-400" />
                       <span>صانع ومركب تتبع الزوار الذكي (UTM)</span>
                    </h3>
                    <p className="text-indigo-200 text-[10.5px] font-bold leading-relaxed">
                       تعد الـ UTM طريقة معيارية لفلترة وتتبع الزيارات القادمة من انستغرام، تويتر، وسناب شات داخل نظام Google Analytics بدقة عالية وموثوقية بالغة.
                    </p>
                  </div>
                  
                  {/* Modal Fields */}
                  <div className="p-6 space-y-4">
                     <div className="flex flex-col gap-1.5">
                       <label className="text-xs font-black text-slate-500">مصدر جهات الزيارة والحملة (utm_source)</label>
                       <input 
                         value={utmModal.source}
                         onChange={e => setUtmModal({...utmModal, source: e.target.value})}
                         className="w-full p-3.5 border border-slate-200 rounded-xl bg-slate-50 focus:border-indigo-600 focus:bg-white outline-none font-mono text-xs font-semibold text-slate-800"
                         placeholder="مثال: azai_company"
                         dir="ltr"
                       />
                       <span className="text-[10px] text-slate-400 font-bold">اسم العلامة لمتجرك أو المصدر الشامل</span>
                     </div>

                     <div className="flex flex-col gap-1.5">
                       <label className="text-xs font-black text-slate-500">وسيط وناقل الحركة البريدي (utm_medium)</label>
                       <input 
                         value={utmModal.medium}
                         onChange={e => setUtmModal({...utmModal, medium: e.target.value})}
                         className="w-full p-3.5 border border-slate-200 rounded-xl bg-slate-50 focus:border-indigo-600 focus:bg-white outline-none font-mono text-xs font-semibold text-slate-800"
                         placeholder="مثال: footer_social"
                         dir="ltr"
                       />
                       <span className="text-[10px] text-slate-400 font-bold">أين يرسو الرابط (تذييل الموقع، زر بارز، أو منشور)</span>
                     </div>

                     <div className="flex flex-col gap-1.5">
                       <label className="text-xs font-black text-indigo-700">معرّف واسم الحملة النشطة (utm_campaign)</label>
                       <input 
                         value={utmModal.campaign}
                         onChange={e => setUtmModal({...utmModal, campaign: e.target.value})}
                         className="w-full p-3.5 border border-indigo-200 rounded-xl bg-indigo-50/50 focus:border-indigo-600 focus:bg-white outline-none font-mono text-xs font-black text-indigo-900"
                         placeholder="مثال: instagram_promo_2024"
                         dir="ltr"
                       />
                       <span className="text-[10px] text-indigo-400 font-bold">يفضّل تجنب كتابة مسافات فارغة أو حروف عربية في معرّفات التتبع</span>
                     </div>
                  </div>

                  {/* Modal Actions */}
                  <div className="p-6 bg-slate-50/70 border-t border-slate-100 flex gap-3">
                     <button 
                       type="button"
                       onClick={applyUtm} 
                       className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-black py-3.5 px-4 rounded-xl transition-all shadow-sm shadow-indigo-600/10 cursor-pointer text-xs text-center"
                     >
                       ربط وتعديل الكود للرابط
                     </button>
                     <button 
                       type="button"
                       onClick={() => setUtmModal(null)} 
                       className="px-6 py-3.5 border border-slate-200 bg-white text-slate-650 font-extrabold rounded-xl hover:bg-slate-50 transition-all cursor-pointer text-xs"
                     >
                       تراجع
                     </button>
                  </div>
                </motion.div>
              </div>
            )}
         </AnimatePresence>
       </Portal>
    </div>
  );
};

