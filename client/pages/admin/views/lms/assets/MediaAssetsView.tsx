import React, { useState } from "react";
import { Database, Zap, FolderGit2 } from "lucide-react";
import { PlatformAssetsView } from "./PlatformAssetsView";
import { BunnyStreamAssetsView } from "./BunnyStreamAssetsView";

export interface MediaAssetsViewProps {
  initialTab?: "platform" | "bunny";
  hideTabSwitcher?: boolean;
}

export const MediaAssetsView: React.FC<MediaAssetsViewProps> = ({
  initialTab = "platform",
  hideTabSwitcher = false,
}) => {
  const [activeTab, setActiveTab] = useState<"platform" | "bunny">(initialTab);

  return (
    <div className="space-y-6 dir-rtl">
      {!hideTabSwitcher && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-violet-600 text-white rounded-xl">
              <FolderGit2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm">مستودع الأصول والوسائط الرقمية</h2>
              <p className="text-[11px] text-slate-500">اختر القسم المطلوب للتصفح والإدارة</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <button
              onClick={() => setActiveTab("platform")}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "platform"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Database className="w-4 h-4" />
              <span>أصول المنصة العامة</span>
            </button>

            <button
              onClick={() => setActiveTab("bunny")}
              className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "bunny"
                  ? "bg-slate-900 text-amber-400 shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Zap className="w-4 h-4 text-amber-400" />
              <span>سحابة فيديو Bunny.net</span>
            </button>
          </div>
        </div>
      )}

      {activeTab === "platform" ? <PlatformAssetsView /> : <BunnyStreamAssetsView />}
    </div>
  );
};

export default MediaAssetsView;
