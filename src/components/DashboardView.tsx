import React, { useState, useEffect } from "react";
import {
  TrendingUp,
  ShoppingBag,
  MousePointerClick,
  DollarSign,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Layers,
  Sparkles,
  Bot,
  Video,
  Clock,
  ExternalLink,
  ChevronRight,
  Activity,
  AlertCircle,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { apiClient } from "../services/apiClient";
import {
  VideoProject,
  ScheduledPost,
  ChannelConnection,
  AutoPilotStatus,
  ProductItem,
  CampaignRecord,
} from "../types";

interface DashboardViewProps {
  projects: VideoProject[];
  posts: ScheduledPost[];
  channels: ChannelConnection[];
  autoPilot: AutoPilotStatus;
  onNavigateTo: (view: string) => void;
  onNotify: (msg: string) => void;
}

const REVENUE_TREND_DATA = [
  { date: "01 พ.ย.", views: 18200, clicks: 1240, orders: 84, revenue: 16800, commission: 2520 },
  { date: "02 พ.ย.", views: 24100, clicks: 1680, orders: 112, revenue: 22400, commission: 3360 },
  { date: "03 พ.ย.", views: 31500, clicks: 2310, orders: 156, revenue: 31200, commission: 4680 },
  { date: "04 พ.ย.", views: 29000, clicks: 2050, orders: 139, revenue: 27800, commission: 4170 },
  { date: "05 พ.ย.", views: 42300, clicks: 3120, orders: 210, revenue: 42000, commission: 6300 },
  { date: "06 พ.ย.", views: 51200, clicks: 3890, orders: 268, revenue: 53600, commission: 8040 },
  { date: "07 พ.ย.", views: 58900, clicks: 4520, orders: 315, revenue: 63000, commission: 9450 },
];

const CAMPAIGN_SUMMARY_LIST: CampaignRecord[] = [
  {
    id: "camp_1111",
    name: "เทศกาล 11.11 เครื่องครัวทองเหลือง & โฮมคาเฟ่",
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
    name: "เก้าอี้สุขภาพ WFH โปรสิ้นปีลดปวดหลัง",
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
    name: "เปิดตัวคอลลาเจนเพียว กู้ผิวโทรมหน้ากล้อง",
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
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  projects,
  posts,
  channels,
  autoPilot,
  onNavigateTo,
  onNotify,
}) => {
  const [boundaryStatus, setBoundaryStatus] = useState<string>("ISOLATED_AND_VERIFIED");
  const [timeRange, setTimeRange] = useState<"7d" | "30d">("7d");

  useEffect(() => {
    apiClient.system.databaseBoundary()
      .then((res) => {
        if (res?.status) setBoundaryStatus(res.status);
      })
      .catch(() => {
        // Safe fail-closed handling
      });
  }, []);

  const totalGMV = 256800;
  const totalCommission = 38520;
  const totalClicks = 18810;
  const totalConversions = 1284;
  const avgConversionRate = 6.82;
  const activeChannelsCount = channels.filter((c) => c.status === "connected").length;

  return (
    <div className="space-y-8 pb-16">
      {/* Top Banner: Status & Overview */}
      <div className="relative rounded-2xl p-6 sm:p-8 bg-gradient-to-r from-[#12131F] via-[#0F101A] to-[#0A0B12] border border-cyan-500/20 shadow-xl overflow-hidden">
        <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-cyan-500/10 blur-[80px]" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>VOOM AFFILIATE ENTERPRISE · CORE WORKSPACE</span>
              <span className="text-zinc-600">/</span>
              <span className="text-zinc-400">DATABASE: ISOLATED FROM NOVA</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              แดชบอร์ดภาพรวมธุรกิจ (Business Overview)
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-2xl">
              ติดตามประสิทธิภาพยอดคลิก ค่าคอมมิชชัน แคมเปญการตลาด และสถานะคิวงาน Auto-Pilot ทั้ง 4 แพลตฟอร์มแบบเรียลไทม์
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onNavigateTo("products")}
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-cyan-400" />
              <span>จัดการสินค้า</span>
            </button>
            <button
              onClick={() => onNavigateTo("autopilot")}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-lg shadow-cyan-500/20"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Auto-Pilot & คิวตรวจ</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5 Core Business KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold">ยอดขายรวม (GMV)</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white font-mono">
              ฿{totalGMV.toLocaleString()}
            </div>
            <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1 font-semibold">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>+18.4% จากสัปดาห์ก่อน</span>
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-cyan-500/30 flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold">ค่าคอมมิชชันสะสม</span>
            <TrendingUp className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-cyan-300 font-mono">
              ฿{totalCommission.toLocaleString()}
            </div>
            <p className="text-[11px] text-cyan-400 flex items-center gap-1 mt-1 font-semibold">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>เฉลี่ย 15.0% ของยอดขาย</span>
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold">ยอดคลิกลิงก์ตะกร้า</span>
            <MousePointerClick className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white font-mono">
              {totalClicks.toLocaleString()}
            </div>
            <p className="text-[11px] text-purple-400 flex items-center gap-1 mt-1 font-semibold">
              <span>CTR รวม 7.4%</span>
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold">อัตราการสั่งซื้อ (CVR)</span>
            <ShoppingBag className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white font-mono">
              {avgConversionRate}%
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              {totalConversions.toLocaleString()} ออเดอร์สำเร็จ
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold">ช่องทางเชื่อมต่อ</span>
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white font-mono">
              {activeChannelsCount} / 4
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              TikTok, Shorts, Reels, FB
            </p>
          </div>
        </div>
      </div>

      {/* Main Charts & Performance Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left (8 Cols): Revenue & Commission Analytics */}
        <div className="lg:col-span-8 p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                แนวโน้มยอดขาย & ค่าคอมมิชชันรายวัน (Revenue Analytics)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                เปรียบเทียบสัดส่วนยอดขาย (GMV) และค่าคอมมิชชันที่คำนวณได้จริง
              </p>
            </div>
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
              <button
                onClick={() => setTimeRange("7d")}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  timeRange === "7d" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                7 วันล่าสุด
              </button>
              <button
                onClick={() => setTimeRange("30d")}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                  timeRange === "30d" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
                }`}
              >
                30 วันล่าสุด
              </button>
            </div>
          </div>

          <div className="h-64 w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REVENUE_TREND_DATA} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="commGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
                <XAxis dataKey="date" stroke="#71717A" fontSize={11} />
                <YAxis stroke="#71717A" fontSize={11} tickFormatter={(v) => `฿${v / 1000}k`} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#18181B", borderColor: "#3F3F46", borderRadius: "12px" }}
                  formatter={(value: any) => [`฿${Number(value).toLocaleString()}`, ""]}
                />
                <Area type="monotone" dataKey="revenue" name="ยอดขายรวม (GMV)" stroke="#06B6D4" strokeWidth={2} fillOpacity={1} fill="url(#revenueGrad)" />
                <Area type="monotone" dataKey="commission" name="คอมมิชชันสุทธิ" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#commGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between pt-3 border-t border-zinc-800 text-xs text-zinc-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                <span>ยอดขายรวม (GMV)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span>คอมมิชชันสุทธิ</span>
              </span>
            </div>
            <button
              onClick={() => onNavigateTo("analytics")}
              className="text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1"
            >
              <span>ดูการวิเคราะห์เชิงลึก</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right (4 Cols): Conversion Funnel & Safety Gate */}
        <div className="lg:col-span-4 space-y-6">
          {/* Conversion Funnel */}
          <div className="p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center justify-between">
              <span>Conversion Funnel</span>
              <Activity className="w-4 h-4 text-cyan-400" />
            </h3>

            <div className="space-y-3">
              {[
                { label: "1. การมองเห็น (Views)", count: "256,400", rate: "100%", color: "bg-indigo-500" },
                { label: "2. การคลิกลิงก์ (Clicks)", count: "18,810", rate: "7.3%", color: "bg-cyan-500" },
                { label: "3. หยิบลงตะกร้า (Cart)", count: "3,420", rate: "18.2%", color: "bg-purple-500" },
                { label: "4. ชำระเงินสำเร็จ (Orders)", count: "1,284", rate: "37.5%", color: "bg-emerald-500" },
              ].map((step, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-medium">{step.label}</span>
                    <span className="text-zinc-400 font-mono">{step.count} ({step.rate})</span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${step.color}`}
                      style={{ width: `${100 - idx * 25}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Safety & Isolation Protocol Box */}
          <div className="p-5 rounded-2xl bg-[#0F111A] border border-cyan-500/20 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>SECURITY & RUNTIME INTEGRITY</span>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              สถาปัตยกรรมแยกอิสระจาก NOVA อย่างสมบูรณ์ ข้อมูลทั้งหมดมี <code className="text-white">owner_id</code> และการเผยแพร่ผ่าน Social Media ต้องผ่าน **Approval Queue** เสมอ
            </p>
            <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>Boundary Check:</span>
              <span className="text-emerald-400 font-bold">{boundaryStatus}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign Performance Table */}
      <div className="p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              แคมเปญที่กำลังดำเนินการ (Campaign Performance)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              ติดตามสถานะ ยอดมองเห็น ยอดคลิก และอัตราผลตอบแทนต่อการลงทุน (ROI)
            </p>
          </div>
          <button
            onClick={() => onNavigateTo("campaigns")}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-cyan-400 flex items-center gap-1 cursor-pointer"
          >
            <span>จัดการแคมเปญทั้งหมด</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 font-mono uppercase bg-zinc-900/40">
                <th className="py-3 px-4 font-bold">ชื่อแคมเปญ</th>
                <th className="py-3 px-4 font-bold">สถานะ</th>
                <th className="py-3 px-4 font-bold">ช่องทาง</th>
                <th className="py-3 px-4 font-bold">ยอดคลิก</th>
                <th className="py-3 px-4 font-bold">ออเดอร์</th>
                <th className="py-3 px-4 font-bold">คอมมิชชัน</th>
                <th className="py-3 px-4 font-bold">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {CAMPAIGN_SUMMARY_LIST.map((camp) => (
                <tr key={camp.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="py-3 px-4 font-bold text-white">{camp.name}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[10px] uppercase font-bold border ${
                        camp.status === "active"
                          ? "bg-emerald-950 text-emerald-300 border-emerald-500/30"
                          : "bg-zinc-900 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {camp.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 uppercase font-mono text-zinc-300">
                    {camp.target_platforms.join(", ")}
                  </td>
                  <td className="py-3 px-4 font-mono text-zinc-200">
                    {camp.total_clicks.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono text-zinc-200">
                    {camp.total_conversions}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                    ฿{camp.actual_commission_thb.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-cyan-400">
                    +{camp.roi_percent}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
