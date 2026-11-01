import React from "react";
import { ShieldAlert, X } from "lucide-react";
import { PlatformType } from "../types";

interface SocialLoginModalProps {
  isOpen: boolean;
  initialPlatform?: PlatformType;
  channels: unknown[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const PLATFORM_LABELS: Record<PlatformType, string> = {
  tiktok: "TikTok",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
};

export const SocialLoginModal: React.FC<SocialLoginModalProps> = ({
  isOpen,
  initialPlatform = "tiktok",
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="social-login-title"
    >
      <div className="bg-[#141419] border border-amber-500/40 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <h2 id="social-login-title" className="text-lg font-bold text-white">
                {PLATFORM_LABELS[initialPlatform]} — ยังไม่พร้อมเชื่อมต่อ
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                VOOM Social Account Security Gate
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-zinc-800 bg-[#0E0E11] p-4">
          <p className="text-sm text-zinc-200 font-semibold">
            ปิดการเชื่อมบัญชีชั่วคราวเพื่อความปลอดภัย
          </p>
          <p className="text-sm text-zinc-400 mt-2 leading-6">
            ระบบกำลังปรับปรุง OAuth ให้ตรวจสอบสิทธิ์กับผู้ให้บริการจริง
            ตรวจสอบ CSRF state และจัดเก็บ Token แบบเข้ารหัสบนฝั่งเซิร์ฟเวอร์
            ก่อนเปิดใช้งานอีกครั้ง
          </p>
        </div>

        <ul className="mt-4 space-y-2 text-xs text-zinc-400 list-disc pl-5">
          <li>VOOM จะไม่ขอรหัสผ่าน TikTok หรือรหัสผ่านแพลตฟอร์มอื่น</li>
          <li>อย่าวาง Access Token หรือ Refresh Token ลงในช่องแชตหรือหน้าเว็บ</li>
          <li>การเชื่อมบัญชีและ Auto Publish ยังปิดอยู่</li>
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-[#C6F24E] text-[#0E0E11] font-bold py-3 hover:bg-[#d4f76e] transition-colors"
        >
          รับทราบ
        </button>
      </div>
    </div>
  );
};
