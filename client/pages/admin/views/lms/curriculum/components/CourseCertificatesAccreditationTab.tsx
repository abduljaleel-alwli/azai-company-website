import React, { useState, useEffect } from "react";
import {
  Award,
  ShieldCheck,
  CheckCircle2,
  FileCheck,
  Sparkles,
  Sliders,
  Image as ImageIcon,
  Check,
  RefreshCw,
  Eye,
  SlidersHorizontal,
  HelpCircle,
  FileText,
} from "lucide-react";
import { Course, CertificateTemplate } from "../curriculum.types";
import { updateCourseCertificateSettings } from "../curriculum.service";
import CertificateViewer from "../../../../../../components/lms/CertificateViewer";

interface Props {
  course: Course;
  templates: CertificateTemplate[];
  onCourseUpdated?: (updatedCourse: Course) => void;
}

export const CourseCertificatesAccreditationTab: React.FC<Props> = ({
  course,
  templates,
  onCourseUpdated,
}) => {
  const [isCertificateEnabled, setIsCertificateEnabled] = useState<boolean>(
    course.isCertificateEnabled ?? true
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    course.certificateTemplateId || course.certificateTemplate?.id || ""
  );
  const [badgeEnabled, setBadgeEnabled] = useState<boolean>(
    Boolean(course.accreditationBadgeEnabled)
  );
  const [accreditationTitle, setAccreditationTitle] = useState<string>(
    course.accreditationTitle || "جامعة / هيئة تقويم التعليم والتدريب - ISO 21001"
  );
  const [accreditationLogoUrl, setAccreditationLogoUrl] = useState<string>(
    course.accreditationLogoUrl || ""
  );

  // Helper to extract criteria cleanly
  const parseCriteriaFromCourse = (c: Course) => {
    if (c.completionCriteria) return c.completionCriteria;
    if (c.completionCriteriaJson) {
      try {
        const parsed = typeof c.completionCriteriaJson === "string" ? JSON.parse(c.completionCriteriaJson) : c.completionCriteriaJson;
        return {
          require100PercentLessons: parsed.require100PercentLessons ?? true,
          requireSurveyCompletion: Boolean(parsed.requireSurveyCompletion),
          minWatchTimePercent: typeof parsed.minWatchTimePercent === "number" ? parsed.minWatchTimePercent : 80,
        };
      } catch (e) {
        // fallback below
      }
    }
    return {
      require100PercentLessons: true,
      requireSurveyCompletion: false,
      minWatchTimePercent: 80,
    };
  };

  const initialCriteria = parseCriteriaFromCourse(course);

  const [require100PercentLessons, setRequire100PercentLessons] = useState<boolean>(
    initialCriteria.require100PercentLessons ?? true
  );
  const [requireSurveyCompletion, setRequireSurveyCompletion] = useState<boolean>(
    Boolean(initialCriteria.requireSurveyCompletion)
  );
  const [minWatchTimePercent, setMinWatchTimePercent] = useState<number>(
    initialCriteria.minWatchTimePercent ?? 80
  );

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [previewTab, setPreviewTab] = useState<"SETTINGS" | "LIVE_PREVIEW">("SETTINGS");

  useEffect(() => {
    setIsCertificateEnabled(course.isCertificateEnabled ?? true);
    setSelectedTemplateId(course.certificateTemplateId || course.certificateTemplate?.id || "");
    setBadgeEnabled(Boolean(course.accreditationBadgeEnabled));
    setAccreditationTitle(course.accreditationTitle || "جامعة / هيئة تقويم التعليم والتدريب - ISO 21001");
    setAccreditationLogoUrl(course.accreditationLogoUrl || "");
    
    const crit = parseCriteriaFromCourse(course);
    setRequire100PercentLessons(crit.require100PercentLessons ?? true);
    setRequireSurveyCompletion(Boolean(crit.requireSurveyCompletion));
    setMinWatchTimePercent(crit.minWatchTimePercent ?? 80);
  }, [course]);

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) ||
    course.certificateTemplate ||
    templates.find((t) => t.isDefault) ||
    templates[0];

  const handleToggleMaster = async (checked: boolean) => {
    setIsCertificateEnabled(checked);
    try {
      setSaving(true);
      setMsg(null);
      const updated = await updateCourseCertificateSettings(course.id, {
        isCertificateEnabled: checked,
        certificateTemplateId: selectedTemplateId || null,
        accreditationBadgeEnabled: badgeEnabled,
        accreditationTitle,
        accreditationLogoUrl,
        completionCriteria: {
          require100PercentLessons,
          requireSurveyCompletion,
          minWatchTimePercent,
        },
      });

      setMsg({
        type: "success",
        text: checked
          ? "تم تفعيل الشهادة والاعتماد لهذه الدورة بنجاح ✨"
          : "تم إيقاف الشهادة والاعتماد لهذه الدورة بنجاح 🛑",
      });
      if (onCourseUpdated) onCourseUpdated(updated);
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل تغيير حالة الشهادة" });
      setIsCertificateEnabled(!checked);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setMsg(null);
      const updated = await updateCourseCertificateSettings(course.id, {
        isCertificateEnabled,
        certificateTemplateId: selectedTemplateId || null,
        accreditationBadgeEnabled: badgeEnabled,
        accreditationTitle,
        accreditationLogoUrl,
        completionCriteria: {
          require100PercentLessons,
          requireSurveyCompletion,
          minWatchTimePercent,
        },
      });

      setMsg({ type: "success", text: "تم حفظ إعدادات الشهادة والاعتماد بنجاح ✨" });
      if (onCourseUpdated) onCourseUpdated(updated);
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل حفظ إعدادات الاعتماد" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 font-sans text-right" dir="rtl">
      {/* Top Banner & Tab Switcher */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-3xl p-6 text-white border border-emerald-900/40 shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
              <Award className="w-4 h-4 text-emerald-400" />
              <span>نظام الاعتماد والشهادات المباشر LMS</span>
            </div>
            <h2 className="text-xl font-black text-white">
              ربط واعتماد الشهادة للمساق: {course.title}
            </h2>
            <p className="text-xs text-slate-300">
              حدد قالب الشهادة المعتمد من المستودع المركزي، وضبط شروط الاستحقاق وشعار الاعتماد الأكاديمي المباشر.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 shrink-0">
            <button
              onClick={() => setPreviewTab("SETTINGS")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                previewTab === "SETTINGS"
                  ? "bg-emerald-600 text-white shadow-md"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>إعدادات الاعتماد والشروط</span>
            </button>
            <button
              onClick={() => setPreviewTab("LIVE_PREVIEW")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                previewTab === "LIVE_PREVIEW"
                  ? "bg-emerald-600 text-white shadow-md"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>معاينة حية للشهادة</span>
            </button>
          </div>
        </div>
      </div>

      {msg && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between ${
            msg.type === "success"
              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
              : "bg-rose-50 text-rose-900 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {msg.type === "success" ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <FileText className="w-5 h-5 text-rose-600" />}
            <span>{msg.text}</span>
          </div>
        </div>
      )}

      {previewTab === "SETTINGS" ? (
        <div className="space-y-6">
          {/* Master Certificate Toggle Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`p-3.5 rounded-2xl ${isCertificateEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>إتاحة الشهادات التلقائية للمساق</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${isCertificateEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {isCertificateEnabled ? 'مُفعلة' : 'معطلة'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  تحديد ما إذا كان سيتم إتاحة وتوليد شهادة إكمال معتمدة تلقائياً للطلاب فور استيفاء الشروط.
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={isCertificateEnabled}
                disabled={saving}
                onChange={(e) => handleToggleMaster(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          {!isCertificateEnabled && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs font-medium text-amber-900 flex items-center gap-3">
              <HelpCircle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                <strong>تنبيه:</strong> إصدار الشهادات معطل حالياً لهذا المساق. يستطيع الطلاب متابعة المحتوى واجتياز الاختبارات وإكمال المساق، لكن لن يتم توليد شهادات إكمال له.
              </span>
            </div>
          )}

          <div className={`grid grid-cols-1 lg:grid-cols-2 gap-6 transition-all ${!isCertificateEnabled ? 'opacity-50 pointer-events-none grayscale-[30%]' : ''}`}>
          {/* Left Column: Template Selection & Accreditation Info */}
          <div className="space-y-6">
            {/* 1. Template Selection */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-emerald-600" />
                  <span>تخصيص قالب الشهادة للمساق</span>
                </h3>
                <span className="text-xs text-slate-500 font-mono">
                  {templates.length} قالب متاح
                </span>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  اختر القالب المعتمد المخصص لهذا المساق
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {templates.map((tpl) => {
                    const isSelected = selectedTemplateId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`p-3.5 rounded-2xl border cursor-pointer transition-all relative flex flex-col justify-between ${
                          isSelected
                            ? "bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/30"
                            : "bg-slate-50/50 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: tpl.accentColor || "#10b981" }}
                          />
                          {isSelected && (
                            <span className="bg-emerald-600 text-white rounded-full p-0.5">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <div>
                          <h4 className="font-bold text-xs text-slate-900">{tpl.name}</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                            {tpl.accreditationTitle || "اعتماد عام"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. Accreditation Logo & Badges */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>شعار وتفاصيل الاعتماد الأكاديمي المباشر</span>
                </h3>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div>
                    <p className="font-bold text-xs text-slate-900">تفعيل وسام الاعتماد الخاص</p>
                    <p className="text-[11px] text-slate-500">
                      إظهار الشعار واللقب المعتمد على الشهادة وفي صفحة الدورة
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={badgeEnabled}
                    onChange={(e) => setBadgeEnabled(e.target.checked)}
                    className="w-5 h-5 text-emerald-600 rounded-lg border-slate-300 focus:ring-emerald-500"
                  />
                </div>

                {badgeEnabled && (
                  <div className="space-y-3 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        عنوان جهة الاعتماد الأكاديمي
                      </label>
                      <input
                        type="text"
                        value={accreditationTitle}
                        onChange={(e) => setAccreditationTitle(e.target.value)}
                        placeholder="مثال: اعتماد الهيئة القومية لضمان جودة التعليم والتدريب - ISO 21001"
                        className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        رابط شعار الاعتماد الخاص (Accreditation Logo URL)
                      </label>
                      <input
                        type="text"
                        value={accreditationLogoUrl}
                        onChange={(e) => setAccreditationLogoUrl(e.target.value)}
                        placeholder="https://example.com/accreditation-logo.png"
                        className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-mono focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Dynamic Completion Criteria */}
          <div className="space-y-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-emerald-600" />
                  <span>شروط ومتطلبات الاستحقاق التلقائي للشهادة</span>
                </h3>
              </div>

              <div className="space-y-4">
                {/* Condition 1: 100% Lesson Progress */}
                <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-xs text-slate-900">مشاهدة كافة دروس المنهج (100%)</p>
                      <p className="text-[11px] text-slate-500">
                        اشتراط إكمال وقطع جميع الدروس والفيديوهات
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={require100PercentLessons}
                      onChange={(e) => setRequire100PercentLessons(e.target.checked)}
                      className="w-5 h-5 text-emerald-600 rounded-lg border-slate-300 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* Condition 3: Survey Completion */}
                <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-xs text-slate-900">تعبئة استبيان تقييم الدورة</p>
                      <p className="text-[11px] text-slate-500">
                        اشتراط تقديم تقييم للمدرس والمنهج قبل إصدار الشهادة
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={requireSurveyCompletion}
                      onChange={(e) => setRequireSurveyCompletion(e.target.checked)}
                      className="w-5 h-5 text-emerald-600 rounded-lg border-slate-300 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* Condition 4: Video Watch Time Percentage */}
                <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-bold text-xs text-slate-900">نسبة مشاهدة الفيديوهات الدنيا (%)</p>
                    <span className="text-xs font-black text-purple-700 bg-purple-100 px-2.5 py-1 rounded-full font-mono">
                      {minWatchTimePercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    step="5"
                    value={minWatchTimePercent}
                    onChange={(e) => setMinWatchTimePercent(Number(e.target.value))}
                    className="w-full accent-purple-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Save Button */}
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 hover:scale-[1.01]"
            >
              {saving ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>جاري حفظ إعدادات واعتماد الشهادة...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>حفظ وتطبيق إعدادات الشهادة والاعتماد</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
      ) : (
        /* Live Certificate Preview Canvas */
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                معاينة الشهادة الحية لمساق: {course.title}
              </h3>
              <p className="text-xs text-slate-500">
                يتم استخدام بيانات الطالب المعتمد مع الشعار والختم والتوقيع الرقمي المشفر
              </p>
            </div>
            <button
              onClick={() => setPreviewTab("SETTINGS")}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
            >
              تعديل الإعدادات
            </button>
          </div>

          <div className="max-w-4xl mx-auto border border-slate-200 rounded-3xl overflow-hidden shadow-xl">
            <CertificateViewer
              certificate={{
                id: "PREVIEW-SAMPLE",
                serialNumber: "CERT-2026-PREVIEW",
                verificationHash: "8f7b3a1c9e4d2f0a5b6c7d8e9f0a1b2c3d4e5f6a",
                studentName: "أحمد محمود علي - (طالب نموذجي)",
                courseTitle: course.title,
                completionDate: new Date().toLocaleDateString("ar-SA", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                }),
                gradeOrScore: 98.5,
                qrCodeDataUrl:
                  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><rect width='100' height='100' fill='black'/></svg>",
                status: "VALID",
                template: {
                  ...activeTemplate,
                  accreditationTitle: badgeEnabled ? accreditationTitle : activeTemplate?.accreditationTitle,
                  accreditationLogoUrl: badgeEnabled && accreditationLogoUrl ? accreditationLogoUrl : activeTemplate?.accreditationLogoUrl,
                },
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseCertificatesAccreditationTab;
