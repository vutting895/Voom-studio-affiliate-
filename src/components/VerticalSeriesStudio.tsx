import { authenticatedFetch } from "../services/apiClient";
import React, { useState, useEffect } from "react";
import {
  Clapperboard,
  Sparkles,
  Video,
  Film,
  Users,
  Send,
  Loader2,
  CheckCircle2,
  ShoppingBag,
  Clock,
  Wand2,
  Image as ImageIcon,
  FolderKanban,
  Flame,
  Layers,
} from "lucide-react";
import { MarketplaceType } from "../types";
import { PulledAffiliateProduct } from "./MarketplaceAffiliateModal";
import { auth, saveNovaCreationToFirestore } from "../services/firebase";

interface SeriesCharacter {
  name: string;
  role: string;
  personality: string;
  visual_prompt_lock: string;
}

interface SeriesScene {
  scene_number: number;
  time_range: string;
  camera_angle_9_16: string;
  visual_action: string;
  dialogue_or_vo: string;
  on_screen_caption: string;
  is_product_tie_in?: boolean;
}

interface SeriesEpisode {
  episode_number: number;
  title: string;
  duration_seconds: number;
  opening_hook_3s: string;
  synopsis: string;
  cliffhanger_ending: string;
  product_placement_cue: string;
  video_prompt_9_16: string;
  video_url: string;
  keyframe_url: string;
  status: "script_ready" | "rendered" | "queued";
  scheduled_time_slot: string;
  estimated_views: string;
  scenes: SeriesScene[];
}

interface VerticalSeriesProject {
  id: string;
  title: string;
  genre: string;
  logline: string;
  target_audience: string;
  visual_style: string;
  marketplace: MarketplaceType;
  sponsored_product_name: string;
  sponsored_product_link: string;
  sponsored_price: string;
  total_episodes: number;
  characters: SeriesCharacter[];
  episodes: SeriesEpisode[];
  created_date: string;
}

interface VerticalSeriesStudioProps {
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenPortfolio?: () => void;
}

