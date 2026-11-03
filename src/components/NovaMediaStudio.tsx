import { authenticatedFetch } from "../services/apiClient";
import React, { useState, useEffect, useRef } from "react";
import {
  Wand2,
  Video,
  Image as ImageIcon,
  Box,
  Sparkles,
  Loader2,
  Play,
  Download,
  Upload,
  CheckCircle2,
  Film,
  Mic,
  Square,
  Music,
  Radio,
  Database,
  LogIn,
  LogOut,
  Trash2,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
} from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  auth,
  onAuthStateChanged,
  signInWithFirebaseGoogle,
  signOutFromFirebase,
  saveNovaCreationToFirestore,
  deleteNovaCreationFromFirestore,
  subscribeToUserNovaCreations,
  type User,
  type NovaCreationRecord,
} from "../services/firebase";

interface NovaMediaStudioProps {
  onNotify: (msg: string) => void;
  onOpenPortfolio?: () => void;
}

type MediaSubTab =
  | "image"
  | "video"
  | "transcribe"
  | "music"
  | "live"
  | "scene3d"
  | "firestore";

// Pre-allocated reusable Three.js math objects outside render loop (Zero GC)
const _targetCamPos = new THREE.Vector3(4.2, 2.8, 5.2);
const _lookAtTarget = new THREE.Vector3(0, 0.9, 0);

