import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Eye,
  RefreshCw,
  X,
  CheckSquare,
  Square,
  Power,
} from "lucide-react";
import {
  AutoPilotStatus,
  ApprovalQueueItem,
  AuditLogRecord,
  VideoProject,
  ScheduledPost,
} from "../types";
import { ContentPreviewModal } from "./ContentPreviewModal";
import { PublishConfirmationModal } from "./PublishConfirmationModal";
import { apiClient, authenticatedFetch } from "../services/apiClient";

interface AutoPilotWorkflowViewProps {
  autoPilot: AutoPilotStatus;
  projects: VideoProject[];
  posts: ScheduledPost[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onNavigateTo: (view: string) => void;
}

export const AutoPilotWorkflowView: React.FC<AutoPilotWorkflowViewProps> = ({
  autoPilot,
  projects,
  posts,
  onRefresh,
  onNotify,
  onNavigateTo,
}) => {
  const [approvalQueue, setApprovalQueue] = useState<ApprovalQueueItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [isLoadingQueue, setIsLoadingQueue] = useState<boolean>(true);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [previewItem, setPreviewItem] = useState<ApprovalQueueItem | null>(null);
  const [confirmItem, setConfirmItem] = useState<ApprovalQueueItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
  const [isTogglingAutoPilot, setIsTogglingAutoPilot] = useState(false);

  const [enabled, setEnabled] = useState<boolean>(autoPilot?.enabled ?? false);

  useEffect(() => {
    setEnabled(autoPilot?.enabled ?? false);
  }, [autoPilot?.enabled]);

  const loadQueueAndLogs = useCallback(async () => {
    setIsLoadingQueue(true);
    try {
      const res = await apiClient.v2.approvalQueue.list();
      setApprovalQueue(res.items || []);
      setAuditLogs(res.logs || []);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถโหลดรายการ Approval Queue ได้");
    } finally {
      setIsLoadingQueue(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadQueueAndLogs();
  }, [loadQueueAndLogs]);

  const filteredQueue = approvalQueue.filter((item) => {
    if (filterStatus === "all") return true;
    return item.approval_status === filterStatus;
  });

  const pendingReviewItems = filteredQueue.filter((i) => i.approval_status === "pending_review");
  const allPendingSelected =
    pendingReviewItems.length > 0 && pendingReviewItems.every((i) => selectedIds.includes(i.id));

  const handleToggleAutoPilotEngine = async () => {
    setIsTogglingAutoPilot(true);
    try {
      const nextState = !enabled;
      const updated = await apiClient.functions.autoPilotToggle({
        enabled: nextState,
        interval_seconds: autoPilot?.interval_seconds || 180,
      });
      setEnabled(updated.enabled);
      await onRefresh();
      onNotify(updated.enabled ? "เปิดใช้งาน Auto-Pilot (Queue-Only Mode) แล้ว" : "พักการทำงาน Auto-Pilot แล้ว");
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถปรับสถานะ Auto-Pilot ได้");
    } finally {
      setIsTogglingAutoPilot(false);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (allPendingSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingReviewItems.map((i) => i.id));
    }
  };

  const handleApprove = (item: ApprovalQueueItem) => {
    setConfirmItem(item);
  };

  const handleToggleAutoPost = async (item: ApprovalQueueItem) => {
    const nextVal = !item.auto_post;
    try {
      const res = await authenticatedFetch("/api/functions/tiktok/publish", {
        method: "POST",
        body: JSON.stringify({
          draft_id: item.id,
          caption: item.caption,
          video_url: item.video_url,
          sub_id: item.sub_id,
          auto_post: nextVal,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await apiClient.v2.approvalQueue.patch(item.id, { auto_post: nextVal }).catch(() => null);
        setApprovalQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, auto_post: nextVal } : q))
        );
        onNotify(
          nextVal
            ? `เปิด Auto-Post สำหรับ "${item.product_name}" และเรียกใช้งาน API TikTok สำเร็จ`
            : `ปิด Auto-Post สำหรับ "${item.product_name}" แล้ว`
        );
        await loadQueueAndLogs();
      } else {
        onNotify(data?.error || "ไม่สามารถเปิดใช้งาน Auto-Post ได้ในขณะนี้");
      }
    } catch {
      onNotify("เกิดข้อผิดพลาดในการเชื่อมต่อกับ TikTok Publishing API");
    }
  };

  const handleFinalConfirm = async () => {
    if (!confirmItem) return;
    try {
      const res = await apiClient.v2.approvalQueue.approve(confirmItem.id);
      setApprovalQueue((prev) =>
        prev.map((q) => (q.id === confirmItem.id ? res.item : q))
      );
      await Promise.all([onRefresh(), loadQueueAndLogs()]);
      onNotify(
        `อนุมัติเนื้อหา "${confirmItem.product_name}" และเพิ่มลงคิวโพสต์ ${res.queued_posts.length} ช่องทางเรียบร้อย`
      );
      setConfirmItem(null);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถอนุมัติรายการได้");
    }
  };

  const handleBulkApproveConfirm = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await apiClient.v2.approvalQueue.bulkApprove(selectedIds);
      const updatedMap = new Map(res.items.map((it) => [it.id, it]));
      setApprovalQueue((prev) => prev.map((q) => updatedMap.get(q.id) || q));
      await Promise.all([onRefresh(), loadQueueAndLogs()]);
      onNotify(
        `อนุมัติคอนเทนต์จำนวน ${res.updated_count} รายการเข้าสู่คิวตั้งเวลาเรียบร้อยแล้ว (+${res.queued_posts.length} คิวโพสต์)`
      );
      setSelectedIds([]);
      setIsBulkConfirmOpen(false);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถอนุมัติแบบกลุ่มได้");
    }
  };

