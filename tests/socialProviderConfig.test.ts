import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getSocialCallbackUri, SOCIAL_PROVIDER_CONFIG, type SocialProvider } from "../src/services/socialProviderConfig";

test("all four social providers have unique HTTPS developer consoles and callback paths", () => {
  assert.equal(SOCIAL_PROVIDER_CONFIG.length, 4);
  assert.deepEqual(SOCIAL_PROVIDER_CONFIG.map((provider) => provider.id), ["tiktok", "instagram", "youtube", "facebook"]);
  assert.equal(new Set(SOCIAL_PROVIDER_CONFIG.map((provider) => provider.callbackPath)).size, 4);
  for (const provider of SOCIAL_PROVIDER_CONFIG) {
    assert.equal(new URL(provider.developerPortal).protocol, "https:");
    assert.equal(new URL(provider.documentation).protocol, "https:");
    assert.ok(provider.callbackPath.startsWith("/api/oauth/"));
    assert.ok(provider.callbackPath.endsWith("/callback"));
  }
});

test("callback URI is built from the exact production origin", () => {
  const base = "https://affiliate.example.com";
  for (const provider of SOCIAL_PROVIDER_CONFIG) {
    assert.equal(getSocialCallbackUri(provider.id, base), base + provider.callbackPath);
  }
});

test("localhost is allowed for development only", () => {
  assert.equal(getSocialCallbackUri("tiktok", "http://localhost:5173"), "http://localhost:5173/api/oauth/tiktok/callback");
  assert.equal(getSocialCallbackUri("youtube", "http://127.0.0.1:3000"), "http://127.0.0.1:3000/api/oauth/youtube/callback");
});

test("rejects insecure, wildcard, credential-bearing and non-origin inputs", () => {
  for (const origin of ["http://affiliate.example.com", "https://user:password@affiliate.example.com", "https://affiliate.example.com/path", "https://affiliate.example.com?x=1", "https://affiliate.example.com#fragment", "*"]) {
    assert.throws(() => getSocialCallbackUri("facebook", origin));
  }
});

test("rejects unsupported providers at runtime", () => {
  assert.throws(() => getSocialCallbackUri("myspace" as SocialProvider, "https://affiliate.example.com"));
});

test("Social dashboard requires an explicitly configured API callback origin", () => {
  const dashboard = readFileSync(
    new URL("../src/components/SocialAccountsDashboard.tsx", import.meta.url),
    "utf8",
  );
  assert.match(dashboard, /VITE_OAUTH_CALLBACK_ORIGIN/);
  assert.doesNotMatch(dashboard, /window\\.location\\.origin/);
});
