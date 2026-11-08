import React, { useState } from "react";
import {
  TrendingUp,
  MousePointerClick,
  DollarSign,
  ShoppingBag,
  Percent,
  Download,
  Calendar,
  Layers,
  ArrowUpRight,
  Filter,
  BarChart3,
  Clock,
  ExternalLink,
  ChevronRight,
  Sparkles,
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
  LineChart,
  Line,
} from "recharts";

interface AnalyticsComprehensiveViewProps {
  onNotify: (msg: string) => void;
  onNavigateToStudio?: () => void;
}

const HOURLY_CLICK_DATA = [
  { hour: "00:00", clicks: 310, conversions: 18 },
  { hour: "04:00", clicks: 120, conversions: 6 },
  { hour: "08:00", clicks: 1450, conversions: 110 },
  { hour: "12:00", clicks: 2840, conversions: 215 },
  { hour: "16:00", clicks: 2100, conversions: 140 },
  { hour: "18:00", clicks: 3950, conversions: 312 },
  { hour: "20:00", clicks: 4890, conversions: 405 },
  { hour: "22:00", clicks: 3150, conversions: 240 },
];

const PLATFORM_CLICK_SHARE = [
  { platform: "TikTok Shop", clicks: 9840, share: "52.3%", ctr: "8.4%", conversion: 684 },
  { platform: "YouTube Shorts", clicks: 4120, share: "21.9%", ctr: "6.8%", conversion: 280 },
  { platform: "Instagram Reels", clicks: 3250, share: "17.3%", ctr: "5.9%", conversion: 195 },
  { platform: "Facebook Page", clicks: 1600, share: "8.5%", ctr: "4.8%", conversion: 125 },
];

const CAMPAIGN_COMPARISON_DATA = [
  {
    name: "11.11 เครื่องครัวทองเหลือง",
    impressions: "142,000",
    clicks: "9,800",
    ctr: "6.9%",
    orders: 420,
    cvr: "4.28%",
    spend: "฿2,500",
    commission: "฿14,250",
    roi: "+470%",
  },
  {
    name: "เก้าอี้สุขภาพ WFH โปรสิ้นปี",
    impressions: "98,000",
    clicks: "6,400",
    ctr: "6.5%",
    orders: 280,
    cvr: "4.37%",
    spend: "฿3,000",
    commission: "฿18,400",
    roi: "+513%",
  },
  {
    name: "ไมค์ไวเลส AI ไลฟ์สด",
    impressions: "88,400",
    clicks: "5,200",
    ctr: "5.8%",
    orders: 215,
    cvr: "4.13%",
    spend: "฿2,000",
    commission: "฿11,200",
    roi: "+460%",
  },
];

