import React, { useState } from 'react';
import { useStore } from '@client/context/StoreContext';
import { storeService } from '@client/services/storeService';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Globe, Sparkles, X, ShieldCheck, FileText } from 'lucide-react';

export const Footer: React.FC = () => {
  const { settings, categories } = useStore();
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | null>(null);

  const siteTitle = settings?.siteName || '';
  const siteDesc = settings?.metaDescription || '';

  const socialLinksList = React.useMemo(() => {
    if (!settings?.socialLinks) return [];
    if (Array.isArray(settings.socialLinks)) return settings.socialLinks;
    if (typeof settings.socialLinks === 'string') {
      try {
        const parsed = JSON.parse(settings.socialLinks);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }, [settings?.socialLinks]);

  const activeCategories = React.useMemo(() => {
    if (!categories || categories.length === 0) return [];
    return categories.filter(c => c.isActive !== false).slice(0, 5);
  }, [categories]);

  const getIcon = (platform: string, url: string = '') => {
    const str = `${platform} ${url}`.toLowerCase();
    if (str.includes('youtube') || str.includes('youtu.be')) return <i className="fa-brands fa-youtube fa-lg"></i>;
    if (str.includes('facebook') || str.includes('fb.com')) return <i className="fa-brands fa-facebook fa-lg"></i>;
    if (str.includes('instagram') || str.includes('instagr.am')) return <i className="fa-brands fa-instagram fa-lg"></i>;
    if (str.includes('twitter') || str.includes('x.com') || str.includes('t.co')) return <i className="fa-brands fa-x-twitter fa-lg"></i>;
    if (str.includes('tiktok') || str.includes('vm.tiktok')) return <i className="fa-brands fa-tiktok fa-lg"></i>;
    if (str.includes('snapchat')) return <i className="fa-brands fa-snapchat fa-lg"></i>;
    if (str.includes('linkedin')) return <i className="fa-brands fa-linkedin fa-lg"></i>;
    if (str.includes('whatsapp') || str.includes('wa.me')) return <i className="fa-brands fa-whatsapp fa-lg"></i>;
    if (str.includes('telegram') || str.includes('t.me')) return <i className="fa-brands fa-telegram fa-lg"></i>;
    return <Globe className="w-5 h-5" />;
  };

  const activeSocials = socialLinksList.filter((link: any) => link && link.isActive !== false && link.url);

  return (
    <footer className="relative z-0 bg-[#0e0e0e] text-slate-200 pt-20 md:pt-24 pb-8 overflow-hidden border-t border-[#222222]" id="main-footer" dir="rtl">
      {/* Background Subtle Tech Pattern Accent */}
      <div className="absolute inset-0 tech-grid-pattern opacity-40 pointer-events-none" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-y-10 gap-x-6 md:gap-12 lg:gap-8 mb-16">
          
          {/* Logo & About */}
          <div className="col-span-2 md:col-span-12 lg:col-span-4 space-y-6 flex flex-col items-center md:items-start text-center md:text-right pr-0 md:pr-2">
            <Link to="/" className="flex flex-col md:flex-row items-center gap-3 group">
              {settings?.logo ? (
                <img src={settings.logo} alt={siteTitle || "AZAI"} className="h-12 max-w-[200px] object-contain transition-transform group-hover:scale-105" />
              ) : (
                <>
                  <div className="relative flex items-center justify-center w-12 h-12 bg-gradient-to-br from-[#1e1e1e] to-[#141414] border border-[#fbd700]/50 rounded-2xl text-[#fbd700] shadow-lg group-hover:border-[#fbd700] group-hover:shadow-[0_0_20px_rgba(251,215,0,0.35)] transition-all">
                    <span className="font-black text-xl tracking-tighter text-[#fbd700]">AZ</span>
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#fbd700] animate-pulse"></span>
                  </div>
                  <div className="flex flex-col text-right">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-black text-white group-hover:text-[#fbd700] transition-colors tracking-tight">
                        {siteTitle || 'شركة AZAI'}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#fbd700] tracking-wider">
                      Software & Digital Marketing Solutions
                    </span>
                  </div>
                </>
              )}
            </Link>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-400 font-normal max-w-sm px-4 md:px-0">
              {siteDesc || 'شركة أزاي (AZAI) تقدم حلولاً برمجية رائدة، هندسة أنظمة متكاملة، واستراتيجيات تسويق رقمي تضمن نمو الأعمال وتحقيق أعلى عوائد استثمارية.'}
            </p>
            
            {/* Social Media */}
            <div className="pt-2 w-full flex justify-center md:justify-start">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                {activeSocials.length > 0 ? activeSocials.map((link: any, idx: number) => (
                  <a 
                    key={idx} 
                    href={link.url} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    onClick={() => storeService.trackSocial()}
                    className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#181818] border border-[#2a2a2a] text-slate-300 hover:bg-[#fbd700] hover:border-[#fbd700] hover:text-black transition-all duration-300 shadow-sm"
                    title={link.platform}
                  >
                    <span className="flex items-center justify-center w-5 h-5">
                      {link.icon ? (
                        <span dangerouslySetInnerHTML={{ __html: link.icon }} className="w-full h-full object-contain flex items-center content-center justify-center [&>svg]:w-5 [&>svg]:h-5" />
                      ) : (
                        getIcon(link.platform, link.url)
                      )}
                    </span>
                  </a>
                )) : (
                  <div className="flex gap-2.5">
                    {[
                      { platform: 'facebook', url: 'https://www.facebook.com/azaicompany00/' },
                      { platform: 'linkedin', url: 'https://linkedin.com' },
                      { platform: 'whatsapp', url: 'https://whatsapp.com' }
                    ].map((item, idx) => (
                      <a 
                        key={idx} 
                        href={item.url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#181818] border border-[#2a2a2a] text-slate-300 hover:bg-[#fbd700] hover:border-[#fbd700] hover:text-black transition-all shadow-sm"
                      >
                        {getIcon(item.platform, item.url)}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="col-span-1 md:col-span-4 lg:col-span-2 lg:col-start-6 space-y-4 md:space-y-5 flex flex-col items-start text-right">
             <h4 className="text-white font-bold text-sm border-b border-[#fbd700]/40 pb-2 flex items-center gap-2">
               <span className="w-2 h-2 rounded-full bg-[#fbd700]"></span>
               روابط سريعة
             </h4>
             <ul className="space-y-2.5 w-full flex flex-col items-start">
               {[
                 { path: '/', label: 'الرئيسية' },
                 { path: '/courses', label: 'الدورات' },
                 { path: '/shop', label: 'المتجر' },
                 { path: '/portfolio', label: 'أعمالنا' },
                 { path: '/offers', label: 'العروض' },
                 { path: '/verify-certificate', label: 'التحقق من الشهادات' }
               ].map((item, idx) => (
                 <li key={idx}>
                   <Link to={item.path} className="text-slate-400 hover:text-[#fbd700] font-medium text-xs sm:text-sm transition-colors flex items-center justify-start gap-2 group">
                     <span className="w-1.5 h-1.5 rounded-full bg-[#333333] group-hover:bg-[#fbd700] transition-colors"></span> {item.label}
                   </Link>
                 </li>
               ))}
             </ul>
          </div>

          {/* Services & Offerings */}
          <div className="col-span-1 md:col-span-4 lg:col-span-2 space-y-4 md:space-y-5 flex flex-col items-start text-right">
             <h4 className="text-white font-bold text-sm border-b border-[#fbd700]/40 pb-2 flex items-center gap-2">
               <span className="w-2 h-2 rounded-full bg-[#fbd700]"></span>
               خدماتنا الأساسية
             </h4>
             <ul className="space-y-2.5 w-full flex flex-col items-start">
               {[
                 { path: '/courses', label: 'تطوير البرمجيات والتطبيقات' },
                 { path: '/courses', label: 'هندسة النظم والبنى السحابية' },
                 { path: '/courses', label: 'الحملات الإعلانية والتسويق الرقمي' },
                 { path: '/courses', label: 'تحسين محركات البحث SEO' },
                 { path: '/shop', label: 'استشارات التحول الرقمي' }
               ].map((item, idx) => (
                 <li key={idx}>
                   <Link to={item.path} className="text-slate-400 hover:text-[#fbd700] font-medium text-xs sm:text-sm transition-colors flex items-center justify-start gap-2 group">
                     <span className="w-1.5 h-1.5 rounded-full bg-[#333333] group-hover:bg-[#fbd700] transition-colors"></span> {item.label}
                   </Link>
                 </li>
               ))}
             </ul>
          </div>

          {/* Contact Info */}
          <div className="col-span-2 md:col-span-4 lg:col-span-3 flex flex-col items-start text-right mt-2 md:mt-0">
             <h4 className="text-white font-bold text-sm border-b border-[#fbd700]/40 pb-2 mb-4 w-full flex items-center gap-2">
               <span className="w-2 h-2 rounded-full bg-[#fbd700]"></span>
               التواصل والاعتماد
             </h4>
             <ul className="space-y-3 w-full">
               <li className="flex flex-row items-center gap-3 text-slate-300 group w-full bg-[#151515] p-3 rounded-2xl border border-[#262626]">
                 <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-[#222222] border border-[#333333] flex items-center justify-center text-[#fbd700]">
                    <MapPin className="w-4.5 h-4.5" />
                 </div>
                 <div className="flex flex-col items-start text-right">
                   <span className="text-[10px] font-bold text-[#fbd700]">المقر والعمليات</span>
                   <span className="text-xs font-semibold text-white">
                     {settings?.address || 'رام الله / القدس / خدمات عن بُعد عالمياً'}
                   </span>
                 </div>
               </li>
               <li className="flex flex-row items-center gap-3 text-slate-300 group w-full bg-[#151515] p-3 rounded-2xl border border-[#262626]">
                 <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-[#222222] border border-[#333333] flex items-center justify-center text-[#fbd700]">
                    <Phone className="w-4.5 h-4.5" />
                 </div>
                 <div className="flex flex-col items-start text-right">
                   <span className="text-[10px] font-bold text-[#fbd700]">الهاتف المباشر / واتساب</span>
                   {settings?.phone ? (
                     <a href={`tel:${settings.phone}`} className="text-xs font-bold text-white hover:text-[#fbd700] transition-colors" dir="ltr">
                       {settings.phone}
                     </a>
                   ) : (
                     <span className="text-xs font-bold text-white" dir="ltr">+970 599 000 000</span>
                   )}
                 </div>
               </li>
               <li className="flex flex-row items-center gap-3 text-slate-300 group w-full bg-[#151515] p-3 rounded-2xl border border-[#262626]">
                 <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-[#222222] border border-[#333333] flex items-center justify-center text-[#fbd700]">
                    <Mail className="w-4.5 h-4.5" />
                 </div>
                 <div className="flex flex-col items-start text-right">
                   <span className="text-[10px] font-bold text-[#fbd700]">البريد الرسمي</span>
                   {settings?.email ? (
                     <a href={`mailto:${settings.email}`} className="text-xs font-medium text-white hover:text-[#fbd700] transition-colors break-all">
                       {settings.email}
                     </a>
                   ) : (
                     <span className="text-xs font-medium text-white">contact@azai.com</span>
                   )}
                 </div>
               </li>
             </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-[#222222] flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-right">
          <p className="text-xs text-slate-500 font-normal">
            © {new Date().getFullYear()} {siteTitle || 'شركة AZAI'}. جميع الحقوق محفوظة للحلول البرمجية والتسويق الرقمي.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6">
             <button 
               onClick={() => setPolicyModal('privacy')} 
               className="text-xs text-slate-400 hover:text-[#fbd700] font-normal transition-colors cursor-pointer"
             >
               سياسة الخصوصية وحماية البيانات
             </button>
             <button 
               onClick={() => setPolicyModal('terms')} 
               className="text-xs text-slate-400 hover:text-[#fbd700] font-normal transition-colors cursor-pointer"
             >
               شروط الخدمة والتعاقد
             </button>
             <Link to="/verify-certificate" className="text-xs text-slate-400 hover:text-[#fbd700] font-normal transition-colors">
               فحص الشهادات والاعتمادات
             </Link>
          </div>
        </div>
      </div>

      {/* Policy / Terms Modal */}
      {policyModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md flex items-center justify-center p-4 z-[9999] overflow-y-auto animate-in fade-in duration-200" dir="rtl">
          <div className="bg-white text-slate-900 border border-slate-200 max-w-2xl w-full rounded-3xl overflow-hidden shadow-2xl relative my-auto">
            <div className="bg-slate-50 border-b border-slate-200 p-6 relative flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-brand-accent/20 rounded-xl text-slate-900 border border-brand-accent/40">
                  {policyModal === 'privacy' ? <ShieldCheck className="w-6 h-6 text-brand-accent" /> : <FileText className="w-6 h-6 text-brand-accent" />}
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900">
                    {policyModal === 'privacy' ? 'سياسة الخصوصية وحماية البيانات' : 'الشروط والأحكام'}
                  </h3>
                  <p className="text-xs font-bold text-slate-500 mt-0.5">{siteTitle}</p>
                </div>
              </div>
              <button 
                onClick={() => setPolicyModal(null)}
                className="p-2 bg-slate-200/80 hover:bg-slate-300 rounded-full text-slate-700 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 md:p-8 space-y-4 text-sm text-slate-700 leading-relaxed max-h-[65vh] overflow-y-auto">
              {policyModal === 'privacy' ? (
                <>
                  <p className="font-bold text-slate-900">
                    تلتزم {siteTitle} بحماية خصوصية وحرمة بيانات كافة طالباتنا وزائرات منصتنا وفق أعلى معايير الأمان الرقمي.
                  </p>
                  <h4 className="font-black text-slate-900 pt-2 border-t border-slate-100">1. جمع البيانات واستخدامها</h4>
                  <p>نجمع البيانات الأساسية اللازمة لإكمال عملية التسجيل في الدورات، شحن الطلبات المادية، وإصدار الشهادات المعتمدة، وتشمل: الاسم الكامل، البريد الإلكتروني، ورقم الجوال والعنوان.</p>
                  
                  <h4 className="font-black text-slate-900 pt-2 border-t border-slate-100">2. الأمان والتشفير</h4>
                  <p>تتم كافة المعاملات المالية ومعلومات الدفع عبر بوابات دفع إلكترونية مشفرة وآمنة تماماً (SSL / TLS)، ولا نقوم بتخزين أي أرقام بطاقات ائتمانية على خوادمنا.</p>
                  
                  <h4 className="font-black text-slate-900 pt-2 border-t border-slate-100">3. مشاركة البيانات</h4>
                  <p>نضمن عدم بيع أو مشاركة بياناتكِ الشخصية مع أي طرف ثالث لأغراض تسويقية. يتم مشاركة عنوان الشحن فقط مع شركات التوصيل المعتمدة لإيصال الطرود.</p>
                </>
              ) : (
                <>
                  <p className="font-bold text-slate-900">
                    مرحباً بكِ في {siteTitle}. تحكم هذه الشروط والأحكام استخدامك للمنصة والدورات والمنتجات المقدمة.
                  </p>
                  <h4 className="font-black text-slate-900 pt-2 border-t border-slate-100">1. حقوق الملكية الفكرية</h4>
                  <p>جميع المحتويات التعليمية والفيديوهات المرفقة بالدورات مملوكة حصرياً لـ {siteTitle}. يمنع منعاً باتاً تسجيل، إعادة نشر، أو مشاركة حسابكِ الشخصي مع أي شخص آخر.</p>
                  
                  <h4 className="font-black text-slate-900 pt-2 border-t border-slate-100">2. الاشتراكات والوصول</h4>
                  <p>تمنحكِ سداد رسوم الدورة حق الوصول الشخصي للمادة التدريبية حسب نظام الدورة. يتم تفعيل المحتوى فور إتمام عملية الدفع الإلكتروني بنجاح.</p>
                  
                  <h4 className="font-black text-slate-900 pt-2 border-t border-slate-100">3. سياسة الاسترجاع</h4>
                  <p>نظراً لطبيعة المحتوى الرقمي والدورات المباشرة، يمكن طلب الاسترجاع قبل فتح الفيديوهات التعليمية أو بدء المادة المسجلة وفق سياسة الأكاديمية المعتمدة.</p>
                </>
              )}
            </div>

            <div className="bg-slate-50 border-t border-slate-200 p-4 text-left">
              <button
                onClick={() => setPolicyModal(null)}
                className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};


