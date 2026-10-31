import React, { useState, useEffect } from "react";
import {
  CalendarClock,
  Send,
  Trash2,
  ExternalLink,
  Plus,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  PlayCircle,
  KeyRound,
  Zap,
  Power,
  RefreshCw,
} from "lucide-react";
import {
  ScheduledPost,
  VideoProject,
  PlatformType,
  PostStatus,
  ScheduledWorkflowStatus,
} from "../types";
import { base44Api } from "../services/base44Client";

interface ScheduleQueueProps {
  posts: ScheduledPost[];
  projects: VideoProject[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const ScheduleQueue: React.FC<ScheduleQueueProps> = ({
  posts,
  projects,
  onRefresh,
  onNotify,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    projects[0]?.id || ""
  );
  const [platform, setPlatform] = useState<PlatformType>("tiktok");
  const [scheduledAt, setScheduledAt] = useState<string>("20:30");
  const [customCaption, setCustomCaption] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<PostStatus | "all">("all");
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [isRunningDue, setIsRunningDue] = useState(false);
  const [isForcingAllQueued, setIsForcingAllQueued] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Scheduled Workflow State (`publishDuePosts`)
  const [workflowStatus, setWorkflowStatus] =
    useState<ScheduledWorkflowStatus | null>(null);
  const [isUpdatingWorkflow, setIsUpdatingWorkflow] = useState(false);

  // Optional Platform Connector Token Setup
  const [showConnectorModal, setShowConnectorModal] = useState(false);
  const [connectorPlatform, setConnectorPlatform] = useState<PlatformType>("tiktok");
  const [connectorToken, setConnectorToken] = useState("");
  const [isSavingToken, setIsSavingToken] = useState(false);

  const loadWorkflowStatus = async () => {
    try {
      const wf = await base44Api.workflows.getPublishDuePostsStatus();
      setWorkflowStatus(wf);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    loadWorkflowStatus();
    const timer = setInterval(() => {
      loadWorkflowStatus();
      onRefresh();
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const filteredPosts = posts.filter(
    (p) => statusFilter === "all" || p.status === statusFilter
  );

  const queuedCount = posts.filter((p) => p.status === "queued").length;

  // Create a new ScheduledPost record (POST /entities/ScheduledPost)
  const handleCreateScheduledPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject =
      projects.find((p) => p.id === selectedProjectId) || projects[0];
    if (!targetProject) {
      onNotify("กรุณาสร้าง VideoProject อย่างน้อย 1 รายการก่อนตั้งเวลาโพสต์");
      return;
    }

    setIsCreating(true);
    try {
      const defaultCaption =
        platform === "youtube"
          ? targetProject.caption_youtube
          : platform === "instagram"
          ? targetProject.caption_instagram
          : platform === "facebook"
          ? targetProject.caption_facebook
          : targetProject.caption_tiktok;

      await base44Api.entities.ScheduledPost.create({
        project_id: targetProject.id,
        product_name: targetProject.product_name,
        platform,
        caption:
          customCaption.trim() ||
          defaultCaption ||
          `พิกัดปักตะกร้า ${targetProject.product_name}`,
        video_url: targetProject.video_url,
        scheduled_at: scheduledAt,
        status: "queued",
      });
      await onRefresh();
      setCustomCaption("");
      onNotify(
        `ตั้งเวลาโพสต์ลง ${platform.toUpperCase()} เวลา ${scheduledAt} น. เรียบร้อย`
      );
    } catch (err: any) {
      onNotify(`ตั้งเวลาไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  // Trigger immediate publish for single post (POST /functions/publishPost)
  const handlePublishNow = async (post: ScheduledPost) => {
    setPublishingId(post.id);
    try {
      const updated = (await base44Api.functions.publishPost({
        post_id: post.id,
      })) as ScheduledPost;
      await onRefresh();
      await loadWorkflowStatus();
      if (updated.status === "needs_connection") {
        onNotify(
          updated.error ||
            `บัญชี ${post.platform.toUpperCase()} ยังไม่ได้เชื่อมต่อ กรุณาเชื่อมบัญชีในแท็บ Fleet หรือตั้งค่า Connector`
        );
      } else {
        onNotify(
          `โพสต์คลิป "${post.product_name}" ลง ${post.platform.toUpperCase()} สำเร็จ!`
        );
      }
    } catch (err: any) {
      onNotify(`โพสต์ไม่สำเร็จ: ${err.message}`);
    } finally {
      setPublishingId(null);
    }
  };

  // Invoke backend function `publishDuePosts` (due only or force all queued)
  const handleRunPublishDuePosts = async (forceAllQueued = false) => {
    if (forceAllQueued) {
      setIsForcingAllQueued(true);
    } else {
      setIsRunningDue(true);
    }
    try {
      const res = await base44Api.functions.publishDuePosts({
        force_all_queued: forceAllQueued,
      });
      await onRefresh();
      await loadWorkflowStatus();
      if (res.posted_count > 0) {
        onNotify(
          `ฟังก์ชัน publishDuePosts ทำงานสำเร็จ: โพสต์แล้ว ${res.posted_count} รายการ (ตรวจคิว ${res.checked_queued_count} รายการ)`
        );
      } else if (res.needs_connection_count > 0) {
        onNotify(
          `พบคิวถึงเวลา ${res.due_count} รายการ แต่มี ${res.needs_connection_count} รายการที่ต้องเชื่อมต่อบัญชีก่อนโพสต์`
        );
      } else {
        onNotify(
          `ฟังก์ชัน publishDuePosts ตรวจสอบ ${res.checked_queued_count} คิวแล้ว (ถึงกำหนดเวลา ${res.due_count} คิว)`
        );
      }
    } catch (err: any) {
      onNotify(`เรียกใช้ publishDuePosts ไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsRunningDue(false);
      setIsForcingAllQueued(false);
    }
  };

  // Toggle or update Scheduled Workflow interval
  const handleConfigureWorkflow = async (updates: {
    enabled?: boolean;
    interval_seconds?: number;
  }) => {
    setIsUpdatingWorkflow(true);
    try {
      const res = await base44Api.workflows.configurePublishDuePosts(updates);
      setWorkflowStatus(res.workflow);
      onNotify(
        res.workflow.enabled
          ? `ตั้งค่า Scheduled Workflow (publishDuePosts) ทำงานอัตโนมัติ (${res.workflow.cron_expression}) เรียบร้อย`
          : "หยุดการทำงานอัตโนมัติของ Scheduled Workflow ชั่วคราวแล้ว"
      );
    } catch (err: any) {
      onNotify(`อัปเดต Scheduled Workflow ไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsUpdatingWorkflow(false);
    }
  };

  const handleSaveConnectorToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingToken(true);
    try {
      await base44Api.functions.channelStatus({
        action: "set_oauth_token",
        platform: connectorPlatform,
        oauth_token: connectorToken,
      });
      await onRefresh();
      setConnectorToken("");
      setShowConnectorModal(false);
      onNotify(
        `บันทึก OAuth Access Token สำหรับ ${connectorPlatform.toUpperCase()} เรียบร้อยแล้ว`
      );
    } catch (err: any) {
      onNotify(`บันทึก Token ไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsSavingToken(false);
    }
  };

  const handleDeletePost = async (id: string) => {
    try {
      await base44Api.entities.ScheduledPost.delete(id);
      await onRefresh();
      onNotify("ลบคิวโพสต์เรียบร้อยแล้ว");
    } catch (err: any) {
      onNotify(`ลบไม่สำเร็จ: ${err.message}`);
    }
  };

  // Re-queue a post back to 'queued' status so `publishDuePosts` can process it again
  const handleRequeuePost = async (post: ScheduledPost) => {
    try {
      await base44Api.entities.ScheduledPost.update(post.id, {
        status: "queued",
        scheduled_at: "12:00",
        published_url: undefined,
        error: undefined,
      });
      await onRefresh();
      onNotify(
        `นำ "${post.product_name}" (${post.platform.toUpperCase()}) กลับเข้าคิว 'queued' (เวลา 12:00 น.) พร้อมให้ publishDuePosts ประมวลผลแล้ว`
      );
    } catch (err: any) {
      onNotify(`ส่งเข้าคิวใหม่ไม่สำเร็จ: ${err.message}`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Scheduled Workflow Engine Card: publishDuePosts */}
      <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#C6F24E] uppercase tracking-wider mb-1">
              <Zap className="w-3.5 h-3.5" />
              <span>
                SCHEDULED WORKFLOW · FUNCTION:{" "}
                <code className="text-white">publishDuePosts</code> · ENTITY:{" "}
                <code className="text-white">ScheduledPost</code>
              </span>
            </div>
            <h2 className="text-lg font-bold text-white">
              ระบบเวิร์กโฟลว์ตรวจคิวและโพสต์อัตโนมัติ (publishDuePosts Scheduled Workflow)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              ตรวจสอบรายการ <code className="text-[#C6F24E]">ScheduledPost</code> ที่มีสถานะ{" "}
              <code className="text-amber-400">queued</code> และถึงกำหนดเวลา{" "}
              <code className="text-zinc-300">scheduled_at</code> เพื่อเผยแพร่ลง TikTok, YouTube Shorts, IG Reels และ Facebook Page อัตโนมัติ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Schedule Interval Selector */}
            <select
              value={workflowStatus?.interval_seconds || 180}
              disabled={isUpdatingWorkflow}
              onChange={(e) =>
                handleConfigureWorkflow({
                  interval_seconds: Number(e.target.value),
                })
              }
              className="px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#C6F24E]"
            >
              <option value={60}>รันทุก 1 นาที (*/1 * * * *)</option>
              <option value={180}>รันทุก 3 นาที (*/3 * * * *)</option>
              <option value={300}>รันทุก 5 นาที (*/5 * * * *)</option>
              <option value={900}>รันทุก 15 นาที (*/15 * * * *)</option>
            </select>

            {/* Enable / Pause Scheduled Workflow */}
            <button
              type="button"
              disabled={isUpdatingWorkflow}
              onClick={() =>
                handleConfigureWorkflow({
                  enabled: !(workflowStatus?.enabled ?? true),
                })
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                workflowStatus?.enabled ?? true
                  ? "bg-[#C6F24E] text-[#0E0E11]"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {workflowStatus?.enabled ?? true
                  ? `Workflow: ACTIVE (${workflowStatus?.cron_expression || "*/3 * * * *"})`
                  : "Workflow: PAUSED"}
              </span>
            </button>
          </div>
        </div>

        {/* Metrics + Manual Trigger Buttons */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800/80">
              <span className="block text-[11px] text-zinc-400">คิวรอโพสต์ (Queued)</span>
              <span className="text-lg font-bold font-mono-tabular text-amber-400">
                {queuedCount}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800/80">
              <span className="block text-[11px] text-zinc-400">รอบรันสะสม</span>
              <span className="text-lg font-bold font-mono-tabular text-white">
                {workflowStatus?.total_runs ?? 6} รอบ
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800/80">
              <span className="block text-[11px] text-zinc-400">โพสต์สำเร็จผ่าน Workflow</span>
              <span className="text-lg font-bold font-mono-tabular text-[#C6F24E]">
                {workflowStatus?.total_posted ?? 12} คลิป
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800/80">
              <span className="block text-[11px] text-zinc-400">รันครั้งถัดไป</span>
              <span className="text-xs font-semibold font-mono-tabular text-zinc-200 block mt-1">
                {workflowStatus?.next_run_at
                  ? new Date(workflowStatus.next_run_at).toLocaleTimeString("th-TH")
                  : "อัตโนมัติ"}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => handleRunPublishDuePosts(false)}
              disabled={isRunningDue || isForcingAllQueued}
              className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
            >
              {isRunningDue ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6F24E]" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#C6F24E]" />
              )}
              <span>รัน publishDuePosts (เฉพาะถึงเวลา)</span>
            </button>

            <button
              type="button"
              onClick={() => handleRunPublishDuePosts(true)}
              disabled={isRunningDue || isForcingAllQueued}
              className="px-4 py-2.5 rounded-xl bg-[#C6F24E] hover:bg-[#d4f76e] text-[#0E0E11] text-xs font-extrabold flex items-center gap-2 cursor-pointer"
            >
              {isForcingAllQueued ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <PlayCircle className="w-3.5 h-3.5" />
              )}
              <span>โพสต์คิว Queued ทั้งหมดทันที ({queuedCount})</span>
            </button>
          </div>
        </div>

        {/* Recent Workflow Execution History & Platform API Dispatch Logs */}
        {workflowStatus?.recent_runs && workflowStatus.recent_runs.length > 0 && (
          <div className="pt-3 border-t border-zinc-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block text-[11px] font-mono-tabular text-zinc-400">
                ประวัติการรันฟังก์ชัน <code className="text-[#C6F24E]">publishDuePosts</code> ล่าสุด:
              </span>
              {workflowStatus.recent_runs[0]?.current_th_time && (
                <span className="text-[11px] font-mono-tabular text-zinc-500">
                  เวลาประเทศไทยขณะเช็กคิว: {workflowStatus.recent_runs[0].current_th_time} น.
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {workflowStatus.recent_runs.slice(0, 3).map((run) => (
                <div
                  key={run.run_id}
                  className="px-3 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800/90 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono-tabular text-[#C6F24E] font-semibold">
                      {run.run_id}
                    </span>
                    <span className="text-zinc-500 ml-2 text-[11px]">
                      ({run.triggered_by === "scheduled_workflow" ? "Auto Cron" : "Manual"})
                    </span>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      ตรวจ {run.checked_queued_count} คิว · ถึงเวลา {run.due_count} · สำเร็จ{" "}
                      <strong className="text-[#C6F24E]">{run.posted_count}</strong>
                      {(run.needs_connection_count > 0 || run.failed_count > 0) && (
                        <span className="text-rose-400">
                          {" "}
                          · ขัดข้อง {run.needs_connection_count + run.failed_count}
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-zinc-500">
                    {new Date(run.executed_at).toLocaleTimeString("th-TH")}
                  </span>
                </div>
              ))}
            </div>

            {/* Platform API Dispatch Trace for latest run with processed items */}
            {(() => {
              const latestWithLogs = workflowStatus.recent_runs.find(
                (r) => r.dispatch_logs && r.dispatch_logs.length > 0
              );
              if (!latestWithLogs || !latestWithLogs.dispatch_logs?.length) return null;
              return (
                <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800/90 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-400">
                    <span>
                      PLATFORM API DISPATCH TRACE ({latestWithLogs.run_id})
                    </span>
                    <span>
                      {latestWithLogs.dispatch_logs.length} รายการที่ประมวลผล
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {latestWithLogs.dispatch_logs.map((log, i) => (
                      <div
                        key={`${log.post_id}_${i}`}
                        className="px-3 py-2 rounded-lg bg-[#141419] border border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular uppercase font-bold text-[#C6F24E]">
                              {log.platform}
                            </span>
                            <span className="text-zinc-300 font-semibold truncate">
                              {log.product_name}
                            </span>
                            <span className="text-[11px] font-mono-tabular text-zinc-500">
                              (กำหนดเวลา {log.scheduled_at})
                            </span>
                          </div>
                          <p className="text-[11px] font-mono-tabular text-zinc-500 truncate">
                            {log.api_endpoint}
                          </p>
                          {log.error && (
                            <p className="text-[11px] text-rose-400">{log.error}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-[11px]">
                          <span className="text-zinc-500">{log.duration_ms}ms</span>
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              log.new_status === "posted"
                                ? "bg-[#C6F24E]/15 text-[#C6F24E]"
                                : "bg-rose-500/15 text-rose-400"
                            }`}
                          >
                            {log.previous_status} → {log.new_status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Top Smart Schedule Slots Overview + Create Queue Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Thai Prime-Time Slots Visual Bar */}
        <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-white">
                Smart Schedule (เวลาไทย)
              </h2>
              <CalendarClock className="w-4 h-4 text-[#C6F24E]" />
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed mb-6">
              ตารางเวลาโพสต์ปักตะกร้าที่อัลกอริทึม TikTok / Shorts / Reels ดันคลิปดีที่สุด
              พร้อมระบบตรวจคิวและโพสต์อัตโนมัติไปยังบัญชีที่เชื่อมต่อแล้ว
            </p>


            <div className="space-y-4">
              {[
                { slot: "08:00", label: "รอบเช้าก่อนเข้างาน", load: "55%" },
                { slot: "12:00", label: "รอบพักเที่ยงนักช้อป", load: "75%" },
                { slot: "20:30", label: "Prime Time ยอดขายสูงสุด", load: "92%" },
                { slot: "23:00", label: "รอบดึกสายไถฟีดก่อนนอน", load: "64%" },
              ].map((item) => (
                <div
                  key={item.slot}
                  onClick={() => setScheduledAt(item.slot)}
                  className="cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-mono-tabular font-semibold text-white group-hover:text-[#C6F24E] transition-colors">
                      {item.slot} น. — {item.label}
                    </span>
                    <span className="font-mono-tabular text-zinc-400">
                      Conversion {item.load}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#0E0E11] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#C6F24E] rounded-full"
                      style={{ width: item.load }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 font-mono-tabular">
            <span>คิวรอโพสต์: {queuedCount} รายการ</span>
            <span>
              โพสต์สำเร็จแล้ว:{" "}
              {posts.filter((p) => p.status === "posted").length} รายการ
            </span>
          </div>
        </div>

        {/* Right: Add to ScheduledPost Form */}
        <div className="lg:col-span-7 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-lg font-bold text-white">
                เพิ่มคิวโพสต์ใหม่ (ScheduledPost)
              </h3>
              <p className="text-xs text-zinc-400">
                เลือกโปรเจกต์วิดีโอ แพลตฟอร์ม และช่วงเวลาที่ต้องการให้ระบบโพสต์ปักตะกร้า
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowConnectorModal(!showConnectorModal)}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#C6F24E]" />
              <span>ตั้งค่า Connector API</span>
            </button>
          </div>

          {showConnectorModal && (
            <form
              onSubmit={handleSaveConnectorToken}
              className="mb-5 p-4 rounded-xl bg-[#0E0E11] border border-[#C6F24E]/40 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#C6F24E]">
                  เชื่อมต่อ OAuth Token สำหรับโพสต์จริง (TikTok / YouTube / IG Reels / FB Page)
                </span>
                <button
                  type="button"
                  onClick={() => setShowConnectorModal(false)}
                  className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  ปิด
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <select
                    value={connectorPlatform}
                    onChange={(e) =>
                      setConnectorPlatform(e.target.value as PlatformType)
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#141419] border border-zinc-800 text-xs text-white"
                  >
                    <option value="tiktok">TikTok Content Posting API</option>
                    <option value="youtube">YouTube Data API v3</option>
                    <option value="instagram">Instagram Graph Reels API</option>
                    <option value="facebook">Facebook Page Graph API</option>
                  </select>
                </div>
                <div className="sm:col-span-6">
                  <input
                    type="password"
                    value={connectorToken}
                    onChange={(e) => setConnectorToken(e.target.value)}
                    placeholder="วาง OAuth Access Token ของแพลตฟอร์ม (หรือเว้นว่างเพื่อใช้ Chrome Fleet)"
                    className="w-full px-3 py-2 rounded-lg bg-[#141419] border border-zinc-800 text-xs text-white placeholder:text-zinc-600"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={isSavingToken}
                    className="w-full py-2 px-3 rounded-lg bg-[#C6F24E] text-[#0E0E11] font-bold text-xs cursor-pointer"
                  >
                    บันทึก
                  </button>
                </div>
              </div>
            </form>
          )}

          <form onSubmit={handleCreateScheduledPost} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <label className="block text-xs text-zinc-400 mb-1.5">
                  เลือก VideoProject (project_id)
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white focus:outline-none focus:border-[#C6F24E]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.product_name} ({p.price || "฿990"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs text-zinc-400 mb-1.5">
                  แพลตฟอร์ม (platform)
                </label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as PlatformType)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white focus:outline-none focus:border-[#C6F24E]"
                >
                  <option value="tiktok">TikTok</option>
                  <option value="youtube">YouTube Shorts</option>
                  <option value="instagram">Instagram Reels</option>
                  <option value="facebook">Facebook Page</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs text-zinc-400 mb-1.5">
                  เวลาโพสต์ (scheduled_at)
                </label>
                <select
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white font-mono-tabular focus:outline-none focus:border-[#C6F24E]"
                >
                  <option value="08:00">08:00 น.</option>
                  <option value="12:00">12:00 น.</option>
                  <option value="18:00">18:00 น.</option>
                  <option value="20:30">20:30 น. (Prime)</option>
                  <option value="23:00">23:00 น.</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                แคปชันโพสต์ (เว้นว่างเพื่อใช้แคปชันแยกแพลตฟอร์มจากโปรเจกต์อัตโนมัติ)
              </label>
              <input
                type="text"
                value={customCaption}
                onChange={(e) => setCustomCaption(e.target.value)}
                placeholder="ไม่ต้องเหนื่อยแพ็คของ แค่ใช้ระบบนี้ดึงคลิปมาตัดต่อใหม่พร้อมปักตะกร้าให้เลย..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C6F24E]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleRunPublishDuePosts(false)}
                disabled={isRunningDue}
                className="px-4 py-2.5 rounded-xl font-semibold text-xs text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 transition-colors flex items-center gap-2 cursor-pointer"
              >
                {isRunningDue ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#C6F24E]" />
                ) : (
                  <PlayCircle className="w-4 h-4 text-[#C6F24E]" />
                )}
                <span>ตรวจคิวและโพสต์ที่ถึงเวลา ({queuedCount})</span>
              </button>

              <button
                type="submit"
                disabled={isCreating}
                className="px-5 py-2.5 rounded-xl font-bold text-sm text-[#0E0E11] bg-[#C6F24E] hover:bg-[#d4f76e] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มลงตารางโพสต์อัตโนมัติ</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ScheduledPost Data Table */}
      <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-base font-bold text-white">
              ตารางคิวโพสต์ทั้งหมด ({filteredPosts.length} รายการ)
            </h3>
            <p className="text-xs text-zinc-400">
              แสดงสถานะการโพสต์ลง TikTok, YouTube Shorts, IG Reels และ Facebook Page
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0E0E11] rounded-lg border border-zinc-800">
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "queued", label: "รอโพสต์ (Queued)" },
                { id: "posted", label: "โพสต์แล้ว (Posted)" },
                { id: "needs_connection", label: "รอเชื่อมบัญชี" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === f.id
                    ? "bg-zinc-800 text-[#C6F24E]"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-zinc-800 rounded-xl">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-800 bg-[#0E0E11] text-xs text-zinc-400">
                <th className="py-3 px-4 font-medium">เวลา (TH)</th>
                <th className="py-3 px-4 font-medium">แพลตฟอร์ม</th>
                <th className="py-3 px-4 font-medium">สินค้า / แคปชัน</th>
                <th className="py-3 px-4 font-medium">สถานะ</th>
                <th className="py-3 px-4 font-medium text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {filteredPosts.map((post) => (
                <tr key={post.id} className="hover:bg-zinc-900/40">
                  <td className="py-3 px-4 font-mono-tabular font-semibold text-white whitespace-nowrap">
                    {post.scheduled_at || "20:30"}
                  </td>
                  <td className="py-3 px-4 uppercase font-mono-tabular text-xs text-[#C6F24E] whitespace-nowrap">
                    {post.platform}
                  </td>
                  <td className="py-3 px-4 max-w-md">
                    <p className="font-semibold text-white truncate">
                      {post.product_name || "สินค้าปักตะกร้า"}
                    </p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">
                      {post.caption}
                    </p>
                    {post.error && (
                      <p className="text-[11px] text-rose-400 mt-0.5">
                        {post.error}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-xs">
                    {post.status === "posted" && (
                      <span className="inline-flex items-center gap-1.5 text-[#C6F24E] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>โพสต์สำเร็จ</span>
                      </span>
                    )}
                    {post.status === "queued" && (
                      <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        <span>อยู่ในคิว Auto-Pilot</span>
                      </span>
                    )}
                    {post.status === "needs_connection" && (
                      <span className="inline-flex items-center gap-1.5 text-rose-400 font-medium">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>รอเชื่อมต่อบัญชี</span>
                      </span>
                    )}
                    {post.status === "failed" && (
                      <span className="inline-flex items-center gap-1.5 text-rose-400 font-medium">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>โพสต์ไม่สำเร็จ</span>
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {post.status !== "queued" && (
                        <button
                          type="button"
                          onClick={() => handleRequeuePost(post)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] text-zinc-300 inline-flex items-center gap-1 cursor-pointer"
                          title="ส่งกลับเข้าคิว queued (เวลา 12:00 น.) เพื่อทดสอบ publishDuePosts"
                        >
                          <RefreshCw className="w-3 h-3 text-[#C6F24E]" />
                          <span>ส่งเข้าคิวใหม่</span>
                        </button>
                      )}

                      {post.published_url ? (
                        <a
                          href={post.published_url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-[#C6F24E] inline-flex items-center gap-1"
                        >
                          <span>ดูคลิป</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <button
                          onClick={() => handlePublishNow(post)}
                          disabled={publishingId === post.id}
                          className="px-3 py-1 rounded-lg bg-[#C6F24E]/20 hover:bg-[#C6F24E]/30 border border-[#C6F24E]/40 text-xs font-semibold text-[#C6F24E] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {publishingId === post.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          <span>โพสต์เลย</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleDeletePost(post.id)}
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                        title="ลบรายการ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
