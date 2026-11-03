import { authenticatedFetch } from "../services/apiClient";
import React, { useState, useEffect, useCallback } from "react";
import {
  Server,
  Shield,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  HardDrive,
  Globe,
  Activity,
  Lock,
  Play,
  FileText,
  Layers,
  Terminal,
  Unplug,
  GitBranch,
  Clock,
} from "lucide-react";

type ConnectionStatus = "Connected" | "Not Connected" | "Permission Denied";

interface AuditLogEntry {
  id: string;
  timestamp: string;
  tool_name: string;
  target_app: string;
  target_org: string;
  status: ConnectionStatus;
  http_status: number;
  latency_ms: number;
  detail: string;
}

interface DiagnosticItem {
  id: string;
  category: string;
  test_name: string;
  tool_name: string;
  target_scope: string;
  status: ConnectionStatus;
  expected_status: ConnectionStatus;
  passed: boolean;
  detail: string;
}

const ALLOWED_13_TOOLS = [
  "get_fly_context",
  "list_organizations",
  "get_organization",
  "list_apps",
  "get_app",
  "list_machines",
  "get_machine",
  "list_machine_events",
  "list_volumes",
  "get_volume",
  "list_app_secrets",
  "list_app_ips",
  "list_app_certificates",
] as const;

const POLICY_TEST_PRESETS: Array<{
  label: string;
  tool_name: string;
  args: Record<string, any>;
  kind: "allowed" | "blocked";
}> = [
  {
    label: "1. get_fly_context (Allowed Read-Only)",
    tool_name: "get_fly_context",
    args: {},
    kind: "allowed",
  },
  {
    label: "2. get_app (voom-studio-affiliate)",
    tool_name: "get_app",
    args: { app_name: "voom-studio-affiliate" },
    kind: "allowed",
  },
  {
    label: "3. list_machines (voom-studio-affiliate)",
    tool_name: "list_machines",
    args: { app_name: "voom-studio-affiliate" },
    kind: "allowed",
  },
  {
    label: "4. list_volumes (voom-studio-affiliate)",
    tool_name: "list_volumes",
    args: { app_name: "voom-studio-affiliate" },
    kind: "allowed",
  },
  {
    label: "5. list_app_secrets (Metadata Only)",
    tool_name: "list_app_secrets",
    args: { app_name: "voom-studio-affiliate" },
    kind: "allowed",
  },
  {
    label: "6. list_app_ips & list_app_certificates",
    tool_name: "list_app_ips",
    args: { app_name: "voom-studio-affiliate" },
    kind: "allowed",
  },
  {
    label: "7. [BLOCKED] get_machine_configuration (Sensitive Env/Files)",
    tool_name: "get_machine_configuration",
    args: { app_name: "voom-studio-affiliate", machine_id: "m_01" },
    kind: "blocked",
  },
  {
    label: "8. [BLOCKED] get_app (Unauthorized App ID)",
    tool_name: "get_app",
    args: { app_name: "unauthorized-other-app" },
    kind: "blocked",
  },
  {
    label: "9. [BLOCKED] get_organization (Unauthorized Org)",
    tool_name: "get_organization",
    args: { org_slug: "unauthorized-external-org" },
    kind: "blocked",
  },
  {
    label: "10. [BLOCKED] deploy_app / restart_machine / exec_machine",
    tool_name: "deploy_app",
    args: { app_name: "voom-studio-affiliate" },
    kind: "blocked",
  },
];

interface Props {
  onNotify?: (msg: string) => void;
}

