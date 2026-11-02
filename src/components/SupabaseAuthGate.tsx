import React, { useEffect, useState } from "react";
import { supabaseAuth, type SupabaseSession } from "../services/supabaseAuth";
import { setApiAccessTokenProvider } from "../services/apiClient";

export function SupabaseAuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SupabaseSession | null>(() => supabaseAuth.getSession());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setApiAccessTokenProvider(() => supabaseAuth.getAccessToken());
    const sync = () => setSession(supabaseAuth.getSession());
    window.addEventListener("voom-auth-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("voom-auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const next = mode === "signin"
        ? await supabaseAuth.signIn(email.trim(), password)
        : await supabaseAuth.signUp(email.trim(), password);
      setSession(next);
    } catch (e) { setError(e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  if (session) {
    return <>{children}<button onClick={() => void supabaseAuth.signOut()} className="fixed bottom-4 right-4 z-[60] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 hover:border-[#C6F24E]">ออกจากระบบ · {session.user.email || session.user.id.slice(0,8)}</button></>;
  }

  return <main className="min-h-screen bg-[#0E0E11] text-[#F7F6F2] flex items-center justify-center px-5">
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#141419] p-7 shadow-2xl">
      <div className="mb-6"><div className="text-2xl font-extrabold tracking-tight text-[#C6F24E]">voom</div><h1 className="mt-3 text-xl font-bold">{mode === "signin" ? "เข้าสู่ระบบ Workspace" : "สร้างบัญชี Workspace"}</h1><p className="mt-2 text-sm text-zinc-400">ยืนยันตัวตนด้วย Supabase Auth ก่อนเรียกใช้งาน API</p></div>
      {!supabaseAuth.isConfigured() && <p className="mb-4 rounded-lg border border-amber-700/60 bg-amber-950/30 p-3 text-xs text-amber-200">ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_PUBLISHABLE_KEY ใน Environment ของระบบ</p>}
      <label className="mb-2 block text-xs text-zinc-300">อีเมล</label><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mb-4 w-full rounded-lg border border-zinc-700 bg-[#0E0E11] px-3 py-3 text-sm outline-none focus:border-[#C6F24E]" />
      <label className="mb-2 block text-xs text-zinc-300">รหัสผ่าน</label><input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} className="mb-4 w-full rounded-lg border border-zinc-700 bg-[#0E0E11] px-3 py-3 text-sm outline-none focus:border-[#C6F24E]" />
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-800 bg-red-950/40 p-3 text-xs text-red-200">{error}</p>}
      <button disabled={busy || !supabaseAuth.isConfigured()} className="w-full rounded-lg bg-[#C6F24E] px-4 py-3 text-sm font-bold text-[#0E0E11] disabled:opacity-50">{busy ? "กำลังตรวจสอบ..." : mode === "signin" ? "เข้าสู่ระบบ" : "สร้างบัญชี"}</button>
      <button type="button" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setError("");}} className="mt-4 w-full text-xs text-zinc-400 hover:text-[#C6F24E]">{mode === "signin" ? "ยังไม่มีบัญชี? สร้างบัญชี" : "มีบัญชีแล้ว? กลับไปเข้าสู่ระบบ"}</button>
    </form>
  </main>;
}
