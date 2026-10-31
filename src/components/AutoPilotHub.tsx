import React, { useState, useEffect } from "react";
import {
  Play,
  Pause,
  Wand2,
  Video,
  Send,
  Link2,
  CheckCircle2,
  Loader2,
  ExternalLink,
  ShoppingCart,
  Clock,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import {
  AutoPilotStatus,
  VideoProject,
  ScheduledPost,
  ChannelConnection,
  MarketplaceType,
  PlatformType,
} from "../types";
import { base44Api } from "../services/base44Client";

interface AutoPilotHubProps {
  autoPilot: AutoPilotStatus;
  projects: VideoProject[];
  posts: ScheduledPost[];
  channels: ChannelConnection[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AutoPilotHub: React.FC<AutoPilotHubProps> = ({
  autoPilot,
  projects,
  posts,
  channels,
  onRefresh,
  onNotify,
}) => {
  const [customLink, setCustomLink] = useState("");
  const [customName, setCustomName] = useState("");
  const [marketplace, setMarketplace] = useState<MarketplaceType>("shopee");
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformType[]>([
    "tiktok",
    "youtube",
    "instagram",
  ]);
  const [publishImmediately, setPublishImmediately] = useState(true);

  // Live 4-stage pipeline step tracker during execution
  const [isRunningCycle, setIsRunningCycle] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(0); // 0=idle, 1=import, 2=analyze, 3=render, 4=publish
  const [countdownSeconds, setCountdownSeconds] = useState<number>(
    autoPilot.interval_seconds || 180
  );

  // Sync countdown timer when autoPilot.enabled is true
  useEffect(() => {
    if (!autoPilot.enabled) return;
    const timer = setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev <= 1) {
          // Trigger automatic cycle when countdown hits zero
          handleRunFullAutoCycle(true);
          return autoPilot.interval_seconds || 180;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoPilot.enabled, autoPilot.interval_seconds]);

  const togglePlatform = (plat: PlatformType) => {
    setSelectedPlatforms((prev) =>
      prev.includes(plat) ? prev.filter((p) => p !== plat) : [...prev, plat]
    );
  };

  const handleToggleAutoPilot = async () => {
    try {
      const nextState = !autoPilot.enabled;
      await base44Api.functions.autoPilotToggle({ enabled: nextState });
      await onRefresh();
      onNotify(
        nextState
          ? "เปิดโหมด Auto-Pilot อัตโนมัติเต็มรูปแบบแล้ว"
          : "พักการทำงานโหมด Auto-Pilot ชั่วคราว"
      );
    } catch (err: any) {
      onNotify(`เปลี่ยนสถานะไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleIntervalChange = async (seconds: number) => {
    try {
      await base44Api.functions.autoPilotToggle({ interval_seconds: seconds });
      setCountdownSeconds(seconds);
      await onRefresh();
      onNotify(`ตั้งค่ารอบการทำงานอัตโนมัติทุก ${seconds} วินาที`);
    } catch (err: any) {
      onNotify(`ตั้งค่าเวลาไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleRunFullAutoCycle = async (isBackgroundTrigger = false) => {
    if (isRunningCycle) return;
    setIsRunningCycle(true);
    setCurrentStep(1);

    try {
      // Visual stage progression for user clarity
      await new Promise((r) => setTimeout(r, 350));
      setCurrentStep(2);
      await new Promise((r) => setTimeout(r, 450));
      setCurrentStep(3);

      const res = await base44Api.functions.runAutoPilotCycle({
        product_link: customLink.trim() || undefined,
        marketplace,
        product_name_hint: customName.trim() || undefined,
        channels:
          selectedPlatforms.length > 0 ? selectedPlatforms : ["tiktok"],
        publish_immediately: publishImmediately,
      });

      setCurrentStep(4);
      await new Promise((r) => setTimeout(r, 350));

      setCustomLink("");
      setCustomName("");
      setCountdownSeconds(autoPilot.interval_seconds || 180);
      await onRefresh();

      onNotify(
        isBackgroundTrigger
          ? `[Auto-Pilot] สร้างวิดีโอและโพสต์ปักตะกร้า "${res.project.product_name}" สำเร็จอัตโนมัติ!`
          : `รัน Pipeline อัตโนมัติครบ 4 ขั้นตอนสำเร็จ: "${res.project.product_name}"`
      );
    } catch (err: any) {
      onNotify(`Auto-Pilot ผิดพลาด: ${err.message}`);
    } finally {
      setIsRunningCycle(false);
      setCurrentStep(0);
    }
  };

  const handleFlushQueuedPosts = async () => {
    const queued = posts.filter((p) => p.status === "queued");
    if (queued.length === 0) {
      onNotify("ไม่มีรายการที่ค้างอยู่ในคิวรอโพสต์");
      return;
    }
    setIsRunningCycle(true);
    try {
      for (const item of queued) {
        await base44Api.functions.publishPost({ post_id: item.id });
      }
      await onRefresh();
      onNotify(`โพสต์คลิปที่รอในคิวทั้งหมด (${queued.length} รายการ) สำเร็จเรียบร้อย!`);
    } catch (err: any) {
      onNotify(`โพสต์คิวทั้งหมดไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsRunningCycle(false);
    }
  };

  const latestReadyProject =
    projects.find((p) => p.status === "ready") || projects[0];

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-8">
      {/* Top Control Bar: Auto-Pilot Engine Master Switch & KPI Counters */}
      <section className="bg-[#11131C] border border-slate-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-6 pb-6 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-sky-400 mb-1">
              <span>AFFILIATE VIDEO STUDIO AUTO-PILOT</span>
              <span aria-hidden="true">·</span>
              <span>ZERO-CLICK PIPELINE</span>
            </div>
            <h2 className="text-xl md:text-2xl font-extrabold text-white">
              ระบบสร้างวิดีโอปักตะกร้า & โพสต์โซเชียลอัตโนมัติครบวงจร
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ทำงานต่อเนื่องอัตโนมัติ: ดึงสินค้าขายดี → Gemini 3.8 Flash เขียนบทพากย์ไทย →
              nano-banana-pro + Veo 3.1 สร้างวิดีโอ → โพสต์ปักตะกร้าลงทุกช่องทาง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Interval Selector */}
            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl p-1">
              {[
                { label: "ทุก 30 วิ (Demo)", sec: 30 },
                { label: "ทุก 1 นาที", sec: 60 },
                { label: "ทุก 3 นาที", sec: 180 },
              ].map((opt) => (
                <button
                  key={opt.sec}
                  type="button"
                  onClick={() => handleIntervalChange(opt.sec)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular transition-colors cursor-pointer ${
                    autoPilot.interval_seconds === opt.sec
                      ? "bg-slate-800 text-white font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Master Auto-Pilot Switch */}
            <button
              type="button"
              onClick={handleToggleAutoPilot}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                autoPilot.enabled
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
                  : "bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700"
              }`}
            >
              {autoPilot.enabled ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Auto-Pilot: ทำงานอยู่ ({formatCountdown(countdownSeconds)})</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Auto-Pilot: หยุดชั่วคราว (กดเพื่อเปิด)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4-Stage Visual Pipeline Stepper */}
        <div className="py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: 1,
              title: "1. Auto Product Import",
              subtitle: "ดึงลิงก์สินค้าขายดี Shopee / Lazada",
              icon: Link2,
            },
            {
              step: 2,
              title: "2. Gemini 3.8 Flash Script",
              subtitle: "สกัดจุดขาย + แต่ง Hook & บทพากย์ไทย",
              icon: Wand2,
            },
            {
              step: 3,
              title: "3. Veo 3.1 Video Studio",
              subtitle: "ผสมภาพอวตาร + สินค้า & พากย์เสียงตรงปาก",
              icon: Video,
            },
            {
              step: 4,
              title: "4. Multi-Channel Auto-Post",
              subtitle: "โพสต์ปักตะกร้าผ่าน Chrome Server Fleet",
              icon: Send,
            },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = currentStep === item.step;
            const isPassed = currentStep > item.step;

            return (
              <div
                key={item.step}
                className={`p-4 rounded-xl border transition-all ${
                  isActive
                    ? "bg-indigo-950/40 border-sky-400"
                    : isPassed
                    ? "bg-emerald-950/20 border-emerald-500/40"
                    : "bg-slate-950 border-slate-800/90"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      isActive
                        ? "bg-sky-500 text-slate-950"
                        : isPassed
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-slate-900 text-slate-300"
                    }`}
                  >
                    {isActive ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isPassed ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    STAGE 0{item.step}
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{item.title}</p>
                <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>
              </div>
            );
          })}
        </div>

        {/* One-Click Full Automated Cycle Trigger Form */}
        <div className="pt-5 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4">
            <label className="block text-xs text-slate-400 mb-1.5">
              ลิงก์สินค้า (เว้นว่างให้ AI สุ่มดึงสินค้าขายดีประจำวันให้อัตโนมัติ)
            </label>
            <input
              type="url"
              value={customLink}
              onChange={(e) => setCustomLink(e.target.value)}
              placeholder="https://shopee.co.th/... หรือปล่อยว่างเพื่อ Auto-Pick"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs text-slate-400 mb-1.5">
              ชื่อสินค้า / คำใบ้ (Optional)
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="เช่น ไดร์เป่าผมไอออนลบ / หุ่นยนต์ดูดฝุ่น"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-400 mb-1.5">
              ช่องทางโพสต์อัตโนมัติ
            </label>
            <div className="flex items-center gap-1">
              {(["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]).map(
                (plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => togglePlatform(plat)}
                    className={`px-2 py-2 rounded-lg text-[11px] font-mono-tabular uppercase transition-colors cursor-pointer ${
                      selectedPlatforms.includes(plat)
                        ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                        : "bg-slate-950 text-slate-500 border border-slate-800"
                    }`}
                  >
                    {plat.slice(0, 2)}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <button
              type="button"
              disabled={isRunningCycle}
              onClick={() => handleRunFullAutoCycle(false)}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-white bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 hover:from-indigo-500 hover:to-sky-400 disabled:opacity-50 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-sky-500/15"
            >
              {isRunningCycle ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังรันขั้นตอนที่ {currentStep}/4...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>รัน Auto-Studio + โพสต์ทันที (1-Click)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Middle Split: Live Affiliate Video Studio Preview + Real-Time Auto-Post Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Latest Auto-Generated Video Studio Output (5 cols) */}
        <div className="lg:col-span-5 bg-[#11131C] border border-slate-800/90 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Affiliate Video Studio ล่าสุด
              </h3>
              <p className="text-xs text-slate-400">
                ผลลัพธ์วิดีโอ 9:16 พร้อมเสียงพากย์ไทยและตะกร้าสินค้า
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-emerald-400">
              Veo 3.1 Ready
            </span>
          </div>

          {latestReadyProject ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                {/* 9:16 Vertical Video Player */}
                <div className="sm:col-span-5 flex justify-center">
                  <div className="relative w-[180px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                    <video
                      key={latestReadyProject.video_url}
                      src={latestReadyProject.video_url}
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 inset-x-2 pointer-events-none bg-zinc-950/90 border border-amber-500/40 rounded-lg p-1.5 flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                        <ShoppingCart className="w-3 h-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold text-white truncate">
                          {latestReadyProject.product_name}
                        </p>
                        <p className="text-[9px] text-amber-400 font-mono-tabular">
                          {latestReadyProject.price || "฿990"} · ปักตะกร้าแล้ว
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Script & Voiceover Summary */}
                <div className="sm:col-span-7 space-y-3">
                  <div>
                    <div className="text-xs text-slate-400 font-mono-tabular mb-0.5">
                      {latestReadyProject.marketplace?.toUpperCase()} ·{" "}
                      {latestReadyProject.price}
                    </div>
                    <h4 className="text-sm font-bold text-white leading-snug">
                      {latestReadyProject.product_name}
                    </h4>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <p className="text-[11px] text-amber-300 font-semibold mb-1">
                      Hook เปิดคลิป (3 วินาทีแรก):
                    </p>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      &ldquo;{latestReadyProject.hook}&rdquo;
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <p className="text-[11px] text-sky-400 font-semibold mb-1">
                      บทพากย์ไทย Veo 3.1:
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-4">
                      {latestReadyProject.voiceover_text}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Right: Auto-Publishing Stream & Multi-Account Dispatcher (7 cols) */}
        <div className="lg:col-span-7 bg-[#11131C] border border-slate-800/90 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white">
                สถานะการโพสต์อัตโนมัติ (Auto-Publishing Feed)
              </h3>
              <p className="text-xs text-slate-400">
                โพสต์สำเร็จแล้ว {autoPilot.total_posts_published} ครั้ง · วิดีโอที่สร้างแล้ว{" "}
                {autoPilot.total_videos_rendered} คลิป · บัญชีพร้อมใช้งาน{" "}
                {channels.filter((c) => c.status === "connected").length} บัญชี
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer mr-2">
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-sky-500"
                />
                <span>โพสต์ลงโซเชียลทันที</span>
              </label>

              <button
                type="button"
                onClick={handleFlushQueuedPosts}
                disabled={isRunningCycle}
                className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  ปล่อยโพสต์คิวที่รอทั้งหมด (
                  {posts.filter((p) => p.status === "queued").length})
                </span>
              </button>
            </div>
          </div>

          {/* Recent Auto-Published Posts List */}
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400">
                  <th className="py-2.5 px-3 font-medium">เวลา</th>
                  <th className="py-2.5 px-3 font-medium">ช่องทาง</th>
                  <th className="py-2.5 px-3 font-medium">สินค้าที่ปักตะกร้า</th>
                  <th className="py-2.5 px-3 font-medium">สถานะโพสต์</th>
                  <th className="py-2.5 px-3 font-medium text-right">ลิงก์เผยแพร่</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {posts.slice(0, 6).map((post) => (
                  <tr key={post.id} className="hover:bg-slate-900/40">
                    <td className="py-2.5 px-3 font-mono-tabular text-white whitespace-nowrap">
                      {post.scheduled_at || "20:30"} น.
                    </td>
                    <td className="py-2.5 px-3 uppercase font-mono-tabular text-sky-400">
                      {post.platform}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200 font-medium truncate max-w-[220px]">
                      {post.product_name}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {post.status === "posted" ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Auto-Posted</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                          <Clock className="w-3.5 h-3.5" />
                          <span>รอปล่อยคิว</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {post.published_url ? (
                        <a
                          href={post.published_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline font-mono-tabular"
                        >
                          <span>เปิดดูคลิป</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-500 font-mono-tabular">
                          Queued
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pipeline Stage Execution History */}
          <div>
            <h4 className="text-xs font-semibold text-slate-400 mb-2.5">
              บันทึกการทำงานของ Auto-Pilot ล่าสุด (Pipeline Execution Feed)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {autoPilot.recent_logs.slice(0, 4).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">
                      {log.title}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {log.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