export const FlyInfrastructureOverview: React.FC<Props> = ({ onNotify }) => {
  const [connectorState, setConnectorState] = useState<any>(null);
  const [overviewData, setOverviewData] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [diagnostics, setDiagnostics] = useState<{
    summary?: any;
    results: DiagnosticItem[];
    executed_at?: string;
  } | null>(null);

  const [authorizedOrgInput, setAuthorizedOrgInput] = useState("personal");
  const [selectedTool, setSelectedTool] = useState<string>("get_app");
  const [customAppArg, setCustomAppArg] = useState<string>("voom-studio-affiliate");
  const [customOrgArg, setCustomOrgArg] = useState<string>("personal");
  const [toolCallResult, setToolCallResult] = useState<any>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isRunningDiag, setIsRunningDiag] = useState(false);
  const [isCallingTool, setIsCallingTool] = useState(false);

  const [autoSyncGit, setAutoSyncGit] = useState<boolean>(() => {
    return localStorage.getItem("voom_auto_sync_git") === "true";
  });
  const [lastGitSyncTime, setLastGitSyncTime] = useState<string | null>(null);
  const [isSyncingGitState, setIsSyncingGitState] = useState<boolean>(false);

  useEffect(() => {
    localStorage.setItem("voom_auto_sync_git", String(autoSyncGit));
  }, [autoSyncGit]);

  const triggerGitSyncCheck = useCallback(async () => {
    setIsSyncingGitState(true);
    try {
      const resp = await authenticatedFetch("/api/git/sync-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await resp.json();
      if (data?.ok) {
        const timeStr = new Date().toLocaleTimeString();
        setLastGitSyncTime(timeStr);
        onNotify?.(`Auto-Sync with Git: ตรวจสอบและซิงค์ฐานข้อมูลหลักกับ Git สำเร็จ (${timeStr})`);
      }
    } catch {
      onNotify?.("Auto-Sync with Git: การซิงค์สถานะ Git ล้มเหลวชั่วคราว");
    } finally {
      setIsSyncingGitState(false);
    }
  }, [onNotify]);

  useEffect(() => {
    if (!autoSyncGit) return;
    const interval = setInterval(() => {
      triggerGitSyncCheck();
    }, 30 * 60 * 1000); // 30 minutes
    return () => clearInterval(interval);
  }, [autoSyncGit, triggerGitSyncCheck]);

  const statusBadge = (status: ConnectionStatus) => {
    if (status === "Connected") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono-tabular font-bold bg-[#06B6D4]/15 text-[#06B6D4] border border-[#06B6D4]/40">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Connected</span>
        </span>
      );
    }
    if (status === "Permission Denied") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono-tabular font-bold bg-rose-500/15 text-rose-400 border border-rose-500/40">
          <XCircle className="w-3.5 h-3.5" />
          <span>Permission Denied</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono-tabular font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">
        <AlertTriangle className="w-3.5 h-3.5" />
        <span>Not Connected</span>
      </span>
    );
  };

  const loadConnectorAndOverview = useCallback(async () => {
    setIsLoading(true);
    try {
      const [statusRes, overviewRes, logsRes] = await Promise.all([
        authenticatedFetch("/api/mcp/fly").then((r) => r.json()),
        authenticatedFetch("/api/mcp/fly/overview").then((r) => r.json()),
        authenticatedFetch("/api/mcp/fly/audit-logs").then((r) => r.json()),
      ]);
      setConnectorState(statusRes);
      if (statusRes?.authorized_org_slug) {
        setAuthorizedOrgInput(statusRes.authorized_org_slug);
        setCustomOrgArg(statusRes.authorized_org_slug);
      }
      setOverviewData(overviewRes);
      setAuditLogs(Array.isArray(logsRes?.logs) ? logsRes.logs : []);
    } catch {
      // Backend unreachable fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  const runDiagnostics = useCallback(async () => {
    setIsRunningDiag(true);
    try {
      const resp = await authenticatedFetch("/api/mcp/fly/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await resp.json();
      setDiagnostics({
        summary: data.summary,
        results: Array.isArray(data.results) ? data.results : [],
        executed_at: data.executed_at,
      });
      if (Array.isArray(data.recent_audit_logs)) {
        setAuditLogs(data.recent_audit_logs);
      }
      onNotify?.("รันการทดสอบ Fly.io Read-Only MCP Diagnostics ครบทุกหมวดหมู่เรียบร้อยแล้ว");
    } catch {
      // ignore
    } finally {
      setIsRunningDiag(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadConnectorAndOverview();
    runDiagnostics();

    const handleOAuthMessage = (event: MessageEvent) => {
      if (!event.origin.endsWith(".run.app") && !event.origin.includes("localhost")) {
        return;
      }
      if (event.data?.type === "OAUTH_AUTH_SUCCESS" && event.data?.provider === "fly-mcp") {
        loadConnectorAndOverview();
        runDiagnostics();
        onNotify?.(
          `อัปเดตสถานะ Fly.io MCP OAuth: ${event.data?.connection_status || "Not Connected"}`
        );
      }
    };
    window.addEventListener("message", handleOAuthMessage);
    return () => window.removeEventListener("message", handleOAuthMessage);
  }, [loadConnectorAndOverview, runDiagnostics, onNotify]);

  const handleStartOAuth = async () => {
    try {
      const origin = window.location.origin;
      const resp = await authenticatedFetch(`/api/mcp/fly/auth/url?origin=${encodeURIComponent(origin)}`);
      const data = await resp.json();
      if (data?.url) {
        window.open(data.url, "fly_mcp_oauth_popup", "width=620,height=740");
      }
      await loadConnectorAndOverview();
    } catch {
      onNotify?.("ไม่สามารถสร้างลิงก์ OAuth สำหรับ Fly MCP ได้");
    }
  };

  const handleVerifyOrUpdateOrg = async () => {
    setIsLoading(true);
    try {
      await authenticatedFetch("/api/mcp/fly/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          authorized_org_slug: authorizedOrgInput.trim() || "personal",
        }),
      });
      await loadConnectorAndOverview();
      await runDiagnostics();
      onNotify?.(`ตรวจสอบสถานะ OAuth และบันทึกขอบเขต Organization "${authorizedOrgInput}" แล้ว`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnectOAuth = async () => {
    setIsLoading(true);
    try {
      await authenticatedFetch("/api/mcp/fly/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disconnect" }),
      });
      await loadConnectorAndOverview();
      await runDiagnostics();
      onNotify?.("ตัดการเชื่อมต่อ Fly.io MCP และล้าง OAuth Token บน Server แล้ว");
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteToolTest = async (
    toolNameOverride?: string,
    argsOverride?: Record<string, any>
  ) => {
    setIsCallingTool(true);
    const toolToCall = toolNameOverride ?? selectedTool;
    const argsToSend = argsOverride ?? {
      app_name: customAppArg,
      org_slug: customOrgArg,
    };

    try {
      const resp = await authenticatedFetch("/api/mcp/fly/tools/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_name: toolToCall,
          arguments: argsToSend,
        }),
      });
      const data = await resp.json();
      setToolCallResult(data);
      const logsRes = await authenticatedFetch("/api/mcp/fly/audit-logs").then((r) => r.json());
      if (Array.isArray(logsRes?.logs)) {
        setAuditLogs(logsRes.logs);
      }
    } catch (err: any) {
      setToolCallResult({
        ok: false,
        connection_status: "Not Connected",
        error: err?.message || "Backend request failed",
      });
    } finally {
      setIsCallingTool(false);
    }
  };

  const currentConnectionStatus: ConnectionStatus =
    connectorState?.connection_status || "Not Connected";
  const isConnected = currentConnectionStatus === "Connected" && overviewData?.ok;
  const overview = isConnected ? overviewData?.overview : null;

  return (
    <div className="space-y-6">
      {/* Top Header & OAuth Control Bar */}
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-800">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#06B6D4] mb-1.5">
              <Server className="w-3.5 h-3.5" />
              <span>FLY.IO READ-ONLY MCP CONNECTOR · NODE.JS BACKEND ONLY</span>
              <span>·</span>
              <span>REMOTE: https://mcp.fly.io</span>
            </div>
            <h2 className="text-xl font-extrabold text-white flex flex-wrap items-center gap-3">
              <span>Fly.io Infrastructure Overview — แอป &ldquo;voom-studio-affiliate&rdquo;</span>
              {statusBadge(currentConnectionStatus)}
            </h2>
            <p className="text-xs text-zinc-400 mt-1.5 max-w-3xl leading-relaxed">
              เชื่อมต่อผ่าน Node.js Backend เท่านั้น (ห้ามเรียกจาก Browser) · จำกัดขอบเขตเฉพาะแอป{" "}
              <code className="text-white font-mono-tabular">voom-studio-affiliate</code> และ
              Organization <code className="text-white font-mono-tabular">{authorizedOrgInput}</code> ·
              อนุญาตเฉพาะเครื่องมือ Read-only 13 รายการ และบล็อก{" "}
              <code className="text-rose-400 font-mono-tabular">get_machine_configuration</code>{" "}
              รวมถึงคำสั่ง Write / Delete / Deploy / Start / Stop / Restart / Exec ทุกกรณี
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleStartOAuth}
              className="px-4 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>เชื่อมต่อ OAuth 2.1 (Fly MCP)</span>
            </button>

            <button
              type="button"
              onClick={loadConnectorAndOverview}
              disabled={isLoading}
              className="px-3.5 py-2.5 rounded-xl bg-[#0E0E11] hover:bg-zinc-900 text-white border border-zinc-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>ตรวจสอบสถานะ</span>
            </button>

            <button
              type="button"
              onClick={runDiagnostics}
              disabled={isRunningDiag}
              className="px-3.5 py-2.5 rounded-xl bg-[#0E0E11] hover:bg-zinc-900 text-[#06B6D4] border border-[#06B6D4]/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{isRunningDiag ? "กำลังทดสอบ..." : "รันการทดสอบสิทธิ์ (Diagnostics)"}</span>
            </button>

            {connectorState?.auth_state?.oauth_token_present_in_server_vault && (
              <button
                type="button"
                onClick={handleDisconnectOAuth}
                className="px-3 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Unplug className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </div>

        {/* Scope & Server-Side OAuth Vault Metadata Strip */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-5 text-xs font-mono-tabular">
          <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-3.5">
            <div className="text-zinc-400">Target App ID (Locked Scope)</div>
            <div className="text-white font-bold mt-1 flex items-center justify-between">
              <span>voom-studio-affiliate</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-[#06B6D4]/15 text-[#06B6D4]">
                ENFORCED
              </span>
            </div>
          </div>

          <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-3.5">
            <div className="text-zinc-400">Authorized Organization</div>
            <div className="mt-1 flex items-center gap-1.5">
              <input
                type="text"
                value={authorizedOrgInput}
                onChange={(e) => setAuthorizedOrgInput(e.target.value)}
                className="bg-[#141419] border border-zinc-700 rounded px-2 py-1 text-xs text-white w-full focus:outline-none focus:border-[#06B6D4]"
                placeholder="personal"
              />
              <button
                type="button"
                onClick={handleVerifyOrUpdateOrg}
                className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
              >
                บันทึก
              </button>
            </div>
          </div>

          <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-3.5">
            <div className="text-zinc-400">OAuth Token Storage</div>
            <div className="text-white font-bold mt-1">
              Server-Side Vault Only (Hidden from UI/Logs)
            </div>
          </div>

          <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-3.5">
            <div className="text-zinc-400">Approved Read-Only Tools</div>
            <div className="text-[#06B6D4] font-bold mt-1">
              13 Allowed · 0 Write/Exec · 0 Sensitive Config
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Sync with Git Control Card */}
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#06B6D4]/15 border border-[#06B6D4]/30 flex items-center justify-center text-[#06B6D4]">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4]">
                <span>DATABASE REPO SYNC ENGINE</span>
                <span>·</span>
                <span>EVERY 30 MINUTES</span>
              </div>
              <h3 className="text-base font-extrabold text-white mt-0.5">
                Auto-Sync with Git (ซิงค์ฐานข้อมูลกับ Git อัตโนมัติทุก 30 นาที)
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={triggerGitSyncCheck}
              disabled={isSyncingGitState}
              className="px-3.5 py-2 rounded-xl bg-[#0E0E11] hover:bg-zinc-900 text-white border border-zinc-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGitState ? "animate-spin" : ""}`} />
              <span>{isSyncingGitState ? "กำลังซิงค์..." : "ซิงค์ทันทีตอนนี้"}</span>
            </button>

            {/* Switch */}
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={autoSyncGit}
                onChange={(e) => setAutoSyncGit(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#06B6D4]"></div>
              <span className="ml-3 text-xs font-mono-tabular font-bold text-zinc-300">
                {autoSyncGit ? "เปิดใช้งาน (Active)" : "ปิดใช้งาน"}
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between text-xs font-mono-tabular text-zinc-400">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span>
              {autoSyncGit
                ? "สถานะ: ระบบทำงานตรวจสอบและซิงค์ความสอดคล้องทุกๆ 30 นาทีโดยอัตโนมัติ"
                : "สถานะ: ปิดใช้งาน Auto-Sync (สามารถกดซิงค์แบบแมนนวลได้ตลอดเวลา)"}
            </span>
          </div>
          <div>
            {lastGitSyncTime ? `ซิงค์ล่าสุดเมื่อ: ${lastGitSyncTime}` : "ยังไม่มีการซิงค์ในรอบเซสชันนี้"}
          </div>
        </div>
      </div>

      {/* Fail-Closed Banner when Not Connected (Strictly Zero Mock Data) */}
      {!isConnected && (
        <div className="bg-[#141419] border border-amber-500/40 rounded-2xl p-6">
          <div className="flex items-start gap-3.5">
            <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-extrabold text-white">
                  สถานะการเชื่อมต่อ: Not Connected — หยุดการเรียกใช้งานเครื่องมือ Fly.io MCP อัตโนมัติ
                </h3>
                {statusBadge("Not Connected")}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {overviewData?.message ||
                  "ยังไม่ได้ยืนยันตัวตน OAuth 2.1 กับ https://mcp.fly.io หรือสิทธิ์ยังไม่พร้อม ระบบฝั่ง Node.js Backend ได้หยุดการเรียกเครื่องมือทั้งหมดทันที และไม่สร้างข้อมูลจำลอง (Zero Mock Data Policy) เพื่อป้องกันการแสดงสถานะเชื่อมต่อเท็จ"}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-4 text-[11px] font-mono-tabular text-zinc-400">
                <span>• Execution Halted: YES</span>
                <span>• Mock Data Generated: NONE (0 records)</span>
                <span>
                  • OAuth Callback:{" "}
                  <code className="text-zinc-200">{`${window.location.origin}/api/mcp/fly/callback`}</code>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6 Infrastructure Overview Sections for "voom-studio-affiliate" */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. App Overview */}
        <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Layers className="w-4 h-4 text-[#06B6D4]" />
                <span>1. App Overview (get_app / list_apps)</span>
              </div>
              {statusBadge(isConnected ? "Connected" : "Not Connected")}
            </div>

            {isConnected && overview?.app ? (
              <pre className="text-[11px] font-mono-tabular text-zinc-200 bg-[#0E0E11] p-3 rounded-xl border border-zinc-800 overflow-x-auto max-h-44">
                {JSON.stringify(overview.app, null, 2)}
              </pre>
            ) : (
              <div className="bg-[#0E0E11] border border-zinc-800/80 rounded-xl p-4 text-xs text-zinc-400 space-y-1.5">
                <div className="font-mono-tabular text-amber-300 font-bold">
                  Status: Not Connected (Halted)
                </div>
                <p>
                  เป้าหมาย: แอป <code className="text-white">voom-studio-affiliate</code> ใน Organization{" "}
                  <code className="text-white">{authorizedOrgInput}</code>
                </p>
                <p className="text-[11px] text-zinc-500">
                  ไม่มีข้อมูลแสดงผลเนื่องจาก OAuth ยังไม่ได้เชื่อมต่อ (ไม่ใช้ข้อมูลจำลอง)
                </p>
              </div>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] font-mono-tabular text-zinc-400 flex items-center justify-between">
            <span>Tools: get_fly_context, get_app</span>
            <span className="text-[#06B6D4]">Scope: voom-studio-affiliate</span>
          </div>
        </div>

        {/* 2. Machines & Events */}
        <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Server className="w-4 h-4 text-[#06B6D4]" />
                <span>2. Machines & Events (list_machines)</span>
              </div>
              {statusBadge(isConnected ? "Connected" : "Not Connected")}
            </div>

            {isConnected && overview?.machines ? (
              <pre className="text-[11px] font-mono-tabular text-zinc-200 bg-[#0E0E11] p-3 rounded-xl border border-zinc-800 overflow-x-auto max-h-44">
                {JSON.stringify(
                  {
                    machines: overview.machines,
                    events: overview.machine_events,
                  },
                  null,
                  2
                )}
              </pre>
            ) : (
              <div className="bg-[#0E0E11] border border-zinc-800/80 rounded-xl p-4 text-xs text-zinc-400 space-y-1.5">
                <div className="font-mono-tabular text-amber-300 font-bold">
                  Status: Not Connected (Halted)
                </div>
                <p>
                  อนุญาตเฉพาะ <code className="text-white">list_machines</code>,{" "}
                  <code className="text-white">get_machine</code> และ{" "}
                  <code className="text-white">list_machine_events</code>
                </p>
                <p className="text-[11px] text-rose-400 font-mono-tabular">
                  Blocked: get_machine_configuration (Permission Denied)
                </p>
              </div>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] font-mono-tabular text-zinc-400 flex items-center justify-between">
            <span>Env/Files/Metadata: Redacted</span>
            <span className="text-rose-400">Start/Stop/Restart: Blocked</span>
          </div>
        </div>

        {/* 3. Deployment Status */}
        <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Activity className="w-4 h-4 text-[#06B6D4]" />
                <span>3. Deployment & Release Status</span>
              </div>
              {statusBadge(isConnected ? "Connected" : "Not Connected")}
            </div>

            {isConnected && overview?.machine_events ? (
              <pre className="text-[11px] font-mono-tabular text-zinc-200 bg-[#0E0E11] p-3 rounded-xl border border-zinc-800 overflow-x-auto max-h-44">
                {JSON.stringify(overview.machine_events, null, 2)}
              </pre>
            ) : (
              <div className="bg-[#0E0E11] border border-zinc-800/80 rounded-xl p-4 text-xs text-zinc-400 space-y-1.5">
                <div className="font-mono-tabular text-amber-300 font-bold">
                  Status: Not Connected (Halted)
                </div>
                <p>
                  ตรวจสอบสถานะ Deployment ล่าสุดของ <code className="text-white">voom-studio-affiliate</code>{" "}
                  แบบอ่านอย่างเดียวผ่าน <code className="text-white">get_app</code> และ{" "}
                  <code className="text-white">list_machine_events</code>
                </p>
                <p className="text-[11px] text-rose-400 font-mono-tabular">
                  ห้าม Deploy หรือแก้ไขทรัพยากร Fly.io ทุกกรณี
                </p>
              </div>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] font-mono-tabular text-zinc-400 flex items-center justify-between">
            <span>Mode: Strict Read-Only</span>
            <span className="text-rose-400">Deploy: Permission Denied</span>
          </div>
        </div>

        {/* 4. Volumes */}
        <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <HardDrive className="w-4 h-4 text-[#06B6D4]" />
                <span>4. Volumes (list_volumes / get_volume)</span>
              </div>
              {statusBadge(isConnected ? "Connected" : "Not Connected")}
            </div>

            {isConnected && overview?.volumes ? (
              <pre className="text-[11px] font-mono-tabular text-zinc-200 bg-[#0E0E11] p-3 rounded-xl border border-zinc-800 overflow-x-auto max-h-44">
                {JSON.stringify(overview.volumes, null, 2)}
              </pre>
            ) : (
              <div className="bg-[#0E0E11] border border-zinc-800/80 rounded-xl p-4 text-xs text-zinc-400 space-y-1.5">
                <div className="font-mono-tabular text-amber-300 font-bold">
                  Status: Not Connected (Halted)
                </div>
                <p>
                  อ่านข้อมูล Volumes ของแอป <code className="text-white">voom-studio-affiliate</code>{" "}
                  เมื่อเชื่อมต่อ OAuth สำเร็จเท่านั้น
                </p>
                <p className="text-[11px] text-zinc-500">
                  ไม่อนุญาตการสร้าง ลบ หรือขยายขนาด Volume
                </p>
              </div>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] font-mono-tabular text-zinc-400 flex items-center justify-between">
            <span>Tools: list_volumes, get_volume</span>
            <span className="text-rose-400">Write/Delete: Blocked</span>
          </div>
        </div>

        {/* 5. Networking, Certificates & Secret Metadata */}
        <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Globe className="w-4 h-4 text-[#06B6D4]" />
                <span>5. Networking, Certs & Secret Names</span>
              </div>
              {statusBadge(isConnected ? "Connected" : "Not Connected")}
            </div>

            {isConnected && (overview?.ips || overview?.certificates || overview?.secrets_metadata) ? (
              <pre className="text-[11px] font-mono-tabular text-zinc-200 bg-[#0E0E11] p-3 rounded-xl border border-zinc-800 overflow-x-auto max-h-44">
                {JSON.stringify(
                  {
                    ips: overview.ips,
                    certificates: overview.certificates,
                    secrets_metadata: overview.secrets_metadata,
                  },
                  null,
                  2
                )}
              </pre>
            ) : (
              <div className="bg-[#0E0E11] border border-zinc-800/80 rounded-xl p-4 text-xs text-zinc-400 space-y-1.5">
                <div className="font-mono-tabular text-amber-300 font-bold">
                  Status: Not Connected (Halted)
                </div>
                <p>
                  เครื่องมือ: <code className="text-white">list_app_ips</code>,{" "}
                  <code className="text-white">list_app_certificates</code>,{" "}
                  <code className="text-white">list_app_secrets</code>
                </p>
                <p className="text-[11px] text-[#06B6D4] font-mono-tabular">
                  Zero Secret Exposure: แสดงเฉพาะชื่อ/Metadata ไม่แสดงค่า Secret values เด็ดขาด
                </p>
              </div>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] font-mono-tabular text-zinc-400 flex items-center justify-between">
            <span>Secret Values: Never Exposed</span>
            <span className="text-rose-400">Set/Unset Secret: Blocked</span>
          </div>
        </div>

        {/* 6. Health & Security Policy Guard */}
        <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <Shield className="w-4 h-4 text-[#06B6D4]" />
                <span>6. Health & Security Policy Status</span>
              </div>
              {statusBadge(isConnected ? "Connected" : "Not Connected")}
            </div>

            <div className="bg-[#0E0E11] border border-zinc-800/80 rounded-xl p-3.5 text-xs space-y-2 font-mono-tabular">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">MCP Connection:</span>
                <span className={isConnected ? "text-[#06B6D4] font-bold" : "text-amber-300 font-bold"}>
                  {currentConnectionStatus}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Backend Proxy Guard:</span>
                <span className="text-[#06B6D4] font-bold">ACTIVE (Node.js Only)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">App Scope Lock:</span>
                <span className="text-white">voom-studio-affiliate</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">get_machine_configuration:</span>
                <span className="text-rose-400 font-bold">Permission Denied</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Write / Deploy / Exec:</span>
                <span className="text-rose-400 font-bold">Permission Denied</span>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-zinc-800/80 text-[11px] font-mono-tabular text-zinc-400 flex items-center justify-between">
            <span>Audit Log Entries: {auditLogs.length}</span>
            <span className="text-[#06B6D4]">Zero Token Leakage</span>
          </div>
        </div>
      </div>

      {/* Diagnostic & Verification Report (Connected vs Not Connected vs Permission Denied) */}
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4]">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>DIAGNOSTIC & POLICY VERIFICATION REPORT</span>
            </div>
            <h3 className="text-base font-extrabold text-white mt-0.5">
              รายงานผลการทดสอบแยกสถานะ Connected, Not Connected และ Permission Denied
            </h3>
          </div>

          {diagnostics?.summary && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
              <span className="px-2.5 py-1 rounded bg-[#06B6D4]/15 text-[#06B6D4] border border-[#06B6D4]/30 font-bold">
                Connected: {diagnostics.summary.connected_count}
              </span>
              <span className="px-2.5 py-1 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                Not Connected: {diagnostics.summary.not_connected_count}
              </span>
              <span className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 font-bold">
                Permission Denied: {diagnostics.summary.permission_denied_count}
              </span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 font-mono-tabular">
                <th className="py-2.5 pr-4">หมวดหมู่การทดสอบ</th>
                <th className="py-2.5 pr-4">เครื่องมือ (Tool)</th>
                <th className="py-2.5 pr-4">ขอบเขตเป้าหมาย</th>
                <th className="py-2.5 pr-4">สถานะผลลัพธ์</th>
                <th className="py-2.5">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {(diagnostics?.results || []).map((item) => (
                <tr key={item.id} className="hover:bg-zinc-900/40">
                  <td className="py-2.5 pr-4 font-bold text-white">{item.category}</td>
                  <td className="py-2.5 pr-4 font-mono-tabular text-zinc-300">
                    <code>{item.tool_name}</code>
                  </td>
                  <td className="py-2.5 pr-4 font-mono-tabular text-zinc-400">
                    {item.target_scope}
                  </td>
                  <td className="py-2.5 pr-4">{statusBadge(item.status)}</td>
                  <td className="py-2.5 text-zinc-300">{item.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Read-Only Tool & Scope Guard Inspector */}
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4]">
              <Terminal className="w-3.5 h-3.5" />
              <span>READ-ONLY MCP TOOL & SCOPE TESTER</span>
            </div>
            <h3 className="text-base font-extrabold text-white mt-0.5">
              ทดสอบเรียกเครื่องมือ Read-Only 13 รายการ และทดสอบการบล็อกคำสั่งต้องห้าม
            </h3>
          </div>
        </div>

        {/* Preset Quick Test Buttons */}
        <div className="flex flex-wrap gap-2 mb-4">
          {POLICY_TEST_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setSelectedTool(preset.tool_name);
                if (preset.args.app_name) setCustomAppArg(preset.args.app_name);
                if (preset.args.org_slug) setCustomOrgArg(preset.args.org_slug);
                handleExecuteToolTest(preset.tool_name, preset.args);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-bold border transition-colors cursor-pointer ${
                preset.kind === "allowed"
                  ? "bg-[#0E0E11] text-zinc-200 border-zinc-700 hover:border-[#06B6D4]"
                  : "bg-rose-500/10 text-rose-300 border-rose-500/30 hover:border-rose-400"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end mb-4">
          <div className="lg:col-span-4">
            <label className="block text-xs text-zinc-400 font-mono-tabular mb-1">
              Tool Name (13 Allowed + Blocked Test)
            </label>
            <input
              type="text"
              value={selectedTool}
              onChange={(e) => setSelectedTool(e.target.value)}
              list="fly-mcp-tools-list"
              className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white font-mono-tabular focus:outline-none focus:border-[#06B6D4]"
            />
            <datalist id="fly-mcp-tools-list">
              {ALLOWED_13_TOOLS.map((t) => (
                <option key={t} value={t} />
              ))}
              <option value="get_machine_configuration" />
              <option value="deploy_app" />
              <option value="restart_machine" />
              <option value="exec_machine" />
              <option value="set_secret" />
            </datalist>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs text-zinc-400 font-mono-tabular mb-1">
              Target App ID (ต้องเป็น voom-studio-affiliate)
            </label>
            <input
              type="text"
              value={customAppArg}
              onChange={(e) => setCustomAppArg(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white font-mono-tabular focus:outline-none focus:border-[#06B6D4]"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs text-zinc-400 font-mono-tabular mb-1">
              Target Organization Slug
            </label>
            <input
              type="text"
              value={customOrgArg}
              onChange={(e) => setCustomOrgArg(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0E0E11] border border-zinc-800 text-xs text-white font-mono-tabular focus:outline-none focus:border-[#06B6D4]"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => handleExecuteToolTest()}
              disabled={isCallingTool}
              className="w-full px-4 py-2 rounded-xl bg-[#06B6D4] hover:bg-[#22d3ee] text-[#0E0E11] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-[#0E0E11]" />
              <span>{isCallingTool ? "กำลังเรียก..." : "ทดสอบคำขอ"}</span>
            </button>
          </div>
        </div>

        {toolCallResult && (
          <div className="bg-[#0E0E11] border border-zinc-800 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="text-xs font-mono-tabular text-zinc-400">
                POST /api/mcp/fly/tools/call → Tool:{" "}
                <code className="text-white">{toolCallResult.tool_name}</code>
              </div>
              {statusBadge(
                (toolCallResult.connection_status as ConnectionStatus) || "Not Connected"
              )}
            </div>
            <pre className="text-xs font-mono-tabular text-zinc-200 overflow-x-auto max-h-60">
              {JSON.stringify(toolCallResult, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Server-Side Read-Only Audit Log */}
      <div className="bg-[#141419] border border-zinc-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#06B6D4]">
              <FileText className="w-3.5 h-3.5" />
              <span>SERVER-SIDE AUDIT LOG (ZERO SECRETS / ZERO TOKENS)</span>
            </div>
            <h3 className="text-base font-extrabold text-white mt-0.5">
              บันทึกการอ่านข้อมูลและการตรวจสอบสิทธิ์ (เวลา, ชื่อเครื่องมือ, แอป, Organization และสถานะ)
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-zinc-400">
            <Lock className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span>บันทึกทั้งหมด {auditLogs.length} รายการ</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 font-mono-tabular">
                <th className="py-2.5 pr-4">เวลา (Timestamp)</th>
                <th className="py-2.5 pr-4">ชื่อเครื่องมือ (Tool)</th>
                <th className="py-2.5 pr-4">App / Org</th>
                <th className="py-2.5 pr-4">สถานะ</th>
                <th className="py-2.5 pr-4">Latency</th>
                <th className="py-2.5">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-zinc-500 font-mono-tabular">
                    ยังไม่มีรายการ Audit Log
                  </td>
                </tr>
              ) : (
                auditLogs.slice(0, 30).map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-900/40">
                    <td className="py-2.5 pr-4 font-mono-tabular text-zinc-400 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-2.5 pr-4 font-mono-tabular text-white font-bold">
                      <code>{log.tool_name}</code>
                    </td>
                    <td className="py-2.5 pr-4 font-mono-tabular text-zinc-300 whitespace-nowrap">
                      {log.target_app} / {log.target_org}
                    </td>
                    <td className="py-2.5 pr-4">{statusBadge(log.status)}</td>
                    <td className="py-2.5 pr-4 font-mono-tabular text-zinc-400">
                      {log.latency_ms} ms
                    </td>
                    <td className="py-2.5 text-zinc-300">{log.detail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
