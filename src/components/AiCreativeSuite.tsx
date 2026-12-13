import { authenticatedFetch } from "../services/apiClient";
import React, { useState, useRef } from "react";
import {
  Video,
  Film,
  Mic,
  Square,
  MessageSquare,
  Send,
  Loader2,
  Upload,
  Sparkles,
  Download,
  Wand2,
  Globe,
  ExternalLink,
  Music,
  Radio,
  Volume2,
} from "lucide-react";

interface AiCreativeSuiteProps {
  onNotify: (msg: string) => void;
}

interface ChatMessage {
  role: "user" | "model";
  text: string;
  modelUsed?: string;
}

interface GeneratedImageItem {
  id: string;
  url: string;
  prompt: string;
  model: string;
  aspectRatio: string;
}

interface SearchSourceLink {
  uri: string;
  title: string;
}

const QUICK_IMAGE_PROMPTS = [
  "หม้อทองเหลืองแท้ตีมือวางบนเคาน์เตอร์หินอ่อน แสงธรรมชาติอบอุ่น ระดับโฆษณา 8k",
  "ขวดเซรั่มวิตามินซีใสวางบนผิวน้ำกระเซ็น แสงสตูดิโอพรีเมียม",
  "เก้าอี้สุขภาพ Ergonomic สีดำในห้องทำงานโมเดิร์น มินิมอล",
  "แก้วเก็บความเย็นสแตนเลสมีหยดน้ำเกาะ วางบนโต๊ะไม้คาเฟ่",
];

const QUICK_SEARCH_QUERIES = [
  "เทรนด์สินค้าขายดี TikTok Shop ไทย เดือนนี้ หมวดของใช้ในบ้านและบิวตี้",
  "เปรียบเทียบค่าคอมมิชชั่น Shopee Affiliate กับ TikTok Shop ล่าสุด",
  "เวลาโพสต์คลิป Reels และ TikTok ที่คนไทยดูเยอะที่สุด",
];

const QUICK_MUSIC_PROMPTS = [
  "Upbeat modern Thai pop commercial background music, acoustic guitar & bright synth, 120 BPM",
  "Luxury skincare product showcase ambient lo-fi chill beat with warm Rhodes piano",
  "High-energy flash sale TikTok countdown electro-funk beat, punchy bass",
];

