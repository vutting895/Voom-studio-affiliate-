import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Copy,
  Check,
  Video,
  Wand2,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Send,
} from "lucide-react";
import { apiClient } from "../services/apiClient";
import { MarketplaceType } from "../types";

interface AiContentStudioViewProps {
  initialProductName?: string;
  initialMarketplace?: MarketplaceType;
  initialSellingPoints?: string;
  onNavigateTo: (view: string, payload?: any) => void;
  onNotify: (msg: string) => void;
}

const TEMPLATE_PRESETS = [
  {
    id: "prob_sol",
    name: "Problem & Solution (แก้ปัญหาตรงจุด)",
    hook: "ใครที่กำลังเจอปัญหานี้อยู่... ดูคลิปนี้แล้วจะเข้าใจเลย!",
    angle: "เน้นเปิดด้วยปัญหาที่คนดูเจอทุกวัน แล้วเสนอสินค้าเป็นทางออกที่ง่ายและคุ้มค่าที่สุด",
  },
  {
    id: "cost_use",
    name: "Cost-Per-Use (ความคุ้มค่าระยะยาว)",
    hook: "อย่าเพิ่งซื้อถ้ายังไม่รู้เคล็ดลับนี้! ตกวันละไม่ถึง 5 บาท",
    angle: "ชูจุดเด่นเรื่องความทนทาน ใช้นานหลายปี คำนวณความคุ้มค่าเทียบกับการซื้อของถูกแต่พังบ่อย",
  },
  {
    id: "social_proof",
    name: "Social Proof (กระแสบอกต่อ)",
    hook: "ยอดขายทะลุ 10,000 ออเดอร์ใน TikTok! มันดียังไงทำไมคนแย่งกันกด?",
    angle: "ใช้พลังรีวิวและยอดขายจริง สร้างความมั่นใจให้คนที่กำลังลังเล",
  },
  {
    id: "unboxing_test",
    name: "Unboxing & Live Test (แกะกล่องลองจริง)",
    hook: "แกะกล่องของจริงใบนี้ หนักแน่นตามคำเคลมไหม? มาทดสอบพร้อมกัน!",
    angle: "ซูมวัสดุ งานฝีมือ และทดสอบการใช้งานแบบเรียลๆ ให้เห็นผลลัพธ์ทันที",
  },
];

