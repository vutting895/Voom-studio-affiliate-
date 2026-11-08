import React, { useEffect, useState } from "react";
import { supabaseAuth, type SupabaseSession } from "../services/supabaseAuth";

export function SupabaseAuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SupabaseSession | null>(() => supabaseAuth.getSession());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    const sync = () => setSession(supabaseAuth.getSession());
    window.addEventListener("voom-auth-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("voom-auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const next =
        mode === "signin"
          ? await supabaseAuth.signIn(email.trim(), password)
          : await supabaseAuth.signUp(email.trim(), password);
      setSession(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  // If already authenticated, or if Supabase Auth credentials are not configured in environment,
  // or if user chose preview mode: always display the full application interface!
  if (session || previewMode || !supabaseAuth.isConfigured()) {
    return (
      <>
        {children}
        {session && (
          <button
            onClick={() => void supabaseAuth.signOut()}
            className="fixed bottom-4 right-4 z-[60] rounded-lg border border-zinc-700 bg-zinc-900/90 backdrop-blur px-3 py-2 text-xs text-zinc-200 hover:border-[#06B6D4] hover:text-white transition-colors cursor-pointer shadow-xl"
          >
            ออกจากระบบ · {session.user.email || session.user.id.slice(0, 8)}
          </button>
        )}
      </>
    );
  }

  return (
    <main className="min-h-screen bg-[#07080F] text-[#F7F6F2] flex items-center justify-center px-5 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full bg-cyan-600/15 blur-[150px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full bg-indigo-600/15 blur-[150px]" />

      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0E0E11]/95 backdrop-blur-xl p-8 shadow-2xl relative z-10"
      >
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 via-indigo-400 to-[#06B6D4] bg-clip-text text-transparent">
              NOVA // VOOM
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950 text-cyan-300 border border-indigo-500/30">
              Workspace
            </span>
          </div>
          <h1 className="mt-4 text-xl font-bold text-white">
            {mode === "signin" ? "เข้าสู่ระบบ Workspace" : "สร้างบัญชี Workspace"}
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            สตูดิโอสร้างคลิป Affiliate &amp; ซีรีส์วิดีโอแนวตั้ง 9:16 ด้วยระบบ AI
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              อีเมล
            </label>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@example.com"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#06B6D4] transition-colors"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              รหัสผ่าน
            </label>
            <input
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#06B6D4] transition-colors"
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-red-800/60 bg-red-950/40 p-3 text-xs text-red-200"
          >
            {error}
          </p>
        )}

        <button
          disabled={busy}
          className="mt-6 w-full rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] px-4 py-3 text-sm font-bold text-[#0E0E11] disabled:opacity-50 transition-colors cursor-pointer shadow-lg shadow-cyan-500/20"
        >
          {busy ? "กำลังตรวจสอบ..." : mode === "signin" ? "เข้าสู่ระบบ" : "สร้างบัญชี"}
        </button>

        <div className="mt-5 pt-4 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
          <button
            type="button"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
            }}
            className="hover:text-white transition-colors cursor-pointer"
          >
            {mode === "signin" ? "ยังไม่มีบัญชี? สร้างบัญชี" : "มีบัญชีแล้ว? เข้าสู่ระบบ"}
          </button>

          <button
            type="button"
            onClick={() => setPreviewMode(true)}
            className="text-cyan-400 hover:text-cyan-300 font-semibold underline underline-offset-4 cursor-pointer"
          >
            ดูหน้าเว็บทันที (Preview) →
          </button>
        </div>
      </form>
    </main>
  );
}
