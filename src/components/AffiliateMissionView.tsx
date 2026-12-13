import React, { useCallback, useEffect, useState } from "react";
import { ClipboardList, RefreshCw, Plus, ShieldCheck, FilePlus2 } from "lucide-react";
import { apiClient } from "../services/apiClient";

type MissionStatus = "intake_pending" | "terms_verified" | "eligible" | "in_progress" | "submitted" | "accepted" | "rejected" | "closed";
type EvidenceKind = "campaign_overview" | "terms" | "eligibility" | "content" | "publication" | "submission_receipt" | "provider_decision" | "other";
interface MissionRecord {
  id: string;
  campaign_key: string;
  title: string;
  platform: string;
  status: MissionStatus;
  eligibility_status: string;
  campaign_start_at: string | null;
  campaign_end_at: string | null;
  timezone: string | null;
  terms_verified_at: string | null;
  created_at: string;
  updated_at: string;
}
interface EvidenceRecord {
  id: string;
  mission_id: string;
  kind: EvidenceKind;
  label: string;
  source_url: string | null;
  storage_path: string | null;
  sha256: string | null;
  captured_at: string | null;
  notes: string | null;
}
interface MissionDetailResponse { ok: boolean; mission: MissionRecord; evidence: EvidenceRecord[] }

const statusLabels: Record<MissionStatus, string> = {
  intake_pending: "รอตรวจเงื่อนไข",
  terms_verified: "ตรวจเงื่อนไขแล้ว",
  eligible: "ยืนยันสิทธิ์แล้ว",
  in_progress: "กำลังดำเนินการ",
  submitted: "ส่งภารกิจแล้ว",
  accepted: "Shopee ยอมรับ",
  rejected: "Shopee ปฏิเสธ",
  closed: "ปิดภารกิจ",
};
const evidenceKinds: Array<{ value: EvidenceKind; label: string }> = [
  { value: "campaign_overview", label: "ภาพรวมแคมเปญ" },
  { value: "terms", label: "เงื่อนไขฉบับเต็ม" },
  { value: "eligibility", label: "หลักฐานสิทธิ์บัญชี" },
  { value: "content", label: "หลักฐานเนื้อหา Reels" },
  { value: "publication", label: "หลักฐานโพสต์ Instagram" },
  { value: "submission_receipt", label: "ใบรับส่งภารกิจ" },
  { value: "provider_decision", label: "ผลตัดสินจาก Shopee" },
  { value: "other", label: "อื่น ๆ" },
];

