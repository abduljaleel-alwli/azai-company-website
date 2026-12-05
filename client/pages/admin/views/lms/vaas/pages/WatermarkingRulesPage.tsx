import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldCheck,
  ShieldAlert,
  Eye,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  Layers,
  Video,
  CheckCircle2,
  Zap,
  Lock,
  Settings2,
  Copy,
  Info,
  Check,
  Plus,
  Play,
  Type,
  Clock,
  Palette,
  LayoutGrid,
  Radio,
  SlidersHorizontal,
  Link,
  Server,
} from "lucide-react";
import { SecureVideoPlayer } from "../../../../../../components/lms/SecureVideoPlayer";
import { fetchVaasConfigs, saveVaasConfig, useVaasConfigs } from "../vaas.service";
import { VaasProviderConfig } from "../vaas.types";
import { useUi } from "@client/context/UiContext";

const PROVIDER_METADATA: Record<
  string,
  {
    label: string;
    sub: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
    accentColor: {
      text: string;
      iconBg: string;
    };
    defaultVideoId: string;
    defaultPlaybackUrl?: string;
  }
> = {
  BUNNY_STREAM: {
    label: "Bunny Stream",
    sub: "شبكة VaaS سحابية محمية",
    badge: "تشفير DRM ⚡",
    icon: Zap,
    accentColor: {
      text: "text-indigo-600",
      iconBg: "bg-indigo-50 border border-indigo-100/80 shadow-2xs",
    },
    defaultVideoId: "b8337ec7-176b-4e1b-b152-4752c0dfa7b6",
  },
  YOUTUBE: {
    label: "YouTube Embed",
    sub: "فيديوهات اليوتيوب المضمنة",
    badge: "مشغل غير مدرج",
    icon: Play,
    accentColor: {
      text: "text-rose-600",
      iconBg: "bg-rose-50 border border-rose-100/80 shadow-2xs",
    },
    defaultVideoId: "dQw4w9WgXcQ",
  },
  VIMEO: {
    label: "Vimeo Player",
    sub: "مشغل فيميو الاحترافي",
    badge: "مشغل بريميوم",
    icon: Video,
    accentColor: {
      text: "text-sky-600",
      iconBg: "bg-sky-50 border border-sky-100/80 shadow-2xs",
    },
    defaultVideoId: "76979871",
  },
  DIRECT_URL: {
    label: "Direct Link (MP4/HLS)",
    sub: "روابط ملفات الفيديو المباشرة",
    badge: "بث شبكي",
    icon: Link,
    accentColor: {
      text: "text-amber-600",
      iconBg: "bg-amber-50 border border-amber-100/80 shadow-2xs",
    },
    defaultVideoId: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  },
  LOCAL_MEDIA: {
    label: "Local Storage",
    sub: "تخزين سيرفر المنصة المحلي",
    badge: "تخزين منصة",
    icon: Server,
    accentColor: {
      text: "text-emerald-600",
      iconBg: "bg-emerald-50 border border-emerald-100/80 shadow-2xs",
    },
    defaultVideoId: "demo-local-asset.mp4",
  },
};

const COLOR_PRESETS = [
  { name: "أبيض شفاف (افتراضي)", value: "rgba(255, 255, 255, 0.85)", bg: "bg-white text-slate-900 border-slate-300" },
  { name: "زمردي أمان", value: "rgba(16, 185, 129, 0.9)", bg: "bg-emerald-500 text-white" },
  { name: "أصفر تحذيري", value: "rgba(245, 158, 11, 0.9)", bg: "bg-amber-500 text-white" },
  { name: "سماوي ديجيتال", value: "rgba(6, 182, 212, 0.9)", bg: "bg-cyan-500 text-white" },
  { name: "وردي ينبض", value: "rgba(244, 63, 94, 0.9)", bg: "bg-rose-500 text-white" },
  { name: "داكن عميق", value: "rgba(15, 23, 42, 0.85)", bg: "bg-slate-900 text-white" },
];

