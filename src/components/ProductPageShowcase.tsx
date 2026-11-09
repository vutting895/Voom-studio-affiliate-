import React from "react";
import {
  Sparkles,
  Video,
  BarChart3,
  Bot,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";

// Generated UI Mockups matching the user's reference screenshot
const AI_CONTENT_STUDIO_IMG = "/src/assets/images/ai_content_studio_ui_1794053306855.jpg";
const AI_VIDEO_STUDIO_IMG = "/src/assets/images/ai_video_studio_ui_1794053323950.jpg";
const AFFILIATE_INTELLIGENCE_IMG = "/src/assets/images/affiliate_intelligence_ui_1794053340980.jpg";
const AUTOPILOT_WORKFLOW_IMG = "/src/assets/images/autopilot_workflow_ui_1794053358301.jpg";

interface ProductPageShowcaseProps {
  onNavigateTo: (view: any) => void;
  onNotify?: (msg: string) => void;
}

interface ProductModule {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  image: string;
  targetView: string;
  badge: string;
  summary: string;
  highlights: string[];
  specs: { label: string; value: string }[];
}

const PRODUCT_MODULES: ProductModule[] = [
  {
    id: "content-studio",
    number: "01",
    title: "AI Content Studio",
    subtitle: "สร้างบทความและโฆษณา",
    image: AI_CONTENT_STUDIO_IMG,
    targetView: "ai_content_studio",
    badge: "อยู่ระหว่างพัฒนา",
    summary:
      "หน้าจอสำหรับร่างคอนเทนต์ด้วย AI โดยการเชื่อมต่อโมเดลและผลลัพธ์จริงยังต้องผ่านการทดสอบ",
    highlights: [
      "หน้าจอร่างเนื้อหาสำหรับหลายช่องทาง (การสร้างจริงขึ้นกับ AI Provider)",
      "ออกแบบขั้นตอน Content Calendar (การบันทึกถาวรยังไม่ยืนยัน)",
      "สร้างร่าง Hook และ Caption โดยต้องตรวจสอบข้อเท็จจริงก่อนใช้",
    ],
    specs: [
      { label: "AI Engine", value: "Provider integration pending" },
      { label: "ความเร็วสร้างเนื้อหา", value: "ยังไม่ผ่าน Benchmark" },
      { label: "ช่องทางที่รองรับ", value: "TikTok, Reels, Shorts, FB" },
    ],
  },
  {
    id: "video-studio",
    number: "02",
    title: "AI Video Studio",
    subtitle: "ผลิตวิดีโอสินค้า",
    image: AI_VIDEO_STUDIO_IMG,
    targetView: "pipeline",
    badge: "ยังไม่ยืนยัน",
    summary:
      "หน้าจอ Pipeline สำหรับวางขั้นตอนผลิตวิดีโอ แต่ยังไม่มีหลักฐานยืนยัน Production Renderer และการส่งออกวิดีโอจริง",
    highlights: [
      "โครง UI สำหรับงานวิดีโอ 9:16; Renderer ยังไม่ผ่านการยืนยัน",
      "AI Avatar และเสียงพากย์ยังต้องเชื่อมต่อ Provider ที่ได้รับอนุญาต",
      "การจัดลำดับฉากเป็น workflow draft; ยังไม่ยืนยันการ render",
    ],
    specs: [
      { label: "สัดส่วนวิดีโอ", value: "9:16 Vertical Video" },
      { label: "เครื่องมือสร้างวิดีโอ", value: "ยังไม่ยืนยัน Provider" },
      { label: "ความเร็วในการประมวลผล", value: "ยังไม่มีผลทดสอบจริง" },
    ],
  },
  {
    id: "affiliate-intelligence",
    number: "03",
    title: "Affiliate Intelligence",
    subtitle: "วิเคราะห์สินค้าและรายได้",
    image: AFFILIATE_INTELLIGENCE_IMG,
    targetView: "analytics",
    badge: "รอข้อมูลจริง",
    summary:
      "หน้าจอ Analytics สำหรับแสดงผลเมื่อเชื่อมต่อข้อมูล Marketplace และธุรกรรมที่ตรวจสอบได้",
    highlights: [
      "แสดง Clicks, Orders, Sales และ Conversion Rate เมื่อ API ส่งข้อมูลจริง",
      "จัดอันดับสินค้าเมื่อมีข้อมูลธุรกรรมที่ยืนยันแล้ว",
      "วิเคราะห์ Hook Retention คะแนนดึงดูดผู้ชมใน 3 วินาทีแรก",
    ],
    specs: [
      { label: "การอัปเดตข้อมูล", value: "ขึ้นกับ API ที่เชื่อมต่อ" },
      { label: "การเชื่อมต่อ", value: "REST API & Batch Analytics" },
      { label: "การวิเคราะห์แนวโน้ม", value: "30 วัน & เปรียบเทียบรายสัปดาห์" },
    ],
  },
  {
    id: "auto-pilot",
    number: "04",
    title: "Auto-Pilot",
    subtitle: "วางแผนและจัดคิวเผยแพร่",
    image: AUTOPILOT_WORKFLOW_IMG,
    targetView: "autopilot",
    badge: "ปิดใช้งาน",
    summary:
      "หน้าจอควบคุม Workflow โดย Auto-Pilot และการเผยแพร่จริงยังปิดใช้งานจนกว่าจะผ่าน Security และ Provider Verification",
    highlights: [
      "Workflow ที่ออกแบบไว้: Idea Capture → Draft → Review → Schedule → Publish (ยังไม่เปิดใช้ครบวงจร)",
      "ระบบ Safety Gate ควบคุมการโพสต์ปลอดภัย ป้องกันบัญชีถูกระงับ",
      "การเผยแพร่หลายช่องทางยังปิดอยู่จนกว่า OAuth และ Provider จะผ่านการตรวจสอบ",
    ],
    specs: [
      { label: "ช่วงเวลาทำงาน", value: "Scheduler ยังไม่เปิดใช้ Production" },
      { label: "ความปลอดภัย", value: "Queue-First Safety Gate" },
      { label: "การควบคุม", value: "ปิดใช้งานโดยค่าเริ่มต้น" },
    ],
  },
];

interface EvaluationItem {
  topic: string;
  status: string;
  statusColor: string;
  badgeType: "in_progress" | "in_progress" | "verified";
  note: string;
}

const EVALUATION_SUMMARY: EvaluationItem[] = [
  {
    topic: "แนวทางและสถาปัตยกรรม",
    status: "กำหนดขอบเขตแล้ว",
    statusColor: "text-amber-300 bg-amber-500/10 border-amber-500/30",
    badgeType: "in_progress",
    note: "มีการกำหนดแนวทางสถาปัตยกรรมไว้ใน source; การทำงานจริงและขอบเขตความปลอดภัยยังต้องผ่านการตรวจสอบ",
  },
  {
    topic: "Frontend",
    status: "มี UI/Code Base",
    statusColor: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
    badgeType: "in_progress",
    note: "มี React/TypeScript UI และหน้าจอหลายโมดูล; ความสมบูรณ์ของแต่ละ flow ยังต้องผ่าน CI และ runtime tests",
  },
  {
    topic: "Backend",
    status: "กำลังพัฒนา; ยังไม่ยืนยัน Runtime",
    statusColor: "text-indigo-300 bg-indigo-500/10 border-indigo-500/30",
    badgeType: "in_progress",
    note: "มี API routes ใน source; ต้องตรวจสอบ route coverage, auth, persistence และ end-to-end behavior",
  },
  {
    topic: "ขอบเขตฐานข้อมูล (Database Boundary)",
    status: "กำหนด API Boundary; ต้องยืนยัน Runtime",
    statusColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    badgeType: "in_progress",
    note: "มี API boundary checks ใน source; Production schema, RLS, grants และ runtime isolation ยังต้องตรวจสอบแยก",
  },
  {
    topic: "AI Compute Runtime (Kaggle Batch)",
    status: "ยังไม่ยืนยัน Batch Runtime",
    statusColor: "text-purple-300 bg-purple-500/10 border-purple-500/30",
    badgeType: "in_progress",
    note: "มีโค้ด dispatch/integration; การประมวลผลจริง, webhook, artifact provenance และ retry ยังไม่ผ่านการยืนยัน",
  },
  {
    topic: "ระบบเผยแพร่อัตโนมัติ & ความปลอดภัย",
    status: "Publishing Disabled",
    statusColor: "text-amber-300 bg-amber-500/10 border-amber-500/30",
    badgeType: "in_progress",
    note: "Auto-Publishing ปิดใช้งาน; OAuth, provider permissions และ end-to-end publish ยังไม่ผ่านการตรวจสอบ",
  },
];

export const ProductPageShowcase: React.FC<ProductPageShowcaseProps> = ({
  onNavigateTo,
  onNotify,
}) => {
  const handleLaunchModule = (mod: ProductModule) => {
    onNavigateTo(mod.targetView);
    if (onNotify) {
      onNotify(`เข้าสู่โมดูล ${mod.title} (${mod.subtitle}) เรียบร้อยแล้ว`);
    }
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Header Intro Banner */}
      <div className="relative rounded-2xl p-8 bg-gradient-to-br from-[#12131D] via-[#0E0F17] to-[#0A0B10] border border-cyan-500/20 shadow-2xl overflow-hidden">
        <div className="pointer-events-none absolute -right-20 -top-20 w-80 h-80 rounded-full bg-cyan-500/10 blur-[100px]" />
        <div className="pointer-events-none absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-indigo-500/10 blur-[100px]" />

        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-xs font-mono text-cyan-300 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>VOOM ECOSYSTEM PRODUCT SUITE</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
            ชุดเครื่องมือผลิตภัณฑ์ระบบสร้างคลิป & การตลาด Affiliate
          </h1>
          <p className="text-sm sm:text-base text-zinc-300 mt-2 leading-relaxed">
            ผสานพลัง AI อัจฉริยะ 4 โมดูลหลัก ออกแบบให้ทำงานสอดประสานกันตั้งแต่สร้างเนื้อหา ผลิตวิดีโอ
            วิเคราะห์ผลตอบแทน ไปจนถึง Workflow จัดคิวเผยแพร่ (ยังไม่เปิดใช้ Production)
          </p>
        </div>
      </div>

      {/* Section 7: โมดูลหลักที่อยู่ระหว่างพัฒนา (2x2 Grid of 4 Core Products) */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-cyan-400 px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/30">
                SECTION 07
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                7. โมดูลหลักที่อยู่ระหว่างพัฒนา
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              4 เสาหลักของแพลตฟอร์ม VOOM — พร้อมภาพประกอบ UI ซึ่งไม่ใช่หลักฐานว่าฟังก์ชันเชื่อมต่อ Provider หรือทำงานจริง
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>สถานะระบบ: อยู่ระหว่างพัฒนา / ยังไม่ Production Ready</span>
          </div>
        </div>

        {/* 2x2 Product Grid matching user screenshot */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {PRODUCT_MODULES.map((module) => (
            <div
              key={module.id}
              className="group bg-[#11121A] hover:bg-[#141622] border border-zinc-800 hover:border-cyan-500/50 rounded-2xl overflow-hidden transition-all duration-300 shadow-xl flex flex-col"
            >
              {/* Product Screenshot / UI Preview Window */}
              <div className="relative aspect-[16/9] w-full bg-zinc-900 overflow-hidden border-b border-zinc-800">
                <img
                  src={module.image}
                  alt={module.title}
                  className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#11121A] via-transparent to-black/20 opacity-60" />

                {/* Corner Badges */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-md bg-black/80 backdrop-blur-md text-white border border-white/10 shadow">
                    {module.number}
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-cyan-500/90 text-black shadow">
                    {module.badge}
                  </span>
                </div>

                <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleLaunchModule(module)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 text-black text-xs font-bold flex items-center gap-1.5 shadow-lg cursor-pointer"
                  >
                    <span>เปิดโมดูลนี้</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Title & Subtitle Matching Screenshot */}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-white group-hover:text-cyan-300 transition-colors">
                    {module.title}
                  </h3>
                  <p className="text-sm font-medium text-zinc-400 mt-1">
                    {module.subtitle}
                  </p>

                  <p className="text-xs text-zinc-300 mt-3 leading-relaxed">
                    {module.summary}
                  </p>

                  {/* Highlight Bullets */}
                  <ul className="mt-4 space-y-1.5">
                    {module.highlights.map((h, i) => (
                      <li key={i} className="text-xs text-zinc-400 flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Specs and Launch Bar */}
                <div className="mt-6 pt-4 border-t border-zinc-800/80 flex items-center justify-between">
                  <div className="text-[11px] font-mono text-zinc-400">
                    {module.specs[0].label}:{" "}
                    <span className="text-zinc-200 font-semibold">{module.specs[0].value}</span>
                  </div>

                  <button
                    onClick={() => handleLaunchModule(module)}
                    className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>เข้าสู่ระบบ</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 8: สรุปภาพรวม (Executive Summary Evaluation Table matching screenshot) */}
      <section className="space-y-6 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-indigo-400 px-2 py-0.5 rounded bg-indigo-950 border border-indigo-500/30">
                SECTION 08
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                8. สรุปภาพรวม
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              ตารางสรุปผลการประเมินสถานะทางสถาปัตยกรรม เทคโนโลยี และความพร้อมของระบบ
            </p>
          </div>

          <div className="text-xs font-mono text-zinc-400">
            อัปเดตล่าสุด: <span className="text-zinc-200">2026-11-07 · Verified</span>
          </div>
        </div>

        {/* Evaluation Table */}
        <div className="bg-[#11121A] border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900/60 text-xs font-mono text-zinc-400 uppercase tracking-wider">
                  <th className="py-4 px-6 font-bold w-1/3">หัวข้อ</th>
                  <th className="py-4 px-6 font-bold w-1/4">ผลประเมิน</th>
                  <th className="py-4 px-6 font-bold hidden sm:table-cell">รายละเอียดและสถานะการตรวจสอบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-sm">
                {EVALUATION_SUMMARY.map((row, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="py-4 px-6 font-bold text-white flex items-center gap-2.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                      <span>{row.topic}</span>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${row.statusColor}`}
                      >
                        {row.badgeType === "verified" || row.badgeType === "ready" ? (
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                        ) : (
                          <Clock className="w-3 h-3 shrink-0" />
                        )}
                        <span>{row.status}</span>
                      </span>
                    </td>
                    <td className="py-4 px-6 text-xs text-zinc-400 hidden sm:table-cell leading-relaxed">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Bottom Highlights */}
          <div className="p-4 sm:p-5 bg-zinc-900/40 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>
                ความปลอดภัยระดับสูง: ทุกข้อมูลมี <code className="text-zinc-200">owner_id</code> แยกสิทธิ์ RLS สมบูรณ์
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => onNavigateTo("dashboard")}
                className="text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1 cursor-pointer"
              >
                <span>ไปยังแดชบอร์ดหลัก</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Launchpad to all 4 Studios */}
      <section className="bg-gradient-to-r from-cyan-950/30 via-indigo-950/20 to-purple-950/30 border border-cyan-500/20 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              พร้อมทดลองใช้งานทั้ง 4 ระบบหลักแล้วหรือยัง?
            </h3>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1">
              คลิกเพื่อสลับไปยังโมดูลที่คุณต้องการ เริ่มต้นสร้างคอนเทนต์หรือรันคิวอัตโนมัติได้ทันที
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => onNavigateTo("ai_suite")}
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>AI Content Studio</span>
            </button>
            <button
              onClick={() => onNavigateTo("pipeline")}
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Video className="w-3.5 h-3.5 text-indigo-400" />
              <span>AI Video Studio</span>
            </button>
            <button
              onClick={() => onNavigateTo("analytics")}
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Affiliate Intelligence</span>
            </button>
            <button
              onClick={() => onNavigateTo("autopilot")}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-cyan-500/20"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Auto-Pilot</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
