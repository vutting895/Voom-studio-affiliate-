import React from "react";
import { ShieldCheck, X, LockKeyhole } from "lucide-react";
import { ChannelConnection, PlatformType } from "../types";

interface SocialLoginModalProps {
  isOpen: boolean;
  initialPlatform?: PlatformType;
  channels: ChannelConnection[];
  onClose: () => void;
  onOpenDashboard: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const PLATFORMS: Array<{ id: PlatformType; label: string }> = [
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube Shorts" },
  { id: "instagram", label: "Instagram Reels" },
  { id: "facebook", label: "Facebook Page" },
];

export const SocialLoginModal: React.FC<SocialLoginModalProps> = ({
  isOpen,
  channels,
  onClose,
  onOpenDashboard,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="social-login-title"
        className="bg-[#141419] border border-zinc-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#C6F24E] mb-2">
              <ShieldCheck className="w-4 h-4" />
              <span>SOCIAL CONNECTION SECURITY GATE</span>
            </div>
            <h2 id="social-login-title" className="text-lg font-extrabold text-white">
              เชื่อมต่อบัญชีโซเชียล
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              ระบบยังไม่เปิดการเชื่อมต่อหรือเผยแพร่โพสต์ จนกว่าจะมี OAuth จริงและพื้นที่จัดเก็บ Token ที่ปลอดภัย
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 mb-5">
          <div className="flex items-center gap-2 text-amber-300 text-sm font-bold">
            <LockKeyhole className="w-4 h-4" />
            การเชื่อมต่อถูกปิดไว้ชั่วคราว
          </div>
          <ul className="mt-3 space-y-2 text-xs text-zinc-300 list-disc pl-5">
            <li>ห้ามกรอกรหัสผ่านแพลตฟอร์ม Access Token หรือ Refresh Token ใน VOOM</li>
            <li>ระบบจะไม่สร้างสถานะ “เชื่อมต่อแล้ว” จากข้อมูลที่ผู้ใช้กรอกเอง</li>
            <li>Auto Publish และงานเผยแพร่ตามกำหนดยังคงปิดอยู่</li>
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-5">
          {PLATFORMS.map((platform) => {
            const connected = channels.some(
              (channel) => channel.platform === platform.id && channel.status === "connected"
            );
            return (
              <div key={platform.id} className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-3">
                <div className="text-xs font-bold text-white">{platform.label}</div>
                <div className="mt-1 text-[11px] text-amber-300">
                  {connected ? "ต้องตรวจสอบสถานะจริง" : "ยังไม่เชื่อมต่อ"}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-700 text-zinc-200 font-bold py-3 hover:border-zinc-500"
          >
            ปิดหน้าต่าง
          </button>
          <button
            type="button"
            onClick={onOpenDashboard}
            className="rounded-xl bg-[#C6F24E] text-[#0E0E11] font-bold py-3 hover:bg-[#d4f76e]"
          >
            ไปหน้าตั้งค่า Social
          </button>
        </div>
      </section>
    </div>
  );
};
