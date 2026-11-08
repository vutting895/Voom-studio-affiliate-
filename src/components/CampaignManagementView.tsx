import React, { useState } from "react";
import {
  Layers,
  Plus,
  TrendingUp,
  DollarSign,
  Calendar,
  CheckCircle2,
  Clock,
  Play,
  Pause,
  ArrowUpRight,
  Filter,
  ShoppingBag,
  ExternalLink,
  ChevronRight,
  X,
} from "lucide-react";
import { CampaignRecord, CampaignObjective, PlatformType } from "../types";

interface CampaignManagementViewProps {
  onNavigateTo: (view: string, payload?: any) => void;
  onNotify: (msg: string) => void;
}

const INITIAL_CAMPAIGNS: CampaignRecord[] = [
  {
    id: "camp_1111",
    name: "เทศกาล 11.11 ปักตะกร้าเครื่องครัวทองเหลือง & โฮมคาเฟ่",
    objective: "affiliate_sales",
    status: "active",
    start_date: "2026-11-01",
    end_date: "2026-11-12",
    target_platforms: ["tiktok", "youtube", "instagram"],
    linked_product_ids: ["prod_shopee_brass_pot"],
    budget_thb: 2500,
    target_revenue_thb: 50000,
    actual_commission_thb: 14250,
    total_impressions: 142000,
    total_clicks: 9800,
    total_conversions: 420,
    roi_percent: 470,
    created_at: "2026-10-31T10:00:00Z",
    updated_at: "2026-11-07T12:00:00Z",
  },
  {
    id: "camp_ergo_wfh",
    name: "เก้าอี้สุขภาพ WFH โปรสิ้นปี ลดปวดหลังชาวออฟฟิศ",
    objective: "affiliate_sales",
    status: "active",
    start_date: "2026-11-03",
    end_date: "2026-11-20",
    target_platforms: ["tiktok", "facebook"],
    linked_product_ids: ["prod_lazada_ergo_chair"],
    budget_thb: 3000,
    target_revenue_thb: 65000,
    actual_commission_thb: 18400,
    total_impressions: 98000,
    total_clicks: 6400,
    total_conversions: 280,
    roi_percent: 513,
    created_at: "2026-11-02T14:30:00Z",
    updated_at: "2026-11-07T11:00:00Z",
  },
  {
    id: "camp_skin_glow",
    name: "เปิดตัวคอลลาเจนเพียว กู้ผิวโทรมหน้ากล้องสำหรับครีเอเตอร์",
    objective: "brand_awareness",
    status: "scheduled",
    start_date: "2026-11-10",
    end_date: "2026-11-25",
    target_platforms: ["tiktok", "instagram"],
    linked_product_ids: ["prod_shopee_collagen_tripeptide"],
    budget_thb: 1500,
    target_revenue_thb: 30000,
    actual_commission_thb: 0,
    total_impressions: 0,
    total_clicks: 0,
    total_conversions: 0,
    roi_percent: 0,
    created_at: "2026-11-06T09:00:00Z",
    updated_at: "2026-11-06T09:00:00Z",
  },
  {
    id: "camp_wireless_mic",
    name: "ไมค์ไวเลส AI เสียงคมชัด ตัดเสียงลม สำหรับไลฟ์สด",
    objective: "flash_sale",
    status: "completed",
    start_date: "2026-10-20",
    end_date: "2026-10-31",
    target_platforms: ["tiktok", "youtube"],
    linked_product_ids: ["prod_tiktok_wireless_mic"],
    budget_thb: 2000,
    target_revenue_thb: 40000,
    actual_commission_thb: 11200,
    total_impressions: 88400,
    total_clicks: 5200,
    total_conversions: 215,
    roi_percent: 460,
    created_at: "2026-10-18T08:00:00Z",
    updated_at: "2026-10-31T23:59:00Z",
  },
];

