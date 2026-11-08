import React from "react";
import {
  Play,
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  ShoppingCart,
  Link2,
  Wand2,
  Video,
  Plus,
  ArrowRight,
  Volume2,
  CalendarClock,
  TrendingUp,
} from "lucide-react";
import { ChannelConnection, VideoProject } from "../types";
import { ProductPageShowcase } from "./ProductPageShowcase";

interface LandingShowcaseProps {
  onEnterWorkspace: (initialTab?: string) => void;
  projects: VideoProject[];
  channels: ChannelConnection[];
}

export const LandingShowcase: React.FC<LandingShowcaseProps> = ({
  onEnterWorkspace,
  projects,
  channels,
}) => {
  const featuredProject = projects[0];

  return (
    <div className="min-h-screen bg-[#090A0F] text-slate-100">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-28 border-b border-slate-800/80">
        {/* Subtle Radial Ambient Light */}
        <div
          className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[420px] rounded-full opacity-20 blur-[130px]"
          style={{
            background: "linear-gradient(135deg, #6366F1 0%, #0EA5E9 55%, #10B981 100%)",
          }}
        />

        <div className="max-w-[1200px] mx-auto px-6 relative z-10">
          {/* Center Hero Header */}
          <div className="text-center max-w-3xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-950/80 border border-indigo-500/30 text-xs tracking-wider text-slate-300 mb-5 font-mono">
              <span className="text-cyan-400 font-bold">PROJECT NOVA ECOSYSTEM</span>
              <span className="text-slate-500">/</span>
              <span className="text-[#06B6D4]">SERVICE NODE #07</span>
            </div>

            <div className="inline-flex items-center gap-3 text-xs tracking-wider text-slate-400 mb-4 font-mono-tabular">
              <span className="text-[#06B6D4] font-bold">NOVA // VOOM ENGINE 3.0</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400">★★★★★</span>
              <span>ได้รับความไว้วางใจจาก Affiliate กว่า 5,000+ คน</span>
            </div>

            <h1
              className="font-extrabold tracking-tight text-white mb-6 leading-[1.08]"
              style={{ fontSize: "clamp(2.5rem, 5vw, 4.25rem)", textWrap: "balance" }}
            >
              Automate your{" "}
              <span className="bg-gradient-to-r from-indigo-400 via-sky-400 to-teal-300 bg-clip-text text-transparent">
                TikTok Empire.
              </span>
            </h1>

            <p className="text-base md:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed mb-8">
              เอเจนต์ AI ที่ฉลาดที่สุด ทำหน้าที่ดึงสินค้า เขียนบทพากย์ ตัดต่อวิดีโอ และสุ่มโพสต์ปักตะกร้าลง
              TikTok ของคุณ{" "}
              <span className="text-slate-100 font-semibold">
                แบบไม่ต้องสัมผัสแอปสักคลิกเดียว
              </span>
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                onClick={() => onEnterWorkspace("pipeline")}
                className="px-6 py-3.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 hover:from-indigo-500 hover:to-sky-400 transition-all shadow-lg shadow-sky-500/20 flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>ทดลองใช้ฟรี 7 วัน</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#engine-workflow"
                className="px-6 py-3.5 rounded-xl font-semibold text-sm text-slate-950 bg-white hover:bg-slate-200 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>ดูวิธีทำงาน</span>
              </a>
            </div>

            <p className="text-xs text-slate-500 mt-4">
              ไม่ต้องใช้บัตรเครดิต · ยกเลิกได้ตลอดเวลา · เชื่อมต่อ VOOM API โดยตรง
            </p>
          </div>

          {/* Interactive TikTok Phone Showcase + Flanking Telemetry Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center max-w-5xl mx-auto">
            {/* Left Metric Card: Pipeline & Safety Status */}
            <div className="lg:col-span-3 flex lg:justify-end order-2 lg:order-1">
              <div className="w-full max-w-[260px] mx-auto bg-[#11131C] border border-slate-800/90 rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span>PIPELINE &amp; SAFETY</span>
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-white font-mono-tabular tracking-tight">
                  QUEUE-ONLY
                </div>
                <p className="text-xs text-amber-400 mt-1.5 font-mono-tabular">
                  Auto-Publishing Disabled for Safety
                </p>
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <span>Active Projects</span>
                  <span className="font-mono-tabular text-slate-200">{projects.length} คลิป</span>
                </div>
              </div>
            </div>

            {/* Center 9:16 Phone Mockup */}
            <div className="lg:col-span-6 flex justify-center order-1 lg:order-2">
              <div className="relative w-[310px] sm:w-[330px] aspect-[9/16] rounded-[36px] p-2.5 bg-slate-900 border-2 border-slate-700/80 shadow-2xl">
                {/* Dynamic Island Notch */}
                <div className="absolute top-5 left-1/2 -translate-x-1/2 z-30 w-24 h-6 bg-black rounded-full flex items-center justify-between px-3 border border-slate-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-mono-tabular text-slate-400">REC</span>
                </div>

                {/* Screen Container */}
                <div className="relative w-full h-full rounded-[28px] overflow-hidden bg-slate-950">
                  <img
                    src="/src/assets/images/tiktok_creator_showcase_1793450028275.jpg"
                    alt="AI Sales Agent demonstrating handcrafted brass pot on TikTok"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />

                  {/* Top Feed Tabs */}
                  <div className="absolute top-12 inset-x-0 z-20 flex items-center justify-center gap-5 text-xs font-semibold">
                    <span className="text-white/70">Following</span>
                    <span className="text-white border-b-2 border-white pb-1">For You</span>
                  </div>

                  {/* Right Side Action Bar */}
                  <div className="absolute right-3 bottom-28 z-20 flex flex-col items-center gap-4 text-white">
                    <div className="w-10 h-10 rounded-full border-2 border-sky-400 overflow-hidden bg-slate-900">
                      <img
                        src="/src/assets/images/avatar_alpha_account_1793450029762.jpg"
                        alt="Creator Avatar"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex flex-col items-center">
                      <Heart className="w-6 h-6 fill-white text-white" />
                      <span className="text-[11px] font-mono-tabular mt-0.5">245K</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <MessageCircle className="w-6 h-6 fill-white/90 text-white" />
                      <span className="text-[11px] font-mono-tabular mt-0.5">4.2K</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <Bookmark className="w-6 h-6 fill-white/90 text-white" />
                      <span className="text-[11px] font-mono-tabular mt-0.5">18K</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <Share2 className="w-6 h-6 text-white" />
                      <span className="text-[11px] mt-0.5">Share</span>
                    </div>
                  </div>

                  {/* Measured Bottom Scrim + Caption & Yellow Affiliate Basket */}
                  <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/95 via-black/65 to-transparent pt-16 pb-4 px-4">
                    <div className="text-xs font-bold text-white mb-1 flex items-center gap-1.5">
                      <span>@AI_Sales_Agent</span>
                      <span className="text-sky-400">✓</span>
                    </div>
                    <p className="text-xs text-slate-200 line-clamp-2 mb-2 leading-relaxed pr-10">
                      {featuredProject?.caption_tiktok ||
                        "ไม่ต้องเหนื่อยแพ็คของ แค่ใช้ระบบนี้ดึงคลิปมาตัดต่อใหม่พร้อมปักตะกร้าให้เลย..."}
                    </p>
                    <div className="text-[11px] text-slate-300 flex items-center gap-2 mb-3 font-mono-tabular">
                      <span>♫ Original Sound - AI Beats 2026</span>
                    </div>

                    {/* Affiliate Cart CTA Button inside Phone */}
                    <button
                      onClick={() => onEnterWorkspace("pipeline")}
                      className="w-full bg-zinc-900/95 hover:bg-zinc-900 border border-amber-500/40 rounded-xl p-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                        <ShoppingCart className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white truncate">
                          {featuredProject?.product_name || "หม้อทองเหลืองแท้ตีมือ 2 หู สำหรับต้มและแกง"}
                        </p>
                        <p className="text-[11px] font-semibold text-amber-400 font-mono-tabular">
                          {featuredProject?.price || "฿ 1,990"} · ช้อปเลยตอนนี้
                        </p>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Card: AI Pipeline Status */}
            <div className="lg:col-span-3 flex lg:justify-start order-3">
              <div className="w-full max-w-[260px] mx-auto bg-[#11131C] border border-slate-800/90 rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span>AI PIPELINE</span>
                  <Wand2 className="w-4 h-4 text-indigo-400" />
                </div>
                <p className="text-sm font-semibold text-white mb-2">
                  Generating Video...
                </p>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-3">
                  <div className="w-3/4 h-full bg-gradient-to-r from-indigo-500 to-sky-400 rounded-full" />
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Gemini 3.8 Flash เขียนบทไทย · nano-banana-pro ทำภาพ Composite · Veo 3.1 พากย์เสียง
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Features Grid Section (Matching Screenshot 1) */}
      <section id="features" className="py-20 border-b border-slate-800/80">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2
              className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-3"
              style={{ textWrap: "balance" }}
            >
              Everything you need.{" "}
              <span className="text-slate-400 block mt-1">Built for infinite scale.</span>
            </h2>
            <p className="text-sm md:text-base text-slate-400 leading-relaxed">
              ฟีเจอร์ระดับโลกที่รวมอยู่ในที่เดียว ออกแบบมาเพื่อให้บอททำงานแทนคุณอย่างสมบูรณ์แบบ
              เพิ่มยอดขายทะลุเป้าแบบไร้ขีดจำกัด
            </p>
          </div>

          {/* 5-Card Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Card 1: End-to-End Video Pipeline (Span 7) */}
            <div className="md:col-span-7 bg-[#11131C] border border-slate-800/90 rounded-2xl p-7 flex flex-col justify-between">
              <div className="py-8 flex items-center justify-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300">
                  <Link2 className="w-5 h-5" />
                </div>
                <div className="h-[2px] w-16 sm:w-24 bg-slate-800" />
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Wand2 className="w-5 h-5" />
                </div>
                <div className="h-[2px] w-16 sm:w-24 bg-gradient-to-r from-indigo-500 to-sky-400" />
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-sky-500/40 flex items-center justify-center text-sky-400">
                  <Video className="w-5 h-5" />
                </div>
              </div>

              <div>
                <h3 className="text-xl font-bold text-white mb-2">
                  End-to-End Video Pipeline
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed mb-4">
                  ดึงสินค้าจาก TikTok Shop / Shopee / Lazada → Gemini เขียนบทไทย →
                  nano-banana-pro ทำภาพ composite (อวตาร + สินค้า) → Veo 3.1 สร้างวิดีโอ →
                  ปักตะกร้าโพสต์ลง TikTok อัตโนมัติ
                </p>
                <button
                  onClick={() => onEnterWorkspace("pipeline")}
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>เปิดสตูดิโอสร้างวิดีโอ</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Card 2: Veo 3.1 Voice (Span 5) */}
            <div className="md:col-span-5 bg-[#11131C] border border-slate-800/90 rounded-2xl p-7 flex flex-col justify-between">
              <div className="py-8 flex items-center justify-center gap-1.5">
                {[18, 34, 48, 26, 42, 20, 14].map((height, i) => (
                  <span
                    key={i}
                    className="w-1.5 rounded-full bg-gradient-to-t from-indigo-500 to-sky-400"
                    style={{ height: `${height}px` }}
                  />
                ))}
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white">Veo 3.1 Voice</h3>
                  <Volume2 className="w-4 h-4 text-sky-400" />
                </div>
                <p className="text-sm text-slate-400 leading-relaxed">
                  เสียงพากย์ไทยจาก Veo 3.1 — พูดเฉพาะบทที่กำหนด ปากตรงเสียง ไม่เพี้ยน
                  ไม่มีเสียงรบกวน พร้อมสร้างสคริปต์แยกซีนอัตโนมัติ
                </p>
              </div>
            </div>

            {/* Card 3: Fleet Control (Span 4) */}
            <div className="md:col-span-4 bg-[#11131C] border border-slate-800/90 rounded-2xl p-7 flex flex-col justify-between">
              <div className="space-y-3 mb-6">
                {channels.slice(0, 2).map((acc) => (
                  <div
                    key={acc.id}
                    className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center gap-3"
                  >
                    <img
                      src={acc.avatar_url}
                      alt={acc.account_handle}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">
                        {acc.account_handle.split(" ")[0]}
                      </p>
                      <p className="text-[10px] font-mono-tabular text-emerald-400">
                        ACTIVE FARM · {acc.proxy_region.split(" ")[0]}
                      </p>
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => onEnterWorkspace("fleet")}
                  className="w-full p-2.5 rounded-xl border border-dashed border-slate-700 hover:border-slate-500 text-xs text-slate-400 hover:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Next Account</span>
                </button>
              </div>

              <div>
                <h3 className="text-xl font-bold text-white mb-2">Fleet Control</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  บริหารหลายบัญชี TikTok ในแดชบอร์ดเดียว — สูงสุด 4 บัญชีบน Chrome Server
                  พร้อม residential proxy แยกต่อบัญชีเพื่อลดความเสี่ยงโดน TikTok detect
                </p>
              </div>
            </div>

            {/* Card 4: Smart Schedule (Span 4) */}
            <div className="md:col-span-4 bg-[#11131C] border border-slate-800/90 rounded-2xl p-7 flex flex-col justify-between">
              <div className="space-y-4 my-4">
                {[
                  { time: "18:00", width: "45%", active: false },
                  { time: "20:30", width: "78%", active: true },
                  { time: "23:00", width: "60%", active: false },
                ].map((slot) => (
                  <div key={slot.time} className="flex items-center gap-3">
                    <span
                      className={`text-xs font-mono-tabular ${
                        slot.active ? "text-white font-bold" : "text-slate-500"
                      }`}
                    >
                      {slot.time}
                    </span>
                    <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          slot.active ? "bg-white" : "bg-indigo-500"
                        }`}
                        style={{ width: slot.width }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white">Smart Schedule</h3>
                  <CalendarClock className="w-4 h-4 text-indigo-400" />
                </div>
                <p className="text-sm text-slate-400 leading-relaxed">
                  ตั้งตารางโพสต์เป็นช่วงเวลา (เช่น 08:00 / 12:00 / 20:30) หรือเว้นระยะเป็นนาที
                  — ระบบจัดคิวให้เองตามเวลาไทย
                </p>
              </div>
            </div>

            {/* Card 5: Pipeline Stats (Span 4) */}
            <div className="md:col-span-4 bg-[#11131C] border border-slate-800/90 rounded-2xl p-7 flex flex-col justify-between">
              <div className="my-4 h-28 flex items-center justify-center">
                <svg viewBox="0 0 240 90" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="pipelineCurve" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#312E81" />
                      <stop offset="50%" stopColor="#6366F1" />
                      <stop offset="100%" stopColor="#38BDF8" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 10 75 Q 55 35, 95 55 T 175 18 T 230 35"
                    fill="none"
                    stroke="url(#pipelineCurve)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <circle cx="230" cy="35" r="4.5" fill="#FFFFFF" />
                </svg>
              </div>

              <div>
                <h3 className="text-xl font-bold text-white mb-2">Pipeline Stats</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  ดู timing ทุก stage (สร้างภาพ / วิดีโอ / โพสต์), throughput รายวัน,
                  และสถานะ Queue-Only Safety แบบเรียลไทม์
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture / Step-by-Step Pipeline Section */}
      <section id="engine-workflow" className="py-20">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-mono-tabular uppercase tracking-widest text-sky-400 mb-3">
                THE ENGINE ARCHITECTURE
              </p>
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-4">
                Pipeline ที่ทำงานจริง
                <span className="block text-slate-500 mt-1">ไม่ต้องเขียนโค้ด</span>
              </h2>
              <p className="text-sm md:text-base text-slate-400 leading-relaxed mb-6">
                ระบบทั้งหมด — ตั้งแต่ดึงสินค้า สร้างวิดีโอด้วย AI ไปจนถึงโพสต์ปักตะกร้า —
                ทำงานเป็น pipeline ต่อเนื่อง ทุก 3 นาที auto-pilot จะหยิบงานจากคิวมาทำให้ทันที
              </p>
              <button
                onClick={() => onEnterWorkspace("pipeline")}
                className="px-5 py-3 rounded-xl font-semibold text-sm text-white bg-indigo-600 hover:bg-indigo-500 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>เริ่มรัน Pipeline แรกของคุณ</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-7 space-y-6">
              {[
                {
                  step: "01. Import สินค้า (analyzeProduct)",
                  desc: "แปะลิงก์สินค้าจาก TikTok Shop, Shopee หรือ Lazada ระบบจะสกัดจุดเด่น ราคา กลุ่มเป้าหมาย และ Hook เปิดคลิปให้อัตโนมัติ",
                  actionTab: "pipeline" as const,
                },
                {
                  step: "02. AI สร้างวิดีโอ (renderProjectVideo)",
                  desc: "Gemini 3.8 Flash เขียนบทพากย์ไทย → nano-banana-pro สร้างภาพ composite (อวตาร+สินค้า) → Veo 3.1 สร้างวิดีโอพร้อมเสียงพากย์ตรงปาก",
                  actionTab: "pipeline" as const,
                },
                {
                  step: "03. ตั้งเวลาโพสต์ปักตะกร้า (ScheduledPost & publishPost)",
                  desc: "กระจายคลิปลง TikTok, YouTube Shorts, Instagram Reels และ Facebook ตามช่วงเวลาขายดี พร้อมแนบพิกัดตะกร้าสินค้าอัตโนมัติ",
                  actionTab: "schedule" as const,
                },
                {
                  step: "04. ควบคุมฝูงบัญชี (Fleet Control & channelStatus)",
                  desc: "สลับโพสต์หลายบัญชีพร้อมกันผ่าน Chrome Server แยก Residential Proxy รายบัญชี ปลอดภัยและขยายสเกลได้ไม่จำกัด",
                  actionTab: "fleet" as const,
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => onEnterWorkspace(item.actionTab)}
                  className="p-6 rounded-2xl bg-[#11131C] border border-slate-800/90 hover:border-slate-700 transition-colors cursor-pointer"
                >
                  <h3 className="text-base font-bold text-white mb-1.5">{item.step}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Flagship Product Showcase (Section 7 & 8) matching User Blueprint */}
      <section id="product-suite" className="py-20 border-t border-slate-800/80 bg-[#07080E]">
        <div className="max-w-[1200px] mx-auto px-6">
          <ProductPageShowcase
            onNavigateTo={(tab) => onEnterWorkspace(tab)}
          />
        </div>
      </section>
    </div>
  );
};
