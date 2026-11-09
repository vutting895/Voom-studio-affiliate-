import React from "react";
import { AlertTriangle, Clock3, ListChecks, RadioTower, ShieldOff } from "lucide-react";
import { AutoPilotStatus, VideoProject, ScheduledPost, ChannelConnection } from "../types";

interface AutoPilotHubProps {
  autoPilot: AutoPilotStatus;
  projects: VideoProject[];
  posts: ScheduledPost[];
  channels: ChannelConnection[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

/**
 * Read-only automation status surface.
 * No scheduler, ideation, rendering, or publishing action is exposed here.
 */
export const AutoPilotHub: React.FC<AutoPilotHubProps> = ({
  autoPilot,
  projects,
  posts,
  channels,
}) => {
  const needsConnectionCount = posts.filter((post) => post.status === "needs_connection").length;
  const connectedReportedCount = channels.filter((channel) => channel.status === "connected").length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
        <div className="flex items-start gap-3">
          <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-sm font-bold text-amber-200">Auto-Pilot · Disabled</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              ไม่มีการรัน ideation scheduler, AI worker, video renderer หรือ social publisher
              จนกว่าจะมี provider verification, durable queue, tenant-scoped persistence และ security review
            </p>
            <p className="mt-2 text-[11px] text-zinc-500">
              API-reported Auto-Pilot flag: {autoPilot.enabled ? "enabled · unverified and not trusted" : "disabled"}
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <ListChecks className="h-4 w-4" /> Project records returned
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{projects.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">Record count only · not render completion</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Clock3 className="h-4 w-4" /> Scheduled-post records
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{posts.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">{needsConnectionCount} require provider connection</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <RadioTower className="h-4 w-4" /> API-reported channels
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{channels.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">{connectedReportedCount} report connected · unverified</p>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <div className="mb-4 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-bold text-white">Automation Readiness · Not Verified</h3>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[
            "Marketplace product import · unavailable",
            "AI content ideation · disabled",
            "Durable worker and queue · unavailable",
            "Video rendering · unavailable",
            "Social OAuth · disabled",
            "Auto-publishing · disabled",
          ].map((item) => (
            <div key={item} className="rounded-lg border border-zinc-800 bg-[#0E0E11] px-3 py-2 text-xs text-zinc-400">
              {item}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <h3 className="mb-3 text-sm font-bold text-white">Recent Project Records · Read Only</h3>
        {projects.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-700 p-5 text-center text-xs text-zinc-500">
            No project records returned by the API
          </p>
        ) : (
          <div className="space-y-2">
            {projects.slice(0, 10).map((project) => (
              <div key={project.id} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#0E0E11] px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{project.product_name || "Product name unavailable"}</p>
                  <p className="truncate text-[10px] text-zinc-500">{project.id}</p>
                </div>
                <span className="shrink-0 rounded-md border border-amber-500/30 px-2 py-1 text-[10px] text-amber-300">
                  API status · {project.status} · unverified
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <h3 className="mb-3 text-sm font-bold text-white">Scheduled Posts · Read Only</h3>
        {posts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-700 p-5 text-center text-xs text-zinc-500">
            No scheduled-post records returned by the API
          </p>
        ) : (
          <div className="space-y-2">
            {posts.slice(0, 10).map((post) => (
              <div key={post.id} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#0E0E11] px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{post.product_name || "Post draft"}</p>
                  <p className="truncate text-[10px] text-zinc-500">{post.platform} · {post.scheduled_at || "No schedule time"}</p>
                </div>
                <span className="shrink-0 rounded-md border border-amber-500/30 px-2 py-1 text-[10px] text-amber-300">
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
