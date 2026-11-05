import React, { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, Loader2, LogIn, LogOut, Plus, RefreshCw, Send, Video } from "lucide-react";
import { novaVideoAuth } from "../services/novaVideoAuth";
import { novaVideoApi, type NovaVideoJob, type NovaVideoProject } from "../services/novaVideoApi";

interface Props {
  prompt: string;
  aspectRatio: "16:9" | "9:16";
  hasImageSource?: boolean;
  onNotify?: (message: string) => void;
}
export const NovaVideoApiPanel: React.FC<Props> = ({ prompt, aspectRatio, hasImageSource = false, onNotify }) => {
  const [configured, setConfigured] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(novaVideoAuth.getSessionInfo());
  const [connecting, setConnecting] = useState(false);
  const [projects, setProjects] = useState<NovaVideoProject[]>([]);
  const [projectId, setProjectId] = useState("");
  const [projectName, setProjectName] = useState("Voom Affiliate Video");
  const [jobs, setJobs] = useState<NovaVideoJob[]>([]);
  const [lastJob, setLastJob] = useState<NovaVideoJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadWorkspace = async () => {
    setBusy(true);
    setError("");
    try {
      const [projectResult, skillResult, jobResult] = await Promise.all([
        novaVideoApi.listProjects(),
        novaVideoApi.listSkills(),
        novaVideoApi.listJobs(),
      ]);
      if (skillResult.executionEnabled !== false || skillResult.estimatedCost !== 0) {
        throw new Error("NOVA Video policy response did not match disabled/free-only contract");
      }
      const sorted = [...projectResult.projects].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      setProjects(sorted);
      setProjectId((current) => current && sorted.some((item) => item.id === current) ? current : sorted[0]?.id || "");
      setJobs(jobResult.jobs.slice(0, 5));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "โหลด NOVA Video ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    novaVideoApi.getStatus()
      .then((result) => { if (active) setConfigured(result.configured === true); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "อ่านสถานะ API ไม่สำเร็จ"); })
      .finally(() => { if (active) setLoadingStatus(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (user && configured) void loadWorkspace();
    // Load once after the separately authenticated NOVA session is established.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(user), configured]);

  const connect = async (event: React.FormEvent) => {
    event.preventDefault();
    setConnecting(true);
    setError("");
    try {
      const next = await novaVideoAuth.signIn(email, password);
      setUser(next);
      setPassword("");
      onNotify?.("เชื่อมต่อ NOVA Account แล้ว — token เก็บในหน่วยความจำเท่านั้น");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "เชื่อมต่อ NOVA ไม่สำเร็จ");
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    await novaVideoAuth.signOut();
    setUser(null);
    setProjects([]);
    setProjectId("");
    setJobs([]);
    setLastJob(null);
    setPassword("");
  };

  const createProject = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await novaVideoApi.createProject(projectName.trim(), "Metadata workspace for Voom Studio Affiliate.");
      setProjects((current) => [result.project, ...current.filter((item) => item.id !== result.project.id)]);
      setProjectId(result.project.id);
      onNotify?.("สร้าง NOVA Video Project metadata แล้ว");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "สร้าง Project ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const submitJob = async () => {
    if (!projectId || !prompt.trim() || hasImageSource || !configured) return;
    setBusy(true);
    setError("");
    try {
      const result = await novaVideoApi.createJob({
        project_id: projectId,
        task_type: "video_generation",
        prompt: prompt.trim() + "\\nAspect ratio: " + aspectRatio,
        idempotency_key: crypto.randomUUID().replace(/-/g, ""),
      });
      setLastJob(result.job);
      setJobs((current) => [result.job, ...current.filter((item) => item.id !== result.job.id)].slice(0, 5));
      onNotify?.("NOVA รับบันทึกคำขอแล้ว แต่ยังไม่สร้างวิดีโอ: " + result.job.status);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ส่งคำขอ NOVA ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-[#141419] border border-cyan-500/20 rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><Video className="w-4 h-4 text-cyan-400" /> NOVA Video API</h3>
          <p className="text-[11px] text-zinc-400 mt-1">บัญชี NOVA แยกจาก Affiliate และไม่ใช้ฐานข้อมูล/Service-role key ร่วมกัน</p>
        </div>
        <span className={`text-[10px] px-2 py-1 rounded-full border ${configured ? "text-emerald-300 border-emerald-500/30" : "text-amber-200 border-amber-500/30"}`}>
          {loadingStatus ? "CHECKING" : configured ? "API CONFIGURED" : "API NOT CONFIGURED"}
        </span>
      </div>

      {!novaVideoAuth.isConfigured() && (
        <div className="text-xs rounded-xl bg-amber-950/30 border border-amber-700/40 text-amber-200 p-3">
          ต้องกำหนด VITE_NOVA_SUPABASE_URL และ VITE_NOVA_SUPABASE_PUBLISHABLE_KEY ก่อน
        </div>
      )}
      {!loadingStatus && !configured && (
        <div className="text-xs rounded-xl bg-amber-950/30 border border-amber-700/40 text-amber-200 p-3">
          NOVA_VIDEO_API_BASE_URL ยังไม่พร้อม — รอ Worker ผ่าน review, deploy และยืนยัน URL ก่อน
        </div>
      )}

      {!user ? (
        <form onSubmit={connect} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-[11px] text-zinc-300">NOVA account email
            <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required className="mt-1 w-full rounded-lg bg-[#0E0E11] border border-zinc-700 p-2 text-xs text-white" />
          </label>
          <label className="text-[11px] text-zinc-300">NOVA account password
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required className="mt-1 w-full rounded-lg bg-[#0E0E11] border border-zinc-700 p-2 text-xs text-white" />
          </label>
          <button type="submit" disabled={connecting || loadingStatus || !configured || !novaVideoAuth.isConfigured()} className="md:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 py-2.5 text-xs font-semibold disabled:opacity-40">
            {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />} เชื่อมต่อ NOVA Account
          </button>
          <p className="md:col-span-2 text-[10px] text-zinc-500">รหัสผ่านส่งตรงไปยัง NOVA Supabase Auth ผ่าน HTTPS; token อยู่ใน memory และต้องเชื่อมใหม่หลัง reload</p>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-emerald-200 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {user.email || "NOVA user"}</div>
            <button type="button" onClick={() => void disconnect()} className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"><LogOut className="w-3.5 h-3.5" /> ตัดการเชื่อมต่อ</button>
          </div>
          <div className="flex items-end gap-2">
            <label className="flex-1 text-[11px] text-zinc-300">NOVA Video Project
              <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="mt-1 w-full rounded-lg bg-[#0E0E11] border border-zinc-700 p-2 text-xs text-white">
                <option value="">เลือก Project</option>
                {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void loadWorkspace()} disabled={busy} className="rounded-lg border border-zinc-700 p-2 text-zinc-300 disabled:opacity-40"><RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} /></button>
          </div>
          {!projects.length && (
            <div className="flex items-end gap-2">
              <label className="flex-1 text-[11px] text-zinc-300">ชื่อ Project
                <input value={projectName} onChange={(event) => setProjectName(event.target.value)} maxLength={120} className="mt-1 w-full rounded-lg bg-[#0E0E11] border border-zinc-700 p-2 text-xs text-white" />
              </label>
              <button type="button" onClick={() => void createProject()} disabled={busy || !projectName.trim()} className="rounded-lg bg-cyan-500/20 border border-cyan-400/40 px-3 py-2 text-xs text-cyan-200 disabled:opacity-40 inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Create Project</button>
            </div>
          )}
          <button type="button" onClick={() => void submitJob()} disabled={busy || !projectId || !prompt.trim() || hasImageSource} className="w-full rounded-xl bg-cyan-500 text-slate-950 py-2.5 text-xs font-bold disabled:opacity-40 inline-flex items-center justify-center gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} บันทึกคำขอไปยัง NOVA ({aspectRatio})
          </button>
          {hasImageSource && <div className="text-[11px] text-amber-200 flex gap-2"><CircleAlert className="w-4 h-4 shrink-0" /> API ยังไม่รองรับ media upload/Image-to-Video; ลบภาพต้นทางก่อนส่งคำขอ</div>}
          {lastJob && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3"><div className="text-xs font-semibold text-amber-200">Request recorded — not executed</div><div className="text-[11px] text-zinc-300 mt-1">Status: {lastJob.status}</div><div className="text-[11px] text-zinc-400">Execution: disabled · Estimated cost: 0</div></div>}
          {!!jobs.length && <div className="space-y-2"><div className="text-[10px] uppercase tracking-wider text-zinc-500">Recent NOVA jobs</div>{jobs.map((job) => <div key={job.id} className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-2 text-[10px]"><span className="text-zinc-300 truncate">{job.task_type}</span><span className="text-amber-200 whitespace-nowrap">{job.status}</span></div>)}</div>}
        </div>
      )}
      {error && <div role="alert" className="text-xs text-rose-300 rounded-lg border border-rose-800/40 bg-rose-950/20 p-3">{error}</div>}
      <div className="text-[10px] text-zinc-500">Metadata-only: งาน generation ถูกบันทึกเป็น blocked_no_free_gpu; ไม่มีการสร้าง/วิเคราะห์/ตัดต่อ/ส่งออกวิดีโอ และไม่มีค่าใช้จ่าย</div>
    </section>
  );
};
