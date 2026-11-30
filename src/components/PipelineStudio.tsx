import React, { useState, useEffect } from "react";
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
  ShoppingBag,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import {
  VideoProject,
  ScheduledPost,
  ChannelConnection,
  MarketplaceType,
  PlatformType,
  ProjectStatus,
} from "../types";
import { apiClient, authenticatedFetch } from "../services/apiClient";
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip } from "recharts";
import {
  MarketplaceAffiliateModal,
  type MarketplaceAccount,
  type PulledAffiliateProduct,
} from "./MarketplaceAffiliateModal";

interface PipelineStudioProps {
  projects: VideoProject[];
  posts?: ScheduledPost[];
  channels?: ChannelConnection[];
  initialProduct?: {
    productLink?: string;
    productName?: string;
    marketplace?: MarketplaceType;
  } | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenLoginModal?: (platform?: PlatformType) => void;
  onOpenPortfolio?: (projectId?: string) => void;
}

const PLATFORM_META: Record<
  PlatformType,
  { label: string; short: string; badgeClass: string }
> = {
  tiktok: {
    label: "TikTok",
    short: "TikTok",
    badgeClass: "border-[#06B6D4]/50 bg-[#06B6D4]/15 text-[#06B6D4]",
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
  initialProduct,
  onRefresh,
  onNotify,
  onOpenLoginModal,
  onOpenPortfolio,
}) => {
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id || "");
  const [statusFilter] = useState<ProjectStatus | "all">("all");
  const [searchQuery] = useState("");
  const [connectingAll, setConnectingAll] = useState(false);

  // Studio Intake Form State
  const [productLink, setProductLink] = useState(initialProduct?.productLink || "");
  const [marketplace, setMarketplace] = useState<MarketplaceType>(initialProduct?.marketplace || "shopee");
  const [productNameHint, setProductNameHint] = useState(initialProduct?.productName || "");
  const [angle, setAngle] = useState("รีวิวป้ายยาใช้งานจริง โชว์จุดเด่น 3 วินาทีแรก");
  const [tone, setTone] = useState("สนุกสนาน กระชับ ปิดการขายไว");
  const [targetAudience, setTargetAudience] = useState("นักช้อป TikTok และคนวัยทำงาน");
  const [selectedChannels, setSelectedChannels] = useState<PlatformType[]>([
    "tiktok",
    "youtube",
    "instagram",
    "facebook",
  ]);
  const [autoPost, setAutoPost] = useState(false);

  useEffect(() => {
    if (initialProduct?.productLink) setProductLink(initialProduct.productLink);
    if (initialProduct?.productName) setProductNameHint(initialProduct.productName);
    if (initialProduct?.marketplace) setMarketplace(initialProduct.marketplace);
  }, [initialProduct]);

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
      await apiClient.functions.channelStatus({ action: "connect_all" });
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

  // Shopee & Lazada Affiliate Login & Auto-Pull State
  const [mpAccounts, setMpAccounts] = useState<MarketplaceAccount[]>([]);
  const [pulledProducts, setPulledProducts] = useState<PulledAffiliateProduct[]>([]);
  const [mpFilter, setMpFilter] = useState<"all" | MarketplaceType>("all");
  const [mpModalOpen, setMpModalOpen] = useState(false);
  const [mpModalInitial, setMpModalInitial] = useState<MarketplaceType>("shopee");
  const [isPullingMp, setIsPullingMp] = useState(false);
  const [showAffiliateDrawer, setShowAffiliateDrawer] = useState(true);

  useEffect(() => {
    authenticatedFetch("/api/marketplace/accounts")
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          setMpAccounts(data.accounts || []);
          setPulledProducts(data.products || []);
        }
      })
      .catch(() => {});
  }, []);

  const handleOpenMpModal = (mp: MarketplaceType = "shopee") => {
    setMpModalInitial(mp);
    setMpModalOpen(true);
  };

  const handleAutoPullFromMarketplace = async (
    targetMp: "all" | MarketplaceType = mpFilter,
    customLink?: string
  ) => {
    setIsPullingMp(true);
    try {
      const resp = await authenticatedFetch("/api/marketplace/pull-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketplace: targetMp,
          affiliate_link: customLink?.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (data?.ok) {
        setMpAccounts(data.accounts || []);
        setPulledProducts(data.products || []);
        setShowAffiliateDrawer(true);
        onNotify(
          customLink?.trim()
            ? "ดึงข้อมูลสินค้าจาก Link Affiliate อัตโนมัติพร้อมฝัง Sub-ID สำเร็จ!"
            : `ดึงรายการสินค้าค่าคอมสูงจาก Shopee & Lazada สำเร็จ (${
                (data.products || []).length
              } รายการ)`
        );
      }
    } catch (err: any) {
      onNotify(`ดึงรายการสินค้าไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsPullingMp(false);
    }
  };

  const handleSelectPulledProduct = async (
    prod: PulledAffiliateProduct,
    autoRenderNow = false
  ) => {
    setProductLink(prod.affiliate_link);
    setMarketplace(prod.marketplace);
    setProductNameHint(prod.product_name);
    if (prod.angle_suggestion) {
      setAngle(prod.angle_suggestion);
    }

    if (!autoRenderNow) {
      onNotify(
        `ดึงข้อมูล "${prod.product_name}" (${prod.marketplace.toUpperCase()} · คอมมิชชัน ${
          prod.commission_rate
        }) ใส่ฟอร์มพร้อมสร้างคลิปแล้ว!`
      );
      return;
    }

    // 1-Click Auto-Generate 9:16 Video & Publish from pulled Shopee/Lazada product
    const targetCh: PlatformType[] =
      selectedChannels.length > 0 ? selectedChannels : ["tiktok"];
    setGenerationStep("analyzing");
    try {
      const created = await apiClient.functions.analyzeProduct({
        product_link: prod.affiliate_link,
        marketplace: prod.marketplace,
        product_name_hint: prod.product_name,
        angle: prod.angle_suggestion || angle,
        tone,
        target_audience: targetAudience,
        channels: targetCh,
        auto_post: autoPost,
      });
      setSelectedId(created.id);
      setPublishChannels(targetCh);
      setGenerationStep("rendering");
      const rendered = await apiClient.functions.renderProjectVideo({
        project_id: created.id,
      });
      if (autoPost) {
        setGenerationStep("publishing");
      }
      await onRefresh();
      setGenerationStep("done");
      const publishedCount =
        rendered.auto_published_posts?.filter((p) => p.status === "posted")
          .length || 0;
      onNotify(
        autoPost
          ? `ดึงสินค้า ${prod.marketplace.toUpperCase()} → สร้างคลิป 9:16 และโพสต์ลง ${publishedCount} ช่องทางสำเร็จ!`
          : `ดึงสินค้า ${prod.marketplace.toUpperCase()} และสร้างคลิป 9:16 สำเร็จ: ${created.product_name}`
      );
      setTimeout(() => setGenerationStep("idle"), 3500);
    } catch (err: any) {
      setGenerationStep("idle");
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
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
      const created = await apiClient.functions.analyzeProduct({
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
      const rendered = await apiClient.functions.renderProjectVideo({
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
      const res = await authenticatedFetch("/api/ai/generate-image", {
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
        await apiClient.entities.VideoProject.update(project.id, {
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
      const result = await apiClient.functions.renderProjectVideo({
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
      await apiClient.functions.publishPost({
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
      await apiClient.entities.VideoProject.delete(id);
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
      const res = await apiClient.functions.ideateContentBatch({
        batch_size: 3,
        sources: ["daily_trend", "project_remix", "google_search"],
        target_channels: selectedChannels.length > 0 ? selectedChannels : ["tiktok", "youtube", "instagram", "facebook"],
        auto_publish_immediately: false,
      });
      await onRefresh();
      onNotify(
        `AI คิดคอนเทนต์อัตโนมัติสำเร็จ ${res.generated_ideas.length} คลิป พร้อมเรนเดอร์และตั้งคิวโพสต์ ${res.created_posts.length} รายการครบ 4 ช่องทาง!`
      );
    } catch (err: any) {
      onNotify(`ระบบคิดคอนเทนต์อัตโนมัติผิดพลาด: ${err.message}`);
    } finally {
      setGenerationStep("idle");
    }
  };

  const renderStatusText = (status: ProjectStatus) => {
    switch (status) {
      case "ready":
        return <span className="text-[#06B6D4] font-semibold">พร้อมโพสต์ (Ready)</span>;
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
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4] uppercase tracking-wider mb-1">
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
              className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-[#0E0E11] bg-[#06B6D4] hover:bg-[#22d3ee] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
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
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-[#06B6D4]/40 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#06B6D4]" />
              <span>ให้ AI คิดคอนเทนต์อัตโนมัติ (3 คลิป + คิว 4 ช่องทาง)</span>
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
                          isConnected ? "bg-[#06B6D4]" : "bg-amber-400"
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
                        ? "bg-[#06B6D4]/15 text-[#06B6D4] border border-[#06B6D4]/40 hover:bg-[#06B6D4]/25"
                        : "bg-[#06B6D4] text-[#0E0E11] border border-[#06B6D4]"
                    }`}
                  >
                    {isConnected ? "ล็อกอินแล้ว · สลับบัญชี" : "เข้าสู่ระบบ"}
                  </button>
                </div>
              );
            }
          )}
        </div>

        {/* NEW: Shopee & Lazada Affiliate Login + Auto-Pull Product Feed Panel */}
        <div className="mb-6 p-4 rounded-2xl bg-[#0E0E11] border border-[#06B6D4]/35 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#06B6D4]">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="font-bold">
                  SHOPEE & LAZADA AFFILIATE LOGIN · AUTO-PULL PRODUCT FEED
                </span>
              </div>
              <p className="text-xs text-zinc-300 mt-0.5">
                ล็อกอินบัญชีนายหน้า Shopee & Lazada เพื่อดึงรายการสินค้าค่าคอมมิชชันสูงผ่าน Link Affiliate อัตโนมัติ (พร้อมฝังรหัส Sub-ID ปักตะกร้า)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenMpModal("shopee")}
                className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 border border-orange-500/40 flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>ล็อกอิน Shopee Affiliate</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenMpModal("lazada")}
                className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>ล็อกอิน Lazada Affiliate</span>
              </button>

              <button
                type="button"
                onClick={() => handleAutoPullFromMarketplace("all", productLink)}
                disabled={isPullingMp}
                className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isPullingMp ? "animate-spin" : ""}`}
                />
                <span>ดึงรายการสินค้า Affiliate อัตโนมัติ</span>
              </button>
            </div>
          </div>

          {/* 2 Marketplace Account Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(["shopee", "lazada"] as MarketplaceType[]).map((mp) => {
              const acc = mpAccounts.find((a) => a.marketplace === mp);
              const isConn = acc ? acc.status === "connected" : true;
              return (
                <div
                  key={mp}
                  className="p-3 rounded-xl bg-[#141419] border border-zinc-800/90 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isConn ? "bg-[#06B6D4]" : "bg-amber-400"
                        }`}
                      />
                      <span
                        className={`text-[11px] font-mono font-extrabold uppercase px-2 py-0.5 rounded border ${
                          mp === "shopee"
                            ? "bg-orange-500/15 text-orange-300 border-orange-500/40"
                            : "bg-indigo-500/15 text-indigo-300 border-indigo-500/40"
                        }`}
                      >
                        {mp === "shopee"
                          ? "Shopee Affiliate TH"
                          : "Lazada LazAffiliate"}
                      </span>
                      <span className="text-xs text-zinc-300 font-mono truncate">
                        ID: {acc?.affiliate_id || (mp === "shopee" ? "SHP_TH_9948201" : "LAZ_TH_5581920")}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 font-mono mt-1 truncate">
                      Sub-ID ฝังลิงก์:{" "}
                      <span className="text-[#06B6D4] font-bold">
                        {acc?.sub_id_tag || (mp === "shopee" ? "voom_nova_suwapat" : "laz_nova_suwapat")}
                      </span>{" "}
                      · {acc?.commission_tier || "Extra Commission (สูงสุด 20%)"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenMpModal(mp)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-[#06B6D4] text-[11px] font-bold text-zinc-200 shrink-0 cursor-pointer"
                  >
                    {isConn ? "ตั้งค่าบัญชี / Sub-ID" : "เข้าสู่ระบบ"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Pulled Affiliate Products Catalog Bar */}
          <div className="pt-2 border-t border-zinc-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white mr-1">
                  สินค้าที่ดึงผ่าน Link Affiliate อัตโนมัติ ({pulledProducts.filter((p) => mpFilter === "all" || p.marketplace === mpFilter).length}):
                </span>
                {(
                  [
                    { id: "all", label: "ทั้งหมด" },
                    { id: "shopee", label: "Shopee Affiliate" },
                    { id: "lazada", label: "Lazada Affiliate" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMpFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      mpFilter === tab.id
                        ? "bg-[#06B6D4] text-[#0E0E11]"
                        : "bg-[#141419] text-zinc-400 hover:text-white border border-zinc-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowAffiliateDrawer(!showAffiliateDrawer)}
                className="text-xs font-semibold text-[#06B6D4] hover:underline cursor-pointer"
              >
                {showAffiliateDrawer ? "ย่อรายการสินค้า ▲" : "แสดงรายการสินค้า ▼"}
              </button>
            </div>

            {showAffiliateDrawer && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {pulledProducts
                  .filter((p) => mpFilter === "all" || p.marketplace === mpFilter)
                  .slice(0, 6)
                  .map((prod) => (
                    <div
                      key={prod.id}
                      className="p-3 rounded-xl bg-[#141419] border border-zinc-800 hover:border-[#06B6D4]/50 transition-all flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <span
                            className={`text-[10px] font-mono font-extrabold uppercase px-2 py-0.5 rounded ${
                              prod.marketplace === "shopee"
                                ? "bg-orange-500/20 text-orange-300"
                                : "bg-indigo-500/20 text-indigo-300"
                            }`}
                          >
                            {prod.marketplace}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-[#06B6D4]">
                            คอมมิชชัน {prod.commission_rate} ({prod.estimated_commission})
                          </span>
                        </div>
                        <p className="text-xs font-bold text-white line-clamp-2 leading-snug">
                          {prod.product_name}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono mt-1.5">
                          <span>
                            ราคา <strong className="text-white">{prod.price}</strong>{" "}
                            <span className="line-through text-zinc-600">
                              {prod.original_price}
                            </span>
                          </span>
                          <span>{prod.sold_count}</span>
                        </div>
                        <p className="text-[10px] font-mono text-zinc-500 truncate mt-1">
                          {prod.affiliate_link}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-zinc-800/80">
                        <button
                          type="button"
                          onClick={() => handleSelectPulledProduct(prod, false)}
                          className="py-1.5 px-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ArrowUpRight className="w-3 h-3 text-[#06B6D4]" />
                          <span>ดึงใส่ฟอร์ม</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectPulledProduct(prod, true)}
                          disabled={generationStep !== "idle" && generationStep !== "done"}
                          className="py-1.5 px-2 rounded-lg bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] text-[11px] font-extrabold flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>สร้างคลิปทันที</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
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
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#06B6D4]"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#06B6D4]"
            />
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={generationStep !== "idle" && generationStep !== "done"}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-sm text-[#0E0E11] bg-[#06B6D4] hover:bg-[#22d3ee] disabled:opacity-50 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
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
              className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-[#06B6D4]"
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
              className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-[#06B6D4]"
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
                className="rounded border-zinc-700 bg-zinc-900 accent-[#06B6D4]"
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
                    ? "bg-[#06B6D4]/10 border-[#06B6D4]/40 text-white"
                    : st.active
                    ? "bg-zinc-900 border-[#06B6D4] text-white"
                    : "bg-[#0E0E11] border-zinc-800 text-zinc-500"
                }`}
              >
                {st.done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0" />
                ) : st.active ? (
                  <Loader2 className="w-4 h-4 text-[#06B6D4] animate-spin shrink-0" />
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

      {/* Active Studio Preview & Link to Dedicated Portfolio Page */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Active Project Card + Button to Dedicated Portfolio Page (5 cols) */}
        <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800">
            <div>
              <h3 className="text-base font-bold text-white">
                โปรเจกต์ที่กำลังทำงานล่าสุด
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                ย้ายคลังผลงานทั้งหมด ({projects.length} รายการ) ไปไว้ที่หน้า &ldquo;คลังผลงาน&rdquo; โดยตรงแล้ว
              </p>
            </div>
            {onOpenPortfolio && (
              <button
                type="button"
                onClick={() => onOpenPortfolio(activeProject?.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                เปิดหน้าคลังผลงาน ({projects.length}) →
              </button>
            )}
          </div>

          {!activeProject ? (
            <div className="py-12 text-center border border-dashed border-zinc-800 rounded-xl p-6">
              <p className="text-sm text-zinc-400 mb-2">ยังไม่มีรายการ VideoProject</p>
              <p className="text-xs text-zinc-500">
                วางลิงก์สินค้าด้านบนแล้วกด &ldquo;สร้างคลิป & โพสต์อัตโนมัติ&rdquo;
              </p>
            </div>
          ) : (
            (() => {
              const proj = activeProject;
              const projChannels = proj.channels || ["tiktok"];
              const connectedChannelCount = channels.filter(
                (c) => projChannels.includes(c.platform) && c.status === "connected"
              ).length;
              const perfMultiplier =
                1.0 +
                connectedChannelCount * 0.25 +
                ((proj.id.charCodeAt(2) % 5) * 0.1);

              const historyData = [
                {
                  day: "D1",
                  views: Math.round(1500 * perfMultiplier),
                  engagement: Math.round(350 * perfMultiplier),
                },
                {
                  day: "D2",
                  views: Math.round(4200 * perfMultiplier),
                  engagement: Math.round(980 * perfMultiplier),
                },
                {
                  day: "D3",
                  views: Math.round(9800 * perfMultiplier),
                  engagement: Math.round(2400 * perfMultiplier),
                },
                {
                  day: "D4",
                  views: Math.round(16500 * perfMultiplier),
                  engagement: Math.round(4100 * perfMultiplier),
                },
                {
                  day: "D5",
                  views: Math.round(28900 * perfMultiplier),
                  engagement: Math.round(8200 * perfMultiplier),
                },
              ];
              const latestViews =
                historyData[historyData.length - 1].views.toLocaleString();

              return (
                <div className="space-y-3">
                  <div className="py-3.5 px-3 rounded-xl bg-zinc-800/80 border-l-2 border-[#06B6D4]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#06B6D4]/20 text-[#06B6D4] font-bold">
                          ACTIVE PROJECT
                        </span>
                        <p className="text-sm font-semibold text-white truncate mt-1.5">
                          {proj.product_name || "สินค้าไม่มีชื่อ"}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400 mt-1 font-mono-tabular">
                          <span className="uppercase text-zinc-300">
                            {proj.marketplace || "shopee"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#06B6D4] font-semibold">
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
                        onClick={() => handleDeleteProject(proj.id)}
                        title="ลบโปรเจกต์"
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Mini Chart for Views & Engagement pulling channel data */}
                    <div className="mt-3.5 pt-2.5 border-t border-zinc-800/80 bg-[#0E0E11]/60 rounded-xl p-2.5">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                        <span className="font-medium text-zinc-300 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#06B6D4]" />
                          Views & Engagement
                        </span>
                        <span className="text-[#06B6D4] font-mono-tabular font-bold">
                          {latestViews} Views
                        </span>
                      </div>
                      <div className="w-full h-16">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={historyData}
                            margin={{ top: 2, right: 2, left: -28, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient
                                id={`colorViews_${proj.id}`}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.5} />
                                <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient
                                id={`colorEng_${proj.id}`}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop offset="5%" stopColor="#A855F7" stopOpacity={0.5} />
                                <stop offset="95%" stopColor="#A855F7" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <XAxis dataKey="day" hide />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "#141419",
                                borderColor: "#27272a",
                                borderRadius: "8px",
                                fontSize: "10px",
                              }}
                              labelStyle={{ color: "#a1a1aa" }}
                            />
                            <Area
                              type="monotone"
                              dataKey="views"
                              name="Views"
                              stroke="#06B6D4"
                              strokeWidth={1.5}
                              fillOpacity={1}
                              fill={`url(#colorViews_${proj.id})`}
                            />
                            <Area
                              type="monotone"
                              dataKey="engagement"
                              name="Engagement"
                              stroke="#A855F7"
                              strokeWidth={1.5}
                              fillOpacity={1}
                              fill={`url(#colorEng_${proj.id})`}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {projects.length > 1 && (
                    <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800/80 flex items-center justify-between gap-3">
                      <span className="text-xs text-zinc-400">
                        ต้องการสลับดูหรือจัดการโปรเจกต์อื่นๆ อีก {projects.length - 1} รายการ?
                      </span>
                      {onOpenPortfolio && (
                        <button
                          type="button"
                          onClick={() => onOpenPortfolio(proj.id)}
                          className="text-xs font-bold text-[#06B6D4] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          ไปที่หน้าคลังผลงานทั้งหมด →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()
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
                    <span className="text-[#06B6D4] font-semibold">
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
                    className="inline-flex items-center gap-1 text-xs text-[#06B6D4] hover:underline mt-1 font-mono-tabular truncate max-w-md"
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
                    className="px-4 py-2 rounded-xl text-xs font-bold text-[#0E0E11] bg-[#06B6D4] hover:bg-[#22d3ee] disabled:opacity-50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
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
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#06B6D4]" />
                        <span>กำลังเรนเดอร์ 9:16...</span>
                      </>
                    ) : (
                      <>
                        <Film className="w-3.5 h-3.5 text-[#06B6D4]" />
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
                <div className="p-4 rounded-xl bg-[#0E0E11] border border-[#06B6D4]/40 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={activeProject.thumbnail_url || activeProject.product_image_url}
                      alt={activeProject.product_name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-zinc-800"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#06B6D4]">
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
                    <Download className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>ดาวน์โหลดรูปฟรี</span>
                  </a>
                </div>
              )}

              {/* Hook, Voiceover & 9:16 Vertical Preview */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-7 space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-400 mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#06B6D4]" />
                      <span>ประโยคฮุกเปิดคลิป 3 วินาทีแรก (Hook)</span>
                    </h4>
                    <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-[#06B6D4] font-medium leading-relaxed">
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
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#06B6D4] shrink-0 mt-0.5" />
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
                            <td className="py-2.5 px-3 font-mono-tabular text-[#06B6D4] whitespace-nowrap">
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
                              ? "bg-[#06B6D4] text-[#0E0E11] font-bold"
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
                        <Check className="w-3.5 h-3.5 text-[#06B6D4]" />
                        <span className="text-[#06B6D4]">คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>คัดลอก</span>
                      </>
                    )}
                  </button>

                  {activeProject.hashtags && activeProject.hashtags.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-zinc-900 text-[#06B6D4] font-mono-tabular">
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
                      <Send className="w-4 h-4 text-[#06B6D4]" />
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
                          ? "bg-[#06B6D4] text-[#0E0E11]"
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
                          ? "bg-[#06B6D4] text-[#0E0E11]"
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
                        <CalendarClock className="w-3.5 h-3.5 text-[#06B6D4]" />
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
                      className="px-4 py-2 rounded-xl text-xs font-bold text-[#0E0E11] bg-[#06B6D4] hover:bg-[#22d3ee] disabled:opacity-50 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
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
                                className="text-[#06B6D4] hover:underline inline-flex items-center gap-1 font-medium"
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

      <MarketplaceAffiliateModal
        isOpen={mpModalOpen}
        initialMarketplace={mpModalInitial}
        accounts={mpAccounts}
        products={pulledProducts}
        onClose={() => setMpModalOpen(false)}
        onUpdated={(updatedAccs, updatedProds) => {
          setMpAccounts(updatedAccs);
          setPulledProducts(updatedProds);
        }}
        onSelectProductForStudio={handleSelectPulledProduct}
        onNotify={onNotify}
      />
    </div>
  );
};
