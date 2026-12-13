import React, { useState, useEffect, useCallback } from "react";
import {
  Layers,
  Plus,
  Play,
  Pause,
  Trash2,
  RefreshCw,
  ChevronRight,
  X,
} from "lucide-react";
import { CampaignRecord, CampaignObjective, CampaignStatus, PlatformType } from "../types";
import { apiClient } from "../services/apiClient";

interface CampaignManagementViewProps {
  onNavigateTo: (view: string, payload?: any) => void;
  onNotify: (msg: string) => void;
}

export const CampaignManagementView: React.FC<CampaignManagementViewProps> = ({
  onNavigateTo,
  onNotify,
}) => {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const demoCampaignCount = campaigns.filter((c) => c.record_source === "demo_seed").length;
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("all");
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // New Campaign Form State
  const [newCampName, setNewCampName] = useState("");
  const [newObjective, setNewObjective] = useState<CampaignObjective>("affiliate_sales");
  const [newBudget, setNewBudget] = useState("2000");
  const [newTargetRevenue, setNewTargetRevenue] = useState("40000");
  const [newPlatforms, setNewPlatforms] = useState<PlatformType[]>(["tiktok", "youtube"]);

  const loadCampaigns = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.v2.campaigns.list();
      setCampaigns(res.campaigns || []);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถโหลดรายการแคมเปญได้");
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const filteredCampaigns = campaigns.filter((c) => {
    if (activeTab === "all") return true;
    return c.status === activeTab;
  });

  const handleCreateCampaign = async () => {
    if (!newCampName.trim()) {
      onNotify("กรุณากรอกชื่อแคมเปญ");
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiClient.v2.campaigns.create({
        name: newCampName.trim(),
        objective: newObjective,
        status: "scheduled",
        target_platforms: newPlatforms,
        budget_thb: Number(newBudget) || 2000,
        target_revenue_thb: Number(newTargetRevenue) || 40000,
      });

      setCampaigns((prev) => [res.campaign, ...prev]);
      setCreateModalOpen(false);
      setNewCampName("");
      onNotify(`สร้างแคมเปญ "${res.campaign.name}" และบันทึกเข้าฐานข้อมูลเรียบร้อยแล้ว`);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถบันทึกแคมเปญใหม่ได้");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (camp: CampaignRecord) => {
    const nextStatus: CampaignStatus = camp.status === "active" ? "paused" : "active";
    try {
      const res = await apiClient.v2.campaigns.update(camp.id, { status: nextStatus });
      setCampaigns((prev) => prev.map((c) => (c.id === camp.id ? res.campaign : c)));
      onNotify(
        nextStatus === "active"
          ? `เปิดใช้งานแคมเปญ "${camp.name}" แล้ว`
          : `หยุดแคมเปญ "${camp.name}" ชั่วคราวแล้ว`
      );
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถอัปเดตสถานะแคมเปญได้");
    }
  };

  const handleDeleteCampaign = async (camp: CampaignRecord) => {
    try {
      await apiClient.v2.campaigns.delete(camp.id);
      setCampaigns((prev) => prev.filter((c) => c.id !== camp.id));
      onNotify(`ลบแคมเปญ "${camp.name}" เรียบร้อยแล้ว`);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถลบแคมเปญได้");
    }
  };

  const togglePlatform = (p: PlatformType) => {
    setNewPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-[#11121A] border border-zinc-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <Layers className="w-3.5 h-3.5" />
            <span>CAMPAIGN LIFECYCLE & PERFORMANCE TRACKING</span>
          </div>
          <h1 className="text-2xl font-black text-white">
            การจัดการแคมเปญการตลาด (Campaign Management)
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            สร้าง ติดตามผล และเปรียบเทียบผลตอบแทน (ROI) ของแต่ละแคมเปญที่เชื่อมต่อกับสินค้า Affiliate
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadCampaigns}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoading ? "animate-spin" : ""}`} />
            <span>รีเฟรช</span>
          </button>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>สร้างแคมเปญใหม่</span>
          </button>
        </div>
      </div>

      {demoCampaignCount > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
          มี {demoCampaignCount} แคมเปญข้อมูลตัวอย่าง ตัวเลขคอมมิชชัน ROI และสถิติของรายการเหล่านี้ไม่ใช่ผลประกอบการจริง
        </div>
      )}

      {/* Campaign Status Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-3 text-xs">
        {[
          { id: "all", label: `ทั้งหมด (${campaigns.length})` },
          { id: "active", label: `กำลังรันอยู่ (${campaigns.filter((c) => c.status === "active").length})` },
          { id: "scheduled", label: `ตั้งเวลาไว้ (${campaigns.filter((c) => c.status === "scheduled").length})` },
          { id: "paused", label: `หยุดชั่วคราว (${campaigns.filter((c) => c.status === "paused").length})` },
          { id: "completed", label: `เสร็จสิ้น (${campaigns.filter((c) => c.status === "completed").length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? "bg-cyan-400 text-black font-bold"
                : "text-zinc-400 hover:text-white bg-zinc-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Campaign Cards List */}
      <div className="space-y-4">
        {isLoading && campaigns.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400 bg-[#11121A] border border-zinc-800 rounded-2xl">
            กำลังโหลดรายการแคมเปญจากฐานข้อมูล...
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400 bg-[#11121A] border border-zinc-800 rounded-2xl">
            ไม่พบแคมเปญในหมวดหมู่นี้
          </div>
        ) : (
          filteredCampaigns.map((camp) => (
            <div
              key={camp.id}
              className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 hover:border-zinc-700 transition-all shadow-md space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold border ${
                        camp.status === "active"
                          ? "bg-emerald-950 text-emerald-300 border-emerald-500/30"
                          : camp.status === "scheduled"
                          ? "bg-cyan-950 text-cyan-300 border-cyan-500/30"
                          : camp.status === "paused"
                          ? "bg-amber-950 text-amber-300 border-amber-500/30"
                          : "bg-zinc-900 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {camp.status}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">
                      {camp.start_date} ถึง {camp.end_date}
                    </span>
                  </div>
                  <div className="flex items-center gap-2"><h3 className="text-base font-bold text-white">{camp.name}</h3>{camp.record_source === "demo_seed" && <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 text-[10px] font-bold">ข้อมูลตัวอย่าง</span>}</div>
                </div>

                {/* ROI & Commission Metric */}
                {camp.record_source === "demo_seed" ? <div className="text-right text-xs text-amber-300">ข้อมูลตัวอย่าง — ไม่ใช่ผลจริง</div> : <div className="flex items-center gap-6 text-right">
                  <div>
                    <div className="text-[11px] text-zinc-400">คอมมิชชันที่ทำได้</div>
                    <div className="text-lg font-black text-emerald-400 font-mono">
                      ฿{camp.actual_commission_thb.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400">ผลตอบแทน ROI</div>
                    <div className="text-lg font-black text-cyan-400 font-mono">
                      +{camp.roi_percent}%
                    </div>
                  </div>
                </div>}
              </div>

              {/* Performance Stats Bar */}
              {camp.record_source === "demo_seed" ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">สถิติ Impressions, Clicks, Orders และเป้าหมายรายได้เป็นข้อมูลจำลอง ไม่ใช่ผลการดำเนินงานที่ตรวจสอบได้</div>
              ) : <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800/80 text-xs font-mono">
                <div>
                  <span className="text-zinc-500">Impressions:</span>
                  <p className="text-white font-bold">{camp.total_impressions.toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-zinc-500">Clicks:</span>
                  <p className="text-cyan-300 font-bold">{camp.total_clicks.toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-zinc-500">Orders:</span>
                  <p className="text-purple-300 font-bold">{camp.total_conversions.toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-zinc-500">เป้าหมายรายได้:</span>
                  <p className="text-yellow-400 font-bold">฿{camp.target_revenue_thb.toLocaleString()}</p>
                </div>
              </div>}

              {/* Bottom Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800 text-xs">
                <div className="flex items-center gap-1.5 uppercase font-mono text-[11px] text-zinc-400">
                  <span>ช่องทางเป้าหมาย:</span>
                  <span className="text-white font-semibold">{camp.target_platforms.join(", ")}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {camp.status !== "completed" && (
                    <button
                      onClick={() => handleToggleStatus(camp)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {camp.status === "active" ? (
                        <>
                          <Pause className="w-3.5 h-3.5 text-amber-400" />
                          <span>พักแคมเปญ</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 text-emerald-400" />
                          <span>เปิดใช้งาน</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteCampaign(camp)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/60 border border-zinc-700 hover:border-red-500/50 text-zinc-400 hover:text-red-300 transition-colors cursor-pointer"
                    title="ลบแคมเปญ"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onNavigateTo("product_catalog")}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white font-semibold transition-colors cursor-pointer"
                  >
                    ผูกสินค้าเพิ่ม
                  </button>
                  <button
                    onClick={() => onNavigateTo("analytics")}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-black font-bold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>วิเคราะห์ผลแคมเปญ</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Campaign Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12131C] border border-cyan-500/30 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-base font-bold text-white">สร้างแคมเปญ Affiliate ใหม่</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-zinc-500 hover:text-white p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-zinc-300 font-medium">ชื่อแคมเปญ:</label>
                <input
                  type="text"
                  value={newCampName}
                  onChange={(e) => setNewCampName(e.target.value)}
                  placeholder="e.g. 11.11 เครื่องครัวทองเหลืองโปรส่งฟรี..."
                  className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-zinc-300 font-medium">เป้าหมายแคมเปญ (Objective):</label>
                <select
                  value={newObjective}
                  onChange={(e) => setNewObjective(e.target.value as CampaignObjective)}
                  className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                >
                  <option value="affiliate_sales">สร้างยอดขาย Affiliate (Direct Sales)</option>
                  <option value="brand_awareness">สร้างการรับรู้แบรนด์และยอดวิว (Awareness)</option>
                  <option value="flash_sale">ดันยอดสินค้าลดราคา Flash Sale</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-zinc-300 font-medium">งบประมาณโปรโมต (THB):</label>
                  <input
                    type="number"
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-zinc-300 font-medium">เป้าหมายยอดขาย (THB):</label>
                  <input
                    type="number"
                    value={newTargetRevenue}
                    onChange={(e) => setNewTargetRevenue(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="text-zinc-300 font-medium">แพลตฟอร์มเผยแพร่:</label>
                <div className="flex flex-wrap gap-2">
                  {(["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePlatform(p)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase font-bold border transition-colors cursor-pointer ${
                        newPlatforms.includes(p)
                          ? "bg-cyan-400 text-black border-cyan-400"
                          : "bg-zinc-900 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-800">
              <button
                onClick={() => setCreateModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleCreateCampaign}
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-black text-xs font-bold shadow-md shadow-cyan-500/20 cursor-pointer"
              >
                {isSaving ? "กำลังบันทึก..." : "บันทึกแคมเปญ"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
