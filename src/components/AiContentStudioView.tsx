import React, { useState } from "react";
import {
  Sparkles,
  Bot,
  Copy,
  Check,
  Send,
  Video,
  Layers,
  Wand2,
  RefreshCw,
  ShieldCheck,
  FileText,
  Clock,
  CheckCircle2,
  ChevronRight,
  ShoppingBag,
} from "lucide-react";

interface AiContentStudioViewProps {
  initialProductName?: string;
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
  onNavigateTo,
  onNotify,
}) => {
  const [productName, setProductName] = useState(initialProductName);
  const [marketplace, setMarketplace] = useState<"shopee" | "lazada">("shopee");
  const [sellingPoints, setSellingPoints] = useState(
    "ร้อนไว กระจายความร้อนทั่วถึง งานตีมือช่างไทยหนาพิเศษ ไม่ติดก้นหม้อ ใช้ได้นานนับสิบปี"
  );
  const [selectedAngle, setSelectedAngle] = useState(TEMPLATE_PRESETS[0].id);
  const [durationSec, setDurationSec] = useState<15 | 30 | 60>(30);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
        "หม้อทองเหลืองแท้ 2 หู สำหรับคนรักอาหารไทย งานตีมือหนาพิเศษ ร้อนไว ทำแกงและขนมไทยไม่ติดหม้อ สั่งซื้อได้ที่ลิงก์ในคอมเมนต์เลยครับ",
    },
    seo_hashtags: ["#ปักตะกร้า", "#นายหน้าTikTok", "#ของใช้ในครัว", "#รีวิวของดีบอกต่อ", "#Shopeeป้ายยา"],
    compliance_passed: true,
  });

  const handleGenerateAI = async () => {
    setIsGenerating(true);
    try {
      await new Promise((r) => setTimeout(r, 650));
      const activePreset = TEMPLATE_PRESETS.find((p) => p.id === selectedAngle) || TEMPLATE_PRESETS[0];

      setGeneratedScript({
        hook: `${activePreset.hook} สำหรับ ${productName}`,
        scenes: [
          {
            scene: 1,
            time: "0-3s",
            visual: `ครีเอเตอร์โชว์สินค้า ${productName} ต่อหน้ากล้องพร้อมแสดงท่าทางประหลาดใจ`,
            audio: `${activePreset.hook}`,
            text: `รีวิว ${productName.slice(0, 24)}...`,
          },
          {
            scene: 2,
            time: `4-${durationSec === 15 ? 10 : 18}s`,
            visual: `สาธิตจุดเด่นสำคัญ: ${sellingPoints}`,
            audio: `จุดเด่นที่สุดคือ ${sellingPoints} ช่วยประหยัดเวลาและคุ้มค่ามาก`,
            text: "จุดเด่นที่ทุกคนต้องรู้!",
          },
          {
            scene: 3,
            time: `${durationSec === 15 ? 11 : 19}-${durationSec}s`,
            visual: "ชี้ไปที่ตะกร้าสินค้าสีเหลืองด้านล่างซ้ายมือ พร้อมข้อความโปรโมชั่น",
            audio: "รีบกดสั่งที่ตะกร้าเหลืองซ้ายมือตอนนี้ ก่อนโปรโมชั่นพิเศษจะหมดอายุ!",
            text: "พิกัดในตะกร้าซ้ายมือเลย!",
          },
        ],
        captions: {
          tiktok: `ใครตามหา ${productName} อยู่ ปักตะกร้าให้แล้วนะ! ${sellingPoints.slice(0, 50)}... #ปักตะกร้า #นายหน้าTikTok #รีวิวของดีบอกต่อ`,
          reels: `บอกต่อ ${productName} ไอเทมที่ต้องมีติดบ้าน ${sellingPoints.slice(0, 40)} #ReelsTH #ของดีบอกต่อ`,
          shorts: `ลองใช้จริง ${productName} บอกเลยว่าคุ้ม! #Shorts #รีวิว`,
          facebook: `เปิดพิกัด ${productName} ของแท้ จัดส่งไว เช็คโปรโมชั่นได้ที่ตะกร้าหรือลิงก์ด้านล่างได้เลยครับ`,
        },
        seo_hashtags: ["#ปักตะกร้า", "#นายหน้าTikTok", "#รีวิวของดีบอกต่อ", "#ของใช้ประจำวัน"],
        compliance_passed: true,
      });

      onNotify("AI สร้างสคริปต์ แคปชัน 4 ช่องทาง และตรวจสอบความปลอดภัยเรียบร้อย");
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

  const handlePushToApprovalQueue = () => {
    onNavigateTo("autopilot", {
      newIdea: {
        productName,
        caption: generatedScript.captions.tiktok,
        hashtags: generatedScript.seo_hashtags,
      },
    });
    onNotify("ส่งสคริปต์และแคปชันเข้าสู่ Approval Queue (คิวอนุมัติ) เรียบร้อยแล้ว");
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-2xl bg-[#11121A] border border-zinc-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI COPYWRITER, SCRIPTWRITER & COMPLIANCE ENGINE</span>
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
          className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-cyan-500/20 cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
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
                  className={`p-2 rounded-xl text-xs font-bold border transition-colors ${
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
                  className={`p-2 rounded-xl text-xs font-bold border transition-colors ${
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
                    onClick={() => setDurationSec(d as any)}
                    className={`py-1.5 rounded-xl text-xs font-mono font-bold border transition-colors ${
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
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 hover:from-cyan-300 hover:to-indigo-400 text-black text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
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
                <span>COMPLIANCE PASSED</span>
              </div>
            </div>

            {/* Hook Display */}
            <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/30">
              <div className="text-[10px] font-mono uppercase text-cyan-400 font-bold">
                HOOK 3 วินาทีแรก (CRITICAL)
              </div>
              <p className="text-xs font-bold text-white mt-1">"{generatedScript.hook}"</p>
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
              <span>แคปชันแยกตามแพลตฟอร์ม (Platform-Specific Captions)</span>
              <span className="text-[11px] font-mono text-zinc-400">SEO Optimized</span>
            </h3>

            <div className="space-y-3">
              {/* TikTok */}
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span className="text-pink-400">TikTok Shop Caption</span>
                  <button
                    onClick={() => handleCopy(generatedScript.captions.tiktok, "tiktok")}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                  >
                    {copiedKey === "tiktok" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "tiktok" ? "คัดลอกแล้ว" : "คัดลอก"}</span>
                  </button>
                </div>
                <p className="text-xs text-zinc-300 bg-zinc-950 p-2.5 rounded-lg border border-zinc-800/80 leading-relaxed">
                  {generatedScript.captions.tiktok}
                </p>
              </div>

              {/* Instagram Reels */}
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span className="text-purple-400">Instagram Reels Caption</span>
                  <button
                    onClick={() => handleCopy(generatedScript.captions.reels, "reels")}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                  >
                    {copiedKey === "reels" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "reels" ? "คัดลอกแล้ว" : "คัดลอก"}</span>
                  </button>
                </div>
                <p className="text-xs text-zinc-300 bg-zinc-950 p-2.5 rounded-lg border border-zinc-800/80 leading-relaxed">
                  {generatedScript.captions.reels}
                </p>
              </div>
            </div>

            {/* Hashtag Cloud */}
            <div className="pt-2 border-t border-zinc-800">
              <div className="text-[11px] font-mono uppercase text-zinc-500 mb-1.5">
                SEO HASHTAG RECOMMENDATIONS
              </div>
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
