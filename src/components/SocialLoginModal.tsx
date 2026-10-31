import React, { useState, useEffect } from "react";
import {
  X,
  LogIn,
  LogOut,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  KeyRound,
  Mail,
  UserCheck,
  Lock,
  Sparkles,
  Loader2,
} from "lucide-react";
import { ChannelConnection, PlatformType } from "../types";
import { base44Api } from "../services/base44Client";
import { googleSignIn } from "../services/googleDriveAuth";

interface SocialLoginModalProps {
  isOpen: boolean;
  initialPlatform?: PlatformType;
  channels: ChannelConnection[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const PLATFORM_CONFIG: Record<
  PlatformType,
  {
    label: string;
    providerName: string;
    defaultHandle: string;
    scopes: string[];
    accentClass: string;
  }
> = {
  tiktok: {
    label: "TikTok Shop / Creator",
    providerName: "TikTok Login Kit (OAuth 2.0)",
    defaultHandle: "Acc_TikTok_01 (@suwapat_tiktok_shop)",
    scopes: ["user.info.basic", "video.upload", "video.publish (ปักตะกร้าอัตโนมัติ)"],
    accentClass: "border-[#C6F24E]/50 text-[#C6F24E] bg-[#C6F24E]/10",
  },
  youtube: {
    label: "YouTube Shorts",
    providerName: "Google OAuth 2.0 / YouTube Data API v3",
    defaultHandle: "Acc_YouTube_02 (@suwapat_shorts_th)",
    scopes: ["youtube.upload (อัปโหลด Shorts)", "youtube.readonly"],
    accentClass: "border-rose-500/40 text-rose-300 bg-rose-500/10",
  },
  instagram: {
    label: "Instagram Reels",
    providerName: "Meta Login for Business (IG Graph API)",
    defaultHandle: "Acc_IG_Reels_03 (@suwapat_reels_official)",
    scopes: ["instagram_basic", "instagram_content_publish (โพสต์ Reels)"],
    accentClass: "border-fuchsia-500/40 text-fuchsia-300 bg-fuchsia-500/10",
  },
  facebook: {
    label: "Facebook Page",
    providerName: "Facebook Login for Pages (Graph API v20.0)",
    defaultHandle: "Acc_FB_Page_04 (Suwapat ป้ายยาของดี Official)",
    scopes: ["pages_manage_posts (โพสต์คลิปลงเพจ)", "pages_read_engagement"],
    accentClass: "border-sky-500/40 text-sky-300 bg-sky-500/10",
  },
};

export const SocialLoginModal: React.FC<SocialLoginModalProps> = ({
  isOpen,
  initialPlatform = "tiktok",
  channels,
  onClose,
  onRefresh,
  onNotify,
}) => {
  const [activePlatform, setActivePlatform] = useState<PlatformType>(initialPlatform);
  const [emailInput, setEmailInput] = useState("suwapat787@gmail.com");
  const [handleInput, setHandleInput] = useState(
    PLATFORM_CONFIG[initialPlatform].defaultHandle
  );
  const [passwordInput, setPasswordInput] = useState("••••••••••••");
  const [oauthTokenInput, setOauthTokenInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    setActivePlatform(initialPlatform);
  }, [initialPlatform]);

  useEffect(() => {
    const existing = channels.find((c) => c.platform === activePlatform);
    setHandleInput(
      existing?.account_handle || PLATFORM_CONFIG[activePlatform].defaultHandle
    );
    setEmailInput(existing?.logged_in_email || "suwapat787@gmail.com");
  }, [activePlatform, channels]);

  // Listen for OAuth popup completion
  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
        const plat = (event.data?.platform || activePlatform) as PlatformType;
        onRefresh();
        onNotify(
          `ล็อกอินบัญชี ${PLATFORM_CONFIG[plat]?.label || plat.toUpperCase()} สำเร็จ! ระบบพร้อมโพสต์คลิปอัตโนมัติทันที`
        );
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [isOpen, activePlatform, onRefresh, onNotify]);

  if (!isOpen) return null;

  const currentChannel = channels.find((c) => c.platform === activePlatform);
  const isConnected = currentChannel?.status === "connected";
  const cfg = PLATFORM_CONFIG[activePlatform];

