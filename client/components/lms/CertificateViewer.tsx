import React, { useState, useRef } from "react";
import {
  Printer,
  FileText,
  Image as ImageIcon,
  Share2,
  Copy,
  Check,
  Maximize2,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Eye,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import ProfessionalCertificate from "../ProfessionalCertificate";
import { CertificateTemplate } from "../../pages/admin/views/lms/curriculum/curriculum.types";
import { Portal } from "../Portal";
import {
  downloadCertificatePDF,
  downloadCertificateImage,
  printCertificateHD,
} from "../../lib/certificatePrinter";
import { useUi } from "@client/context/UiContext";

export interface CertificateData {
  studentName?: string;
  courseTitle?: string;
  completionDate?: string;
  serialNumber?: string;
  gradeOrScore?: number;
  qrCodeDataUrl?: string;
  verificationHash?: string;
  instructorName?: string;
}

export interface CertificateViewerProps {
  template?: Partial<CertificateTemplate> | null;
  data?: CertificateData;
  certificate?: {
    id?: string;
    serialNumber?: string;
    verificationHash?: string;
    studentName?: string;
    courseTitle?: string;
    completionDate?: string;
    gradeOrScore?: number;
    qrCodeDataUrl?: string;
    instructorName?: string;
    status?: "VALID" | "REVOKED" | "DRAFT" | "PREVIEW";
    template?: Partial<CertificateTemplate> | null;
  } | null;
  status?: "VALID" | "REVOKED" | "DRAFT" | "PREVIEW";
  revokedReason?: string;
  revokedAt?: string;
  variant?: "card" | "full" | "modal";
  showActions?: boolean;
  showStatusBanner?: boolean;
  showShareOption?: boolean;
  className?: string;
  onClose?: () => void;
}

export const CertificateViewer: React.FC<CertificateViewerProps> = ({
  template,
  data,
  certificate,
  status = "VALID",
  revokedReason,
  revokedAt,
  variant = "full",
  showActions = true,
  showStatusBanner = true,
  showShareOption = true,
  className = "",
  onClose,
}) => {
  const { toast } = useUi();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isFullscreenModalOpen, setIsFullscreenModalOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  const effectiveTemplate = template || certificate?.template || null;
  const effectiveData: CertificateData = {
    studentName: data?.studentName || certificate?.studentName || "",
    courseTitle: data?.courseTitle || certificate?.courseTitle || "",
    completionDate: data?.completionDate || certificate?.completionDate || "",
    serialNumber: data?.serialNumber || certificate?.serialNumber || "",
    gradeOrScore: data?.gradeOrScore ?? certificate?.gradeOrScore,
    qrCodeDataUrl: data?.qrCodeDataUrl || certificate?.qrCodeDataUrl,
    verificationHash: data?.verificationHash || certificate?.verificationHash,
    instructorName: data?.instructorName || certificate?.instructorName,
  };
  const effectiveStatus = certificate?.status || status || "VALID";

  const verificationUrl = `${window.location.origin}/verify-certificate/${effectiveData.serialNumber || ""}`;

  const handlePrint = async () => {
    if (!containerRef.current) return;
    try {
      setIsExporting(true);
      setExportMessage("جاري تجهيز بيئة الطباعة عالية الدقة...");
      await printCertificateHD(containerRef.current, {
        studentName: effectiveData.studentName || "",
        serialNumber: effectiveData.serialNumber || "",
      });
    } catch (err: any) {
      console.error("Print error:", err);
      window.print();
    } finally {
      setIsExporting(false);
      setExportMessage(null);
    }
  };

  const handleDownloadPDF = async () => {
    if (!containerRef.current) return;
    try {
      setIsExporting(true);
      setExportMessage("جاري توليد واستخراج وثيقة PDF المعتمدة 300 DPI...");
      await downloadCertificatePDF(containerRef.current, {
        studentName: effectiveData.studentName || "",
        serialNumber: effectiveData.serialNumber || "",
      });
    } catch (err: any) {
      console.error("PDF Export error:", err);
      toast("حدث خطأ أثناء استخراج ملف PDF. يرجى إعادة المحاولة.", "error");
    } finally {
      setIsExporting(false);
      setExportMessage(null);
    }
  };

  const handleDownloadPNG = async () => {
    if (!containerRef.current) return;
    try {
      setIsExporting(true);
      setExportMessage("جاري التقاط صورة عالية الدقة PNG...");
      await downloadCertificateImage(containerRef.current, {
        studentName: effectiveData.studentName || "",
        serialNumber: effectiveData.serialNumber || "",
      });
    } catch (err: any) {
      console.error("PNG Export error:", err);
      toast("حدث خطأ أثناء استخراج صورة الشهادة.", "error");
    } finally {
      setIsExporting(false);
      setExportMessage(null);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `شهادة اعتماد رسمية - ${effectiveData.studentName}`,
          text: `شهادة إتمام دورة (${effectiveData.courseTitle}) المعتمدة للطالب/ـة ${effectiveData.studentName}`,
          url: verificationUrl,
        });
        return;
      } catch (e) {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(verificationUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  // Card view wrapper
  const certificateFrame = (
    <div
      ref={containerRef}
      className="printable-certificate relative bg-white rounded-2xl overflow-hidden shadow-2xl transition-all"
    >
      {/* Revoked / Draft Watermark Overlay */}
      {effectiveStatus === "REVOKED" && (
        <div className="absolute inset-0 z-30 bg-rose-950/20 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
          <div className="rotate-[-20deg] border-8 border-rose-600/80 text-rose-600 bg-white/90 px-10 py-4 rounded-3xl shadow-2xl text-center space-y-1">
            <span className="block text-4xl font-black tracking-widest uppercase">شهادة ملغاة</span>
            <span className="block text-xs font-bold text-rose-800">REVOKED CERTIFICATE</span>
          </div>
        </div>
      )}

      {effectiveStatus === "DRAFT" && (
        <div className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center">
          <div className="rotate-[-25deg] border-4 border-amber-500/40 text-amber-600/30 font-black text-6xl tracking-widest uppercase select-none">
            معاينة مسودة
          </div>
        </div>
      )}

      <ProfessionalCertificate
        template={effectiveTemplate || undefined}
        data={{
          studentName: effectiveData.studentName || "",
          courseTitle: effectiveData.courseTitle || "",
          completionDate: effectiveData.completionDate || "",
          serialNumber: effectiveData.serialNumber || "",
          gradeOrScore: effectiveData.gradeOrScore,
          qrCodeDataUrl: effectiveData.qrCodeDataUrl,
          verificationHash: effectiveData.verificationHash,
          instructorName: effectiveData.instructorName,
        }}
        mode={variant === "modal" ? "full" : "full"}
      />
    </div>
  );

  return (
    <div className={`space-y-4 dir-rtl ${className}`}>
      {/* Status Banner */}
      {showStatusBanner && effectiveStatus !== "DRAFT" && effectiveStatus !== "PREVIEW" && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-4 shadow-xs ${
            effectiveStatus === "VALID"
              ? "bg-emerald-50/90 border-emerald-200 text-emerald-950"
              : "bg-rose-50/90 border-rose-200 text-rose-950"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                effectiveStatus === "VALID" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
              }`}
            >
              {effectiveStatus === "VALID" ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h4 className="font-extrabold text-sm">
                  {effectiveStatus === "VALID" ? "شهادة معتمدة وموثقة بالسجل الرقمي" : "شهادة ملغاة وغير سارية"}
                </h4>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-white/80 border border-current">
                  {effectiveData.serialNumber}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {effectiveStatus === "VALID"
                  ? "تم التحقق من بصمة التشفير الحسابي والمطابقة التامة في قاعدة بيانات الاعتماد الأكاديمي."
                  : `سبب الإلغاء: ${revokedReason || "تم إلغاء اعتماد الشهادة بواسطة إدارة الأكاديمية"}`}
              </p>
            </div>
          </div>

          {showShareOption && Boolean(effectiveData.serialNumber) && (
            <a
              href={verificationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shrink-0"
            >
              <span>رابط التوثيق</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Main Certificate Render Frame */}
      {certificateFrame}

      {/* Export Loading Overlay Toast */}
      {isExporting && exportMessage && (
        <div className="p-3 bg-amber-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg animate-pulse">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>{exportMessage}</span>
        </div>
      )}

      {/* Action Toolbar */}
      {showActions && (
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap items-center justify-between gap-3 print:hidden">
          {/* Info Badge */}
          <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>نظام تصدير الجودة الفائقة (Vector A4 Engine)</span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Share / Copy Link Button */}
            {showShareOption && Boolean(effectiveData.serialNumber) && (
              <button
                type="button"
                onClick={handleShare}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all"
                title="مشاركة رابط التوثيق الرسمي"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copied ? "تم النسخ!" : "مشاركة"}</span>
              </button>
            )}

            {/* PNG Image Download */}
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPNG}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all disabled:opacity-50"
              title="تصدير كصورة عالية الدقة PNG"
            >
              <ImageIcon className="w-3.5 h-3.5 text-slate-600" />
              <span>صورة HD</span>
            </button>

            {/* PDF Download */}
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPDF}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50"
              title="تصدير وثيقة PDF معتمدة للطباعة"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>تحميل PDF</span>
            </button>

            {/* Print HD Button */}
            <button
              type="button"
              disabled={isExporting}
              onClick={handlePrint}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50"
              title="طباعة مباشرة بجودة الاستوديو"
            >
              {isExporting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
              <span>طباعة HD</span>
            </button>

            {/* Fullscreen Lightbox Button */}
            <button
              type="button"
              onClick={() => setIsFullscreenModalOpen(true)}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all"
              title="عرض مكبر بكامل الشاشة"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* FULLSCREEN LIGHTBOX MODAL */}
      {isFullscreenModalOpen && (
        <Portal>
          <div className="fixed inset-0 z-[99995] bg-slate-950/90 backdrop-blur-md flex flex-col justify-between p-4 sm:p-8 dir-rtl animate-in fade-in duration-200">
            {/* Header Bar */}
            <div className="flex items-center justify-between text-white border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-white">{effectiveData.studentName}</h3>
                  <p className="text-xs text-slate-400">{effectiveData.courseTitle} - الكود: {effectiveData.serialNumber}</p>
                </div>
              </div>

              {/* Zoom & Close Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.15))}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-all"
                  title="تصغير"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono text-xs rounded-xl transition-all"
                  title="إعادة التعيين"
                >
                  {Math.round(zoomLevel * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(2, z + 0.15))}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-all"
                  title="تكبير"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>

                <div className="w-px h-6 bg-slate-800 mx-1" />

                <button
                  type="button"
                  onClick={() => setIsFullscreenModalOpen(false)}
                  className="p-2 bg-rose-600/80 hover:bg-rose-600 text-white rounded-xl transition-all"
                  title="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scalable Canvas Content */}
            <div className="flex-1 my-auto overflow-auto flex items-center justify-center p-4">
              <div
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: "center center" }}
                className="transition-transform duration-150 max-w-5xl w-full"
              >
                {certificateFrame}
              </div>
            </div>

            {/* Footer Action Bar */}
            <div className="flex items-center justify-center gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={handleDownloadPNG}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
              >
                <ImageIcon className="w-4 h-4 text-slate-300" />
                <span>تحميل صورة HD</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-lg"
              >
                <FileText className="w-4 h-4" />
                <span>تحميل وثيقة PDF</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-6 py-2.5 bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-lg"
              >
                <Printer className="w-4 h-4 text-slate-900" />
                <span>طباعة الشهادة HD</span>
              </button>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
};

export default CertificateViewer;
