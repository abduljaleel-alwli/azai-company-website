import React, { useState, useEffect } from "react";
import { Award, ShieldCheck, Calendar, ExternalLink, Printer, RefreshCw, Eye, X } from "lucide-react";
import { motion } from "motion/react";
import CertificateViewer from "../../components/lms/CertificateViewer";
import { SeoHead } from "@client/components/SeoHead";
import { Portal } from "@client/components/Portal";
import { fetchApi } from "@client/services/api";

interface StudentCertificate {
  id: string;
  serialNumber: string;
  verificationHash: string;
  studentName: string;
  courseTitle: string;
  completionDate: string;
  gradeOrScore?: number;
  qrCodeDataUrl?: string;
  status: string;
  course?: {
    id: string;
    title: string;
    slug: string;
    thumbnail?: string;
  };
  template?: any;
}

export const MyCertificates: React.FC = () => {
  const [certs, setCerts] = useState<StudentCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCert, setSelectedCert] = useState<StudentCertificate | null>(null);

  useEffect(() => {
    loadMyCertificates();
  }, []);

  const loadMyCertificates = async () => {
    try {
      setLoading(true);
      const data = await fetchApi("/lms/certificates/my-certificates", { _skipCache: true });
      setCerts(data.certificates || []);
    } catch (err) {
      console.error("Failed to fetch student certificates:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 font-sans text-neutral-100" dir="rtl">
      <SeoHead title="شهاداتي المعتمدة" robots="noindex, nofollow" />
      {/* Header Banner */}
      <div className="bg-[#141414] rounded-[2.5rem] p-8 md:p-10 text-white relative overflow-hidden shadow-xl border border-neutral-800">
        <div className="absolute top-0 left-0 w-96 h-96 bg-[#fbd700]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fbd700]/15 border border-[#fbd700]/30 text-[#fbd700] text-xs font-bold backdrop-blur-md">
              <ShieldCheck className="w-4 h-4 text-[#fbd700]" />
              <span>السجل الأكاديمي الرقمي الموثق</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white">
              شهاداتي المعتمدة
            </h1>
            <p className="text-neutral-400 text-sm md:text-base leading-relaxed font-medium">
              استعرض وحمل جميع شهاداتك الرسمية الصادرة والاعتمادات الموثقة بكود التشفير الرقمي والـ QR Code المباشر.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 bg-[#0e0e0e]/80 backdrop-blur-md p-4 rounded-2xl border border-neutral-800">
            <div className="w-12 h-12 bg-[#fbd700]/10 rounded-xl flex items-center justify-center border border-[#fbd700]/30">
              <Award className="w-6 h-6 text-[#fbd700]" />
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-[#fbd700]">{certs.length}</div>
              <div className="text-xs text-neutral-300 font-bold">شهادة معتمدة موثقة</div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      {loading ? (
        <div className="bg-[#141414] rounded-[2.5rem] p-16 text-center border border-neutral-800 shadow-xl space-y-3">
          <RefreshCw className="w-8 h-8 text-[#fbd700] animate-spin mx-auto" />
          <p className="text-neutral-400 text-sm font-semibold">جاري تحميل سجل الشهادات والاعتمادات...</p>
        </div>
      ) : certs.length === 0 ? (
        <div className="bg-[#141414] rounded-[2.5rem] p-16 text-center border border-neutral-800 shadow-xl space-y-6">
          <div className="w-20 h-20 bg-[#0e0e0e] rounded-3xl mx-auto flex items-center justify-center border border-neutral-800">
            <Award className="w-10 h-10 text-[#fbd700]" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-2xl font-black text-white">لا توجد شهادات صادرة بعد</h3>
            <p className="text-neutral-400 text-sm font-medium">
              عند إكمالك لمتطلبات أي دورة تدريبية بنجاح، سيتم إصدار شهادتك الرقمية المعتمدة وتوثيقها تلقائياً هنا.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {certs.map((cert, idx) => (
            <motion.div
              key={cert.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="bg-[#141414] rounded-[2rem] border border-neutral-800 shadow-xl hover:border-[#fbd700]/50 transition-all overflow-hidden relative flex flex-col justify-between"
            >
              <div
                className="h-2.5 w-full"
                style={{ backgroundColor: cert.template?.accentColor || "#fbd700" }}
              />

              <div className="p-6 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-[#0e0e0e] text-[#fbd700] rounded-2xl border border-neutral-800 shrink-0">
                      <Award className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-[#fbd700] tracking-wide block">
                        {cert.template?.accreditationTitle || "اعتماد الأكاديمية الرسمي"}
                      </span>
                      <h3 className="text-lg font-black text-white leading-snug">
                        {cert.courseTitle}
                      </h3>
                    </div>
                  </div>

                  {cert.qrCodeDataUrl && (
                    <img
                      src={cert.qrCodeDataUrl}
                      alt="كود QR"
                      className="w-16 h-16 rounded-xl border border-neutral-700 p-1 bg-white shrink-0 shadow-2xs"
                    />
                  )}
                </div>

                <div className="p-4 bg-[#0e0e0e] rounded-2xl border border-neutral-800 space-y-2 text-xs">
                  <div className="flex justify-between items-center text-neutral-400">
                    <span className="text-neutral-500 font-medium">اسم الحاصل على الشهادة:</span>
                    <span className="font-bold text-white">{cert.studentName}</span>
                  </div>
                  <div className="flex justify-between items-center text-neutral-400">
                    <span className="text-neutral-500 font-medium flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> تاريخ الإصدار والاعتماد:
                    </span>
                    <span className="font-bold text-neutral-200">
                      {new Date(cert.completionDate).toLocaleDateString("ar-SA", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-neutral-400 pt-1 border-t border-neutral-800">
                    <span className="text-neutral-500 font-medium">الرقم المرجعي التشفيري:</span>
                    <span className="font-mono font-bold text-emerald-400 tracking-wider">
                      {cert.serialNumber}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#0e0e0e] border-t border-neutral-800 flex items-center justify-between gap-3">
                <button
                  onClick={() => setSelectedCert(cert)}
                  className="px-4 py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-xl inline-flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-black" />
                  <span>عرض واستخراج الشهادة الكاملة</span>
                </button>

                <a
                  href={`/verify-certificate/${cert.serialNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 bg-[#141414] hover:bg-[#1a1a1a] text-neutral-300 hover:text-white border border-neutral-700 font-bold text-xs rounded-xl inline-flex items-center gap-1 transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>صفحة التوثيق</span>
                </a>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* CERTIFICATE FULL PREVIEW & PRINT MODAL */}
      {selectedCert && (
        <Portal>
          <div className="fixed inset-0 z-[99995] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 md:p-8 overflow-y-auto print:p-0 print:bg-white print:static">
            <div className="bg-[#141414] rounded-3xl max-w-4xl w-full p-6 space-y-6 shadow-2xl relative border border-neutral-800 print:p-0 print:shadow-none print:max-w-none">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-4 print:hidden">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#fbd700]" />
                  <h3 className="font-extrabold text-white text-lg">
                    معاينة الشهادة الرسمية المعتمدة
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedCert(null)}
                  className="p-2 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-full transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Central Unified Certificate Viewer */}
              <CertificateViewer
                template={selectedCert.template}
                data={{
                  studentName: selectedCert.studentName,
                  courseTitle: selectedCert.courseTitle,
                  completionDate: selectedCert.completionDate,
                  serialNumber: selectedCert.serialNumber,
                  gradeOrScore: selectedCert.gradeOrScore,
                  qrCodeDataUrl: selectedCert.qrCodeDataUrl,
                  verificationHash: selectedCert.verificationHash,
                }}
                status="VALID"
                showStatusBanner={true}
                showActions={true}
                showShareOption={true}
              />

              <div className="flex justify-end pt-2 border-t border-neutral-800 print:hidden">
                <button
                  onClick={() => setSelectedCert(null)}
                  className="px-5 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
};

export default MyCertificates;

