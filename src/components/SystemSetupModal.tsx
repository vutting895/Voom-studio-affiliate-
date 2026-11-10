import React, { useCallback, useEffect, useState } from "react";
import {
  X,
  RefreshCw,
  Sparkles,
  ShoppingBag,
  Database,
  ShieldAlert,
  AlertTriangle,
} from "lucide-react";
import { authenticatedFetch } from "../services/apiClient";

interface SystemSetupStatusResponse {
  ok: boolean;
  checked_at: string;
  modules: {
    gemini_ai: {
      configured: boolean;
      status: string;
      models_verified: boolean;
      note: string;
    };
    marketplace_affiliate: {
      configured: boolean;
      status: string;
      pulled_products_count: number;
      note: string;
    };
    supabase_persistence: {
      configured: boolean;
      reachable: boolean;
      status: string;
      note: string;
    };
    social_safety_gate: {
      configured: boolean;
      status: string;
      publishing_enabled: boolean;
      auto_post_forced_false: boolean;
      note: string;
    };
  };
  counts: {
    video_projects: number;
    vertical_series: number;
    scheduled_posts: number;
    affiliate_products: number;
  };
}

interface SystemSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onRefreshAll?: () => Promise<void>;
}

/**
 * Read-only integration status. No Firebase, credential entry, Affiliate ID mutation,
 * .env export, or runtime configuration write is exposed from this modal.
 */
export const SystemSetupModal: React.FC<SystemSetupModalProps> = ({
  isOpen,
  onClose,
  onNotify,
  onRefreshAll,
}) => {
  const [statusData, setStatusData] = useState<SystemSetupStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const fetchSetupStatus = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await authenticatedFetch("/api/system/setup-status");
      if (!response.ok) {
        throw new Error("Setup status API is unavailable.");
      }
      const data = await response.json() as SystemSetupStatusResponse;
      if (!data?.ok || !data.modules || !data.counts) {
        throw new Error("Setup status response is incomplete.");
      }
      setStatusData(data);
      if (onRefreshAll) await onRefreshAll();
    } catch (error) {
      setStatusData(null);
      const message = error instanceof Error ? error.message : "Unable to load setup status.";
      setLoadError(message);
      onNotify(message);
    } finally {
      setLoading(false);
    }
  }, [onNotify, onRefreshAll]);

  useEffect(() => {
    if (isOpen) void fetchSetupStatus();
  }, [isOpen, fetchSetupStatus]);

  if (!isOpen) return null;

  const modules = statusData?.modules;
  const cards = [
    {
      title: "Gemini AI",
      icon: Sparkles,
      status: modules?.gemini_ai.status || "not_checked",
      note: modules?.gemini_ai.note || "Provider status has not been checked.",
      configured: modules?.gemini_ai.configured || false,
    },
    {
      title: "Marketplace Affiliate",
      icon: ShoppingBag,
      status: modules?.marketplace_affiliate.status || "not_checked",
      note: modules?.marketplace_affiliate.note || "Marketplace provider is not connected.",
      configured: modules?.marketplace_affiliate.configured || false,
    },
    {
      title: "Supabase Persistence",
      icon: Database,
      status: modules?.supabase_persistence.status || "not_checked",
      note: modules?.supabase_persistence.note || "Persistence status has not been checked.",
      configured: modules?.supabase_persistence.configured || false,
    },
    {
      title: "Social Safety Gate",
      icon: ShieldAlert,
      status: modules?.social_safety_gate.status || "not_checked",
      note: modules?.social_safety_gate.note || "Publishing safety status has not been checked.",
      configured: modules?.social_safety_gate.configured || false,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md">
      <div className="my-8 w-full max-w-4xl overflow-hidden rounded-2xl border border-zinc-700 bg-[#141419] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 bg-[#0E0E11] p-5">
          <div>
            <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300">
              Affiliate Integration Status · Read Only
            </p>
            <h2 className="mt-1 text-lg font-extrabold text-white">System Setup & Readiness</h2>
            <p className="mt-1 text-xs text-zinc-500">No credentials or runtime configuration are changed from this screen.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void fetchSetupStatus()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 disabled:opacity-50">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button type="button" onClick={onClose} className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="max-h-[78vh] space-y-5 overflow-y-auto p-5">
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/10 p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="text-xs font-bold text-amber-200">Production readiness is not verified</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  API key presence is not provider authentication. Supabase reachability is not proof of schema, RLS,
                  tenant isolation, backup/restore, or production runtime readiness. OAuth and publishing remain disabled.
                </p>
              </div>
            </div>
          </div>

          {loadError && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{loadError}</div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-zinc-400" />
                      <h3 className="text-sm font-bold text-white">{card.title}</h3>
                    </div>
                    <span className="rounded-md border border-amber-500/30 bg-amber-950/20 px-2 py-1 text-[10px] font-semibold text-amber-300">
                      {card.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-zinc-400">{card.note}</p>
                  <p className="mt-2 text-[10px] text-zinc-600">
                    Configuration present: {card.configured ? "yes · not verified" : "no"}
                  </p>
                </div>
              );
            })}
          </div>

          {statusData && (
            <div className="rounded-xl border border-zinc-800 bg-[#0E0E11] p-4">
              <h3 className="text-xs font-bold text-zinc-300">API Record Counts · Not performance metrics</h3>
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  ["Video projects", statusData.counts.video_projects],
                  ["Vertical series", statusData.counts.vertical_series],
                  ["Scheduled posts", statusData.counts.scheduled_posts],
                  ["Affiliate products", statusData.counts.affiliate_products],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <p className="text-[10px] text-zinc-500">{label}</p>
                    <p className="mt-1 text-xl font-bold text-white">{value}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-zinc-600">
                Checked at: {new Date(statusData.checked_at).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
