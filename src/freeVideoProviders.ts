import { authenticatedFetch } from "./services/apiClient";

const BUTTON_ID = "voom-video-provider-launcher";
const PANEL_ID = "voom-video-provider-panel";
let activeVideoUrl: string | null = null;

function mountVideoProviderPanel() {
  if (document.getElementById(BUTTON_ID)) return;

  const button = document.createElement("button");
  button.id = BUTTON_ID;
  button.type = "button";
  button.textContent = "วิดีโอ AI · Providers";
  button.setAttribute("aria-label", "เปิดเครื่องมือสร้างวิดีโอจากข้อความ");
  Object.assign(button.style, {
    position: "fixed", right: "20px", bottom: "20px", zIndex: "10000",
    border: "1px solid #22d3ee", borderRadius: "999px", padding: "12px 18px",
    background: "#06b6d4", color: "#071018", font: "700 13px sans-serif", cursor: "pointer",
    boxShadow: "0 8px 28px #0008",
  });

  const panel = document.createElement("section");
  panel.id = PANEL_ID;
  panel.setAttribute("aria-label", "สร้างวิดีโอจากข้อความ");
  panel.hidden = true;
  Object.assign(panel.style, {
    position: "fixed", right: "20px", bottom: "76px", zIndex: "10000", width: "min(440px, calc(100vw - 32px)",
    maxHeight: "min(78vh, 760px)", overflowY: "auto", padding: "20px", borderRadius: "18px",
    border: "1px solid #3f3f46", background: "#141419", color: "#f4f4f5",
    boxShadow: "0 18px 60px #000b", font: "13px/1.5 sans-serif",
  });
  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px">
      <h2 style="margin:0;font-size:17px">สร้างวิดีโอจากข้อความ</h2>
      <button type="button" data-close aria-label="ปิด" style="background:transparent;color:#a1a1aa;border:0;font-size:22px;cursor:pointer">×</button>
    </div>
    <p style="color:#a1a1aa;margin:0 0 14px">เลือก provider และป้อน prompt เพื่อสร้างคลิป ทดลองใช้ Hugging Face ได้เมื่อบัญชีมีเครดิต/โควตา; เครดิตฟรีและรุ่นที่ใช้ได้ขึ้นกับบัญชีและผู้ให้บริการ</p>
    <label for="voom-provider" style="display:block;margin:10px 0 5px">Provider</label>
    <select id="voom-provider" style="box-sizing:border-box;width:100%;padding:10px;border-radius:9px;background:#09090b;color:#f4f4f5;border:1px solid #3f3f46">
      <option value="huggingface">Hugging Face Inference (เครดิต/โควตาตามบัญชี)</option>
      <option value="gemini">Gemini provider ที่ระบบตั้งค่าไว้</option>
    </select>
    <div id="voom-hf-options">
      <label for="voom-hf-model" style="display:block;margin:10px 0 5px">Model ID (ต้องรองรับงาน text-to-video)</label>
      <input id="voom-hf-model" value="damo-vilab/text-to-video-ms-1.7b" autocomplete="off" style="box-sizing:border-box;width:100%;padding:10px;border-radius:9px;background:#09090b;color:#f4f4f5;border:1px solid #3f3f46" />
      <label for="voom-hf-token" style="display:block;margin:10px 0 5px">Hugging Face access token</label>
      <input id="voom-hf-token" type="password" autocomplete="off" placeholder="hf_… (ใช้ token ที่มีสิทธิ์ Inference เท่านั้น)" style="box-sizing:border-box;width:100%;padding:10px;border-radius:9px;background:#09090b;color:#f4f4f5;border:1px solid #3f3f46" />
      <p style="color:#71717a;font-size:11px;margin:5px 0">ส่ง token จากเบราว์เซอร์ไปยัง Hugging Face โดยตรง ใช้ token แบบจำกัดสิทธิ์ และอย่าแชร์เครื่อง/หน้าเว็บระหว่างใช้ token นี้ ระบบไม่บันทึก token ลง storage</p>
    </div>
    <label for="voom-video-prompt" style="display:block;margin:10px 0 5px">Prompt</label>
    <textarea id="voom-video-prompt" rows="4" maxlength="2000" placeholder="เช่น วิดีโอแนวตั้งสินค้าแก้วเก็บความเย็นบนโต๊ะคาเฟ่ กล้องค่อยๆ เคลื่อนเข้า แสงเช้าอบอุ่น" style="box-sizing:border-box;width:100%;resize:vertical;padding:10px;border-radius:9px;background:#09090b;color:#f4f4f5;border:1px solid #3f3f46"></textarea>
    <label for="voom-video-ratio" style="display:block;margin:10px 0 5px">อัตราส่วนภาพ</label>
    <select id="voom-video-ratio" style="box-sizing:border-box;width:100%;padding:10px;border-radius:9px;background:#09090b;color:#f4f4f5;border:1px solid #3f3f46">
      <option value="9:16">9:16 แนวตั้ง</option><option value="16:9">16:9 แนวนอน</option>
    </select>
    <button type="button" data-generate style="width:100%;margin-top:14px;padding:12px;border:0;border-radius:10px;background:#06b6d4;color:#071018;font-weight:700;cursor:pointer">สร้างวิดีโอ</button>
    <p data-status role="status" aria-live="polite" style="color:#a1a1aa;min-height:20px;margin:10px 0"></p>
    <div data-result></div>`;

  button.addEventListener("click", () => { panel.hidden = !panel.hidden; });
  panel.querySelector("[data-close]")?.addEventListener("click", () => { panel.hidden = true; });
  const providerSelect = panel.querySelector<HTMLSelectElement>("#voom-provider")!;
  const hfOptions = panel.querySelector<HTMLElement>("#voom-hf-options")!;
  providerSelect.addEventListener("change", () => { hfOptions.hidden = providerSelect.value !== "huggingface"; });
  panel.querySelector<HTMLButtonElement>("[data-generate]")?.addEventListener("click", () => { void generateVideo(panel); });
  document.body.append(button, panel);
}

async function generateVideo(panel: HTMLElement) {
  const provider = panel.querySelector<HTMLSelectElement>("#voom-provider")!.value;
  const prompt = panel.querySelector<HTMLTextAreaElement>("#voom-video-prompt")!.value.trim();
  const ratio = panel.querySelector<HTMLSelectElement>("#voom-video-ratio")!.value;
  const status = panel.querySelector<HTMLElement>("[data-status]")!;
  const result = panel.querySelector<HTMLElement>("[data-result]")!;
  const submit = panel.querySelector<HTMLButtonElement>("[data-generate]")!;
  if (!prompt) { status.textContent = "กรุณาพิมพ์ prompt ก่อนสร้างวิดีโอ"; return; }
  if (prompt.length > 2000) { status.textContent = "Prompt ยาวเกิน 2,000 ตัวอักษร"; return; }

  let token = "";
  let model = "";
  if (provider === "huggingface") {
    token = panel.querySelector<HTMLInputElement>("#voom-hf-token")!.value.trim();
    model = panel.querySelector<HTMLInputElement>("#voom-hf-model")!.value.trim();
    if (!token) { status.textContent = "กรุณาใส่ Hugging Face token ที่มีสิทธิ์ Inference"; return; }
    if (!/^[\w.-]+\/[\w.-]+$/.test(model)) { status.textContent = "Model ID ต้องอยู่ในรูปแบบ owner/model"; return; }
  }

  submit.disabled = true;
  submit.textContent = "กำลังส่งคำขอ…";
  status.textContent = provider === "huggingface" ? "กำลังส่งไปยัง Hugging Face Inference; การสร้างอาจใช้เวลาหลายนาที…" : "กำลังเรียก Gemini…";
  result.replaceChildren();
  if (activeVideoUrl) { URL.revokeObjectURL(activeVideoUrl); activeVideoUrl = null; }

  try {
    let videoBlob: Blob;
    if (provider === "huggingface") {
      const endpoint = `https://router.huggingface.co/hf-inference/models/${model.split("/").map(encodeURIComponent).join("/")}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "video/mp4, application/octet-stream, application/json" },
        body: JSON.stringify({ inputs: prompt, parameters: { num_frames: 16 } }),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Hugging Face ตอบกลับ HTTP ${response.status}${detail ? `: ${detail.slice(0, 240)}` : ""}`);
      }
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await response.json();
        throw new Error(data.error || "Provider ยังไม่คืนไฟล์วิดีโอ ตรวจสอบ model, token, โควตา หรือ provider availability");
      }
      videoBlob = await response.blob();
      if (!videoBlob.size) throw new Error("Provider ส่งไฟล์วิดีโอว่างกลับมา");
    } else {
      const response = await authenticatedFetch("/api/ai/generate-video", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, aspect_ratio: ratio }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Gemini ตอบกลับ HTTP ${response.status}`);
      if (!data.video_url) throw new Error("Gemini ไม่ได้ส่ง URL วิดีโอกลับมา");
      if (String(data.model || "").toLowerCase().includes("fallback") || String(data.model || "").toLowerCase().includes("preview mode")) {
        throw new Error("Gemini ส่งวิดีโอตัวอย่างกลับมา ไม่ใช่วิดีโอที่สร้างจาก prompt นี้ กรุณาตรวจ GEMINI_API_KEY/สิทธิ์โมเดล");
      }
      if (data.video_url.startsWith("data:")) {
        const responseBlob = await fetch(data.video_url).then((r) => r.blob());
        videoBlob = responseBlob;
      } else {
        const remote = await fetch(data.video_url);
        if (!remote.ok) throw new Error("ดาวน์โหลดวิดีโอจาก Gemini ไม่สำเร็จ");
        videoBlob = await remote.blob();
      }
    }

    activeVideoUrl = URL.createObjectURL(videoBlob);
    const video = document.createElement("video");
    video.src = activeVideoUrl;
    video.controls = true;
    video.playsInline = true;
    video.style.cssText = `display:block;width:100%;max-height:420px;object-fit:contain;background:#000;border-radius:10px;margin-top:8px;${ratio === "9:16" ? "aspect-ratio:9/16" : "aspect-ratio:16/9"}`;
    const download = document.createElement("a");
    download.href = activeVideoUrl;
    download.download = `voom-video-${Date.now()}.mp4`;
    download.textContent = "ดาวน์โหลดวิดีโอ";
    download.style.cssText = "display:inline-block;margin-top:10px;color:#67e8f9;font-weight:700";
    result.append(video, download);
    status.textContent = `สร้างวิดีโอสำเร็จ (${provider === "huggingface" ? model : "Gemini"})`;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "สร้างวิดีโอไม่สำเร็จ";
  } finally {
    if (provider === "huggingface") panel.querySelector<HTMLInputElement>("#voom-hf-token")!.value = "";
    submit.disabled = false;
    submit.textContent = "สร้างวิดีโอ";
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountVideoProviderPanel, { once: true });
} else {
  mountVideoProviderPanel();
}
