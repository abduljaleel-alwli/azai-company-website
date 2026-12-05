import React from "react";
import { Award, ShieldCheck, Star, Sparkles, GraduationCap, CheckCircle2, BadgeCheck } from "lucide-react";
import { CertificateTemplate } from "../pages/admin/views/lms/curriculum/curriculum.types";

export interface ProfessionalCertificateProps {
  template?: Partial<CertificateTemplate> | null;
  data?: {
    studentName?: string;
    courseTitle?: string;
    completionDate?: string;
    serialNumber?: string;
    gradeOrScore?: number;
    qrCodeDataUrl?: string;
    verificationHash?: string;
    instructorName?: string;
  };
  mode?: "preview" | "full" | "print";
  className?: string;
}

export const FONT_OPTIONS = [
  { id: "Amiri, serif", label: "الخط الأميري الملكي (Amiri)", category: "كلاسيكي فاخر" },
  { id: "'Aref Ruqaa', serif", label: "خط الرقعة التراثي (Aref Ruqaa)", category: "خط عربي أصيل" },
  { id: "Cairo, sans-serif", label: "خط القاهرة (Cairo)", category: "عصري واحترافي" },
  { id: "Tajawal, sans-serif", label: "خط تجول (Tajawal)", category: "مودرن متوازن" },
  { id: "Almarai, sans-serif", label: "خط المراعي (Almarai)", category: "رسمي واضح" },
  { id: "Cinzel, serif", label: "Cinzel Serif (عالمي لاتيني)", category: "International Luxury" },
  { id: "'Playfair Display', serif", label: "Playfair Display", category: "Serif Classic" },
];

