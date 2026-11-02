import assert from "node:assert/strict";
import { test } from "node:test";
import { queuedSocialPostState, socialPublishingDisabled } from "../functions/socialPublishingGuard.ts";
import { dispatchPlatformVideoPost } from "../functions/publishDuePosts.ts";

test("all social providers fail closed even when credentials and connected channels are supplied", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error("External social API must not be called");
  }) as typeof fetch;

  try {
    for (const platform of ["tiktok", "youtube", "instagram", "facebook"] as const) {
      const result = await dispatchPlatformVideoPost({
        platform,
        videoUrl: "https://example.com/video.mp4",
        caption: "test",
        productName: "test",
        oauthTokens: { [platform]: "test-token" },
        channelsState: [{
          id: "channel-1",
          account_handle: "test-account",
          platform,
          proxy_region: "test",
          status: "connected",
          daily_limit: 10,
          posts_today: 0,
          avatar_url: "",
        }],
      });
      assert.equal(result.status, "needs_connection");
      assert.equal(result.connector_mode, "disconnected");
      assert.equal(result.published_url, undefined);
      assert.match(result.error || "", /disabled/i);
      assert.equal(socialPublishingDisabled(platform).status, "needs_connection");
    }
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("auto-pilot creates queue-only state and never fabricates a published URL", () => {
  const state = queuedSocialPostState();
  assert.equal(state.status, "queued");
  assert.equal(state.published_url, undefined);
});
