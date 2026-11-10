import React, { useEffect, useState } from "react";
import { AlertTriangle, Clapperboard, Film, FolderKanban } from "lucide-react";
import { authenticatedFetch } from "../services/apiClient";

interface SeriesEpisodeRecord {
  episode_number?: number;
  title?: string;
  synopsis?: string;
  status?: string;
  video_url?: string;
  keyframe_url?: string;
  scheduled_time_slot?: string;
}

interface VerticalSeriesRecord {
  id: string;
  title?: string;
  genre?: string;
  logline?: string;
  target_audience?: string;
  total_episodes?: number;
  created_date?: string;
  episodes?: SeriesEpisodeRecord[];
}

interface VerticalSeriesStudioProps {
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenPortfolio?: () => void;
}

/**
 * Read-only series record inspector.
 * No NOVA/Firebase persistence, AI generation, keyframe creation, rendering, or export.
 */
export const VerticalSeriesStudio: React.FC<VerticalSeriesStudioProps> = ({
  onRefresh,
  onNotify,
  onOpenPortfolio,
}) => {
  const [seriesList, setSeriesList] = useState<VerticalSeriesRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSeries = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await authenticatedFetch("/api/series");
      if (!response.ok) {
        setSeriesList([]);
        onNotify("Series API is unavailable; no sample series were substituted.");
        return;
      }
      const data = await response.json();
      setSeriesList(Array.isArray(data?.series) ? data.series : []);
    } catch {
      setSeriesList([]);
      onNotify("Unable to load series records from the API.");
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadSeries();
  }, [loadSeries]);

  const refresh = async () => {
    await loadSeries();
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-500/30 bg-amber-950/10 p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-sm font-bold text-amber-200">Vertical Series Studio · Read Only</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              การสร้างซีรีส์, AI script, keyframe, video rendering และ export ถูกปิดใช้งาน
              ไม่มีการบันทึกข้อมูลไปยัง NOVA/Firebase; หน้านี้อ่านเฉพาะ series records จาก Affiliate API
            </p>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-[#141419] p-5">
        <div className="flex items-center gap-3">
          <Clapperboard className="h-5 w-5 text-zinc-400" />
          <div>
            <h3 className="text-base font-bold text-white">Series Records</h3>
            <p className="text-xs text-zinc-500">API returned {seriesList.length} record(s) · generation unavailable</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void refresh()} disabled={loading} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 disabled:opacity-50">
            {loading ? "Loading…" : "Refresh records"}
          </button>
          {onOpenPortfolio && (
            <button type="button" onClick={onOpenPortfolio} className="flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300">
              <FolderKanban className="h-3.5 w-3.5" /> Portfolio
            </button>
          )}
        </div>
      </section>

      {loading ? (
        <div className="rounded-xl border border-zinc-800 bg-[#141419] p-8 text-center text-xs text-zinc-500">Loading series records…</div>
      ) : seriesList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-700 bg-[#141419] p-8 text-center">
          <Film className="mx-auto mb-3 h-8 w-8 text-zinc-600" />
          <p className="text-sm font-semibold text-zinc-300">No series records returned by the Affiliate API</p>
          <p className="mt-1 text-xs text-zinc-500">ไม่มีการสร้างตัวละคร ตอน หรือยอดวิวคาดการณ์ตัวอย่าง</p>
        </div>
      ) : (
        <div className="space-y-3">
          {seriesList.map((series) => (
            <article key={series.id} className="rounded-2xl border border-zinc-800 bg-[#141419] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-white">{series.title || "Series title unavailable"}</h3>
                  <p className="mt-1 text-xs text-zinc-500">{series.genre || "Genre not provided"} · {series.id}</p>
                  {series.logline && <p className="mt-2 text-xs leading-relaxed text-zinc-400">{series.logline}</p>}
                </div>
                <span className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-2.5 py-1 text-[10px] font-semibold text-amber-300">
                  API RECORD · UNVERIFIED
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-lg bg-zinc-900/60 p-3">
                  <p className="text-zinc-500">Episodes</p>
                  <p className="mt-1 font-semibold text-zinc-200">{series.episodes?.length ?? 0}</p>
                </div>
                <div className="rounded-lg bg-zinc-900/60 p-3">
                  <p className="text-zinc-500">Target audience</p>
                  <p className="mt-1 text-zinc-200">{series.target_audience || "Not provided"}</p>
                </div>
                <div className="rounded-lg bg-zinc-900/60 p-3">
                  <p className="text-zinc-500">Created</p>
                  <p className="mt-1 text-zinc-200">{series.created_date || "Not provided"}</p>
                </div>
              </div>

              {series.episodes && series.episodes.length > 0 && (
                <div className="mt-4 space-y-2">
                  {series.episodes.map((episode, index) => (
                    <div key={episode.episode_number ?? index} className="rounded-lg border border-zinc-800 bg-[#0E0E11] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-zinc-200">
                          Episode {episode.episode_number ?? index + 1}: {episode.title || "Title unavailable"}
                        </p>
                        <span className="text-[10px] text-amber-300">API status · {episode.status || "unverified"}</span>
                      </div>
                      {episode.synopsis && <p className="mt-2 text-xs leading-relaxed text-zinc-500">{episode.synopsis}</p>}
                      <p className="mt-2 text-[10px] text-zinc-600">
                        {episode.video_url ? "Video URL stored · not verified" : "No verified video asset"}
                        {episode.keyframe_url ? " · Keyframe URL stored · not verified" : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