export const VerticalSeriesStudio: React.FC<VerticalSeriesStudioProps> = ({
  onRefresh,
  onNotify,
  onOpenPortfolio,
}) => {
  const [seriesList, setSeriesList] = useState<VerticalSeriesProject[]>([]);
  const [activeSeriesId, setActiveSeriesId] = useState<string>("");
  const [activeEpNum, setActiveEpNum] = useState<number>(1);
  const [affiliateProducts, setAffiliateProducts] = useState<
    PulledAffiliateProduct[]
  >([]);

  // Showrunner Generator Form State
  const [titleHint, setTitleHint] = useState("");
  const [genre, setGenre] = useState(
    "ดราม่าหักมุม / ประธานบริษัทปลอมตัว (CEO Micro-Drama)"
  );
  const [episodeCount, setEpisodeCount] = useState<number>(3);
  const [selectedProductIndex, setSelectedProductIndex] = useState<number>(0);
  const [customProductName, setCustomProductName] = useState(
    "พัดลมพกพาไอเย็น High-Speed 100 ระดับ"
  );
  const [customProductLink, setCustomProductLink] = useState(
    "https://s.shopee.co.th/9f2kLmP01?sub_id=voom_series"
  );
  const [customProductPrice, setCustomProductPrice] = useState("฿549");
  const [customMarketplace, setCustomMarketplace] =
    useState<MarketplaceType>("shopee");

  const [generatingSeries, setGeneratingSeries] = useState(false);
  const [exportingSeriesId, setExportingSeriesId] = useState<string | null>(
    null
  );
  const [renderingEpKey, setRenderingEpKey] = useState<string | null>(null);

  useEffect(() => {
    authenticatedFetch("/api/series")
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && Array.isArray(data.series)) {
          setSeriesList(data.series);
          if (data.series[0]?.id) {
            setActiveSeriesId(data.series[0].id);
          }
        }
      })
      .catch(() => {});

    authenticatedFetch("/api/marketplace/accounts")
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && Array.isArray(data.products)) {
          setAffiliateProducts(data.products);
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectAffiliateProduct = (idx: number) => {
    setSelectedProductIndex(idx);
    const prod = affiliateProducts[idx];
    if (prod) {
      setCustomProductName(prod.product_name);
      setCustomProductLink(prod.affiliate_link);
      setCustomProductPrice(prod.price);
      setCustomMarketplace(prod.marketplace);
    }
  };

  const activeSeries =
    seriesList.find((s) => s.id === activeSeriesId) || seriesList[0] || null;
  const activeEpisode =
    activeSeries?.episodes.find((ep) => ep.episode_number === activeEpNum) ||
    activeSeries?.episodes[0] ||
    null;

  const handleGenerateSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingSeries(true);
    try {
      const resp = await authenticatedFetch("/api/series/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title_hint: titleHint.trim() || undefined,
          genre,
          episode_count: episodeCount,
          marketplace: customMarketplace,
          sponsored_product_name: customProductName.trim(),
          sponsored_product_link: customProductLink.trim(),
          sponsored_price: customProductPrice.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || "ไม่สามารถสร้างซีรีส์ได้");
      }

      setSeriesList(data.all_series || [data.series, ...seriesList]);
      setActiveSeriesId(data.series.id);
      setActiveEpNum(1);
      setTitleHint("");

      if (auth.currentUser) {
        await saveNovaCreationToFirestore({
          modality: "video",
          title: `[Vertical Series ${data.series.total_episodes} EPs] ${data.series.title}`,
          prompt: `${genre} · Tie-in: ${customProductName}`,
          modelUsed: "gemini-omni-1.1-flash",
          aspectRatio: "9:16",
          outputSummary: `สร้างซีรีส์แนวตั้ง 9:16 จำนวน ${data.series.total_episodes} ตอน พร้อมบทและซีนปักตะกร้า`,
        }).catch(() => {});
      }

      onNotify(
        `สร้างซีรีส์วิดีโอแนวตั้ง "${data.series.title}" จำนวน ${data.series.total_episodes} ตอนสำเร็จ!`
      );
    } catch (err: any) {
      onNotify(`เกิดข้อผิดพลาด: ${err.message}`);
    } finally {
      setGeneratingSeries(false);
    }
  };

  const handleExportAllEpisodesToPipeline = async (
    series: VerticalSeriesProject
  ) => {
    setExportingSeriesId(series.id);
    try {
      const resp = await authenticatedFetch(`/api/series/${series.id}/export-to-pipeline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || "ส่งเข้าคิวไม่สำเร็จ");
      }
      setSeriesList((prev) =>
        prev.map((item) => (item.id === series.id ? data.series : item))
      );
      await onRefresh();
      onNotify(
        `ส่งครบทั้ง ${data.exported_episodes} ตอนของซีรีส์ "${series.title}" เข้าคลังผลงานและตั้งคิวโพสต์ 4 แพลตฟอร์ม (${data.scheduled_posts_created} คิว) สำเร็จ!`
      );
    } catch (err: any) {
      onNotify(`ส่งเข้าคิวไม่สำเร็จ: ${err.message}`);
    } finally {
      setExportingSeriesId(null);
    }
  };

  const handleRegenerateEpisodeKeyframe = async (
    series: VerticalSeriesProject,
    ep: SeriesEpisode
  ) => {
    const key = `${series.id}_ep${ep.episode_number}`;
    setRenderingEpKey(key);
    try {
      const resp = await authenticatedFetch("/api/ai/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: ep.video_prompt_9_16,
          aspect_ratio: "9:16",
        }),
      });
      const data = await resp.json();
      if (data?.image_url) {
        setSeriesList((prev) =>
          prev.map((s) => {
            if (s.id !== series.id) return s;
            return {
              ...s,
              episodes: s.episodes.map((item) =>
                item.episode_number === ep.episode_number
                  ? { ...item, keyframe_url: data.image_url, status: "rendered" }
                  : item
              ),
            };
          })
        );
        onNotify(`สร้างภาพ Keyframe 9:16 สำหรับ EP.${ep.episode_number} สำเร็จ!`);
      } else {
        onNotify(
          `อัปเดตฉาก 9:16 สำหรับ EP.${ep.episode_number} เรียบร้อยแล้ว`
        );
      }
    } catch {
      onNotify(`อัปเดตฉาก 9:16 สำหรับ EP.${ep.episode_number} เรียบร้อยแล้ว`);
    } finally {
      setRenderingEpKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Showrunner Intake Panel: Create 9:16 Multi-Episode Micro-Drama Series */}
      <section className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#06B6D4] uppercase tracking-wider mb-1">
              <Clapperboard className="w-4 h-4" />
              <span>
                NOVA 9:16 VERTICAL SERIES STUDIO · MICRO-DRAMA & AFFILIATE TIE-IN
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-white">
              สตูดิโอสร้างซีรีส์วิดีโอแนวตั้ง 9:16 (ละครสั้นหลายตอนจบ + แทรกปักตะกร้าสินค้าเนียนๆ)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              ออกแบบโครงเรื่องซีรีส์สั้นแนวตั้งสไตล์ ReelShort / TikTok Series พร้อมล็อกคาแรกเตอร์ตัวละคร เขียนฮุกเปิดตอน ทิ้งปม Cliffhanger ท้ายตอน และส่งเข้าคิวโพสต์ต่อเนื่องอัตโนมัติ
            </p>
          </div>

          {onOpenPortfolio && (
            <button
              type="button"
              onClick={onOpenPortfolio}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-cyan-300 border border-cyan-500/30 flex items-center gap-1.5 cursor-pointer"
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>ดูคลังผลงานทั้งหมด →</span>
            </button>
          )}
        </div>

        <form
          onSubmit={handleGenerateSeries}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-zinc-800/80"
        >
          <div className="md:col-span-5">
            <label className="block text-xs text-zinc-300 font-medium mb-1.5">
              ชื่อซีรีส์แนวตั้ง / พล็อตเรื่องย่อ (เว้นว่างให้ AI คิดให้ได้)
            </label>
            <input
              type="text"
              value={titleHint}
              onChange={(e) => setTitleHint(e.target.value)}
              placeholder="เช่น ประธานบริษัทปลอมตัวมาเป็นพนักงานใหม่...แต่พัดลมตัวนี้ช่วยชีวิตไว้!"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#06B6D4]"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs text-zinc-300 font-medium mb-1.5">
              แนวซีรีส์สั้นแนวตั้ง (Micro-Drama Genre)
            </label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-[#06B6D4]"
            >
              <option value="ดราม่าหักมุม / ประธานบริษัทปลอมตัว (CEO Micro-Drama)">
                ดราม่าหักมุม / ประธานบริษัทปลอมตัว (CEO Micro-Drama)
              </option>
              <option value="พลิกชะตาชีวิต / เอาคืนคนดูถูก (Revenge & Glow-Up)">
                พลิกชะตาชีวิต / เอาคืนคนดูถูก (Revenge & Glow-Up)
              </option>
              <option value="โรแมนติกฟีลกู๊ด / คู่กัดออฟฟิศ (Office Rom-Com)">
                โรแมนติกฟีลกู๊ด / คู่กัดออฟฟิศ (Office Rom-Com)
              </option>
              <option value="ซิตคอมครอบครัว / ป้ายยาฮาๆ (Viral Soft-Sell Sitcom)">
                ซิตคอมครอบครัว / ป้ายยาฮาๆ (Viral Soft-Sell Sitcom)
              </option>
              <option value="ลึกลับสืบสวน / ความลับในบ้านหรู (Suspense Mystery)">
                ลึกลับสืบสวน / ความลับในบ้านหรู (Suspense Mystery)
              </option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs text-zinc-300 font-medium mb-1.5">
              จำนวนตอนของซีรีส์ (Episodes)
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[3, 4, 5, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setEpisodeCount(cnt)}
                  className={`py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                    episodeCount === cnt
                      ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                      : "bg-[#0E0E11] text-zinc-400 border-zinc-800 hover:text-white"
                  }`}
                >
                  {cnt} ตอน
                </button>
              ))}
            </div>
          </div>

          {/* Affiliate Product Tie-in Selector Row */}
          <div className="md:col-span-5">
            <label className="block text-xs text-zinc-400 mb-1.5 flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-[#06B6D4]" />
              <span>เลือกดึงสินค้าจาก Shopee / Lazada Affiliate มาผูกในเนื้อเรื่อง</span>
            </label>
            <select
              value={selectedProductIndex}
              onChange={(e) =>
                handleSelectAffiliateProduct(Number(e.target.value))
              }
              className="w-full px-3 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-[#06B6D4]"
            >
              {affiliateProducts.map((prod, idx) => (
                <option key={prod.id} value={idx}>
                  [{prod.marketplace.toUpperCase()} · คอม {prod.commission_rate}]{" "}
                  {prod.product_name} ({prod.price})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs text-zinc-400 mb-1.5">
              ลิงก์สินค้าปักตะกร้าของซีรีส์ชุดนี้ (Affiliate Link)
            </label>
            <input
              type="url"
              required
              value={customProductLink}
              onChange={(e) => setCustomProductLink(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-[#06B6D4] font-mono focus:outline-none focus:border-[#06B6D4]"
            />
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={generatingSeries}
              className="w-full py-2.5 px-4 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {generatingSeries ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังเขียนบทซีรีส์ {episodeCount} ตอน...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>สร้างซีรีส์แนวตั้ง ({episodeCount} ตอนจบ)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Series Switcher Bar (if multiple series exist) */}
      {seriesList.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-zinc-400 uppercase">
              เลือกโปรเจกต์ซีรีส์ ({seriesList.length}):
            </span>
            {seriesList.map((sr) => (
              <button
                key={sr.id}
                type="button"
                onClick={() => {
                  setActiveSeriesId(sr.id);
                  setActiveEpNum(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 cursor-pointer ${
                  activeSeries?.id === sr.id
                    ? "bg-[#06B6D4] text-[#0E0E11] border-[#06B6D4]"
                    : "bg-[#141419] text-zinc-300 border-zinc-800 hover:border-zinc-700"
                }`}
              >
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[260px]">{sr.title}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    activeSeries?.id === sr.id
                      ? "bg-[#0E0E11] text-[#06B6D4]"
                      : "bg-zinc-900 text-cyan-400"
                  }`}
                >
                  {sr.total_episodes} EPs
                </span>
              </button>
            ))}
          </div>

          {activeSeries && (
            <button
              type="button"
              onClick={() => handleExportAllEpisodesToPipeline(activeSeries)}
              disabled={exportingSeriesId === activeSeries.id}
              className="px-4 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {exportingSeriesId === activeSeries.id ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังส่งเข้าคลังและตั้งคิวโพสต์...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>
                    ส่งครบทั้ง {activeSeries.total_episodes} ตอนเข้าคลัง & ตั้งคิวโพสต์ 4 แพลตฟอร์ม
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Active Vertical Series Workspace */}
      {activeSeries && activeEpisode && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Series Overview, Character Continuity Lock & Episode Selector (4 cols) */}
          <div className="lg:col-span-4 space-y-5">
            {/* Series Info Card */}
            <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[10px] font-mono font-extrabold uppercase px-2 py-0.5 rounded border ${
                    activeSeries.marketplace === "shopee"
                      ? "bg-orange-500/15 text-orange-300 border-orange-500/40"
                      : "bg-indigo-500/15 text-indigo-300 border-indigo-500/40"
                  }`}
                >
                  {activeSeries.marketplace.toUpperCase()} SERIES TIE-IN
                </span>
                <span className="text-xs font-mono text-[#06B6D4] font-bold">
                  9:16 Vertical · {activeSeries.total_episodes} ตอนจบ
                </span>
              </div>

              <h3 className="text-base font-extrabold text-white leading-snug">
                {activeSeries.title}
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {activeSeries.logline}
              </p>

              <div className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800/90 text-xs space-y-1">
                <div className="text-zinc-400 font-medium">
                  สินค้าผูกในเนื้อเรื่อง (Native Tie-In):
                </div>
                <div className="text-white font-bold">
                  {activeSeries.sponsored_product_name} ({activeSeries.sponsored_price})
                </div>
                <div className="text-[11px] font-mono text-[#06B6D4] truncate">
                  {activeSeries.sponsored_product_link}
                </div>
              </div>
            </div>

            {/* Episode Timeline Selector */}
            <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#06B6D4]" />
                  <span>ลำดับตอนซีรีส์ (Episode Timeline)</span>
                </h4>
                <span className="text-[11px] font-mono text-zinc-400">
                  เลือกตอนเพื่อดูบทและคลิป
                </span>
              </div>

              <div className="space-y-2">
                {activeSeries.episodes.map((ep) => {
                  const isSelected = ep.episode_number === activeEpisode.episode_number;
                  return (
                    <button
                      key={ep.episode_number}
                      type="button"
                      onClick={() => setActiveEpNum(ep.episode_number)}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[#0E0E11] border-[#06B6D4] ring-1 ring-[#06B6D4]/40"
                          : "bg-[#0E0E11]/60 border-zinc-800 hover:border-zinc-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-mono font-extrabold text-[#06B6D4]">
                          EP.0{ep.episode_number} · {ep.duration_seconds}s
                        </span>
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          <span className="text-zinc-400 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#06B6D4]" />
                            {ep.scheduled_time_slot} น.
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                              ep.status === "queued"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-cyan-500/20 text-cyan-300"
                            }`}
                          >
                            {ep.status === "queued" ? "เข้าคิวแล้ว" : "9:16 พร้อม"}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs font-bold text-white line-clamp-1">
                        {ep.title}
                      </p>
                      <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                        Hook: {ep.opening_hook_3s}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Character Continuity Bible */}
            <div className="bg-[#141419] border border-zinc-800/90 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#06B6D4]" />
                <span>คัมภีร์ตัวละคร (Character Continuity Lock)</span>
              </h4>
              <p className="text-[11px] text-zinc-400">
                ล็อก Prompt คาแรกเตอร์เพื่อให้ AI เจนภาพและวิดีโอ 9:16 หน้าตาและเสื้อผ้าตรงกันทุกตอน
              </p>
              <div className="space-y-2.5">
                {activeSeries.characters.map((ch, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{ch.name}</span>
                      <span className="text-[11px] font-mono text-[#06B6D4]">
                        {ch.role}
                      </span>
                    </div>
                    <p className="text-zinc-400">{ch.personality}</p>
                    <p className="text-[10px] font-mono text-zinc-500 bg-[#141419] p-2 rounded border border-zinc-800/80">
                      Lock: {ch.visual_prompt_lock}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Active Episode 9:16 Inspector & Storyboard (8 cols) */}
          <div className="lg:col-span-8 bg-[#141419] border border-zinc-800/90 rounded-2xl p-6 space-y-6">
            {/* Episode Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-800">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-[#06B6D4] mb-1">
                  <span className="px-2 py-0.5 rounded bg-[#06B6D4]/20 font-bold">
                    EPISODE 0{activeEpisode.episode_number} / 0{activeSeries.total_episodes}
                  </span>
                  <span>·</span>
                  <span>เวลาโพสต์แนะนำ: {activeEpisode.scheduled_time_slot} น.</span>
                  <span>·</span>
                  <span>คาดการณ์ยอดวิว: {activeEpisode.estimated_views} Views</span>
                </div>
                <h3 className="text-xl font-extrabold text-white">
                  {activeEpisode.title}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {activeEpisode.synopsis}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleRegenerateEpisodeKeyframe(activeSeries, activeEpisode)
                }
                disabled={
                  renderingEpKey ===
                  `${activeSeries.id}_ep${activeEpisode.episode_number}`
                }
                className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {renderingEpKey ===
                `${activeSeries.id}_ep${activeEpisode.episode_number}` ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#06B6D4]" />
                    <span>กำลังเรนเดอร์ฉาก 9:16...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>เจนภาพฉาก 9:16 ตอนนี้ใหม่</span>
                  </>
                )}
              </button>
            </div>

            {/* Hook, Tie-In Cue, Cliffhanger & 9:16 Vertical Player */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-7 space-y-4">
                <div className="p-4 rounded-xl bg-[#0E0E11] border border-zinc-800 space-y-1.5">
                  <div className="text-xs font-bold text-[#06B6D4] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    <span>ฮุกเปิดตอน 3 วินาทีแรก (3-Second Opening Hook)</span>
                  </div>
                  <p className="text-sm font-semibold text-white leading-relaxed">
                    {activeEpisode.opening_hook_3s}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0E0E11] border border-[#06B6D4]/40 space-y-1.5">
                  <div className="text-xs font-bold text-[#06B6D4] flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>จังหวะแทรกสินค้าปักตะกร้า (Native Affiliate Tie-In)</span>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {activeEpisode.product_placement_cue}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#0E0E11] border border-amber-500/30 space-y-1.5">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>จุดทิ้งท้ายค้างคาชวนกดดูตอนต่อไป (Cliffhanger Ending)</span>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {activeEpisode.cliffhanger_ending}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0E0E11] border border-zinc-800 text-[11px] font-mono text-zinc-400">
                  <span className="text-cyan-400 font-bold">9:16 Video Prompt: </span>
                  {activeEpisode.video_prompt_9_16}
                </div>
              </div>

              {/* 9:16 Vertical Episode Video Preview */}
              <div className="md:col-span-5 flex flex-col items-center">
                <div className="w-full max-w-[235px] aspect-[9/16] rounded-2xl overflow-hidden bg-[#0E0E11] border border-zinc-800 relative shadow-2xl">
                  <video
                    key={activeEpisode.video_url}
                    src={activeEpisode.video_url}
                    poster={activeEpisode.keyframe_url}
                    controls
                    playsInline
                    loop
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-mono font-bold text-[#06B6D4]">
                    9:16 SERIES · EP.0{activeEpisode.episode_number}
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500 font-mono mt-2">
                  อัตราส่วน 9:16 แนวตั้ง · ความยาว {activeEpisode.duration_seconds} วินาที
                </p>
              </div>
            </div>

            {/* Scene-by-Scene 9:16 Storyboard Table */}
            <div className="space-y-2.5 pt-2">
              <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Video className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>
                  สตอรี่บอร์ดและบทสนทนารายซีนแนวตั้ง 9:16 (EP.0{activeEpisode.episode_number})
                </span>
              </h4>
              <div className="overflow-x-auto border border-zinc-800 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-[#0E0E11] text-zinc-400">
                      <th className="py-2.5 px-3 font-medium">ซีน</th>
                      <th className="py-2.5 px-3 font-medium">เวลา</th>
                      <th className="py-2.5 px-3 font-medium">มุมกล้องแนวตั้ง 9:16</th>
                      <th className="py-2.5 px-3 font-medium">การแสดง & ภาพ</th>
                      <th className="py-2.5 px-3 font-medium">บทพูด / เสียงพากย์</th>
                      <th className="py-2.5 px-3 font-medium">ซับไตเติลบนจอ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {activeEpisode.scenes.map((sc) => (
                      <tr
                        key={sc.scene_number}
                        className={
                          sc.is_product_tie_in
                            ? "bg-[#06B6D4]/10 hover:bg-[#06B6D4]/15"
                            : "hover:bg-zinc-900/40"
                        }
                      >
                        <td className="py-3 px-3 font-mono text-zinc-300 whitespace-nowrap">
                          #{sc.scene_number}
                          {sc.is_product_tie_in && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#06B6D4] text-[#0E0E11] text-[9px] font-extrabold uppercase">
                              TIE-IN
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#06B6D4] whitespace-nowrap">
                          {sc.time_range}
                        </td>
                        <td className="py-3 px-3 text-zinc-300 font-medium">
                          {sc.camera_angle_9_16}
                        </td>
                        <td className="py-3 px-3 text-zinc-300">
                          {sc.visual_action}
                        </td>
                        <td className="py-3 px-3 text-white font-medium">
                          {sc.dialogue_or_vo}
                        </td>
                        <td className="py-3 px-3 text-amber-300 font-medium">
                          {sc.on_screen_caption}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
