import React, { useMemo, useState } from "react";
import { ArrowUpRight, Check, Copy, ExternalLink, LockKeyhole, ShieldCheck } from "lucide-react";
import { getSocialCallbackUri, SOCIAL_PROVIDER_CONFIG, type SocialProvider } from "../services/socialProviderConfig";

interface SocialAccountsDashboardProps {
  onNotify: (message: string) => void;
}

const PLATFORM_STYLE: Record<SocialProvider, { accent: string; background: string }> = {
  tiktok: { accent: "text-white", background: "bg-zinc-900" },
  instagram: { accent: "text-pink-300", background: "bg-pink-500/10" },
  youtube: { accent: "text-red-300", background: "bg-red-500/10" },
  facebook: { accent: "text-blue-300", background: "bg-blue-500/10" },
};

export function SocialAccountsDashboard({ onNotify }: SocialAccountsDashboardProps) {
  const [copying, setCopying] = useState<SocialProvider | null>(null);
  // The OAuth callback belongs to the API origin, not necessarily the frontend host.
  // Keep it blank until the backend origin is explicitly configured and verified.
  const callbackOrigin = import.meta.env.VITE_OAUTH_CALLBACK_ORIGIN || "";
  const callbackUris = useMemo(() => {
    if (!callbackOrigin) return {} as Partial<Record<SocialProvider, string>>;
    try {
      return Object.fromEntries(SOCIAL_PROVIDER_CONFIG.map((provider) => [
        provider.id, getSocialCallbackUri(provider.id, callbackOrigin),
      ])) as Record<SocialProvider, string>;
    } catch {
      return {} as Partial<Record<SocialProvider, string>>;
    }
  }, [callbackOrigin]);

  async function copyCallback(provider: SocialProvider) {
    const value = callbackUris[provider];
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopying(provider);
      onNotify("คัดลอก Redirect URI แล้ว — ตรวจสอบ API host ก่อนนำไปลงทะเบียน");
      window.setTimeout(() => setCopying(null), 1500);
    } catch {
      onNotify("คัดลอกไม่ได้ กรุณาเลือกและคัดลอก URI ด้วยตนเอง");
    }
  }

  return (
    <section className="space-y-6">
      <header className="rounded-2xl border border-[#06B6D4]/30 bg-[#141419] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-mono text-[#06B6D4]">
              <ShieldCheck className="h-4 w-4" /> SOCIAL ACCOUNTS CONTROL CENTER
            </div>
            <h2 className="text-2xl font-extrabold text-white">เชื่อมต่อบัญชีโซเชียลของคุณ</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-400">
              จัดการการลงทะเบียน Developer App, Redirect URI และสิทธิ์ OAuth จากหน้าเดียว
              เมื่อการตั้งค่าฝั่งผู้ให้บริการและ Backend ผ่านการตรวจสอบแล้ว จึงค่อยเปิดปุ่มเชื่อมบัญชีจริง
            </p>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200">OAuth ยังไม่เปิดใช้งาน</div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-4"><div className="text-xs text-zinc-500">แพลตฟอร์มที่รองรับในแผน</div><div className="mt-1 text-2xl font-bold text-white">4</div></div>
          <div className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-4"><div className="text-xs text-zinc-500">บัญชีที่ยืนยัน OAuth แล้ว</div><div className="mt-1 text-2xl font-bold text-white">0</div></div>
          <div className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-4"><div className="text-xs text-zinc-500">สถานะการเผยแพร่</div><div className="mt-1 text-lg font-bold text-amber-200">ปิดอยู่</div></div>
        </div>
      </header>

      <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4">
        <div className="flex items-start gap-3"><LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div><h3 className="text-sm font-bold text-amber-200">แยกการเข้าสู่ระบบ VOOM ออกจากบัญชี Social</h3>
            <p className="mt-1 text-xs leading-5 text-zinc-300">
              ใช้บัญชี Workspace เพื่อเข้าสู่ VOOM ส่วน TikTok, Instagram, YouTube และ Facebook
              จะเชื่อมผ่านหน้าอนุญาตสิทธิ์อย่างเป็นทางการของแต่ละแพลตฟอร์มเท่านั้น
              ห้ามกรอกรหัสผ่าน Social หรือ Access Token ในหน้านี้ และห้ามส่ง Client Secret ไปยัง Browser
            </p></div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {SOCIAL_PROVIDER_CONFIG.map((provider) => {
          const style = PLATFORM_STYLE[provider.id];
          const callback = callbackUris[provider.id];
          return (
            <article key={provider.id} className="rounded-2xl border border-zinc-800 bg-[#141419] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={"flex h-12 w-12 items-center justify-center rounded-xl " + style.background}>
                    <span className={"text-sm font-extrabold " + style.accent}>{provider.id === "youtube" ? "YT" : provider.id.slice(0, 2).toUpperCase()}</span>
                  </div>
                  <div><h3 className="text-lg font-bold text-white">{provider.label}</h3><p className="text-xs text-zinc-500">{provider.product}</p></div>
                </div>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/5 px-2.5 py-1 text-[11px] font-semibold text-amber-200">ยังไม่ตั้งค่า</span>
              </div>
              <p className="mt-4 text-sm leading-6 text-zinc-300">{provider.setupNote}</p>
              <div className="mt-4 space-y-3 rounded-xl border border-zinc-800 bg-[#0E0E11] p-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Redirect URI (proposed)</div>
                  <div className="mt-1 break-all font-mono text-xs text-cyan-200">{callback || "ยังไม่ได้กำหนด API callback origin ที่ยืนยันแล้ว"}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" disabled={!callback} onClick={() => void copyCallback(provider.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#06B6D4] disabled:opacity-40">
                      {copying === provider.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copying === provider.id ? "คัดลอกแล้ว" : "คัดลอก URI"}
                    </button>
                    <a href={provider.developerPortal} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-[#06B6D4] px-2.5 py-1.5 text-xs font-bold text-[#071014] hover:bg-cyan-300">เปิด Developer Console <ExternalLink className="h-3.5 w-3.5" /></a>
                    <a href={provider.documentation} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white">เอกสาร OAuth <ArrowUpRight className="h-3.5 w-3.5" /></a>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div><div className="text-[11px] text-zinc-500">Initial identity scope</div><p className="mt-1 break-words text-xs text-zinc-300">{provider.initialPermission}</p></div>
                  <div><div className="text-[11px] text-zinc-500">Publishing permission</div><p className="mt-1 break-words text-xs text-zinc-300">{provider.publishingPermission}</p></div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">รอสร้าง Developer App และ Backend Callback</p>
                <button type="button" disabled title="เปิดเมื่อ OAuth app, callback, secure token storage และ provider review ผ่านครบ" className="cursor-not-allowed rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-500">เชื่อมบัญชี (ยังไม่พร้อม)</button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5 sm:p-6">
        <h3 className="text-base font-bold text-white">ขั้นตอนเปิดใช้งานจริง</h3>
        <ol className="mt-4 grid gap-3 md:grid-cols-2">
          {[
            "สร้าง Developer App ในบัญชีเจ้าของแต่ละแพลตฟอร์ม",
            "เปิดผลิตภัณฑ์ OAuth ที่ถูกต้องและระบุ Redirect URI แบบ HTTPS",
            "เก็บ Client Secret ใน Backend Secret Store เท่านั้น",
            "ทดสอบ state/CSRF, code exchange, token refresh และ revoke",
            "ขอ App Review / permission approval ตามข้อกำหนดของแพลตฟอร์ม",
            "ทดสอบเชื่อมบัญชีจริงและยืนยัน Page/Channel ownership",
          ].map((step, index) => (
            <li key={step} className="flex gap-3 rounded-xl border border-zinc-800 bg-[#0E0E11] p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/10 text-xs font-bold text-cyan-200">{index + 1}</span>
              <span className="text-xs leading-5 text-zinc-300">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs leading-5 text-zinc-500">
          หมายเหตุ: URI ด้านบนเป็นค่าที่เสนอไว้ตาม origin ปัจจุบัน ไม่ได้หมายความว่า API callback มีอยู่หรือออนไลน์แล้ว
          ต้องยืนยันว่า origin นี้ส่งคำขอ /api ไปยัง Backend ที่จะจัดการ OAuth ก่อนลงทะเบียนใน Developer Console
        </p>
      </section>
    </section>
  );
}