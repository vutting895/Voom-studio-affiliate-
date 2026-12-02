import { authenticatedFetch } from "../services/apiClient";
import React, { useState, useEffect } from "react";
import {
  X,
  LogIn,
  LogOut,
  CheckCircle2,
  ExternalLink,
  ShoppingBag,
  KeyRound,
  Mail,
  Tag,
  Sparkles,
  Loader2,
  Link2,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { MarketplaceType } from "../types";

export interface MarketplaceAccount {
  marketplace: MarketplaceType;
  label: string;
  provider_name: string;
  status: "connected" | "disconnected";
  affiliate_id: string;
  sub_id_tag: string;
  logged_in_email: string;
  app_key_masked: string;
  commission_tier: string;
  auto_pull_enabled: boolean;
  last_synced_at: string;
}

export interface PulledAffiliateProduct {
  id: string;
  marketplace: MarketplaceType;
  product_name: string;
  brand: string;
  price: string;
  original_price: string;
  commission_rate: string;
  estimated_commission: string;
  sold_count: string;
  affiliate_link: string;
  thumbnail_url: string;
  category: string;
  key_benefits: string[];
  angle_suggestion: string;
}

interface MarketplaceAffiliateModalProps {
  isOpen: boolean;
  initialMarketplace?: MarketplaceType;
  accounts: MarketplaceAccount[];
  products: PulledAffiliateProduct[];
  onClose: () => void;
  onUpdated: (
    accounts: MarketplaceAccount[],
    products: PulledAffiliateProduct[]
  ) => void;
  onSelectProductForStudio?: (product: PulledAffiliateProduct, autoRender?: boolean) => void;
  onNotify: (msg: string) => void;
}

const MARKETPLACE_CONFIG: Record<
  MarketplaceType,
  {
    label: string;
    shortLabel: string;
    providerName: string;
    defaultAffiliateId: string;
    defaultSubId: string;
    scopes: string[];
    badgeClass: string;
  }
> = {
  shopee: {
    label: "Shopee Affiliate Program Thailand",
    shortLabel: "Shopee Affiliate",
    providerName: "Shopee Open Platform / Affiliate GraphQL API v2",
    defaultAffiliateId: "",
    defaultSubId: "",
    scopes: [
      "affiliate.product_feed.read (ดึงรายการสินค้าค่าคอมสูงอัตโนมัติ)",
      "affiliate.shortlink.generate (แปลงลิงก์ปักตะกร้าพร้อม Sub-ID)",
      "affiliate.conversion_report.read",
    ],
    badgeClass: "border-orange-500/50 bg-orange-500/15 text-orange-300",
  },
  lazada: {
    label: "Lazada LazAffiliate Thailand",
    shortLabel: "Lazada Affiliate",
    providerName: "Lazada Open Platform / LazAffiliate Open API",
    defaultAffiliateId: "",
    defaultSubId: "",
    scopes: [
      "lazaffiliate.offer.list (ดึงสินค้า LazMall Super Commission)",
      "lazaffiliate.tracking_link.create (สร้างลิงก์ s.lazada.co.th อัตโนมัติ)",
      "lazaffiliate.order.report",
    ],
    badgeClass: "border-indigo-500/50 bg-indigo-500/15 text-indigo-300",
  },
};

export const MarketplaceAffiliateModal: React.FC<
  MarketplaceAffiliateModalProps
> = ({
  isOpen,
  initialMarketplace = "shopee",
  accounts,
  products,
  onClose,
  onUpdated,
  onSelectProductForStudio,
  onNotify,
}) => {
  const [activeMp, setActiveMp] = useState<MarketplaceType>(initialMarketplace);
  const [emailInput, setEmailInput] = useState("");
  const [affiliateIdInput, setAffiliateIdInput] = useState(
    MARKETPLACE_CONFIG[initialMarketplace].defaultAffiliateId
  );
  const [subIdInput, setSubIdInput] = useState(
    MARKETPLACE_CONFIG[initialMarketplace].defaultSubId
  );
  const [appKeyInput, setAppKeyInput] = useState("");
  const [customLinkInput, setCustomLinkInput] = useState("");
  const [customNameInput, setCustomNameInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pulling, setPulling] = useState(false);

  useEffect(() => {
    setActiveMp(initialMarketplace);
  }, [initialMarketplace]);

  useEffect(() => {
    const existing = accounts.find((a) => a.marketplace === activeMp);
    setAffiliateIdInput(
      existing?.affiliate_id || MARKETPLACE_CONFIG[activeMp].defaultAffiliateId
    );
    setSubIdInput(
      existing?.sub_id_tag || MARKETPLACE_CONFIG[activeMp].defaultSubId
    );
    setEmailInput(existing?.logged_in_email || "");
  }, [activeMp, accounts]);

  // Listen for OAuth popup completion
  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = async (event: MessageEvent) => {
      if (event.data?.type === "OAUTH_AUTH_SUCCESS" && event.data?.marketplace) {
        const mp = event.data.marketplace as MarketplaceType;
        try {
          const resp = await authenticatedFetch("/api/marketplace/accounts");
          const data = await resp.json();
          if (data.ok) {
            onUpdated(data.accounts, data.products);
            onNotify(
              `ล็อกอิน ${MARKETPLACE_CONFIG[mp]?.shortLabel || mp.toUpperCase()} สำเร็จ! ดึงรายการสินค้าผ่าน Link Affiliate อัตโนมัติเรียบร้อย`
            );
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [isOpen, onUpdated, onNotify]);

  if (!isOpen) return null;

  const currentAccount = accounts.find((a) => a.marketplace === activeMp);
  const isConnected = currentAccount?.status === "connected";
  const cfg = MARKETPLACE_CONFIG[activeMp];

  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const resp = await authenticatedFetch("/api/marketplace/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketplace: activeMp,
          affiliate_id: affiliateIdInput.trim(),
          sub_id_tag: subIdInput.trim(),
          logged_in_email: emailInput.trim(),
          app_key: appKeyInput.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Marketplace login is unavailable");
      if (data.ok) {
        setAppKeyInput("");
        onUpdated(data.accounts, data.products);
        onNotify(
          `เชื่อมต่อ ${cfg.shortLabel} (ID: ${affiliateIdInput.trim()}) สำเร็จ! ดึงรายการสินค้า Affiliate พร้อมรหัส Sub-ID (${subIdInput.trim()}) อัตโนมัติแล้ว`
        );
      }
    } catch (err: any) {
      onNotify(`เข้าสู่ระบบไม่สำเร็จ: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenOAuthPopup = async (mp: MarketplaceType) => {
    try {
      const resp = await authenticatedFetch(`/api/marketplace/oauth/url?marketplace=${mp}`);
      const data = await resp.json();
      if (!resp.ok || !data.url) {
        onNotify(data.error || "การเชื่อมต่อ OAuth ยังไม่พร้อมใช้งาน");
        return;
      }
      const popup = window.open(
        data.url,
        `marketplace_oauth_${mp}`,
        "width=540,height=700"
      );
      if (!popup) {
        // Fallback if popup blocked
        const loginResp = await authenticatedFetch("/api/marketplace/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            marketplace: mp,
            affiliate_id: affiliateIdInput.trim(),
            sub_id_tag: subIdInput.trim(),
            logged_in_email: emailInput.trim(),
          }),
        });
        const loginData = await loginResp.json();
        if (loginData.ok) {
          onUpdated(loginData.accounts, loginData.products);
          onNotify(`เชื่อมต่อบัญชี ${MARKETPLACE_CONFIG[mp].shortLabel} สำเร็จ!`);
        }
      } else {
        onNotify(
          `เปิดหน้าต่าง OAuth สำหรับ ${MARKETPLACE_CONFIG[mp].shortLabel} แล้ว`
        );
      }
    } catch (err: any) {
      onNotify(`ไม่สามารถเปิดหน้าต่าง OAuth ได้: ${err.message}`);
    }
  };

  const handleConnectBothAndPull = async () => {
    setSubmitting(true);
    try {
      const resp = await authenticatedFetch("/api/marketplace/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect_both",
          logged_in_email: emailInput.trim(),
          sub_id_tag: subIdInput.trim() || "voom_nova_suwapat",
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Marketplace login is unavailable");
      if (data.ok) {
        onUpdated(data.accounts, data.products);
        onNotify(
          `เชื่อมต่อครบทั้ง Shopee Affiliate & Lazada LazAffiliate และดึงสินค้าค่าคอมมิชชันสูง ${data.products.length} รายการสำเร็จ!`
        );
      }
    } catch (err: any) {
      onNotify(`เชื่อมต่อไม่สำเร็จ: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutMarketplace = async (mp: MarketplaceType) => {
    setSubmitting(true);
    try {
      const resp = await authenticatedFetch("/api/marketplace/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketplace: mp }),
      });
      const data = await resp.json();
      if (data.ok) {
        onUpdated(data.accounts, products);
        onNotify(`ออกจากระบบ ${MARKETPLACE_CONFIG[mp].shortLabel} เรียบร้อยแล้ว`);
      }
    } catch (err: any) {
      onNotify(`ออกจากระบบไม่สำเร็จ: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePullFromAffiliateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setPulling(true);
    try {
      const resp = await authenticatedFetch("/api/marketplace/pull-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketplace: "all",
          affiliate_link: customLinkInput.trim() || undefined,
          keyword: customNameInput.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Live product retrieval is unavailable");
      if (data.ok) {
        onUpdated(data.accounts, data.products);
        setCustomLinkInput("");
        setCustomNameInput("");
        onNotify(
          customLinkInput.trim()
            ? "ดึงข้อมูลสินค้าและแปลง Link Affiliate พร้อมฝังรหัส Sub-ID อัตโนมัติสำเร็จ!"
            : `ซิงค์รายการสินค้าขายดีจาก Shopee & Lazada สำเร็จ (${data.products.length} รายการ)`
        );
      }
    } catch (err: any) {
      onNotify(`ดึงรายการสินค้าไม่สำเร็จ: ${err.message}`);
    } finally {
      setPulling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl max-w-3xl w-full p-6 shadow-2xl relative my-8">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4] mb-1">
              <ShoppingBag className="w-4 h-4" />
              <span>SHOPEE & LAZADA AFFILIATE OPEN PLATFORM · AUTO PRODUCT PULLER</span>
            </div>
            <h2 className="text-lg font-extrabold text-white">
              ล็อกอินบัญชีนายหน้า Shopee & Lazada เพื่อดึงรายการสินค้าผ่าน Link Affiliate อัตโนมัติ
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              เชื่อมต่อบัญชี Shopee Affiliate และ Lazada LazAffiliate เพื่อซิงค์สินค้าค่าคอมมิชชันสูง แปลงลิงก์ปักตะกร้าพร้อมฝัง Sub-ID และส่งเข้าสตูดิโอสร้างคลิป 9:16 ทันที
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

        {/* Fast Connect Bar */}
        <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="w-2 h-2 rounded-full bg-[#06B6D4]" />
            <span className="text-zinc-400">บัญชีนายหน้าหลัก:</span>
            <span className="text-white font-bold font-mono-tabular">
              {emailInput || "ยังไม่ได้ตั้งค่าอีเมลบัญชี"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleConnectBothAndPull}
            disabled={submitting}
            className="px-3.5 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>ล็อกอินด่วนทั้ง Shopee + Lazada & ซิงค์สินค้าอัตโนมัติ</span>
          </button>
        </div>

        {/* 2 Marketplace Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          {(["shopee", "lazada"] as MarketplaceType[]).map((mp) => {
            const acc = accounts.find((a) => a.marketplace === mp);
            const connected = acc?.status === "connected";
            const selected = activeMp === mp;
            return (
              <button
                key={mp}
                type="button"
                onClick={() => setActiveMp(mp)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  selected
                    ? "bg-[#0E0E11] border-[#06B6D4] ring-1 ring-[#06B6D4]/50"
                    : "bg-[#0E0E11]/60 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                      mp === "shopee"
                        ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                        : "border-indigo-500/50 bg-indigo-500/15 text-indigo-300"
                    }`}
                  >
                    {mp === "shopee" ? "SHOPEE AFFILIATE TH" : "LAZADA LAZAFFILIATE"}
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] font-mono">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        connected ? "bg-[#06B6D4]" : "bg-amber-400"
                      }`}
                    />
                    <span className={connected ? "text-[#06B6D4]" : "text-amber-400"}>
                      {connected ? "เชื่อมต่อแล้ว" : "ยังไม่เชื่อมต่อ"}
                    </span>
                  </span>
                </div>
                <p className="text-xs font-bold text-white mt-2">
                  ID: {acc?.affiliate_id || MARKETPLACE_CONFIG[mp].defaultAffiliateId} · Sub-ID:{" "}
                  <span className="text-[#06B6D4] font-mono">
                    {acc?.sub_id_tag || MARKETPLACE_CONFIG[mp].defaultSubId}
                  </span>
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {acc?.commission_tier || "ยังไม่มีข้อมูลคอมมิชชันที่ยืนยัน"}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Marketplace Login & Tracking Settings Form */}
        <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-5 mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-zinc-800/80">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-mono-tabular font-bold px-2.5 py-0.5 rounded-full border ${cfg.badgeClass}`}
                >
                  {cfg.label}
                </span>
                {isConnected && (
                  <span className="text-xs text-[#06B6D4] font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>ซิงค์ลิงก์ Affiliate อัตโนมัติพร้อมใช้งาน</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">{cfg.providerName}</p>
            </div>

            <button
              type="button"
              onClick={() => handleOpenOAuthPopup(activeMp)}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-[#06B6D4]/40 text-xs font-bold text-[#06B6D4] flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>เปิดหน้าต่าง OAuth Popup ({activeMp.toUpperCase()})</span>
            </button>
          </div>

          <form onSubmit={handleDirectLogin} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  อีเมล / เบอร์โทรศัพท์บัญชี {cfg.shortLabel} *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="อีเมลบัญชี Affiliate"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  รหัสนายหน้า (Affiliate ID / Partner ID) *
                </label>
                <input
                  type="text"
                  required
                  value={affiliateIdInput}
                  onChange={(e) => setAffiliateIdInput(e.target.value)}
                  placeholder="กรอก Affiliate ID จากผู้ให้บริการ"
                  className="w-full px-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white font-mono focus:outline-none focus:border-[#06B6D4]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-300 font-medium mb-1">
                  Sub-ID สำหรับฝังใน Link Affiliate อัตโนมัติ *
                </label>
                <div className="relative">
                  <Tag className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={subIdInput}
                    onChange={(e) => setSubIdInput(e.target.value)}
                    placeholder="กำหนด Sub-ID สำหรับติดตามแคมเปญ"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-[#06B6D4] font-mono focus:outline-none focus:border-[#06B6D4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Open Platform App Key / API Token (Optional)
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={appKeyInput}
                    onChange={(e) => setAppKeyInput(e.target.value)}
                    placeholder="เว้นว่างได้หากล็อกอินผ่านบัญชีนายหน้าปกติ"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="text-[11px] text-zinc-400">
                สิทธิ์การดึงข้อมูล: {cfg.scopes.join(" · ")}
              </div>

              <div className="flex items-center gap-2">
                {isConnected && (
                  <button
                    type="button"
                    onClick={() => handleLogoutMarketplace(activeMp)}
                    disabled={submitting}
                    className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-rose-950/60 text-zinc-300 hover:text-rose-300 border border-zinc-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>ยกเลิกเชื่อมต่อ</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogIn className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isConnected
                      ? `บันทึก & ซิงค์ ${cfg.shortLabel}`
                      : `เข้าสู่ระบบ ${cfg.shortLabel}`}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Auto-Pull Product from Affiliate Link Section inside Modal */}
        <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#06B6D4]" />
                <span>
                  ดึงรายการสินค้าผ่าน Link Affiliate อัตโนมัติ ({products.length} รายการที่ซิงค์แล้ว)
                </span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                วางลิงก์สินค้า Shopee (`s.shopee.co.th/...`) หรือ Lazada (`s.lazada.co.th/...`) เพื่อดึงรายละเอียด ราคา ค่าคอมมิชชัน และส่งเข้าสตูดิโอสร้างคลิปทันที
              </p>
            </div>
          </div>

          <form
            onSubmit={handlePullFromAffiliateLink}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
          >
            <div className="sm:col-span-6">
              <input
                type="url"
                value={customLinkInput}
                onChange={(e) => setCustomLinkInput(e.target.value)}
                placeholder="วางลิงก์ https://s.shopee.co.th/... หรือ https://s.lazada.co.th/..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                value={customNameInput}
                onChange={(e) => setCustomNameInput(e.target.value)}
                placeholder="ชื่อสินค้า (ถ้ามี)"
                className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={pulling}
                className="w-full py-2 px-3 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${pulling ? "animate-spin" : ""}`} />
                <span>{customLinkInput.trim() ? "ดึงจากลิงก์นี้" : "ซิงค์สินค้าขายดี"}</span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="p-3 rounded-xl bg-[#141419] border border-zinc-800/90 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                        prod.marketplace === "shopee"
                          ? "bg-orange-500/20 text-orange-300"
                          : "bg-indigo-500/20 text-indigo-300"
                      }`}
                    >
                      {prod.marketplace}
                    </span>
                    <span className="text-[#06B6D4] font-bold">
                      คอมมิชชัน {prod.commission_rate} ({prod.estimated_commission})
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white truncate mt-1">
                    {prod.product_name}
                  </p>
                  <p className="text-[11px] text-zinc-400 font-mono truncate mt-0.5">
                    {prod.price} · {prod.affiliate_link}
                  </p>
                </div>

                {onSelectProductForStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProductForStudio(prod, false);
                      onClose();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] text-[11px] font-extrabold shrink-0 flex items-center gap-1 cursor-pointer"
                  >
                    <span>เลือก</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
