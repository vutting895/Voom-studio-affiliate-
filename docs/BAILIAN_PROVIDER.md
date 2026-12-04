# Alibaba Cloud Model Studio (Bailian) Provider

This integration adds a server-side OpenAI-compatible Chat Completions adapter. It is disabled by default and does not change the existing Gemini provider.

## Environment

Configure these values in the deployment secret manager (never in VITE_* variables or browser code):

- `BAILIAN_ENABLED=false` — must be explicitly changed to `true` to enable requests.
- `BAILIAN_API_KEY` — Model Studio API key.
- `BAILIAN_BASE_URL` — full regional base URL including `/compatible-mode/v1`, for example `https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1`.
- `BAILIAN_MODEL` — exact model identifier enabled in the target workspace.
- `BAILIAN_TIMEOUT_MS=30000` — request timeout, bounded to 1–120 seconds.

Model Studio usage may incur charges or consume subscription credits. This integration does not assume a free quota, select a model automatically, activate a paid model, or make a request until the provider is explicitly enabled and all configuration is present. Confirm the model's current pricing and account quota in the Alibaba Cloud console before enabling it.

## Endpoints

- `GET /api/ai/bailian/status` — reports readiness and missing configuration names; never returns credentials.
- `POST /api/ai/bailian/chat` — accepts `{ "messages": [{ "role": "user", "content": "..." }] }`.

Both endpoints are behind the existing authenticated owner-only `/api` middleware. The chat endpoint does not expose the upstream response body on errors.

## Region

Use the endpoint for the actual Model Studio workspace region. The Singapore example above is not interchangeable with Beijing, Virginia, Frankfurt, Tokyo, or Hong Kong. Do not guess Workspace ID or model names.