export const AffiliateMissionView: React.FC<{ onNotify: (message: string) => void }> = ({ onNotify }) => {
  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [selected, setSelected] = useState<MissionDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("Instagram Reels December Mission");
  const [campaignKey, setCampaignKey] = useState("shopee-ig-reels-dec-2026");
  const [platform, setPlatform] = useState("instagram");
  const [evidenceKind, setEvidenceKind] = useState<EvidenceKind>("campaign_overview");
  const [evidenceLabel, setEvidenceLabel] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [notes, setNotes] = useState("");

  const loadMissions = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiClient.v2.missions.list();
      setMissions(result.missions || []);
      if (selected?.mission?.id) {
        const detail = await apiClient.v2.missions.get(selected.mission.id);
        setSelected(detail);
      }
    } catch (error: any) {
      onNotify(error?.message || "ไม่สามารถโหลด Mission ได้");
    } finally {
      setLoading(false);
    }
  }, [onNotify, selected?.mission?.id]);

  useEffect(() => { void loadMissions(); }, [loadMissions]);

  const createMission = async () => {
    if (!title.trim() || !campaignKey.trim()) {
      onNotify("กรุณากรอกชื่อและ Campaign Key");
      return;
    }
    setSaving(true);
    try {
      const result = await apiClient.v2.missions.create({
        title: title.trim(),
        campaign_key: campaignKey.trim(),
        platform,
        idempotency_key: `mission-${campaignKey.trim()}-${platform}`,
      });
      await loadMissions();
      setSelected(await apiClient.v2.missions.get(result.mission.id));
      onNotify("สร้าง Mission intake แล้ว โดยยังไม่ยืนยันสิทธิ์หรือผลตอบแทน");
    } catch (error: any) {
      onNotify(error?.message || "สร้าง Mission ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const addEvidence = async () => {
    if (!selected || !evidenceLabel.trim()) {
      onNotify("กรุณากรอกชื่อหลักฐาน");
      return;
    }
    setSaving(true);
    try {
      await apiClient.v2.missions.addEvidence(selected.mission.id, {
        kind: evidenceKind,
        label: evidenceLabel.trim(),
        source_url: sourceUrl.trim() || null,
        notes: notes.trim() || null,
        idempotency_key: `evidence-${selected.mission.id}-${evidenceKind}-${evidenceLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      });
      setEvidenceLabel("");
      setSourceUrl("");
      setNotes("");
      setSelected(await apiClient.v2.missions.get(selected.mission.id));
      onNotify("บันทึกข้อมูลหลักฐานแล้ว (ยังไม่ได้อัปโหลดไฟล์)");
    } catch (error: any) {
      onNotify(error?.message || "บันทึกหลักฐานไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const transition = async (status: MissionStatus) => {
    if (!selected) return;
    setSaving(true);
    try {
      await apiClient.v2.missions.transition(selected.mission.id, {
        status,
        ...(status === "eligible" ? { eligibility_status: "eligible" } : {}),
      });
      setSelected(await apiClient.v2.missions.get(selected.mission.id));
      await loadMissions();
      onNotify(`อัปเดตสถานะเป็น ${statusLabels[status]} แล้ว`);
    } catch (error: any) {
      onNotify(error?.message || "เปลี่ยนสถานะไม่สำเร็จ: ต้องตรวจหลักฐานที่จำเป็นก่อน");
    } finally {
      setSaving(false);
    }
  };

  const allowedNext: Partial<Record<MissionStatus, MissionStatus[]>> = {
    intake_pending: ["terms_verified"],
    terms_verified: ["eligible"],
    eligible: ["in_progress"],
    in_progress: ["submitted"],
    submitted: ["accepted", "rejected"],
    accepted: ["closed"],
    rejected: ["closed"],
  };

  return (
    <div className="space-y-5 pb-16">
      <header className="rounded-2xl border border-zinc-800 bg-[#11121A] p-6">
        <div className="mb-2 flex items-center gap-2 text-xs font-mono text-cyan-400">
          <ClipboardList className="h-4 w-4" /> AFFILIATE MISSION CONTROL
        </div>
        <h1 className="text-2xl font-black text-white">จัดการภารกิจ Affiliate</h1>
        <p className="mt-1 text-sm text-zinc-400">ติดตามสถานะและหลักฐานของ Shopee Mission โดยไม่สร้างตัวเลขคลิก ยอดขาย หรือค่าคอมมิชชันจำลอง</p>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.2fr)]">
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-[#11121A] p-5">
          <h2 className="font-bold text-white">สร้าง Mission Intake</h2>
          <label className="block text-xs text-zinc-400">ชื่อ Mission
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-zinc-400">Campaign Key
            <input value={campaignKey} onChange={(e) => setCampaignKey(e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-zinc-400">Platform
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white">
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
            </select>
          </label>
          <button disabled={saving} onClick={createMission} className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-black disabled:opacity-50">
            <Plus className="h-4 w-4" /> สร้าง Mission
          </button>
          <p className="text-[11px] leading-5 text-amber-300">ข้อมูลวันเริ่ม/สิ้นสุด เขตเวลา เงื่อนไข และสิทธิ์ยังคงเป็น Unknown จนกว่าจะมีหลักฐานยืนยัน</p>
        </div>

        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#11121A] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-white">Mission List ({missions.length})</h2>
            <button onClick={() => void loadMissions()} disabled={loading} className="rounded-lg border border-zinc-700 p-2 text-zinc-300 disabled:opacity-50" aria-label="Refresh missions"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button>
          </div>
          {missions.length === 0 ? <p className="rounded-lg bg-zinc-900 p-5 text-sm text-zinc-500">ยังไม่มี Mission ในบัญชีนี้</p> : missions.map((mission) => (
            <button key={mission.id} onClick={async () => setSelected(await apiClient.v2.missions.get(mission.id))} className={`w-full rounded-xl border p-3 text-left ${selected?.mission.id === mission.id ? "border-cyan-400 bg-cyan-950/20" : "border-zinc-800 bg-zinc-900"}`}>
              <div className="flex items-center justify-between gap-3"><span className="font-semibold text-white">{mission.title}</span><span className="text-[10px] text-cyan-300">{statusLabels[mission.status]}</span></div>
              <p className="mt-1 text-[11px] text-zinc-500">{mission.campaign_key} · {mission.platform}</p>
            </button>
          ))}
        </div>
      </section>

      {selected && (
        <section className="space-y-4 rounded-2xl border border-zinc-800 bg-[#11121A] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-lg font-bold text-white">{selected.mission.title}</h2><p className="text-xs text-zinc-500">{selected.mission.id}</p></div>
            <span className="rounded-full border border-cyan-500/30 bg-cyan-950 px-3 py-1 text-xs text-cyan-300">{statusLabels[selected.mission.status]}</span>
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-lg bg-zinc-900 p-3"><p className="text-zinc-500">Eligibility</p><p className="mt-1 text-white">{selected.mission.eligibility_status}</p></div>
            <div className="rounded-lg bg-zinc-900 p-3"><p className="text-zinc-500">Campaign Start</p><p className="mt-1 text-white">{selected.mission.campaign_start_at || "ยังไม่ยืนยัน"}</p></div>
            <div className="rounded-lg bg-zinc-900 p-3"><p className="text-zinc-500">Campaign End</p><p className="mt-1 text-white">{selected.mission.campaign_end_at || "ยังไม่ยืนยัน"}</p></div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-zinc-800 p-4">
              <h3 className="flex items-center gap-2 font-semibold text-white"><FilePlus2 className="h-4 w-4 text-cyan-400" /> เพิ่มหลักฐาน (Metadata)</h3>
              <label className="block text-xs text-zinc-400">ประเภทหลักฐาน
                <select value={evidenceKind} onChange={(e) => setEvidenceKind(e.target.value as EvidenceKind)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white">{evidenceKinds.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</select>
              </label>
              <input value={evidenceLabel} onChange={(e) => setEvidenceLabel(e.target.value)} placeholder="ชื่อหลักฐาน / คำอธิบาย" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white" />
              <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="URL แหล่งที่มา (ถ้ามี)" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white" />
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="หมายเหตุ" rows={2} className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white" />
              <button disabled={saving} onClick={addEvidence} className="w-full rounded-lg border border-cyan-500/50 px-3 py-2 text-sm font-semibold text-cyan-300 disabled:opacity-50">บันทึก Metadata</button>
              <p className="text-[10px] text-amber-300">ระบบยังไม่อัปโหลดหรือจัดเก็บไฟล์จริง</p>
            </div>
            <div className="space-y-3 rounded-xl border border-zinc-800 p-4">
              <h3 className="flex items-center gap-2 font-semibold text-white"><ShieldCheck className="h-4 w-4 text-emerald-400" /> หลักฐานที่บันทึก ({selected.evidence.length})</h3>
              {selected.evidence.length === 0 ? <p className="text-xs text-zinc-500">ยังไม่มีหลักฐาน</p> : selected.evidence.map((item) => <div key={item.id} className="rounded-lg bg-zinc-900 p-3"><div className="text-xs font-semibold text-white">{item.label}</div><div className="mt-1 text-[10px] text-cyan-300">{evidenceKinds.find((kind) => kind.value === item.kind)?.label || item.kind}</div>{item.source_url && <a href={item.source_url} target="_blank" rel="noreferrer" className="mt-1 block break-all text-[10px] text-zinc-400 underline">{item.source_url}</a>}</div>)}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-4">
            {(allowedNext[selected.mission.status] || []).map((next) => <button key={next} disabled={saving} onClick={() => void transition(next)} className="rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-black disabled:opacity-50">เปลี่ยนเป็น: {statusLabels[next]}</button>)}
          </div>
        </section>
      )}
    </div>
  );
};
