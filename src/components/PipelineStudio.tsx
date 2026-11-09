import React from "react";
import { Clipboard, ExternalLink, Film, LockKeyhole, ShieldAlert } from "lucide-react";
import { VideoProject, ScheduledPost, ChannelConnection, PlatformType } from "../types";

interface PipelineStudioProps {
  projects: VideoProject[];
  posts?: ScheduledPost[];
  channels?: ChannelConnection[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenLoginModal?: (platform?: PlatformType) => void;
  onOpenPortfolio?: (projectId?: string) => void;
}

const PLATFORM_LABELS: Record<PlatformType, string> = {
  tiktok: "TikTok",
  youtube: "YouTube Shorts",
  instagram: "Instagram Reels",
  facebook: "Facebook",
};

/**
 * Read-only project inspector. Marketplace import, product analysis from URL alone,
 * AI media generation, rendering, OAuth, and publishing are intentionally not exposed.
 */
export const PipelineStudio: React.FC<PipelineStudioProps> = ({
  projects,
  posts = [],
  channels = [],
  onNotify,
  onOpenPortfolio,
}) => {
  const copyCaption = async (caption?: string, hashtags?: string[]) => {
    const text = [caption || "", (hashtags || []).join(" ")].filter(Boolean).join("\n\n").trim();
    if (!text) {
      onNotify("ไม่มี Caption ที่บันทึกไว้ใน API");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify("คัดลอก Draft Caption แล้ว · โปรดตรวจสอบข้อเท็จจริงก่อนเผยแพร่");
    } catch {
      onNotify("ไม่สามารถคัดลอก Caption ได้");
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-sm font-bold text-amber-200">Pipeline Studio · Read Only</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Marketplace import, product analysis from URL alone, AI image/video generation,
              rendering, OAuth และ social publishing ยังไม่พร้อมใช้งาน หน้านี้จะแสดงเฉพาะ
              records ที่ API ส่งกลับมาโดยไม่เติมราคา แบรนด์ บัญชี หรือสื่อจำลอง
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <p className="text-xs text-zinc-500">Project records returned</p>
          <p className="mt-2 text-2xl font-bold text-white">{projects.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">API record count · not render completion</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <p className="text-xs text-zinc-500">Post records returned</p>
          <p className="mt-2 text-2xl font-bold text-white">{posts.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">No publish action is available</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <p className="text-xs text-zinc-500">API-reported channels</p>
          <p className="mt-2 text-2xl font-bold text-white">{channels.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">
            {channels.filter((channel) => channel.status === "connected").length} report connected · unverified
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Film className="h-5 w-5 text-zinc-400" />
          <div>
            <h3 className="text-sm font-bold text-white">Video Project Records</h3>
            <p className="text-xs text-zinc-500">Product facts and generated assets are not independently verified</p>
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/40 p-6 text-center">
            <p className="text-sm font-semibold text-zinc-300">No VideoProject records returned by the API</p>
            <p className="mt-1 text-xs text-zinc-500">ไม่มีการสร้างโปรเจกต์หรือข้อมูลสินค้าตัวอย่าง</p>
          </div>
        ) : (
          <div className="space-y-3">
            {projects.map((project) => {
              const projectPosts = posts.filter((post) => post.project_id === project.id);
              return (
                <article key={project.id} className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-white">
                        {project.product_name || "Product name not provided"}
                      </h4>
                      <p className="mt-1 break-all text-[11px] text-zinc-500">{project.id}</p>
                      {project.product_link ? (
                        <a href={project.product_link} target="_blank" rel="noreferrer" className="mt-2 inline-flex max-w-full items-center gap-1 break-all text-xs text-cyan-300 hover:underline">
                          <span className="break-all">{project.product_link}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <p className="mt-2 text-xs text-zinc-500">Product URL not provided</p>
                      )}
                    </div>
                    <span className="w-fit shrink-0 rounded-lg border border-amber-500/30 bg-amber-950/20 px-2.5 py-1 text-[10px] font-semibold text-amber-300">
                      API status · {project.status} · unverified
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                    <div className="rounded-lg bg-zinc-900/60 p-2.5">
                      <p className="text-zinc-500">Brand</p>
                      <p className="mt-1 text-zinc-200">{project.brand || "Not provided"}</p>
                    </div>
                    <div className="rounded-lg bg-zinc-900/60 p-2.5">
                      <p className="text-zinc-500">Price</p>
                      <p className="mt-1 text-zinc-200">{project.price || "Not provided"}</p>
                    </div>
                    <div className="rounded-lg bg-zinc-900/60 p-2.5">
                      <p className="text-zinc-500">Media asset</p>
                      <p className="mt-1 text-zinc-200">{project.video_url ? "URL stored · unverified" : "No verified asset"}</p>
                    </div>
                  </div>

                  {project.voiceover_text && (
                    <div className="mt-3 rounded-lg border border-zinc-800 p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-zinc-300">Voiceover draft · source unverified</p>
                        <button type="button" onClick={() => copyCaption(project.voiceover_text, project.hashtags)} className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2 py-1 text-[10px] text-zinc-300 hover:bg-zinc-800">
                          <Clipboard className="h-3 w-3" /> Copy draft
                        </button>
                      </div>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-400">{project.voiceover_text}</p>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-zinc-500">{projectPosts.length} related post records · publishing disabled</p>
                    {onOpenPortfolio && (
                      <button type="button" onClick={() => onOpenPortfolio(project.id)} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800">
                        View stored details
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <div className="mb-3 flex items-center gap-2">
          <LockKeyhole className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-bold text-white">Publishing Gate · Disabled</h3>
        </div>
        {posts.length === 0 ? (
          <p className="text-xs text-zinc-500">No scheduled-post records returned by the API.</p>
        ) : (
          <div className="space-y-2">
            {posts.map((post) => (
              <div key={post.id} className="flex flex-col gap-1 rounded-lg border border-zinc-800 bg-[#0E0E11] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="truncate text-xs text-zinc-300">
                  {post.product_name || "Post draft"} · {PLATFORM_LABELS[post.platform] || post.platform}
                </p>
                <span className="w-fit rounded-md border border-amber-500/30 px-2 py-1 text-[10px] text-amber-300">
                  {post.status === "needs_connection" ? "NEEDS CONNECTION" : "API STATUS · UNVERIFIED"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