export const AnalyticsComprehensiveView: React.FC<AnalyticsComprehensiveViewProps> = ({
  onNotify,
  onNavigateToStudio,
}) => {
  const [timeRange, setTimeRange] = useState<"7d" | "30d">("7d");
  const [activeMetric, setActiveMetric] = useState<"clicks" | "revenue" | "conversion">("clicks");

  const handleExportCSV = () => {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      "Hour,Clicks,Conversions\n" +
      HOURLY_CLICK_DATA.map((e) => `${e.hour},${e.clicks},${e.conversions}`).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `voom_analytics_report_${timeRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify("ส่งออกรายงานการวิเคราะห์ (CSV) เรียบร้อยแล้ว");
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-[#11121A] border border-zinc-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>CLICK TRACKING, REVENUE ATTRIBUTION & CAMPAIGN ROI</span>
          </div>
          <h1 className="text-2xl font-black text-white">
            ศูนย์วิเคราะห์ยอดคลิกและประสิทธิภาพ (Analytics & ROI)
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            วิเคราะห์พฤติกรรมการคลิกลิงก์ตะกร้า รายได้ต่อแคมเปญ อัตราการกดสั่งซื้อ และความคุ้มค่าของการลงทุน (ROI)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>ส่งออก CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>ยอดคลิกทั้งหมด (Total Clicks)</span>
            <MousePointerClick className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono mt-2">18,810</div>
          <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1 font-semibold">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>+14.2% เทียบกับสัปดาห์ก่อน</span>
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>คอมมิชชันสุทธิ (Net Earnings)</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 font-mono mt-2">฿38,520</div>
          <p className="text-[11px] text-zinc-400 mt-1 font-mono">
            ค่าเฉลี่ย ฿30.00 ต่อออเดอร์
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Conversion Rate รวม</span>
            <Percent className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-400 font-mono mt-2">6.82%</div>
          <p className="text-[11px] text-zinc-400 mt-1">
            สูงกว่าเกณฑ์เฉลี่ยอุตสาหกรรม (3.5%)
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>ROI รวมทุกแคมเปญ</span>
            <TrendingUp className="w-4 h-4 text-yellow-400" />
          </div>
          <div className="text-2xl font-black text-yellow-400 font-mono mt-2">+481%</div>
          <p className="text-[11px] text-emerald-400 mt-1 font-semibold">
            กำไรสุทธิ 4.8 เท่าของงบโปรโมต
          </p>
        </div>
      </div>

      {/* Hourly Click Distribution Chart */}
      <div className="p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              การกระจายยอดคลิกรายชั่วโมง (Hourly Click Distribution)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              ตรวจดูช่วงเวลาที่ผู้ชมกดตะกร้าสินค้ามากที่สุด เพื่อวางแผนตั้งเวลาโพสต์ให้ตรงเป้า
            </p>
          </div>

          <div className="text-xs font-mono text-cyan-400">
            Peak Window: <strong className="text-white">18:00 - 21:30 น.</strong>
          </div>
        </div>

        <div className="h-64 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={HOURLY_CLICK_DATA} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
              <XAxis dataKey="hour" stroke="#71717A" fontSize={11} />
              <YAxis stroke="#71717A" fontSize={11} />
              <Tooltip
                contentStyle={{ backgroundColor: "#18181B", borderColor: "#3F3F46", borderRadius: "12px" }}
              />
              <Bar dataKey="clicks" name="จำนวนคลิก (Clicks)" fill="#06B6D4" radius={[6, 6, 0, 0]} />
              <Bar dataKey="conversions" name="การสั่งซื้อ (Orders)" fill="#10B981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Platform Breakdown & Campaign Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Platform Share (5 Cols) */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
          <h3 className="text-base font-bold text-white">สัดส่วนยอดคลิกแยกตามช่องทาง</h3>
          <div className="space-y-3">
            {PLATFORM_CLICK_SHARE.map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">{item.platform}</span>
                  <span className="text-cyan-400 font-mono font-bold">{item.share}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                  <span>{item.clicks.toLocaleString()} คลิก (CTR {item.ctr})</span>
                  <span className="text-emerald-400 font-semibold">{item.conversion} ออเดอร์</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Campaign Comparison Table (7 Cols) */}
        <div className="lg:col-span-7 p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
          <h3 className="text-base font-bold text-white">ตารางเปรียบเทียบแคมเปญ (Campaign Comparison)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400 font-mono uppercase bg-zinc-900/40">
                  <th className="py-2.5 px-3 font-bold">แคมเปญ</th>
                  <th className="py-2.5 px-3 font-bold">CTR</th>
                  <th className="py-2.5 px-3 font-bold">CVR</th>
                  <th className="py-2.5 px-3 font-bold">งบ/คอมมิชชัน</th>
                  <th className="py-2.5 px-3 font-bold">ROI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 font-mono">
                {CAMPAIGN_COMPARISON_DATA.map((row, i) => (
                  <tr key={i} className="hover:bg-zinc-800/30">
                    <td className="py-3 px-3 font-bold text-white font-sans">{row.name}</td>
                    <td className="py-3 px-3 text-cyan-300">{row.ctr}</td>
                    <td className="py-3 px-3 text-purple-300">{row.cvr}</td>
                    <td className="py-3 px-3 text-zinc-300">
                      {row.spend} / <strong className="text-emerald-400">{row.commission}</strong>
                    </td>
                    <td className="py-3 px-3 font-bold text-emerald-400">{row.roi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
