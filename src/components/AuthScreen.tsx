import React, { useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

export function AuthScreen() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!isSupabaseConfigured) {
      setMessage("ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_PUBLISHABLE_KEY");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) {
          setMessage("สมัครบัญชีแล้ว กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ");
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ไม่สามารถยืนยันตัวตนได้");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0E0E11] text-white flex items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-zinc-800 bg-[#141419] p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-7">
          <div className="rounded-xl bg-[#C6F24E] p-3 text-[#0E0E11]"><LockKeyhole className="w-6 h-6" /></div>
          <div><div className="text-2xl font-black text-[#C6F24E]">voom</div><p className="text-xs text-zinc-400">Secure workspace sign-in</p></div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-emerald-900/60 bg-emerald-950/30 p-3 mb-6 text-xs text-emerald-200">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          เข้าสู่ระบบด้วย Supabase Auth — ไม่ใช้รหัสผ่าน TikTok
        </div>
        <h1 className="text-xl font-bold">{mode === "signin" ? "เข้าสู่ระบบ" : "สร้างบัญชี"}</h1>
        <p className="text-sm text-zinc-400 mt-1 mb-6">ใช้บัญชีของ Voom เพื่อเข้า Workspace ส่วนตัว</p>
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm text-zinc-300">อีเมล
            <input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className="mt-2 w-full rounded-xl bg-[#0E0E11] border border-zinc-700 px-4 py-3 text-white outline-none focus:border-[#C6F24E]" />
          </label>
          <label className="block text-sm text-zinc-300">รหัสผ่าน
            <input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={e => setPassword(e.target.value)} className="mt-2 w-full rounded-xl bg-[#0E0E11] border border-zinc-700 px-4 py-3 text-white outline-none focus:border-[#C6F24E]" />
          </label>
          {message && <p role="alert" className="rounded-lg border border-amber-700/50 bg-amber-950/30 p-3 text-sm text-amber-200">{message}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-[#C6F24E] py-3 font-extrabold text-[#0E0E11] disabled:opacity-50">{busy ? "กำลังดำเนินการ..." : mode === "signin" ? "เข้าสู่ระบบ" : "สมัครบัญชี"}</button>
        </form>
        <button type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); }} className="mt-5 w-full text-sm text-zinc-400 hover:text-white">
          {mode === "signin" ? "ยังไม่มีบัญชี? สมัครบัญชีใหม่" : "มีบัญชีแล้ว? กลับไปเข้าสู่ระบบ"}
        </button>
        <p className="mt-6 text-[11px] leading-5 text-zinc-500">การเชื่อมบัญชี TikTok และการเผยแพร่อัตโนมัติยังปิดอยู่ จนกว่าจะผ่านการตรวจสอบ OAuth และ Token Vault</p>
      </section>
    </main>
  );
}
