import React, { useEffect, useState, useCallback } from "react";
import {
  ArrowRight,
  Video,
  CalendarClock,
  Server,
  Code2,
  CheckCircle2,
  TrendingUp,
  Sparkles,
  Bot,
  HardDrive,
  FlaskConical,
  Box,
  ShieldAlert,
  Lock,
  LogIn,
  GitBranch,
  RefreshCw,
  FolderKanban,
  Clapperboard,
  Settings,
  LayoutDashboard,
  BarChart3,
  Layers,
  ShoppingBag,
  Megaphone,
  Share2,
  CheckSquare,
  Activity,
} from "lucide-react";
import {
  VideoProject,
  ScheduledPost,
  UserRecord,
  ChannelConnection,
  AutoPilotStatus,
  PlatformType,
} from "./types";
import { apiClient } from "./services/apiClient";
import { LandingShowcase } from "./components/LandingShowcase";
import { MasterControlDashboard } from "./components/MasterControlDashboard";
import { AnalyticsPerformanceView } from "./components/AnalyticsPerformanceView";
import { ProductPageShowcase } from "./components/ProductPageShowcase";
import { AutoPilotHub } from "./components/AutoPilotHub";
import { PipelineStudio } from "./components/PipelineStudio";
import { PortfolioLibrary } from "./components/PortfolioLibrary";
import { VerticalSeriesStudio } from "./components/VerticalSeriesStudio";
import { ScheduleQueue } from "./components/ScheduleQueue";
import { FleetAndUsers } from "./components/FleetAndUsers";
import { ApiPlayground } from "./components/ApiPlayground";
import { GoogleDriveManager } from "./components/GoogleDriveManager";
import { AiCreativeSuite } from "./components/AiCreativeSuite";
import { BioscienceVerifier } from "./components/BioscienceVerifier";
import { ProductStage3D } from "./components/ProductStage3D";
import { SocialLoginModal } from "./components/SocialLoginModal";
import { FlyInfrastructureOverview } from "./components/FlyInfrastructureOverview";
import { NovaMediaStudio } from "./components/NovaMediaStudio";
import { SystemHealthMonitor } from "./components/SystemHealthMonitor";
import { SystemSetupModal } from "./components/SystemSetupModal";

// 7 Core Functional Views for VOOM Studio Affiliate
import { DashboardView } from "./components/DashboardView";
import { ProductManagementView } from "./components/ProductManagementView";
import { AiContentStudioView } from "./components/AiContentStudioView";
import { SocialMediaManagementView } from "./components/SocialMediaManagementView";
import { CampaignManagementView } from "./components/CampaignManagementView";
import { AffiliateMissionView } from "./components/AffiliateMissionView";
import { AutoPilotWorkflowView } from "./components/AutoPilotWorkflowView";
import { AnalyticsComprehensiveView } from "./components/AnalyticsComprehensiveView";
import { ProjectOperationsDashboard } from "./components/ProjectOperationsDashboard";
import { CartSummaryView } from "./components/CartSummaryView";
import { CartItem } from "./components/CartItemRow";

type ActiveView =
  | "landing"
  | "dashboard"
  | "product_catalog"
  | "ai_content_studio"
  | "social_media"
  | "campaigns"
  | "missions"
  | "autopilot"
  | "analytics"
  | "project_ops"
  | "products"
  | "pipeline"
  | "series"
  | "portfolio"
  | "schedule"
  | "ai_suite"
  | "drive"
  | "fly_infra"
  | "admin"
  | "stage3d"
  | "media_studio"
  | "cart";

type AdminSubTab = "fly_infra" | "fleet" | "api" | "bioscience" | "stage3d";