export const AiCreativeSuite: React.FC<AiCreativeSuiteProps> = ({ onNotify }) => {
  // 1. Free AI Image Generator & Editor State (gemini-nano-banana-2.1, gemini-nano-banana-1.5, Free Flux)
  const [imagePrompt, setImagePrompt] = useState(
    "หม้อทองเหลืองแท้ตีมือวางบนเคาน์เตอร์หินอ่อน แสงธรรมชาติอบอุ่น ระดับโฆษณา 8k"
  );
  const [imageEngine, setImageEngine] = useState<
    "free" | "gemini-nano-banana-1.5" | "gemini-nano-banana-2.1"
  >("free");
  const [imageAspectRatio, setImageAspectRatio] = useState<"1:1" | "9:16" | "16:9">(
    "1:1"
  );
  const [imageStyle, setImageStyle] = useState("Photorealistic Commercial Studio");
  const [editImageBase64, setEditImageBase64] = useState<string | null>(null);
  const [editImageMime, setEditImageMime] = useState<string>("image/png");
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string>(
    "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg"
  );
  const [lastImageModel, setLastImageModel] = useState<string>(
    "voom-free-flux-ai (สร้างรูปฟรีไม่จำกัด)"
  );
  const [imageGallery, setImageGallery] = useState<GeneratedImageItem[]>([]);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

  // 2. Video Generation & Animate Photo State (gemini-omni-1.1-flash via Interactions API)
  const [videoPrompt, setVideoPrompt] = useState(
    "A cinematic close-up of a Thai creator holding a gleaming handcrafted golden brass cooking pot in a bright modern kitchen, warm steam rising."
  );
  const [videoAspectRatio, setVideoAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [animateImageBase64, setAnimateImageBase64] = useState<string | null>(null);
  const [animateImageMime, setAnimateImageMime] = useState<string>("image/png");
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);

  // 3. Microphone Audio Transcription State (gemini-3.5-transcribe)
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribedText, setTranscribedText] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // 4. Google Search Grounding State (gemini-3.8-flash + googleSearch tool)
  const [searchQuery, setSearchQuery] = useState(
    "เทรนด์สินค้าขายดี TikTok Shop ไทย เดือนนี้ หมวดของใช้ในบ้านและบิวตี้"
  );
  const [searchAnswer, setSearchAnswer] = useState<string>("");
  const [searchSources, setSearchSources] = useState<SearchSourceLink[]>([]);
  const [isSearchingWeb, setIsSearchingWeb] = useState(false);

  // 5. Real-Time Live Voice Conversation State (gemini-3.8-live via Live API)
  const [liveVoiceName, setLiveVoiceName] = useState<
    "Zephyr" | "Puck" | "Kore" | "Fenrir" | "Aoede"
  >("Zephyr");
  const [liveVoiceInput, setLiveVoiceInput] = useState(
    "ช่วยพูดเปิดคลิปปักตะกร้าหม้อทองเหลืองแท้ให้น่าตื่นเต้นภายใน 5 วินาทีหน่อยครับ"
  );
  const [liveVoiceTranscript, setLiveVoiceTranscript] = useState<string>(
    "พร้อมสนทนาด้วยเสียงเรียลไทม์ผ่านโมเดล gemini-3.8-live (เลือกโทนเสียงด้านบนแล้วกดเริ่มพูดหรือส่งข้อความได้เลย)"
  );
  const [liveVoiceAudioUrl, setLiveVoiceAudioUrl] = useState<string | null>(null);
  const [isLiveVoiceLoading, setIsLiveVoiceLoading] = useState(false);

  // 6. AI Commercial Music Studio State (lyria-3-clip-preview & lyria-3-pro-preview)
  const [musicPrompt, setMusicPrompt] = useState(
    "Upbeat modern Thai pop commercial background music, acoustic guitar & bright synth, 120 BPM"
  );
  const [musicModel, setMusicModel] = useState<
    "lyria-3-clip-preview" | "lyria-3-pro-preview"
  >("lyria-3-clip-preview");
  const [generatedMusicUrl, setGeneratedMusicUrl] = useState<string | null>(null);
  const [generatedMusicLyrics, setGeneratedMusicLyrics] = useState<string>("");
  const [isGeneratingMusic, setIsGeneratingMusic] = useState(false);

  // 7. Multi-Turn Gemini Chatbot State (gemini-4-argon, gemini-3.8-flash, gemini-3.1-flash-lite)
  const [chatModel, setChatModel] = useState<
    "gemini-4-argon" | "gemini-3.8-flash" | "gemini-3.1-flash-lite"
  >("gemini-3.8-flash");
  const [chatRolePersona, setChatRolePersona] = useState(
    "คุณคือ AI Affiliate Director ของ voom ผู้เชี่ยวชาญการปั้นช่องปักตะกร้า TikTok Shop, Shopee และ Lazada ช่วยคิด Hook 3 วินาทีแรก บทพากย์ปิดการขาย และวิเคราะห์จุดเด่นสินค้า"
  );
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "model",
      text: "สวัสดีครับ! ผมคือ AI Affiliate Director ประจำสตูดิโอ voom คุณสามารถสร้างรูปสินค้า AI ฟรีไม่จำกัด ค้นหาเทรนด์ด้วย Google Search คุยเสียงสดด้วย Gemini Live หรือแต่งเพลงประกอบด้วย Lyria 3 ได้ครบในหน้านี้เลยครับ",
      modelUsed: "gemini-3.8-flash",
    },
  ]);

  // File reader helper for Image-to-Video & Image Editing
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "video" | "image"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      if (target === "video") {
        setAnimateImageBase64(result);
        setAnimateImageMime(file.type || "image/png");
        onNotify(`อัปโหลดภาพต้นฉบับ "${file.name}" สำหรับแอนิเมตเป็นวิดีโอแล้ว`);
      } else {
        setEditImageBase64(result);
        setEditImageMime(file.type || "image/png");
        onNotify(`อัปโหลดภาพ "${file.name}" สำหรับแก้ไขด้วย AI แล้ว`);
      }
    };
    reader.readAsDataURL(file);
  };

  // Trigger Free AI Image Generation / Editing
  const handleGenerateOrEditImage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!imagePrompt.trim()) {
      onNotify("กรุณาใส่คำบรรยายรูปภาพที่ต้องการสร้าง");
      return;
    }

    setIsGeneratingImage(true);
    try {
      const res = await authenticatedFetch("/api/ai/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: imagePrompt,
          aspect_ratio: imageAspectRatio,
          style_preset: imageStyle,
          engine: imageEngine,
          image_base64: editImageBase64 || undefined,
          image_mime_type: editImageMime,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fallback_image_url) {
          setGeneratedImageUrl(data.fallback_image_url);
        }
        onNotify(data.error || "ไม่สามารถสร้างภาพได้");
        return;
      }
      setGeneratedImageUrl(data.image_url);
      setLastImageModel(data.model || "voom-free-ai");
      setImageGallery((prev) =>
        [
          {
            id: `img_${Date.now()}`,
            url: data.image_url,
            prompt: imagePrompt,
            model: data.model || "voom-free-ai",
            aspectRatio: imageAspectRatio,
          },
          ...prev,
        ].slice(0, 8)
      );
      onNotify(`สร้างรูปภาพฟรีสำเร็จด้วย ${data.model}!`);
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleUseImageForVideo = (imgUrl: string) => {
    if (imgUrl.startsWith("data:")) {
      setAnimateImageBase64(imgUrl);
      const mimeMatch = imgUrl.match(/^data:([^;]+);base64,/);
      setAnimateImageMime(mimeMatch?.[1] || "image/jpeg");
      onNotify("ส่งรูปภาพไปยังโหมดแอนิเมตภาพนิ่งเป็นวิดีโอ (Image-to-Video) เรียบร้อย!");
    } else {
      onNotify("สามารถกดสร้างรูปใหม่เพื่อส่งเข้าโหมดแอนิเมตวิดีโอได้ทันที");
    }
  };

  // Trigger Text-to-Video or Image-to-Video via gemini-omni-1.1-flash
  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGeneratingVideo(true);
    try {
      const res = await authenticatedFetch("/api/ai/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: videoPrompt,
          aspect_ratio: videoAspectRatio,
          image_base64: animateImageBase64 || undefined,
          image_mime_type: animateImageMime,
        }),
      });
      const data = await res.json();
      if (!res.ok || typeof data.video_url !== "string" || !data.video_url.trim()) {
        setGeneratedVideoUrl(null);
        onNotify(data.message || data.error || "ไม่สามารถสร้างวิดีโอได้: ยังไม่มีไฟล์วิดีโอจาก AI");
        return;
      }
      setGeneratedVideoUrl(data.video_url);
      onNotify(`ได้รับไฟล์วิดีโอจาก ${data.model || "AI provider"} แล้ว`);
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  // Microphone Recording & Audio Transcription via gemini-3.5-transcribe
  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        await sendAudioForTranscription(audioBlob, recorder.mimeType || "audio/webm");
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      onNotify("กำลังบันทึกเสียงจากไมโครโฟน... พูดบทพากย์หรือคำสั่งของคุณได้เลย");
    } catch (err: any) {
      onNotify(`ไม่สามารถเข้าถึงไมโครโฟนได้: ${err.message}`);
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const sendAudioForTranscription = async (blob: Blob, mimeType: string) => {
    setIsTranscribing(true);
    try {
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ""));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const res = await authenticatedFetch("/api/ai/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio_base64: base64Audio,
          mime_type: mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Transcription failed");
      }
      setTranscribedText(data.transcript);
      onNotify("ถอดเสียงพูดเป็นข้อความด้วย gemini-3.5-transcribe สำเร็จ!");
    } catch (err: any) {
      onNotify(`ถอดเสียงไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsTranscribing(false);
    }
  };

  // Trigger Google Search Grounding (gemini-3.8-flash + googleSearch)
  const handleSearchGrounding = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearchingWeb(true);
    try {
      const res = await authenticatedFetch("/api/ai/search-grounding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถค้นหาข้อมูลได้");
      }
      setSearchAnswer(data.answer || "");
      setSearchSources(Array.isArray(data.sources) ? data.sources : []);
      onNotify("ค้นหาข้อมูลจริงจาก Google Search Grounding (gemini-3.8-flash) สำเร็จ!");
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาดในการค้นหา: ${err.message}`);
    } finally {
      setIsSearchingWeb(false);
    }
  };

  // Trigger Real-Time Live Voice Session (gemini-3.8-live)
  const handleSendLiveVoice = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!liveVoiceInput.trim()) return;
    setIsLiveVoiceLoading(true);
    try {
      const res = await authenticatedFetch("/api/ai/live-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: liveVoiceInput,
          voice_name: liveVoiceName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Live API connection failed");
      }
      setLiveVoiceTranscript(data.transcript || "");
      setLiveVoiceAudioUrl(data.audio_url || null);
      onNotify(`สนทนาเสียงสดด้วย ${data.model} (เสียง ${data.voice_name}) สำเร็จ!`);
    } catch (err: any) {
      onNotify(`Live Voice ขัดข้อง: ${err.message}`);
    } finally {
      setIsLiveVoiceLoading(false);
    }
  };

  // Trigger AI Music Generation (lyria-3-clip-preview / lyria-3-pro-preview)
  const handleGenerateMusic = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!musicPrompt.trim()) return;
    setIsGeneratingMusic(true);
    try {
      const res = await authenticatedFetch("/api/ai/generate-music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: musicPrompt,
          model: musicModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Music generation failed");
      }
      setGeneratedMusicUrl(data.audio_url || null);
      setGeneratedMusicLyrics(data.lyrics_or_structure || "");
      onNotify(`แต่งเพลงประกอบคลิปด้วย ${data.model} สำเร็จ!`);
    } catch (err: any) {
      onNotify(`ไม่สามารถสร้างเพลงได้: ${err.message}`);
    } finally {
      setIsGeneratingMusic(false);
    }
  };

  // Multi-turn Chat Submission
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const nextMessages: ChatMessage[] = [
      ...chatMessages,
      { role: "user", text: chatInput.trim() },
    ];
    setChatMessages(nextMessages);
    setChatInput("");
    setIsChatLoading(true);

    try {
      const res = await authenticatedFetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: chatModel,
          role_persona: chatRolePersona,
          messages: nextMessages,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Chat request failed");
      }
      setChatMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: data.reply,
          modelUsed: data.model,
        },
      ]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: `[แจ้งเตือนระบบ]: ${err.message}`,
          modelUsed: chatModel,
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Free Unlimited AI Image Generator & Editor Studio */}
      <section className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4] uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>VOOM FREE AI IMAGE STUDIO · สร้างและแก้ไขรูปฟรีไม่จำกัด</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              AI สร้างรูปสินค้า & แต่งภาพปกคลิปปักตะกร้าฟรี
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              รองรับทั้งโหมดสร้างรูปฟรีไม่จำกัด (Free Flux AI), โมเดลฟรีมาตรฐาน{" "}
              <code className="text-[#06B6D4]">gemini-nano-banana-1.5</code> และโหมดสร้าง/แก้ไขภาพ{" "}
              <code className="text-sky-400">gemini-nano-banana-2.1</code>
            </p>
          </div>

          {/* Engine Selector */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#0E0E11] p-1 rounded-xl border border-zinc-800">
            {(
              [
                { id: "free", label: "สร้างรูปฟรีไม่จำกัด (Free AI)" },
                { id: "gemini-nano-banana-1.5", label: "Nano Banana 1.5 (ฟรี)" },
                { id: "gemini-nano-banana-2.1", label: "Nano Banana 2.1 (สร้าง/แต่งรูป)" },
              ] as const
            ).map((eng) => (
              <button
                key={eng.id}
                type="button"
                onClick={() => setImageEngine(eng.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  imageEngine === eng.id
                    ? "bg-[#06B6D4] text-[#0E0E11]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {eng.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form Controls (7 cols) */}
          <form
            onSubmit={handleGenerateOrEditImage}
            className="lg:col-span-7 space-y-4"
          >
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                คำสั่งสร้างหรือแก้ไขรูปภาพ (พิมพ์ภาษาไทยหรืออังกฤษได้ทันที) *
              </label>
              <textarea
                rows={3}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="เช่น ขวดน้ำหอมหรูวางบนหินอ่อนสีดำ มีแสงไฟสตูดิโอสีทองส่องด้านหลัง..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-sm text-white focus:outline-none focus:border-[#06B6D4]"
              />
            </div>

            {/* Quick Prompt Chips */}
            <div>
              <span className="block text-[11px] text-zinc-500 mb-1.5">
                ตัวอย่างคำสั่งยอดฮิต (คลิกเพื่อลองสร้างรูปฟรี):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_IMAGE_PROMPTS.map((q, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setImagePrompt(q)}
                    className="px-2.5 py-1 rounded-lg bg-[#0E0E11] hover:bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300 transition-colors cursor-pointer text-left"
                  >
                    {q.slice(0, 42)}...
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Aspect Ratio */}
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  สัดส่วนภาพ (Aspect Ratio)
                </label>
                <div className="flex items-center gap-1.5 bg-[#0E0E11] p-1 rounded-xl border border-zinc-800">
                  {(
                    [
                      { id: "1:1", label: "1:1 สินค้า" },
                      { id: "9:16", label: "9:16 ปก TikTok" },
                      { id: "16:9", label: "16:9 แนวนอน" },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setImageAspectRatio(r.id)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold cursor-pointer ${
                        imageAspectRatio === r.id
                          ? "bg-zinc-800 text-[#06B6D4]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Style Preset */}
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  สไตล์ภาพสินค้า (Style Preset)
                </label>
                <select
                  value={imageStyle}
                  onChange={(e) => setImageStyle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
                >
                  <option value="Photorealistic Commercial Studio">
                    ภาพถ่ายสตูดิโอสมจริง (Commercial Studio)
                  </option>
                  <option value="TikTok Affiliate Viral Thumbnail">
                    ปกคลิปปักตะกร้าสีสันสดใส (TikTok Cover)
                  </option>
                  <option value="Luxury 3D Product Render">
                    เรนเดอร์ 3D พรีเมียม (3D Product Render)
                  </option>
                  <option value="Minimalist Natural Daylight">
                    มินิมอลแสงธรรมชาติ (Minimalist)
                  </option>
                </select>
              </div>
            </div>

            {editImageBase64 && (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs">
                <div className="flex items-center gap-2.5">
                  <img
                    src={editImageBase64}
                    alt="Edit source"
                    className="w-10 h-10 rounded-lg object-cover"
                  />
                  <span className="text-[#06B6D4]">
                    อัปโหลดภาพต้นฉบับแล้ว — พร้อมแก้ไขภาพด้วย gemini-nano-banana-2.1
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditImageBase64(null)}
                  className="text-zinc-400 hover:text-rose-400 text-xs cursor-pointer"
                >
                  ล้างภาพต้นฉบับ
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isGeneratingImage}
                className="flex-1 py-3 px-5 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {isGeneratingImage ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังวาดรูปด้วย AI...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>
                      {editImageBase64
                        ? "แก้ไขรูปภาพด้วย AI (Nano Banana 2.1)"
                        : "สร้างรูปภาพ AI ฟรีทันที"}
                    </span>
                  </>
                )}
              </button>

              <label className="px-4 py-3 rounded-xl bg-[#0E0E11] hover:bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 shrink-0 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>{editImageBase64 ? "เปลี่ยนรูปต้นฉบับ" : "อัปโหลดรูปเพื่อแก้ไข"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, "image")}
                  className="hidden"
                />
              </label>
            </div>
          </form>

          {/* Right Image Preview & Download / Send to Video (5 cols) */}
          <div className="lg:col-span-5 flex flex-col items-center bg-[#0E0E11] border border-zinc-800 rounded-2xl p-4">
            <div
              className={`w-full max-w-[280px] rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 relative ${
                imageAspectRatio === "9:16"
                  ? "aspect-[9/16] max-w-[210px]"
                  : imageAspectRatio === "16:9"
                  ? "aspect-video max-w-full"
                  : "aspect-square"
              }`}
            >
              <img
                src={generatedImageUrl}
                alt="AI generated product"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="w-full mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono-tabular text-[#06B6D4] truncate">
                Engine: {lastImageModel}
              </span>

              <div className="flex items-center gap-2">
                <a
                  href={generatedImageUrl}
                  download={`voom-ai-${Date.now()}.png`}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>ดาวน์โหลด</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleUseImageForVideo(generatedImageUrl)}
                  className="px-3 py-1.5 rounded-lg bg-[#06B6D4]/20 hover:bg-[#06B6D4]/30 border border-[#06B6D4]/40 text-[#06B6D4] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>ทำคลิปเคลื่อนไหว</span>
                </button>
              </div>
            </div>

            {/* Recent Free Generated Images Strip */}
            {imageGallery.length > 0 && (
              <div className="w-full mt-4 pt-3 border-t border-zinc-800/80">
                <p className="text-[11px] text-zinc-400 mb-2">
                  รูปภาพที่สร้างล่าสุด ({imageGallery.length}):
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {imageGallery.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setGeneratedImageUrl(item.url);
                        setLastImageModel(item.model);
                      }}
                      className="aspect-square rounded-lg overflow-hidden border border-zinc-800 hover:border-[#06B6D4] transition-colors cursor-pointer"
                    >
                      <img
                        src={item.url}
                        alt={item.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Row 2: Text-to-Video & Image-to-Video (gemini-omni-1.1-flash) + AI Music Studio (lyria-3-clip-preview / lyria-3-pro-preview) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Gemini Omni 1.1 Flash Video Generator & Photo Animator (6 cols) */}
        <section className="lg:col-span-6 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Film className="w-4 h-4 text-[#06B6D4]" />
                <span>สร้างวิดีโอจากข้อความ & แอนิเมตภาพนิ่ง (gemini-omni-1.1-flash)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                รองรับทั้งการสร้างวิดีโอจาก Prompt และการนำรูปที่สร้างด้านบนมาแอนิเมตเป็นวิดีโอ (9:16 หรือ 16:9)
              </p>
            </div>
          </div>

          <form onSubmit={handleGenerateVideo} className="space-y-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                คำสั่งสร้างวิดีโอ (Video Motion Prompt)
              </label>
              <textarea
                rows={2}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Aspect Ratio Selector: 9:16 Portrait or 16:9 Landscape */}
              <div className="flex items-center gap-1.5 bg-[#0E0E11] border border-zinc-800 rounded-xl p-1">
                {(["9:16", "16:9"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setVideoAspectRatio(ratio)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono-tabular cursor-pointer ${
                      videoAspectRatio === ratio
                        ? "bg-[#06B6D4] text-[#0E0E11] font-bold"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {ratio === "9:16" ? "9:16 (แนวตั้ง TikTok)" : "16:9 (แนวนอน)"}
                  </button>
                ))}
              </div>

              {/* Optional Image Upload for Image-to-Video */}
              <label className="px-3 py-1.5 rounded-xl bg-[#0E0E11] hover:bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>
                  {animateImageBase64
                    ? "เปลี่ยนภาพต้นฉบับ"
                    : "อัปโหลดภาพเพื่อ Animate"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, "video")}
                  className="hidden"
                />
              </label>
            </div>

            {animateImageBase64 && (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs">
                <div className="flex items-center gap-2.5">
                  <img
                    src={animateImageBase64}
                    alt="Starting frame"
                    className="w-10 h-10 rounded-lg object-cover"
                  />
                  <span className="text-[#06B6D4]">
                    โหมด Animate Image into Video พร้อมทำงาน
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAnimateImageBase64(null)}
                  className="text-zinc-400 hover:text-rose-400 text-xs cursor-pointer"
                >
                  ล้างรูปภาพ
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isGeneratingVideo}
              className="w-full py-2.5 px-4 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-xs font-bold text-[#0E0E11] flex items-center justify-center gap-2 cursor-pointer"
            >
              {isGeneratingVideo ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังสร้างวิดีโอด้วย gemini-omni-1.1-flash...</span>
                </>
              ) : (
                <>
                  <Video className="w-4 h-4" />
                  <span>
                    {animateImageBase64
                      ? `แอนิเมตภาพนิ่งเป็นวิดีโอ (${videoAspectRatio})`
                      : `สร้างวิดีโอจากข้อความ (${videoAspectRatio})`}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Video Output Player */}
          <div className="pt-2 flex justify-center">
            <div
              className={`rounded-xl overflow-hidden bg-[#0E0E11] border border-zinc-800 ${
                videoAspectRatio === "9:16"
                  ? "w-[180px] aspect-[9/16]"
                  : "w-full aspect-video"
              }`}
            >
              {generatedVideoUrl ? (
                <video
                  key={generatedVideoUrl}
                  src={generatedVideoUrl}
                  controls
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-zinc-500">
                  ยังไม่มีวิดีโอที่สร้างสำเร็จจาก AI
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: AI Commercial Music Studio (lyria-3-clip-preview & lyria-3-pro-preview) (6 cols) */}
        <section className="lg:col-span-6 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Music className="w-4 h-4 text-[#06B6D4]" />
                <span>สร้างเพลงประกอบคลิปโฆษณา (Google Lyria 3)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                แต่งเพลง BGM ถูกลิขสิทธิ์สำหรับคลิปปักตะกร้าด้วย{" "}
                <code className="text-[#06B6D4]">lyria-3-clip-preview</code> (30s) หรือ{" "}
                <code className="text-sky-400">lyria-3-pro-preview</code> (Full Track)
              </p>
            </div>

            <div className="flex items-center gap-1 bg-[#0E0E11] p-1 rounded-xl border border-zinc-800">
              {(
                [
                  { id: "lyria-3-clip-preview", label: "30s Clip" },
                  { id: "lyria-3-pro-preview", label: "Full Track (Pro)" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMusicModel(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular cursor-pointer ${
                    musicModel === m.id
                      ? "bg-[#06B6D4] text-[#0E0E11] font-bold"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleGenerateMusic} className="space-y-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                สไตล์ดนตรี / จังหวะ BPM / เครื่องดนตรีที่ต้องการ
              </label>
              <textarea
                rows={2}
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value)}
                placeholder="เช่น Upbeat Thai pop commercial beat, bright synth, 120 BPM..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_MUSIC_PROMPTS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setMusicPrompt(p)}
                  className="px-2.5 py-1 rounded-lg bg-[#0E0E11] hover:bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300 cursor-pointer text-left"
                >
                  {p.slice(0, 44)}...
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={isGeneratingMusic}
              className="w-full py-2.5 px-4 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-xs font-bold text-[#0E0E11] flex items-center justify-center gap-2 cursor-pointer"
            >
              {isGeneratingMusic ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังแต่งเพลงด้วย {musicModel}...</span>
                </>
              ) : (
                <>
                  <Music className="w-4 h-4" />
                  <span>สร้างเพลงประกอบด้วย {musicModel}</span>
                </>
              )}
            </button>
          </form>

          {generatedMusicUrl && (
            <div className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#06B6D4] flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" />
                  <span>พร้อมเล่นเพลงประกอบ ({musicModel})</span>
                </span>
                <a
                  href={generatedMusicUrl}
                  download={`voom-lyria3-${Date.now()}.wav`}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white inline-flex items-center gap-1 text-xs"
                >
                  <Download className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>ดาวน์โหลดไฟล์เสียง</span>
                </a>
              </div>
              <audio
                key={generatedMusicUrl}
                src={generatedMusicUrl}
                controls
                className="w-full h-10"
              />
              {generatedMusicLyrics && (
                <pre className="text-[11px] text-zinc-400 whitespace-pre-wrap font-mono-tabular bg-zinc-950/80 p-2.5 rounded-lg border border-zinc-800/80">
                  {generatedMusicLyrics}
                </pre>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Row 3: Google Search Grounding (gemini-3.8-flash) + Real-Time Live Voice Conversations (gemini-3.8-live) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Google Search Market Trend Grounding (6 cols) */}
        <section className="lg:col-span-6 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#06B6D4]" />
                <span>วิเคราะห์เทรนด์ตลาดด้วย Google Search (gemini-3.8-flash)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                ดึงข้อมูลเว็บแบบเรียลไทม์ด้วยเครื่องมือ <code className="text-[#06B6D4]">googleSearch</code> พร้อมลิงก์แหล่งอ้างอิงที่คลิกเปิดดูได้จริง
              </p>
            </div>
          </div>

          <form onSubmit={handleSearchGrounding} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาเทรนด์สินค้าขายดี ราคาตลาด หรือคู่แข่ง..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
              />
              <button
                type="submit"
                disabled={isSearchingWeb}
                className="px-4 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {isSearchingWeb ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>ค้นหาด้วย Google</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_SEARCH_QUERIES.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSearchQuery(q)}
                  className="px-2.5 py-1 rounded-lg bg-[#0E0E11] hover:bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300 cursor-pointer text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </form>

          {searchAnswer && (
            <div className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 space-y-3">
              <div className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
                {searchAnswer}
              </div>

              {searchSources.length > 0 && (
                <div className="pt-3 border-t border-zinc-800 space-y-1.5">
                  <span className="block text-[11px] font-mono-tabular uppercase text-[#06B6D4]">
                    แหล่งข้อมูลอ้างอิงจาก Google Search ({searchSources.length}):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {searchSources.map((src, i) => (
                      <a
                        key={i}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] text-sky-400 inline-flex items-center gap-1"
                      >
                        <span className="truncate max-w-[200px]">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: Real-Time Voice Conversations (gemini-3.8-live Live API) + Microphone Transcribe (6 cols) */}
        <section className="lg:col-span-6 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#06B6D4]" />
                <span>สนทนาด้วยเสียงเรียลไทม์ (gemini-3.8-live Live API)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                ซ้อมพูดบทพากย์และโต้ตอบด้วยเสียงสดกับโค้ช AI ผ่าน{" "}
                <code className="text-[#06B6D4]">gemini-3.8-live</code>
              </p>
            </div>

            {/* Prebuilt Voice Persona Selector */}
            <div className="flex items-center gap-1 bg-[#0E0E11] p-1 rounded-xl border border-zinc-800">
              {(["Zephyr", "Puck", "Kore", "Fenrir", "Aoede"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setLiveVoiceName(v)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono-tabular cursor-pointer ${
                    liveVoiceName === v
                      ? "bg-[#06B6D4] text-[#0E0E11] font-bold"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSendLiveVoice} className="flex gap-2">
            <input
              type="text"
              value={liveVoiceInput}
              onChange={(e) => setLiveVoiceInput(e.target.value)}
              placeholder="พิมพ์ประโยคให้โค้ชเสียงสดพูดพากย์ หรือถามเทคนิคปิดการขาย..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
            />
            <button
              type="submit"
              disabled={isLiveVoiceLoading}
              className="px-4 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {isLiveVoiceLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>คุยเสียงสด</span>
            </button>
          </form>

          <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800 space-y-2.5">
            <p className="text-xs text-zinc-200 leading-relaxed">
              {liveVoiceTranscript}
            </p>
            {liveVoiceAudioUrl && (
              <audio
                key={liveVoiceAudioUrl}
                src={liveVoiceAudioUrl}
                controls
                autoPlay
                className="w-full h-9"
              />
            )}
          </div>

          {/* Microphone Transcription Bar (gemini-3.5-transcribe) */}
          <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-400">
              <span className="font-semibold text-white">อัดเสียงพูดจากไมโครโฟน</span>{" "}
              (ถอดความด้วย <code className="text-[#06B6D4]">gemini-3.5-transcribe</code>)
            </div>

            {!isRecording ? (
              <button
                type="button"
                onClick={handleStartRecording}
                disabled={isTranscribing}
                className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>เริ่มอัดเสียงไมโครโฟน</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>หยุดและถอดเสียง</span>
              </button>
            )}
          </div>

          {(isTranscribing || transcribedText) && (
            <div className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-300">
              {isTranscribing ? (
                <span className="text-[#06B6D4] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>กำลังถอดเสียงด้วย gemini-3.5-transcribe...</span>
                </span>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span>{transcribedText}</span>
                  <button
                    type="button"
                    onClick={() => setLiveVoiceInput(transcribedText)}
                    className="px-2.5 py-1 rounded-lg bg-[#06B6D4]/20 text-[#06B6D4] text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    ส่งเข้า Live Voice
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Row 4: Multi-Turn Gemini Chatbot Interface */}
      <section className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#06B6D4]" />
              <span>voom AI Affiliate Strategy Chatbot (Multi-Turn)</span>
            </h3>
            <p className="text-xs text-zinc-400">
              สนทนาโต้ตอบต่อเนื่องเพื่อวางแผนคอนเทนต์ คิดสคริปต์ และวิเคราะห์สินค้าขายดี
            </p>
          </div>

          {/* Model Tier Selector */}
          <div className="flex items-center gap-1.5 bg-[#0E0E11] border border-zinc-800 rounded-xl p-1">
            {(
              [
                {
                  id: "gemini-3.1-flash-lite",
                  label: "Fast (gemini-3.1-flash-lite)",
                },
                {
                  id: "gemini-3.8-flash",
                  label: "General (gemini-3.8-flash)",
                },
                {
                  id: "gemini-4-argon",
                  label: "Complex (gemini-4-argon)",
                },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setChatModel(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular transition-colors cursor-pointer ${
                  chatModel === m.id
                    ? "bg-[#06B6D4] text-[#0E0E11] font-bold"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* System Instruction Role Configuration */}
        <div>
          <label className="block text-xs text-zinc-400 mb-1">
            บทบาทของแชทบอท (System Instruction)
          </label>
          <input
            type="text"
            value={chatRolePersona}
            onChange={(e) => setChatRolePersona(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:border-[#06B6D4]"
          />
        </div>

        {/* Scrollable Conversation Thread */}
        <div className="h-72 overflow-y-auto rounded-xl bg-[#0E0E11] border border-zinc-800 p-4 space-y-3">
          {chatMessages.map((msg, i) => (
            <div
              key={i}
              className={`flex flex-col ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-2xl rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#06B6D4] text-[#0E0E11] font-semibold"
                    : "bg-[#141419] border border-zinc-800 text-zinc-200"
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>
              <span className="text-[10px] text-zinc-500 font-mono-tabular mt-1 px-1">
                {msg.role === "user" ? "You" : msg.modelUsed || chatModel}
              </span>
            </div>
          ))}
          {isChatLoading && (
            <div className="text-xs text-[#06B6D4] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>กำลังคิดคำตอบด้วย {chatModel}...</span>
            </div>
          )}
        </div>

        {/* Chat Input Bar */}
        <form onSubmit={handleSendChat} className="flex gap-3">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="พิมพ์คำถาม เช่น ช่วยคิด Hook 3 วินาทีสำหรับขายไดร์เป่าผมไอออนลบ..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#06B6D4]"
          />
          <button
            type="submit"
            disabled={isChatLoading}
            className="px-5 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>ส่งข้อความ</span>
          </button>
        </form>
      </section>
    </div>
  );
};

