import React, { useState, useEffect } from "react";
import { BookOpen, Video, ShieldAlert, Award, FolderGit2, UserCheck, Activity, Layers, Star } from "lucide-react";
import { CurriculumManagementView } from "./curriculum/CurriculumManagementView.js";
import { VaasManagementView } from "./vaas/VaasManagementView.js";
import { SessionsControlView } from "./sessions/SessionsControlView.js";
import { MediaAssetsView } from "./assets/MediaAssetsView.js";
import { EntitlementsView } from "./entitlements/EntitlementsView.js";
import { CourseReviewsManagementView } from "./reviews/CourseReviewsManagementView.js";
import { fetchApi } from "@client/services/api";

export type LmsSubDomainTab = "curriculum" | "reviews" | "vaas" | "sessions" | "assets" | "entitlements";

export const LmsAdminContainer: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LmsSubDomainTab>("curriculum");
  const [analytics, setAnalytics] = useState<{
    activeCourses: number;
    totalStudentsEnrolled: number;
    activeSessions: number;
    mediaAssetsCount: number;
    completionRatePercentage: number;
    vaasVideoBandwidthUsageGb: number;
  } | null>(null);

  useEffect(() => {
    // Sync tab with URL search parameter ?tab=...
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as LmsSubDomainTab;
    if (tabParam && ["curriculum", "reviews", "vaas", "sessions", "assets", "entitlements"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const data = await fetchApi("/admin/domain/lms/analytics", { _skipCache: true });
      if (data) {
        setAnalytics(data);
      }
    } catch (e) {
      // Ignore background analytics failure
    }
  };

  const handleTabChange = (tab: LmsSubDomainTab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.pushState({}, "", url.toString());
  };

  const tabsConfig = [
    { id: "curriculum" as const, label: "المناهج والدورات", icon: BookOpen, color: "text-emerald-500", badge: analytics ? `${analytics.activeCourses}` : undefined },
    { id: "reviews" as const, label: "التقييمات والجودة", icon: Star, color: "text-amber-500", badge: "جديد" },
    { id: "entitlements" as const, label: "صلاحيات واستحقاقات الطلاب", icon: UserCheck, color: "text-teal-500", badge: analytics ? `${analytics.totalStudentsEnrolled}` : undefined },
    { id: "assets" as const, label: "مستودع الأصول الرقمية", icon: FolderGit2, color: "text-purple-500", badge: analytics ? `${analytics.mediaAssetsCount}` : undefined },
    { id: "vaas" as const, label: "مزودو البث VaaS 2.0", icon: Video, color: "text-indigo-500", badge: "DRM" },
    { id: "sessions" as const, label: "الجلسات والأمان اللحظي", icon: ShieldAlert, color: "text-rose-500", badge: analytics ? `${analytics.activeSessions}` : undefined },
  ];

  return (
    <div className="space-y-6 dir-rtl" id="lms-admin-container">
      {/* Top Domain Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm relative overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-500 absolute top-0 right-0 left-0" />
        <div className="flex items-center gap-4">
          <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 shadow-sm">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">نظام إدارة المنصة التعليمية LMS Super Admin</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-200/60">
                DDD Modular Standard
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              مكونات معزولة بالكامل تفصل بين البث المرئي VaaS، المحتوى التعلُمي، الجلسات اللحظية، وسجلات الأمان الفائقة.
            </p>
          </div>
        </div>

        {/* Global Stats Counter Bar */}
        {analytics && (
          <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-xs">
            <div className="text-center px-2">
              <p className="text-slate-500 text-[11px]">إجمالي الطلاب</p>
              <p className="font-extrabold text-slate-900 text-sm">{analytics.totalStudentsEnrolled}</p>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div className="text-center px-2">
              <p className="text-slate-500 text-[11px]">استهلاك VaaS</p>
              <p className="font-extrabold text-indigo-600 text-sm">{analytics.vaasVideoBandwidthUsageGb} GB</p>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div className="text-center px-2">
              <p className="text-slate-500 text-[11px]">نسبة الإكمال</p>
              <p className="font-extrabold text-emerald-600 text-sm">{analytics.completionRatePercentage}%</p>
            </div>
          </div>
        )}
      </div>

      {/* Sub-Domain Nav Tabs */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-sm overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {tabsConfig.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`lms-tab-btn-${tab.id}`}
                onClick={() => handleTabChange(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-2.5 ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-white" : tab.color}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600 border border-slate-200"}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Tab Body Render */}
      <div className="mt-4">
        {activeTab === "curriculum" && <CurriculumManagementView />}
        {activeTab === "reviews" && <CourseReviewsManagementView />}
        {activeTab === "vaas" && <VaasManagementView />}
        {activeTab === "sessions" && <SessionsControlView />}
        {activeTab === "assets" && <MediaAssetsView />}
        {activeTab === "entitlements" && <EntitlementsView />}
      </div>
    </div>
  );
};
