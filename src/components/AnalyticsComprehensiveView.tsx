import React, { useState, useEffect, useCallback } from "react";
import {
  TrendingUp,
  MousePointerClick,
  DollarSign,
  Percent,
  Download,
  ArrowUpRight,
  BarChart3,
  RefreshCw,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { apiClient } from "../services/apiClient";
import { CampaignRecord } from "../types";

interface AnalyticsComprehensiveViewProps {
  onNotify: (msg: string) => void;
  onNavigateTo?: (view: string) => void;
  onNavigateToStudio?: () => void;
}

interface HourlyPoint {
  hour: string;
  clicks: number;
  conversions: number;
}

interface PlatformRow {
  platform: string;
  label: string;
  views: number;
  clicks: number;
  ctr: number;
  conversions: number;
  share?: string;
  growth_rate: string;
}

export const AnalyticsComprehensiveView: React.FC<AnalyticsComprehensiveViewProps> = ({
  onNotify,
  onNavigateTo,
  onNavigateToStudio,
}) => {
  const [timeRange, setTimeRange] = useState<"7d" | "30d">("7d");
  const [isLoading, setIsLoading] = useState(true);
  const [analyticsAvailable, setAnalyticsAvailable] = useState(false);
  const [hourlyData, setHourlyData] = useState<HourlyPoint[]>([]);
  const [platformData, setPlatformData] = useState<PlatformRow[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [totals, setTotals] = useState({
    total_clicks: 0,
    total_estimated_commission: 0,
    total_conversions: 0,
    overall_conversion_rate: 0,
  });

  const loadAnalytics = useCallback(async (range: "7d" | "30d") => {
    setIsLoading(true);
    try {
      const res = await apiClient.analytics.getPerformance(range);
      setAnalyticsAvailable(res.data_status === "available" && !!res.totals);
      if (res.data_status === "available" && res.totals) {
        setTotals({
          total_clicks: res.totals.total_clicks,
          total_estimated_commission: res.totals.total_estimated_commission,
          total_conversions: res.totals.total_conversions,
          overall_conversion_rate: res.totals.overall_conversion_rate,
        });
      }
      if (Array.isArray(res.hourly_distribution)) {
        setHourlyData(res.hourly_distribution);
      }
      if (Array.isArray(res.platform_breakdown)) {
        setPlatformData(res.platform_breakdown);
      }
      if (Array.isArray(res.campaigns)) {
        setCampaigns(res.campaigns);
      }
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถโหลดข้อมูลวิเคราะห์ผลได้");
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAnalytics(timeRange);
  }, [timeRange, loadAnalytics]);

  const totalBudget = campaigns.reduce((acc, c) => acc + (c.budget_thb || 0), 0);
  const totalCampaignComm = campaigns.reduce((acc, c) => acc + (c.actual_commission_thb || 0), 0);
  const overallRoi = totalBudget > 0 ? Math.round(((totalCampaignComm - totalBudget) / totalBudget) * 100) : 0;
  const avgPerOrder =
    totals.total_conversions > 0
      ? Math.round(totals.total_estimated_commission / totals.total_conversions)
      : 0;

  const peakWindow =
    hourlyData.length > 0
      ? hourlyData.reduce((best, curr) => (curr.clicks > best.clicks ? curr : best), hourlyData[0]).hour
      : "20:00";

  const handleExportCSV = () => {
    if (!analyticsAvailable) {
      onNotify("ยังไม่มีข้อมูล Analytics ที่ตรวจสอบแหล่งที่มาได้ จึงไม่สามารถส่งออกรายงานผลจริง");
      return;
    }
    const lines: string[] = [];
    lines.push("Section,Name/Hour,Clicks,Conversions,Commission(THB),ROI(%)");
    hourlyData.forEach((h) => {
      lines.push(`Hourly,"${h.hour}",${h.clicks},${h.conversions},0,0`);
    });
    platformData.forEach((p) => {
      lines.push(`Platform,"${p.label}",${p.clicks},${p.conversions},0,0`);
    });
    campaigns.forEach((c) => {
      lines.push(
        `Campaign,"${c.name.replace(/"/g, '""')}",${c.total_clicks},${c.total_conversions},${c.actual_commission_thb},${c.roi_percent}`
      );
    });

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `voom_analytics_report_${timeRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify(`ส่งออกรายงานการวิเคราะห์ (${timeRange}) เป็น CSV เรียบร้อยแล้ว`);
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

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
            <button
              onClick={() => setTimeRange("7d")}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                timeRange === "7d" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              7 วันล่าสุด
            </button>
            <button
              onClick={() => setTimeRange("30d")}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                timeRange === "30d" ? "bg-cyan-400 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              30 วันล่าสุด
            </button>
          </div>

          <button
            onClick={() => loadAnalytics(timeRange)}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoading ? "animate-spin" : ""}`} />
            <span>รีเฟรช</span>
          </button>

          <button
            onClick={handleExportCSV}
            disabled={!analyticsAvailable}
            className="px-4 py-2 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>ส่งออก CSV</span>
          </button>

          {onNavigateToStudio && (
            <button
              onClick={() => onNavigateToStudio()}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors cursor-pointer"
            >
              สร้างคลิปเพิ่ม
            </button>
          )}
        </div>
      </div>

      {analyticsAvailable ? (
        <>
      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>ยอดคลิกทั้งหมด (Total Clicks)</span>
            <MousePointerClick className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono mt-2">
            {totals.total_clicks.toLocaleString()}
          </div>
          <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1 font-semibold">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>ช่วง {timeRange === "7d" ? "7 วันล่าสุด" : "30 วันล่าสุด"}</span>
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>คอมมิชชันสุทธิ (Net Earnings)</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 font-mono mt-2">
            ฿{totals.total_estimated_commission.toLocaleString()}
          </div>
          <p className="text-[11px] text-zinc-400 mt-1 font-mono">
            ค่าเฉลี่ย ฿{avgPerOrder.toLocaleString()} ต่อออเดอร์ ({totals.total_conversions.toLocaleString()} ออเดอร์)
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Conversion Rate รวม</span>
            <Percent className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-400 font-mono mt-2">
            {totals.overall_conversion_rate}%
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            คำนวณจากยอดคลิกและคำสั่งซื้อจริงในระบบ
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>ROI รวมทุกแคมเปญ</span>
            <TrendingUp className="w-4 h-4 text-yellow-400" />
          </div>
          <div className="text-2xl font-black text-yellow-400 font-mono mt-2">
            +{overallRoi}%
          </div>
          <p className="text-[11px] text-emerald-400 mt-1 font-semibold">
            งบรวม ฿{totalBudget.toLocaleString()} · คอมรวม ฿{totalCampaignComm.toLocaleString()}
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
            Peak Window: <strong className="text-white">{peakWindow} น.</strong>
          </div>
        </div>

        <div className="h-64 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hourlyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
            {platformData.map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">{item.label}</span>
                  <span className="text-cyan-400 font-mono font-bold">{item.share || item.growth_rate}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                  <span>{item.clicks.toLocaleString()} คลิก (CTR {item.ctr}%)</span>
                  <span className="text-emerald-400 font-semibold">{item.conversions.toLocaleString()} ออเดอร์</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Campaign Comparison Table (7 Cols) */}
        <div className="lg:col-span-7 p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">ตารางเปรียบเทียบแคมเปญ (Campaign Comparison)</h3>
            {onNavigateTo && (
              <button
                onClick={() => onNavigateTo("campaigns")}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
              >
                จัดการแคมเปญ
              </button>
            )}
          </div>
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
                {campaigns.map((camp) => {
                  const ctr =
                    camp.total_impressions > 0
                      ? ((camp.total_clicks / camp.total_impressions) * 100).toFixed(1)
                      : "0.0";
                  const cvr =
                    camp.total_clicks > 0
                      ? ((camp.total_conversions / camp.total_clicks) * 100).toFixed(2)
                      : "0.00";
                  return (
                    <tr key={camp.id} className="hover:bg-zinc-800/30">
                      <td className="py-3 px-3 font-bold text-white font-sans">{camp.name}</td>
                      <td className="py-3 px-3 text-cyan-300">{ctr}%</td>
                      <td className="py-3 px-3 text-purple-300">{cvr}%</td>
                      <td className="py-3 px-3 text-zinc-300">
                        ฿{camp.budget_thb.toLocaleString()} /{" "}
                        <strong className="text-emerald-400">
                          ฿{camp.actual_commission_thb.toLocaleString()}
                        </strong>
                      </td>
                      <td className="py-3 px-3 font-bold text-emerald-400">+{camp.roi_percent}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
        </>
      ) : (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-6 text-sm text-amber-200">
          <div className="font-bold">ยังไม่มีข้อมูลผลประกอบการที่ตรวจสอบแหล่งที่มาได้</div>
          <p className="mt-2 text-xs text-amber-100/80">ระบบจะไม่แสดงยอดคลิก คอมมิชชัน Conversion, ROI หรือช่วงเวลายอดนิยม จนกว่าจะมีข้อมูลธุรกรรมจริงที่ตรวจสอบแหล่งที่มาและการกระทบยอดได้</p>
          <button onClick={() => loadAnalytics(timeRange)} disabled={isLoading} className="mt-4 rounded-lg border border-amber-400/40 px-3 py-2 text-xs font-semibold hover:bg-amber-900/40 disabled:opacity-40">ตรวจสอบอีกครั้ง</button>
        </div>
      )}
    </div>
  );
};