const INITIAL_DEMO_PROJECTS: VideoProject[] = [
  {
    id: "vp_8849201a",
    product_link: "https://shopee.co.th/brass-artisan-pot-thai-kitchen-i.284910.99412",
    marketplace: "shopee",
    product_name: "หม้อทองเหลืองแท้ตีมือ 2 หู สำหรับต้มและแกงไทยโบราณ",
    brand: "Siam Brass Craft",
    price: "฿1,990",
    key_benefits: [
      "กระจายความร้อนสม่ำเสมอ ร้อนไว ประหยัดไฟ",
      "งานตีมือช่างไทยแท้ หนาพิเศษ ทนทานนานนับสิบปี",
      "ทำอาหารคาวและขนมไทยได้หอมอร่อย ไม่ติดก้นหม้อ",
    ],
    target_audience: "คนรักการทำอาหารไทย คาเฟ่ขนมไทย และแม่บ้านยุคใหม่",
    tone: "อบอุ่น น่าเชื่อถือ ป้ายยาของใช้ในครัวคุณภาพพรีเมียม",
    hook: "ใครชอบทำแกงหรือขนมไทย ต้องดูหม้อทองเหลืองแท้ตีมือใบนี้เลย กระจายความร้อนดีมาก!",
    voiceover_text:
      "ไม่ต้องเหนื่อยขัดหม้อดำอีกต่อไป แค่เปลี่ยนมาใช้หม้อทองเหลืองแท้ตีมือใบนี้ ร้อนไว กระจายความร้อนทั่วถึง ต้มแกงก็หอม ทำขนมไทยก็ไม่ติดก้นหม้อ กดสั่งที่ตะกร้าเหลืองซ้ายมือได้เลยวันนี้มีโปรส่งฟรี!",
    video_prompt:
      "Close-up cinematic shot of a Thai creator holding a gleaming handcrafted golden brass cooking pot in a sunlit modern kitchen, warm steam rising, 9:16 vertical video.",
    caption_tiktok:
      "ไม่ต้องเหนื่อยแพ็คของ แค่ใช้ระบบนี้ดึงคลิปมาตัดต่อใหม่พร้อมปักตะกร้าให้เลย หม้อทองเหลืองแท้ตีมือ #ปักตะกร้า #นายหน้าTikTok #ของใช้ในครัว #Shopeeป้ายยา",
    hashtags: ["#ปักตะกร้า", "#นายหน้าTikTok", "#ของใช้ในครัว", "#รีวิวของดีบอกต่อ"],
    video_url: "https://assets.mixkit.co/videos/preview/mixkit-woman-cooking-in-a-bright-kitchen-42425-large.mp4",
    channels: ["tiktok", "youtube", "instagram"],
    auto_post: false,
    status: "ready",
    created_date: "2026-10-30T08:15:00Z",
    updated_date: "2026-10-30T08:18:22Z",
  },
  {
    id: "vp_7721904b",
    product_link: "https://www.lazada.co.th/products/ergonomic-mesh-chair-pro-i4910283.html",
    marketplace: "lazada",
    product_name: "เก้าอี้สุขภาพ Ergonomic รองรับสรีระ ปรับเอน 135 องศา ตาข่ายระบายอากาศ",
    brand: "ErgoWork Thailand",
    price: "฿3,490",
    key_benefits: [
      "Lumbar Support ปรับระดับดันหลังส่วนล่าง ลดปวดเอว",
      "ผ้าตาข่าย Korean Mesh ระบายอากาศ นั่งนานไม่ร้อน",
      "ที่วางแขน 3D และที่พักเท้าพับเก็บได้ในตัว",
    ],
    target_audience: "ชาวออฟฟิศ Work From Home สายเขียนโค้ด และเกมเมอร์",
    tone: "กระชับ ทันสมัย แก้ปัญหาปวดหลังตรงจุด",
    hook: "นั่งทำงานวันละ 8 ชั่วโมงแล้วปวดหลังอยู่ใช่ไหม? เปลี่ยนเก้าอี้ตัวเดียวจบ!",
    voiceover_text:
      "ชาวออฟฟิศที่นั่งหน้าคอมนานๆ จนปวดเอว ต้องลองเก้าอี้ Ergonomic ตัวนี้เลย มี Lumbar Support ดันหลังตรงจุด ผ้าตาข่ายระบายอากาศไม่ร้อนหลัง เอนนอนพักสายตาได้ถึง 135 องศา กดตะกร้าซ้ายมือได้เลย!",
    video_prompt:
      "Modern home office desk setup with Thai creator reclining comfortably on a sleek black ergonomic chair with lumbar support, 9:16 vertical video.",
    caption_tiktok:
      "ใครทำงานหน้าคอมทั้งวันแล้วปวดหลังปวดเอว ต้องจัดเก้าอี้สุขภาพตัวนี้เลย นั่งสบายมาก #เก้าอี้เพื่อสุขภาพ #WorkFromHome #ของดีบอกต่อ #Lazadaป้ายยา",
    hashtags: ["#เก้าอี้เพื่อสุขภาพ", "#WorkFromHome", "#ปักตะกร้า", "#LazadaTH"],
    video_url: "https://assets.mixkit.co/videos/preview/mixkit-man-working-on-his-laptop-308-large.mp4",
    channels: ["tiktok", "facebook"],
    auto_post: false,
    status: "ready",
    created_date: "2026-10-30T09:20:00Z",
    updated_date: "2026-10-30T09:24:10Z",
  },
];

