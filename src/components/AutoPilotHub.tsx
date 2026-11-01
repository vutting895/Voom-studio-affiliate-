import React, { useState, useEffect, useCallback } from "react";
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
  TrendingUp,
  Search,
  Layers,
  Calendar,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  AutoPilotStatus,
  VideoProject,
  ScheduledPost,
  ChannelConnection,
  MarketplaceType,
  PlatformType,
  IdeationSourceType,
  ContentIdeationSchedule,
  ContentIdeaRecord,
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

const IDEATION_SOURCE_OPTIONS: {
  id: IdeationSourceType;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "daily_trend",
    title: "เทรนด์สินค้าขายดี Shopee / Lazada / TikTok รายวัน",
    subtitle: "ดึงรายการสินค้าติดอันดับยอดขายและยอดกดตะกร้าสูงสุดประจำวัน",
    icon: TrendingUp,
  },
  {
    id: "project_remix",
    title: "วิเคราะห์ต่อยอดจากโปรเจกต์เดิมที่ทำยอดวิวได้ดี",
    subtitle: "นำโปรเจกต์ในระบบมาปรับมุมขายใหม่ (Cost-per-Use / ทดสอบจริง / เปรียบเทียบ)",
    icon: Layers,
  },
  {
    id: "google_search",
    title: "ค้นหาเทรนด์ไวรัลเรียลไทม์ด้วย Google Search",
    subtitle: "ใช้ Gemini 3.8 Flash + Google Search Grounding สแกนเทรนด์สดจากเว็บ",
    icon: Search,
  },
];

const QUICK_NICHE_TOPICS = [
  "ของใช้ในบ้าน & คอนโด",
  "บิวตี้ & สกินแคร์กู้ผิว",
  "เครื่องครัว & โฮมคาเฟ่",
  "Gadget พกพาไวรัล",
  "อุปกรณ์ถ่ายคลิป AI",
];