export const AiContentStudioView: React.FC<AiContentStudioViewProps> = ({
  initialProductName = "หม้อทองเหลืองแท้ตีมือ 2 หู สำหรับต้มและแกงไทยโบราณ",
  initialMarketplace = "shopee",
  initialSellingPoints = "ร้อนไว กระจายความร้อนทั่วถึง งานตีมือช่างไทยหนาพิเศษ ไม่ติดก้นหม้อ ใช้ได้นานนับสิบปี",
  onNavigateTo,
  onNotify,
}) => {
  const [productName, setProductName] = useState(initialProductName);
  const [marketplace, setMarketplace] = useState<MarketplaceType>(initialMarketplace);
  const [sellingPoints, setSellingPoints] = useState(initialSellingPoints);
  const [selectedAngle, setSelectedAngle] = useState(TEMPLATE_PRESETS[0].id);
  const [durationSec, setDurationSec] = useState<15 | 30 | 60>(30);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isQueueing, setIsQueueing] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [generatedModel, setGeneratedModel] = useState<string>("gemini-3.8-flash");

  useEffect(() => {
    if (initialProductName) setProductName(initialProductName);
    if (initialMarketplace) setMarketplace(initialMarketplace);
    if (initialSellingPoints) setSellingPoints(initialSellingPoints);
  }, [initialProductName, initialMarketplace, initialSellingPoints]);

  // Generated Content State
  const [generatedScript, setGeneratedScript] = useState({
    hook: "ใครชอบทำแกงหรือขนมไทย ต้องดูหม้อทองเหลืองแท้ตีมือใบนี้เลย กระจายความร้อนดีมาก!",
    scenes: [
      {
        scene: 1,
        time: "0-3s",
        visual: "ถือหม้อทองเหลืองโชว์มุมแสงธรรมชาติ เงางามสะดุดตา",
        audio: "ใครชอบทำแกงหรือขนมไทย ต้องดูหม้อทองเหลืองแท้ตีมือใบนี้เลย!",
        text: "หม้อทองเหลืองแท้ ตีมือช่างไทย",
      },
      {
        scene: 2,
        time: "4-15s",
        visual: "ซูมรอยตีมือลายละเอียด ตั้งไฟอ่อนๆ เดือดทั่วถึงอย่างสม่ำเสมอ",
        audio: "ไม่ต้องเหนื่อยขัดหม้อดำอีกต่อไป ร้อนไว กระจายความร้อนทั่ว ทำขนมไทยก็ไม่ติดก้นหม้อ ล้างออกง่ายมาก",
        text: "ร้อนไว ไม่ติดหม้อ ทนทาน 10 ปี+",
      },
      {
        scene: 3,
        time: "16-25s",
        visual: "เปรียบเทียบขนาดหม้อและหูจับหนาแข็งแรง ไม่ร้อนมือ",
        audio: "หนาพิเศษ ใช้งานได้เป็นสิบปี ตกวันละไม่ถึงบาท คุ้มค่ากว่าซื้อหม้อเคลือบบ่อยๆ แน่นอน",
        text: "หนาพิเศษ งานฝีมือแท้",
      },
      {
        scene: 4,
        time: "26-30s",
        visual: "ชี้ปุ่มตะกร้าสีเหลืองด้านซ้ายล่าง ยิ้มอย่างมั่นใจ",
        audio: "พิกัดปักตะกร้าเหลืองซ้ายมือวันนี้มีส่วนลดส่งฟรี รีบกดก่อนของหมดนะ!",
        text: "พิกัดตะกร้าเหลืองซ้ายมือ ส่งฟรี",
      },
    ],
    captions: {
      tiktok:
        "ไม่ต้องเหนื่อยแพ็คของ แค่ใช้ระบบนี้ดึงคลิปมาตัดต่อใหม่พร้อมปักตะกร้าให้เลย หม้อทองเหลืองแท้ตีมือ #ปักตะกร้า #นายหน้าTikTok #ของใช้ในครัว #Shopeeป้ายยา",
      reels:
        "ยกระดับห้องครัวด้วยหม้อทองเหลืองแท้ตีมือ งานช่างไทยหนาพิเศษ กระจายความร้อนดีเยี่ยม พิกัดในคอมเมนต์/ตะกร้า #ของแต่งบ้าน #ครัวไทย #Affiliate",
      shorts:
        "รีวิวหม้อทองเหลืองแท้ตีมือ ร้อนไว ไม่ติดก้นหม้อ ทำอาหารอร่อยขึ้นทันตา! #Shorts #รีวิวของดีบอกต่อ #ครัวไทย",
      facebook:
        "หม้อทองเหลืองแท้ 2 หู สำหรับคนรักอาหารไทย งานตีมือหนาพิเศษ ร้อนไว ทำแกงและขนมไทยไม่ติดก้นหม้อ สั่งซื้อได้ที่ลิงก์ในคอมเมนต์เลยครับ",
    },
    seo_hashtags: ["#ปักตะกร้า", "#นายหน้าTikTok", "#ของใช้ในครัว", "#รีวิวของดีบอกต่อ", "#Shopeeป้ายยา"],
    compliance_passed: true,
  });

  const handleGenerateAI = async () => {
    if (!productName.trim()) {
      onNotify("กรุณากรอกชื่อสินค้าก่อนสร้างสคริปต์");
      return;
    }
    setIsGenerating(true);
    try {
      const activePreset = TEMPLATE_PRESETS.find((p) => p.id === selectedAngle) || TEMPLATE_PRESETS[0];
      const res = await apiClient.ai.contentStudio({
        product_name: productName.trim(),
        marketplace,
        selling_points: sellingPoints.trim(),
        angle: selectedAngle,
        angle_label: activePreset.name,
        hook_seed: activePreset.hook,
        duration_sec: durationSec,
      });

      setGeneratedModel(res.model || "gemini-3.8-flash");
      setGeneratedScript({
        hook: res.hook,
        scenes: res.scenes,
        captions: res.captions,
        seo_hashtags: res.seo_hashtags,
        compliance_passed: res.compliance_passed,
      });

      onNotify(`สร้างสคริปต์และแคปชัน 4 ช่องทางสำเร็จ (${res.model})`);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถเรียกใช้ AI Content Studio API ได้");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    onNotify("คัดลอกข้อความสำเร็จแล้ว");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handlePushToApprovalQueue = async () => {
    if (!productName.trim()) {
      onNotify("กรุณากรอกชื่อสินค้าก่อนส่งเข้าคิวอนุมัติ");
      return;
    }
    setIsQueueing(true);
    try {
      const created = await apiClient.v2.approvalQueue.create({
        title: `สคริปต์ AI: ${productName.trim().slice(0, 60)}`,
        product_name: productName.trim(),
        marketplace,
        target_platforms: ["tiktok", "instagram", "youtube"],
        caption: generatedScript.captions.tiktok,
        hashtags: generatedScript.seo_hashtags,
        scheduled_time: "18:00 น. (AI Optimal Slot)",
        compliance_checked: generatedScript.compliance_passed,
        sub_id: `${marketplace}_studio_${Date.now().toString().slice(-4)}`,
      });
      onNotify("ส่งสคริปต์และแคปชันเข้าสู่ Approval Queue (คิวอนุมัติ) เรียบร้อยแล้ว");
      onNavigateTo("autopilot", { newApprovalItem: created.item });
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถบันทึกเข้าคิวอนุมัติได้");
    } finally {
      setIsQueueing(false);
    }
  };

  const updateCaption = (platform: "tiktok" | "reels" | "shorts" | "facebook", val: string) => {
    setGeneratedScript((prev) => ({
      ...prev,
      captions: {
        ...prev.captions,
        [platform]: val,
      },
    }));
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-[#11121A] border border-zinc-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI COPYWRITER, SCRIPTWRITER & COMPLIANCE ENGINE · {generatedModel.toUpperCase()}</span>
          </div>
          <h1 className="text-2xl font-black text-white">
            AI Content Studio — สร้างบทความ แคปชัน & สคริปต์วิดีโอ
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            ใช้ Gemini 3.8 Flash ช่วยคิดมุมขาย แคปชัน 4 แพลตฟอร์ม และสคริปต์ 9:16 ที่ผ่านการตรวจเกณฑ์โฆษณา
          </p>
        </div>

        <button
          onClick={handlePushToApprovalQueue}
          disabled={isQueueing}
          className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-black text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer"
        >
          {isQueueing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>ส่งเข้าคิวอนุมัติ (Approval Queue)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left (5 Cols): Prompt Controls & Presets */}
        <div className="lg:col-span-5 space-y-5">
          <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-cyan-400" />
              <span>ตั้งค่าโจทย์สินค้า (Product Parameters)</span>
            </h3>

            {/* Product Name */}
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-300 font-medium">ชื่อสินค้าที่ต้องการโปรโมต:</label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="ระบุชื่อสินค้า..."
                className="w-full text-xs p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            {/* Marketplace */}
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-300 font-medium">ตลาดปลายทาง (Marketplace):</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMarketplace("shopee")}
                  className={`p-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    marketplace === "shopee"
                      ? "bg-orange-950 text-orange-300 border-orange-500"
                      : "bg-zinc-950 text-zinc-400 border-zinc-800"
                  }`}
                >
                  Shopee Affiliate
                </button>
                <button
                  type="button"
                  onClick={() => setMarketplace("lazada")}
                  className={`p-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    marketplace === "lazada"
                      ? "bg-blue-950 text-blue-300 border-blue-500"
                      : "bg-zinc-950 text-zinc-400 border-zinc-800"
                  }`}
                >
                  Lazada Affiliate
                </button>
              </div>
            </div>

            {/* Key Selling Points */}
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-300 font-medium">จุดเด่น / คุณประโยชน์สำคัญ:</label>
              <textarea
                value={sellingPoints}
                onChange={(e) => setSellingPoints(e.target.value)}
                rows={3}
                placeholder="ระบุคุณสมบัติเด่น ข้อดี หรือสเปกสำคัญ..."
                className="w-full text-xs p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            {/* Script Duration */}
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-300 font-medium">ความยาวคลิปวิดีโอ (Video Duration):</label>
              <div className="grid grid-cols-3 gap-2">
                {[15, 30, 60].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDurationSec(d as 15 | 30 | 60)}
                    className={`py-1.5 rounded-xl text-xs font-mono font-bold border transition-colors cursor-pointer ${
                      durationSec === d
                        ? "bg-cyan-400 text-black border-cyan-400"
                        : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white"
                    }`}
                  >
                    {d} วินาที
                  </button>
                ))}
              </div>
            </div>

            {/* Template Angle Presets */}
            <div className="space-y-2 pt-2 border-t border-zinc-800">
              <label className="text-xs text-zinc-300 font-medium">เลือกมุมนำเสนอ (Viral Hook Angle):</label>
              <div className="space-y-1.5">
                {TEMPLATE_PRESETS.map((preset) => (
                  <div
                    key={preset.id}
                    onClick={() => setSelectedAngle(preset.id)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      selectedAngle === preset.id
                        ? "bg-cyan-950/40 border-cyan-500 text-white"
                        : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    <div className="text-xs font-bold text-white">{preset.name}</div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">{preset.angle}</p>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={handleGenerateAI}
              disabled={isGenerating}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 hover:from-cyan-300 hover:to-indigo-400 disabled:opacity-60 text-black text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>กำลังประมวลผลสคริปต์ด้วย Gemini...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>สร้างสคริปต์ & แคปชันอัตโนมัติ</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right (7 Cols): Generated Script Breakdown & Multi-Platform Captions */}
        <div className="lg:col-span-7 space-y-5">
          {/* Script Timeline Breakdown */}
          <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">
                  สคริปต์แยกซีน (Scene Sequence Breakdown · {durationSec}s)
                </h3>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{generatedScript.compliance_passed ? "COMPLIANCE PASSED" : "REVIEW NEEDED"}</span>
              </div>
            </div>

            {/* Editable Hook Display */}
            <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/30 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold">
                  HOOK 3 วินาทีแรก (แก้ไขได้)
                </span>
                <button
                  onClick={() => handleCopy(generatedScript.hook, "hook")}
                  className="text-[11px] text-cyan-300 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "hook" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>คัดลอก Hook</span>
                </button>
              </div>
              <input
                type="text"
                value={generatedScript.hook}
                onChange={(e) => setGeneratedScript((prev) => ({ ...prev, hook: e.target.value }))}
                className="w-full text-xs font-bold text-white bg-black/30 px-2.5 py-1.5 rounded-lg border border-cyan-500/20 focus:outline-none focus:border-cyan-400"
              />
            </div>

            {/* Scenes List */}
            <div className="space-y-3">
              {generatedScript.scenes.map((sc) => (
                <div
                  key={sc.scene}
                  className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span className="font-bold text-cyan-300">ซีนที่ {sc.scene} ({sc.time})</span>
                    <span className="text-yellow-400">ข้อความบนจอ: "{sc.text}"</span>
                  </div>
                  <div className="text-zinc-300">
                    <span className="text-zinc-500">ภาพที่ปรากฏ:</span> {sc.visual}
                  </div>
                  <div className="text-white font-medium bg-black/40 p-2 rounded-lg border border-zinc-800/60">
                    <span className="text-cyan-400 font-mono text-[10px] uppercase">เสียงพากย์:</span>{" "}
                    "{sc.audio}"
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Multi-Platform Caption Generator */}
          <div className="p-5 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center justify-between">
              <span>แคปชันแยกตามแพลตฟอร์ม (แก้ไขก่อนส่งเข้าคิวได้)</span>
              <span className="text-[11px] font-mono text-zinc-400">4 Channels Ready</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { key: "tiktok" as const, label: "TikTok Shop Caption", color: "text-pink-400" },
                { key: "reels" as const, label: "Instagram Reels Caption", color: "text-purple-400" },
                { key: "shorts" as const, label: "YouTube Shorts Caption", color: "text-red-400" },
                { key: "facebook" as const, label: "Facebook Page Caption", color: "text-blue-400" },
              ].map((plat) => (
                <div key={plat.key} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className={plat.color}>{plat.label}</span>
                    <button
                      onClick={() => handleCopy(generatedScript.captions[plat.key], plat.key)}
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === plat.key ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === plat.key ? "คัดลอกแล้ว" : "คัดลอก"}</span>
                    </button>
                  </div>
                  <textarea
                    value={generatedScript.captions[plat.key]}
                    onChange={(e) => updateCaption(plat.key, e.target.value)}
                    rows={3}
                    className="w-full text-xs text-zinc-300 bg-zinc-950 p-2 rounded-lg border border-zinc-800/80 leading-relaxed focus:outline-none focus:border-cyan-400"
                  />
                </div>
              ))}
            </div>

            {/* Hashtag Cloud */}
            <div className="pt-2 border-t border-zinc-800 flex items-center justify-between flex-wrap gap-2">
              <div className="flex flex-wrap gap-1.5">
                {generatedScript.seo_hashtags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-700 text-cyan-300 font-mono"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <button
                onClick={() => handleCopy(generatedScript.seo_hashtags.join(" "), "hashtags")}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>คัดลอกแฮชแท็กทั้งหมด</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
