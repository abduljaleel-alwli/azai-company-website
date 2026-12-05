import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Search, 
  RefreshCw, 
  Award, 
  Copy, 
  Check, 
  Share2, 
  ExternalLink, 
  FileText, 
  User, 
  Calendar, 
  Hash, 
  Sparkles, 
  ArrowLeft, 
  Lock, 
  QrCode, 
  X, 
  CheckCircle,
  Clock,
  HelpCircle,
  GraduationCap
} from "lucide-react";
import CertificateViewer from "../../components/lms/CertificateViewer";
import { SeoHead } from "@client/components/SeoHead";

interface CertificateVerificationResult {
  isAuthentic: boolean;
  status: "VALID" | "REVOKED" | "NOT_FOUND" | "ERROR";
  message: string;
  revokedAt?: string;
  revokedReason?: string;
  certificate?: {
    id?: string;
    serialNumber: string;
    verificationHash?: string;
    studentName: string;
    courseTitle: string;
    completionDate: string;
    gradeOrScore?: number;
    qrCodeDataUrl?: string;
    instructorName?: string;
    template?: any;
  };
}

export const VerifyCertificate: React.FC = () => {
  const { identifier } = useParams<{ identifier?: string }>();
  const navigate = useNavigate();

  const initialSsrData = typeof window !== 'undefined' ? window.__INITIAL_DATA__ : undefined;
  const initialCert = initialSsrData?.certificateData;

  const [inputCode, setInputCode] = useState(identifier || "");
  const [loading, setLoading] = useState(false);
  const [copiedSerial, setCopiedSerial] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [result, setResult] = useState<CertificateVerificationResult | null>(() => {
    if (identifier && initialCert && (initialCert.serialNumber === identifier || initialCert.verificationHash === identifier || initialCert.id === identifier)) {
      return {
        isAuthentic: initialCert.status === 'VALID',
        status: initialCert.status || 'VALID',
        message: initialCert.status === 'VALID' ? 'تم التحقق بنجاح من صحة ومصداقية الشهادة' : 'الشهادة ملغاة أو غير صالحة',
        certificate: initialCert
      };
    }
    return null;
  });

  useEffect(() => {
    if (identifier && !result) {
      verifyCode(identifier);
    }
  }, [identifier]);

  const verifyCode = async (codeToVerify: string) => {
    if (!codeToVerify.trim()) return;
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch(`/api/lms/certificates/verify/${encodeURIComponent(codeToVerify.trim())}`);
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setResult({
        isAuthentic: false,
        status: "ERROR",
        message: "حدث خطأ في الاتصال بسجل التوثيق الرقمي. يرجى التحقق من اتصالك وإعادة المحاولة.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputCode.trim()) {
      navigate(`/verify-certificate/${encodeURIComponent(inputCode.trim())}`);
      verifyCode(inputCode.trim());
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setInputCode(text.trim());
      }
    } catch (e) {
      // Clipboard read may require user interaction permission
    }
  };

  const handleCopySerial = (serial: string) => {
    navigator.clipboard.writeText(serial);
    setCopiedSerial(true);
    setTimeout(() => setCopiedSerial(false), 2500);
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-slate-100 font-sans selection:bg-[#fbd700] selection:text-black relative pb-28 overflow-hidden" dir="rtl">
      <SeoHead
        title={identifier ? `التحقق من الشهادة #${identifier} | AZAI Registry` : "التحقق من صحة وموثوقية الشهادة | منصة AZAI"}
        description="منظومة التوثيق الرقمي والاعتماد الرسمي للشهادات التدريبية الصادرة من أكاديمية AZAI، مع مطابقة السجل المشفر وكود الاعتماد الفوري."
        keywords="التحقق من الشهادات, توثيق شهادة, AZAI, شهادة معتمدة, فحص الباركود, التوثيق الرقمي"
      />

      {/* Atmospheric Tech Grid Background & Subtle Golden Glows */}
      <div className="absolute inset-0 tech-grid-pattern opacity-25 pointer-events-none" />
      <div className="absolute top-12 right-1/4 w-[500px] h-[500px] bg-[#fbd700]/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 left-10 w-[450px] h-[450px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Navigation Strip */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4 relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-bold text-slate-400 border-b border-[#222222] pb-4">
          <div className="flex items-center gap-2">
            <Link to="/" className="hover:text-[#fbd700] transition-colors">الرئيسية</Link>
            <span className="text-slate-600">/</span>
            <Link to="/courses" className="hover:text-[#fbd700] transition-colors">المسارات والدورات</Link>
            <span className="text-slate-600">/</span>
            <span className="text-[#fbd700]">التحقق من الشهادات</span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#161616] border border-[#2a2a2a] text-[11px] text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>السجل الرقمي المباشر متصل ونشط (Ledger Live)</span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-8 relative z-10">
        
        {/* Hero Section */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#181818] border border-[#fbd700]/30 shadow-md">
            <ShieldCheck className="w-4 h-4 text-[#fbd700]" />
            <span className="text-xs font-black text-[#fbd700] tracking-wide">
              نظام التوثيق والتحقق الرقمي المعتمد • AZAI Public Registry
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            التحقق من صحة وموثوقية الشهادة
          </h1>

          <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto leading-relaxed">
            منظومة التدقيق الفوري للشهادات والمسارات التدريبية المعتمدة الصادرة من منصة AZAI، مع مطابقة فورية لسجل الكتل التشفيري وبصمة الاعتماد (SHA-256).
          </p>
        </div>

        {/* Search / Verification Input Card */}
        <div className="bg-[#141414] p-5 sm:p-8 rounded-[28px] border border-[#262626] shadow-2xl relative overflow-hidden backdrop-blur-md">
          {/* Subtle gold accent corner */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#fbd700]/5 rounded-bl-full pointer-events-none" />

          <form onSubmit={handleSearch} className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-5 h-5 text-[#fbd700] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  placeholder="أدخل الكود المرجعي (مثال: AZAI-2026-X89F2A) أو التشفير الرقمي..."
                  className="w-full pr-12 pl-12 py-3.5 sm:py-4 text-sm sm:text-base rounded-2xl border border-[#333333] bg-[#1a1a1a] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#fbd700] focus:ring-4 focus:ring-[#fbd700]/15 transition-all font-mono"
                  dir="ltr"
                />
                {inputCode && (
                  <button
                    type="button"
                    onClick={() => { setInputCode(''); setResult(null); }}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-[#282828] transition-all cursor-pointer"
                    title="مسح الحقل"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || !inputCode.trim()}
                className="px-8 py-3.5 sm:py-4 bg-[#fbd700] hover:bg-[#e5c400] disabled:opacity-50 text-black font-black text-sm rounded-2xl shadow-[0_0_20px_rgba(251,215,0,0.25)] transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin text-black" /> : <ShieldCheck className="w-5 h-5 text-black" />}
                <span>فحص والتحقق</span>
              </button>
            </div>

            {/* Quick Actions & Helper Tips */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 pt-1">
              <div className="flex items-center gap-2">
                <QrCode className="w-3.5 h-3.5 text-[#fbd700]" />
                <span>يمكنك أيضاً مسح كود الـ QR المطبوع على وثيقة الشهادة للوصول الفوري.</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-300 hover:text-[#fbd700] bg-[#1e1e1e] hover:bg-[#252525] px-2.5 py-1 rounded-lg border border-[#303030] transition-colors cursor-pointer"
                  title="لصق الكود من الحافظة"
                >
                  <Copy className="w-3 h-3" />
                  <span>لصق من الحافظة</span>
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="bg-[#141414] p-12 sm:p-16 rounded-[28px] border border-[#262626] text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 bg-[#1a1a1a] rounded-2xl border border-[#333] flex items-center justify-center mx-auto text-[#fbd700] shadow-inner">
              <RefreshCw className="w-8 h-8 animate-spin" />
            </div>
            <div className="space-y-1">
              <p className="text-white text-base font-black">جاري الفحص والمطابقة في سجل الاعتماد الرقمي التشفيري...</p>
              <p className="text-slate-400 text-xs font-mono">Verifying SHA-256 cryptographic signature & student ledger...</p>
            </div>
          </div>
        )}

        {/* Results Section */}
        {result && !loading && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            
            {/* NOT FOUND / ERROR STATE */}
            {!result.certificate && (
              <div className="p-6 sm:p-8 rounded-[28px] border bg-rose-500/10 border-rose-500/30 text-white flex flex-col sm:flex-row items-start gap-5 shadow-2xl">
                <div className="p-3.5 bg-rose-500/20 text-rose-400 rounded-2xl shrink-0 border border-rose-500/30">
                  <AlertTriangle className="w-8 h-8" />
                </div>
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-black text-lg text-rose-300">
                      {result.status === "REVOKED" ? "تم إلغاء اعتماد هذه الشهادة" : "لم يتم العثور على الشهادة في السجل الرسمي"}
                    </h3>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      {result.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {result.message || "تأكد من إدخال الرقم المرجعي أو كود التشفير بشكل صحيح تماماً وبدون أي مسافات إضافية."}
                  </p>
                  <div className="pt-2 text-xs text-slate-400 flex flex-wrap items-center gap-4">
                    <span>• تحقق من كتابة الحروف الإنجليزية بدقة.</span>
                    <span>• تأكد من مسح كود الـ QR الموجود أسفل الشهادة.</span>
                  </div>
                </div>
              </div>
            )}

            {/* VALID CERTIFICATE FOUND */}
            {result.certificate && (
              <div className="space-y-6">
                
                {/* 1. Verified Credential Overview Summary Card */}
                <div className="bg-[#151515] rounded-[28px] border border-[#2a2a2a] p-6 sm:p-8 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-[#fbd700]/5 rounded-bl-full pointer-events-none" />

                  {/* Header Status Strip */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#242424]">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 shadow-sm">
                        <CheckCircle className="w-7 h-7" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg sm:text-xl font-black text-white">وثيقة معتمدة ومطابقة ١٠٠٪</h2>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase tracking-wider">
                            VERIFIED & ACTIVE
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          تم التحقق بنجاح ومطابقة البصمة الرقمية في السجل الأكاديمي لمنصة AZAI.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopySerial(result.certificate!.serialNumber)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#202020] hover:bg-[#282828] text-slate-200 border border-[#333] rounded-xl text-xs font-bold transition-all cursor-pointer"
                        title="نسخ الرقم التسلسلي"
                      >
                        {copiedSerial ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#fbd700]" />}
                        <span>{copiedSerial ? "تم النسخ" : "نسخ الرقم"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-6">
                    
                    {/* Student Name */}
                    <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#292929] space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
                        <User className="w-3.5 h-3.5 text-[#fbd700]" />
                        <span>اسم المتدرب / الخريج</span>
                      </div>
                      <p className="text-base font-black text-white truncate">
                        {result.certificate.studentName}
                      </p>
                    </div>

                    {/* Course Title */}
                    <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#292929] space-y-1 sm:col-span-2 lg:col-span-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
                        <GraduationCap className="w-3.5 h-3.5 text-[#fbd700]" />
                        <span>البرنامج التدريبي</span>
                      </div>
                      <p className="text-base font-black text-white truncate">
                        {result.certificate.courseTitle}
                      </p>
                    </div>

                    {/* Completion Date */}
                    <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#292929] space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
                        <Calendar className="w-3.5 h-3.5 text-[#fbd700]" />
                        <span>تاريخ المنح والإنجاز</span>
                      </div>
                      <p className="text-base font-black text-white">
                        {result.certificate.completionDate}
                      </p>
                    </div>

                    {/* Serial Number */}
                    <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#292929] space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
                        <Hash className="w-3.5 h-3.5 text-[#fbd700]" />
                        <span>الرقم المرجعي (Serial Number)</span>
                      </div>
                      <p className="text-sm font-mono font-black text-[#fbd700] truncate" dir="ltr">
                        {result.certificate.serialNumber}
                      </p>
                    </div>

                    {/* Issuer / Instructor */}
                    <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#292929] space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
                        <Award className="w-3.5 h-3.5 text-[#fbd700]" />
                        <span>الجهة المانحة والاعتماد</span>
                      </div>
                      <p className="text-base font-black text-white truncate">
                        {result.certificate.instructorName || 'أكاديمية AZAI لبناء المهارات'}
                      </p>
                    </div>

                    {/* Grade or Score */}
                    {result.certificate.gradeOrScore !== undefined && result.certificate.gradeOrScore !== null && (
                      <div className="bg-[#1a1a1a] p-4 rounded-2xl border border-[#292929] space-y-1">
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
                          <Sparkles className="w-3.5 h-3.5 text-[#fbd700]" />
                          <span>النتيجة / التقييم النهائي</span>
                        </div>
                        <p className="text-base font-black text-emerald-400">
                          {result.certificate.gradeOrScore}% • امتياز
                        </p>
                      </div>
                    )}

                  </div>

                  {/* Cryptographic SHA-256 Hash Box */}
                  {result.certificate.verificationHash && (
                    <div className="mt-6 pt-6 border-t border-[#242424] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#111111] p-4 rounded-2xl border border-[#222]">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs font-black text-slate-300">
                          <Lock className="w-3.5 h-3.5 text-[#fbd700]" />
                          <span>البصمة التشفيرية المعتمدة (SHA-256 Cryptographic Hash)</span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 break-all select-all" dir="ltr">
                          {result.certificate.verificationHash}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyHash(result.certificate!.verificationHash!)}
                        className="px-3 py-1.5 bg-[#1a1a1a] hover:bg-[#222] text-slate-300 hover:text-white border border-[#333] rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0"
                      >
                        {copiedHash ? "تم النسخ" : "نسخ الهاش"}
                      </button>
                    </div>
                  )}

                </div>

                {/* 2. Official High-Fidelity Certificate Document Viewer */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#fbd700]" />
                      <span>معاينة الوثيقة الرسمية والأدوات التفاعلية</span>
                    </h3>
                  </div>

                  <CertificateViewer
                    template={result.certificate.template}
                    data={{
                      studentName: result.certificate.studentName,
                      courseTitle: result.certificate.courseTitle,
                      completionDate: result.certificate.completionDate,
                      serialNumber: result.certificate.serialNumber,
                      gradeOrScore: result.certificate.gradeOrScore,
                      qrCodeDataUrl: result.certificate.qrCodeDataUrl,
                      verificationHash: result.certificate.verificationHash,
                      instructorName: result.certificate.instructorName,
                    }}
                    status={result.status === "REVOKED" ? "REVOKED" : "VALID"}
                    revokedReason={result.revokedReason}
                    revokedAt={result.revokedAt}
                    showStatusBanner={false}
                    showActions={true}
                    showShareOption={true}
                  />
                </div>

              </div>
            )}

          </div>
        )}

        {/* 3 Pillars of AZAI Accreditation & Verification Guarantees */}
        <div className="pt-8 border-t border-[#222222] space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-black text-white">
              أركان التوثيق والمصداقية في منظومة AZAI
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto">
              معايير أمان تشفيرية متقدمة لحماية إنجازات المتدربين والتحقق الفوري لجهات العمل والمؤسسات الشريكة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            
            {/* Pillar 1 */}
            <div className="bg-[#141414] p-6 rounded-3xl border border-[#242424] space-y-3 shadow-xl hover:border-[#333333] transition-colors">
              <div className="w-12 h-12 rounded-2xl bg-[#1d1d1d] border border-[#2d2d2d] flex items-center justify-center text-[#fbd700] shadow-sm">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-white">
                بصمة تشفيرية غير قابلة للتلاعب
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                ترتبط كل شهادة برقم تسلسلي فريد وبصمة رقمية مشفرة (SHA-256) لمنع التزوير أو التعديل على بيانات الخريج أو ساعات التدريب.
              </p>
            </div>

            {/* Pillar 2 */}
            <div className="bg-[#141414] p-6 rounded-3xl border border-[#242424] space-y-3 shadow-xl hover:border-[#333333] transition-colors">
              <div className="w-12 h-12 rounded-2xl bg-[#1d1d1d] border border-[#2d2d2d] flex items-center justify-center text-[#fbd700] shadow-sm">
                <QrCode className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-white">
                تحقق فوري عبر الـ QR المباشر
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                تحتوي كل وثيقة مطبوعة أو إلكترونية على باركود QR ذكي ينقل مسؤول التوظيف مباشرة إلى هذه الصفحة للتأكد اللحظي من الاعتماد.
              </p>
            </div>

            {/* Pillar 3 */}
            <div className="bg-[#141414] p-6 rounded-3xl border border-[#242424] space-y-3 shadow-xl hover:border-[#333333] transition-colors">
              <div className="w-12 h-12 rounded-2xl bg-[#1d1d1d] border border-[#2d2d2d] flex items-center justify-center text-[#fbd700] shadow-sm">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-white">
                طباعة وتصدير عالي الدقة (300 DPI)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                تتيح المنصة استخراج الشهادات بصيغة Vector PDF مهيأة للطباعة بجودة المطابع العالمية وبدون فقدان في دقة الخطوط أو الأختام.
              </p>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};

export default VerifyCertificate;

