import React from "react";
import {
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  X,
  Lock,
} from "lucide-react";
import { ApprovalQueueItem } from "../types";

interface PublishConfirmationModalProps {
  isOpen: boolean;
  item: ApprovalQueueItem | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const PublishConfirmationModal: React.FC<PublishConfirmationModalProps> = ({
  isOpen,
  item,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#12131C] border border-amber-500/40 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5 text-amber-400">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                ยืนยันการตั้งเวลาเผยแพร่เนื้อหา
              </h3>
              <p className="text-[11px] text-zinc-400 font-mono">
                SAFETY GATE PROTOCOL · QUEUE-ONLY
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="text-zinc-500 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed">
          คุณกำลังจะส่งคอนเทนต์ <span className="font-semibold text-white">"{item.product_name}"</span> เข้าสู่คิวการเผยแพร่ตามตารางเวลาที่กำหนด โดยระบบจะตรวจสอบโทเคนและขอบเขตสิทธิ์ก่อนโพสต์จริงทุกครั้ง
        </p>

        <div className="bg-zinc-900/90 rounded-xl p-3 border border-zinc-800 space-y-2 text-xs">
          <div className="flex items-center justify-between text-zinc-400">
            <span>แพลตฟอร์มเป้าหมาย:</span>
            <span className="font-semibold text-cyan-300 uppercase">
              {item.target_platforms.join(", ")}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>เวลาเผยแพร่:</span>
            <span className="font-semibold text-white">
              {item.scheduled_time || "ตามรอบเวลาขายดีถัดไป"}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>พิกัดตะกร้า / Sub-ID:</span>
            <span className="font-mono text-emerald-400">
              {item.sub_id || "voom_auto_affiliate"}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/20 text-[11px] text-cyan-300 flex items-center gap-2">
          <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>
            ระบบจะไม่มีการโพสต์ทันทีโดยไม่ได้รับอนุญาต (Anti Auto-Publishing Guard)
          </span>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white border border-zinc-800 transition-colors"
          >
            ยกเลิก
          </button>
          <button
            onClick={onConfirm}
            className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold transition-colors flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>ยืนยันเข้าคิวเผยแพร่</span>
          </button>
        </div>
      </div>
    </div>
  );
};
