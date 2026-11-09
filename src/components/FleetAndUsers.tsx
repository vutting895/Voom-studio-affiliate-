import React from "react";
import { LockKeyhole, ShieldAlert, Users, RadioTower } from "lucide-react";
import { ChannelConnection, UserRecord, PlatformType } from "../types";

interface FleetAndUsersProps {
  channels: ChannelConnection[];
  users: UserRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenLoginModal?: (platform?: PlatformType) => void;
}

const PLATFORM_LABELS: Record<PlatformType, string> = {
  tiktok: "TikTok",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
};

/**
 * Read-only status surface.
 * OAuth, token input, proxy provisioning, multi-user administration, and publishing
 * are intentionally unavailable until their provider and security gates are verified.
 */
export const FleetAndUsers: React.FC<FleetAndUsersProps> = ({ channels, users }) => {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-sm font-bold text-amber-200">Social OAuth and Fleet Controls · Disabled</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              หน้านี้แสดงเฉพาะสถานะที่ API ส่งกลับมา ไม่มีการเปิด OAuth popup, รับ Access Token,
              สร้าง Proxy, เพิ่มบัญชี หรือสั่งเผยแพร่โพสต์ จนกว่าจะผ่าน provider verification,
              secure token storage และ independent security review
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <div className="mb-4 flex items-center gap-2">
          <RadioTower className="h-5 w-5 text-zinc-400" />
          <div>
            <h3 className="text-base font-bold text-white">Social Channel Status</h3>
            <p className="text-xs text-zinc-500">API-reported state · provider authorization not verified</p>
          </div>
        </div>

        {channels.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/40 p-6 text-center">
            <p className="text-sm font-semibold text-zinc-300">No connected social accounts returned by the API</p>
            <p className="mt-1 text-xs text-zinc-500">ไม่มีการสร้างบัญชีตัวอย่างหรือสถานะเชื่อมต่อจำลอง</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {channels.map((channel) => (
              <div key={channel.id} className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {channel.account_handle || "Account handle unavailable"}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {PLATFORM_LABELS[channel.platform] || "Unknown platform"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg border border-amber-500/30 bg-amber-950/30 px-2 py-1 text-[10px] font-semibold text-amber-300">
                    {channel.status === "connected" ? "API CONNECTED · UNVERIFIED" : "NOT CONNECTED"}
                  </span>
                </div>
                <div className="mt-3 space-y-1 text-xs text-zinc-500">
                  <p>Email: {channel.logged_in_email || "Not provided"}</p>
                  <p>Provider authorization: Not verified</p>
                  <p>Publishing: Disabled</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Users className="h-5 w-5 text-zinc-400" />
          <div>
            <h3 className="text-base font-bold text-white">Owner Profile · Read Only</h3>
            <p className="text-xs text-zinc-500">Single-owner mode · multi-user administration disabled</p>
          </div>
        </div>
        {users.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/40 p-5 text-center text-xs text-zinc-500">
            No owner profile records returned by the API
          </p>
        ) : (
          <div className="space-y-2">
            {users.map((user) => (
              <div key={user.id} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#0E0E11] p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{user.full_name || "Owner profile"}</p>
                  <p className="truncate text-xs text-zinc-500">{user.email || "Email not provided"}</p>
                </div>
                <span className="shrink-0 rounded-lg border border-zinc-700 px-2 py-1 text-[10px] text-zinc-400">
                  Role: {user.role || "unverified"}
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
          <LockKeyhole className="h-3.5 w-3.5" />
          <span>User creation, role changes, deletion, token input, and OAuth callback handling are disabled.</span>
        </div>
      </section>
    </div>
  );
};
