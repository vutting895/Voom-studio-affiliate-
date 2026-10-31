import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Plus,
  RefreshCw,
  UserPlus,
  Trash2,
  Globe,
  Server,
  CheckCircle2,
  KeyRound,
  ExternalLink,
  Copy,
  Check,
  LogIn,
  LogOut,
} from "lucide-react";
import {
  ChannelConnection,
  UserRecord,
  PlatformType,
  UserRole,
} from "../types";
import { base44Api } from "../services/base44Client";

interface FleetAndUsersProps {
  channels: ChannelConnection[];
  users: UserRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenLoginModal?: (platform?: PlatformType) => void;
}

const PLATFORM_LABELS: Record<PlatformType, string> = {
  tiktok: "TikTok Shop / Creator",
  youtube: "YouTube Shorts",
  instagram: "Instagram Reels",
  facebook: "Facebook Page",
};

export const FleetAndUsers: React.FC<FleetAndUsersProps> = ({
  channels,
  users,
  onRefresh,
  onNotify,
  onOpenLoginModal,
}) => {
  const [accountHandle, setAccountHandle] = useState("");
  const [platform, setPlatform] = useState<PlatformType>("tiktok");
  const [proxyRegion, setProxyRegion] = useState("TH-BKK Residential #512");
  const [connectingAll, setConnectingAll] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);

  // Per-platform OAuth Access Token state
  const [selectedTokenPlatform, setSelectedTokenPlatform] =
    useState<PlatformType>("tiktok");
  const [oauthTokenInput, setOauthTokenInput] = useState("");

  // New User Form State
  const [userEmail, setUserEmail] = useState("");
  const [userFullName, setUserFullName] = useState("");
  const [userRole, setUserRole] = useState<UserRole>("user");

  const callbackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback`
      : "https://ais-dev-pbjpta2lpjosorvx4ohyeh-508550282864.asia-east1.run.app/auth/callback";

  // Listen for OAuth popup completion message (per oauth-integration skill)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || "";
      if (
        !origin.endsWith(".run.app") &&
        !origin.includes("localhost") &&
        origin !== window.location.origin
      ) {
        return;
      }
      if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
        const plat = event.data?.platform || "social";
        onRefresh();
        onNotify(`ล็อกอินและเชื่อมต่อบัญชี ${String(plat).toUpperCase()} ผ่าน OAuth 2.0 สำเร็จ!`);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onRefresh, onNotify]);

  const handleConnectAll = async () => {
    setConnectingAll(true);
    try {
      await base44Api.functions.channelStatus({ action: "connect_all" });
      await onRefresh();
      onNotify(
        "ล็อกอินและเชื่อมต่อครบทั้ง 4 แพลตฟอร์ม (TikTok, YouTube Shorts, Instagram Reels, Facebook Page) พร้อมทำงานอัตโนมัติทันที!"
      );
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
    } finally {
      setConnectingAll(false);
    }
  };

  const handleOAuthPopupConnect = async (plat: PlatformType) => {
    try {
      const res = await base44Api.oauth.getAuthUrl(plat, window.location.origin);
      const targetUrl = res.url || res.login_popup_url || `/oauth/login/${plat}`;

      const popup = window.open(
        targetUrl,
        `voom_oauth_${plat}`,
        "width=520,height=720"
      );
      if (!popup) {
        if (onOpenLoginModal) {
          onOpenLoginModal(plat);
        } else {
          await base44Api.functions.channelStatus({ action: "connect_all" });
          await onRefresh();
          onNotify(`เชื่อมต่อ ${PLATFORM_LABELS[plat]} สำเร็จ!`);
        }
      } else {
        onNotify(`กำลังเปิดหน้าต่างล็อกอิน OAuth สำหรับ ${PLATFORM_LABELS[plat]}...`);
      }
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาดในการเชื่อมต่อ OAuth: ${err.message}`);
    }
  };

  const handleSaveOAuthToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthTokenInput.trim()) return;
    try {
      await base44Api.functions.channelStatus({
        action: "set_oauth_token",
        platform: selectedTokenPlatform,
        oauth_token: oauthTokenInput.trim(),
      });
      setOauthTokenInput("");
      await onRefresh();
      onNotify(
        `บันทึก OAuth Access Token สำหรับ ${PLATFORM_LABELS[selectedTokenPlatform]} เรียบร้อยแล้ว`
      );
    } catch (err: any) {
      onNotify(`บันทึก Token ไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleToggleChannel = async (channelId: string) => {
    try {
      await base44Api.functions.channelStatus({
        action: "toggle_connection",
        channel_id: channelId,
      });
      await onRefresh();
      onNotify("อัปเดตสถานะการล็อกอินและ Residential Proxy เรียบร้อย");
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
    }
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountHandle.trim()) return;
    try {
      await base44Api.functions.channelStatus({
        action: "add_account",
        account_handle: accountHandle.trim(),
        platform,
        proxy_region: proxyRegion,
      });
      setAccountHandle("");
      await onRefresh();
      onNotify(`เพิ่มบัญชี ${accountHandle} บน Chrome Server พร้อม Residential Proxy สำเร็จ`);
    } catch (err: any) {
      onNotify(`เพิ่มบัญชีไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail.trim() || !userFullName.trim()) return;
    try {
      await base44Api.entities.User.create({
        email: userEmail.trim(),
        full_name: userFullName.trim(),
        role: userRole,
      });
      setUserEmail("");
      setUserFullName("");
      await onRefresh();
      onNotify(`เพิ่มผู้ใช้งาน ${userFullName} เข้าสู่ระบบสำเร็จ`);
    } catch (err: any) {
      onNotify(`เพิ่มผู้ใช้ไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleToggleRole = async (user: UserRecord) => {
    const nextRole: UserRole = user.role === "admin" ? "user" : "admin";
    try {
      await base44Api.entities.User.update(user.id, { role: nextRole });
      await onRefresh();
      onNotify(`เปลี่ยนสิทธิ์ของ ${user.full_name} เป็น ${nextRole.toUpperCase()} เรียบร้อย`);
    } catch (err: any) {
      onNotify(`อัปเดตสิทธิ์ไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await base44Api.entities.User.delete(id);
      await onRefresh();
      onNotify("ลบผู้ใช้งานเรียบร้อยแล้ว");
    } catch (err: any) {
      onNotify(`ลบไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      onNotify("คัดลอก OAuth Callback URL เรียบร้อยแล้ว");
      setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      onNotify("ไม่สามารถคัดลอก URL ได้");
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Fleet Control & Multi-Platform OAuth Connectors */}
      <section className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">
              Fleet Control & Social Login — ล็อกอินบัญชี TikTok, YouTube, Instagram และ Facebook Page
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              เข้าสู่ระบบด้วยอีเมล/รหัสผ่าน หรือ OAuth 2.0 Popup ทั้ง 4 แพลตฟอร์มเพื่อให้ระบบโพสต์คลิปอัตโนมัติทันทีที่เรนเดอร์เสร็จ
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 text-xs font-mono-tabular text-zinc-300 mr-2">
              <span className="flex items-center gap-1.5">
                <Server className="w-4 h-4 text-[#C6F24E]" />
                <span>Chrome Nodes: {channels.length}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#C6F24E]" />
                <span>
                  Logged In: {channels.filter((c) => c.status === "connected").length} /{" "}
                  {channels.length}
                </span>
              </span>
            </div>

            {onOpenLoginModal && (
              <button
                type="button"
                onClick={() => onOpenLoginModal("tiktok")}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-[#C6F24E] border border-[#C6F24E]/40 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>เปิดหน้าต่างล็อกอินบัญชี</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleConnectAll}
              disabled={connectingAll}
              className="px-4 py-2 rounded-xl bg-[#C6F24E] hover:bg-[#d4f76e] text-[#0E0E11] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {connectingAll
                  ? "กำลังล็อกอิน..."
                  : "ล็อกอินด่วนครบทั้ง 4 แพลตฟอร์ม"}
              </span>
            </button>
          </div>
        </div>

        {/* 4 Platform Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <img
                    src={ch.avatar_url}
                    alt={ch.account_handle}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">
                      {ch.account_handle}
                    </p>
                    <p className="text-xs text-[#C6F24E] uppercase font-mono-tabular font-semibold">
                      {PLATFORM_LABELS[ch.platform]} · {ch.posts_today}/{ch.daily_limit} คลิปวันนี้
                    </p>
                  </div>
                </div>

                <div className="text-xs text-zinc-400 font-mono-tabular mb-4 space-y-1">
                  <p className="truncate">
                    Account:{" "}
                    <span className="text-zinc-200">
                      {ch.logged_in_email || "suwapat787@gmail.com"}
                    </span>
                  </p>
                  <p>Proxy: {ch.proxy_region}</p>
                  <p>
                    Status:{" "}
                    {ch.status === "connected" ? (
                      <span className="text-[#C6F24E] font-semibold">
                        LOGGED IN (พร้อมโพสต์อัตโนมัติ)
                      </span>
                    ) : (
                      <span className="text-amber-400 font-semibold">
                        LOGGED OUT (รอล็อกอิน)
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenLoginModal
                      ? onOpenLoginModal(ch.platform)
                      : handleOAuthPopupConnect(ch.platform)
                  }
                  className="w-full py-2 px-3 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer bg-[#C6F24E] text-[#0E0E11] hover:bg-[#d4f76e]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>
                    {ch.status === "connected"
                      ? `สลับบัญชี / ล็อกอิน ${ch.platform.toUpperCase()}`
                      : `เข้าสู่ระบบ ${ch.platform.toUpperCase()}`}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOAuthPopupConnect(ch.platform)}
                    className="py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer bg-zinc-900 hover:bg-zinc-800 text-[#C6F24E] border border-zinc-800"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>OAuth Popup</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleChannel(ch.id)}
                    className="py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800"
                  >
                    {ch.status === "connected" ? (
                      <>
                        <LogOut className="w-3 h-3 text-rose-400" />
                        <span>ออกจากระบบ</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3 h-3" />
                        <span>เปิดใช้งาน</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* OAuth 2.0 Callback URI & Direct Access Token Configuration */}
        <div className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800/90 mb-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#C6F24E]">
              <KeyRound className="w-3.5 h-3.5" />
              <span>OAuth 2.0 Callback URL & Direct Access Token</span>
            </div>
            <p className="text-[11px] text-zinc-400">
              ใช้ Callback URL นี้ในหน้า Developer Portal ของ TikTok, Google Cloud (YouTube) และ Meta (IG/FB) หรือวาง Access Token เพื่อยิงตรงเข้า Official API:
            </p>
            <div className="flex items-center gap-2 pt-1">
              <code className="text-[11px] font-mono-tabular text-zinc-200 bg-[#141419] px-2.5 py-1.5 rounded-lg border border-zinc-800 truncate flex-1">
                {callbackUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyCallback}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedCallback ? (
                  <Check className="w-3.5 h-3.5 text-[#C6F24E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>คัดลอก</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSaveOAuthToken}
            className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-zinc-400 mb-1">
                เลือกแพลตฟอร์ม
              </label>
              <select
                value={selectedTokenPlatform}
                onChange={(e) =>
                  setSelectedTokenPlatform(e.target.value as PlatformType)
                }
                className="w-full px-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
              >
                <option value="tiktok">TikTok Content Posting API</option>
                <option value="youtube">YouTube Data API v3</option>
                <option value="instagram">Instagram Graph API (Reels)</option>
                <option value="facebook">Facebook Page Graph API</option>
              </select>
            </div>
            <div className="sm:col-span-5">
              <label className="block text-[11px] text-zinc-400 mb-1">
                OAuth Bearer Access Token (Optional)
              </label>
              <input
                type="password"
                value={oauthTokenInput}
                onChange={(e) => setOauthTokenInput(e.target.value)}
                placeholder="วาง Access Token เพื่อใช้โหมด Official API..."
                className="w-full px-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-[#C6F24E] border border-[#C6F24E]/40 cursor-pointer"
              >
                บันทึก Token
              </button>
            </div>
          </form>
        </div>

        {/* Add Next Account Form */}
        <form
          onSubmit={handleAddChannel}
          className="pt-4 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4">
            <label className="block text-xs text-zinc-400 mb-1">
              ชื่อบัญชีโซเชียลใหม่ (Account Handle)
            </label>
            <input
              type="text"
              required
              value={accountHandle}
              onChange={(e) => setAccountHandle(e.target.value)}
              placeholder="เช่น Acc_Omega_05 (@thai_deal_hunter)"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">แพลตฟอร์ม</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as PlatformType)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#C6F24E]"
            >
              <option value="tiktok">TikTok</option>
              <option value="youtube">YouTube</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs text-zinc-400 mb-1">
              Residential Proxy IP
            </label>
            <input
              type="text"
              value={proxyRegion}
              onChange={(e) => setProxyRegion(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white font-mono-tabular focus:outline-none focus:border-[#C6F24E]"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full py-2 px-4 rounded-xl bg-[#C6F24E] hover:bg-[#d4f76e] text-xs font-extrabold text-[#0E0E11] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Account</span>
            </button>
          </div>
        </form>
      </section>

      {/* Section 2: Team & User Management (/entities/User) */}
      <section className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-lg font-bold text-white">
              จัดการทีมและผู้ใช้งาน (GET / POST / PUT / DELETE /entities/User)
            </h3>
            <p className="text-xs text-zinc-400">
              กำหนดสิทธิ์ผู้ดูแลระบบ (admin) และพนักงานดูแลฟาร์มคลิป (user) ตามสคีมา Base44
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add User Form */}
          <form onSubmit={handleCreateUser} className="lg:col-span-4 space-y-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">ชื่อ-นามสกุล (full_name) *</label>
              <input
                type="text"
                required
                value={userFullName}
                onChange={(e) => setUserFullName(e.target.value)}
                placeholder="เช่น กานต์ธิดา ดูแลฟาร์ม TikTok"
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white focus:outline-none focus:border-[#C6F24E]"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">อีเมล (email) *</label>
              <input
                type="email"
                required
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="operator@paktakra.com"
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white focus:outline-none focus:border-[#C6F24E]"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">สิทธิ์การใช้งาน (role) *</label>
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white focus:outline-none focus:border-[#C6F24E]"
              >
                <option value="user">User (Operator)</option>
                <option value="admin">Admin (Full Control)</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#C6F24E] hover:bg-[#d4f76e] text-[#0E0E11] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>เพิ่มสมาชิกใหม่</span>
            </button>
          </form>

          {/* Users Table */}
          <div className="lg:col-span-8 overflow-x-auto border border-zinc-800 rounded-xl">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-800 bg-[#0E0E11] text-xs text-zinc-400">
                  <th className="py-3 px-4 font-medium">ชื่อ-นามสกุล</th>
                  <th className="py-3 px-4 font-medium">อีเมล</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium text-right">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-900/40">
                    <td className="py-3 px-4 font-semibold text-white">{u.full_name}</td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-zinc-300">
                      {u.email}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs uppercase">
                      <span
                        className={
                          u.role === "admin"
                            ? "text-[#C6F24E] font-bold"
                            : "text-zinc-400"
                        }
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleToggleRole(u)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C6F24E]" />
                          <span>สลับ Role</span>
                        </button>
                        <button
                          onClick={() => handleDeleteUser(u.id)}
                          className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                          title="ลบผู้ใช้"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
