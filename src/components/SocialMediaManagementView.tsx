import React, { useMemo, useState } from "react";
import {
  Share2,
  Calendar,
  Lock,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  LogOut,
} from "lucide-react";
import {
  SocialPlatformAccount,
  PlatformType,
  ScheduledPost,
  ChannelConnection,
} from "../types";
import { apiClient } from "../services/apiClient";

interface SocialMediaManagementViewProps {
  scheduledPosts: ScheduledPost[];
  channels?: ChannelConnection[];
  onOpenLoginModal: (platform: PlatformType) => void;
  onRefresh?: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const PLATFORM_META: Record<
  PlatformType,
  Omit<SocialPlatformAccount, "status" | "posts_today" | "daily_post_limit"> & {
    default_limit: number;
  }
> = {
  tiktok: {
    platform: "tiktok",
    display_name: "ครัวไทยแม่บ้าน (Thai Kitchen Living)",
    handle: "@thai_kitchen_living",
    avatar_url: "/src/assets/images/avatar_alpha_account_1793450029762.jpg",
    follower_count: "42.8K",
    scope_permissions: ["video.upload", "user.info.basic"],
    default_limit: 6,
  },
  instagram: {
    platform: "instagram",
    display_name: "ErgoWork Official IG",
    handle: "@ergowork_thailand",
    avatar_url: "/src/assets/images/avatar_beta_account_1793450029403.jpg",
    follower_count: "18.4K",
    scope_permissions: ["instagram_content_publish"],
    default_limit: 4,
  },
  youtube: {
    platform: "youtube",
    display_name: "Nova Shorts Channel",
    handle: "@nova_affiliate_shorts",
    avatar_url: "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg",
    follower_count: "8.9K",
    scope_permissions: ["youtube.upload"],
    default_limit: 5,
  },
  facebook: {
    platform: "facebook",
    display_name: "ป้ายยาของใช้ในบ้าน & ครัว",
    handle: "FB Page #49120",
    avatar_url: "/src/assets/images/avatar_alpha_account_1793450029762.jpg",
    follower_count: "12.1K",
    scope_permissions: ["pages_manage_posts"],
    default_limit: 5,
  },
};

const WEEK_DAYS_TH = [
  { dayIndex: 1, day: "จันทร์" },
  { dayIndex: 2, day: "อังคาร" },
  { dayIndex: 3, day: "พุธ" },
  { dayIndex: 4, day: "พฤหัสบดี" },
  { dayIndex: 5, day: "ศุกร์" },
  { dayIndex: 6, day: "เสาร์" },
  { dayIndex: 0, day: "อาทิตย์" },
];

export const SocialMediaManagementView: React.FC<SocialMediaManagementViewProps> = ({
  scheduledPosts,
  channels = [],
  onOpenLoginModal,
  onRefresh,
  onNotify,
}) => {
  const [isAuthorizing, setIsAuthorizing] = useState<string | null>(null);
  const [isDisconnecting, setIsDisconnecting] = useState<string | null>(null);

  const accounts: SocialPlatformAccount[] = useMemo(() => {
    const platforms: PlatformType[] = ["tiktok", "instagram", "youtube", "facebook"];
    return platforms.map((plat) => {
      const meta = PLATFORM_META[plat];
      const liveCh = channels.find((c) => c.platform === plat);
      return {
        platform: plat,
        display_name: meta.display_name,
        handle: liveCh?.account_handle || meta.handle,
        avatar_url: liveCh?.avatar_url || meta.avatar_url,
        status: liveCh
          ? liveCh.status === "connected"
            ? "connected"
            : "authorization_required"
          : "disconnected",
        follower_count: meta.follower_count,
        scope_permissions: meta.scope_permissions,
        daily_post_limit: liveCh?.daily_limit ?? meta.default_limit,
        posts_today: liveCh?.posts_today ?? 0,
        last_synced_at: liveCh?.last_login_at,
      };
    });
  }, [channels]);

  const calendarColumns = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay();
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);

