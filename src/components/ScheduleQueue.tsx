import React from "react";
import { CalendarClock, ShieldAlert, Clock3, ListChecks } from "lucide-react";
import { ScheduledPost, VideoProject } from "../types";

interface ScheduleQueueProps {
  posts: ScheduledPost[];
  projects: VideoProject[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

/**
 * Read-only schedule view. No workflow trigger, token input, queue mutation,
 * or publishing action is exposed while provider and durable-worker gates are closed.
 */
export const ScheduleQueue: React.FC<ScheduleQueueProps> = ({ posts, projects }) => {
  const projectById = new Map(projects.map((project) => [project.id, project]));

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-sm font-bold text-amber-200">Scheduling and Publishing · Disabled</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              หน้านี้เป็น read-only: ไม่มีการสร้างคิวใหม่, แก้ไขสถานะ, เรียก scheduled workflow,
              รับ Connector Token หรือเผยแพร่โพสต์ จนกว่าจะยืนยัน OAuth, durable storage และ worker execution
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <CalendarClock className="h-4 w-4" /> Post records
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{posts.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">API records only · not successful publishes</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Clock3 className="h-4 w-4" /> Need connection
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {posts.filter((post) => post.status === "needs_connection").length}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">Cannot be published</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <ListChecks className="h-4 w-4" /> Project records
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{projects.length}</p>
          <p className="mt-1 text-[11px] text-zinc-500">API records only · render status unverified</p>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <h3 className="mb-3 text-sm font-bold text-white">Scheduled Post Records · Read Only</h3>
        {posts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/40 p-6 text-center">
            <p className="text-sm font-semibold text-zinc-300">No scheduled-post records returned by the API</p>
            <p className="mt-1 text-xs text-zinc-500">ไม่มีการสร้างรายการคิวตัวอย่างหรือแสดงว่าส่งโพสต์สำเร็จ</p>
          </div>
        ) : (
          <div className="space-y-2">
            {posts.map((post) => {
              const project = projectById.get(post.project_id);
              const displayStatus = post.status === "needs_connection"
                ? "NEEDS CONNECTION"
                : "API STATUS · UNVERIFIED";
              return (
                <div key={post.id} className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-[#0E0E11] p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {post.product_name || project?.product_name || "Post draft"}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">
                      {post.platform} · {post.scheduled_at || "No schedule time"} · {post.id}
                    </p>
                  </div>
                  <span className="w-fit shrink-0 rounded-lg border border-amber-500/30 bg-amber-950/20 px-2.5 py-1 text-[10px] font-semibold text-amber-300">
                    {displayStatus}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