export const NovaMediaStudio: React.FC<NovaMediaStudioProps> = ({
  onNotify,
  onOpenPortfolio,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<MediaSubTab>("image");

  // Firebase Auth & Firestore State
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [creations, setCreations] = useState<NovaCreationRecord[]>([]);
  const [isSavingRecord, setIsSavingRecord] = useState(false);

  useEffect(() => {
    let unsubFirestore: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      if (unsubFirestore) {
        unsubFirestore();
        unsubFirestore = null;
      }
      if (user) {
        unsubFirestore = subscribeToUserNovaCreations(user.uid, (items) => {
          setCreations(items);
        });
      } else {
        setCreations([]);
      }
    });
    return () => {
      unsubAuth();
      if (unsubFirestore) unsubFirestore();
    };
  }, []);

  const handleFirebaseLogin = async () => {
    try {
      const user = await signInWithFirebaseGoogle();
      if (user) {
        onNotify(`เข้าสู่ระบบ Firebase สำเร็จ (${user.email})`);
      }
    } catch (err: any) {
      onNotify(`เข้าสู่ระบบ Firebase ไม่สำเร็จ: ${err.message}`);
    }
  };

  const handleFirebaseLogout = async () => {
    await signOutFromFirebase();
    onNotify("ออกจากระบบ Firebase เรียบร้อยแล้ว");
  };

  const persistCreation = async (
    modality: NovaCreationRecord["modality"],
    title: string,
    prompt: string,
    modelUsed: string,
    outputSummary: string,
    aspectRatio: "1:1" | "16:9" | "9:16" | "none" = "none"
  ) => {
    if (!fbUser) return;
    setIsSavingRecord(true);
    try {
      await saveNovaCreationToFirestore({
        modality,
        title,
        prompt,
        modelUsed,
        aspectRatio,
        outputSummary,
      });
    } catch (err: any) {
      console.error("Failed to save creation:", err);
    } finally {
      setIsSavingRecord(false);
    }
  };

  // ============================================================================
  // 1. Image Create & Edit State (gemini-nano-banana-2.1)
  // ============================================================================
  const [imagePrompt, setImagePrompt] = useState(
    "Cinematic hyper-detailed product shot of a golden brass artisanal pot in a modern sunlit kitchen, 4K resolution"
  );
  const [imageAspectRatio, setImageAspectRatio] = useState<
    "1:1" | "16:9" | "9:16"
  >("1:1");
  const [editSourceImage, setEditSourceImage] = useState<string | null>(null);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(
    "/src/assets/images/tiktok_creator_showcase_1793450028275.jpg"
  );

  const handleUploadEditImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setEditSourceImage(reader.result);
        onNotify("อัปโหลดรูปภาพต้นฉบับสำหรับแก้ไขด้วย Gemini Nano Banana 2.1 แล้ว");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    setGeneratingImage(true);
    try {
      const resp = await authenticatedFetch("/api/ai/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: imagePrompt,
          aspect_ratio: imageAspectRatio,
          source_image: editSourceImage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to generate image");
      if (data.image_url) {
        setGeneratedImageUrl(data.image_url);
        await persistCreation(
          "image",
          editSourceImage ? "Edited Product Image" : "Generated Product Image",
          imagePrompt,
          "gemini-nano-banana-2.1",
          data.output_text || `Generated ${imageAspectRatio} image`,
          imageAspectRatio
        );
        onNotify("สร้าง/แก้ไขภาพด้วย Gemini Nano Banana 2.1 สำเร็จ!");
      }
    } catch (err: any) {
      onNotify(`สร้างภาพไม่สำเร็จ: ${err.message}`);
    } finally {
      setGeneratingImage(false);
    }
  };

  // ============================================================================
  // 2. Video Generation & Animate Photo State (gemini-omni-1.1-flash)
  // ============================================================================
  const [videoPrompt, setVideoPrompt] = useState(
    "Cinematic vertical TikTok product showcase of a premium brass cooking pot with warm steam rising and dynamic camera rotation"
  );
  const [videoAspectRatio, setVideoAspectRatio] = useState<"16:9" | "9:16">(
    "9:16"
  );
  const [sourceImageForVideo, setSourceImageForVideo] = useState<string | null>(
    null
  );
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [videoInteractionSteps, setVideoInteractionSteps] = useState<any[]>([]);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(
    null
  );

  const handleUploadPhotoForVideo = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSourceImageForVideo(reader.result);
        onNotify(
          "อัปโหลดรูปภาพสำหรับสร้างวิดีโอ (Animate Image into Video) เรียบร้อย"
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateVideo = async (isImageToVideo: boolean) => {
    if (!videoPrompt.trim()) return;
    if (isImageToVideo && !sourceImageForVideo) {
      onNotify("กรุณาอัปโหลดรูปภาพก่อนกด Animate Image into Video");
      return;
    }
    setGeneratingVideo(true);
    setVideoInteractionSteps([
      {
        type: "thought",
        summary: `Gemini Omni 1.1 Flash initializing ${
          isImageToVideo ? "Image-to-Video" : "Text-to-Video"
        } interaction (${videoAspectRatio})...`,
      },
    ]);
    try {
      const resp = await authenticatedFetch("/api/ai/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: videoPrompt,
          aspect_ratio: videoAspectRatio,
          source_image: isImageToVideo ? sourceImageForVideo : null,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to generate video");
      if (data.steps) {
        setVideoInteractionSteps(data.steps);
      }
      if (data.video_url) {
        setGeneratedVideoUrl(data.video_url);
        await persistCreation(
          "video",
          isImageToVideo ? "Animated Photo Video" : "Text-to-Video Clip",
          videoPrompt,
          "gemini-omni-1.1-flash",
          `Generated ${videoAspectRatio} video via Interactions API`,
          videoAspectRatio
        );
        onNotify(
          `สร้างวิดีโอ (${videoAspectRatio}) ด้วย Gemini Omni 1.1 Flash สำเร็จ!`
        );
      }
    } catch (err: any) {
      onNotify(`สร้างวิดีโอไม่สำเร็จ: ${err.message}`);
    } finally {
      setGeneratingVideo(false);
    }
  };

  // ============================================================================
  // 3. Audio Transcription State (gemini-3.5-transcribe)
  // ============================================================================
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptText, setTranscriptText] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startMicRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        await submitAudioForTranscription(
          audioBlob,
          recorder.mimeType || "audio/webm"
        );
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingMic(true);
      onNotify("เริ่มบันทึกเสียงจากไมโครโฟน...");
    } catch (err: any) {
      onNotify(`ไม่สามารถเข้าถึงไมโครโฟนได้: ${err.message}`);
    }
  };

  const stopMicRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
      setIsRecordingMic(false);
    }
  };

  const submitAudioForTranscription = async (
    blob: Blob,
    mimeType: string
  ) => {
    setIsTranscribing(true);
    try {
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const resp = await authenticatedFetch("/api/ai/transcribe-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio_base64: base64Audio,
          mime_type: mimeType,
          prompt: "Transcribe this audio.",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Transcription failed");
      setTranscriptText(data.transcript || "");
      await persistCreation(
        "audio_transcription",
        "Voice Script Transcription",
        "Microphone audio recording",
        "gemini-3.5-transcribe",
        data.transcript || ""
      );
      onNotify("ถอดเสียงด้วย Gemini 3.5 Transcribe สำเร็จ!");
    } catch (err: any) {
      onNotify(`ถอดเสียงไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsTranscribing(false);
    }
  };

  // ============================================================================
  // 4. Music Generation State (lyria-3-clip-preview / lyria-3-pro-preview)
  // ============================================================================
  const [musicPrompt, setMusicPrompt] = useState(
    "Generate a 30-second upbeat futuristic synthwave background track for a TikTok product showcase."
  );
  const [musicModel, setMusicModel] = useState<
    "lyria-3-clip-preview" | "lyria-3-pro-preview"
  >("lyria-3-clip-preview");
  const [generatingMusic, setGeneratingMusic] = useState(false);
  const [musicAudioUrl, setMusicAudioUrl] = useState<string | null>(null);
  const [musicLyrics, setMusicLyrics] = useState<string>("");

  const handleGenerateMusic = async () => {
    if (!musicPrompt.trim()) return;
    setGeneratingMusic(true);
    try {
      const resp = await authenticatedFetch("/api/ai/generate-music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: musicPrompt,
          model: musicModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Music generation failed");

      // Decode base64 audio into a playable Blob URL per gemini-interactions-api skill
      const binary = atob(data.audio_base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mime_type || "audio/wav" });
      const url = URL.createObjectURL(blob);
      setMusicAudioUrl(url);
      setMusicLyrics(data.lyrics || "");

      await persistCreation(
        "music",
        musicModel === "lyria-3-pro-preview"
          ? "Lyria Pro Full Track"
          : "Lyria 30s Clip",
        musicPrompt,
        musicModel,
        data.lyrics || "Generated soundtrack"
      );
      onNotify(`สร้างเพลงด้วย ${musicModel} สำเร็จ!`);
    } catch (err: any) {
      onNotify(`สร้างเพลงไม่สำเร็จ: ${err.message}`);
    } finally {
      setGeneratingMusic(false);
    }
  };

  // ============================================================================
  // 5. Live Voice Conversation State (gemini-3.8-live via /live WebSocket)
  // ============================================================================
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveLogs, setLiveLogs] = useState<
    Array<{ role: "user" | "model" | "system"; text: string }>
  >([]);
  const [liveTextInput, setLiveTextInput] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const floatTo16BitPCMBase64 = (float32Array: Float32Array): string => {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const playPcm24kChunk = (base64Pcm: string) => {
    const outCtx = outputAudioCtxRef.current;
    if (!outCtx) return;
    const binary = atob(base64Pcm);
    const sampleCount = Math.floor(binary.length / 2);
    if (sampleCount <= 0) return;

    const audioBuffer = outCtx.createBuffer(1, sampleCount, 24000);
    const channelData = audioBuffer.getChannelData(0);
    const view = new DataView(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) {
      view.setUint8(i, binary.charCodeAt(i));
    }
    for (let i = 0; i < sampleCount; i++) {
      channelData[i] = view.getInt16(i * 2, true) / 32768;
    }

    const source = outCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;
  };

  const startLiveConversation = async () => {
    try {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${window.location.host}/live`);
      wsRef.current = ws;

      const inCtx = new AudioContext({ sampleRate: 16000 });
      const outCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inCtx;
      outputAudioCtxRef.current = outCtx;
      nextStartTimeRef.current = 0;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const source = inCtx.createMediaStreamSource(stream);
      const processor = inCtx.createScriptProcessor(4096, 1, 1);
      source.connect(processor);
      processor.connect(inCtx.destination);

      processor.onaudioprocess = (e) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const base64 = floatTo16BitPCMBase64(e.inputBuffer.getChannelData(0));
          wsRef.current.send(JSON.stringify({ audio: base64 }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.status === "connected") {
            setLiveConnected(true);
            setLiveLogs((prev) => [
              ...prev,
              {
                role: "system",
                text: "เชื่อมต่อ Gemini 3.8 Live สำเร็จ พูดผ่านไมโครโฟนได้เลย!",
              },
            ]);
          }
          if (msg.audio) {
            playPcm24kChunk(msg.audio);
          }
          if (msg.transcript || msg.text) {
            setLiveLogs((prev) => [
              ...prev,
              {
                role: msg.role === "user" ? "user" : "model",
                text: msg.transcript || msg.text,
              },
            ]);
          }
          if (msg.interrupted) {
            nextStartTimeRef.current = 0;
          }
          if (msg.error) {
            onNotify(msg.error);
            stopLiveConversation();
          }
        } catch {
          // Ignore parse error
        }
      };

      ws.onclose = () => {
        setLiveConnected(false);
      };
    } catch (err: any) {
      onNotify(`เริ่มสนทนาสดไม่สำเร็จ: ${err.message}`);
      stopLiveConversation();
    }
  };

  const stopLiveConversation = () => {
    wsRef.current?.close();
    wsRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    inputAudioCtxRef.current?.close().catch(() => {});
    outputAudioCtxRef.current?.close().catch(() => {});
    inputAudioCtxRef.current = null;
    outputAudioCtxRef.current = null;
    setLiveConnected(false);
  };

  const sendLiveTextMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveTextInput.trim() || wsRef.current?.readyState !== WebSocket.OPEN)
      return;
    wsRef.current.send(JSON.stringify({ text: liveTextInput.trim() }));
    setLiveLogs((prev) => [
      ...prev,
      { role: "user", text: liveTextInput.trim() },
    ]);
    setLiveTextInput("");
  };

  useEffect(() => {
    return () => {
      stopLiveConversation();
    };
  }, []);

  // ============================================================================
  // 6. Three.js 3D Procedural Scene Setup (Strict threejs skill compliance)
  // ============================================================================
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen3D, setIsFullscreen3D] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [explodedFactor, setExplodedFactor] = useState(0);
  const [finishPreset, setFinishPreset] = useState<
    "gold" | "titanium" | "cyber_cyan"
  >("gold");
  const [camPreset, setCamPreset] = useState<"hero" | "top" | "closeup">(
    "hero"
  );

  // Refs for mutable 3D state inside animation loop
  const explodedRef = useRef(0);
  const finishRef = useRef<"gold" | "titanium" | "cyber_cyan">("gold");
  const camPresetRef = useRef<"hero" | "top" | "closeup">("hero");
  const userInteractingRef = useRef(false);

  useEffect(() => {
    explodedRef.current = explodedFactor;
  }, [explodedFactor]);

  useEffect(() => {
    finishRef.current = finishPreset;
  }, [finishPreset]);

  useEffect(() => {
    camPresetRef.current = camPreset;
    userInteractingRef.current = false;
    if (camPreset === "hero") _targetCamPos.set(4.2, 2.8, 5.2);
    if (camPreset === "top") _targetCamPos.set(0.2, 6.2, 2.2);
    if (camPreset === "closeup") _targetCamPos.set(2.3, 1.5, 2.6);
  }, [camPreset]);

  useEffect(() => {
    if (activeSubTab !== "scene3d" || !canvasContainerRef.current) return;

    const container = canvasContainerRef.current;
    container.innerHTML = "";

    // Software WebGL Guard per threejs skill
    const isSoftwareGl = (() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) return true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    const horizonColor = 0x070913;
    scene.background = new THREE.Color(horizonColor);
    scene.fog = new THREE.FogExp2(horizonColor, 0.035);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4.2, 2.8, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    // Studio RoomEnvironment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.copy(_lookAtTarget);
    controls.addEventListener("start", () => {
      userInteractingRef.current = true;
    });

    // Warm Key Light + Cool Hemisphere Fill
    const keyLight = new THREE.DirectionalLight(0xfff0dd, 2.8);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    const d = 4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight(0x38bdf8, 0x1e1b4b, 1.1);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 1.4);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // Procedural CanvasTexture Bump/Grid Map (Zero external 404 assets)
    const createProceduralGridTexture = () => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#0b0e17";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(16, 16);
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    };

    const createRadialShadowTexture = () => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d")!;
      const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
      grad.addColorStop(0, "rgba(0,0,0,0.75)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // Ground Pedestal & Soft Radial Contact Shadow
    const floorGeo = new THREE.CylinderGeometry(6, 6, 0.1, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      map: createProceduralGridTexture(),
      roughness: 0.75,
      metalness: 0.25,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.05;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: createRadialShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.01;
    scene.add(shadowPlane);

    // ========================================================================
    // Composite 8-Part Procedural Model (THREE.Group pivoted at bottom-center)
    // ========================================================================
    const heroGroup = new THREE.Group();
    heroGroup.position.set(0, 0, 0);

    const primaryMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.94,
      roughness: 0.18,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      metalness: 0.65,
      roughness: 0.48, // >= 0.25 roughness variation
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xffe082,
      metalness: 0.98,
      roughness: 0.12,
    });

    // Part 1: Stepped Base Plinth
    const plinthMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.3, 0.18, 48),
      secondaryMat
    );
    plinthMesh.position.y = 0.09;
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    heroGroup.add(plinthMesh);

    // Part 2: LatheGeometry Artisanal Curved Vessel Hull
    const lathePoints = [
      new THREE.Vector2(0.0, 0.18),
      new THREE.Vector2(0.95, 0.18),
      new THREE.Vector2(1.25, 0.55),
      new THREE.Vector2(1.18, 1.05),
      new THREE.Vector2(1.02, 1.32),
      new THREE.Vector2(1.12, 1.42),
    ];
    const vesselGeo = new THREE.LatheGeometry(lathePoints, 48);
    const vesselMesh = new THREE.Mesh(vesselGeo, primaryMat);
    vesselMesh.castShadow = true;
    vesselMesh.receiveShadow = true;
    heroGroup.add(vesselMesh);

    // Part 3: Upper Beveled Rim Torus
    const rimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.065, 20, 64),
      accentMat
    );
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 1.42;
    heroGroup.add(rimMesh);

    // Part 4 & 5: Dual Forged Side Handles
    const handleGeo = new THREE.TorusGeometry(0.32, 0.055, 16, 36, Math.PI);
    const handleLeft = new THREE.Mesh(handleGeo, secondaryMat);
    handleLeft.position.set(-1.18, 0.98, 0);
    handleLeft.rotation.z = Math.PI / 2;
    heroGroup.add(handleLeft);

    const handleRight = new THREE.Mesh(handleGeo, secondaryMat);
    handleRight.position.set(1.18, 0.98, 0);
    handleRight.rotation.z = -Math.PI / 2;
    heroGroup.add(handleRight);

    // Part 6: Domed Crown Lid
    const lidPoints = [
      new THREE.Vector2(1.08, 0),
      new THREE.Vector2(0.85, 0.22),
      new THREE.Vector2(0.35, 0.36),
      new THREE.Vector2(0.0, 0.4),
    ];
    const lidMesh = new THREE.Mesh(
      new THREE.LatheGeometry(lidPoints, 48),
      primaryMat
    );
    lidMesh.position.y = 1.46;
    lidMesh.castShadow = true;
    heroGroup.add(lidMesh);

    // Part 7: Top Finial Handle
    const finialMesh = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.14, 0.04, 48, 12),
      accentMat
    );
    finialMesh.position.y = 1.98;
    heroGroup.add(finialMesh);

    // Part 8: Internal Quantum Energy Core
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.7,
      metalness: 0.1,
      roughness: 0.15,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 0.9,
    });
    const coreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 1),
      coreMat
    );
    coreMesh.position.y = 0.95;
    heroGroup.add(coreMesh);

    scene.add(heroGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Software WebGL fence-paced loop vs GPU rAF loop per threejs skill
    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Update material finish smoothly
      if (finishRef.current === "gold") {
        primaryMat.color.setHex(0xd4af37);
      } else if (finishRef.current === "titanium") {
        primaryMat.color.setHex(0x94a3b8);
      } else {
        primaryMat.color.setHex(0x06b6d4);
      }

      // Exponential damping for exploded view separation
      const targetExp = explodedRef.current;
      lidMesh.position.y = THREE.MathUtils.damp(
        lidMesh.position.y,
        1.46 + targetExp * 0.9,
        6,
        dt
      );
      finialMesh.position.y = THREE.MathUtils.damp(
        finialMesh.position.y,
        1.98 + targetExp * 1.25,
        6,
        dt
      );
      rimMesh.position.y = THREE.MathUtils.damp(
        rimMesh.position.y,
        1.42 + targetExp * 0.4,
        6,
        dt
      );
      coreMesh.position.y = THREE.MathUtils.damp(
        coreMesh.position.y,
        0.95 + targetExp * 0.55 + Math.sin(elapsed * 2) * 0.05,
        6,
        dt
      );

      heroGroup.rotation.y = elapsed * 0.35;
      coreMesh.rotation.y = -elapsed * 0.8;

      if (!userInteractingRef.current) {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _targetCamPos.x,
          4,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _targetCamPos.y,
          4,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _targetCamPos.z,
          4,
          dt
        );
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      if (container) container.innerHTML = "";
    };
  }, [activeSubTab, isFullscreen3D]);

  return (
    <div className="space-y-6">
      {/* Firebase Auth & Cloud Firestore Status Banner */}
      <div className="bg-[#141419] border border-cyan-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
              <span className="font-bold">FIREBASE AUTH & CLOUD FIRESTORE</span>
              <span>·</span>
              <span>
                {fbUser
                  ? `SYNCED (${creations.length} records)`
                  : "SIGN IN TO PERSIST USER DATA"}
              </span>
            </div>
            <p className="text-xs text-zinc-300 mt-0.5">
              {fbUser
                ? `เข้าสู่ระบบในชื่อ ${
                    fbUser.displayName || fbUser.email
                  } — ทุกผลงานที่สร้างจะถูกบันทึกลง Cloud Firestore อัตโนมัติ`
                : "ล็อกอินด้วย Google (Firebase Auth) เพื่อบันทึกประวัติการสร้างรูปภาพ วิดีโอ ถอดเสียง และเพลงลงฐานข้อมูล Firestore"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {fbUser ? (
            <>
              <button
                type="button"
                onClick={() =>
                  onOpenPortfolio ? onOpenPortfolio() : setActiveSubTab("firestore")
                }
                className="px-3 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-cyan-300 border border-cyan-500/30 flex items-center gap-1.5 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>เปิดคลังผลงาน Firestore ({creations.length}) →</span>
              </button>
              <button
                type="button"
                onClick={handleFirebaseLogout}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleFirebaseLogin}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#06B6D4] hover:bg-[#22d3ee] text-slate-950 flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google (Firebase)</span>
            </button>
          )}
        </div>
      </div>

      {/* Header & 7 Skill Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-zinc-800/80">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 mb-1">
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/30 font-bold">
              PROJECT NOVA AI SKILLS HUB
            </span>
            <span>·</span>
            <span>Multimodal Interactions, Live Voice, Music & 3D</span>
          </div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Nova Multimodal Studio — ครบทุกสกิล AI & Three.js 3D
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#141419] border border-zinc-800 rounded-xl">
          {[
            { id: "image", label: "Image (Nano Banana 2.1)", icon: ImageIcon },
            { id: "video", label: "Video (Omni 1.1 Flash)", icon: Video },
            {
              id: "transcribe",
              label: "Transcribe (3.5)",
              icon: Mic,
            },
            { id: "music", label: "Music (Lyria 3)", icon: Music },
            { id: "live", label: "Live Voice (3.8 Live)", icon: Radio },
            { id: "scene3d", label: "Three.js 3D Scene", icon: Box },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id as MediaSubTab)}
                className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeSubTab === tab.id
                    ? "bg-[#06B6D4] text-slate-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() =>
              onOpenPortfolio ? onOpenPortfolio() : setActiveSubTab("firestore")
            }
            className="px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25"
          >
            <Database className="w-3.5 h-3.5" />
            <span>คลังผลงาน ({creations.length}) →</span>
          </button>
        </div>
      </div>

      {/* TAB 1: Create & Edit Images (gemini-nano-banana-2.1) */}
      {activeSubTab === "image" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>Create & Edit Images (gemini-nano-banana-2.1)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                สร้างภาพใหม่จากข้อความ หรืออัปโหลดรูปภาพเพื่อแก้ไขด้วยโมเดล
                gemini-nano-banana-2.1
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                อัปโหลดรูปภาพเพื่อแก้ไข (Optional Image to Edit)
              </label>
              <div className="flex items-center gap-2">
                <label className="px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 hover:border-cyan-400 text-xs text-zinc-200 flex items-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  <span>เลือกรูปภาพต้นฉบับ...</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadEditImage}
                    className="hidden"
                  />
                </label>
                {editSourceImage && (
                  <button
                    type="button"
                    onClick={() => setEditSourceImage(null)}
                    className="text-xs text-rose-400 hover:underline cursor-pointer"
                  >
                    ลบรูปต้นฉบับ
                  </button>
                )}
              </div>
              {editSourceImage && (
                <img
                  src={editSourceImage}
                  alt="Edit source"
                  className="mt-2 w-20 h-20 rounded-lg object-cover border border-cyan-500/40"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Prompt สำหรับสร้างหรือแก้ไขรูปภาพ
              </label>
              <textarea
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Aspect Ratio
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["1:1", "16:9", "9:16"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setImageAspectRatio(ratio)}
                    className={`py-2 rounded-xl text-xs font-mono font-semibold border cursor-pointer ${
                      imageAspectRatio === ratio
                        ? "bg-cyan-500/20 border-cyan-400 text-cyan-300"
                        : "bg-[#0E0E11] border-zinc-800 text-zinc-400"
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateImage}
              disabled={generatingImage}
              className="w-full py-3.5 rounded-xl font-bold text-xs text-slate-950 bg-[#06B6D4] hover:bg-[#22d3ee] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {generatingImage ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังประมวลผลด้วย gemini-nano-banana-2.1...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>
                    {editSourceImage
                      ? "แก้ไขรูปภาพด้วย Nano Banana 2.1"
                      : "สร้างรูปภาพด้วย Nano Banana 2.1"}
                  </span>
                </>
              )}
            </button>
          </div>

          <div className="lg:col-span-7 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 flex flex-col items-center justify-center min-h-[440px]">
            {generatedImageUrl && (
              <div className="space-y-4 w-full flex flex-col items-center">
                <div className="relative w-full max-w-md aspect-square rounded-2xl overflow-hidden border border-zinc-800 bg-[#0E0E11]">
                  <img
                    src={generatedImageUrl}
                    alt="Generated output"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceImageForVideo(generatedImageUrl);
                      setActiveSubTab("video");
                      onNotify(
                        "ส่งรูปภาพไปยังโหมด Animate Image into Video แล้ว!"
                      );
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/30 flex items-center gap-2 cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    <span>Animate into Video (Omni 1.1 Flash)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Generate Video from Text & Animate Images into Video (gemini-omni-1.1-flash) */}
      {activeSubTab === "video" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Film className="w-4 h-4 text-cyan-400" />
                <span>
                  Text-to-Video & Animate Image (gemini-omni-1.1-flash)
                </span>
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                รองรับการสร้างวิดีโอจากข้อความ และอัปโหลดรูปภาพเพื่อทำเป็นวิดีโอ
                (16:9 หรือ 9:16) ผ่าน Interactions API
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                อัปโหลดรูปภาพสำหรับ Animate into Video
              </label>
              <div className="flex items-center gap-2">
                <label className="px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 hover:border-cyan-400 text-xs text-zinc-200 flex items-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  <span>อัปโหลดรูปภาพเพื่อทำวิดีโอ...</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPhotoForVideo}
                    className="hidden"
                  />
                </label>
                {sourceImageForVideo && (
                  <button
                    type="button"
                    onClick={() => setSourceImageForVideo(null)}
                    className="text-xs text-rose-400 hover:underline cursor-pointer"
                  >
                    ลบรูปภาพ
                  </button>
                )}
              </div>
              {sourceImageForVideo && (
                <img
                  src={sourceImageForVideo}
                  alt="Video source"
                  className="mt-2 w-20 h-20 rounded-lg object-cover border border-cyan-500/40"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Video Prompt
              </label>
              <textarea
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Aspect Ratio (16:9 Landscape / 9:16 Portrait)
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(["16:9", "9:16"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setVideoAspectRatio(ratio)}
                    className={`py-2 rounded-xl text-xs font-mono font-semibold border cursor-pointer ${
                      videoAspectRatio === ratio
                        ? "bg-cyan-500/20 border-cyan-400 text-cyan-300"
                        : "bg-[#0E0E11] border-zinc-800 text-zinc-400"
                    }`}
                  >
                    {ratio === "16:9"
                      ? "16:9 (Landscape)"
                      : "9:16 (Portrait)"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => handleGenerateVideo(false)}
                disabled={generatingVideo}
                className="w-full py-3 rounded-xl font-bold text-xs text-slate-950 bg-[#06B6D4] hover:bg-[#22d3ee] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {generatingVideo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Video className="w-4 h-4" />
                )}
                <span>Generate Video from Text ({videoAspectRatio})</span>
              </button>

              <button
                type="button"
                onClick={() => handleGenerateVideo(true)}
                disabled={generatingVideo}
                className="w-full py-3 rounded-xl font-bold text-xs text-cyan-300 bg-cyan-500/20 border border-cyan-400/40 hover:bg-cyan-500/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-cyan-300" />
                <span>Animate Uploaded Image into Video ({videoAspectRatio})</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
            <h4 className="text-xs font-mono text-zinc-400 uppercase">
              Interactions API Progress (gemini-omni-1.1-flash)
            </h4>
            {videoInteractionSteps.map((step, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#0E0E11] border border-zinc-800 rounded-xl text-xs font-mono text-zinc-300 flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-cyan-300 font-bold">{step.type}: </span>
                  <span>{step.text || step.summary}</span>
                </div>
              </div>
            ))}
            {generatedVideoUrl && (
              <div className="w-full aspect-video rounded-2xl overflow-hidden border border-zinc-800 bg-black">
                <video
                  src={generatedVideoUrl}
                  controls
                  autoPlay
                  loop
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Audio Transcription (gemini-3.5-transcribe) */}
      {activeSubTab === "transcribe" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Mic className="w-4 h-4 text-cyan-400" />
                <span>Audio Transcription (gemini-3.5-transcribe)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                บันทึกเสียงพูดจากไมโครโฟนเพื่อแปลงเป็นข้อความสคริปต์ด้วยโมเดล
                gemini-3.5-transcribe
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {!isRecordingMic ? (
                <button
                  type="button"
                  onClick={startMicRecording}
                  disabled={isTranscribing}
                  className="w-full py-4 rounded-xl font-bold text-xs text-slate-950 bg-[#06B6D4] hover:bg-[#22d3ee] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  <span>เริ่มอัดเสียงไมโครโฟน (Start Recording)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopMicRecording}
                  className="w-full py-4 rounded-xl font-bold text-xs text-white bg-rose-600 hover:bg-rose-500 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  <span>หยุดอัดเสียงและส่งถอดความ (Stop & Transcribe)</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-3">
            <h4 className="text-xs font-mono text-zinc-400 uppercase">
              ผลลัพธ์การถอดเสียง (Transcript Output)
            </h4>
            {isTranscribing ? (
              <div className="py-12 text-center text-xs text-cyan-300 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังถอดเสียงด้วย gemini-3.5-transcribe...</span>
              </div>
            ) : (
              <textarea
                value={transcriptText}
                onChange={(e) => setTranscriptText(e.target.value)}
                rows={7}
                placeholder="ข้อความที่ถอดเสียงจากไมโครโฟนจะแสดงที่นี่..."
                className="w-full p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Music Generation (lyria-3-clip-preview & lyria-3-pro-preview) */}
      {activeSubTab === "music" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Music className="w-4 h-4 text-cyan-400" />
                <span>AI Music Generator (Lyria 3 Clip & Pro)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                สร้างเพลงประกอบคลิปสั้น 30 วินาที (lyria-3-clip-preview)
                หรือเพลงเต็ม (lyria-3-pro-preview)
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMusicModel("lyria-3-clip-preview")}
                className={`py-2.5 px-3 rounded-xl text-xs font-mono font-bold border cursor-pointer ${
                  musicModel === "lyria-3-clip-preview"
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-300"
                    : "bg-[#0E0E11] border-zinc-800 text-zinc-400"
                }`}
              >
                lyria-3-clip-preview (30s)
              </button>
              <button
                type="button"
                onClick={() => setMusicModel("lyria-3-pro-preview")}
                className={`py-2.5 px-3 rounded-xl text-xs font-mono font-bold border cursor-pointer ${
                  musicModel === "lyria-3-pro-preview"
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-300"
                    : "bg-[#0E0E11] border-zinc-800 text-zinc-400"
                }`}
              >
                lyria-3-pro-preview (Full)
              </button>
            </div>

            <textarea
              value={musicPrompt}
              onChange={(e) => setMusicPrompt(e.target.value)}
              rows={4}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white focus:outline-none focus:border-cyan-400"
            />

            <button
              type="button"
              onClick={handleGenerateMusic}
              disabled={generatingMusic}
              className="w-full py-3.5 rounded-xl font-bold text-xs text-slate-950 bg-[#06B6D4] hover:bg-[#22d3ee] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {generatingMusic ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Music className="w-4 h-4" />
              )}
              <span>Generate Music ({musicModel})</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
            <h4 className="text-xs font-mono text-zinc-400 uppercase">
              Generated Audio Player & Lyrics
            </h4>
            {musicAudioUrl ? (
              <div className="space-y-4">
                <audio src={musicAudioUrl} controls className="w-full" />
                {musicLyrics && (
                  <pre className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-300 whitespace-pre-wrap font-sans">
                    {musicLyrics}
                  </pre>
                )}
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-zinc-500">
                เลือกโมเดล Lyria 3 และกด Generate Music เพื่อฟังเพลงที่สร้างขึ้น
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Live Voice Conversations (gemini-3.8-live) */}
      {activeSubTab === "live" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-cyan-400" />
                <span>Real-Time Voice Conversation (gemini-3.8-live)</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                สนทนาโต้ตอบด้วยเสียงแบบเรียลไทม์ความหน่วงต่ำผ่าน Gemini Live API
                (16kHz PCM In / 24kHz PCM Out)
              </p>
            </div>

            {!liveConnected ? (
              <button
                type="button"
                onClick={startLiveConversation}
                className="w-full py-4 rounded-xl font-bold text-xs text-slate-950 bg-[#06B6D4] hover:bg-[#22d3ee] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                <span>เชื่อมต่อสนทนาสด (Connect gemini-3.8-live)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopLiveConversation}
                className="w-full py-4 rounded-xl font-bold text-xs text-white bg-rose-600 hover:bg-rose-500 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Square className="w-4 h-4" />
                <span>วางสายสนทนาสด (Disconnect Live Session)</span>
              </button>
            )}

            <form onSubmit={sendLiveTextMessage} className="flex gap-2">
              <input
                type="text"
                value={liveTextInput}
                onChange={(e) => setLiveTextInput(e.target.value)}
                disabled={!liveConnected}
                placeholder="หรือพิมพ์ข้อความส่งเข้า Live Session..."
                className="flex-1 px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white"
              />
              <button
                type="submit"
                disabled={!liveConnected}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-800 text-cyan-300 disabled:opacity-40 cursor-pointer"
              >
                Send
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-3 min-h-[360px]">
            <h4 className="text-xs font-mono text-zinc-400 uppercase">
              Live Session Transcripts & Events
            </h4>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {liveLogs.length === 0 ? (
                <p className="text-xs text-zinc-500 py-10 text-center">
                  กด Connect ด้านซ้ายเพื่อเริ่มคุยสดกับ Gemini 3.8 Live
                </p>
              ) : (
                liveLogs.map((log, index) => (
                  <div
                    key={index}
                    className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs"
                  >
                    <span className="font-mono font-bold text-cyan-400 uppercase mr-2">
                      [{log.role}]
                    </span>
                    <span className="text-zinc-200">{log.text}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: Three.js 3D Procedural Scene with Viewport-First Collapsible Dock */}
      {activeSubTab === "scene3d" && (
        <div
          className={
            isFullscreen3D
              ? "fixed inset-0 z-50 w-screen h-screen bg-[#070913]"
              : "relative w-full h-[620px] rounded-2xl overflow-hidden border border-zinc-800 bg-[#070913]"
          }
        >
          {/* Isolated WebGL Canvas Ref Container */}
          <div ref={canvasContainerRef} className="w-full h-full" />

          {/* Minimal Top-Left Spec Badge (No backdrop-filter over WebGL, no pulsating dots) */}
          <div
            style={{ backgroundColor: "rgba(14, 14, 17, 0.92)" }}
            className="absolute top-4 left-4 px-3.5 py-2 rounded-xl border border-zinc-800 text-xs font-mono text-zinc-200 flex items-center gap-3"
          >
            <span className="text-cyan-400 font-bold">
              NOVA 3D ARTIFACT STAGE
            </span>
            <span>·</span>
            <span>8-Part Procedural Group · ACESFilmic PBR</span>
            <button
              type="button"
              onClick={() => setIsFullscreen3D(!isFullscreen3D)}
              className="ml-2 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-cyan-300 flex items-center gap-1 cursor-pointer"
            >
              {isFullscreen3D ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Exit 100vw×100vh</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Full-Bleed 100vw×100vh</span>
                </>
              )}
            </button>
          </div>

          {/* Collapsible Bottom Control Dock (<= 15% viewport footprint, solid rgba surface) */}
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-full max-w-[760px] px-4 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed(!dockCollapsed)}
              style={{ backgroundColor: "rgba(14, 14, 17, 0.94)" }}
              className="px-3 py-1 rounded-t-lg border border-b-0 border-zinc-800 text-[11px] font-mono text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Show Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Hide Controls</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div
                style={{ backgroundColor: "rgba(14, 14, 17, 0.95)" }}
                className="w-full p-3.5 rounded-2xl border border-zinc-800 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400 font-mono">Explode:</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={explodedFactor}
                    onChange={(e) => setExplodedFactor(Number(e.target.value))}
                    className="w-28 accent-[#06B6D4]"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400 font-mono mr-1">Finish:</span>
                  {(["gold", "titanium", "cyber_cyan"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFinishPreset(f)}
                      className={`px-2.5 py-1 rounded-lg font-mono uppercase cursor-pointer ${
                        finishPreset === f
                          ? "bg-[#06B6D4] text-slate-950 font-bold"
                          : "bg-zinc-900 text-zinc-300"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400 font-mono mr-1">Camera:</span>
                  {(["hero", "top", "closeup"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCamPreset(c)}
                      className={`px-2.5 py-1 rounded-lg font-mono uppercase cursor-pointer ${
                        camPreset === c
                          ? "bg-[#06B6D4] text-slate-950 font-bold"
                          : "bg-zinc-900 text-zinc-300"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: Cloud Firestore Persisted User Creations */}
      {activeSubTab === "firestore" && (
        <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-cyan-400" />
                <span>
                  Cloud Firestore Persisted Creations ({creations.length})
                </span>
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                ข้อมูลผลงานของผู้ใช้ที่บันทึกในคอลเลกชัน{" "}
                <code className="text-cyan-300">/nova_creations</code> ภายใต้
                Zero-Trust Security Rules
              </p>
            </div>
            {isSavingRecord && (
              <span className="text-xs text-cyan-300 font-mono">
                Saving to Firestore...
              </span>
            )}
          </div>

          {!fbUser ? (
            <div className="py-12 text-center border border-dashed border-zinc-800 rounded-xl">
              <p className="text-xs text-zinc-400 mb-3">
                กรุณาเข้าสู่ระบบด้วย Google (Firebase Auth)
                เพื่อดูและบันทึกข้อมูลลง Cloud Firestore
              </p>
              <button
                type="button"
                onClick={handleFirebaseLogin}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#06B6D4] text-slate-950 cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : creations.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-zinc-800 rounded-xl text-xs text-zinc-500">
              ยังไม่มีรายการที่บันทึกใน Firestore — ลองสร้างภาพ วิดีโอ ถอดเสียง
              หรือสร้างเพลงได้เลย
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {creations.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-400">
                      <span className="uppercase font-bold">
                        {item.modality}
                      </span>
                      <span>·</span>
                      <span>{item.modelUsed}</span>
                    </div>
                    <p className="text-sm font-bold text-white mt-1 truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                      {item.prompt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteNovaCreationFromFirestore(item.id)}
                    className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                    title="ลบออกจาก Firestore"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
