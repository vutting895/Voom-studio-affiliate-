import React, { useState } from "react";
import {
  Share2,
  Calendar,
  Lock,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  UserCheck,
  ChevronRight,
  Eye,
  Plus,
} from "lucide-react";
import { SocialPlatformAccount, PlatformType, ScheduledPost } from "../types";
import { apiClient } from "../services/apiClient";

interface SocialMediaManagementViewProps {
  scheduledPosts: ScheduledPost[];
  onOpenLoginModal: (platform: PlatformType) => void;
  onNotify: (msg: string) => void;
}

const INITIAL_SOCIAL_ACCOUNTS: SocialPlatformAccount[] = [
  {
    platform: "tiktok",
    display_name: "ครัวไทยแม่บ้าน (Thai Kitchen Living)",
    handle: "@thai_kitchen_living",
    avatar_url: "/src/assets/images/avatar_alpha_account_1793450029762.jpg",
    status: "connected",
    follower_count: "42.8K",
    token_expires_at: "2026-12-05T00:00:00Z",
    scope_permissions: ["video.upload", "user.info.basic"],
    daily_post_limit: 6,
    posts_today: 0,
    last_synced_at: "2026-11-07T12:00:00Z",
  },
  {
    platform: "instagram",
    display_name: "ErgoWork Official IG",
    handle: "@ergowork_thailand",
    avatar_url: "/src/assets/images/avatar_beta_account_1793450029403.jpg",
    status: "authorization_required",
    follower_count: "18.4K",
    token_expires_at: "2026-11-01T00:00:00Z",
    scope_permissions: ["instagram_content_publish"],
    daily_post_limit: 4,
    posts_today: 0,
    last_synced_at: "2026-10-31T08:00:00Z",
  },
  {
    platform: "youtube",
    display_name: "Nova Shorts Channel",
    handle: "@nova_affiliate_shorts",
    avatar_url: "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg",
    status: "disconnected",
    follower_count: "8.9K",
    token_expires_at: undefined,
    scope_permissions: ["youtube.upload"],
    daily_post_limit: 5,
    posts_today: 0,
    last_synced_at: undefined,
  },
  {
    platform: "facebook",
    display_name: "ป้ายยาของใช้ในบ้าน & ครัว",
    handle: "FB Page #49120",
    avatar_url: "/src/assets/images/avatar_alpha_account_1793450029762.jpg",
    status: "disconnected",
    follower_count: "12.1K",
    token_expires_at: undefined,
    scope_permissions: ["pages_manage_posts"],
    daily_post_limit: 5,
    posts_today: 0,
    last_synced_at: undefined,
  },
];

const CALENDAR_SLOTS = [
  { day: "จันทร์", date: "09 พ.ย.", slots: ["08:30 (TikTok - หม้อทองเหลือง)", "18:00 (Shorts - เก้าอี้สุขภาพ)"] },
  { day: "อังคาร", date: "10 พ.ย.", slots: ["12:15 (Reels - คอลลาเจน)", "21:00 (TikTok - หม้อทองเหลือง)"] },
  { day: "พุธ", date: "11 พ.ย.", slots: ["08:30 (TikTok 11.11 Flash Sale)", "12:15 (Facebook Page)", "20:30 (Shorts)"] },
  { day: "พฤหัสบดี", date: "12 พ.ย.", slots: ["18:00 (Reels)", "21:30 (TikTok)"] },
  { day: "ศุกร์", date: "13 พ.ย.", slots: ["12:15 (Shorts)", "19:00 (TikTok)", "21:00 (Facebook)"] },
  { day: "เสาร์", date: "14 พ.ย.", slots: ["10:00 (Weekend Special TikTok)", "16:00 (Reels)"] },
  { day: "อาทิตย์", date: "15 พ.ย.", slots: ["14:00 (Weekly Recap)", "20:00 (TikTok Prime Time)"] },
];

export const SocialMediaManagementView: React.FC<SocialMediaManagementViewProps> = ({
  scheduledPosts,
  onOpenLoginModal,
  onNotify,
}) => {
  const [accounts, setAccounts] = useState<SocialPlatformAccount[]>(INITIAL_SOCIAL_ACCOUNTS);
  const [isAuthorizing, setIsAuthorizing] = useState<string | null>(null);

  const handleOAuthConnect = async (platform: PlatformType) => {
    setIsAuthorizing(platform);
    try {
      // Call backend OAuth URL resolver (no client-side tokens or secret exposure)
      const res = await apiClient.functions.oauthLoginUrl(platform).catch(() => null);
      if (res?.url) {
        window.open(res.url, "_blank", "width=600,height=700");
        onNotify(`เปิดหน้าต่างเชื่อมต่อสิทธิ์ OAuth สำหรับ ${platform.toUpperCase()} เรียบร้อยแล้ว`);
      } else {
        // Trigger secure in-app modal
        onOpenLoginModal(platform);
      }
    } catch {
      onOpenLoginModal(platform);
    } finally {
      setIsAuthorizing(null);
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
          <span>Security Guard: ไม่มีโทเคนลับเก็บในฝั่ง Client</span>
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
                <p className="text-xs text-zinc-400 font-mono mt-0.5">{acc.handle}</p>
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
                {acc.token_expires_at && (
                  <div className="flex justify-between text-zinc-500">
                    <span>หมดอายุ:</span>
                    <span>{new Date(acc.token_expires_at).toLocaleDateString("th-TH")}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2">
              {acc.status === "connected" ? (
                <button
                  onClick={() => onNotify(`บัญชี ${acc.handle} เชื่อมต่อและพร้อมสำหรับ Queue-Only แล้ว`)}
                  className="w-full py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>เชื่อมต่อแล้ว (พร้อมรันคิว)</span>
                </button>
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

          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              <span>รอบเวลาขายดี (Peak Hours)</span>
            </span>
          </div>
        </div>

        {/* 7-Day Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {CALENDAR_SLOTS.map((slot, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-2 flex flex-col justify-between min-h-[160px]"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>{slot.day}</span>
                  <span className="text-[11px] font-mono text-zinc-500">{slot.date}</span>
                </div>

                <div className="mt-3 space-y-1.5">
                  {slot.slots.map((s, sIdx) => (
                    <div
                      key={sIdx}
                      className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800/90 text-[11px] text-zinc-300 font-mono leading-tight hover:border-cyan-500/40 transition-colors cursor-pointer"
                    >
                      {s}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                <span>{slot.slots.length} โพสต์ในคิว</span>
                <span className="text-cyan-400 font-bold">Queue</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
