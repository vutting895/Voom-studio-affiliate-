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
import { ChannelConnection, PlatformType, ScheduledPost } from "../types";
import { apiClient } from "../services/apiClient";

interface SocialMediaManagementViewProps {
  scheduledPosts: ScheduledPost[];
  channels: ChannelConnection[];
  onOpenLoginModal: (platform: PlatformType) => void;
  onNotify: (msg: string) => void;
}

export const SocialMediaManagementView: React.FC<SocialMediaManagementViewProps> = ({
  scheduledPosts,
  channels,
  onOpenLoginModal,
  onNotify,
}) => {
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

  const getStatusBadge = (status: ChannelConnection["status"]) => {
    if (status === "connected") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" />
          <span>CONNECTED</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-950 text-amber-300 border border-amber-500/30">
        <AlertTriangle className="w-3 h-3" />
        <span>NEEDS CONNECTION</span>
      </span>
    );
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

      {channels.length === 0 && (
        <div className="rounded-2xl border border-dashed border-zinc-700 bg-[#11121A] px-6 py-10 text-center" role="status">
          <Share2 className="mx-auto h-8 w-8 text-zinc-500" />
          <h2 className="mt-3 text-base font-bold text-white">ยังไม่มีบัญชีโซเชียลที่ยืนยันการเชื่อมต่อ</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-zinc-400">
            สถานะบัญชีจะแสดงเมื่อ API ส่งข้อมูล Channel ที่ผ่านการตรวจสอบแล้วเท่านั้น
          </p>
        </div>
      )}

      {/* Verified social channel accounts only */}
      <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 ${channels.length === 0 ? "hidden" : ""}`}>
        {channels.map((acc) => (
          <div
            key={acc.platform}
            className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 hover:border-zinc-700 flex flex-col justify-between space-y-4 transition-all shadow-md"
          >
            <div>
              <div className="flex items-start justify-between">
                <div className="relative">
                  {acc.avatar_url ? (
                    <img
                      src={acc.avatar_url}
                      alt={acc.account_handle}
                      className="w-12 h-12 rounded-full object-cover border-2 border-zinc-700"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-zinc-800 border-2 border-zinc-700 flex items-center justify-center">
                      <Share2 className="w-5 h-5 text-zinc-400" />
                    </div>
                  )}
                  <span className="absolute -bottom-1 -right-1 text-[10px] font-black uppercase px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                    {acc.platform.slice(0, 2)}
                  </span>
                </div>
                {getStatusBadge(acc.status)}
              </div>

              <div className="mt-3">
                <h3 className="text-sm font-bold text-white truncate">{acc.account_handle}</h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">{acc.account_handle}</p>
              </div>

              <div className="mt-3 pt-3 border-t border-zinc-800 space-y-1.5 text-[11px] text-zinc-400 font-mono">
                <div className="flex justify-between">
                  <span>ภูมิภาค / Connector:</span>
                  <span className="text-white font-semibold">{acc.proxy_region || "ไม่ระบุ"}</span>
                </div>
                <div className="flex justify-between">
                  <span>โพสต์วันนี้ / โควตาต่อวัน:</span>
                  <span className="text-white font-semibold">{acc.posts_today} / {acc.daily_limit}</span>
                </div>
                <div className="text-[10px] text-amber-300">สถานะการเชื่อมต่อไม่ยืนยันสิทธิ์เผยแพร่</div>
              </div>
            </div>

            <div className="pt-2">
              {acc.status === "connected" ? (
                <button
                  onClick={() => onNotify(`บัญชี ${acc.account_handle} เชื่อมต่อและพร้อมสำหรับ Queue-Only แล้ว`)}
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

        {/* Actual scheduled posts only */}
        {scheduledPosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 px-5 py-8 text-center text-sm text-zinc-400" role="status">
            ยังไม่มีรายการโพสต์ที่ดึงจากระบบจัดคิว
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {scheduledPosts.map((post) => (
              <div key={post.id} className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-cyan-300">{post.platform}</span>
                  <span className="text-[10px] font-mono text-zinc-400">{post.status}</span>
                </div>
                <div className="text-sm font-semibold text-white">{post.product_name || post.project_name || "โพสต์ไม่มีชื่อโครงการ"}</div>
                <div className="text-xs text-zinc-400">{post.scheduled_at ? new Date(post.scheduled_at).toLocaleString("th-TH") : "ยังไม่กำหนดเวลา"}</div>
                {post.error && <p className="text-xs text-amber-300">{post.error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