export const ProfessionalCertificate: React.FC<ProfessionalCertificateProps> = ({
  template,
  data,
  mode = "full",
  className = "",
}) => {
  const safeData = data || {};
  // Extract template properties with rich defaults
  const accentColor = template?.accentColor || "#d97706"; // Default Amber Gold
  const secondaryColor = template?.secondaryColor || "#0f172a"; // Default Dark Navy
  const bgImageUrl = template?.bgImageUrl || null;
  const signatureName = template?.signatureName || "أ.د. عبدالله الشهري";
  const signatureTitle = template?.signatureTitle || "مدير اعتماد المنصة والأكاديمية";
  const signatureImageUrl = template?.signatureImageUrl || null;
  const accreditationTitle = template?.accreditationTitle || "الأكاديمية الوطنية للتعليم المعتمد";
  const accreditationLogoUrl = template?.accreditationLogoUrl || null;
  const fontFamily = template?.fontFamily || "Amiri, serif";

  // Parse detailed layout configuration
  let layoutConfig: any = {};
  if (template?.layoutConfigJson) {
    try {
      layoutConfig = JSON.parse(template.layoutConfigJson);
    } catch (e) {
      console.warn("Invalid layoutConfigJson:", e);
    }
  }

  const siteLogoUrl = layoutConfig.siteLogoUrl || null;
  const showFrameWithBg = layoutConfig.showFrameWithBg === true;
  const layoutStyle = layoutConfig.layoutStyle || "institutional_dual"; // "institutional_dual" | "royal_classic" | "sidebar_modern" | "executive_minimal"
  const borderStyle = layoutConfig.borderStyle || (bgImageUrl && !showFrameWithBg ? "custom" : "gold_classic");
  const sealStyle = layoutConfig.sealStyle || "gold_seal"; // "gold_seal" | "emerald_crest" | "ribbon_badge" | "royal_stamp" | "none"
  const watermarkStyle = layoutConfig.watermarkStyle || "guilloche";
  const certificateTitle = layoutConfig.certificateTitle || "شهادة إتمام وتأهيل معتمدة";
  const subHeading = layoutConfig.subHeading || "تشهد إدارة الأكاديمية والجهة المعنية بالتأهيل الأكاديمي بأن المتدرب/ـة:";
  const courseCompletionPrefix = layoutConfig.courseCompletionPrefix || "قد أتم/ت بنجاح كامل ومتطلبات التقييم النهائي للدورة التدريبية المعتمدة:";
  
  // Dual signatures
  const signature2Name = layoutConfig.signature2Name || safeData.instructorName || "";
  const signature2Title = layoutConfig.signature2Title || "كبير المدربين والمعلمين";
  const signature2ImageUrl = layoutConfig.signature2ImageUrl || null;

  const showGrade = layoutConfig.showGrade !== false && safeData.gradeOrScore !== undefined;
  const showQrCode = layoutConfig.showQrCode !== false && Boolean(safeData.qrCodeDataUrl);
  const showSerialNumber = layoutConfig.showSerialNumber !== false;
  const showVerificationBadge = layoutConfig.showVerificationBadge !== false;

  const formattedDate = safeData.completionDate
    ? new Date(safeData.completionDate).toLocaleDateString("ar-SA", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : new Date().toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });

  // RENDER SEAL BADGE HELPER
  const renderSealBadge = (sizeClass = "w-16 h-16") => {
    if (sealStyle === "none") return null;

    if (sealStyle === "gold_seal") {
      return (
        <div className={`relative ${sizeClass} rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 p-1 shadow-xl flex items-center justify-center text-white shrink-0 border-2 border-amber-200 group`}>
          <div className="w-full h-full rounded-full border border-amber-100/70 flex flex-col items-center justify-center bg-gradient-to-tr from-amber-800 via-amber-700 to-amber-600 text-center p-1">
            <Award className="w-6 h-6 text-amber-200 drop-shadow" />
            <span className="text-[6.5px] font-black tracking-tight uppercase text-amber-100 leading-none mt-0.5">
              اعتماد رسمي
            </span>
          </div>
        </div>
      );
    }

    if (sealStyle === "emerald_crest") {
      return (
        <div className={`relative ${sizeClass} rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-900 to-slate-900 text-emerald-100 p-1.5 flex flex-col items-center justify-center shadow-xl border-2 border-emerald-400 shrink-0`}>
          <ShieldCheck className="w-6 h-6 text-emerald-300" />
          <span className="text-[6.5px] font-black uppercase text-emerald-200 tracking-wider leading-none mt-0.5">VERIFIED</span>
        </div>
      );
    }

    if (sealStyle === "ribbon_badge") {
      return (
        <div className={`relative ${sizeClass} rounded-full bg-slate-950 text-amber-400 p-1.5 flex flex-col items-center justify-center shadow-xl border-2 border-amber-400 shrink-0`}>
          <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
          <span className="text-[6px] font-extrabold text-amber-100 uppercase tracking-tighter mt-0.5">EXCELLENCE</span>
        </div>
      );
    }

    if (sealStyle === "royal_stamp") {
      return (
        <div className={`relative ${sizeClass} rounded-full bg-gradient-to-br from-amber-600 via-amber-700 to-slate-900 text-amber-200 p-1 shadow-2xl flex items-center justify-center shrink-0 border-2 border-amber-300`}>
          <div className="w-full h-full rounded-full border border-dashed border-amber-300/80 flex flex-col items-center justify-center text-center p-1 bg-amber-950/40">
            <BadgeCheck className="w-6 h-6 text-amber-300" />
            <span className="text-[6px] font-black text-amber-200 leading-none mt-0.5">تأهيل معتمد</span>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className={`relative w-full aspect-[1.414/1] bg-white text-slate-900 overflow-hidden dir-rtl select-none transition-all shadow-2xl rounded-2xl print:rounded-none print:shadow-none print:w-full print:h-full ${className}`}
      style={{ fontFamily }}
    >
      {/* 1. CUSTOM BACKGROUND IMAGE MODE */}
      {bgImageUrl && (
        <div className="absolute inset-0 z-0">
          <img src={bgImageUrl} alt="خلفية الشهادة" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-white/5 pointer-events-none" />
        </div>
      )}

      {/* 2. DYNAMIC DECORATIVE VECTOR BACKGROUNDS & BORDERS */}
      {(!bgImageUrl || showFrameWithBg) && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          {/* Watermark Pattern */}
          {watermarkStyle === "guilloche" && (
            <div className="absolute inset-0 opacity-[0.04] bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:16px_16px]" />
          )}

          {watermarkStyle === "islamic_star" && (
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.03]">
              <svg className="w-[500px] h-[500px] text-amber-700" viewBox="0 0 200 200" fill="currentColor">
                <path d="M100 0 L123 76 L200 100 L123 123 L100 200 L76 123 L0 100 L76 76 Z" />
                <circle cx="100" cy="100" r="70" fill="none" stroke="currentColor" strokeWidth="3" />
              </svg>
            </div>
          )}

          {(borderStyle === "gold_classic" || borderStyle === "custom" || !borderStyle) && (
            <div className="absolute inset-4 border-[5px] border-amber-500/90 rounded-2xl p-2 shadow-inner">
              <div className="absolute inset-1.5 border border-amber-400/50 rounded-xl" />
              <div className="absolute inset-3 border-2 border-amber-300/30 border-dashed rounded-lg" />
              
              {/* Corner Ornaments */}
              <div className="absolute top-1 right-1 w-10 h-10 border-t-4 border-r-4 border-amber-600 rounded-tr-xl flex items-center justify-center">
                <div className="w-2 h-2 bg-amber-500 rounded-full" />
              </div>
              <div className="absolute top-1 left-1 w-10 h-10 border-t-4 border-l-4 border-amber-600 rounded-tl-xl flex items-center justify-center">
                <div className="w-2 h-2 bg-amber-500 rounded-full" />
              </div>
              <div className="absolute bottom-1 right-1 w-10 h-10 border-b-4 border-r-4 border-amber-600 rounded-br-xl flex items-center justify-center">
                <div className="w-2 h-2 bg-amber-500 rounded-full" />
              </div>
              <div className="absolute bottom-1 left-1 w-10 h-10 border-b-4 border-l-4 border-amber-600 rounded-bl-xl flex items-center justify-center">
                <div className="w-2 h-2 bg-amber-500 rounded-full" />
              </div>
            </div>
          )}

          {borderStyle === "royal_crest" && (
            <div className="absolute inset-5 border-4 border-emerald-900 rounded-2xl p-1.5">
              <div className="absolute inset-2 border-2 border-amber-400/80 rounded-xl" />
              <div
                className="absolute top-0 left-0 right-0 h-4 rounded-t-2xl"
                style={{ backgroundColor: accentColor }}
              />
              <div
                className="absolute bottom-0 left-0 right-0 h-4 rounded-b-2xl"
                style={{ backgroundColor: secondaryColor }}
              />
            </div>
          )}

          {borderStyle === "coursera_slate" && (
            <div>
              <div
                className="absolute top-0 left-0 right-0 h-4"
                style={{
                  background: `linear-gradient(to right, ${accentColor}, ${secondaryColor})`,
                }}
              />
              <div className="absolute inset-6 border border-slate-300 rounded-2xl" />
              <div className="absolute bottom-0 left-0 right-0 h-2 bg-slate-900" />
            </div>
          )}

          {borderStyle === "modern_tech" && (
            <div>
              <div
                className="absolute top-0 left-0 right-0 h-3"
                style={{
                  background: `linear-gradient(to right, ${accentColor}, ${secondaryColor})`,
                }}
              />
              <div className="absolute inset-5 border border-slate-200 rounded-xl" />
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          LAYOUT VARIATIONS RENDER ENGINE
         ========================================================================= */}

      {/* ------------------- 1. SIDEBAR MODERN LAYOUT ------------------- */}
      {layoutStyle === "sidebar_modern" ? (
        <div className="relative z-10 h-full w-full flex">
          {/* Vertical Sidebar Column */}
          <div
            className="w-[28%] h-full p-6 text-white flex flex-col justify-between border-l border-white/20 relative overflow-hidden shrink-0"
            style={{ backgroundColor: secondaryColor }}
          >
            {/* Sidebar Decorative Overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-black/30 pointer-events-none" />

            {/* Sidebar Top: Logos */}
            <div className="relative z-10 space-y-4">
              <div className="bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/20 text-center space-y-2">
                <span className="text-[9px] font-bold text-amber-300 block uppercase tracking-wider">الجهة المعتمدة</span>
                {siteLogoUrl ? (
                  <img src={siteLogoUrl} alt="شعار المنصة" className="h-10 mx-auto object-contain max-w-full" />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-900 font-bold flex items-center justify-center mx-auto">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                )}
                {accreditationLogoUrl && (
                  <div className="pt-2 border-t border-white/10">
                    <img src={accreditationLogoUrl} alt="شعار الاعتماد" className="h-8 mx-auto object-contain max-w-full" />
                  </div>
                )}
                <span className="text-[10px] font-bold text-slate-200 block truncate">
                  {accreditationTitle}
                </span>
              </div>
            </div>

            {/* Sidebar Middle: Seal Badge */}
            <div className="relative z-10 my-auto flex justify-center py-2">
              {renderSealBadge("w-20 h-20")}
            </div>

            {/* Sidebar Bottom: QR & Serial */}
            <div className="relative z-10 space-y-2 text-center">
              {showQrCode && safeData.qrCodeDataUrl && (
                <div className="bg-white p-2 rounded-xl inline-block mx-auto shadow-md">
                  <img src={safeData.qrCodeDataUrl} alt="QR Code" className="w-16 h-16 rounded" />
                </div>
              )}
              {showSerialNumber && (
                <div className="text-[9px] font-mono font-bold text-amber-300 truncate">
                  Ref: {safeData.serialNumber}
                </div>
              )}
            </div>
          </div>

          {/* Main Body Canvas */}
          <div className="flex-1 h-full p-8 md:p-10 flex flex-col justify-between">
            {/* Main Header */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h1 className="text-2xl md:text-3xl font-black text-slate-900">{certificateTitle}</h1>
                <div className="text-xs font-bold text-amber-700">{formattedDate}</div>
              </div>
            </div>

            {/* Main Content */}
            <div className="my-auto space-y-3 py-2">
              {showVerificationBadge && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>شهادة موثقة وسجل رقمي معتمد</span>
                </div>
              )}
              <p className="text-xs md:text-sm text-slate-600 font-medium">{subHeading}</p>
              <h2 className="text-3xl md:text-5xl font-black" style={{ color: accentColor }}>
                {safeData.studentName || "اسم الطالب"}
              </h2>
              <p className="text-xs md:text-sm text-slate-600 max-w-xl">{courseCompletionPrefix}</p>
              <div className="inline-block px-6 py-2.5 rounded-xl text-white font-bold text-lg md:text-xl shadow" style={{ backgroundColor: secondaryColor }}>
                {safeData.courseTitle || "اسم الدورة التدريبية"}
              </div>
              {showGrade && (
                <p className="text-xs md:text-sm font-bold text-slate-700">
                  التقدير العام: <span className="text-emerald-700 font-black">{safeData.gradeOrScore}%</span>
                </p>
              )}
            </div>

            {/* Main Footer Signatures */}
            <div className="pt-3 border-t border-slate-200 flex items-end justify-between">
              <div className="text-xs text-slate-500 space-y-0.5">
                <div>تاريخ الإصدار: <span className="font-bold text-slate-900">{formattedDate}</span></div>
                {safeData.verificationHash && <div className="text-[8px] font-mono text-slate-400">Hash: {safeData.verificationHash}</div>}
              </div>

              <div className="flex items-center gap-6">
                {signature2Name && (
                  <div className="text-center space-y-0.5 min-w-[100px]">
                    {signature2ImageUrl ? (
                      <img src={signature2ImageUrl} alt="توقيع" className="h-8 mx-auto object-contain" />
                    ) : (
                      <div className="text-xs font-serif italic border-b border-slate-400 pb-0.5 font-bold">{signature2Name}</div>
                    )}
                    <div className="text-[10px] font-bold text-slate-900">{signature2Name}</div>
                    <div className="text-[8px] text-slate-500">{signature2Title}</div>
                  </div>
                )}
                <div className="text-center space-y-0.5 min-w-[110px]">
                  {signatureImageUrl ? (
                    <img src={signatureImageUrl} alt="توقيع رئيسي" className="h-8 mx-auto object-contain" />
                  ) : (
                    <div className="text-xs font-serif italic border-b border-slate-400 pb-0.5 font-bold">{signatureName}</div>
                  )}
                  <div className="text-[10px] font-bold text-slate-900">{signatureName}</div>
                  <div className="text-[8px] text-slate-500">{signatureTitle}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : layoutStyle === "royal_classic" ? (
        /* ------------------- 2. ROYAL CLASSIC CENTERED LAYOUT ------------------- */
        <div className="relative z-10 h-full w-full p-8 md:p-12 flex flex-col justify-between text-center">
          {/* Centered Top Header with Emblems & Dual Logos */}
          <div className="space-y-3 pb-3 border-b border-amber-200/60">
            <div className="flex items-center justify-center gap-6">
              {siteLogoUrl && (
                <img src={siteLogoUrl} alt="شعار المنصة" className="h-12 md:h-14 w-auto object-contain max-w-[120px]" />
              )}
              <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center text-amber-700">
                <Sparkles className="w-5 h-5" />
              </div>
              {accreditationLogoUrl ? (
                <img src={accreditationLogoUrl} alt="شعار الاعتماد" className="h-12 md:h-14 w-auto object-contain max-w-[120px]" />
              ) : !siteLogoUrl ? (
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md" style={{ backgroundColor: accentColor }}>
                  <GraduationCap className="w-7 h-7" />
                </div>
              ) : null}
            </div>
            <div>
              <span className="text-xs font-bold text-amber-800 uppercase tracking-widest block">{accreditationTitle}</span>
              <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight mt-1">{certificateTitle}</h1>
            </div>
          </div>

          {/* Centered Content Body */}
          <div className="my-auto space-y-4 py-3">
            {showVerificationBadge && (
              <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-amber-100/80 border border-amber-300 text-amber-950 text-xs font-extrabold shadow-2xs">
                <Award className="w-4 h-4 text-amber-700" />
                <span>شهادة مؤهلة صادرة بالاعتماد السامي للأكاديمية</span>
              </div>
            )}

            <p className="text-xs md:text-base text-slate-600 font-medium">{subHeading}</p>

            <div className="relative inline-block my-1 px-8 py-1">
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-amber-500 to-transparent" />
              <h2 className="text-3xl md:text-5xl font-black tracking-tight" style={{ color: accentColor }}>
                {safeData.studentName || "اسم الطالب الحاصل على الشهادة"}
              </h2>
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-amber-500 to-transparent" />
            </div>

            <p className="text-xs md:text-sm text-slate-600 font-medium max-w-2xl mx-auto">{courseCompletionPrefix}</p>

            <div className="inline-block px-8 py-3 rounded-2xl text-white font-black text-lg md:text-2xl shadow-xl my-1" style={{ backgroundColor: secondaryColor }}>
              {safeData.courseTitle || "اسم الدورة التدريبية المعترف بها"}
            </div>

            {showGrade && (
              <p className="text-xs md:text-sm font-bold text-slate-700">
                بتقدير ممتاز ونسبة تحصيل أكاديمي: <span className="text-emerald-700 font-black text-base">{safeData.gradeOrScore}%</span>
              </p>
            )}
          </div>

          {/* Royal Footer: Centered Seal & Balanced Dual Signatures */}
          <div className="pt-4 border-t border-amber-200/60 flex items-end justify-between">
            {/* Metadata & QR */}
            <div className="space-y-1.5 text-right text-xs">
              <div>تاريخ الإصدار: <span className="font-bold text-slate-900">{formattedDate}</span></div>
              {showSerialNumber && (
                <div className="font-mono font-bold text-emerald-800 text-[11px]">
                  الرقم المرجعي: {safeData.serialNumber}
                </div>
              )}
              {showQrCode && safeData.qrCodeDataUrl && (
                <div className="pt-1">
                  <img src={safeData.qrCodeDataUrl} alt="كود التحقق" className="w-14 h-14 rounded-lg border border-slate-200" />
                </div>
              )}
            </div>

            {/* Centered Seal Stamp */}
            <div className="flex flex-col items-center">
              {renderSealBadge("w-16 h-16 md:w-20 md:h-20")}
            </div>

            {/* Dual Signatures */}
            <div className="flex items-end gap-6 text-left">
              {signature2Name && (
                <div className="space-y-1 min-w-[110px]">
                  {signature2ImageUrl ? (
                    <img src={signature2ImageUrl} alt="توقيع 2" className="h-9 ml-auto object-contain" />
                  ) : (
                    <div className="text-xs font-serif italic font-bold border-b border-slate-400 px-2 pb-0.5">{signature2Name}</div>
                  )}
                  <div className="text-[11px] font-bold text-slate-900">{signature2Name}</div>
                  <div className="text-[9px] text-slate-500">{signature2Title}</div>
                </div>
              )}
              <div className="space-y-1 min-w-[120px]">
                {signatureImageUrl ? (
                  <img src={signatureImageUrl} alt="توقيع رئيسي" className="h-9 ml-auto object-contain" />
                ) : (
                  <div className="text-xs font-serif italic font-bold border-b border-slate-400 px-2 pb-0.5">{signatureName}</div>
                )}
                <div className="text-[11px] font-bold text-slate-900">{signatureName}</div>
                <div className="text-[9px] text-slate-500">{signatureTitle}</div>
              </div>
            </div>
          </div>
        </div>
      ) : layoutStyle === "executive_minimal" ? (
        /* ------------------- 3. EXECUTIVE MINIMALIST LAYOUT ------------------- */
        <div className="relative z-10 h-full w-full p-8 md:p-12 flex flex-col justify-between">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-300 pb-4">
            <div className="flex items-center gap-4">
              {siteLogoUrl && <img src={siteLogoUrl} alt="شعار المنصة" className="h-10 md:h-12 object-contain" />}
              {siteLogoUrl && accreditationLogoUrl && <div className="h-8 w-px bg-slate-300" />}
              {accreditationLogoUrl && <img src={accreditationLogoUrl} alt="شعار الاعتماد" className="h-10 md:h-12 object-contain" />}
              <div>
                <span className="text-[10px] font-bold text-slate-500 block uppercase">{accreditationTitle}</span>
                <h1 className="text-xl md:text-2xl font-black text-slate-900">{certificateTitle}</h1>
              </div>
            </div>

            {renderSealBadge("w-14 h-14")}
          </div>

          {/* Minimal Body */}
          <div className="my-auto space-y-3 py-2">
            <p className="text-xs md:text-sm text-slate-500">{subHeading}</p>
            <h2 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight" style={{ color: accentColor }}>
              {safeData.studentName || "اسم الطالب"}
            </h2>
            <p className="text-xs md:text-sm text-slate-600 max-w-xl">{courseCompletionPrefix}</p>
            <div className="inline-block px-6 py-2 bg-slate-900 text-white font-bold text-base md:text-xl rounded-lg">
              {safeData.courseTitle || "اسم الدورة التدريبية"}
            </div>
            {showGrade && (
              <p className="text-xs text-slate-700 font-bold">الدرجة: <span className="text-emerald-700 font-black">{safeData.gradeOrScore}%</span></p>
            )}
          </div>

          {/* Minimal Footer */}
          <div className="pt-4 border-t border-slate-300 flex items-end justify-between">
            <div className="text-xs text-slate-600 space-y-1">
              <div>تاريخ الإصدار: <span className="font-bold text-slate-900">{formattedDate}</span></div>
              {showSerialNumber && <div>المعرف المرجعي: <span className="font-mono font-bold text-slate-900">{safeData.serialNumber}</span></div>}
            </div>

            {showQrCode && safeData.qrCodeDataUrl && (
              <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                <img src={safeData.qrCodeDataUrl} alt="QR Code" className="w-12 h-12" />
              </div>
            )}

            <div className="flex items-center gap-6">
              {signature2Name && (
                <div className="text-center">
                  <div className="text-xs font-bold text-slate-900 border-b border-slate-400 pb-0.5">{signature2Name}</div>
                  <div className="text-[9px] text-slate-500">{signature2Title}</div>
                </div>
              )}
              <div className="text-center">
                <div className="text-xs font-bold text-slate-900 border-b border-slate-400 pb-0.5">{signatureName}</div>
                <div className="text-[9px] text-slate-500">{signatureTitle}</div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ------------------- 4. INSTITUTIONAL DUAL LAYOUT (DEFAULT) ------------------- */
        <div className="relative z-10 h-full w-full p-8 md:p-12 flex flex-col justify-between">
          {/* HEADER SECTION: Symmetrical Institutional Logos */}
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-5">
            {/* Top Right: Site / Platform Logo */}
            <div className="flex items-center gap-3">
              {siteLogoUrl ? (
                <img
                  src={siteLogoUrl}
                  alt="شعار الموقع/المنصة"
                  className="h-12 md:h-14 w-auto object-contain max-w-[120px]"
                />
              ) : (
                <div
                  className="w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center text-white shadow-lg shrink-0 border border-white/20"
                  style={{ backgroundColor: accentColor }}
                >
                  <GraduationCap className="w-7 h-7 md:w-8 md:h-8" />
                </div>
              )}
              <div>
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">المنصة التعليمية</span>
                <span className="text-sm font-black text-slate-900">أكاديمية التعلم والتأهيل</span>
              </div>
            </div>

            {/* Header Center Title */}
            <div className="text-center hidden sm:block">
              <span className="text-xs font-bold text-amber-800 tracking-wider uppercase block">
                {accreditationTitle}
              </span>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight leading-snug">
                {certificateTitle}
              </h1>
            </div>

            {/* Top Left: Partner Accreditation Logo */}
            <div className="flex items-center gap-3 text-left dir-ltr">
              {accreditationLogoUrl ? (
                <img
                  src={accreditationLogoUrl}
                  alt="شعار الاعتماد والجهة الشريكة"
                  className="h-12 md:h-14 w-auto object-contain max-w-[120px]"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center shadow-md shrink-0">
                  <Award className="w-7 h-7" />
                </div>
              )}
            </div>
          </div>

          {/* Header Sub-Bar for small screens */}
          <div className="sm:hidden text-center py-1 border-b border-slate-200">
            <span className="text-[10px] font-bold text-amber-800 uppercase block">{accreditationTitle}</span>
            <h1 className="text-lg font-black text-slate-900">{certificateTitle}</h1>
          </div>

          {/* MAIN BODY SECTION */}
          <div className="text-center space-y-4 my-auto py-3">
            {showVerificationBadge && (
              <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-amber-50/90 border border-amber-200 text-amber-900 text-xs font-bold shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>وثيقة رسمية مؤهلة موثقة في السجل الأكاديمي الرقمي</span>
              </div>
            )}

            <p className="text-xs md:text-base text-slate-600 font-medium leading-relaxed">
              {subHeading}
            </p>

            <h2
              className="text-3xl md:text-5xl font-black tracking-tight my-2"
              style={{ color: accentColor }}
            >
              {safeData.studentName || "اسم الطالب الحاصل على الشهادة"}
            </h2>

            <p className="text-xs md:text-sm text-slate-600 font-medium max-w-2xl mx-auto leading-relaxed">
              {courseCompletionPrefix}
            </p>

            <div
              className="inline-block px-8 py-3 rounded-2xl text-white font-black text-lg md:text-2xl shadow-lg transition-all my-1"
              style={{ backgroundColor: secondaryColor }}
            >
              {safeData.courseTitle || "اسم الدورة التدريبية المعترف بها"}
            </div>

            {showGrade && (
              <p className="text-xs md:text-sm font-bold text-slate-700">
                بتقدير عام ممتاز وبنسبة تحصيل أكاديمي:{" "}
                <span className="text-emerald-700 font-black text-base">{safeData.gradeOrScore}%</span>
              </p>
            )}
          </div>

          {/* FOOTER SECTION: METADATA, SEAL, QR & DUAL SIGNATURES */}
          <div className="pt-4 border-t border-slate-200/80 flex items-end justify-between gap-4">
            {/* Metadata & Date */}
            <div className="space-y-1.5 text-xs min-w-[140px]">
              <div className="flex items-center gap-1.5 text-slate-600">
                <span className="font-semibold text-slate-400">تاريخ الإصدار:</span>
                <span className="font-bold text-slate-900">{formattedDate}</span>
              </div>
              {showSerialNumber && (
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="font-semibold text-slate-400">الرقم المرجعي:</span>
                  <span className="font-mono font-bold text-emerald-800 tracking-wider">
                    {safeData.serialNumber}
                  </span>
                </div>
              )}
              {safeData.verificationHash && (
                <div className="text-[9px] text-slate-400 font-mono max-w-[180px] truncate">
                  Hash: {safeData.verificationHash}
                </div>
              )}
            </div>

            {/* Official Seal Badge */}
            <div className="flex flex-col items-center gap-1">
              {renderSealBadge("w-16 h-16 md:w-18 md:h-18")}
            </div>

            {/* QR Code */}
            {showQrCode && safeData.qrCodeDataUrl && (
              <div className="flex flex-col items-center gap-1 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm shrink-0">
                <img src={safeData.qrCodeDataUrl} alt="كود التحقق" className="w-14 h-14 rounded-xl" />
                <span className="text-[8px] font-bold text-slate-600">مسح كود التوثيق</span>
              </div>
            )}

            {/* DUAL SIGNATURES */}
            <div className="flex items-end gap-6 text-left">
              {signature2Name && (
                <div className="space-y-1 min-w-[110px]">
                  {signature2ImageUrl ? (
                    <img
                      src={signature2ImageUrl}
                      alt="توقيع المدرب"
                      className="h-9 w-auto ml-auto object-contain"
                    />
                  ) : (
                    <div className="h-7 flex items-center justify-end">
                      <span className="text-xs font-serif italic font-bold text-slate-800 border-b border-slate-400 px-2 pb-0.5">
                        {signature2Name}
                      </span>
                    </div>
                  )}
                  <div className="text-[11px] font-bold text-slate-900">{signature2Name}</div>
                  <div className="text-[9px] text-slate-500">{signature2Title}</div>
                </div>
              )}

              <div className="space-y-1 min-w-[120px]">
                {signatureImageUrl ? (
                  <img
                    src={signatureImageUrl}
                    alt="التوقيع الرئيسي"
                    className="h-9 w-auto ml-auto object-contain"
                  />
                ) : (
                  <div className="h-7 flex items-center justify-end">
                    <span className="text-xs font-serif italic font-bold text-slate-800 border-b border-slate-400 px-2 pb-0.5">
                      {signatureName}
                    </span>
                  </div>
                )}
                <div className="text-[11px] font-bold text-slate-900">{signatureName}</div>
                <div className="text-[9px] text-slate-500">{signatureTitle}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfessionalCertificate;