export const CampaignManagementView: React.FC<CampaignManagementViewProps> = ({
  onNavigateTo,
  onNotify,
}) => {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(INITIAL_CAMPAIGNS);
  const [activeTab, setActiveTab] = useState<string>("all");
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // New Campaign Form State
  const [newCampName, setNewCampName] = useState("");
  const [newObjective, setNewObjective] = useState<CampaignObjective>("affiliate_sales");
  const [newBudget, setNewBudget] = useState("2000");
  const [newTargetRevenue, setNewTargetRevenue] = useState("40000");
  const [newPlatforms, setNewPlatforms] = useState<PlatformType[]>(["tiktok", "youtube"]);

  const filteredCampaigns = campaigns.filter((c) => {
    if (activeTab === "all") return true;
    return c.status === activeTab;
  });

  const handleCreateCampaign = () => {
    if (!newCampName.trim()) {
      onNotify("กรุณากรอกชื่อแคมเปญ");
      return;
    }

    const created: CampaignRecord = {
      id: `camp_${Date.now()}`,
      name: newCampName.trim(),
      objective: newObjective,
      status: "scheduled",
      start_date: new Date().toISOString().split("T")[0],
      end_date: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
      target_platforms: newPlatforms,
      linked_product_ids: [],
      budget_thb: Number(newBudget) || 2000,
      target_revenue_thb: Number(newTargetRevenue) || 40000,
      actual_commission_thb: 0,
      total_impressions: 0,
      total_clicks: 0,
      total_conversions: 0,
      roi_percent: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    setCampaigns([created, ...campaigns]);
    setCreateModalOpen(false);
    setNewCampName("");
    onNotify(`สร้างแคมเปญ "${created.name}" เรียบร้อยแล้ว`);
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

        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>สร้างแคมเปญใหม่</span>
        </button>
      </div>

      {/* Campaign Status Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-3 text-xs">
        {[
          { id: "all", label: `ทั้งหมด (${campaigns.length})` },
          { id: "active", label: `กำลังรันอยู่ (${campaigns.filter((c) => c.status === "active").length})` },
          { id: "scheduled", label: `ตั้งเวลาไว้ (${campaigns.filter((c) => c.status === "scheduled").length})` },
          { id: "completed", label: `เสร็จสิ้น (${campaigns.filter((c) => c.status === "completed").length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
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
        {filteredCampaigns.map((camp) => (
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
                        : "bg-zinc-900 text-zinc-400 border-zinc-700"
                    }`}
                  >
                    {camp.status}
                  </span>
                  <span className="text-xs text-zinc-400 font-mono">
                    {camp.start_date} ถึง {camp.end_date}
                  </span>
                </div>
                <h3 className="text-base font-bold text-white">{camp.name}</h3>
              </div>

              {/* ROI & Commission Metric */}
              <div className="flex items-center gap-6 text-right">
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
              </div>
            </div>

            {/* Performance Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800/80 text-xs font-mono">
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
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800 text-xs">
              <div className="flex items-center gap-1.5 uppercase font-mono text-[11px] text-zinc-400">
                <span>ช่องทางเป้าหมาย:</span>
                <span className="text-white font-semibold">{camp.target_platforms.join(", ")}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onNavigateTo("products")}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white font-semibold transition-colors"
                >
                  ผูกสินค้าเพิ่ม
                </button>
                <button
                  onClick={() => onNavigateTo("analytics")}
                  className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-black font-bold transition-colors flex items-center gap-1"
                >
                  <span>วิเคราะห์ผลแคมเปญ</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Campaign Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12131C] border border-cyan-500/30 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-base font-bold text-white">สร้างแคมเปญ Affiliate ใหม่</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-zinc-500 hover:text-white p-1">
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
                  onChange={(e) => setNewObjective(e.target.value as any)}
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase font-bold border transition-colors ${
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
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleCreateCampaign}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold shadow-md shadow-cyan-500/20"
              >
                บันทึกแคมเปญ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
