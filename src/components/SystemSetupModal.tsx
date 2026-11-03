import { authenticatedFetch } from "../services/apiClient";
import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Settings,
  CheckCircle2,
  AlertTriangle,
  Database,
  Sparkles,
  ShoppingBag,
  ShieldCheck,
  RefreshCw,
  Save,
  Cloud,
  Check,
  Copy,
  Sliders,
} from "lucide-react";
import {
  auth,
  signInWithFirebaseGoogle,
  saveNovaCreationToFirestore,
} from "../services/firebase";

interface SystemSetupStatusResponse {
  ok: boolean;
  checked_at: string;
  runtime_config: {
    default_marketplace: "shopee" | "lazada";
    default_aspect_ratio: "9:16" | "16:9" | "1:1";
    default_voice_tone: string;
    auto_append_sub_id: boolean;
    admin_email: string;
  };
  modules: {
    gemini_ai: {
      configured: boolean;
      status: string;
      models: string[];
      note: string;
    };
    firebase_cloud: {
      configured: boolean;
      status: string;
      project_id: string;
      firestore_database_id: string;
      collections: string[];
      note: string;
    };
    marketplace_affiliate: {
      configured: boolean;
      status: string;
      shopee: {
        affiliate_id: string;
        sub_id_tag: string;
        status: string;
        commission_tier: string;
      };
      lazada: {
        affiliate_id: string;
        sub_id_tag: string;
        status: string;
        commission_tier: string;
      };
      pulled_products_count: number;
    };
    supabase_persistence: {
      configured: boolean;
      reachable: boolean;
      status: string;
      note: string;
    };
    social_safety_gate: {
      configured: boolean;
      status: string;
      publishing_enabled: boolean;
      auto_post_forced_false: boolean;
      note: string;
    };
  };
  counts: {
    video_projects: number;
    vertical_series: number;
    scheduled_posts: number;
    affiliate_products: number;
  };
}

interface SystemSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onRefreshAll?: () => Promise<void>;
}