const INITIAL_DEMO_CHANNELS: ChannelConnection[] = [
  {
    id: "ch_01",
    platform: "tiktok",
    account_handle: "@thai_kitchen_living (ครัวไทยแม่บ้าน)",
    avatar_url: "/src/assets/images/avatar_alpha_account_1793450029762.jpg",
    status: "connected",
    proxy_region: "Bangkok (AIS Fiber)",
    daily_limit: 6,
    posts_today: 0,

  },
  {
    id: "ch_02",
    platform: "tiktok",
    account_handle: "@ergowork_official (รีวิวโต๊ะคอมชาวออฟฟิศ)",
    avatar_url: "/src/assets/images/avatar_beta_account_1793450029403.jpg",
    status: "connected",
    proxy_region: "Chiang Mai (True Giga)",
    daily_limit: 6,
    posts_today: 0,

  },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("products");
  const [portfolioInitialTab, setPortfolioInitialTab] = useState<
    "projects" | "firestore"
  >("projects");
  const [portfolioSelectedProjectId, setPortfolioSelectedProjectId] = useState<
    string | undefined
  >(undefined);
  const [navigationPayload, setNavigationPayload] = useState<any>(null);
  const [adminSubTab, setAdminSubTab] = useState<AdminSubTab>("fly_infra");
  const [projects, setProjects] = useState<VideoProject[]>(INITIAL_DEMO_PROJECTS);
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [channels, setChannels] = useState<ChannelConnection[]>(INITIAL_DEMO_CHANNELS);
  const [autoPilot, setAutoPilot] = useState<AutoPilotStatus>({
    enabled: false,
    interval_seconds: 180,
    total_cycles_completed: 0,
    total_videos_rendered: 0,
    total_posts_published: 0,
    recent_logs: [],
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [loginModalPlatform, setLoginModalPlatform] =
    useState<PlatformType>("tiktok");

  const [cartItems, setCartItems] = useState<CartItem[]>([
    {
      id: "cart_item_1",
      product: {
        id: "prod_01",
        product_name: "หม้อทองเหลืองแท้ตีมือ 2 หู สำหรับต้มและแกงไทยโบราณ",
        marketplace: "shopee",
        price: "฿1,990",
        image_url: "",
        estimated_commission_thb: 199,
      },
      quantity: 1,
      marketplace: "shopee",
    },
  ]);

  const handleAddToCart = useCallback((product: any) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          id: `cart_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          product: {
            id: product.id || `prod_${Date.now()}`,
            product_name: product.product_name || product.name || "สินค้า Affiliate",
            marketplace: product.marketplace || "shopee",
            price: product.price || "฿990",
            image_url: product.image_url || product.video_url || "",
            estimated_commission_thb: product.estimated_commission_thb || 75,
          },
          quantity: 1,
          marketplace: product.marketplace || "shopee",
        },
      ];
    });
    setToastMessage("เพิ่มสินค้าลงในตะกร้าสำเร็จ!");
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const handleUpdateCartQuantity = useCallback((id: string, quantity: number) => {
    setCartItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantity } : i)));
  }, []);

  const handleRemoveCartItem = useCallback((id: string) => {
    setCartItems((prev) => prev.filter((i) => i.id !== id));
    setToastMessage("ลบสินค้าออกจากตะกร้าแล้ว");
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
    setToastMessage("ล้างตะกร้าสินค้าทั้งหมดแล้ว");
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const handleNavigateTo = useCallback((view: string, payload?: any) => {
    if (payload !== undefined) {
      setNavigationPayload(payload);
    }
    if (view === "fleet" || view === "api" || view === "fly_infra") {
      setAdminSubTab(view as AdminSubTab);
      setActiveView("admin");
    } else {
      setActiveView(view as ActiveView);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenLoginModal = useCallback((plat: PlatformType = "tiktok") => {
    setLoginModalPlatform(plat);
    setLoginModalOpen(true);
  }, []);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const [gitInfo, setGitInfo] = useState<{
    branch: string;
    commit_hash: string;
    tracked_files_count: number;
  } | null>(null);
  const [isSyncingGit, setIsSyncingGit] = useState(false);

  const loadAllData = useCallback(async () => {
    try {
      const [projList, postList, userList, channelRes, apStatus, gitRes] =
        await Promise.all([
          apiClient.entities.VideoProject.list({ sort_by: "-created_date" }).catch(() => null),
          apiClient.entities.ScheduledPost.list({ sort_by: "-created_date" }).catch(() => null),
          apiClient.entities.User.list().catch(() => null),
          apiClient.functions.channelStatus({}).catch(() => null),
          apiClient.functions.autoPilotStatus().catch(() => null),
          fetch("/api/git/status")
            .then((r) => r.json())
            .catch(() => null),
        ]);
      if (Array.isArray(projList) && projList.length > 0) setProjects(projList);
      if (Array.isArray(postList)) setPosts(postList);
      if (Array.isArray(userList) && userList.length > 0) setUsers(userList);
      if (channelRes?.channels && channelRes.channels.length > 0) setChannels(channelRes.channels);
      if (apStatus) setAutoPilot(apStatus);
      if (gitRes?.git) {
        setGitInfo(gitRes.git);
      }
    } catch (err) {
      console.error("Failed to load initial data:", err);
    }
  }, []);

  const handleSyncGit = useCallback(async () => {
    setIsSyncingGit(true);
    try {
      const resp = await fetch("/api/git/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await resp.json();
      if (data?.git) {
        setGitInfo(data.git);
      }
      await loadAllData();
      notify(
        `อัปเดตข้อมูลจาก Git (${data?.git?.branch || "main"} @ ${
          data?.git?.commit_hash || "HEAD"
        }) สำเร็จ (${data?.synced_state?.total_video_projects ?? data?.synced_from_base44?.total_video_projects ?? projects.length} โปรเจกต์)`
      );
    } catch {
      notify("ไม่สามารถซิงค์ข้อมูลจาก Git ได้");
    } finally {
      setIsSyncingGit(false);
    }
  }, [loadAllData, notify, projects.length]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleEnterWorkspace = (
    tab: "pipeline" | "schedule" | "fleet" | "api" = "pipeline"
  ) => {
    if (tab === "fleet" || tab === "api") {
      setAdminSubTab(tab);
      setActiveView("admin");
    } else {
      setActiveView(tab);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Full-bleed 100vw x 100vh 3D Product Showcase Stage (launched from Admin Console or Footer)
  if (activeView === "stage3d") {
    return (
      <ProductStage3D
        onExitFullscreen={() => {
          setAdminSubTab("fleet");
          setActiveView("admin");
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#07080F] text-[#F7F6F2] flex flex-col relative overflow-hidden">
      {/* Volumetric Cosmic Ambient Glows for Depth */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-indigo-600/15 blur-[150px]" />
      <div className="pointer-events-none absolute top-1/3 -right-40 w-[500px] h-[500px] rounded-full bg-cyan-600/15 blur-[150px]" />
      <div className="pointer-events-none absolute bottom-10 left-1/3 w-[700px] h-[700px] rounded-full bg-violet-600/15 blur-[180px]" />
      {/* Project Nova Ecosystem Top Ticker */}
      <div className="bg-gradient-to-r from-violet-950 via-indigo-950 to-slate-950 border-b border-indigo-500/20 px-6 py-1.5 text-[11px] text-indigo-200 flex items-center justify-between font-mono">
        <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap">
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30">PROJECT NOVA</span>
          <span className="text-zinc-500">/</span>
          <span className="text-slate-300">Nova Ecosystem Cloud · Service Node #07 (VOOM AI TikTok Affiliate Engine)</span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-emerald-400 font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Nova Neural Grid: Online</span>
        </div>
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-[31px] z-40 bg-[#0E0E11]/95 backdrop-blur-md border-b border-zinc-800/80">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView("pipeline");
            }}
            className="flex items-center gap-2 text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0 group"
          >
            <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-[#06B6D4] bg-clip-text text-transparent group-hover:opacity-90 transition-opacity">
              NOVA // VOOM
            </span>
            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-950 text-cyan-300 border border-indigo-500/30">
              Nova OS
            </span>
          </a>

          {/* Zone 2: Concise navigation links for 7 Core Sections */}
          <nav className="hidden md:flex items-center gap-4 text-sm font-medium text-zinc-400 overflow-x-auto no-scrollbar">
            <a
              href="#dashboard"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("dashboard");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "dashboard"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              แดชบอร์ดภาพรวม
            </a>
            <a
              href="#product_catalog"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("product_catalog");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "product_catalog"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              จัดการสินค้า
            </a>
            <a
              href="#ai_content_studio"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("ai_content_studio");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "ai_content_studio"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              AI Content Studio
            </a>
            <a
              href="#social_media"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("social_media");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "social_media"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              โซเชียลมีเดีย
            </a>
            <a
              href="#campaigns"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("campaigns");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "campaigns"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              แคมเปญ
            </a>
            <a
              href="#missions"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("missions");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "missions"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              Affiliate Missions
            </a>
            <a
              href="#autopilot"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("autopilot");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "autopilot"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              Auto-Pilot & คิวอนุมัติ
            </a>
            <a
              href="#analytics"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("analytics");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "analytics"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              วิเคราะห์ผล & ROI
            </a>
            <a
              href="#products"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("products");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "products"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              หน้าผลิตภัณฑ์ (4 ระบบ)
            </a>
            <a
              href="#studio"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("pipeline");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "pipeline"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4]"
                  : ""
              }`}
            >
              Video Studio
            </a>
            <a
              href="#project_ops"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("project_ops");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "project_ops"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4] font-bold"
                  : ""
              }`}
            >
              Project Operations
            </a>
            <a
              href="#admin"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("admin");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "admin"
                  ? "text-[#06B6D4] underline underline-offset-8 decoration-[#06B6D4]"
                  : ""
              }`}
            >
              Admin Console
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() =>
                setActiveView(activeView === "landing" ? "pipeline" : "landing")
              }
              className="px-4 py-2 text-xs font-bold text-[#0E0E11] bg-[#06B6D4] hover:bg-[#22d3ee] rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {activeView === "landing" ? "เข้าสู่สตูดิโอสร้างคลิป" : "ดูหน้า Showcase"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-[#141419] border border-[#06B6D4]/60 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content Area */}
      {activeView === "landing" ? (
        <LandingShowcase
          onEnterWorkspace={handleEnterWorkspace}
          projects={projects}
          channels={channels}
        />
      ) : (
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-8">
          {/* Workspace Sub-Navigation & Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-zinc-800/80">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
                <span className="text-[#06B6D4] font-semibold">VOOM ENGINE 3.0</span>
                <span aria-hidden="true">·</span>
                <span>AUTO-PILOT: {autoPilot.enabled ? "ACTIVE" : "PAUSED"}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#06B6D4] flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>SAFETY GATE: QUEUE-ONLY ({projects.length} PROJECTS)</span>
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleSyncGit}
                  disabled={isSyncingGit}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 hover:border-[#06B6D4] transition-colors cursor-pointer"
                >
                  <GitBranch className="w-3 h-3 text-[#06B6D4]" />
                  <span>
                    {gitInfo?.commit_hash
                      ? `${gitInfo.branch}:${gitInfo.commit_hash} (${gitInfo.tracked_files_count} files)`
                      : "Git Sync"}
                  </span>
                  <RefreshCw
                    className={`w-3 h-3 text-[#06B6D4] ${isSyncingGit ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
              <h1 className="text-2xl font-extrabold text-white mt-1">
                voom — สตูดิโอสร้างคลิป Affiliate & โพสต์อัตโนมัติ 4 แพลตฟอร์ม
              </h1>
            </div>

            {/* Interactive Creator Workspace Switcher */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#141419] border border-zinc-800 rounded-xl">
              <button
                onClick={() => setActiveView("dashboard")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "dashboard"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>แดชบอร์ดภาพรวม</span>
              </button>

              <button
                onClick={() => setActiveView("product_catalog")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "product_catalog"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>จัดการสินค้า & Deep Link</span>
              </button>

              <button
                onClick={() => setActiveView("cart")}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "cart"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "bg-zinc-900 text-[#06B6D4] border border-[#06B6D4]/40 hover:border-[#06B6D4]"
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>ตะกร้า ({cartItems.reduce((s, i) => s + i.quantity, 0)})</span>
              </button>

              <button
                onClick={() => setActiveView("ai_content_studio")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "ai_content_studio"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>AI Content Studio</span>
              </button>

              <button
                onClick={() => setActiveView("social_media")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "social_media"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>โซเชียลมีเดีย (4 ช่องทาง)</span>
              </button>

              <button
                onClick={() => setActiveView("campaigns")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "campaigns"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>จัดการแคมเปญ</span>
              </button>

              <button
                onClick={() => setActiveView("missions")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "missions"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Affiliate Missions</span>
              </button>

              <button
                onClick={() => setActiveView("autopilot")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "autopilot"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Pilot & คิวอนุมัติ</span>
              </button>

              <button
                onClick={() => setActiveView("analytics")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "analytics"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>วิเคราะห์ผล & ROI</span>
              </button>

              <button
                onClick={() => setActiveView("project_ops")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "project_ops"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Project Operations</span>
              </button>

              <div className="h-5 w-px bg-zinc-800 mx-0.5 hidden sm:block" />

              <button
                onClick={() => setActiveView("products")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "products"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Showcase (4 ระบบ)</span>
              </button>

              <button
                onClick={() => setActiveView("pipeline")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "pipeline"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>สตูดิโอสร้างคลิป</span>
              </button>

              <button
                onClick={() => setActiveView("series")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "series"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>ทำซีรีส์แนวตั้ง (9:16)</span>
              </button>

              <button
                onClick={() => {
                  setPortfolioInitialTab("projects");
                  setActiveView("portfolio");
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "portfolio"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5" />
                <span>คลังผลงาน ({projects.length})</span>
              </button>

              <button
                onClick={() => setActiveView("schedule")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "schedule"
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>คิวโพสต์ ({posts.length})</span>
              </button>

              <div className="h-5 w-px bg-zinc-800 mx-0.5 hidden sm:block" />

              <button
                onClick={() => handleOpenLoginModal("tiktok")}
                className="px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-[#0E0E11] text-white border border-zinc-700 hover:border-[#06B6D4]"
              >
                <LogIn className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>
                  ล็อกอิน ({channels.filter((c) => c.status === "connected").length}/4)
                </span>
              </button>

              <button
                onClick={() => setSetupModalOpen(true)}
                className="px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-[#0E0E11] text-emerald-300 border border-emerald-500/40 hover:border-emerald-400"
              >
                <Settings className="w-3.5 h-3.5 text-emerald-400" />
                <span>ตั้งค่าระบบ</span>
              </button>

              <button
                onClick={() => setActiveView("admin")}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  activeView === "admin"
                    ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                    : "bg-[#0E0E11] text-[#06B6D4] border-[#06B6D4]/40 hover:border-[#06B6D4]"
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Admin (5)</span>
              </button>
            </div>
          </div>

          {/* 1. Dashboard View (Business Overview, Revenue, CVR, Active Campaigns) */}
          {activeView === "dashboard" && (
            <DashboardView
              projects={projects}
              posts={posts}
              channels={channels}
              autoPilot={autoPilot}
              onNavigateTo={handleNavigateTo}
              onNotify={notify}
            />
          )}

          {/* 2. Product Management View (Catalog, Deep Links, Commission) */}
          {activeView === "product_catalog" && (
            <ProductManagementView
              onNavigateTo={handleNavigateTo}
              onNotify={notify}
              onAddToCart={handleAddToCart}
            />
          )}

          {/* Cart & Checkout View */}
          {activeView === "cart" && (
            <div className="space-y-6">
              <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-6">
                <div className="flex items-center justify-between pb-4 mb-6 border-b border-zinc-800">
                  <div>
                    <h2 className="text-xl font-extrabold text-white">ตะกร้าสินค้า & ระบบชำระเงิน Affiliate</h2>
                    <p className="text-xs text-zinc-400 mt-1">
                      จัดการรายการสินค้า ปรับจำนวนสินค้า ตรวจสอบส่วนลดตาม Marketplace (Shopee / Lazada) และคำนวณค่าคอมมิชชั่น
                    </p>
                  </div>
                </div>
                <CartSummaryView
                  items={cartItems}
                  onUpdateQuantity={handleUpdateCartQuantity}
                  onRemove={handleRemoveCartItem}
                  onClearCart={handleClearCart}
                  onCheckoutComplete={(order) => {
                    notify(`สั่งซื้อสำเร็จ! หมายเลขคำสั่งซื้อ ${order.order_id}`);
                  }}
                  onClose={() => setActiveView("product_catalog")}
                />
              </div>
            </div>
          )}

          {/* 3. AI Content Studio View (Multi-angle Scripts, Captions, Scene Breakdown) */}
          {activeView === "ai_content_studio" && (
            <AiContentStudioView
              initialProductName={navigationPayload?.productName}
              initialMarketplace={navigationPayload?.marketplace}
              initialSellingPoints={navigationPayload?.sellingPoints}
              onNavigateTo={handleNavigateTo}
              onNotify={notify}
            />
          )}

          {/* 4. Social Media Management View (TikTok, Instagram, YouTube, Facebook & Calendar) */}
          {activeView === "social_media" && (
            <SocialMediaManagementView
              scheduledPosts={posts}
              channels={channels}
              onOpenLoginModal={handleOpenLoginModal}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}

          {/* 5. Campaign Management View (Lifecycle, Goals, ROI) */}
          {activeView === "campaigns" && (
            <CampaignManagementView
              onNavigateTo={handleNavigateTo}
              onNotify={notify}
            />
          )}

          {activeView === "missions" && <AffiliateMissionView onNotify={notify} />}

          {/* 6. Auto-Pilot Workflow & Approval Queue View (Safety Gate, 9:16 Preview, Execution History) */}
          {activeView === "autopilot" && (
            <AutoPilotWorkflowView
              autoPilot={autoPilot}
              projects={projects}
              posts={posts}
              onRefresh={loadAllData}
              onNavigateTo={handleNavigateTo}
              onNotify={notify}
            />
          )}

          {/* 7. Comprehensive Analytics View (Clicks, Conversion, Hourly, CSV Export) */}
          {activeView === "analytics" && (
            <AnalyticsComprehensiveView
              onNavigateTo={handleNavigateTo}
              onNavigateToStudio={() => handleNavigateTo("pipeline")}
              onNotify={notify}
            />
          )}

          {/* Project Operations Dashboard */}
          {activeView === "project_ops" && (
            <ProjectOperationsDashboard
              onNotify={notify}
              onNavigateTo={handleNavigateTo}
            />
          )}

          {/* Showcase Section: Product Page Showcase (4 ระบบ) */}
          {activeView === "products" && (
            <ProductPageShowcase
              onNavigateTo={handleNavigateTo}
              onNotify={notify}
            />
          )}

          {activeView === "pipeline" && (
            <PipelineStudio
              projects={projects}
              posts={posts}
              channels={channels}
              initialProduct={navigationPayload}
              onRefresh={loadAllData}
              onNotify={notify}
              onOpenLoginModal={handleOpenLoginModal}
              onOpenPortfolio={(projectId) => {
                setPortfolioInitialTab("projects");
                setPortfolioSelectedProjectId(projectId);
                setActiveView("portfolio");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {activeView === "series" && (
            <VerticalSeriesStudio
              onRefresh={loadAllData}
              onNotify={notify}
              onOpenPortfolio={() => {
                setPortfolioInitialTab("projects");
                setActiveView("portfolio");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {activeView === "portfolio" && (
            <PortfolioLibrary
              projects={projects}
              posts={posts}
              channels={channels}
              initialTab={portfolioInitialTab}
              initialSelectedProjectId={portfolioSelectedProjectId}
              onRefresh={loadAllData}
              onNotify={notify}
              onGoToStudio={() => setActiveView("pipeline")}
              onGoToMediaStudio={() => setActiveView("media_studio")}
            />
          )}

          {activeView === "schedule" && (
            <ScheduleQueue
              posts={posts}
              projects={projects}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}

          {/* Legacy AutoPilot Engine Monitor */}
          {activeView === ("autopilot_hub" as any) && (
            <AutoPilotHub
              autoPilot={autoPilot}
              projects={projects}
              posts={posts}
              channels={channels}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}

          {activeView === "ai_suite" && <AiCreativeSuite onNotify={notify} />}

          {activeView === "drive" && (
            <GoogleDriveManager projects={projects} onNotify={notify} />
          )}

          {activeView === "fly_infra" && (
            <FlyInfrastructureOverview onNotify={notify} />
          )}

          {activeView === "media_studio" && (
            <NovaMediaStudio
              onNotify={notify}
              onOpenPortfolio={() => {
                setPortfolioInitialTab("firestore");
                setActiveView("portfolio");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {/* Dedicated Admin Control Center grouping Fly.io MCP Overview, Fleet (4), Base44 SDK, Bioscience Lab, and 3D Stage */}
          {activeView === "admin" && (
            <div className="space-y-6">
              {/* System Health Monitor Overlay */}
              <SystemHealthMonitor onNotify={notify} />

              {/* Admin Section Header & Sub-Navigation */}
              <div className="bg-[#141419] border border-[#06B6D4]/35 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-zinc-800">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4] mb-1">
                      <Lock className="w-3.5 h-3.5" />
                      <span>VOOM ADMIN CONTROL CENTER · SYSTEM & SPECIALIST TOOLS</span>
                    </div>
                    <h2 className="text-xl font-extrabold text-white">
                      ส่วนผู้ดูแลระบบ (Admin Console) — Fly.io MCP Overview, ช่องทาง, Base44 SDK, ห้องแล็บ & 3D Stage
                    </h2>
                    <p className="text-xs text-zinc-400 mt-1">
                      รวมเครื่องมือระดับผู้ดูแลระบบและนักพัฒนาไว้ในจุดเดียว: Fly.io Infrastructure Overview, Fleet ({channels.length}), Base44 SDK, Bioscience Lab และ 3D Stage
                    </p>
                  </div>

                  <div className="px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs font-mono-tabular text-zinc-300 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#06B6D4]" />
                    <span>ADMIN: {users[0]?.email || "Admin"}</span>
                  </div>
                </div>

                {/* 5 Admin Module Switcher Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <button
                    type="button"
                    onClick={() => setAdminSubTab("fly_infra")}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      adminSubTab === "fly_infra"
                        ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                        : "bg-[#0E0E11] text-white border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold">
                        <Server className="w-4 h-4 shrink-0" />
                        <span>Fly.io Overview</span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          adminSubTab === "fly_infra" ? "text-[#0E0E11]/80 font-medium" : "text-zinc-400"
                        }`}
                      >
                        Read-only MCP · voom-studio-affiliate
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded font-bold ${
                        adminSubTab === "fly_infra"
                          ? "bg-[#0E0E11] text-[#06B6D4]"
                          : "bg-zinc-900 text-[#06B6D4]"
                      }`}
                    >
                      MCP RO
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdminSubTab("fleet")}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      adminSubTab === "fleet"
                        ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                        : "bg-[#0E0E11] text-white border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold">
                        <Server className="w-4 h-4 shrink-0" />
                        <span>Fleet ({channels.length})</span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          adminSubTab === "fleet" ? "text-[#0E0E11]/80 font-medium" : "text-zinc-400"
                        }`}
                      >
                        จัดการ OAuth 4 ช่องทาง & สิทธิ์ผู้ใช้งาน
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded font-bold ${
                        adminSubTab === "fleet"
                          ? "bg-[#0E0E11] text-[#06B6D4]"
                          : "bg-zinc-900 text-[#06B6D4]"
                      }`}
                    >
                      MODULE 01
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdminSubTab("api")}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      adminSubTab === "api"
                        ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                        : "bg-[#0E0E11] text-white border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold">
                        <Code2 className="w-4 h-4 shrink-0" />
                        <span>Base44 SDK</span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          adminSubTab === "api" ? "text-[#0E0E11]/80 font-medium" : "text-zinc-400"
                        }`}
                      >
                        ทดสอบ REST API, Entities & publishDuePosts
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded font-bold ${
                        adminSubTab === "api"
                          ? "bg-[#0E0E11] text-[#06B6D4]"
                          : "bg-zinc-900 text-[#06B6D4]"
                      }`}
                    >
                      MODULE 02
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdminSubTab("bioscience")}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      adminSubTab === "bioscience"
                        ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                        : "bg-[#0E0E11] text-white border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold">
                        <FlaskConical className="w-4 h-4 shrink-0" />
                        <span>Bioscience Lab</span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          adminSubTab === "bioscience"
                            ? "text-[#0E0E11]/80 font-medium"
                            : "text-zinc-400"
                        }`}
                      >
                        ตรวจสอบสารสำคัญ PubChem & งานวิจัยคลินิก
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded font-bold ${
                        adminSubTab === "bioscience"
                          ? "bg-[#0E0E11] text-[#06B6D4]"
                          : "bg-zinc-900 text-[#06B6D4]"
                      }`}
                    >
                      MODULE 03
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView("stage3d")}
                    className="p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 bg-[#0E0E11] text-white border-zinc-800 hover:border-[#06B6D4]/60"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#06B6D4]">
                        <Box className="w-4 h-4 shrink-0" />
                        <span>3D Stage</span>
                      </div>
                      <p className="text-[11px] mt-1 text-zinc-400">
                        เปิดเวทีจำลองสินค้า 3D WebGL แบบเต็มจอ
                      </p>
                    </div>
                    <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded font-bold bg-zinc-900 text-[#06B6D4]">
                      FULLSCREEN
                    </span>
                  </button>
                </div>
              </div>

              {/* Active Admin Module Content */}
              {adminSubTab === "fly_infra" && (
                <FlyInfrastructureOverview onNotify={notify} />
              )}

              {adminSubTab === "fleet" && (
                <FleetAndUsers
                  channels={channels}
                  users={users}
                  onRefresh={loadAllData}
                  onNotify={notify}
                  onOpenLoginModal={handleOpenLoginModal}
                />
              )}

              {adminSubTab === "api" && <ApiPlayground />}

              {adminSubTab === "bioscience" && <BioscienceVerifier onNotify={notify} />}
            </div>
          )}
        </main>
      )}

      {/* Interactive Social Account & OAuth Login Modal */}
      <SocialLoginModal
        isOpen={loginModalOpen}
        initialPlatform={loginModalPlatform}
        channels={channels}
        onClose={() => setLoginModalOpen(false)}
        onRefresh={loadAllData}
        onNotify={notify}
      />

      {/* Interactive System Setup & Configuration Wizard Modal */}
      <SystemSetupModal
        isOpen={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        onNotify={notify}
        onRefreshAll={loadAllData}
      />

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-800/80 py-8 px-6 text-xs text-zinc-500 mt-auto">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#06B6D4]">voom</span>
            <span aria-hidden="true">·</span>
            <span>Automated Affiliate Video Studio & Multi-Channel Publisher</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              onClick={() => setActiveView("pipeline")}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Video Studio
            </button>
            <button
              onClick={() => setActiveView("schedule")}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              คิวโพสต์อัตโนมัติ
            </button>
            <button
              onClick={() => setActiveView("ai_suite")}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              AI Studio & Chat
            </button>
            <button
              onClick={() => setActiveView("drive")}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Google Drive
            </button>
            <button
              onClick={() => setActiveView("admin")}
              className="hover:text-zinc-300 transition-colors cursor-pointer text-[#06B6D4]"
            >
              Admin Console
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
