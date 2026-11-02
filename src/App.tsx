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
import { AutoPilotHub } from "./components/AutoPilotHub";
import { PipelineStudio } from "./components/PipelineStudio";
import { ScheduleQueue } from "./components/ScheduleQueue";
import { FleetAndUsers } from "./components/FleetAndUsers";
import { ApiPlayground } from "./components/ApiPlayground";
import { GoogleDriveManager } from "./components/GoogleDriveManager";
import { AiCreativeSuite } from "./components/AiCreativeSuite";
import { BioscienceVerifier } from "./components/BioscienceVerifier";
import { ProductStage3D } from "./components/ProductStage3D";
import { SocialLoginModal } from "./components/SocialLoginModal";
import { FlyInfrastructureOverview } from "./components/FlyInfrastructureOverview";

type ActiveView =
  | "landing"
  | "pipeline"
  | "autopilot"
  | "schedule"
  | "ai_suite"
  | "drive"
  | "fly_infra"
  | "admin"
  | "stage3d";

type AdminSubTab = "fly_infra" | "fleet" | "api" | "bioscience" | "stage3d";

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("pipeline");
  const [adminSubTab, setAdminSubTab] = useState<AdminSubTab>("fly_infra");
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [channels, setChannels] = useState<ChannelConnection[]>([]);
  const [autoPilot, setAutoPilot] = useState<AutoPilotStatus>({
    enabled: true,
    interval_seconds: 180,
    total_cycles_completed: 14,
    total_videos_rendered: 38,
    total_posts_published: 64,
    recent_logs: [],
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginModalPlatform, setLoginModalPlatform] =
    useState<PlatformType>("tiktok");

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
          apiClient.entities.VideoProject.list({ sort_by: "-created_date" }),
          apiClient.entities.ScheduledPost.list({ sort_by: "-created_date" }),
          apiClient.entities.User.list(),
          apiClient.functions.channelStatus({}),
          apiClient.functions.autoPilotStatus(),
          fetch("/api/git/status")
            .then((r) => r.json())
            .catch(() => null),
        ]);
      setProjects(projList);
      setPosts(postList);
      setUsers(userList);
      setChannels(channelRes.channels);
      setAutoPilot(apStatus);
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
    <div className="min-h-screen bg-[#0E0E11] text-[#F7F6F2] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#0E0E11]/95 backdrop-blur-md border-b border-zinc-800/80">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView("pipeline");
            }}
            className="text-xl font-extrabold tracking-tight text-[#C6F24E] whitespace-nowrap shrink-0"
          >
            voom
          </a>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
            <a
              href="#studio"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("pipeline");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "pipeline"
                  ? "text-[#C6F24E] underline underline-offset-8 decoration-[#C6F24E]"
                  : ""
              }`}
            >
              Video Studio
            </a>
            <a
              href="#schedule"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("schedule");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "schedule"
                  ? "text-[#C6F24E] underline underline-offset-8 decoration-[#C6F24E]"
                  : ""
              }`}
            >
              คิวโพสต์อัตโนมัติ
            </a>
            <a
              href="#autopilot"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("autopilot");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "autopilot"
                  ? "text-[#C6F24E] underline underline-offset-8 decoration-[#C6F24E]"
                  : ""
              }`}
            >
              คิดคอนเทนต์อัตโนมัติ
            </a>
            <a
              href="#ai-suite"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("ai_suite");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "ai_suite"
                  ? "text-[#C6F24E] underline underline-offset-8 decoration-[#C6F24E]"
                  : ""
              }`}
            >
              AI Creative & Chat
            </a>
            <a
              href="#admin"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("admin");
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === "admin"
                  ? "text-[#C6F24E] underline underline-offset-8 decoration-[#C6F24E]"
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
              className="px-4 py-2 text-xs font-bold text-[#0E0E11] bg-[#C6F24E] hover:bg-[#d4f76e] rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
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
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-[#141419] border border-[#C6F24E]/60 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-[#C6F24E] shrink-0" />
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
                <span className="text-[#C6F24E] font-semibold">VOOM ENGINE 3.0</span>
                <span aria-hidden="true">·</span>
                <span>AUTO-PILOT: {autoPilot.enabled ? "ACTIVE" : "PAUSED"}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#C6F24E] flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>LIVE REVENUE ฿45,920.00</span>
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleSyncGit}
                  disabled={isSyncingGit}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 hover:border-[#C6F24E] transition-colors cursor-pointer"
                >
                  <GitBranch className="w-3 h-3 text-[#C6F24E]" />
                  <span>
                    {gitInfo?.commit_hash
                      ? `${gitInfo.branch}:${gitInfo.commit_hash} (${gitInfo.tracked_files_count} files)`
                      : "Git Sync"}
                  </span>
                  <RefreshCw
                    className={`w-3 h-3 text-[#C6F24E] ${isSyncingGit ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
              <h1 className="text-2xl font-extrabold text-white mt-1">
                voom — สตูดิโอสร้างคลิป Affiliate & โพสต์อัตโนมัติ 4 แพลตฟอร์ม
              </h1>
            </div>

            {/* Interactive Creator Workspace Switcher + Dedicated Admin Section Button */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#141419] border border-zinc-800 rounded-xl">
              <button
                onClick={() => setActiveView("pipeline")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "pipeline"
                    ? "bg-[#C6F24E] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>สตูดิโอ ({projects.length})</span>
              </button>

              <button
                onClick={() => setActiveView("schedule")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "schedule"
                    ? "bg-[#C6F24E] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>คิวโพสต์ ({posts.length})</span>
              </button>

              <button
                onClick={() => setActiveView("autopilot")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "autopilot"
                    ? "bg-[#C6F24E] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>คิดคอนเทนต์อัตโนมัติ</span>
              </button>

              <button
                onClick={() => setActiveView("ai_suite")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "ai_suite"
                    ? "bg-[#C6F24E] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>AI Studio & Chat</span>
              </button>

              <button
                onClick={() => setActiveView("drive")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "drive"
                    ? "bg-[#C6F24E] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Google Drive</span>
              </button>

              <button
                onClick={() => setActiveView("fly_infra")}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === "fly_infra"
                    ? "bg-[#C6F24E] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                <span>Fly.io Overview</span>
              </button>

              <div className="h-5 w-px bg-zinc-800 mx-0.5 hidden sm:block" />

              <button
                onClick={() => handleOpenLoginModal("tiktok")}
                className="px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-[#0E0E11] text-white border border-zinc-700 hover:border-[#C6F24E]"
              >
                <LogIn className="w-3.5 h-3.5 text-[#C6F24E]" />
                <span>
                  ล็อกอิน ({channels.filter((c) => c.status === "connected").length}/4)
                </span>
              </button>

              <button
                onClick={() => setActiveView("admin")}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  activeView === "admin"
                    ? "bg-[#C6F24E] text-[#0E0E11] border-[#C6F24E]"
                    : "bg-[#0E0E11] text-[#C6F24E] border-[#C6F24E]/40 hover:border-[#C6F24E]"
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Admin (5)</span>
              </button>
            </div>
          </div>

          {/* Active Workspace Tab Body */}
          {activeView === "pipeline" && (
            <PipelineStudio
              projects={projects}
              posts={posts}
              channels={channels}
              onRefresh={loadAllData}
              onNotify={notify}
              onOpenLoginModal={handleOpenLoginModal}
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

          {activeView === "autopilot" && (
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

          {/* Dedicated Admin Control Center grouping Fly.io MCP Overview, Fleet (4), Base44 SDK, Bioscience Lab, and 3D Stage */}
          {activeView === "admin" && (
            <div className="space-y-6">
              {/* Admin Section Header & Sub-Navigation */}
              <div className="bg-[#141419] border border-[#C6F24E]/35 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-zinc-800">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#C6F24E] mb-1">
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
                    <span className="w-2 h-2 rounded-full bg-[#C6F24E]" />
                    <span>ADMIN: {users[0]?.email || "suwapat787@gmail.com"}</span>
                  </div>
                </div>

                {/* 5 Admin Module Switcher Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <button
                    type="button"
                    onClick={() => setAdminSubTab("fly_infra")}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      adminSubTab === "fly_infra"
                        ? "bg-[#C6F24E] text-[#0E0E11] border-[#C6F24E]"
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
                          ? "bg-[#0E0E11] text-[#C6F24E]"
                          : "bg-zinc-900 text-[#C6F24E]"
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
                        ? "bg-[#C6F24E] text-[#0E0E11] border-[#C6F24E]"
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
                          ? "bg-[#0E0E11] text-[#C6F24E]"
                          : "bg-zinc-900 text-[#C6F24E]"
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
                        ? "bg-[#C6F24E] text-[#0E0E11] border-[#C6F24E]"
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
                          ? "bg-[#0E0E11] text-[#C6F24E]"
                          : "bg-zinc-900 text-[#C6F24E]"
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
                        ? "bg-[#C6F24E] text-[#0E0E11] border-[#C6F24E]"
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
                          ? "bg-[#0E0E11] text-[#C6F24E]"
                          : "bg-zinc-900 text-[#C6F24E]"
                      }`}
                    >
                      MODULE 03
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView("stage3d")}
                    className="p-4 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 bg-[#0E0E11] text-white border-zinc-800 hover:border-[#C6F24E]/60"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#C6F24E]">
                        <Box className="w-4 h-4 shrink-0" />
                        <span>3D Stage</span>
                      </div>
                      <p className="text-[11px] mt-1 text-zinc-400">
                        เปิดเวทีจำลองสินค้า 3D WebGL แบบเต็มจอ
                      </p>
                    </div>
                    <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded font-bold bg-zinc-900 text-[#C6F24E]">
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

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-800/80 py-8 px-6 text-xs text-zinc-500 mt-auto">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#C6F24E]">voom</span>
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
              className="hover:text-zinc-300 transition-colors cursor-pointer text-[#C6F24E]"
            >
              Admin Console
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