export const SystemSetupModal: React.FC<SystemSetupModalProps> = ({
  isOpen,
  onClose,
  onNotify,
  onRefreshAll,
}) => {
  const [statusData, setStatusData] =
    useState<SystemSetupStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingFirebase, setTestingFirebase] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);

  // Editable form fields
  const [shopeeAffiliateId, setShopeeAffiliateId] = useState("");
  const [shopeeSubId, setShopeeSubId] = useState("");
  const [lazadaAffiliateId, setLazadaAffiliateId] = useState("");
  const [lazadaSubId, setLazadaSubId] = useState("");
  const [defaultMarketplace, setDefaultMarketplace] = useState<
    "shopee" | "lazada"
  >("shopee");
  const [defaultAspectRatio, setDefaultAspectRatio] = useState<
    "9:16" | "16:9" | "1:1"
  >("9:16");
  const [defaultVoiceTone, setDefaultVoiceTone] = useState(
    "ป้ายยาสนุก กระชับ น่าเชื่อถือ (Viral Affiliate TH)"
  );
  const [autoAppendSubId, setAutoAppendSubId] = useState(true);
  const [adminEmail, setAdminEmail] = useState("");

  const fetchSetupStatus = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await authenticatedFetch("/api/system/setup-status");
      const data: SystemSetupStatusResponse = await resp.json();
      if (data?.ok) {
        setStatusData(data);
        setShopeeAffiliateId(
          data.modules.marketplace_affiliate.shopee.affiliate_id
        );
        setShopeeSubId(data.modules.marketplace_affiliate.shopee.sub_id_tag);
        setLazadaAffiliateId(
          data.modules.marketplace_affiliate.lazada.affiliate_id
        );
        setLazadaSubId(data.modules.marketplace_affiliate.lazada.sub_id_tag);
        setDefaultMarketplace(data.runtime_config.default_marketplace);
        setDefaultAspectRatio(data.runtime_config.default_aspect_ratio);
        setDefaultVoiceTone(data.runtime_config.default_voice_tone);
        setAutoAppendSubId(data.runtime_config.auto_append_sub_id);
        setAdminEmail(data.runtime_config.admin_email);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchSetupStatus();
    }
  }, [isOpen, fetchSetupStatus]);

  if (!isOpen) return null;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const resp = await authenticatedFetch("/api/system/setup-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopee_affiliate_id: shopeeAffiliateId,
          shopee_sub_id: shopeeSubId,
          lazada_affiliate_id: lazadaAffiliateId,
          lazada_sub_id: lazadaSubId,
          default_marketplace: defaultMarketplace,
          default_aspect_ratio: defaultAspectRatio,
          default_voice_tone: defaultVoiceTone,
          auto_append_sub_id: autoAppendSubId,
          admin_email: adminEmail,
        }),
      });
      const data = await resp.json();
      if (data?.ok) {
        await fetchSetupStatus();
        if (onRefreshAll) await onRefreshAll();
        onNotify(
          "บันทึกการตั้งค่าระบบ (Affiliate Sub-ID, ค่าเริ่มต้นสตูดิโอ 9:16 และโปรไฟล์แอดมิน) สำเร็จ!"
        );
      }
    } catch {
      onNotify("ไม่สามารถบันทึกการตั้งค่าระบบได้");
    } finally {
      setSaving(false);
    }
  };

  const handleTestFirebaseConnection = async () => {
    setTestingFirebase(true);
    try {
      if (!auth.currentUser) {
        await signInWithFirebaseGoogle();
      }
      if (auth.currentUser) {
        await saveNovaCreationToFirestore({
          modality: "video",
          title: "[System Setup Check] ทดสอบซิงค์ฐานข้อมูล Cloud Firestore",
          prompt: "System Configuration Verification Ping",
          modelUsed: "gemini-3-flash-preview",
          aspectRatio: "9:16",
          outputSummary:
            "ยืนยันการเชื่อมต่อ Firebase Auth และ Cloud Firestore สำเร็จ",
        });
        onNotify(
          `เชื่อมต่อ Firebase Cloud Firestore สำเร็จในชื่อ ${auth.currentUser.email}!`
        );
      }
    } catch (err: any) {
      onNotify(
        `ทดสอบ Firebase: ${err?.message || "กรุณาล็อกอินด้วย Google เพื่อซิงค์ Cloud Firestore"}`
      );
    } finally {
      setTestingFirebase(false);
    }
  };

  const handleCopyEnvTemplate = () => {
    const template = [
      "# VOOM // NOVA OS Environment Variables (.env)",
      "GEMINI_API_KEY=your_gemini_api_key_here",
      "SHOPEE_AFFILIATE_ID=" + shopeeAffiliateId,
      "SHOPEE_SUB_ID=" + shopeeSubId,
      "LAZADA_AFFILIATE_ID=" + lazadaAffiliateId,
      "LAZADA_SUB_ID=" + lazadaSubId,
      "SUPABASE_URL=https://your-project.supabase.co",
      "SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key",
    ].join("\n");
    navigator.clipboard.writeText(template).catch(() => {});
    setCopiedEnv(true);
    setTimeout(() => setCopiedEnv(false), 2500);
    onNotify("คัดลอกเทมเพลต .env สำหรับตั้งค่าเซิร์ฟเวอร์เรียบร้อยแล้ว");
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#141419] border border-[#06B6D4]/40 rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl my-8">
        {/* Top Header */}
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between gap-4 bg-[#0E0E11]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#06B6D4]/15 border border-[#06B6D4]/40 flex items-center justify-center text-[#06B6D4]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono-tabular uppercase tracking-wider px-2 py-0.5 rounded bg-[#06B6D4]/15 text-[#06B6D4] font-bold">
                  SYSTEM CONFIGURATION WIZARD
                </span>
                <span className="text-xs text-emerald-400 font-mono-tabular flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  สถานะตามผลตรวจสอบจริง
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-white mt-0.5">
                ศูนย์ตั้งค่าระบบ (System Setup & Integration Center)
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchSetupStatus}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#06B6D4] ${loading ? "animate-spin" : ""}`}
              />
              <span>ตรวจสอบสถานะ</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* 1. System Modules Status Grid */}
          <div>
            <h3 className="text-xs font-mono-tabular uppercase tracking-wider text-zinc-400 mb-3">
              1. สถานะการเชื่อมต่อระบบหลัก (5 Core Modules Health)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Module A: Shopee & Lazada Affiliate */}
              <div className="p-4 rounded-xl bg-[#0E0E11] border border-emerald-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-orange-400" />
                    Shopee & Lazada Affiliate
                  </span>
                  <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                    {statusData?.modules.marketplace_affiliate.configured ? "CONFIGURED · NOT VERIFIED" : "NOT CONNECTED"}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  ข้อมูลตัวอย่างที่ยังไม่ยืนยันจากผู้ให้บริการ (
                  {statusData?.counts.affiliate_products ?? 0} รายการในคลัง)
                </p>
                <div className="text-[10px] font-mono-tabular text-zinc-300 bg-zinc-900/90 p-2 rounded border border-zinc-800">
                  Shopee: {shopeeAffiliateId} ({shopeeSubId})
                  <br />
                  Lazada: {lazadaAffiliateId} ({lazadaSubId})
                </div>
              </div>

              {/* Module B: Firebase Cloud Firestore */}
              <div className="p-4 rounded-xl bg-[#0E0E11] border border-cyan-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-cyan-400" />
                    Firebase Cloud Firestore
                  </span>
                  <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-bold">
                    {statusData?.modules.firebase_cloud.configured ? "CONFIGURED" : "NOT CONNECTED"}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  {statusData?.modules.firebase_cloud.note ||
                    "ยังไม่มีการยืนยันการเชื่อมต่อ Firebase จาก runtime"}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] font-mono-tabular text-zinc-500 truncate max-w-[150px]">
                    DB:{" "}
                    {statusData?.modules.firebase_cloud.firestore_database_id ||
                      "ai-studio-voom..."}
                  </span>
                  <button
                    type="button"
                    onClick={handleTestFirebaseConnection}
                    disabled={testingFirebase}
                    className="px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold cursor-pointer"
                  >
                    {testingFirebase ? "กำลังทดสอบ..." : "ทดสอบซิงค์ Cloud"}
                  </button>
                </div>
              </div>

              {/* Module C: Gemini AI & Vertical Series Engine */}
              <div className="p-4 rounded-xl bg-[#0E0E11] border border-indigo-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    Gemini AI & Series 9:16
                  </span>
                  <span
                    className={`text-[10px] font-mono-tabular px-2 py-0.5 rounded font-bold ${
                      statusData?.modules.gemini_ai.configured
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    }`}
                  >
                    {statusData?.modules.gemini_ai.configured
                      ? "LIVE API KEY"
                      : "STUDIO READY"}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  {statusData?.modules.gemini_ai.note ||
                    "พร้อมสร้างบทคลิปสั้น, ซีรีส์แนวตั้ง 9:16 และภาพ/เสียงครบวงจร"}
                </p>
                <div className="text-[10px] font-mono-tabular text-indigo-300">
                  Series: {statusData?.counts.vertical_series ?? 1} เรื่อง ·
                  Projects: {statusData?.counts.video_projects ?? 3} คลิป
                </div>
              </div>

              {/* Module D: Supabase Persistence */}
              <div className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-emerald-400" />
                    Supabase Persistence
                  </span>
                  <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold">
                    {statusData?.modules.supabase_persistence.configured
                      ? "SUPABASE DB"
                      : "IN-MEMORY"}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  {statusData?.modules.supabase_persistence.note ||
                    "โหมดพัฒนาใช้หน่วยความจำเซิร์ฟเวอร์พร้อมซิงค์อัตโนมัติ"}
                </p>
              </div>

              {/* Module E: Social Publishing Safety Gate */}
              <div className="p-4 rounded-xl bg-[#0E0E11] border border-emerald-500/30 space-y-2 md:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    ระบบนิรภัยคิวโพสต์ (Fail-Closed Queue-Only Safety Gate)
                  </span>
                  <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                    PROTECTED · QUEUE-ONLY
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  {statusData?.modules.social_safety_gate.note ||
                    "ป้องกันการยิงโพสต์ออกสู่สาธารณะโดยไม่ได้ตั้งใจ: ทุกรายการที่ส่งออกจาก Video Studio และหน้าทำซีรีส์แนวตั้ง 9:16 จะถูกจัดเก็บเข้าคิว (status: queued, auto_post: false) อย่างปลอดภัย"}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Interactive Configuration Form */}
          <form
            onSubmit={handleSaveConfig}
            className="bg-[#0E0E11] border border-zinc-800 rounded-2xl p-5 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#06B6D4]" />
                <h3 className="text-sm font-extrabold text-white">
                  2. ตั้งค่าพารามิเตอร์ระบบและรหัส Affiliate อัตโนมัติ
                </h3>
              </div>
              <span className="text-[11px] text-zinc-400">
                มีผลกับทั้งหน้า Video Studio และหน้าทำซีรีส์แนวตั้ง 9:16 ทันที
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Shopee Affiliate ID */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Shopee Affiliate ID
                </label>
                <input
                  type="text"
                  value={shopeeAffiliateId}
                  onChange={(e) => setShopeeAffiliateId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none font-mono"
                  placeholder="กรอก Affiliate ID หลังยืนยันบัญชี"
                />
              </div>

              {/* Shopee Sub-ID Tag */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Shopee Sub-ID Tracking Tag (แนบท้ายลิงก์อัตโนมัติ)
                </label>
                <input
                  type="text"
                  value={shopeeSubId}
                  onChange={(e) => setShopeeSubId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none font-mono"
                  placeholder="Sub-ID ที่กำหนดในบัญชีของคุณ"
                />
              </div>

              {/* Lazada Affiliate ID */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Lazada LazAffiliate ID
                </label>
                <input
                  type="text"
                  value={lazadaAffiliateId}
                  onChange={(e) => setLazadaAffiliateId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none font-mono"
                  placeholder="กรอก Affiliate ID หลังยืนยันบัญชี"
                />
              </div>

              {/* Lazada Sub-ID Tag */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Lazada Sub-ID Tracking Tag
                </label>
                <input
                  type="text"
                  value={lazadaSubId}
                  onChange={(e) => setLazadaSubId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none font-mono"
                  placeholder="Sub-ID ที่กำหนดในบัญชีของคุณ"
                />
              </div>

              {/* Default Marketplace */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  แพลตฟอร์มปักตะกร้าเริ่มต้น (Default Marketplace)
                </label>
                <select
                  value={defaultMarketplace}
                  onChange={(e) =>
                    setDefaultMarketplace(
                      e.target.value as "shopee" | "lazada"
                    )
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none"
                >
                  <option value="shopee">
                    Shopee Affiliate (ตะกร้าส้ม - ค่าคอมพิเศษ)
                  </option>
                  <option value="lazada">
                    Lazada LazAffiliate (ตะกร้าน้ำเงิน - LazMall)
                  </option>
                </select>
              </div>

              {/* Default Aspect Ratio */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  อัตราส่วนวิดีโอเริ่มต้น (Default Aspect Ratio)
                </label>
                <select
                  value={defaultAspectRatio}
                  onChange={(e) =>
                    setDefaultAspectRatio(
                      e.target.value as "9:16" | "16:9" | "1:1"
                    )
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none"
                >
                  <option value="9:16">
                    9:16 แนวตั้งเต็มจอ (TikTok / Reels / Shorts / ซีรีส์แนวตั้ง)
                  </option>
                  <option value="16:9">16:9 แนวนอน (YouTube Main)</option>
                  <option value="1:1">1:1 จัตุรัส (Feed Post)</option>
                </select>
              </div>

              {/* Default Voice Tone */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  โทนเสียงพากย์และสไตล์สคริปต์เริ่มต้น
                </label>
                <input
                  type="text"
                  value={defaultVoiceTone}
                  onChange={(e) => setDefaultVoiceTone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none"
                />
              </div>

              {/* Admin Email */}
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  อีเมลผู้ดูแลระบบหลัก (Admin Account)
                </label>
                <input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141419] border border-zinc-700 text-xs text-white focus:border-[#06B6D4] focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-zinc-800/80">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAppendSubId}
                  onChange={(e) => setAutoAppendSubId(e.target.checked)}
                  className="rounded border-zinc-700 text-[#06B6D4] focus:ring-[#06B6D4]"
                />
                <span>
                  แนบพารามิเตอร์{" "}
                  <code className="text-[#06B6D4]">?sub_id=...</code>{" "}
                  เข้ากับลิงก์สินค้า Shopee & Lazada อัตโนมัติทุกครั้ง
                </span>
              </label>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyEnvTemplate}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedEnv ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#06B6D4]" />
                  )}
                  <span>คัดลอกเทมเพลต .env</span>
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่าระบบ"}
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
