import React, { useState } from "react";
import {
  Wand2,
  Video,
  Send,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Loader2,
  Link2,
  Sparkles,
  FileText,
  Film,
  Layers,
  Copy,
  Check,
  CalendarClock,
  AlertCircle,
  Zap,
  Image as ImageIcon,
  Download,
  LogIn,
} from "lucide-react";
import {
  VideoProject,
  ScheduledPost,
  ChannelConnection,
  MarketplaceType,
  PlatformType,
  ProjectStatus,
} from "../types";
import { base44Api } from "../services/base44Client";

interface PipelineStudioProps {
  projects: VideoProject[];
  posts?: ScheduledPost[];
  channels?: ChannelConnection[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenLoginModal?: (platform?: PlatformType) => void;
}

const PLATFORM_META: Record<
  PlatformType,
  { label: string; short: string; badgeClass: string }
> = {
  tiktok: {
    label: "TikTok",
    short: "TikTok",
    badgeClass: "border-[#C6F24E]/50 bg-[#C6F24E]/15 text-[#C6F24E]",
  },
  youtube: {
    label: "YouTube Shorts",
    short: "Shorts",
    badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  },
  instagram: {
    label: "IG Reels",
    short: "Reels",
    badgeClass: "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-300",
  },
  facebook: {
    label: "Facebook Page",
    short: "FB Page",
    badgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  },
};

export const PipelineStudio: React.FC<PipelineStudioProps> = ({
  projects,
  posts = [],
  channels = [],
  onRefresh,
  onNotify,
  onOpenLoginModal,
}) => {
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id || "");
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [connectingAll, setConnectingAll] = useState(false);

  // Studio Intake Form State
  const [productLink, setProductLink] = useState("");
  const [marketplace, setMarketplace] = useState<MarketplaceType>("shopee");
  const [productNameHint, setProductNameHint] = useState("");
  const [angle, setAngle] = useState("รีวิวป้ายยาใช้งานจริง โชว์จุดเด่น 3 วินาทีแรก");
  const [tone, setTone] = useState("สนุกสนาน กระชับ ปิดการขายไว");
  const [targetAudience, setTargetAudience] = useState("นักช้อป TikTok และคนวัยทำงาน");
  const [selectedChannels, setSelectedChannels] = useState<PlatformType[]>([
    "tiktok",
    "youtube",
    "instagram",
    "facebook",
  ]);
  const [autoPost, setAutoPost] = useState(true);

