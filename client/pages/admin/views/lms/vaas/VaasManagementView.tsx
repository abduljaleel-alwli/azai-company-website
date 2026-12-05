import React, { useState, useEffect, useMemo } from "react";
import {
  Video, ShieldCheck, Key, RefreshCw, Save, CheckCircle2, AlertTriangle, Cpu,
  Plus, Trash2, FileVideo, Star, Sparkles, Wifi, DownloadCloud, Eye, EyeOff,
  Copy, Check, Lock, Server, Clock, Search, HelpCircle, Info, ExternalLink,
  ChevronRight, Sliders, Zap, CheckCircle, Shield, Globe, Layers
} from "lucide-react";
import { VaasProviderConfig, ConfiguredLibrary } from "./vaas.types.js";
import {
  fetchVaasConfigs,
  saveVaasConfig,
  testVaasConnection,
  syncVaasLibraries,
  fetchVaasLibraryName,
  useVaasConfigs,
} from "./vaas.service.js";
import Portal from "@client/components/Portal";

export function parseConfiguredLibraries(libraryIdRaw?: string | null): ConfiguredLibrary[] {
  if (!libraryIdRaw || !libraryIdRaw.trim()) return [];
  const trimmed = libraryIdRaw.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        let hasDefault = false;
        const normalized = parsed.map((item: any, idx: number) => {
          const itemLibId = String(item.id ?? item.Id ?? idx).trim();
          const isDef = Boolean(item.isDefault);
          if (isDef && !hasDefault) hasDefault = true;
          return {
            id: itemLibId,
            name: item.name || item.Name || `مكتبة فيديو (${itemLibId})`,
            apiKey: item.apiKey ? String(item.apiKey).trim() : undefined,
            isDefault: isDef,
          };
        });
        if (!hasDefault && normalized.length > 0) {
          normalized[0].isDefault = true;
        }
        return normalized;
      }
    } catch (e) {
      // Fallback below
    }
  }
  return [{ id: trimmed, name: `المكتبة الرئيسية (${trimmed})`, isDefault: true }];
}

export function serializeConfiguredLibraries(libs: ConfiguredLibrary[]): string {
  if (libs.length === 0) return "";
  return JSON.stringify(libs);
}

// Provider visual metadata mapping
const PROVIDER_INFO: Record<string, {
  title: string;
  badge: string;
  badgeBg: string;
  description: string;
  icon: string;
  isPrimary?: boolean;
}> = {
  BUNNY_STREAM: {
    title: "Bunny Stream VaaS 2.0",
    badge: "المحرك الموصى به ⚡",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    description: "شبكة بث فائق السرعة مع دعم التوقيع اللحظي (Dynamic HMAC) وإلغاء الاستضافة المباشرة.",
    icon: "🐰",
    isPrimary: true,
  },
  YOUTUBE: {
    title: "YouTube Embed Player",
    badge: "مستضيف خارجي",
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200/80",
    description: "تضمين مقاطع اليوتيوب غير المدرجة مع تراكب طبقة أمان أساسية.",
    icon: "▶️",
  },
  VIMEO: {
    title: "Vimeo Enterprise Player",
    badge: "مشغل بريميوم",
    badgeBg: "bg-sky-50 text-sky-700 border-sky-200/80",
    description: "استضافة فيديوهات فيميو مع حماية النطاقات المخصصة وتشفير المشغل.",
    icon: "🎬",
  },
  DIRECT_URL: {
    title: "Direct Stream (MP4/HLS)",
    badge: "رابط مباشر",
    badgeBg: "bg-amber-50 text-amber-700 border-amber-200/80",
    description: "بث مباشر لروابط MP4 أو سيل HLS m3u8 الخارجي مع توقيع الروابط.",
    icon: "🔗",
  },
  LOCAL_MEDIA: {
    title: "Local Server Storage",
    badge: "تخزين محلي",
    badgeBg: "bg-slate-100 text-slate-700 border-slate-200",
    description: "سيرفر التخزين الداخلي للمنصة للفيديوهات والأصول الرقمية.",
    icon: "💾",
  },
};

