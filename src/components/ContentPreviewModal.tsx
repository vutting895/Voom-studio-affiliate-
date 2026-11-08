import React from "react";
import {
  X,
  Play,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Share2,
} from "lucide-react";
import { ApprovalQueueItem } from "../types";

interface ContentPreviewModalProps {
  item: ApprovalQueueItem | null;
  onClose: () => void;
  onApprove: (item: ApprovalQueueItem) => void;
  onReject: (item: ApprovalQueueItem, reason: string) => void;
}

export const ContentPreviewModal: React.FC<ContentPreviewModalProps> = ({
  item,
  onClose,
  onApprove,
  onReject,
}) => {
  const [rejectReason, setRejectReason] = React.useState("");
  const [showRejectForm, setShowRejectForm] = React.useState(false);

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#12131C] border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col md:flex-row">
        {/* Left: 9:16 Mobile Video Simulator */}
        <div className="w-full md:w-5/12 bg-black p-4 flex flex-col items-center justify-center relative border-b md:border-b-0 md:border-r border-zinc-800">
          <div className="relative w-full max-w-[240px] aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-900 border-2 border-zinc-700 shadow-xl flex items-center justify-center">
            {item.video_url ? (
              <video
                src={item.video_url}
                controls
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center p-4">
                <Play className="w-10 h-10 text-cyan-400 mx-auto mb-2 opacity-80" />
                <p className="text-xs text-zinc-400 font-mono">9:16 Video Asset Ready</p>
              </div>
            )}

            {/* In-video Basket Badge Overlay */}
            <div className="absolute bottom-4 left-3 right-3 bg-black/70 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-yellow-400/40 flex items-center gap-2">
              <ShoppingBag className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
              <p className="text-[10px] text-white font-medium truncate">
                {item.product_name}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500 font-mono mt-3">
            Preview Mode · 9:16 Vertical Video
          </p>
        </div>

        {/* Right: Content Metadata & Approval Controls */}
        <div className="w-full md:w-7/12 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30 font-bold">
                  {item.marketplace.toUpperCase()}
                </span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
                    item.approval_status === "approved"
                      ? "bg-emerald-950 text-emerald-300 border-emerald-500/30"
                      : item.approval_status === "rejected"
                      ? "bg-red-950 text-red-300 border-red-500/30"
                      : "bg-amber-950 text-amber-300 border-amber-500/30"
                  }`}
                >
                  {item.approval_status.toUpperCase()}
                </span>
              </div>
              <button
                onClick={onClose}
                className="text-zinc-400 hover:text-white p-1 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-[11px] font-mono uppercase text-zinc-500">
                  ชื่อสินค้า & แคมเปญ
                </label>
                <h3 className="text-base font-bold text-white mt-0.5">
                  {item.product_name}
                </h3>
              </div>

              <div>
                <label className="text-[11px] font-mono uppercase text-zinc-500">
                  แคปชัน & ตะกร้าสินค้า
                </label>
                <p className="text-xs text-zinc-300 bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 leading-relaxed mt-1">
                  {item.caption}
                </p>
              </div>

              <div>
                <label className="text-[11px] font-mono uppercase text-zinc-500">
                  แฮชแท็กเป้าหมาย
                </label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {item.hashtags.map((tag, i) => (
                    <span
                      key={i}
                      className="text-[11px] text-cyan-300 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-500/20"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  ตรวจสอบคำโฆษณาตามเกณฑ์ความปลอดภัยแล้ว (Compliance Checked)
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-6 pt-4 border-t border-zinc-800">
            {showRejectForm ? (
              <div className="space-y-2">
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="ระบุเหตุผลในการปฏิเสธ (เช่น ข้อความยาวเกินไป, ตะกร้าไม่ตรง)..."
                  className="w-full text-xs p-2.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white placeholder-zinc-500"
                  rows={2}
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => setShowRejectForm(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white"
                  >
                    ยกเลิก
                  </button>
                  <button
                    onClick={() => {
                      onReject(item, rejectReason);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs bg-red-600 hover:bg-red-500 text-white font-semibold"
                  >
                    ยืนยันปฏิเสธ
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={() => setShowRejectForm(true)}
                  className="px-4 py-2 rounded-xl border border-red-500/40 text-red-400 hover:bg-red-950/40 text-xs font-semibold transition-colors"
                >
                  ปฏิเสธเนื้อหา
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
                  >
                    ปิด
                  </button>
                  <button
                    onClick={() => {
                      onApprove(item);
                      onClose();
                    }}
                    className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black text-xs font-bold transition-colors flex items-center gap-1.5 shadow-lg shadow-cyan-500/20"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>อนุมัติลงคิวโพสต์</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