    return WEEK_DAYS_TH.map((wd, offset) => {
      const colDate = new Date(monday);
      colDate.setDate(monday.getDate() + offset);
      const dateStr = colDate.toLocaleDateString("th-TH", { day: "2-digit", month: "short" });
      const matchingPosts = scheduledPosts.filter((post) => {
        const dt = post.scheduled_at ? new Date(post.scheduled_at) : new Date(post.created_date);
        return !Number.isNaN(dt.getTime()) && dt.getDay() === wd.dayIndex;
      });
      return {
        ...wd,
        dateLabel: dateStr,
        posts: matchingPosts,
      };
    });
  }, [scheduledPosts]);

  const handleOAuthConnect = async (platform: PlatformType) => {
    setIsAuthorizing(platform);
    try {
      const res = await apiClient.oauth.getAuthUrl(platform, window.location.origin).catch(() => null);
      if (res?.has_client_credentials && res.url) {
        onOpenLoginModal(platform);
        onNotify(`พร้อมเชื่อมต่อ OAuth สำหรับ ${platform.toUpperCase()}`);
      } else {
        onOpenLoginModal(platform);
      }
    } catch {
      onOpenLoginModal(platform);
    } finally {
      setIsAuthorizing(null);
    }
  };

  const handleDisconnect = async (platform: PlatformType) => {
    setIsDisconnecting(platform);
    try {
      await apiClient.functions.channelStatus({
        action: "logout_account",
        platform,
      });
      await onRefresh?.();
      onNotify(`ยกเลิกการเชื่อมต่อ ${platform.toUpperCase()} อย่างปลอดภัยแล้ว`);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถยกเลิกการเชื่อมต่อได้");
    } finally {
      setIsDisconnecting(null);
    }
  };

  const getStatusBadge = (status: SocialPlatformAccount["status"]) => {
    switch (status) {
      case "connected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" />
            <span>CONNECTED</span>
          </span>
        );
      case "authorization_required":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-950 text-amber-300 border border-amber-500/30">
            <AlertTriangle className="w-3 h-3" />
            <span>AUTH REQUIRED</span>
          </span>
        );
      case "token_expired":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-red-950 text-red-300 border border-red-500/30">
            <Clock className="w-3 h-3" />
            <span>TOKEN EXPIRED</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-zinc-900 text-zinc-400 border border-zinc-700">
            <span>DISCONNECTED</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-[#11121A] border border-zinc-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <Share2 className="w-3.5 h-3.5" />
            <span>MULTI-PLATFORM SOCIAL FLEET & SECURE OAUTH</span>
          </div>
          <h1 className="text-2xl font-black text-white">
            จัดการบัญชี Social Media & ปฏิทินเผยแพร่
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            เชื่อมต่อบัญชี TikTok, Instagram, YouTube, Facebook ผ่าน Backend OAuth โดยไม่เปิดเผย Secret
          </p>
        </div>

        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-300">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            เชื่อมต่อแล้ว {accounts.filter((a) => a.status === "connected").length}/4 · คิวรอโพสต์ {scheduledPosts.length} รายการ
          </span>
        </div>
      </div>

      {/* 4 Social Channel Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {accounts.map((acc) => (
          <div
            key={acc.platform}
            className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 hover:border-zinc-700 flex flex-col justify-between space-y-4 transition-all shadow-md"
          >
            <div>
              <div className="flex items-start justify-between">
                <div className="relative">
                  <img
                    src={acc.avatar_url}
                    alt={acc.display_name}
                    className="w-12 h-12 rounded-full object-cover border-2 border-zinc-700"
                  />
                  <span className="absolute -bottom-1 -right-1 text-[10px] font-black uppercase px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                    {acc.platform.slice(0, 2)}
                  </span>
                </div>
                {getStatusBadge(acc.status)}
              </div>

              <div className="mt-3">
                <h3 className="text-sm font-bold text-white truncate">{acc.display_name}</h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5 truncate">{acc.handle}</p>
              </div>

              <div className="mt-3 pt-3 border-t border-zinc-800 space-y-1.5 text-[11px] text-zinc-400 font-mono">
                <div className="flex justify-between">
                  <span>ผู้ติดตาม:</span>
                  <span className="text-white font-semibold">{acc.follower_count}</span>
                </div>
                <div className="flex justify-between">
                  <span>โควตาโพสต์ต่อวัน:</span>
                  <span className="text-white font-semibold">{acc.posts_today} / {acc.daily_post_limit} คลิป</span>
                </div>
                <div className="flex justify-between">
                  <span>โพสต์ในคิว:</span>
                  <span className="text-cyan-300 font-semibold">
                    {scheduledPosts.filter((p) => p.platform === acc.platform).length} รายการ
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              {acc.status === "connected" ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onNotify(`บัญชี ${acc.handle} เชื่อมต่อและพร้อมสำหรับ Queue-Only แล้ว`)}
                    className="flex-1 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>พร้อมรันคิว</span>
                  </button>
                  <button
                    onClick={() => handleDisconnect(acc.platform)}
                    disabled={isDisconnecting === acc.platform}
                    className="p-2 rounded-xl bg-zinc-900 hover:bg-red-950/60 border border-zinc-700 hover:border-red-500/50 text-zinc-400 hover:text-red-300 transition-colors cursor-pointer"
                    title="ยกเลิกการเชื่อมต่อ"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => handleOAuthConnect(acc.platform)}
                  disabled={isAuthorizing === acc.platform}
                  className="w-full py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer"
                >
                  {isAuthorizing === acc.platform ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {acc.status === "authorization_required" ? "ต่ออายุสิทธิ์ (Re-Auth)" : "เชื่อมต่อ OAuth ปลอดภัย"}
                  </span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Publishing Calendar Section */}
      <div className="p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
              <Calendar className="w-3.5 h-3.5" />
              <span>CONTENT PUBLISHING SCHEDULE · WEEKLY MATRIX</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">
              ปฏิทินจัดตารางเวลาเผยแพร่รายสัปดาห์ (Publishing Calendar)
            </h2>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              <span>โพสต์ในคิวจริง: <strong className="text-white">{scheduledPosts.length}</strong> รายการ</span>
            </span>
          </div>
        </div>

        {/* 7-Day Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {calendarColumns.map((col, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-2 flex flex-col justify-between min-h-[170px]"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>{col.day}</span>
                  <span className="text-[11px] font-mono text-zinc-500">{col.dateLabel}</span>
                </div>

                <div className="mt-3 space-y-1.5">
                  {col.posts.length > 0 ? (
                    col.posts.map((post) => {
                      const timeStr = post.scheduled_at
                        ? new Date(post.scheduled_at).toLocaleTimeString("th-TH", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Queued";
                      return (
                        <div
                          key={post.id}
                          className="p-1.5 rounded-lg bg-cyan-950/30 border border-cyan-500/30 text-[11px] text-cyan-200 font-mono leading-tight"
                          title={post.caption || post.product_name}
                        >
                          <div className="font-bold uppercase text-[10px] text-cyan-400">
                            {timeStr} · {post.platform}
                          </div>
                          <div className="truncate text-zinc-200">
                            {post.product_name || post.project_name || "คลิป Affiliate"}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-2 rounded-lg bg-zinc-950/70 border border-zinc-800/70 text-[11px] text-zinc-500 font-mono leading-tight">
                      ช่วงแนะนำ: 18:00 / 20:30 น.
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                <span>{col.posts.length} โพสต์ในคิว</span>
                <span className="text-cyan-400 font-bold">Queue</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