  const handleReject = async (item: ApprovalQueueItem, reason: string) => {
    try {
      const res = await apiClient.v2.approvalQueue.reject(
        item.id,
        reason || "ปฏิเสธโดยผู้ดูแลระบบ"
      );
      setApprovalQueue((prev) => prev.map((q) => (q.id === item.id ? res.item : q)));
      await loadQueueAndLogs();
      onNotify(`ปฏิเสธเนื้อหา "${item.product_name}" แล้ว`);
    } catch (err: any) {
      onNotify(err?.message || "ไม่สามารถปฏิเสธรายการได้");
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner with Publishing Safety Mandate */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-[#141522] via-[#10111A] to-[#0A0B12] border border-cyan-500/30 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>
                SAFETY-FIRST WORKFLOW · PROJECTS: {projects.length} · QUEUED POSTS: {posts.length}
              </span>
            </div>
            <h1 className="text-2xl font-black text-white mt-1">
              Auto-Pilot & คิวตรวจสอบความถูกต้อง (Approval Queue)
            </h1>
            <p className="text-xs text-zinc-300 mt-1 max-w-2xl">
              ระบบวางแผนและจัดคิวอัตโนมัติ โดยมีข้อกำหนดความปลอดภัยสูงสุด: ทุกคอนเทนต์ต้องผ่านการพรีวิว
              และอนุมัติจากผู้ใช้งานก่อนตั้งเวลาส่งขึ้น Social Media จริง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={loadQueueAndLogs}
              disabled={isLoadingQueue}
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoadingQueue ? "animate-spin" : ""}`} />
              <span>รีเฟรชคิว</span>
            </button>

            <button
              onClick={handleToggleAutoPilotEngine}
              disabled={isTogglingAutoPilot}
              className={`px-3.5 py-2 rounded-xl font-mono text-xs font-bold border flex items-center gap-2 transition-colors cursor-pointer ${
                enabled
                  ? "bg-emerald-950 text-emerald-300 border-emerald-500/40 hover:bg-emerald-900/50"
                  : "bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-cyan-500/50"
              }`}
            >
              <Power className={`w-3.5 h-3.5 ${enabled ? "text-emerald-400" : "text-zinc-400"}`} />
              <span>{enabled ? "AUTO-PILOT ACTIVE" : "AUTO-PILOT PAUSED"}</span>
            </button>
          </div>
        </div>

        {/* Safety Gate Warning Box */}
        <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>กฎเหล็กความปลอดภัย (Publishing Safety):</strong> ไม่อนุญาตให้เผยแพร่อัตโนมัติโดยตรง
              ต้องมี Approval Queue และ Confirmation เสมอ เพื่อป้องกันการระงับบัญชี
            </span>
          </div>
          <button
            onClick={() => onNavigateTo("schedule")}
            className="text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 shrink-0 cursor-pointer"
          >
            ดูคิวโพสต์ ({posts.length})
          </button>
        </div>
      </div>

      {/* Approval Queue Section */}
      <div className="p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-zinc-800">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span>คิวตรวจอนุมัติเนื้อหาก่อนเผยแพร่ (Approval Queue Table)</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-500/30 font-mono">
                {approvalQueue.filter((x) => x.approval_status === "pending_review").length} รอตรวจ
              </span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              ตรวจสอบสคริปต์ แคปชัน ตะกร้าสินค้า และพรีวิววิดีโอ 9:16 ก่อนยืนยันเข้าตารางเวลา
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Bulk Approve Button */}
            {selectedIds.length > 0 && (
              <button
                onClick={() => setIsBulkConfirmOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-zinc-950 text-xs font-black flex items-center gap-2 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-zinc-950" />
                <span>Bulk Approve ({selectedIds.length} รายการ)</span>
              </button>
            )}

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 text-xs">
              {["all", "pending_review", "approved", "rejected"].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                    filterStatus === st
                      ? "bg-cyan-400 text-black font-bold"
                      : "text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800"
                  }`}
                >
                  {st === "all"
                    ? "ทั้งหมด"
                    : st === "pending_review"
                    ? "รอตรวจสอบ"
                    : st === "approved"
                    ? "อนุมัติแล้ว"
                    : "ปฏิเสธ"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table Header with Select All Checkbox */}
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs font-bold text-zinc-300">
          <div className="flex items-center gap-3">
            <button
              onClick={handleSelectAll}
              className="flex items-center gap-2 text-cyan-400 hover:text-cyan-300 cursor-pointer"
              title="Select All Pending Drafts"
            >
              {allPendingSelected ? (
                <CheckSquare className="w-4 h-4 text-cyan-400" />
              ) : (
                <Square className="w-4 h-4 text-zinc-500" />
              )}
              <span className="text-white uppercase tracking-wider text-[11px] font-mono">
                Select All Pending
              </span>
            </button>
          </div>
          <div className="flex items-center gap-4 text-zinc-400 font-mono text-[11px]">
            <span>แสดง {filteredQueue.length} รายการ</span>
            {selectedIds.length > 0 && (
              <span className="text-cyan-300 font-bold">เลือกแล้ว {selectedIds.length} รายการ</span>
            )}
          </div>
        </div>

        {/* Queue Items List */}
        <div className="space-y-3">
          {isLoadingQueue && approvalQueue.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-400">กำลังโหลดคิวตรวจอนุมัติ...</div>
          ) : filteredQueue.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500">ไม่มีรายการในสถานะที่เลือก</div>
          ) : (
            filteredQueue.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const isPending = item.approval_status === "pending_review";
              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                    isSelected
                      ? "bg-cyan-950/25 border-cyan-500/50 shadow-md shadow-cyan-500/10"
                      : "bg-zinc-900/80 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    {isPending ? (
                      <button
                        onClick={() => handleToggleSelect(item.id)}
                        className="mt-1 text-cyan-400 hover:text-cyan-300 cursor-pointer shrink-0"
                        aria-label={`Select draft ${item.title}`}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-cyan-400" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-500 hover:text-zinc-300" />
                        )}
                      </button>
                    ) : (
                      <div className="mt-1 w-4 h-4 shrink-0 flex items-center justify-center text-zinc-600">
                        ·
                      </div>
                    )}

                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded bg-zinc-950 text-cyan-300 border border-zinc-800">
                          {item.marketplace}
                        </span>
                        <span
                          className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded border ${
                            item.approval_status === "approved"
                              ? "bg-emerald-950 text-emerald-300 border-emerald-500/30"
                              : item.approval_status === "rejected"
                              ? "bg-red-950 text-red-300 border-red-500/30"
                              : "bg-amber-950 text-amber-300 border-amber-500/30"
                          }`}
                        >
                          {item.approval_status}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500">
                          รอบเวลาเป้าหมาย: <strong className="text-zinc-300">{item.scheduled_time || "18:00 น."}</strong>
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-white truncate">{item.title}</h4>
                      <p className="text-xs text-zinc-400 line-clamp-1">{item.caption}</p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-zinc-400 pt-1">
                        <span>
                          ช่องทาง: <strong className="text-cyan-300 uppercase">{item.target_platforms.join(", ")}</strong>
                        </span>
                        <span>·</span>
                        <span>
                          Sub-ID: <strong className="text-emerald-400">{item.sub_id || "-"}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end">
                    <div className="flex items-center gap-2 bg-zinc-950 px-3 py-1.5 rounded-xl border border-zinc-800">
                      <span className="text-[11px] font-mono text-zinc-300 font-bold">Auto-Post:</span>
                      <button
                        onClick={() => handleToggleAutoPost(item)}
                        className={`w-9 h-5 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                          item.auto_post ? "bg-emerald-500 justify-end" : "bg-zinc-700 justify-start"
                        }`}
                        title="Toggle Auto-Post to TikTok"
                      >
                        <div className="bg-white w-3.5 h-3.5 rounded-full shadow-md transform transition-transform" />
                      </button>
                    </div>

                    <button
                      onClick={() => setPreviewItem(item)}
                      className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-cyan-400" />
                      <span>พรีวิว 9:16</span>
                    </button>

                    {isPending && (
                      <button
                        onClick={() => handleApprove(item)}
                        className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md shadow-cyan-500/20 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>อนุมัติลงคิว</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Execution History & Audit Logs */}
      <div className="p-6 rounded-2xl bg-[#11121A] border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">ประวัติการทำงานของระบบ (Execution History & Audit)</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              บันทึกทุกคำสั่งอัตโนมัติ การอนุมัติคิว และข้อผิดพลาดพร้อมระบบ Idempotency จาก API จริง
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Audit Trail Active ({auditLogs.length})</span>
          </span>
        </div>

        <div className="space-y-2 text-xs font-mono">
          {auditLogs.length === 0 ? (
            <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 text-zinc-500 text-center">
              ยังไม่มีประวัติคำสั่งล่าสุด — เมื่อกดอนุมัติ ปฏิเสธ หรือปรับตั้งค่าระบบ บันทึกจริงจะแสดงที่นี่
            </div>
          ) : (
            auditLogs.slice(0, 12).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-zinc-300"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-zinc-500">
                    {new Date(log.created_date).toLocaleString("th-TH")}
                  </span>
                  <span className="font-bold text-cyan-300">{log.action}</span>
                  <span className="text-white">
                    {log.resource_type}
                    {log.resource_id ? ` #${log.resource_id}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-bold uppercase ${
                      log.status === "blocked" || log.status === "failed"
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {log.status}
                  </span>
                  {log.idempotency_key && (
                    <span className="text-zinc-500 text-[11px]">{log.idempotency_key}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bulk Approval Confirmation Modal */}
      {isBulkConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#14141c] border border-cyan-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">ยืนยันการอนุมัติแบบกลุ่ม (Bulk Approve)</h3>
              </div>
              <button
                onClick={() => setIsBulkConfirmOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
              <p>
                คุณกำลังจะอนุมัติคอนเทนต์จำนวน <strong className="text-cyan-300 text-sm font-bold">{selectedIds.length} รายการ</strong> พร้อมกันเข้าสู่คิวตั้งเวลาเผยแพร่อัตโนมัติ (Queue-Only Safety Gate)
              </p>
              <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/30 text-cyan-200 font-mono text-[11px]">
                การดำเนินการนี้จะเปลี่ยนสถานะเป็น <code className="text-emerald-400">approved</code> และสร้าง ScheduledPost ลงฐานข้อมูลทันที
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
              <button
                onClick={() => setIsBulkConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleBulkApproveConfirm}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-zinc-950 text-xs font-black transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                ยืนยันอนุมัติทั้งหมด ({selectedIds.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reusable Modals */}
      <ContentPreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
        onApprove={handleApprove}
        onReject={handleReject}
      />

      <PublishConfirmationModal
        isOpen={Boolean(confirmItem)}
        item={confirmItem}
        onConfirm={handleFinalConfirm}
        onCancel={() => setConfirmItem(null)}
      />
    </div>
  );
};