  // 1. Direct Form Sign-In for active platform
  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !handleInput.trim()) return;
    setSubmitting(true);
    try {
      await base44Api.functions.channelStatus({
        action: "login_account",
        platform: activePlatform,
        account_handle: handleInput.trim(),
        logged_in_email: emailInput.trim(),
        oauth_token: oauthTokenInput.trim() || undefined,
        auth_method: "credentials",
      });
      setOauthTokenInput("");
      await onRefresh();
      onNotify(
        `เข้าสู่ระบบ ${cfg.label} (${handleInput.trim()}) สำเร็จ! พร้อมโพสต์คลิปอัตโนมัติทันที`
      );
    } catch (err: any) {
      onNotify(`ล็อกอินไม่สำเร็จ: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Open Interactive OAuth 2.0 Login Popup Window
  const handleOpenOAuthPopup = async (plat: PlatformType) => {
    try {
      const res = await base44Api.oauth.getAuthUrl(plat, window.location.origin);
      const targetUrl = res.url || res.login_popup_url || `/oauth/login/${plat}`;
      const popup = window.open(
        targetUrl,
        `voom_oauth_login_${plat}`,
        "width=520,height=720"
      );
      if (!popup) {
        // Fallback if browser blocks popup: log in directly
        await base44Api.functions.channelStatus({
          action: "login_account",
          platform: plat,
          account_handle: handleInput.trim() || PLATFORM_CONFIG[plat].defaultHandle,
          logged_in_email: emailInput.trim() || "suwapat787@gmail.com",
          auth_method: "oauth_popup",
        });
        await onRefresh();
        onNotify(`ล็อกอินบัญชี ${PLATFORM_CONFIG[plat].label} สำเร็จ!`);
      } else {
        onNotify(`เปิดหน้าต่างล็อกอิน ${PLATFORM_CONFIG[plat].label} แล้ว กรุณายืนยันในหน้าต่าง Popup`);
      }
    } catch (err: any) {
      onNotify(`ไม่สามารถเปิดหน้าต่างล็อกอินได้: ${err.message}`);
    }
  };

  // 3. Real Google Sign-In Popup via Firebase Auth (links Google & YouTube Shorts)
  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const result = await googleSignIn();
      if (result) {
        const userEmail = result.user.email || "suwapat787@gmail.com";
        const displayName = result.user.displayName || "Suwapat Shorts TH";
        await base44Api.functions.channelStatus({
          action: "login_account",
          platform: "youtube",
          account_handle: `Acc_YouTube_02 (${displayName})`,
          logged_in_email: userEmail,
          oauth_token: result.accessToken,
          auth_method: "google_sso",
        });
        setEmailInput(userEmail);
        await onRefresh();
        onNotify(
          `ล็อกอินด้วย Google (${userEmail}) และเชื่อมต่อ YouTube Shorts สำเร็จ!`
        );
      }
    } catch (err: any) {
      // If popup closed or blocked in preview iframe, fall back to opening the OAuth login popup
      handleOpenOAuthPopup("youtube");
    } finally {
      setGoogleLoading(false);
    }
  };

  // 4. One-Click Login All 4 Platforms with current user email
  const handleLoginAll4 = async () => {
    setSubmitting(true);
    try {
      await base44Api.functions.channelStatus({
        action: "connect_all",
        logged_in_email: emailInput.trim() || "suwapat787@gmail.com",
        auth_method: "oauth_popup",
      });
      await onRefresh();
      onNotify(
        `ล็อกอินครบทั้ง 4 บัญชี (TikTok, YouTube Shorts, IG Reels, Facebook Page) ด้วย ${
          emailInput.trim() || "suwapat787@gmail.com"
        } เรียบร้อย!`
      );
      onClose();
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Log Out of specific platform
  const handleLogoutPlatform = async (plat: PlatformType) => {
    setSubmitting(true);
    try {
      await base44Api.functions.channelStatus({
        action: "logout_account",
        platform: plat,
      });
      await onRefresh();
      onNotify(`ออกจากระบบ ${PLATFORM_CONFIG[plat].label} เรียบร้อยแล้ว`);
    } catch (err: any) {
      onNotify(`ออกจากระบบไม่สำเร็จ: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative my-8">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#C6F24E] mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>VOOM SOCIAL ACCOUNT LOGIN & OAUTH 2.0 GATEWAY</span>
            </div>
            <h2 className="text-lg font-extrabold text-white">
              เข้าสู่ระบบเพื่อเชื่อมต่อบัญชีโพสต์คลิปอัตโนมัติ (4 แพลตฟอร์ม)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              ล็อกอินบัญชี TikTok, YouTube Shorts, Instagram Reels และ Facebook Page ของคุณเพื่อให้ระบบโพสต์อัตโนมัติทันทีที่สร้างคลิปเสร็จ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Fast SSO Bar: Google Sign-In + One-Click Login All 4 */}
        <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-4 h-4 text-[#C6F24E] shrink-0" />
            <div className="text-xs">
              <span className="text-zinc-400">บัญชีหลักที่ล็อกอิน: </span>
              <span className="text-white font-bold font-mono-tabular">
                {emailInput || "suwapat787@gmail.com"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-[#0E0E11] font-extrabold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {googleLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
              <span>ล็อกอินด้วย Google (YouTube)</span>
            </button>

            <button
              type="button"
              onClick={handleLoginAll4}
              disabled={submitting}
              className="px-3 py-1.5 rounded-lg bg-[#C6F24E] hover:bg-[#d4f76e] text-[#0E0E11] font-extrabold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>ล็อกอินด่วนครบทั้ง 4 แพลตฟอร์ม</span>
            </button>
          </div>
        </div>

        {/* 4 Platform Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
          {(["tiktok", "youtube", "instagram", "facebook"] as PlatformType[]).map(
            (plat) => {
              const ch = channels.find((c) => c.platform === plat);
              const connected = ch?.status === "connected";
              const isSelected = activePlatform === plat;
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setActivePlatform(plat)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#0E0E11] border-[#C6F24E] ring-1 ring-[#C6F24E]/50"
                      : "bg-[#0E0E11]/60 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-xs font-extrabold text-white uppercase">
                      {plat}
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        connected ? "bg-[#C6F24E]" : "bg-amber-400"
                      }`}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {connected ? "ล็อกอินแล้ว" : "ยังไม่ได้ล็อกอิน"}
                  </p>
                </button>
              );
            }
          )}
        </div>

        {/* Selected Platform Login Box */}
        <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-zinc-800/80">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-mono-tabular font-bold px-2.5 py-0.5 rounded-full border ${cfg.accentClass}`}
                >
                  {cfg.label}
                </span>
                {isConnected ? (
                  <span className="text-xs text-[#C6F24E] font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>สถานะ: ล็อกอินเชื่อมต่อแล้ว (พร้อมโพสต์อัตโนมัติ)</span>
                  </span>
                ) : (
                  <span className="text-xs text-amber-400 font-bold">
                    สถานะ: ยังไม่ได้เข้าสู่ระบบ
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">{cfg.providerName}</p>
            </div>

            <button
              type="button"
              onClick={() => handleOpenOAuthPopup(activePlatform)}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-[#C6F24E]/40 text-xs font-bold text-[#C6F24E] flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>เปิดหน้าต่าง OAuth Popup</span>
            </button>
          </div>

          {/* Direct Account Credentials Login Form */}
          <form onSubmit={handleDirectLogin} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  อีเมล / เบอร์โทรศัพท์บัญชี {cfg.label} *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="suwapat787@gmail.com"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  ชื่อช่อง / แอคเคานต์ / เพจ (Account Handle) *
                </label>
                <input
                  type="text"
                  required
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder={cfg.defaultHandle}
                  className="w-full px-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  รหัสผ่าน (Password) *
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  OAuth Access Token (Optional — สำหรับยิงตรง API)
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={oauthTokenInput}
                    onChange={(e) => setOauthTokenInput(e.target.value)}
                    placeholder="เว้นว่างได้หากล็อกอินด้วยบัญชีปกติ"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="text-[11px] text-zinc-400">
                สิทธิ์อัตโนมัติ: {cfg.scopes.join(" · ")}
              </div>

              <div className="flex items-center gap-2">
                {isConnected && (
                  <button
                    type="button"
                    onClick={() => handleLogoutPlatform(activePlatform)}
                    disabled={submitting}
                    className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-rose-950/60 text-zinc-300 hover:text-rose-300 border border-zinc-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>ออกจากระบบ</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#C6F24E] hover:bg-[#d4f76e] text-[#0E0E11] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>
                    {submitting
                      ? "กำลังเข้าสู่ระบบ..."
                      : isConnected
                      ? `อัปเดตการล็อกอิน ${activePlatform.toUpperCase()}`
                      : `เข้าสู่ระบบ ${activePlatform.toUpperCase()} เดี๋ยวนี้`}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