const TEMPLATE_TAGS = [
  { tag: "{USER_NAME}", label: "اسم الطالب" },
  { tag: "{USER_EMAIL}", label: "البريد الإلكتروني" },
  { tag: "{USER_ID}", label: "معرف الحساب" },
  { tag: "{CLIENT_IP}", label: "عنوان IP" },
  { tag: "{DATE}", label: "التاريخ الحالي" },
  { tag: "{COURSE_NAME}", label: "اسم الدورة" },
];

const OPACITY_PRESETS = [0.25, 0.4, 0.6, 0.85];

export const WatermarkingRulesPage: React.FC = () => {
  const { confirm, toast } = useUi();
  const { configs, isLoading: loading, error: swrError, mutate } = useVaasConfigs();
  const [saving, setSaving] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<string>("BUNNY_STREAM");
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State for active provider config
  const [enableWatermark, setEnableWatermark] = useState<boolean>(true);
  const [opacity, setOpacity] = useState<number>(0.4);
  const [fontSize, setFontSize] = useState<number>(13);
  const [color, setColor] = useState<string>("rgba(255, 255, 255, 0.85)");
  const [intervalMs, setIntervalMs] = useState<number>(10000);
  const [primaryTextTemplate, setPrimaryTextTemplate] = useState<string>("{USER_NAME} ({USER_EMAIL})");
  const [secondaryTextTemplate, setSecondaryTextTemplate] = useState<string>("IP: {CLIENT_IP} • protected stream");

  // Tag insertion target state
  const [tagTarget, setTagTarget] = useState<"primary" | "secondary">("primary");

  // Test video state for live preview
  const [testVideoId, setTestVideoId] = useState<string>("");
  const [previewMode, setPreviewMode] = useState<"SAMPLE" | "EMBED">("SAMPLE");
  const [watermarkKey, setWatermarkKey] = useState<number>(0);

  useEffect(() => {
    if (swrError) {
      setErrorMessage(swrError.message || "فشل في تحميل إعدادات العلامة المائية للمزودين");
    } else {
      setErrorMessage(null);
    }
  }, [swrError]);

  useEffect(() => {
    if (configs && configs.length > 0) {
      const current = configs.find((c) => c.providerKey === activeTab) || configs[0];
      if (current) {
        populateFormState(current);
      }
    }
  }, [configs, activeTab]);

  const populateFormState = (cfg: VaasProviderConfig) => {
    setEnableWatermark(cfg.enableWatermark ?? true);
    setOpacity(cfg.watermarkOpacity ?? 0.4);
    setFontSize(cfg.watermarkFontSize ?? 13);
    setColor(cfg.watermarkColor || "rgba(255, 255, 255, 0.85)");
    setIntervalMs(cfg.watermarkIntervalMs ?? 10000);

    const meta = PROVIDER_METADATA[cfg.providerKey] || PROVIDER_METADATA["BUNNY_STREAM"];
    setTestVideoId(meta.defaultVideoId);
  };

  const handleTabChange = (providerKey: string) => {
    setActiveTab(providerKey);
    const found = configs.find((c) => c.providerKey === providerKey);
    if (found) {
      populateFormState(found);
    } else {
      // Fallback defaults
      setEnableWatermark(true);
      setOpacity(0.4);
      setFontSize(13);
      setColor("rgba(255, 255, 255, 0.85)");
      setIntervalMs(10000);
      setTestVideoId(PROVIDER_METADATA[providerKey]?.defaultVideoId || "demo-video");
    }
  };

  const handleInsertTag = (tag: string, target: "primary" | "secondary") => {
    if (target === "primary") {
      setPrimaryTextTemplate((prev) => `${prev} ${tag}`.trim());
    } else {
      setSecondaryTextTemplate((prev) => `${prev} ${tag}`.trim());
    }
  };

  const getFormattedSampleText = () => {
    let res = primaryTextTemplate
      .replace("{USER_NAME}", "أحمد علي المحمد")
      .replace("{USER_EMAIL}", "ahmed.student@example.com")
      .replace("{USER_ID}", "STD-94820")
      .replace("{CLIENT_IP}", "197.35.120.44")
      .replace("{DATE}", new Date().toISOString().substring(0, 10))
      .replace("{COURSE_NAME}", "الأمن السيبراني والذكاء الاصطناعي");
    return res || "معاينة العلامة المائية";
  };

  const getFormattedSecondaryText = () => {
    let res = secondaryTextTemplate
      .replace("{USER_NAME}", "أحمد علي المحمد")
      .replace("{USER_EMAIL}", "ahmed.student@example.com")
      .replace("{USER_ID}", "STD-94820")
      .replace("{CLIENT_IP}", "197.35.120.44")
      .replace("{DATE}", new Date().toISOString().substring(0, 10))
      .replace("{COURSE_NAME}", "الأمن السيبراني");
    return res;
  };

  const handleSaveCurrentProvider = async () => {
    setSaving(true);
    setSaveSuccess(null);
    setErrorMessage(null);

    const existingCfg = configs.find((c) => c.providerKey === activeTab);
    const updatedCfg: VaasProviderConfig = {
      id: existingCfg?.id || "",
      providerKey: activeTab,
      displayName: existingCfg?.displayName || PROVIDER_METADATA[activeTab]?.label || activeTab,
      isActive: existingCfg?.isActive ?? true,
      apiKey: existingCfg?.apiKey,
      signingSecret: existingCfg?.signingSecret,
      libraryId: existingCfg?.libraryId,
      cdnHost: existingCfg?.cdnHost,
      defaultTtlSeconds: existingCfg?.defaultTtlSeconds || 3600,
      enableWatermark,
      watermarkOpacity: opacity,
      watermarkFontSize: fontSize,
      watermarkColor: color,
      watermarkIntervalMs: intervalMs,
      drmMode: existingCfg?.drmMode || "DYNAMIC_TOKEN",
    };

    try {
      const saved = await saveVaasConfig(updatedCfg);
      await mutate();
      setSaveSuccess(`تم حفظ وتطبيق إعدادات العلامة المائية لمزود (${PROVIDER_METADATA[activeTab]?.label || activeTab}) بنجاح.`);
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err: any) {
      setErrorMessage(err.message || "فشل حفظ إعدادات العلامة المائية للمزود");
    } finally {
      setSaving(false);
    }
  };

  const handleApplyToAllProviders = async () => {
    if (!(await confirm("هل أنت تأكد من تطبيق إعدادات العلامة المائية الحالية على جميع مزودي البث؟"))) return;

    setSaving(true);
    setSaveSuccess(null);
    setErrorMessage(null);

    try {
      const allProvidersKeys = Object.keys(PROVIDER_METADATA);
      const updatedList: VaasProviderConfig[] = [];

      for (const pKey of allProvidersKeys) {
        const existingCfg = configs.find((c) => c.providerKey === pKey);
        const toSave: VaasProviderConfig = {
          id: existingCfg?.id || "",
          providerKey: pKey,
          displayName: existingCfg?.displayName || PROVIDER_METADATA[pKey]?.label || pKey,
          isActive: existingCfg?.isActive ?? true,
          apiKey: existingCfg?.apiKey,
          signingSecret: existingCfg?.signingSecret,
          libraryId: existingCfg?.libraryId,
          cdnHost: existingCfg?.cdnHost,
          defaultTtlSeconds: existingCfg?.defaultTtlSeconds || 3600,
          enableWatermark,
          watermarkOpacity: opacity,
          watermarkFontSize: fontSize,
          watermarkColor: color,
          watermarkIntervalMs: intervalMs,
          drmMode: existingCfg?.drmMode || "DYNAMIC_TOKEN",
        };

        const res = await saveVaasConfig(toSave);
        updatedList.push(res);
      }

      await mutate();
      setSaveSuccess("تمت مزامنة وتطبيق قواعد العلامة المائية الموحدة على جميع مزودي البث 100%.");
      setTimeout(() => setSaveSuccess(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || "فشل تطبيق الإعدادات على جميع المزودين");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 dir-rtl text-slate-800 selection:bg-indigo-100 selection:text-indigo-900" id="centralized-watermark-controller">
      {/* Top Banner Header - Executive Light Theme */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-200/80 relative overflow-hidden"
      >
        {/* Subtle decorative subtle gradient top strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 absolute top-0 right-0 left-0" />
        
        {/* Background Mesh Lines */}
        <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:16px_16px] opacity-40 pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 relative z-10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-blue-50 to-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-200/70 shadow-2xs">
              <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>المتحكم المركزي في العلامة المائية • Centralized Watermark Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              قواعد العلامات المائية الموحدة لمشغل VaaS
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm max-w-2xl leading-relaxed">
              تحكم مركزي مباشر ودقيق في شفافية، لون، حجم، وفترة قفز العلامة المائية الأمنية لمنع تسريب وسرقة الفيديوهات عبر المشغل الموحد (<code className="bg-slate-100 text-indigo-700 px-2 py-0.5 rounded font-mono text-xs font-bold border border-slate-200">SecureVideoPlayer</code>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleSaveCurrentProvider}
              disabled={saving || loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20 active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>حفظ واعتماد المزود الحالي</span>
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Notifications with AnimatePresence */}
      <AnimatePresence>
        {saveSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            className="bg-emerald-50/90 backdrop-blur-md border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-emerald-900 text-xs font-bold shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <span>{saveSuccess}</span>
            </div>
            <button
              onClick={() => setSaveSuccess(null)}
              className="text-xs text-emerald-700 hover:text-emerald-900 font-bold px-2 py-1 rounded-lg hover:bg-emerald-100/60 transition-colors"
            >
              إغلاق
            </button>
          </motion.div>
        )}

        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            className="bg-rose-50/90 backdrop-blur-md border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-rose-900 text-xs font-bold shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-xs text-rose-700 hover:text-rose-900 font-bold px-2 py-1 rounded-lg hover:bg-rose-100/60 transition-colors"
            >
              إغلاق
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Provider Switcher Tabs Bar - Professional Executive Redesign */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-pulse" />
            <span className="text-xs font-extrabold text-slate-900">مزودو بث VaaS المعتمدون:</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <span>المزود المحدد حالياً:</span>
            <span className="font-extrabold text-indigo-700 bg-indigo-50 px-3 py-0.5 rounded-full border border-indigo-200/70 text-[11px]">
              {PROVIDER_METADATA[activeTab]?.label || activeTab}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.keys(PROVIDER_METADATA).map((pKey) => {
            const meta = PROVIDER_METADATA[pKey];
            const IconComponent = meta.icon;
            const providerCfg = configs.find((c) => c.providerKey === pKey);
            const isSelected = activeTab === pKey;
            const isEnabled = providerCfg ? providerCfg.enableWatermark : true;
            const currentOpacityVal = providerCfg ? Math.round((providerCfg.watermarkOpacity ?? 0.4) * 100) : 40;

            return (
              <button
                key={pKey}
                type="button"
                onClick={() => handleTabChange(pKey)}
                className={`relative group p-3.5 sm:p-4 rounded-2xl text-right transition-all duration-200 border flex flex-col justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? "bg-gradient-to-br from-indigo-50/90 via-indigo-50/40 to-white border-indigo-500 shadow-md ring-2 ring-indigo-500/20 text-slate-900"
                    : "bg-white hover:bg-slate-50 border-slate-200/80 hover:border-slate-300 text-slate-700 shadow-2xs hover:-translate-y-0.5"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${meta.accentColor.iconBg}`}>
                    <IconComponent className={`w-5 h-5 ${meta.accentColor.text}`} />
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold font-mono ${
                      isEnabled
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-300/60"
                        : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isEnabled ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                      }`}
                    />
                    {isEnabled ? `${currentOpacityVal}%` : "معطل"}
                  </span>
                </div>

                <div>
                  <h4 className="font-extrabold text-xs text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {meta.label}
                  </h4>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5 font-medium">{meta.sub}</p>
                </div>

                {isSelected && (
                  <motion.div
                    layoutId="activeTabBadge"
                    className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-indigo-600 rounded-full border-2 border-white shadow-xs"
                    transition={{ type: "spring", stiffness: 350, damping: 25 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl p-16 text-center text-slate-500 border border-slate-200 flex flex-col items-center justify-center gap-4 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <RefreshCw className="w-7 h-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <span className="text-sm font-bold text-slate-900 block">جاري تحميل الإعدادات المركزية للعلامة المائية...</span>
            <p className="text-xs text-slate-500">يتم جلب تكوينات مزودي البث من السيرفر</p>
          </div>
        </div>
      ) : (
        /* Main Dual Column Layout: Left Form Settings, Right Live Interactive Player Studio */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Form Controls */}
          <div className="lg:col-span-7 space-y-6">
            {/* Main Activation Switch Card */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                      enableWatermark ? "bg-indigo-100/80 text-indigo-700 border border-indigo-200" : "bg-slate-100 text-slate-400 border border-slate-200"
                    }`}
                  >
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900">
                      تفعيل طباعة العلامة المائية لـ {PROVIDER_METADATA[activeTab]?.label}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      تراكب تلقائي آمن لمعلومات الطالب وسيرفر البث فوق كافة فيديوهات هذا المزود.
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={enableWatermark}
                    onChange={(e) => setEnableWatermark(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-13 h-7 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-blue-600 peer-checked:to-indigo-600 shadow-inner" />
                </label>
              </div>
            </motion.div>

            {/* Visual Properties Card: Opacity, Font Size, Jump Frequency, Color */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.05 }}
              className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900">
                      خصائص المظهر والرؤية
                    </h3>
                    <p className="text-[11px] text-slate-500">Appearance & Visibility Rules</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-mono font-bold">
                  Live Sync
                </span>
              </div>

              {/* Opacity Control with Presets */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-900 flex items-center gap-2">
                    <span>درجة الشفافية (Opacity):</span>
                    <span className="text-indigo-700 font-mono font-bold bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200/80">
                      {Math.round(opacity * 100)}%
                    </span>
                  </label>
                  <span className="text-slate-400 text-[11px]">نطاق الأمان الموصى به: 30% - 50%</span>
                </div>

                <div className="space-y-2">
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={opacity}
                    onChange={(e) => setOpacity(parseFloat(e.target.value))}
                    className="w-full h-2.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>10% (خفيف جداً)</span>
                    <span>50% (متوازن - موصى به)</span>
                    <span>100% (عتيم كاملاً)</span>
                  </div>
                </div>

                {/* Quick Opacity Presets Buttons */}
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[11px] text-slate-500 font-bold">اختصار سريعة:</span>
                  <div className="flex items-center gap-1.5">
                    {OPACITY_PRESETS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setOpacity(p)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-all cursor-pointer ${
                          opacity === p
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {Math.round(p * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Font Size & Jump Interval Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
                {/* Font Size */}
                <div className="space-y-2.5">
                  <label className="font-bold text-xs text-slate-900 block">حجم الخط (Font Size)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min="9"
                      max="28"
                      step="1"
                      value={fontSize}
                      onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                      className="flex-1 h-2.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    <span className="text-xs font-mono font-bold text-slate-900 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200 shrink-0">
                      {fontSize}px
                    </span>
                  </div>
                </div>

                {/* Jump Interval */}
                <div className="space-y-2.5">
                  <label className="font-bold text-xs text-slate-900 block">فترة قفز الموقع (Jump Frequency)</label>
                  <select
                    value={intervalMs}
                    onChange={(e) => setIntervalMs(parseInt(e.target.value, 10))}
                    className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden transition-all cursor-pointer"
                  >
                    <option value={3000}>⚡ كل 3 ثوانٍ (قفز مكثف)</option>
                    <option value={5000}>⏱️ كل 5 ثوانٍ (سريع)</option>
                    <option value={10000}>🎯 كل 10 ثوانٍ (موصى به - متوازن)</option>
                    <option value={15000}>⌛ كل 15 ثانية (هادئ)</option>
                    <option value={30000}>🕒 كل 30 ثانية (بطيء)</option>
                  </select>
                </div>
              </div>

              {/* Color Preset Swatches */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label className="font-bold text-xs text-slate-900 block">لون ونمط الوسم المائي</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {COLOR_PRESETS.map((preset) => {
                    const isActive = color === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setColor(preset.value)}
                        className={`p-2.5 rounded-2xl text-[11px] font-bold border transition-all text-center flex flex-col items-center gap-1.5 cursor-pointer ${
                          isActive
                            ? "bg-indigo-50/80 border-indigo-600 text-indigo-950 ring-2 ring-indigo-600/20 shadow-2xs"
                            : "border-slate-200/80 hover:border-slate-300 bg-slate-50/60 hover:bg-white text-slate-700"
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-slate-300 shadow-2xs flex items-center justify-center shrink-0"
                          style={{ backgroundColor: preset.value }}
                        >
                          {isActive && <Check className="w-3 h-3 text-slate-900 drop-shadow-xs" />}
                        </span>
                        <span className="truncate w-full text-[10px] font-bold">{preset.name.split(" ")[0]}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5 mt-2">
                  <span className="text-xs text-slate-600 font-bold shrink-0">كود اللون المخصص (RGBA / HEX):</span>
                  <div className="flex-1 relative flex items-center">
                    <span
                      className="absolute right-3 w-4 h-4 rounded-full border border-slate-300 shadow-2xs"
                      style={{ backgroundColor: color }}
                    />
                    <input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-slate-900 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden transition-all"
                    />
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Dynamic Content Pattern Card */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900">
                      قالب النص المطبوع
                    </h3>
                    <p className="text-[11px] text-slate-500">Dynamic Text Variables Engine</p>
                  </div>
                </div>

                {/* Target selector for tag insertion */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setTagTarget("primary")}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      tagTarget === "primary" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    السطر الرئيسي
                  </button>
                  <button
                    type="button"
                    onClick={() => setTagTarget("secondary")}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      tagTarget === "secondary" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    السطر الفرعي
                  </button>
                </div>
              </div>

              {/* Variable Quick Tag Buttons */}
              <div className="space-y-2">
                <span className="text-[11px] text-slate-600 font-bold block">
                  انقر على المتغير لإدراجه في ({tagTarget === "primary" ? "السطر الرئيسي" : "السطر الفرعي"}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {TEMPLATE_TAGS.map((t) => (
                    <motion.button
                      key={t.tag}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => handleInsertTag(t.tag, tagTarget)}
                      className="px-3 py-1.5 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300 border border-slate-200/80 rounded-xl text-xs font-mono font-semibold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer group"
                    >
                      <Plus className="w-3 h-3 text-slate-400 group-hover:text-indigo-600" />
                      <span>{t.tag}</span>
                      <span className="text-[10px] text-slate-400 font-sans">({t.label})</span>
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Primary Line Template Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-xs text-slate-900 block">السطر الرئيسي للعلامة المائية</label>
                  <button
                    type="button"
                    onClick={() => setTagTarget("primary")}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      tagTarget === "primary" ? "bg-indigo-100 text-indigo-700" : "text-slate-400"
                    }`}
                  >
                    مستهدف للإدراج
                  </button>
                </div>
                <input
                  type="text"
                  value={primaryTextTemplate}
                  onChange={(e) => setPrimaryTextTemplate(e.target.value)}
                  className="w-full text-xs font-mono bg-slate-50/80 border border-slate-200 rounded-2xl px-4 py-3 text-slate-900 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden transition-all"
                  placeholder="{USER_NAME} ({USER_EMAIL})"
                />
              </div>

              {/* Secondary Line Template Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-xs text-slate-900 block">السطر الفرعي (معلومات IP والتاريخ)</label>
                  <button
                    type="button"
                    onClick={() => setTagTarget("secondary")}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      tagTarget === "secondary" ? "bg-indigo-100 text-indigo-700" : "text-slate-400"
                    }`}
                  >
                    مستهدف للإدراج
                  </button>
                </div>
                <input
                  type="text"
                  value={secondaryTextTemplate}
                  onChange={(e) => setSecondaryTextTemplate(e.target.value)}
                  className="w-full text-xs font-mono bg-slate-50/80 border border-slate-200 rounded-2xl px-4 py-3 text-slate-900 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden transition-all"
                  placeholder="IP: {CLIENT_IP} • protected stream"
                />
              </div>
            </motion.div>
          </div>

          {/* Right Column: Live Interactive Video Player & Watermark Test Studio */}
          <div className="lg:col-span-5 space-y-4">
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4 }}
              className="bg-slate-950 text-white rounded-3xl p-5 shadow-2xl border border-slate-800/90 lg:sticky lg:top-6 space-y-4 overflow-hidden"
            >
              {/* Studio Header & Live Status */}
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <div className="relative flex items-center justify-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 animate-ping absolute inset-0 opacity-60" />
                  </div>
                  <div>
                    <h3 className="font-black text-xs tracking-wide text-slate-100 uppercase">
                      استوديو المعاينة اللحظية للمشغل الموحد
                    </h3>
                    <span className="text-[10px] text-slate-400 block font-sans font-normal">
                      VaaS Live Interactive Canvas
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-300 px-2.5 py-1 rounded-full border border-indigo-400/20 font-bold">
                    HD 1080p
                  </span>
                </div>
              </div>

              {/* Interactive Source Mode Selector (Sample HD Video vs Provider Embed ID) */}
              <div className="bg-slate-900/90 p-2 rounded-2xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                  <span className="font-bold text-slate-300">طريقة العرض للاختبار:</span>
                  <span className="text-[10px] font-mono text-indigo-400 font-semibold">
                    {previewMode === "SAMPLE" ? "عينة فيديو HD مباشر" : PROVIDER_METADATA[activeTab]?.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setPreviewMode("SAMPLE")}
                    className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      previewMode === "SAMPLE"
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>فيديو عينة تفاعلي HD</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewMode("EMBED")}
                    className={`py-2 px-3 rounded-lg text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      previewMode === "EMBED"
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>معرف المزود ({PROVIDER_METADATA[activeTab]?.label})</span>
                  </button>
                </div>

                {/* Conditional Embed Input if in EMBED mode */}
                {previewMode === "EMBED" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="pt-1 space-y-1.5"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={testVideoId}
                        onChange={(e) => setTestVideoId(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-700/80 text-slate-100 text-xs font-mono rounded-xl px-3 py-2 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden transition-all"
                        placeholder="أدخل Video ID أو URL الخاص بـ المزود..."
                      />
                      <button
                        type="button"
                        onClick={() => setTestVideoId(PROVIDER_METADATA[activeTab]?.defaultVideoId || "")}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 transition-all cursor-pointer shrink-0"
                      >
                        افتراضي
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Secure Video Player Instance Container */}
              <div className="rounded-2xl overflow-hidden border border-slate-800/90 shadow-2xl bg-black relative group">
                <SecureVideoPlayer
                  key={`${activeTab}-${previewMode}-${watermarkKey}`}
                  lessonTitle={`اختبار العلامة المائية - ${PROVIDER_METADATA[activeTab]?.label}`}
                  videoId={previewMode === "EMBED" ? testVideoId : undefined}
                  videoProvider={previewMode === "SAMPLE" ? "DIRECT_URL" : activeTab}
                  customPlaybackUrl={
                    previewMode === "SAMPLE"
                      ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
                      : activeTab === "DIRECT_URL"
                      ? testVideoId
                      : undefined
                  }
                  disablePreviewWatermark={!enableWatermark}
                  customWatermarkConfig={{
                    text: getFormattedSampleText(),
                    secondaryText: getFormattedSecondaryText(),
                    opacity: opacity,
                    fontSize: fontSize,
                    color: color,
                    positionIntervalMs: intervalMs,
                  }}
                />

                {/* Manual Watermark Jump Trigger Floating Button */}
                <button
                  type="button"
                  onClick={() => setWatermarkKey((prev) => prev + 1)}
                  className="absolute bottom-3 left-3 z-30 bg-slate-900/90 hover:bg-indigo-600 text-slate-200 hover:text-white backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700/80 hover:border-indigo-500 text-[11px] font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
                  title="قفز فوري لموقع العلامة المائية على الشاشة"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>قفز الموقع الآن</span>
                </button>
              </div>

              {/* Dynamic Live Telemetry & Watermark Output Details */}
              <div className="bg-slate-900/90 backdrop-blur-sm rounded-2xl p-4 border border-slate-800 space-y-3 text-xs">
                {/* Header Row */}
                <div className="flex items-center justify-between text-slate-200 font-extrabold pb-2 border-b border-slate-800/80">
                  <span className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-indigo-400" />
                    <span>البيانات المطبوعة حالياً على الشاشة:</span>
                  </span>
                  <span
                    className={
                      enableWatermark
                        ? "text-emerald-400 font-mono text-[11px] font-extrabold flex items-center gap-1 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20"
                        : "text-slate-400 font-mono text-[11px] bg-slate-800 px-2.5 py-0.5 rounded-full"
                    }
                  >
                    {enableWatermark ? "تراكب نشط LIVE" : "معطلة"}
                  </span>
                </div>

                {/* Rendered Text Preview Cards */}
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
                    <div className="text-[10px] text-slate-500 font-sans font-bold flex items-center justify-between">
                      <span>السطر الرئيسي (Primary Line):</span>
                      <span className="text-indigo-400">{primaryTextTemplate}</span>
                    </div>
                    <div className="text-slate-100 font-bold truncate pl-1" style={{ color: color }}>
                      {getFormattedSampleText()}
                    </div>
                  </div>

                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
                    <div className="text-[10px] text-slate-500 font-sans font-bold flex items-center justify-between">
                      <span>السطر الفرعي (Secondary Line):</span>
                      <span className="text-indigo-400">{secondaryTextTemplate}</span>
                    </div>
                    <div className="text-slate-300 truncate pl-1" style={{ color: color, opacity: 0.85 }}>
                      {getFormattedSecondaryText()}
                    </div>
                  </div>
                </div>

                {/* Metrics Stats Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono text-slate-400 pt-1">
                  <div className="bg-slate-950 p-2 rounded-xl border border-slate-800/80 text-center">
                    <span className="text-slate-500 block text-[9px]">الشفافية</span>
                    <strong className="text-white font-bold text-xs">{Math.round(opacity * 100)}%</strong>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-xl border border-slate-800/80 text-center">
                    <span className="text-slate-500 block text-[9px]">الحجم</span>
                    <strong className="text-white font-bold text-xs">{fontSize}px</strong>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-xl border border-slate-800/80 text-center">
                    <span className="text-slate-500 block text-[9px]">معدل القفز</span>
                    <strong className="text-white font-bold text-xs">{intervalMs / 1000}s</strong>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-xl border border-slate-800/80 text-center">
                    <span className="text-slate-500 block text-[9px]">المزود</span>
                    <strong className="text-indigo-300 font-bold text-xs">{activeTab}</strong>
                  </div>
                </div>
              </div>

              {/* Explanation Note */}
              <div className="bg-indigo-950/30 p-3.5 rounded-2xl border border-indigo-900/40 text-[11px] text-slate-300 leading-relaxed flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <p>
                  <strong>ملاحظة هامة:</strong> التغييرات في إعدادات الشفافية والحجم والألوان على اليسار تنعكس <strong>فوراً</strong> على مشغل المعاينة المباشر، وتعتمد تلقائياً لجميع المشاهدين بمجرد الضغط على زر الحفظ.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WatermarkingRulesPage;
