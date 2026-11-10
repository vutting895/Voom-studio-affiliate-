import React, { useMemo, useState } from "react";
import { Archive, Clipboard, RefreshCw, ShieldAlert } from "lucide-react";
import { VideoProject, ScheduledPost, ChannelConnection, PlatformType } from "../types";

interface PortfolioLibraryProps {
  projects: VideoProject[];
  posts?: ScheduledPost[];
  channels?: ChannelConnection[];
  initialSelectedProjectId?: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onGoToStudio?: () => void;
}

const PLATFORM_LABELS: Record<PlatformType, string> = {
  tiktok: "TikTok",
  youtube: "YouTube Shorts",
  instagram: "Instagram Reels",
  facebook: "Facebook",
};

/**
 * Affiliate-only read-only portfolio.
 * No Firebase/Firestore, NOVA storage, media rendering, or social publishing.
 */
export const PortfolioLibrary: React.FC<PortfolioLibraryProps> = ({
  projects,
  posts = [],
  channels = [],
  initialSelectedProjectId,
  onRefresh,
  onNotify,
  onGoToStudio,
}) => {
  const [selectedId, setSelectedId] = useState(initialSelectedProjectId || projects[0]?.id || "");
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) =>
      [project.product_name, project.brand, project.id]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }, [projects, searchQuery]);

  const selectedProject =
    filteredProjects.find((project) => project.id === selectedId) || filteredProjects[0] || null;
  const relatedPosts = selectedProject
    ? posts.filter((post) => post.project_id === selectedProject.id)
    : [];

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const copyDraft = async (text?: string, hashtags?: string[]) => {
    const content = [text || "", (hashtags || []).join(" ")].filter(Boolean).join("\n\n").trim();
    if (!content) {
      onNotify("ไม่มี Draft Caption ที่บันทึกไว้");
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      onNotify("คัดลอก Draft แล้ว · ตรวจสอบข้อเท็จจริงก่อนใช้งาน");
    } catch {
      onNotify("ไม่สามารถคัดลอก Draft ได้");
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-sm font-bold text-amber-200">Affiliate Portfolio · Read Only</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              แสดงเฉพาะ project/post records จาก Affiliate API ไม่มี Firebase/Firestore หรือ NOVA storage,
              ไม่มีการเรนเดอร์ ลบ ส่งออก หรือเผยแพร่จากหน้านี้; สถานะและ media URL ยังไม่ถือเป็นหลักฐานการทำงานจริง
            </p>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <div className="flex items-center gap-3">
          <Archive className="h-5 w-5 text-zinc-400" />
          <div>
            <h3 className="text-base font-bold text-white">Project Records</h3>
            <p className="text-xs text-zinc-500">
              {projects.length} project(s) · {posts.length} post record(s) · {channels.length} API-reported channel(s)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search stored project records"
            className="w-52 rounded-lg border border-zinc-700 bg-[#0E0E11] px-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
          />
          <button type="button" onClick={() => void handleRefresh()} disabled={refreshing} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {onGoToStudio && (
            <button type="button" onClick={onGoToStudio} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300">
              Pipeline status
            </button>
          )}
        </div>
      </section>

      {filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-700 bg-[#141419] p-8 text-center">
          <p className="text-sm font-semibold text-zinc-300">No project records returned by the Affiliate API</p>
          <p className="mt-1 text-xs text-zinc-500">ไม่มีการเติมข้อมูลตัวอย่างหรือดึงข้อมูลจาก Firestore ของ NOVA</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <section className="space-y-2 xl:col-span-4">
            {filteredProjects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => setSelectedId(project.id)}
                className={`w-full rounded-xl border p-3 text-left transition-colors ${selectedProject?.id === project.id ? "border-cyan-500/50 bg-cyan-950/20" : "border-zinc-800 bg-[#141419] hover:bg-zinc-900"}`}
              >
                <p className="truncate text-sm font-semibold text-white">{project.product_name || "Product name unavailable"}</p>
                <p className="mt-1 truncate text-[10px] text-zinc-500">{project.id}</p>
                <p className="mt-2 text-[10px] text-amber-300">API status · {project.status} · unverified</p>
              </button>
            ))}
          </section>

          {selectedProject && (
            <section className="space-y-4 rounded-2xl border border-zinc-800 bg-[#141419] p-5 xl:col-span-8">
              <div>
                <h3 className="text-base font-bold text-white">{selectedProject.product_name || "Product name unavailable"}</h3>
                <p className="mt-1 break-all text-[11px] text-zinc-500">{selectedProject.id}</p>
                {selectedProject.product_link && (
                  <a href={selectedProject.product_link} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all text-xs text-cyan-300 hover:underline">
                    {selectedProject.product_link}
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  ["Brand", selectedProject.brand || "Not provided"],
                  ["Price", selectedProject.price || "Not provided"],
                  ["Media", selectedProject.video_url ? "URL stored · unverified" : "No verified asset"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg bg-zinc-900/60 p-3">
                    <p className="text-[10px] text-zinc-500">{label}</p>
                    <p className="mt-1 text-xs text-zinc-200">{value}</p>
                  </div>
                ))}
              </div>

              {selectedProject.voiceover_text && (
                <div className="rounded-xl border border-zinc-800 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-zinc-300">Voiceover draft · source unverified</p>
                    <button type="button" onClick={() => void copyDraft(selectedProject.voiceover_text, selectedProject.hashtags)} className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2 py-1 text-[10px] text-zinc-300">
                      <Clipboard className="h-3 w-3" /> Copy
                    </button>
                  </div>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-400">{selectedProject.voiceover_text}</p>
                </div>
              )}

              <div className="border-t border-zinc-800 pt-4">
                <h4 className="mb-2 text-xs font-semibold text-zinc-300">Related post records · publishing disabled</h4>
                {relatedPosts.length === 0 ? (
                  <p className="text-xs text-zinc-500">No related post records returned by the API</p>
                ) : (
                  <div className="space-y-2">
                    {relatedPosts.map((post) => (
                      <div key={post.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#0E0E11] p-3">
                        <div>
                          <p className="text-xs text-zinc-200">{post.product_name || "Post draft"}</p>
                          <p className="mt-1 text-[10px] text-zinc-500">{PLATFORM_LABELS[post.platform] || post.platform} · {post.scheduled_at || "No schedule time"}</p>
                        </div>
                        <span className="rounded-md border border-amber-500/30 px-2 py-1 text-[10px] text-amber-300">
                          {post.status === "needs_connection" ? "NEEDS CONNECTION" : "API STATUS · UNVERIFIED"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
