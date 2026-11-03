import { authenticatedFetch } from "../services/apiClient";
import React, { useState, useEffect, useCallback } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Clock,
  Server,
  GitBranch,
  Database,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Zap,
  X,
  Download,
} from "lucide-react";

export interface HealthIssue {
  id: string;
  source: "API_LATENCY" | "BACKGROUND_SYNC" | "DATABASE_STATE" | "CHANNEL_AUTH";
  severity: "critical" | "warning" | "healthy";
  title: string;
  latencyMs?: number;
  errorCode?: string;
  detail: string;
  timestamp: string;
}

interface SystemHealthMonitorProps {
  onNotify?: (msg: string) => void;
}

export const SystemHealthMonitor: React.FC<SystemHealthMonitorProps> = ({
  onNotify,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [avgLatencyMs, setAvgLatencyMs] = useState<number>(42);
  const [lastSyncStatus, setLastSyncStatus] = useState<"ok" | "failed">("ok");
  const [lastCheckedAt, setLastCheckedAt] = useState<string>(
    new Date().toLocaleTimeString()
  );
  const [issues, setIssues] = useState<HealthIssue[]>([]);
  const [simulateStress, setSimulateStress] = useState<boolean>(false);

  const runHealthCheck = useCallback(
    async (stressMode = simulateStress) => {
      setIsChecking(true);
      const detectedIssues: HealthIssue[] = [];
      const nowStr = new Date().toLocaleTimeString();

      try {
        // 1. Measure API & Git Sync Endpoint Latency
        const t0 = performance.now();
        const gitResp = await authenticatedFetch("/api/git/status");
        const gitLatency = Math.round(performance.now() - t0);
        const gitData = await gitResp.json().catch(() => null);

        // 2. Measure MCP Infrastructure Endpoint Latency
        const t1 = performance.now();
        const mcpResp = await authenticatedFetch("/api/mcp/fly");
        const mcpLatency = Math.round(performance.now() - t1);

        const computedLatency = stressMode
          ? Math.max(680, gitLatency + 640)
          : Math.round((gitLatency + mcpLatency) / 2);

        setAvgLatencyMs(computedLatency);

        // Flag High API Latency
        if (computedLatency > 300 || !mcpResp.ok) {
          detectedIssues.push({
            id: "issue-latency-high",
            source: "API_LATENCY",
            severity: computedLatency > 600 ? "critical" : "warning",
            title: `High API Latency Detected (${computedLatency} ms)`,
            latencyMs: computedLatency,
            errorCode: "ERR_API_LATENCY_THRESHOLD_EXCEEDED",
            detail: `End-to-end REST & MCP gateway response time (${computedLatency} ms) exceeded the 300 ms SLA target. Check upstream worker load or network congestion.`,
            timestamp: nowStr,
          });
        } else {
          detectedIssues.push({
            id: "issue-latency-ok",
            source: "API_LATENCY",
            severity: "healthy",
            title: `API Gateway Latency Nominal (${computedLatency} ms)`,
            latencyMs: computedLatency,
            detail: `REST & MCP endpoints responding within optimal SLA (< 300 ms).`,
            timestamp: nowStr,
          });
        }

        // Flag Background Sync / Git State Issues
        if (stressMode || !gitResp.ok || !gitData?.git) {
          setLastSyncStatus("failed");
          detectedIssues.push({
            id: "issue-sync-failed",
            source: "BACKGROUND_SYNC",
            severity: "critical",
            title: "Background Git State Sync Failed",
            errorCode: "ERR_GIT_SYNC_EXIT_128",
            detail:
              "Periodic 30-minute background synchronization encountered a lock contention or unreachable upstream ref on server/data/core_state.json.",
            timestamp: nowStr,
          });
        } else {
          setLastSyncStatus("ok");
          detectedIssues.push({
            id: "issue-sync-ok",
            source: "BACKGROUND_SYNC",
            severity: "healthy",
            title: `Background Git Sync Active (${gitData.git.branch}@${gitData.git.commit_hash})`,
            detail: `Local database snapshot is synchronized with Git (${gitData.git.tracked_files_count} tracked files).`,
            timestamp: nowStr,
          });
        }

        // Check Persistence Fallback Warning
        if (gitData?.persistence && !gitData.persistence.configured) {
          detectedIssues.push({
            id: "issue-db-fallback",
            source: "DATABASE_STATE",
            severity: "warning",
            title: "Supabase Cloud Unconfigured (Using Local Git Fallback)",
            errorCode: "WARN_SUPABASE_ENV_MISSING",
            detail:
              "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not detected. System is safely persisting state to local git-tracked JSON snapshot (server/data/core_state.json).",
            timestamp: nowStr,
          });
        }
      } catch (err: any) {
        setLastSyncStatus("failed");
        detectedIssues.push({
          id: "issue-network-err",
          source: "BACKGROUND_SYNC",
          severity: "critical",
          title: "Telemetry Probe & Background Sync Unreachable",
          errorCode: "ERR_NETWORK_PROBE_FAILED",
          detail:
            err?.message ||
            "Failed to reach backend health endpoints (/api/git/status).",
          timestamp: nowStr,
        });
      } finally {
        setIssues(detectedIssues);
        setLastCheckedAt(nowStr);
        setIsChecking(false);
      }
    },
    [simulateStress]
  );

  useEffect(() => {
    runHealthCheck(simulateStress);
    const interval = setInterval(() => {
      runHealthCheck(simulateStress);
    }, 20000);
    return () => clearInterval(interval);
  }, [runHealthCheck, simulateStress]);

  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;

  const handleExportReport = () => {
    const reportPayload = {
      generated_at: new Date().toISOString(),
      service_node: "PROJECT NOVA // VOOM Service Node #07",
      summary: {
        overall_status:
          criticalCount > 0
            ? "CRITICAL"
            : warningCount > 0
            ? "WARNING"
            : "HEALTHY",
        average_api_latency_ms: avgLatencyMs,
        background_git_sync_status: lastSyncStatus,
        critical_issues_count: criticalCount,
        warning_issues_count: warningCount,
        fault_simulation_active: simulateStress,
        last_telemetry_probe: lastCheckedAt,
      },
      issues,
    };

    const blob = new Blob([JSON.stringify(reportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nova-system-health-report-${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onNotify?.("ส่งออกรายงานสุขภาพระบบ (JSON Health Report) สำเร็จ");
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 left-6 z-50">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className={`px-4 py-2.5 rounded-full border shadow-2xl flex items-center gap-2.5 text-xs font-mono font-bold transition-all cursor-pointer ${
            criticalCount > 0
              ? "bg-rose-950/95 border-rose-500 text-rose-200 shadow-rose-500/20"
              : warningCount > 0
              ? "bg-amber-950/95 border-amber-500/80 text-amber-200"
              : "bg-[#141419]/95 border-[#06B6D4]/60 text-[#06B6D4]"
          }`}
        >
          <Activity className="w-4 h-4 animate-pulse" />
          <span>System Health Monitor</span>
          <span className="px-1.5 py-0.5 rounded bg-black/50 text-[10px]">
            {avgLatencyMs}ms
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative z-30 bg-[#10121A]/95 backdrop-blur-xl border border-zinc-800/90 rounded-2xl shadow-2xl overflow-hidden">
      {/* Top Status Strip */}
      <div
        className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-4 ${
          criticalCount > 0
            ? "bg-rose-950/30 border-rose-500/40"
            : warningCount > 0
            ? "bg-amber-950/20 border-amber-500/30"
            : "bg-cyan-950/20 border-cyan-500/30"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                criticalCount > 0
                  ? "bg-rose-500 animate-ping"
                  : warningCount > 0
                  ? "bg-amber-400 animate-pulse"
                  : "bg-emerald-400"
              }`}
            />
            <span className="text-xs font-mono font-extrabold tracking-wider uppercase text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#06B6D4]" />
              <span>NOVA SYSTEM HEALTH MONITOR OVERLAY</span>
            </span>
          </div>

          {/* Visual Status Badges */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span
              className={`px-2 py-0.5 rounded border font-bold ${
                avgLatencyMs > 300
                  ? "bg-rose-500/20 border-rose-500/50 text-rose-300"
                  : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              }`}
            >
              API Latency: {avgLatencyMs} ms
            </span>

            <span
              className={`px-2 py-0.5 rounded border font-bold ${
                lastSyncStatus === "failed"
                  ? "bg-rose-500/20 border-rose-500/50 text-rose-300"
                  : "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
              }`}
            >
              Background Sync: {lastSyncStatus === "failed" ? "FAILED" : "SYNCED"}
            </span>

            {criticalCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-rose-500 text-slate-950 font-extrabold">
                {criticalCount} CRITICAL
              </span>
            )}
            {warningCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold">
                {warningCount} WARNING
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportReport}
            className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-[#06B6D4]/15 hover:bg-[#06B6D4]/25 text-[#06B6D4] border border-[#06B6D4]/40 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>Export Report</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !simulateStress;
              setSimulateStress(next);
              runHealthCheck(next);
              onNotify?.(
                next
                  ? "เปิดโหมดจำลองปัญหาประสิทธิภาพ (Simulated High Latency & Sync Error)"
                  : "กลับสู่โหมดตรวจสอบสถานะระบบตามปกติ"
              );
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
              simulateStress
                ? "bg-rose-500/20 border-rose-500 text-rose-300"
                : "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-cyan-400"
            }`}
          >
            {simulateStress ? "Disable Fault Sim" : "Simulate Faults"}
          </button>

          <button
            type="button"
            onClick={() => runHealthCheck(simulateStress)}
            disabled={isChecking}
            className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw
              className={`w-3 h-3 text-[#06B6D4] ${
                isChecking ? "animate-spin" : ""
              }`}
            />
            <span>Probe Now</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 cursor-pointer"
            title={isExpanded ? "ย่อหน้าต่าง" : "ขยายหน้าต่าง"}
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-rose-400 border border-zinc-800 cursor-pointer"
            title="ซ่อนมอนิเตอร์ไว้ที่มุมซ้ายล่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Expanded Diagnostic Details */}
      {isExpanded && (
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {issues.map((item) => {
              const isCrit = item.severity === "critical";
              const isWarn = item.severity === "warning";
              return (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                    isCrit
                      ? "bg-rose-950/20 border-rose-500/50"
                      : isWarn
                      ? "bg-amber-950/15 border-amber-500/40"
                      : "bg-[#0E0E11] border-zinc-800"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        {isCrit ? (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        ) : isWarn ? (
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        <span>{item.title}</span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                        {item.timestamp}
                      </span>
                    </div>

                    <p className="text-[11px] text-zinc-300 mt-1.5 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>

                  {item.errorCode && (
                    <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[10px] font-mono">
                      <span
                        className={
                          isCrit
                            ? "text-rose-400 font-semibold"
                            : "text-amber-300 font-semibold"
                        }
                      >
                        CODE: {item.errorCode}
                      </span>
                      <span className="text-zinc-500">SOURCE: {item.source}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 pt-1">
            <span>
              Last Telemetry Probe: {lastCheckedAt} · Auto-refresh interval: 20s
            </span>
            <span>
              SLA Thresholds: API Latency &lt; 300ms · Git Sync Interval: 30m
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
