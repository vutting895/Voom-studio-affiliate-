import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { createNovaVideoAuth } from "../src/services/novaVideoAuth.ts";

test("NOVA Auth keeps tokens in memory and refreshes short-lived access tokens", async () => {
  let now = 1_800_000_000_000;
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const mockFetch: typeof fetch = async (input, init: RequestInit = {}) => {
    const url = String(input);
    const body = JSON.parse(String(init.body || "{}")) as Record<string, unknown>;
    calls.push({ url, body });
    if (url.includes("grant_type=password")) return Response.json({
      access_token: "nova-access-1", refresh_token: "nova-refresh-1", expires_in: 3600,
      user: { id: "nova-user-1", email: "owner@example.test" },
    });
    if (url.includes("grant_type=refresh_token")) return Response.json({
      access_token: "nova-access-2", refresh_token: "nova-refresh-2", expires_in: 3600,
      user: { id: "nova-user-1", email: "owner@example.test" },
    });
    if (url.endsWith("/auth/v1/logout")) return new Response(null, { status: 204 });
    throw new Error("Unexpected Auth URL");
  };
  const auth = createNovaVideoAuth(
    { supabaseUrl: "https://nova-auth.example.test", publishableKey: "public-test-key" },
    mockFetch,
    () => now,
  );
  assert.deepEqual(
    await auth.signIn("owner@example.test", "test-password-only"),
    { userId: "nova-user-1", email: "owner@example.test" },
  );
  assert.equal(await auth.getAccessToken(), "nova-access-1");
  now += 3_550_000;
  assert.equal(await auth.getAccessToken(), "nova-access-2");
  assert.equal(calls[1].body.refresh_token, "nova-refresh-1");
  await auth.signOut();
  assert.equal(auth.isConnected(), false);
  assert.equal(auth.getSessionInfo(), null);

  const authSource = await readFile(new URL("../src/services/novaVideoAuth.ts", import.meta.url), "utf8");
  assert.doesNotMatch(authSource, /localStorage|sessionStorage|document\.cookie/);
});