export const AutoPilotHub: React.FC<AutoPilotHubProps> = ({
  autoPilot,
  projects,
  posts,
  channels,
  onRefresh,
  onNotify,
}) => {
  // Ideation & Batch Pipeline state
  const [ideationSchedule, setIdeationSchedule] =
    useState<ContentIdeationSchedule | null>(null);
  const [selectedSources, setSelectedSources] = useState<IdeationSourceType[]>([
    "daily_trend",
    "project_remix",
    "google_search",
  ]);
  const [batchSize, setBatchSize] = useState<number>(3);
  const [nicheKeyword, setNicheKeyword] = useState<string>("");
  const [ideationPlatforms, setIdeationPlatforms] = useState<PlatformType[]>([
    "tiktok",
    "youtube",
    "instagram",
    "facebook",
  ]);
  const [ideationAutoPublish, setIdeationAutoPublish] = useState<boolean>(false);
  const [isRunningIdeation, setIsRunningIdeation] = useState<boolean>(false);
  const [ideationStage, setIdeationStage] = useState<number>(0); // 0=idle, 1=source, 2=script, 3=render, 4=queue
  const [newSlotInput, setNewSlotInput] = useState<string>("21:00");
  const [expandedIdeaId, setExpandedIdeaId] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<"all" | IdeationSourceType>("all");

  // Single-cycle Auto-Pilot state
  const [customLink, setCustomLink] = useState("");
  const [customName, setCustomName] = useState("");
  const [marketplace] = useState<MarketplaceType>("shopee");
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformType[]>([
    "tiktok",
    "youtube",
    "instagram",
    "facebook",
  ]);
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [isRunningCycle, setIsRunningCycle] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [countdownSeconds, setCountdownSeconds] = useState<number>(
    autoPilot.interval_seconds || 180
  );

  const loadIdeationSchedule = useCallback(async () => {
    try {
      const sched = await base44Api.functions.ideationScheduler();
      setIdeationSchedule(sched);
      if (sched.sources_enabled?.length) {
        setSelectedSources(sched.sources_enabled);
      }
      if (sched.batch_size_per_run) {
        setBatchSize(sched.batch_size_per_run);
      }
    } catch (err) {
      console.error("Failed to load ideation scheduler:", err);
    }
  }, []);

  useEffect(() => {
    loadIdeationSchedule();
  }, [loadIdeationSchedule]);

  // Sync countdown timer when autoPilot.enabled is true
  useEffect(() => {
    if (!autoPilot.enabled) return;
    const timer = setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev <= 1) {
          handleRunFullAutoCycle(true);
          return autoPilot.interval_seconds || 180;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoPilot.enabled, autoPilot.interval_seconds]);

  const toggleIdeationSource = (src: IdeationSourceType) => {
    setSelectedSources((prev) => {
      if (prev.includes(src)) {
        return prev.length > 1 ? prev.filter((s) => s !== src) : prev;
      }
      return [...prev, src];
    });
  };

  const toggleIdeationPlatform = (plat: PlatformType) => {
    setIdeationPlatforms((prev) => {
      if (prev.includes(plat)) {
        return prev.length > 1 ? prev.filter((p) => p !== plat) : prev;
      }
      return [...prev, plat];
    });
  };

  const handleRunIdeationBatch = async () => {
    if (isRunningIdeation) return;
    setIsRunningIdeation(true);
    setIdeationStage(1);

    try {
      await new Promise((r) => setTimeout(r, 350));
      setIdeationStage(2);
      await new Promise((r) => setTimeout(r, 400));
      setIdeationStage(3);

      const result = await base44Api.functions.ideateContentBatch({
        batch_size: batchSize,
        sources: selectedSources,
        custom_niche_keyword: nicheKeyword.trim() || undefined,
        target_channels: ideationPlatforms,
        auto_publish_immediately: ideationAutoPublish,
      });

      setIdeationStage(4);
      await new Promise((r) => setTimeout(r, 300));

      setIdeationSchedule(result.schedule);
      if (result.generated_ideas[0]) {
        setExpandedIdeaId(result.generated_ideas[0].id);
      }
      await onRefresh();

      onNotify(
        `AI คิดคอนเทนต์อัตโนมัติสำเร็จ ${result.generated_ideas.length} คลิป พร้อมจัดคิวโพสต์ ${result.created_posts.length} รายการครบ ${ideationPlatforms.length} ช่องทาง!`
      );
    } catch (err: any) {
      onNotify(`ระบบคิดคอนเทนต์อัตโนมัติผิดพลาด: ${err.message}`);
    } finally {
      setIsRunningIdeation(false);
      setIdeationStage(0);
    }
  };

  const handleToggleDailyScheduler = async () => {
    if (!ideationSchedule) return;
    try {
      const nextEnabled = !ideationSchedule.enabled;
      const updated = await base44Api.functions.ideationScheduler({
        enabled: nextEnabled,
      });
      setIdeationSchedule(updated);
      onNotify(
        nextEnabled
          ? "เปิดระบบตั้งเวลาคิดคอนเทนต์อัตโนมัติรายวันแล้ว"
          : "หยุดพักการคิดคอนเทนต์รายวันอัตโนมัติชั่วคราว"
      );
    } catch (err: any) {
      onNotify(`อัปเดตตารางเวลารายวันไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleAddDailySlot = async () => {
    if (!ideationSchedule || !newSlotInput) return;
    if (ideationSchedule.daily_run_times.includes(newSlotInput)) {
      onNotify(`มีรอบเวลา ${newSlotInput} น. อยู่ในตารางแล้ว`);
      return;
    }
    try {
      const nextSlots = [...ideationSchedule.daily_run_times, newSlotInput].sort();
      const updated = await base44Api.functions.ideationScheduler({
        daily_run_times: nextSlots,
      });
      setIdeationSchedule(updated);
      onNotify(`เพิ่มรอบคิดคอนเทนต์รายวันเวลา ${newSlotInput} น. สำเร็จ`);
    } catch (err: any) {
      onNotify(`เพิ่มเวลาไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleRemoveDailySlot = async (slotToRemove: string) => {
    if (!ideationSchedule) return;
    if (ideationSchedule.daily_run_times.length <= 1) {
      onNotify("ต้องมีรอบเวลาทำงานรายวันอย่างน้อย 1 รอบ");
      return;
    }
    try {
      const nextSlots = ideationSchedule.daily_run_times.filter(
        (s) => s !== slotToRemove
      );
      const updated = await base44Api.functions.ideationScheduler({
        daily_run_times: nextSlots,
      });
      setIdeationSchedule(updated);
      onNotify(`ลบรอบเวลา ${slotToRemove} น. เรียบร้อยแล้ว`);
    } catch (err: any) {
      onNotify(`ลบรอบเวลาไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleUpdateDailyBatchCount = async (count: number) => {
    setBatchSize(count);
    if (!ideationSchedule) return;
    try {
      const updated = await base44Api.functions.ideationScheduler({
        batch_size_per_run: count,
        sources_enabled: selectedSources,
        target_channels: ideationPlatforms,
      });
      setIdeationSchedule(updated);
    } catch {
      // silent sync
    }
  };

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
      const res = await base44Api.functions.publishDuePosts({
        force_all_queued: true,
      });
      await onRefresh();
      onNotify(
        `ปล่อยโพสต์คิวทั้งหมดสำเร็จ (${res.posted_count} โพสต์ออกสู่แพลตฟอร์มจริง)`
      );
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

  const filteredIdeas: ContentIdeaRecord[] = (
    ideationSchedule?.recent_ideas || []
  ).filter((idea) =>
    sourceFilter === "all" ? true : idea.source_type === sourceFilter
  );

  return (
    <div className="space-y-8">
      {/* =====================================================================
          SECTION 1: AI Auto-Content Ideation & Batch Pipeline Engine
         ===================================================================== */}
      <section className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-zinc-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#C6F24E] mb-1">
              <span>AI AUTO-CONTENT IDEATION ENGINE</span>
              <span aria-hidden="true">·</span>
              <span>MULTI-SOURCE TREND & REMIX PIPELINE</span>
            </div>
            <h2 className="text-xl md:text-2xl font-extrabold text-white">
              ระบบคิดคอนเทนต์อัตโนมัติ & สั่งผลิตคลิปแบบชุดครบวงจร
            </h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-3xl">
              ผสาน 3 แหล่งข้อมูลอัจฉริยะ: เทรนด์ขายดี Shopee/Lazada/TikTok รายวัน ·
              วิเคราะห์ต่อยอดโปรเจกต์เดิมที่ทำยอดวิวดี · ค้นหาเทรนด์ไวรัลด้วย Google Search
              พร้อมเขียนสคริปต์ เรนเดอร์คลิป 9:16 และจัดคิวโพสต์ลงทั้ง 4 ช่องทางอัตโนมัติ
            </p>
          </div>

          {/* Daily Schedule Status & Quick Counter */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono-tabular text-zinc-300">
              <span>คิดคอนเทนต์สะสม: </span>
              <strong className="text-[#C6F24E]">
                {ideationSchedule?.total_ideas_generated ?? 12}
              </strong>
              <span> ไอเดีย</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span>รอบถัดไป: </span>
              <strong className="text-white">
                {ideationSchedule?.next_run_at || "18:30 น."}
              </strong>
            </div>

            <button
              type="button"
              onClick={handleToggleDailyScheduler}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                ideationSchedule?.enabled
                  ? "bg-[#C6F24E]/15 text-[#C6F24E] border border-[#C6F24E]/40 hover:bg-[#C6F24E]/25"
                  : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-white"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {ideationSchedule?.enabled
                  ? "ตั้งเวลาคิดรายวัน: เปิดอยู่"
                  : "ตั้งเวลาคิดรายวัน: ปิดชั่วคราว"}
              </span>
            </button>
          </div>
        </div>

        {/* 12-Column Split: Left = Source Selection & Batch Generator (7 cols), Right = Daily Scheduler (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Ideation Source Selector + 1-Click Batch Execution */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-xs font-semibold text-zinc-200">
                  01. เลือกแหล่งข้อมูลสำหรับให้ AI คิดคอนเทนต์ (เลือกผสมกันได้)
                </label>
                <span className="text-xs font-mono-tabular text-zinc-400">
                  เปิดใช้งาน {selectedSources.length}/3 แหล่งข้อมูล
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {IDEATION_SOURCE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = selectedSources.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleIdeationSource(opt.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-4 cursor-pointer ${
                        active
                          ? "bg-zinc-950 border-[#C6F24E]/60 text-white"
                          : "bg-zinc-950/50 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            active
                              ? "bg-[#C6F24E] text-zinc-950"
                              : "bg-zinc-900 text-zinc-400"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">{opt.title}</p>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            {opt.subtitle}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono-tabular shrink-0 ${
                          active ? "text-[#C6F24E] font-semibold" : "text-zinc-500"
                        }`}
                      >
                        {active ? "เปิดใช้" : "ปิด"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Niche Keyword & Quick Topic Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-200">
                02. หมวดหมู่สินค้าหรือคีย์เวิร์ดเฉพาะเจาะจง (เว้นว่างเพื่อให้ AI ดึงเทรนด์ฮิตอัตโนมัติ)
              </label>
              <input
                type="text"
                value={nicheKeyword}
                onChange={(e) => setNicheKeyword(e.target.value)}
                placeholder="เช่น พัดลมพกพาหน้าร้อน, สกินแคร์ลดรอยสิว, เครื่องชงกาแฟคอนโด..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C6F24E]"
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {QUICK_NICHE_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() =>
                      setNicheKeyword((prev) => (prev === topic ? "" : topic))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      nicheKeyword === topic
                        ? "bg-[#C6F24E] text-zinc-950 font-semibold"
                        : "bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
                    }`}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>

            {/* Batch Count + Target Channels + 1-Click Batch Trigger */}
            <div className="pt-4 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-4">
                <label className="block text-xs text-zinc-400 mb-1.5">
                  จำนวนคอนเทนต์ต่อชุด (Batch Size)
                </label>
                <div className="grid grid-cols-3 gap-1.5 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                  {[1, 3, 5].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleUpdateDailyBatchCount(cnt)}
                      className={`py-1.5 rounded-lg text-xs font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                        batchSize === cnt
                          ? "bg-[#C6F24E] text-zinc-950 font-bold"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {cnt} คลิป
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs text-zinc-400 mb-1.5">
                  ตั้งคิวโพสต์ลงช่องทาง (4 แพลตฟอร์ม)
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    ["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]
                  ).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => toggleIdeationPlatform(plat)}
                      className={`py-2 rounded-lg text-[11px] font-mono-tabular uppercase transition-colors cursor-pointer ${
                        ideationPlatforms.includes(plat)
                          ? "bg-zinc-800 text-[#C6F24E] border border-[#C6F24E]/40 font-semibold"
                          : "bg-zinc-950 text-zinc-500 border border-zinc-800"
                      }`}
                    >
                      {plat.slice(0, 2)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer mb-2">
                  <input
                    type="checkbox"
                    checked={ideationAutoPublish}
                    onChange={(e) => setIdeationAutoPublish(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-900 text-[#C6F24E]"
                  />
                  <span>โพสต์ออกทันทีหลังเรนเดอร์เสร็จ</span>
                </label>
                <button
                  type="button"
                  disabled={isRunningIdeation}
                  onClick={handleRunIdeationBatch}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-zinc-950 bg-[#C6F24E] hover:bg-[#d4f76e] disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isRunningIdeation ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>กำลังผลิตชุดคอนเทนต์ ({ideationStage}/4)...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>สั่ง AI คิด + สร้าง {batchSize} คลิปทันที</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Real-time 4-Step Ideation Progress Bar when running */}
            {isRunningIdeation && (
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-[#C6F24E]/40 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  { s: 1, label: "1. สแกนเทรนด์ & โปรเจกต์" },
                  { s: 2, label: "2. แต่ง Hook & สคริปต์ 4 ฉาก" },
                  { s: 3, label: "3. เรนเดอร์วิดีโอ 9:16" },
                  { s: 4, label: "4. จัดคิวโพสต์ 4 ช่องทาง" },
                ].map((st) => (
                  <div
                    key={st.s}
                    className={`flex items-center gap-1.5 font-mono-tabular ${
                      ideationStage === st.s
                        ? "text-[#C6F24E] font-bold"
                        : ideationStage > st.s
                        ? "text-emerald-400"
                        : "text-zinc-500"
                    }`}
                  >
                    {ideationStage === st.s ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{st.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right 5 Cols: Daily Scheduled Content Ideation Engine */}
          <div className="lg:col-span-5 bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  03. ตารางเวลาคิดคอนเทนต์อัตโนมัติรายวัน (Daily Schedule)
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  ให้ AI คิดสคริปต์ เรนเดอร์คลิป และเติมคิวโพสต์ใหม่อัตโนมัติทุกวันตามเวลาไทย
                </p>
              </div>
              <span className="text-xs font-mono-tabular text-[#C6F24E] shrink-0">
                UTC+7 TH
              </span>
            </div>

            {/* Active Daily Time Slots */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>รอบเวลาทำงานอัตโนมัติประจำวัน</span>
                <span className="font-mono-tabular">
                  {ideationSchedule?.daily_run_times.length || 2} รอบ/วัน · รอบละ{" "}
                  {batchSize} คลิป
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(ideationSchedule?.daily_run_times || ["09:00", "18:30"]).map(
                  (slot) => (
                    <div
                      key={slot}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono-tabular text-white"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#C6F24E]" />
                      <span>{slot} น.</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDailySlot(slot)}
                        className="text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                        title="ลบรอบเวลานี้"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )
                )}
              </div>

              {/* Add new daily run time */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="time"
                  value={newSlotInput}
                  onChange={(e) => setNewSlotInput(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#C6F24E]"
                />
                <button
                  type="button"
                  onClick={handleAddDailySlot}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>เพิ่มรอบเวลารายวัน</span>
                </button>
              </div>
            </div>

            {/* Daily Output Summary Metrics */}
            <div className="pt-3 border-t border-zinc-800/80 grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/70">
                <p className="text-[11px] text-zinc-400">กำลังการผลิตรายวัน</p>
                <p className="text-sm font-bold font-mono-tabular text-white mt-0.5">
                  {(ideationSchedule?.daily_run_times.length || 2) * batchSize} คลิป/วัน
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/70">
                <p className="text-[11px] text-zinc-400">คิวโพสต์ที่สร้าง/วัน</p>
                <p className="text-sm font-bold font-mono-tabular text-[#C6F24E] mt-0.5">
                  {(ideationSchedule?.daily_run_times.length || 2) *
                    batchSize *
                    ideationPlatforms.length}{" "}
                  โพสต์
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/70">
                <p className="text-[11px] text-zinc-400">รันสำเร็จแล้ว</p>
                <p className="text-sm font-bold font-mono-tabular text-white mt-0.5">
                  {ideationSchedule?.total_batches_completed ?? 4} ชุด
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isRunningIdeation}
              onClick={handleRunIdeationBatch}
              className="w-full py-2 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRunningIdeation ? "animate-spin" : ""}`}
              />
              <span>รันรอบคิดคอนเทนต์รายวันทันที (Run Daily Batch Now)</span>
            </button>
          </div>
        </div>

        {/* Generated Content Ideation Feed */}
        <div className="pt-6 border-t border-zinc-800/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white">
                04. คลังไอเดียและคอนเทนต์ที่ AI คิดและส่งเข้าคิวโพสต์แล้ว ({filteredIdeas.length})
              </h3>
              <p className="text-xs text-zinc-400">
                ทุกไอเดียถูกสร้างเป็นโปรเจกต์วิดีโอ 9:16 พร้อมสคริปต์ 4 ฉากและจัดลงคิวโพสต์อัตโนมัติเรียบร้อยแล้ว
              </p>
            </div>

            {/* Interactive Source Filter Segmented Control */}
            <div className="flex items-center gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
              {[
                { id: "all" as const, label: "ทั้งหมด" },
                { id: "daily_trend" as const, label: "เทรนด์ขายดีรายวัน" },
                { id: "project_remix" as const, label: "ต่อยอดโปรเจกต์เดิม" },
                { id: "google_search" as const, label: "Google Search" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    sourceFilter === tab.id
                      ? "bg-zinc-800 text-[#C6F24E] font-semibold"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {filteredIdeas.map((idea) => {
              const linkedProject = projects.find((p) => p.id === idea.project_id);
              const isExpanded = expandedIdeaId === idea.id;

              return (
                <div
                  key={idea.id}
                  className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      {/* Unboxed Metadata Line per Zero-Pill Discipline */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
                        <span className="text-[#C6F24E] font-semibold">
                          {idea.source_label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{idea.marketplace.toUpperCase()}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-white font-semibold">{idea.price}</span>
                        <span aria-hidden="true">·</span>
                        <span>{idea.trend_keyword}</span>
                      </div>

                      <h4 className="text-sm font-bold text-white leading-snug">
                        {idea.product_name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono-tabular text-zinc-400">
                        คิวโพสต์: {idea.scheduled_slots.slice(0, 4).join(", ")} น.
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIdeaId(isExpanded ? null : idea.id)
                        }
                        className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <span>{isExpanded ? "ซ่อนสคริปต์" : "ดูสคริปต์ & คลิป"}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Viral Hook & Marketing Angle Rationale */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                    <div className="md:col-span-6 p-3 rounded-lg bg-zinc-900/60 border border-zinc-800/70">
                      <p className="text-[11px] text-[#C6F24E] font-semibold mb-0.5">
                        ประโยคเปิดคลิป 3 วินาทีแรก (Viral Hook):
                      </p>
                      <p className="text-zinc-200 leading-relaxed">
                        &ldquo;{idea.viral_hook}&rdquo;
                      </p>
                    </div>
                    <div className="md:col-span-6 p-3 rounded-lg bg-zinc-900/60 border border-zinc-800/70">
                      <p className="text-[11px] text-sky-400 font-semibold mb-0.5">
                        เหตุผลเชิงกลยุทธ์และมุมขาย (AI Angle Rationale):
                      </p>
                      <p className="text-zinc-300 leading-relaxed">
                        {idea.angle_rationale}
                      </p>
                    </div>
                  </div>

                  {/* Search Grounding Reference Links if generated via Google Search */}
                  {idea.search_grounding_urls &&
                    idea.search_grounding_urls.length > 0 && (
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 font-mono-tabular">
                        <span>แหล่งอ้างอิง Google Search:</span>
                        {idea.search_grounding_urls.map((url, idx) => (
                          <a
                            key={idx}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sky-400 hover:underline inline-flex items-center gap-1"
                          >
                            <span>แหล่งข้อมูล #{idx + 1}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ))}
                      </div>
                    )}

                  {/* Expanded 4-Scene Storyboard + Video Preview */}
                  {isExpanded && (
                    <div className="pt-3 border-t border-zinc-800/80 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                      <div className="lg:col-span-4 flex justify-center">
                        <div className="w-[170px] aspect-[9/16] rounded-xl overflow-hidden bg-black border border-zinc-800">
                          <video
                            src={idea.video_url}
                            controls
                            muted
                            loop
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-8 space-y-2.5">
                        <p className="text-xs font-bold text-white">
                          โครงเรื่องสตอรี่บอร์ด 4 ฉาก & คำพากย์ไทย ({idea.project_id})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(linkedProject?.script_scenes || []).map((sc) => (
                            <div
                              key={sc.scene_number}
                              className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-400">
                                <span>ฉากที่ {sc.scene_number}</span>
                                <span>{sc.duration_seconds} วินาที</span>
                              </div>
                              <p className="text-white font-medium">
                                &ldquo;{sc.voiceover_line}&rdquo;
                              </p>
                              <p className="text-[11px] text-zinc-400">
                                ภาพ: {sc.visual_description}
                              </p>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-zinc-400 font-mono-tabular">
                          <span>
                            จัดคิวโพสต์ลง:{" "}
                            {idea.target_channels
                              .map((c) => c.toUpperCase())
                              .join(" · ")}
                          </span>
                          <button
                            type="button"
                            onClick={handleFlushQueuedPosts}
                            className="px-3 py-1.5 rounded-lg bg-[#C6F24E] text-zinc-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
                          >
                            ปล่อยโพสต์คิวนี้ลง 4 ช่องทางทันที
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 2: Continuous Auto-Pilot Engine & Single-Link Quick Studio
         ===================================================================== */}
      <section className="bg-[#11131C] border border-slate-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-6 pb-6 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-sky-400 mb-1">
              <span>AFFILIATE VIDEO STUDIO AUTO-PILOT</span>
              <span aria-hidden="true">·</span>
              <span>ZERO-CLICK PIPELINE</span>
            </div>
            <h2 className="text-xl md:text-2xl font-extrabold text-white">
              ระบบสร้างวิดีโอปักตะกร้าจากลิงก์ตรง & โพสต์โซเชียลอัตโนมัติ
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ทำงานต่อเนื่องอัตโนมัติ: ดึงสินค้าขายดี → Gemini 3.8 Flash เขียนบทพากย์ไทย →
              nano-banana-pro + Veo 3.1 สร้างวิดีโอ → โพสต์ปักตะกร้าลงทุกช่องทาง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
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
                {posts.slice(0, 8).map((post) => (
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

          <div>
            <h4 className="text-xs font-semibold text-slate-400 mb-2.5">
              บันทึกการทำงานของ Auto-Pilot & ระบบคิดคอนเทนต์ AI ล่าสุด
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