export const VaasManagementView: React.FC = () => {
  const { configs: swrConfigs, isLoading: loading, error: swrError, mutate } = useVaasConfigs();
  const [configs, setConfigs] = useState<VaasProviderConfig[]>([]);
  const [initialConfigs, setInitialConfigs] = useState<VaasProviderConfig[]>([]);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"credentials" | "libraries" | "security" | "diagnostic">("credentials");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Connection testing state
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{ connected: boolean; message: string; latencyMs?: number } | null>(null);

  // Library auto-syncing state
  const [syncingLibs, setSyncingLibs] = useState(false);

  // Local state for adding library
  const [newLibId, setNewLibId] = useState("");
  const [newLibName, setNewLibName] = useState("");
  const [autoFetchingName, setAutoFetchingName] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState("");

  // UI Visibility States (show/hide API keys)
  const [showApiKey, setShowApiKey] = useState(false);
  const [showSigningSecret, setShowSigningSecret] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Help Guide Modal/Drawer state
  const [showBunnyGuide, setShowBunnyGuide] = useState(false);

  useEffect(() => {
    if (swrConfigs && swrConfigs.length > 0) {
      setConfigs(swrConfigs);
      setInitialConfigs(JSON.parse(JSON.stringify(swrConfigs)));
      if (!activeProvider) {
        setActiveProvider(swrConfigs[0].providerKey);
      }
    }
  }, [swrConfigs]);

  useEffect(() => {
    if (swrError) {
      setMsg({ type: "error", text: swrError.message || "خطأ أثناء تحميل البيانات من الخادم" });
    }
  }, [swrError]);

  const loadData = async () => {
    try {
      const res = await mutate();
      if (res && res.length > 0) {
        setConfigs(res);
        setInitialConfigs(JSON.parse(JSON.stringify(res)));
        if (!activeProvider) {
          setActiveProvider(res[0].providerKey);
        }
      }
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "خطأ أثناء تحميل البيانات من الخادم" });
    }
  };

  const handleUpdate = (providerKey: string, updates: Partial<VaasProviderConfig>) => {
    setConfigs(prev =>
      prev.map(c => (c.providerKey === providerKey ? { ...c, ...updates } : c))
    );
  };

  const handleSave = async (providerKey: string) => {
    const configToSave = configs.find(c => c.providerKey === providerKey);
    if (!configToSave) return;
    try {
      setSavingKey(providerKey);
      setMsg(null);
      const saved = await saveVaasConfig(configToSave);
      setConfigs(prev => prev.map(c => (c.providerKey === providerKey ? saved : c)));
      setInitialConfigs(prev => prev.map(c => (c.providerKey === providerKey ? JSON.parse(JSON.stringify(saved)) : c)));
      setMsg({ type: "success", text: `تم حفظ وتفعيل إعدادات المزود (${configToSave.displayName}) بنجاح!` });
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل حفظ الإعدادات" });
    } finally {
      setSavingKey(null);
    }
  };

  const handleTestApiConnection = async () => {
    if (!currentConfig) return;
    try {
      setTestingConn(true);
      setConnResult(null);
      const startTime = performance.now();
      const res = await testVaasConnection(
        currentConfig.providerKey,
        currentConfig.apiKey || undefined,
        currentConfig.libraryId || undefined
      );
      const latency = Math.round(performance.now() - startTime);
      if (res.connected) {
        setConnResult({
          connected: true,
          message: res.message || "الاتصال بـ API شغال وبحالة ممتازة! تم التحقق من المفاتيح والنطاق بنجاح.",
          latencyMs: latency
        });
      } else {
        setConnResult({
          connected: false,
          message: res.error || "فشل اختبار الاتصال بـ API. يرجى التأكد من صحة مفتاح API والمعرفات.",
          latencyMs: latency
        });
      }
    } catch (err: any) {
      setConnResult({
        connected: false,
        message: err.message || "حدث خطأ غير متوقع أثناء الفحص والاتصال بالخادم",
      });
    } finally {
      setTestingConn(false);
    }
  };

  const handleAutoSyncLibraries = async () => {
    if (!currentConfig) return;
    try {
      setSyncingLibs(true);
      setMsg(null);
      const res = await syncVaasLibraries(
        currentConfig.providerKey,
        currentConfig.apiKey || undefined,
        currentConfig.libraryId || undefined
      );
      if (res.success && res.libraries) {
        const serialized = serializeConfiguredLibraries(res.libraries);
        handleUpdate(currentConfig.providerKey, {
          libraryId: serialized,
          apiKey: res.config?.apiKey || currentConfig.apiKey
        });
        setMsg({ type: "success", text: res.message });
        await loadData();
      }
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "فشل مزامنة مكتبات VaaS التلقائية" });
    } finally {
      setSyncingLibs(false);
    }
  };

  const currentConfig = configs.find(c => c.providerKey === activeProvider);
  const initialCurrentConfig = initialConfigs.find(c => c.providerKey === activeProvider);
  const currentLibraries = useMemo(() => {
    return parseConfiguredLibraries(currentConfig?.libraryId);
  }, [currentConfig?.libraryId]);

  const filteredLibraries = useMemo(() => {
    if (!libraryQuery.trim()) return currentLibraries;
    const q = libraryQuery.toLowerCase();
    return currentLibraries.filter(l => l.name.toLowerCase().includes(q) || String(l.id).includes(q));
  }, [currentLibraries, libraryQuery]);

  const isDirty = useMemo(() => {
    if (!currentConfig || !initialCurrentConfig) return false;
    return JSON.stringify(currentConfig) !== JSON.stringify(initialCurrentConfig);
  }, [currentConfig, initialCurrentConfig]);

  // Copy helper with feedback
  const handleCopy = (text: string, fieldName: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Manage libraries for current provider
  const handleAddLibrary = async () => {
    if (!currentConfig || !newLibId.trim()) return;
    const libId = newLibId.trim();
    const libTitle = newLibName.trim() || `مكتبة فيديو (${libId})`;

    const existing = currentLibraries.filter(l => String(l.id).trim() !== libId);
    const isFirst = existing.length === 0;
    const updatedLibs: ConfiguredLibrary[] = [
      ...existing,
      { id: libId, name: libTitle, isDefault: isFirst }
    ];

    const serialized = serializeConfiguredLibraries(updatedLibs);
    handleUpdate(currentConfig.providerKey, { libraryId: serialized });

    setNewLibId("");
    setNewLibName("");

    try {
      await saveVaasConfig({
        ...currentConfig,
        libraryId: serialized
      });
      setMsg({ type: "success", text: `تمت إضافة المكتبة (${libTitle}) وحفظ الإعدادات بنجاح!` });
    } catch (e: any) {
      setMsg({ type: "error", text: `تمت إضافة المكتبة محلياً. يرجى الضغط على "حفظ التغييرات" لتأكيد الحفظ على الخادم.` });
    }
  };

  const handleRemoveLibrary = async (libId: string) => {
    if (!currentConfig) return;
    const targetStr = String(libId).trim();
    const updatedLibs = currentLibraries.filter(l => String(l.id).trim() !== targetStr);
    if (updatedLibs.length > 0 && !updatedLibs.some(l => l.isDefault)) {
      updatedLibs[0].isDefault = true;
    }
    const serialized = serializeConfiguredLibraries(updatedLibs);
    handleUpdate(currentConfig.providerKey, { libraryId: serialized });

    try {
      await saveVaasConfig({
        ...currentConfig,
        libraryId: serialized
      });
      setMsg({ type: "success", text: `تم حذف المكتبة (${targetStr}) وتحديث المكتبة الافتراضية بنجاح!` });
    } catch (e) {
      setMsg({ type: "error", text: `تم حذف المكتبة محلياً. يرجى الضغط على "حفظ التغييرات" لتأكيد الحفظ على الخادم.` });
    }
  };

  const handleSetDefaultLibrary = async (libId: string) => {
    if (!currentConfig) return;
    const targetStr = String(libId).trim();
    const updatedLibs = currentLibraries.map(l => ({
      ...l,
      isDefault: String(l.id).trim() === targetStr
    }));

    const targetLib = updatedLibs.find(l => l.isDefault);
    const serialized = serializeConfiguredLibraries(updatedLibs);

    handleUpdate(currentConfig.providerKey, { libraryId: serialized });

    try {
      await saveVaasConfig({
        ...currentConfig,
        libraryId: serialized
      });
      setMsg({
        type: "success",
        text: `تم تعيين المكتبة (${targetLib?.name || targetStr}) كـ المكتبة الرئيسية الافتراضية وحفظ التغييرات بنجاح!`
      });
    } catch (e) {
      setMsg({
        type: "success",
        text: `تم تعيين المكتبة (${targetLib?.name || targetStr}) كـ المكتبة الرئيسية الافتراضية. يرجى الضغط على "حفظ التغييرات" لتأكيد الحفظ على الخادم.`
      });
    }
  };

  const handleAutoFetchName = async () => {
    if (!newLibId.trim()) {
      setMsg({ type: "error", text: "يرجى إدخال معرف المكتبة (Library ID) أولاً لجلبه عبر API" });
      return;
    }
    if (!currentConfig) return;

    try {
      setAutoFetchingName(true);
      const res = await fetchVaasLibraryName(currentConfig.providerKey, newLibId.trim());
      setNewLibName(res.name);
      setMsg({ type: "success", text: `تم جلب اسم المكتبة بنجاح: ${res.name}` });
    } catch (err: any) {
      console.error(err);
      setMsg({ type: "error", text: err.message || "فشل جلب اسم المكتبة" });
    } finally {
      setAutoFetchingName(false);
    }
  };

  // High-level statistics
  const totalProviders = configs.length;
  const activeProvidersCount = configs.filter(c => c.isActive).length;
  const totalLibrariesCount = useMemo(() => {
    return configs.reduce((acc, c) => acc + parseConfiguredLibraries(c.libraryId).length, 0);
  }, [configs]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-500 gap-4 dir-rtl">
        <div className="relative">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-indigo-600 animate-spin" />
          </div>
        </div>
        <div className="text-center">
          <p className="font-bold text-slate-800 text-sm">جاري تحميل محركات مزودي البث VaaS 2.0...</p>
          <p className="text-xs text-slate-500 mt-1">يتم استدعاء بروتوكولات الحماية ومفاتيح الاتصال</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 dir-rtl text-slate-800 pb-20" id="vaas-management-view">
      {/* Executive Hero Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl relative overflow-hidden border border-indigo-900/50">
        {/* Decorative Grid Lines & Radial Glow */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:24px_24px]" />
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold border border-indigo-400/30">
              <Zap className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span>لوحة التحكم الفائقة • VaaS 2.0 Streaming Architecture</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-white">
              إدارة مزودي البث المرئي وشبكات CDN
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              تحكم كامل ومباشر في سيرفرات الاستضافة، مفاتيح التشفير اللحظي (HMAC Token Authentication)، مزامنة مكتبات الفيديو، وإدارة تفويض التشغيل لمنع القرصنة وتسريب الكورسات.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setShowBunnyGuide(true)}
              className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 backdrop-blur-md transition-all flex items-center gap-2 shadow-sm active:scale-95"
            >
              <HelpCircle className="w-4 h-4 text-indigo-300" />
              <span>دليل ربط Bunny.net</span>
            </button>
            <button
              onClick={loadData}
              id="refresh-vaas-btn"
              className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-all border border-white/15 backdrop-blur-md active:scale-95"
              title="تحديث البيانات من الخادم"
            >
              <RefreshCw className="w-4 h-4 text-slate-200" />
            </button>
          </div>
        </div>

        {/* Executive Quick Metrics Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 lg:gap-4 mt-6 pt-6 border-t border-white/10 relative z-10">
          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-xs text-slate-400 block font-medium">إجمالي مزودي البث</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-bold text-white font-mono">{totalProviders}</span>
              <span className="text-[11px] text-emerald-400">محركات معتمدة</span>
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-xs text-slate-400 block font-medium">المزودون النشطون</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-bold text-emerald-400 font-mono">{activeProvidersCount}</span>
              <span className="text-[11px] text-slate-400">من أصل {totalProviders}</span>
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-xs text-slate-400 block font-medium">المكتبات المربوطة</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-bold text-indigo-300 font-mono">{totalLibrariesCount}</span>
              <span className="text-[11px] text-slate-400">مكتبات سحابية</span>
            </div>
          </div>
          <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
            <span className="text-xs text-slate-400 block font-medium">درجة حماية DRM</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-bold text-amber-300 font-mono">Dynamic HMAC</span>
              <span className="text-[11px] text-emerald-400">مفعّلة 🛡️</span>
            </div>
          </div>
        </div>
      </div>

      {/* Global Status Banner Messages */}
      {msg && (
        <div
          className={`p-4 rounded-2xl text-sm flex items-center justify-between gap-3 border shadow-xs transition-all animate-fadeIn ${
            msg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-3">
            {msg.type === "success" ? (
              <div className="p-2 bg-emerald-100 rounded-xl text-emerald-700">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            ) : (
              <div className="p-2 bg-rose-100 rounded-xl text-rose-700">
                <AlertTriangle className="w-5 h-5" />
              </div>
            )}
            <span className="font-semibold text-xs md:text-sm">{msg.text}</span>
          </div>
          <button
            onClick={() => setMsg(null)}
            className="text-xs text-slate-400 hover:text-slate-600 font-bold px-2 py-1"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Main Grid: Providers Selection Column + Selected Provider Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left/Sidebar Column: Provider Cards List */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Server className="w-4 h-4 text-indigo-600" />
              <span>مزودو شبكات البث المتاحة</span>
            </h3>
            <span className="text-xs text-slate-500 font-mono font-semibold bg-slate-100 px-2 py-0.5 rounded-full">
              {configs.length} شبكات
            </span>
          </div>

          <div className="space-y-3">
            {configs.map(prov => {
              const isActive = prov.providerKey === activeProvider;
              const info = PROVIDER_INFO[prov.providerKey] || {
                title: prov.displayName,
                badge: "مزود بث",
                badgeBg: "bg-slate-100 text-slate-700",
                description: "محرك بث خارجي مخصص",
                icon: "🎥",
              };
              const libs = parseConfiguredLibraries(prov.libraryId);

              return (
                <div
                  key={prov.providerKey}
                  onClick={() => setActiveProvider(prov.providerKey)}
                  className={`group relative p-4 rounded-2xl border transition-all cursor-pointer ${
                    isActive
                      ? "bg-white border-indigo-500 shadow-md ring-2 ring-indigo-500/20"
                      : "bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/80 shadow-2xs"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 transition-transform group-hover:scale-105 ${
                        isActive ? "bg-indigo-600 text-white shadow-xs" : "bg-slate-100 text-slate-700"
                      }`}>
                        <span>{info.icon}</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors">
                            {prov.displayName}
                          </h4>
                          {prov.providerKey === "BUNNY_STREAM" && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                              <Star className="w-2.5 h-2.5 fill-indigo-600 text-indigo-600" />
                              <span>رئيسي</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{info.description}</p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        prov.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-500 border-slate-200"
                      }`}>
                        {prov.isActive ? "مفعّل" : "معطل"}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Footer Info Badges inside Card */}
                  <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-[11px] text-slate-500 font-mono">
                    <span className="flex items-center gap-1">
                      <FileVideo className="w-3.5 h-3.5 text-slate-400" />
                      <span>{libs.length} مكتبات</span>
                    </span>
                    <span className="flex items-center gap-1 text-slate-600 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{prov.drmMode}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right/Main Column: Selected Provider Workspace */}
        <div className="lg:col-span-8">
          {currentConfig ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              {/* Provider Header Toolbar */}
              <div className="p-6 bg-slate-50/70 border-b border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-2xl shadow-sm">
                    {PROVIDER_INFO[currentConfig.providerKey]?.icon || "🎥"}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-extrabold text-lg text-slate-900">{currentConfig.displayName}</h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-slate-200 text-slate-700">
                        {currentConfig.providerKey}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {PROVIDER_INFO[currentConfig.providerKey]?.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Active Toggle Switch */}
                  <label className="inline-flex items-center gap-2 cursor-pointer bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-2xs hover:bg-slate-50 transition-colors">
                    <input
                      type="checkbox"
                      checked={currentConfig.isActive}
                      onChange={e => handleUpdate(currentConfig.providerKey, { isActive: e.target.checked })}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800">تفعيل هذا المزود</span>
                  </label>

                  <button
                    onClick={() => handleSave(currentConfig.providerKey)}
                    disabled={savingKey === currentConfig.providerKey}
                    id={`save-vaas-${currentConfig.providerKey}`}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold rounded-2xl shadow-sm flex items-center gap-2 transition-all disabled:opacity-50"
                  >
                    {savingKey === currentConfig.providerKey ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>حفظ التغييرات</span>
                  </button>
                </div>
              </div>

              {/* Navigation Tabs Bar */}
              <div className="flex items-center gap-1 p-2 bg-slate-100/80 border-b border-slate-200/80 overflow-x-auto">
                <button
                  onClick={() => setActiveTab("credentials")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                    activeTab === "credentials"
                      ? "bg-white text-indigo-700 shadow-sm border border-slate-200/80"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                  }`}
                >
                  <Key className="w-4 h-4 text-indigo-600" />
                  <span>مفاتيح الربط والسيرفرات</span>
                </button>

                <button
                  onClick={() => setActiveTab("libraries")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                    activeTab === "libraries"
                      ? "bg-white text-indigo-700 shadow-sm border border-slate-200/80"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                  }`}
                >
                  <FileVideo className="w-4 h-4 text-indigo-600" />
                  <span>مكتبات الفيديو ({currentLibraries.length})</span>
                </button>

                <button
                  onClick={() => setActiveTab("security")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                    activeTab === "security"
                      ? "bg-white text-indigo-700 shadow-sm border border-slate-200/80"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <span>الحماية وتشفير DRM</span>
                </button>

                <button
                  onClick={() => setActiveTab("diagnostic")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                    activeTab === "diagnostic"
                      ? "bg-white text-indigo-700 shadow-sm border border-slate-200/80"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                  }`}
                >
                  <Wifi className="w-4 h-4 text-indigo-600" />
                  <span>تشخيص الاتصال بـ API</span>
                </button>
              </div>

              {/* Workspace Content Panels */}
              <div className="p-6 space-y-6">

                {/* TAB 1: API CREDENTIALS & CDN ENDPOINTS */}
                {activeTab === "credentials" && (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">مفاتيح التوثيق والربط البرمجي</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          تستخدم هذه البيانات للتحقق من هوية سيرفر المنصة لدى مزود البث وتجنيب تسريب المحتوى.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleTestApiConnection}
                        disabled={testingConn}
                        id="test-vaas-conn-btn"
                        className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl border border-indigo-200/60 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                      >
                        {testingConn ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                        ) : (
                          <Wifi className="w-3.5 h-3.5 text-indigo-600" />
                        )}
                        <span>اختبار الاتصال بـ API</span>
                      </button>
                    </div>

                    {/* Tutorial Onboarding Card for Bunny Stream */}
                    {currentConfig.providerKey === "BUNNY_STREAM" && (
                      <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-50/90 via-blue-50/70 to-sky-50/90 border border-indigo-200/80 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 font-bold text-indigo-950 text-sm">
                            <Sparkles className="w-4 h-4 text-indigo-600" />
                            <span>دليل ربط واستخراج مفاتيح Bunny.net</span>
                          </div>
                          <a
                            href="https://bunny.net"
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                          >
                            <span>لوحة Bunny.net</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700">
                          <div className="p-3.5 bg-white/90 rounded-xl border border-indigo-100 space-y-1">
                            <span className="font-bold text-indigo-950 block text-xs">1️⃣ Account API Key (مفتاح الحساب الرئيسي)</span>
                            <p className="text-[11px] text-slate-600 leading-normal">
                              من <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-700 font-mono">Account Settings ➔ API Key</code>.
                            </p>
                            <p className="text-[11px] text-slate-500">
                              تستعمله المنصة لجلب ومزامنة المكتبات تلقائياً عبر الزر أدناه.
                            </p>
                          </div>
                          <div className="p-3.5 bg-white/90 rounded-xl border border-indigo-100 space-y-1">
                            <span className="font-bold text-indigo-950 block text-xs">2️⃣ Signing Secret (مفتاح التشفير والتوقيع)</span>
                            <p className="text-[11px] text-slate-600 leading-normal">
                              من <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-700 font-mono">Video Libraries ➔ Security ➔ Token Authentication Key</code>.
                            </p>
                            <p className="text-[11px] text-slate-500">
                              يستخدم لتوقيع روابط الفيديوهات برمز HMAC مؤقت يمنع مشاركتها.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Form Fields Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      
                      {/* Account API Key */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">
                          مفتاح API الرئيسي (Account API Key)
                        </label>
                        <div className="relative">
                          <input
                            type={showApiKey ? "text" : "password"}
                            value={currentConfig.apiKey || ""}
                            onChange={e => handleUpdate(currentConfig.providerKey, { apiKey: e.target.value })}
                            placeholder="أدخل Account API Key الخاص بحساب Bunny.net"
                            className="w-full text-xs font-mono pl-20 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                          />
                          <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setShowApiKey(!showApiKey)}
                              className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors"
                              title={showApiKey ? "إخفاء" : "إظهار"}
                            >
                              {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(currentConfig.apiKey || "", "apiKey")}
                              className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors"
                              title="نسخ"
                            >
                              {copiedField === "apiKey" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          تجد هذا المفتاح في إعدادات الحساب (Account Settings ➔ API Key).
                        </p>
                      </div>

                      {/* Signing Secret / Token Auth Key */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">
                          مفتاح التشفير وتوقيع الفيديو (Signing Secret / Token Key)
                        </label>
                        <div className="relative">
                          <input
                            type={showSigningSecret ? "text" : "password"}
                            value={currentConfig.signingSecret || ""}
                            onChange={e => handleUpdate(currentConfig.providerKey, { signingSecret: e.target.value })}
                            placeholder="أدخل Token Authentication Key الخاص بالمكتبة"
                            className="w-full text-xs font-mono pl-20 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                          />
                          <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setShowSigningSecret(!showSigningSecret)}
                              className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors"
                              title={showSigningSecret ? "إخفاء" : "إظهار"}
                            >
                              {showSigningSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(currentConfig.signingSecret || "", "signingSecret")}
                              className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors"
                              title="نسخ"
                            >
                              {copiedField === "signingSecret" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          مفتاح التوقيع لتوليد روابط محمية بـ Token Authentication Key.
                        </p>
                      </div>

                      {/* CDN Hostname */}
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-800">
                          رابط سيرفر بث الفيديوهات (CDN Hostname / Edge Domain)
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={currentConfig.cdnHost || ""}
                            onChange={e => handleUpdate(currentConfig.providerKey, { cdnHost: e.target.value })}
                            placeholder="iframe.mediadelivery.net"
                            className="w-full text-xs font-mono pl-12 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => handleCopy(currentConfig.cdnHost || "iframe.mediadelivery.net", "cdnHost")}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                            title="نسخ"
                          >
                            {copiedField === "cdnHost" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          نطاق سيرفر التوصيل السريع لشبكة VaaS (الافتراضي الخاص بـ Bunny Stream هو: <code className="bg-slate-100 px-1 py-0.5 rounded text-indigo-700 font-mono">iframe.mediadelivery.net</code>).
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: MULTI-LIBRARY MANAGEMENT */}
                {activeTab === "libraries" && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">مكتبات الفيديو المرتبطة</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          يمكن ربط أكثر من مكتبة فيديو بالمنصة لربط كورسات ودورات متعددة.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleAutoSyncLibraries}
                          disabled={syncingLibs}
                          id="sync-vaas-libs-btn"
                          className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl border border-indigo-200/60 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                        >
                          {syncingLibs ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                          ) : (
                            <DownloadCloud className="w-3.5 h-3.5 text-indigo-600" />
                          )}
                          <span>مزامنة كافة المكتبات تلقائياً</span>
                        </button>
                      </div>
                    </div>

                    {/* Filter Search Input */}
                    {currentLibraries.length > 3 && (
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={libraryQuery}
                          onChange={e => setLibraryQuery(e.target.value)}
                          placeholder="البحث في المكتبات المربوطة بالأسم أو المعرّف..."
                          className="w-full text-xs pl-3.5 pr-10 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    )}

                    {/* List of Configured Libraries */}
                    <div className="space-y-2.5">
                      {filteredLibraries.length === 0 ? (
                        <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center space-y-2 bg-slate-50/50">
                          <FileVideo className="w-8 h-8 text-slate-400 mx-auto" />
                          <p className="text-xs text-slate-600 font-semibold">لا توجد مكتبات مطابقة لخياراتك</p>
                          <p className="text-[11px] text-slate-400">
                            انقر على "مزامنة كافة المكتبات تلقائياً" أو أدخل معرف المكتبة يدوياً بالأسفل.
                          </p>
                        </div>
                      ) : (
                        filteredLibraries.map(lib => (
                          <div
                            key={lib.id}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl transition-all border gap-3 ${
                              lib.isDefault
                                ? "border-amber-300 bg-gradient-to-r from-amber-50/70 via-amber-50/30 to-white shadow-2xs"
                                : "border-slate-200/80 bg-white hover:bg-slate-50/50"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`p-3 rounded-2xl shrink-0 ${
                                lib.isDefault ? "bg-amber-100 text-amber-800 border border-amber-200" : "bg-slate-100 text-slate-600"
                              }`}>
                                <FileVideo className="w-5 h-5" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-sm text-slate-900">{lib.name}</span>
                                  <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                                    ID: {lib.id}
                                  </span>
                                  {lib.isDefault && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                                      <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                                      <span>المكتبة الرئيسية الافتراضية</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                              {!lib.isDefault && (
                                <button
                                  type="button"
                                  onClick={() => handleSetDefaultLibrary(lib.id)}
                                  className="px-3 py-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-xl border border-amber-200 transition-colors flex items-center gap-1.5 active:scale-95"
                                >
                                  <Star className="w-3.5 h-3.5 text-amber-600" />
                                  <span>تعيين كافتراضي</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveLibrary(lib.id)}
                                className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                                title="حذف المكتبة"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Add New Library Form Box */}
                    <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Plus className="w-4 h-4 text-indigo-600" />
                          <span>إضافة مكتبة جديدة يدوياً</span>
                        </span>
                        <button
                          type="button"
                          onClick={handleAutoFetchName}
                          disabled={autoFetchingName}
                          className="px-3 py-1 bg-white hover:bg-indigo-50 text-indigo-700 text-xs font-bold rounded-xl border border-indigo-200 shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          {autoFetchingName ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
                          <span>جلب الاسم من Bunny API</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-4">
                          <input
                            type="text"
                            value={newLibId}
                            onChange={e => setNewLibId(e.target.value)}
                            placeholder="معرف المكتبة (Library ID) - مثال: 104291"
                            className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                          />
                        </div>
                        <div className="md:col-span-6">
                          <input
                            type="text"
                            value={newLibName}
                            onChange={e => setNewLibName(e.target.value)}
                            placeholder="اسم المكتبة - مثال: مكتبة كورس البرمجة"
                            className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <button
                            type="button"
                            onClick={handleAddLibrary}
                            disabled={!newLibId.trim()}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-2xs flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-50"
                          >
                            <Plus className="w-4 h-4" />
                            <span>إضافة</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: SECURITY, DRM & EXPIRATION */}
                {activeTab === "security" && (
                  <div className="space-y-6">
                    <div className="pb-3 border-b border-slate-100">
                      <h3 className="font-bold text-sm text-slate-900">نظام حماية وتشفير البث Dynamic DRM</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        تحديد مستوى التشفير وتوقيع بروتوكول HMAC لمنع تنزيل الفيديوهات أو مشاركة الروابط.
                      </p>
                    </div>

                    {/* DRM Mode Selector Cards */}
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-800 mb-2">
                        نموذج تشفير البث المعتمد (DRM Standard Mode)
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {[
                          {
                            key: "DYNAMIC_HMAC",
                            title: "Dynamic HMAC Token Auth",
                            badge: "موصى به لـ Bunny ⚡",
                            desc: "توقيع مؤقت لروابط التشغيل باستخدام Token Auth Key مع رابط فريد لكل طالب حسب الجلسة.",
                            icon: "🔒"
                          },
                          {
                            key: "HARDWARE_DRM",
                            title: "Hardware Level DRM",
                            badge: "Widevine / FairPlay",
                            desc: "تشفير برمجيات العتاد للأجهزة مع التحكم بمفاتيح الميديا المعقدة.",
                            icon: "🛡️"
                          },
                          {
                            key: "AES_128",
                            title: "AES-128 Key Exchange",
                            badge: "تشفير معياري",
                            desc: "تشفير الحزم HLS باستخدام مفتاح خادم متناظر مع حماية الترويسة.",
                            icon: "🔑"
                          },
                          {
                            key: "NONE",
                            title: "Public Direct Streaming",
                            badge: "بدون تشفير",
                            desc: "بث مباشر مفتوح بدون توقيع أو تقييد الروابط.",
                            icon: "🌐"
                          }
                        ].map(mode => {
                          const isSelected = (currentConfig.drmMode || "DYNAMIC_HMAC") === mode.key;
                          return (
                            <div
                              key={mode.key}
                              onClick={() => handleUpdate(currentConfig.providerKey, { drmMode: mode.key })}
                              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                                isSelected
                                  ? "bg-indigo-50/80 border-indigo-500 shadow-xs ring-1 ring-indigo-500/20"
                                  : "bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                  <span className="text-lg">{mode.icon}</span>
                                  <span className="font-bold text-xs text-slate-900">{mode.title}</span>
                                </div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                                  {mode.badge}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">{mode.desc}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* TTL Expiration Configuration */}
                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-800">
                          مدة صلاحية رابط الفيديو الموقّع (TTL Link Expiration)
                        </label>
                        <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                          {currentConfig.defaultTtlSeconds || 3600} ثانية
                        </span>
                      </div>

                      {/* Quick Preset Buttons */}
                      <div className="flex flex-wrap gap-2">
                        {[
                          { label: "15 دقيقة", sec: 900 },
                          { label: "1 ساعة (افتراضي)", sec: 3600 },
                          { label: "6 ساعات", sec: 21600 },
                          { label: "24 ساعة", sec: 86400 },
                        ].map(preset => (
                          <button
                            key={preset.sec}
                            type="button"
                            onClick={() => handleUpdate(currentConfig.providerKey, { defaultTtlSeconds: preset.sec })}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                              currentConfig.defaultTtlSeconds === preset.sec
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="number"
                        value={currentConfig.defaultTtlSeconds}
                        onChange={e => handleUpdate(currentConfig.providerKey, { defaultTtlSeconds: parseInt(e.target.value) || 3600 })}
                        className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      <p className="text-[11px] text-slate-500">
                        المدة الزمنية التي يظل فيها رابط التوكيل شغالاً بعد توليده لفتح الفيديو في المشغل الموحد.
                      </p>
                    </div>
                  </div>
                )}

                {/* TAB 4: CONNECTION DIAGNOSTIC & API TEST */}
                {activeTab === "diagnostic" && (
                  <div className="space-y-6">
                    <div className="pb-3 border-b border-slate-100">
                      <h3 className="font-bold text-sm text-slate-900">أداة تشخيص الاتصال والاستجابة</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        فحص استجابة سيرفر البث ومفاتيح التوثيق الخاصة بـ {currentConfig.displayName}.
                      </p>
                    </div>

                    <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-4 shadow-md">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                        <div className="flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-indigo-400" />
                          <span className="font-bold text-xs">حالة الاتصال والـ Ping</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleTestApiConnection}
                          disabled={testingConn}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                        >
                          {testingConn ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Wifi className="w-3.5 h-3.5" />}
                          <span>بدء فحص الاتصال الآن</span>
                        </button>
                      </div>

                      {connResult ? (
                        <div className={`p-4 rounded-xl text-xs space-y-2 border ${
                          connResult.connected
                            ? "bg-emerald-950/60 border-emerald-800 text-emerald-200"
                            : "bg-rose-950/60 border-rose-800 text-rose-200"
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 font-bold">
                              {connResult.connected ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-rose-400" />}
                              <span>{connResult.connected ? "الاتصال ناجح ومستقر 100%" : "فشل فحص الاتصال"}</span>
                            </div>
                            {connResult.latencyMs && (
                              <span className="font-mono text-[11px] bg-white/10 px-2 py-0.5 rounded">
                                {connResult.latencyMs} ms
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] leading-relaxed text-slate-300 font-mono">
                            {connResult.message}
                          </p>
                        </div>
                      ) : (
                        <div className="p-6 text-center text-slate-400 text-xs border border-slate-800 rounded-xl font-mono">
                          انقر على "بدء فحص الاتصال الآن" لاختبار الاستجابة والتوثيق عبر API
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-slate-500 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
              يرجى اختيار مزود بث من القائمة الجانبية لمراجعة وتعديل الإعدادات.
            </div>
          )}
        </div>
      </div>

      {/* Floating Sticky Save Bar when changes are unsaved */}
      {isDirty && currentConfig && (
        <div className="fixed bottom-6 left-6 right-6 lg:left-12 lg:right-12 z-50 animate-slideUp">
          <div className="max-w-4xl mx-auto bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-slate-700 flex items-center justify-between gap-4 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-amber-400 animate-ping" />
              <span className="text-xs font-bold">
                لديك تغييرات غير محفوظة في إعدادات ({currentConfig.displayName})!
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={loadData}
                className="px-3.5 py-2 text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
              >
                تراجع
              </button>
              <button
                onClick={() => handleSave(currentConfig.providerKey)}
                disabled={savingKey === currentConfig.providerKey}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
              >
                {savingKey === currentConfig.providerKey ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>حفظ التغييرات الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal Guide for Bunny Stream */}
      <Portal>
        {showBunnyGuide && (
          <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 dir-rtl">
            <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 animate-scaleUp">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-indigo-50 rounded-2xl text-indigo-600">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900">دليل ربط واستخراج مفاتيح Bunny.net</h3>
                    <p className="text-xs text-slate-500">خطوات بسيطة لربط فيديوهاتك وتفعيل الحماية</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowBunnyGuide(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">1️⃣ الخطوة الأولى: إنشاء Video Library في Bunny</span>
                  <p className="text-slate-600">
                    انتقل إلى حسابك في Bunny.net ➔ اختر <strong>Stream</strong> ➔ أنشئ مكتبة فيديو جديدة واحفظ الـ <strong>Library ID</strong>.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">2️⃣ الخطوة الثانية: استخراج Account API Key</span>
                  <p className="text-slate-600">
                    من القائمة الجانبية لحسابك اختر <strong>Account Settings</strong> ➔ انسخ <strong>API Key</strong> وضعها في تبويب مفاتيح الربط بالمنصة.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">3️⃣ الخطوة الثالثة: استخراج Token Authentication Key</span>
                  <p className="text-slate-600">
                    داخل مكتبة الفيديو في Bunny ➔ اختر <strong>Security</strong> ➔ فعّل <strong>Token Authentication</strong> ➔ انسخ الـ Key وضعه في خانة <strong>Signing Secret</strong>.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setShowBunnyGuide(false)}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-2xl shadow-xs"
                >
                  فهمت ذلك، إغلاق
                </button>
              </div>
            </div>
          </div>
        )}
      </Portal>

    </div>
  );
};

export default VaasManagementView;
