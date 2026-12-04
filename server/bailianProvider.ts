export type BailianRole = "system" | "user" | "assistant";

export interface BailianMessage {
  role: BailianRole;
  content: string;
}

export interface BailianConfig {
  enabled: boolean;
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

export function getBailianConfig(env: NodeJS.ProcessEnv = process.env): BailianConfig {
  return {
    enabled: env.BAILIAN_ENABLED === "true",
    apiKey: env.BAILIAN_API_KEY || "",
    baseUrl: (env.BAILIAN_BASE_URL || "").replace(/\/+$/, ""),
    model: env.BAILIAN_MODEL || "",
    timeoutMs: Math.min(Math.max(Number(env.BAILIAN_TIMEOUT_MS || 30000), 1000), 120000),
  };
}

export function getBailianReadiness(config = getBailianConfig()) {
  const missing: string[] = [];
  if (!config.enabled) missing.push("BAILIAN_ENABLED=true");
  if (!config.apiKey) missing.push("BAILIAN_API_KEY");
  if (!config.baseUrl) missing.push("BAILIAN_BASE_URL");
  if (!config.model) missing.push("BAILIAN_MODEL");
  return { ready: missing.length === 0, enabled: config.enabled, model: config.model || null, missing };
}

export async function createBailianChatCompletion(
  messages: BailianMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
  config = getBailianConfig(),
): Promise<{ reply: string; model: string; usage?: unknown }> {
  const readiness = getBailianReadiness(config);
  if (!readiness.ready) {
    throw new Error("BAILIAN_PROVIDER_NOT_CONFIGURED");
  }
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
    throw new Error("INVALID_MESSAGES");
  }
  const safeMessages = messages.map((message) => {
    if (!message || !["system", "user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" || !message.content.trim() ||
        message.content.length > 20000) {
      throw new Error("INVALID_MESSAGES");
    }
    return { role: message.role, content: message.content };
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: safeMessages,
        ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
        ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      // Do not return provider response bodies; they may contain account or request details.
      throw new Error(`BAILIAN_UPSTREAM_ERROR_${response.status}`);
    }
    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
      model?: string;
      usage?: unknown;
    };
    const content = payload.choices?.[0]?.message?.content;
    const reply = typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content.filter((part) => part.type === "text" && typeof part.text === "string").map((part) => part.text).join("\n")
        : "";
    if (!reply) throw new Error("BAILIAN_EMPTY_RESPONSE");
    return { reply, model: payload.model || config.model, ...(payload.usage ? { usage: payload.usage } : {}) };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("BAILIAN_REQUEST_TIMEOUT");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