  // Generation Progress State
  const [generationStep, setGenerationStep] = useState<
    "idle" | "analyzing" | "rendering" | "publishing" | "done"
  >("idle");
  const [renderingId, setRenderingId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  // ProjectDetail Inspector State
  const [activeCaptionTab, setActiveCaptionTab] = useState<PlatformType>("tiktok");
  const [copiedTab, setCopiedTab] = useState<PlatformType | null>(null);
  const [publishChannels, setPublishChannels] = useState<PlatformType[]>([
    "tiktok",
    "youtube",
    "instagram",
    "facebook",
  ]);
  const [publishMode, setPublishMode] = useState<"now" | "schedule">("now");
  const [scheduleTime, setScheduleTime] = useState("20:30");

  const handleConnectAllChannels = async () => {
    setConnectingAll(true);
    try {
      await base44Api.functions.channelStatus({ action: "connect_all" });
      setSelectedChannels(["tiktok", "youtube", "instagram", "facebook"]);
      setAutoPost(true);
      await onRefresh();
      onNotify(
        "เชื่อมต่อครบทั้ง 4 บัญชี (TikTok, YouTube Shorts, IG Reels, Facebook Page) พร้อมเปิดระบบโพสต์อัตโนมัติทันทีที่สร้างคลิปเสร็จ!"
      );
    } catch (err: any) {
      onNotify(`เชื่อมต่อไม่สำเร็จ: ${err.message}`);
    } finally {
      setConnectingAll(false);
    }
  };

  const filteredProjects = projects.filter((p) => {
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    const matchesSearch =
      !searchQuery ||
      (p.product_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.brand || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.product_link.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const activeProject =
    projects.find((p) => p.id === selectedId) || filteredProjects[0] || null;

  const projectPosts = activeProject
    ? posts.filter((sp) => sp.project_id === activeProject.id)
    : [];

  const toggleChannel = (ch: PlatformType) => {
    setSelectedChannels((prev) =>
      prev.includes(ch) ? prev.filter((item) => item !== ch) : [...prev, ch]
    );
  };

  const togglePublishChannel = (ch: PlatformType) => {
    setPublishChannels((prev) =>
      prev.includes(ch) ? prev.filter((item) => item !== ch) : [...prev, ch]
    );
  };

  // End-to-End Studio Flow: Analyze -> Render 9:16 Video -> Auto-Post to Selected Channels
  const handleAnalyzeProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productLink.trim()) {
      onNotify("กรุณาวางลิงก์สินค้าจาก Shopee, Lazada หรือ TikTok Shop");
      return;
    }

    const targetCh: PlatformType[] =
      selectedChannels.length > 0 ? selectedChannels : ["tiktok"];

    setGenerationStep("analyzing");
    try {
      // Step 1: Analyze Product & Generate Script + Multi-Platform Captions
      const created = await base44Api.functions.analyzeProduct({
        product_link: productLink.trim(),
        marketplace,
        product_name_hint: productNameHint.trim() || undefined,
        angle,
        tone,
        target_audience: targetAudience,
        channels: targetCh,
        auto_post: autoPost,
      });

      setSelectedId(created.id);
      setPublishChannels(targetCh);

      // Step 2: Automatically Render 9:16 Vertical Video (+ Auto-Publish if autoPost is true)
      setGenerationStep("rendering");
      const rendered = await base44Api.functions.renderProjectVideo({
        project_id: created.id,
      });

      if (autoPost) {
        setGenerationStep("publishing");
      }

      await onRefresh();
      setGenerationStep("done");
      setProductLink("");
      setProductNameHint("");

      const publishedCount =
        rendered.auto_published_posts?.filter((p) => p.status === "posted").length || 0;

      onNotify(
        autoPost
          ? `สร้างคลิป 9:16 และโพสต์อัตโนมัติลง ${publishedCount} ช่องทางสำเร็จ: ${created.product_name}`
          : `วิเคราะห์สินค้าและสร้างคลิปแนวตั้ง 9:16 สำเร็จ: ${created.product_name}`
      );
      setTimeout(() => setGenerationStep("idle"), 3500);
    } catch (err: any) {
      setGenerationStep("idle");
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
    }
  };

  // Render or Re-Render 9:16 Video for an existing project
  const [generatingImageId, setGeneratingImageId] = useState<string | null>(null);

  const handleGenerateFreeImage = async (project: VideoProject) => {
    setGeneratingImageId(project.id);
    try {
      const res = await fetch("/api/ai/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `${project.product_name || "สินค้าขายดี"} (${project.brand || "Official"}), ${project.video_prompt || "studio commercial product photo"}`,
          aspect_ratio: "1:1",
          style_preset: "Photorealistic Commercial Studio",
          engine: "free",
        }),
      });
      const data = await res.json();
      if (data.image_url) {
        await base44Api.entities.VideoProject.update(project.id, {
          thumbnail_url: data.image_url,
          product_image_url: data.image_url,
        });
        await onRefresh();
        onNotify(`สร้างรูปสินค้า AI ฟรีสำเร็จด้วย ${data.model}!`);
      }
    } catch (err: any) {
      onNotify(`สร้างรูปไม่สำเร็จ: ${err.message}`);
    } finally {
      setGeneratingImageId(null);
    }
  };

  const handleRenderVideo = async (project: VideoProject) => {
    setRenderingId(project.id);
    try {
      const result = await base44Api.functions.renderProjectVideo({
        project_id: project.id,
      });
      await onRefresh();
      onNotify(
        `สร้างวิดีโอแนวตั้ง 9:16 สำเร็จ (${result.pipeline_stages.video_engine})`
      );
    } catch (err: any) {
      onNotify(`เรนเดอร์ไม่สำเร็จ: ${err.message}`);
    } finally {
      setRenderingId(null);
    }
  };

  // Publish or Schedule from PublishPanel
  const handlePublishPanelSubmit = async (project: VideoProject) => {
    if (publishChannels.length === 0) {
      onNotify("กรุณาเลือกอย่างน้อย 1 ช่องทางสำหรับโพสต์");
      return;
    }
    setPublishingId(project.id);
    try {
      await base44Api.functions.publishPost({
        project_id: project.id,
        platforms: publishChannels,
        scheduled_at: publishMode === "schedule" ? scheduleTime : "ทันที",
        publish_immediately: publishMode === "now",
      });
      await onRefresh();
      onNotify(
        publishMode === "now"
          ? `โพสต์คลิปไปยัง ${publishChannels
              .map((c) => PLATFORM_META[c].short)
              .join(", ")} เรียบร้อยแล้ว`
          : `ตั้งเวลาโพสต์ (${scheduleTime} น.) ลง ${publishChannels
              .map((c) => PLATFORM_META[c].short)
              .join(", ")} เรียบร้อยแล้ว`
      );
    } catch (err: any) {
      onNotify(`โพสต์ไม่สำเร็จ: ${err.message}`);
    } finally {
      setPublishingId(null);
    }
  };

  const handleCopyCaption = async (plat: PlatformType, project: VideoProject) => {
    const rawCaption =
      plat === "youtube"
        ? project.caption_youtube
        : plat === "instagram"
        ? project.caption_instagram
        : plat === "facebook"
        ? project.caption_facebook
        : project.caption_tiktok;
    const tags = project.hashtags?.join(" ") || "";
    const fullText = `${rawCaption || ""}\n\n${tags}`.trim();
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedTab(plat);
      onNotify(`คัดลอกแคปชัน ${PLATFORM_META[plat].label} เรียบร้อยแล้ว`);
      setTimeout(() => setCopiedTab(null), 2000);
    } catch {
      onNotify("ไม่สามารถคัดลอกไปยังคลิปบอร์ดได้");
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await base44Api.entities.VideoProject.delete(id);
      await onRefresh();
      if (selectedId === id) {
        const remaining = projects.filter((p) => p.id !== id);
        setSelectedId(remaining[0]?.id || "");
      }
      onNotify("ลบโปรเจกต์วิดีโอเรียบร้อยแล้ว");
    } catch (err: any) {
      onNotify(`ลบไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleBulkDemoImport = async () => {
    setGenerationStep("analyzing");
    try {
      await base44Api.entities.VideoProject.bulkCreate([
        {
          product_link:
            "https://shopee.co.th/portable-blender-usb-smoothie-cup-i.11029.8841",
          marketplace: "shopee",
          product_name:
            "แก้วปั่นน้ำผลไม้พกพาไร้สาย ใบมีดสแตนเลส 6 แฉก ชาร์จ Type-C",
          brand: "FreshGo Official",
          price: "฿390",
          key_benefits: [
            "ปั่นสมูทตี้ละเอียดใน 30 วินาที",
            "พกพาสะดวก ชาร์จไฟผ่าน USB-C",
          ],
          target_audience: "สายเฮลตี้ คนรักสุขภาพ พนักงานออฟฟิศ",
          tone: "สดใส ป้ายยาไอเท็มสุขภาพ",
          angle: "รีวิวป้ายยาใช้งานจริง",
          hook: "ปั่นสมูทตี้กินเองที่ออฟฟิศได้ง่ายๆ ใน 30 วินาที ไม่ต้องง้อปลั๊กไฟ!",
          voiceover_text:
            "สายเฮลตี้ต้องเลิฟสิ่งนี้ แก้วปั่นพกพาไร้สาย ใส่น้ำแข็งปั่นได้เนียนละเอียด พกใส่กระเป๋าไปทำงานได้สบาย กดสั่งที่ตะกร้าเหลืองซ้ายมือได้เลย!",
          caption_tiktok:
            "แก้วปั่นสมูทตี้พกพาไร้สาย ปั่นละเอียดใน 30 วิ #สายเฮลตี้ #ปักตะกร้า",
          caption_youtube:
            "รีวิวแก้วปั่นพกพาไร้สาย งบ 390 บาท ปั่นน้ำแข็งละเอียดไหม? #Shorts",
          caption_instagram:
            "ไอเท็มสายเฮลตี้ พกไปปั่นสมูทตี้ได้ทุกที่ ชาร์จ Type-C สะดวกมาก",
          caption_facebook:
            "แก้วปั่นน้ำผลไม้พกพาไร้สาย 6 ใบมีดสแตนเลส โปรพิเศษวันนี้",
          hashtags: ["#แก้วปั่นพกพา", "#สายเฮลตี้", "#ปักตะกร้า"],
          channels: ["tiktok", "youtube", "instagram", "facebook"],
          auto_post: true,
          status: "script_ready",
        },
      ]);
      await onRefresh();
      onNotify("นำเข้าสินค้าขายดีเข้าคลัง Affiliate Video Studio เรียบร้อย");
    } catch (err: any) {
      onNotify(`Bulk Import ผิดพลาด: ${err.message}`);
    } finally {
      setGenerationStep("idle");
    }
  };

  const renderStatusText = (status: ProjectStatus) => {
    switch (status) {
      case "ready":
        return <span className="text-[#C6F24E] font-semibold">พร้อมโพสต์ (Ready)</span>;
      case "script_ready":
        return <span className="text-sky-400 font-medium">สคริปต์พร้อม (Script Ready)</span>;
      case "rendering":
        return <span className="text-amber-400 font-medium">กำลังเรนเดอร์ (Rendering)</span>;
      case "analyzing":
        return <span className="text-indigo-400 font-medium">กำลังวิเคราะห์ (Analyzing)</span>;
      case "failed":
        return <span className="text-rose-400 font-medium">ผิดพลาด (Failed)</span>;
    }
  };

  return (
    <div className="space-y-8">
      {/* Studio Intake Panel (Acid-Lime Dark Cinematic Theme) */}
      <section className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#C6F24E] uppercase tracking-wider mb-1">
              <Zap className="w-3.5 h-3.5" />
              <span>VOOM STUDIO · AUTO-GENERATOR & 4-CHANNEL INSTANT PUBLISHER</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              วางลิงก์สินค้า → AI เขียนฮุก/สคริปต์ → สร้างคลิปแนวตั้ง 9:16 → โพสต์อัตโนมัติ 4 ช่องทางทันที
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenLoginModal
                  ? onOpenLoginModal("tiktok")
                  : handleConnectAllChannels()
              }
              className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-[#0E0E11] bg-[#C6F24E] hover:bg-[#d4f76e] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>
                ล็อกอิน / จัดการบัญชีโซเชียล ({channels.filter((c) => c.status === "connected").length}/4 ล็อกอินแล้ว)
              </span>
            </button>

            <button
              type="button"
              onClick={handleBulkDemoImport}
              disabled={generationStep !== "idle"}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#C6F24E]" />
              <span>นำเข้าสินค้าตัวอย่าง</span>
            </button>
          </div>
        </div>

        {/* Live 4-Account Login & Connection Status Bar */}
        <div className="mb-5 p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]).map(
            (plat) => {
              const ch = channels.find((c) => c.platform === plat);
              const isConnected = ch ? ch.status === "connected" : true;
              return (
                <div
                  key={plat}
                  className="px-3 py-2.5 rounded-lg bg-[#141419] border border-zinc-800/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isConnected ? "bg-[#C6F24E]" : "bg-amber-400"
                        }`}
                      />
                      <span className="text-xs font-bold text-white truncate">
                        {PLATFORM_META[plat].label}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 font-mono-tabular truncate mt-0.5">
                      {ch?.account_handle || `@suwapat_${plat}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLoginModal
                        ? onOpenLoginModal(plat)
                        : handleConnectAllChannels()
                    }
                    className={`text-[10px] font-mono-tabular font-bold px-2.5 py-1 rounded shrink-0 transition-colors cursor-pointer ${
                      isConnected
                        ? "bg-[#C6F24E]/15 text-[#C6F24E] border border-[#C6F24E]/40 hover:bg-[#C6F24E]/25"
                        : "bg-[#C6F24E] text-[#0E0E11] border border-[#C6F24E]"
                    }`}
                  >
                    {isConnected ? "ล็อกอินแล้ว · สลับบัญชี" : "เข้าสู่ระบบ"}
                  </button>
                </div>
              );
            }
          )}
        </div>

        <form onSubmit={handleAnalyzeProduct} className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label className="block text-xs text-zinc-400 mb-1.5">
              ลิงก์สินค้า Affiliate (Shopee / Lazada / TikTok Shop) *
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                required
                value={productLink}
                onChange={(e) => setProductLink(e.target.value)}
                placeholder="https://shopee.co.th/product-item..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C6F24E]"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1.5">
              ชื่อสินค้า / จุดขายเน้นพิเศษ (Optional)
            </label>
            <input
              type="text"
              value={productNameHint}
              onChange={(e) => setProductNameHint(e.target.value)}
              placeholder="เช่น พัดลมพกพาไอเย็น 100 ระดับ"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C6F24E]"
            />
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={generationStep !== "idle" && generationStep !== "done"}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-sm text-[#0E0E11] bg-[#C6F24E] hover:bg-[#d4f76e] disabled:opacity-50 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {generationStep !== "idle" && generationStep !== "done" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {generationStep === "analyzing"
                      ? "กำลังเขียนสคริปต์..."
                      : generationStep === "rendering"
                      ? "กำลังเรนเดอร์ 9:16..."
                      : "กำลังโพสต์อัตโนมัติ..."}
                  </span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>สร้างคลิป & โพสต์อัตโนมัติ</span>
                </>
              )}
            </button>
          </div>

          {/* Angle, Tone, and ChannelChips Row */}
          <div className="md:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">
              มุมการนำเสนอ (Angle)
            </label>
            <select
              value={angle}
              onChange={(e) => setAngle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-[#C6F24E]"
            >
              <option value="รีวิวป้ายยาใช้งานจริง โชว์จุดเด่น 3 วินาทีแรก">
                รีวิวป้ายยาใช้งานจริง (3s Hook)
              </option>
              <option value="แก้ปัญหา Pain Point ของลูกค้าแบบตรงจุด">
                แก้ปัญหา Pain Point ตรงจุด
              </option>
              <option value="เปรียบเทียบความคุ้มค่า ก่อนใช้ vs หลังใช้">
                เทียบชัดๆ ก่อนใช้ vs หลังใช้
              </option>
              <option value="Unboxing แกะกล่องโชว์วัสดุพรีเมียม">
                Unboxing แกะกล่องโชว์ดีเทล
              </option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">
              โทนเสียงพากย์ (Voice Tone)
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-[#C6F24E]"
            >
              <option value="สนุกสนาน กระชับ ปิดการขายไว">
                สนุกสนาน กระชับ ปิดการขายไว
              </option>
              <option value="อบอุ่น น่าเชื่อถือ รีวิวเหมือนเพื่อนแนะนำ">
                อบอุ่น น่าเชื่อถือ เหมือนเพื่อนป้ายยา
              </option>
              <option value="ผู้เชี่ยวชาญ วิเคราะห์สเปกคุ้มราคา">
                ผู้เชี่ยวชาญ วิเคราะห์ความคุ้มค่า
              </option>
              <option value="ด่วนจี๋ โปรโมชั่นแฟลชเซลล์จำนวนจำกัด">
                ด่วนจี๋ Flash Sale เร่งตัดสินใจ
              </option>
            </select>
          </div>

          {/* ChannelChips Multi-Select */}
          <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-3 pt-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-zinc-400 mr-1">ช่องทางโพสต์:</span>
              {(["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]).map(
                (ch) => {
                  const active = selectedChannels.includes(ch);
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => toggleChannel(ch)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? PLATFORM_META[ch].badgeClass
                          : "bg-[#0E0E11] text-zinc-500 border-zinc-800 hover:text-zinc-300"
                      }`}
                    >
                      {PLATFORM_META[ch].label}
                    </button>
                  );
                }
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoPost}
                onChange={(e) => setAutoPost(e.target.checked)}
                className="rounded border-zinc-700 bg-zinc-900 accent-[#C6F24E]"
              />
              <span>โพสต์อัตโนมัติทันทีที่เรนเดอร์เสร็จ</span>
            </label>
          </div>
        </form>

        {/* Live 3-Step Generation Progress Bar */}
        {generationStep !== "idle" && (
          <div className="mt-5 pt-4 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                key: "analyzing",
                title: "1. AI วิเคราะห์สินค้า & เขียนสคริปต์",
                desc: "สกัดจุดขาย เขียน Hook และแคปชัน 4 แพลตฟอร์ม",
                done:
                  generationStep === "rendering" ||
                  generationStep === "publishing" ||
                  generationStep === "done",
                active: generationStep === "analyzing",
              },
              {
                key: "rendering",
                title: "2. เรนเดอร์คลิปแนวตั้ง 9:16",
                desc: "สร้างวิดีโอสั้นพร้อมเสียงพากย์ไทยตามซีน",
                done:
                  generationStep === "publishing" || generationStep === "done",
                active: generationStep === "rendering",
              },
              {
                key: "publishing",
                title: "3. ส่งเข้าคิว & โพสต์อัตโนมัติ",
                desc: "เผยแพร่ไปยัง TikTok / Shorts / Reels / FB Page",
                done: generationStep === "done",
                active: generationStep === "publishing",
              },
            ].map((st) => (
              <div
                key={st.key}
                className={`p-3 rounded-xl border flex items-center gap-3 ${
                  st.done
                    ? "bg-[#C6F24E]/10 border-[#C6F24E]/40 text-white"
                    : st.active
                    ? "bg-zinc-900 border-[#C6F24E] text-white"
                    : "bg-[#0E0E11] border-zinc-800 text-zinc-500"
                }`}
              >
                {st.done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#C6F24E] shrink-0" />
                ) : st.active ? (
                  <Loader2 className="w-4 h-4 text-[#C6F24E] animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-zinc-700 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{st.title}</p>
                  <p className="text-[11px] text-zinc-400 truncate">{st.desc}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main Master-Detail Workspace: Left Project Library + Right ProjectDetail Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: VideoProject Library (5 cols) */}
        <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-white">
              คลังผลงาน VideoProject ({filteredProjects.length})
            </h3>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า / แบรนด์..."
              className="px-3 py-1.5 rounded-lg bg-[#0E0E11] border border-zinc-800 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C6F24E] w-44"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0E0E11] rounded-lg border border-zinc-800/80 mb-4">
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "ready", label: "วิดีโอพร้อม" },
                { id: "script_ready", label: "สคริปต์พร้อม" },
                { id: "analyzing", label: "กำลังวิเคราะห์" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-zinc-800 text-[#C6F24E]"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredProjects.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-zinc-800 rounded-xl p-6">
              <p className="text-sm text-zinc-400 mb-2">ยังไม่มีรายการ VideoProject</p>
              <p className="text-xs text-zinc-500">
                วางลิงก์สินค้าด้านบนแล้วกด &ldquo;สร้างคลิป & โพสต์อัตโนมัติ&rdquo;
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {filteredProjects.map((proj) => {
                const isSelected = activeProject?.id === proj.id;
                return (
                  <div
                    key={proj.id}
                    onClick={() => setSelectedId(proj.id)}
                    className={`py-3.5 px-3 -mx-1 rounded-xl transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-zinc-800/80 border-l-2 border-[#C6F24E]"
                        : "hover:bg-zinc-900/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">
                          {proj.product_name || "สินค้าไม่มีชื่อ"}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 mt-1 font-mono-tabular">
                          <span className="uppercase text-zinc-300">
                            {proj.marketplace || "shopee"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C6F24E] font-semibold">
                            {proj.price || "฿990"}
                          </span>
                          <span aria-hidden="true">·</span>
                          {renderStatusText(proj.status)}
                        </div>
                        {proj.channels && proj.channels.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 mt-2">
                            {proj.channels.map((ch) => (
                              <span
                                key={ch}
                                className="text-[10px] font-mono-tabular uppercase px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800"
                              >
                                {PLATFORM_META[ch]?.short || ch}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteProject(proj.id);
                        }}
                        title="ลบโปรเจกต์"
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: ProjectDetail View (Script, CaptionTabs, 9:16 Video, PublishPanel) (7 cols) */}
        <div className="lg:col-span-7 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6">
          {!activeProject ? (
            <div className="py-20 text-center">
              <p className="text-sm text-zinc-400">
                เลือกโปรเจกต์จากคลังด้านซ้ายเพื่อดูตัวอย่างคลิป แคปชัน และแผงโพสต์อัตโนมัติ
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Project Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-800">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono-tabular mb-1">
                    <span>ID: {activeProject.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>แบรนด์: {activeProject.brand || "Official Store"}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C6F24E] font-semibold">
                      ราคา: {activeProject.price || "฿1,990"}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white leading-snug">
                    {activeProject.product_name}
                  </h3>
                  <a
                    href={activeProject.product_link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#C6F24E] hover:underline mt-1 font-mono-tabular truncate max-w-md"
                  >
                    <span>{activeProject.product_link}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleGenerateFreeImage(activeProject)}
                    disabled={generatingImageId === activeProject.id}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-[#0E0E11] bg-[#C6F24E] hover:bg-[#d4f76e] disabled:opacity-50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {generatingImageId === activeProject.id ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>กำลังสร้างรูป AI ฟรี...</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>สร้างรูปสินค้า AI ฟรี</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRenderVideo(activeProject)}
                    disabled={renderingId === activeProject.id}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 disabled:opacity-50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {renderingId === activeProject.id ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6F24E]" />
                        <span>กำลังเรนเดอร์ 9:16...</span>
                      </>
                    ) : (
                      <>
                        <Film className="w-3.5 h-3.5 text-[#C6F24E]" />
                        <span>
                          {activeProject.status === "ready"
                            ? "เรนเดอร์คลิปใหม่ (9:16)"
                            : "สร้างวิดีโอ 9:16"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {(activeProject.thumbnail_url || activeProject.product_image_url) && (
                <div className="p-4 rounded-xl bg-[#0E0E11] border border-[#C6F24E]/40 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={activeProject.thumbnail_url || activeProject.product_image_url}
                      alt={activeProject.product_name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-zinc-800"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#C6F24E]">
                        รูปปกสินค้าจาก voom Free AI Image Studio
                      </p>
                      <p className="text-xs text-zinc-400">
                        พร้อมนำไปใช้ทำปกคลิปปักตะกร้าหรือดาวน์โหลดไปโพสต์ขายสินค้าได้ฟรี
                      </p>
                    </div>
                  </div>
                  <a
                    href={activeProject.thumbnail_url || activeProject.product_image_url}
                    download={`voom-product-${activeProject.id}.png`}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C6F24E]" />
                    <span>ดาวน์โหลดรูปฟรี</span>
                  </a>
                </div>
              )}

              {/* Hook, Voiceover & 9:16 Vertical Preview */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-7 space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-400 mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C6F24E]" />
                      <span>ประโยคฮุกเปิดคลิป 3 วินาทีแรก (Hook)</span>
                    </h4>
                    <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-[#C6F24E] font-medium leading-relaxed">
                      &ldquo;{activeProject.hook || "ยังไม่มี Hook"}&rdquo;
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-zinc-400 mb-1.5 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-sky-400" />
                      <span>บทพากย์ไทยเต็มคลิป (Voiceover Script)</span>
                    </h4>
                    <div className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-zinc-200 leading-relaxed">
                      {activeProject.voiceover_text || "ยังไม่มีบทพากย์"}
                    </div>
                  </div>

                  {activeProject.key_benefits && activeProject.key_benefits.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-zinc-400 mb-2">
                        จุดขายหลักของสินค้า (Key Benefits)
                      </h4>
                      <ul className="space-y-1.5 text-xs text-zinc-300">
                        {activeProject.key_benefits.map((b, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#C6F24E] shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* 9:16 Vertical Video Player */}
                <div className="md:col-span-5 flex flex-col items-center">
                  <div className="w-full max-w-[230px] aspect-[9/16] rounded-2xl overflow-hidden bg-[#0E0E11] border border-zinc-800 relative shadow-xl">
                    {activeProject.video_url ? (
                      <video
                        key={activeProject.video_url}
                        src={activeProject.video_url}
                        controls
                        playsInline
                        loop
                        muted
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center">
                        <Video className="w-8 h-8 text-zinc-600 mb-2" />
                        <p className="text-xs font-semibold text-zinc-300 mb-1">
                          รอการเรนเดอร์คลิป 9:16
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          กดปุ่ม &ldquo;สร้างวิดีโอ 9:16&rdquo; ด้านบนเพื่อสร้างคลิปแนวตั้ง
                        </p>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 font-mono-tabular mt-2">
                    9:16 Vertical · {activeProject.duration || 6}s
                  </p>
                </div>
              </div>

              {/* Script Scenes Breakdown Table */}
              {activeProject.script_scenes && activeProject.script_scenes.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-zinc-400 mb-2.5">
                    โครงสร้างซีนตัดต่อวิดีโอ (Script Scenes)
                  </h4>
                  <div className="overflow-x-auto border border-zinc-800 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-800 bg-[#0E0E11] text-zinc-400">
                          <th className="py-2.5 px-3 font-medium">ซีน</th>
                          <th className="py-2.5 px-3 font-medium">ช่วงเวลา</th>
                          <th className="py-2.5 px-3 font-medium">ภาพ (Visual)</th>
                          <th className="py-2.5 px-3 font-medium">บทพูด (Voiceover)</th>
                          <th className="py-2.5 px-3 font-medium">ข้อความบนจอ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/60">
                        {activeProject.script_scenes.map((scene, idx) => (
                          <tr key={scene.scene_number || idx} className="hover:bg-zinc-900/40">
                            <td className="py-2.5 px-3 font-mono-tabular text-zinc-300">
                              #{scene.scene_number || idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-mono-tabular text-[#C6F24E] whitespace-nowrap">
                              {scene.time || `${scene.duration_seconds}s`}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-300">
                              {scene.visual || scene.visual_description}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-200">
                              {scene.voiceover || scene.voiceover_line}
                            </td>
                            <td className="py-2.5 px-3 text-amber-300 font-medium">
                              {scene.on_screen_text}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CaptionTabs Component (Per-Platform Captions + Copy Button) */}
              <div className="pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-semibold text-zinc-400">
                    แคปชันแยกตามแพลตฟอร์ม & แฮชแท็ก (พร้อมคัดลอก)
                  </span>
                  <div className="flex items-center gap-1 bg-[#0E0E11] p-1 rounded-xl border border-zinc-800">
                    {(["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]).map(
                      (plat) => (
                        <button
                          key={plat}
                          type="button"
                          onClick={() => setActiveCaptionTab(plat)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            activeCaptionTab === plat
                              ? "bg-[#C6F24E] text-[#0E0E11] font-bold"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          {PLATFORM_META[plat].label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-200 leading-relaxed relative">
                  <div className="pr-24">
                    {activeCaptionTab === "tiktok" && activeProject.caption_tiktok}
                    {activeCaptionTab === "youtube" && activeProject.caption_youtube}
                    {activeCaptionTab === "instagram" && activeProject.caption_instagram}
                    {activeCaptionTab === "facebook" && activeProject.caption_facebook}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCaption(activeCaptionTab, activeProject)}
                    className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedTab === activeCaptionTab ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#C6F24E]" />
                        <span className="text-[#C6F24E]">คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>คัดลอก</span>
                      </>
                    )}
                  </button>

                  {activeProject.hashtags && activeProject.hashtags.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-zinc-900 text-[#C6F24E] font-mono-tabular">
                      {activeProject.hashtags.join(" ")}
                    </div>
                  )}
                </div>
              </div>

              {/* PublishPanel Component (Choose Channels + Publish Now or Schedule) */}
              <div className="p-5 rounded-2xl bg-[#0E0E11] border border-zinc-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Send className="w-4 h-4 text-[#C6F24E]" />
                      <span>แผงควบคุมการโพสต์อัตโนมัติ (Multi-Channel Publisher)</span>
                    </h4>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      เลือกแพลตฟอร์มปลายทางเพื่อโพสต์คลิปทันที หรือตั้งเวลาเข้าคิวอัตโนมัติ
                    </p>
                  </div>

                  <div className="flex items-center gap-1 bg-[#141419] p-1 rounded-lg border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setPublishMode("now")}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        publishMode === "now"
                          ? "bg-[#C6F24E] text-[#0E0E11]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      โพสต์ทันที
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublishMode("schedule")}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        publishMode === "schedule"
                          ? "bg-[#C6F24E] text-[#0E0E11]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      ตั้งเวลาโพสต์
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      ["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]
                    ).map((ch) => {
                      const selected = publishChannels.includes(ch);
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => togglePublishChannel(ch)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                            selected
                              ? PLATFORM_META[ch].badgeClass
                              : "bg-[#141419] text-zinc-500 border-zinc-800"
                          }`}
                        >
                          {PLATFORM_META[ch].label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    {publishMode === "schedule" && (
                      <div className="flex items-center gap-1.5 bg-[#141419] border border-zinc-800 rounded-xl px-3 py-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-[#C6F24E]" />
                        <select
                          value={scheduleTime}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          className="bg-transparent text-xs text-white font-mono-tabular focus:outline-none"
                        >
                          <option value="08:00" className="bg-zinc-900">
                            08:00 น.
                          </option>
                          <option value="12:00" className="bg-zinc-900">
                            12:00 น.
                          </option>
                          <option value="18:00" className="bg-zinc-900">
                            18:00 น.
                          </option>
                          <option value="20:30" className="bg-zinc-900">
                            20:30 น. (Prime)
                          </option>
                          <option value="23:00" className="bg-zinc-900">
                            23:00 น.
                          </option>
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handlePublishPanelSubmit(activeProject)}
                      disabled={publishingId === activeProject.id}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-[#0E0E11] bg-[#C6F24E] hover:bg-[#d4f76e] disabled:opacity-50 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {publishingId === activeProject.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>กำลังส่งโพสต์...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {publishMode === "now"
                              ? `โพสต์เลย (${publishChannels.length} ช่องทาง)`
                              : `เข้าคิวเวลา ${scheduleTime} น.`}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* History of Posts for this Project */}
                {projectPosts.length > 0 && (
                  <div className="pt-3 border-t border-zinc-800/80 space-y-2">
                    <p className="text-[11px] font-semibold text-zinc-400">
                      สถานะการโพสต์ของโปรเจกต์นี้ ({projectPosts.length} รายการ):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {projectPosts.map((sp) => (
                        <div
                          key={sp.id}
                          className="p-2.5 rounded-xl bg-[#141419] border border-zinc-800/90 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-tabular uppercase font-bold text-white">
                                {PLATFORM_META[sp.platform]?.short || sp.platform}
                              </span>
                              <span className="text-zinc-500">·</span>
                              <span className="text-[11px] font-mono-tabular text-zinc-400">
                                {sp.scheduled_at}
                              </span>
                            </div>
                            {sp.error && (
                              <p className="text-[11px] text-rose-400 truncate mt-0.5">
                                {sp.error}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0">
                            {sp.status === "posted" && sp.published_url ? (
                              <a
                                href={sp.published_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#C6F24E] hover:underline inline-flex items-center gap-1 font-medium"
                              >
                                <span>โพสต์แล้ว</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : sp.status === "needs_connection" ? (
                              <span className="text-rose-400 inline-flex items-center gap-1">
                                <AlertCircle className="w-3.5 h-3.5" />
                                <span>รอเชื่อมบัญชี</span>
                              </span>
                            ) : (
                              <span className="text-amber-400 font-medium">อยู่ในคิว</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
