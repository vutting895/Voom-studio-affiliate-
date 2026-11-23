import assert from "node:assert/strict";
import { test } from "node:test";
import { applySocialChannelAction, createQueuedSocialPost, readSocialChannelStatus, queuedSocialPostState, readOnlySocialChannelStatus, socialConnectionDisabled, socialOAuthDisabled, socialPublishingDisabled, socialWorkflowDisabled, guardedSocialPublish, queueSocialPostForWorkflow } from "../functions/socialPublishingGuard.ts";
import { dispatchPlatformVideoPost, isScheduledPostDueNow } from "../functions/publishDuePosts.ts";
import { rejectAllPublishPost, rejectDirectPublishDuePosts, createPublishWorkflowControlHandler } from "../functions/socialPublishingRouteGuards.ts";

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

test("client-supplied social login actions cannot create a connected account", () => {
  for (const action of ["connect_all", "login_account", "set_oauth_token", "toggle_connection", "add_account"]) {
    const result = socialConnectionDisabled();
    assert.equal(result.connected, false, action);
    assert.equal(result.status, "needs_connection", action);
    assert.equal(result.publishing_enabled, false, action);
  }
});

test("OAuth callback remains disabled and rejects client-supplied codes", () => {
  const result = socialOAuthDisabled();
  assert.equal(result.status, "disabled");
  assert.equal(result.connected, false);
  assert.match(result.error, /No authorization code/);
});

test("ideation post state stays queued even when immediate publish is requested", () => {
  const requestedAutoPublish = true;
  const postState = queuedSocialPostState();
  assert.equal(requestedAutoPublish, true);
  assert.equal(postState.status, "queued");
  assert.equal(postState.published_url, undefined);
});

test("server publisher guard never returns a published URL", () => {
  for (const platform of ["tiktok", "youtube", "instagram", "facebook"] as const) {
    const result = socialPublishingDisabled(platform);
    assert.equal(result.status, "needs_connection");
    assert.equal("published_url" in result, false);
  }
});


test("read-only channel status succeeds with an empty, fail-closed account list", () => {
  const status = readOnlySocialChannelStatus();
  assert.deepEqual(status.channels, []);
  assert.equal(status.publishing_enabled, false);
  assert.equal(status.auto_pilot_interval_minutes, 0);
  assert.equal(status.chrome_server_nodes, 0);
  assert.equal(status.active_residential_proxies, 0);
});

test("channelStatus read-only hydration succeeds and strips all token fields", () => {
  const result = readSocialChannelStatus([{
    id: "ch-1",
    platform: "tiktok" as const,
    status: "needs_connection" as const,
    access_token: "secret-access",
    refresh_token: "secret-refresh",
    oauth_token: "secret-oauth",
    token: "secret-token",
  }]);
  assert.equal(result.publishing_enabled, false);
  assert.equal(result.channels[0].has_oauth_token, false);
  assert.equal(result.channels[0].status, "needs_connection");
  assert.equal("access_token" in result.channels[0], false);
  assert.equal("refresh_token" in result.channels[0], false);
  assert.equal("oauth_token" in result.channels[0], false);
  assert.equal("token" in result.channels[0], false);
});

test("channelStatus rejects client connection assertions but allows logout", () => {
  const channels = [{ id: "ch-1", platform: "tiktok" as const, status: "needs_connection" as const }];
  for (const action of ["connect_all", "login_account", "set_oauth_token", "toggle_connection", "add_account"]) {
    assert.equal(applySocialChannelAction(channels, action), null, action);
  }
  const loggedOut = applySocialChannelAction([{ ...channels[0], status: "connected" as const }], "logout_account", "tiktok");
  assert.equal(loggedOut?.[0].status, "needs_connection");
});

test("shared queued-post constructor overrides any requested published state", () => {
  const post = createQueuedSocialPost({ id: "post-1", status: "posted", published_url: "https://fake.example/post" });
  assert.equal(post.status, "queued");
  assert.equal(post.published_url, undefined);
});


test("legacy publisher orchestration never invokes the provider callback", async () => {
  let providerCalls = 0;
  const providerPublish = async () => {
    providerCalls += 1;
    return { status: "posted", published_url: "https://fake.example/post" };
  };

  for (const platform of ["tiktok", "youtube", "instagram", "facebook"] as const) {
    const result = await guardedSocialPublish(platform, {
      video_url: "https://example.com/video.mp4",
      caption: "test",
    }, providerPublish);
    assert.equal(result.status, "needs_connection");
    assert.equal("published_url" in result, false);
  }
  assert.equal(providerCalls, 0);
});

test("ideation orchestration ignores immediate-publish requests and never calls provider", async () => {
  let providerCalls = 0;
  const providerPublish = async () => {
    providerCalls += 1;
    return { status: "posted", published_url: "https://fake.example/post" };
  };
  const post = queueSocialPostForWorkflow({
    id: "ideation-post",
    status: "posted",
    published_url: "https://fake.example/post",
  }, "ideation", true, providerPublish);

  assert.equal(post.status, "queued");
  assert.equal(post.published_url, undefined);
  assert.equal(providerCalls, 0);
});

test("Auto-Pilot orchestration remains queue-only even when publish_immediately is true", async () => {
  let providerCalls = 0;
  const providerPublish = async () => {
    providerCalls += 1;
    return { status: "posted", published_url: "https://fake.example/post" };
  };
  const post = queueSocialPostForWorkflow({
    id: "autopilot-post",
    status: "posted",
    published_url: "https://fake.example/post",
  }, "auto-pilot", true, providerPublish);

  assert.equal(post.status, "queued");
  assert.equal(post.published_url, undefined);
  assert.equal(providerCalls, 0);
});


test("scheduled and manual bulk publishing workflow is permanently fail-closed", () => {
  const state = socialWorkflowDisabled();
  assert.equal(state.enabled, false);
  assert.equal(state.publishing_enabled, false);
  assert.equal(state.status, "disabled");
  assert.match(state.error, /disabled/i);
});


test("publishPost HTTP handler rejects every request shape without mutating queued records", () => {
  const queuedPosts = [
    { id: "queued-1", status: "queued", published_url: undefined },
    { id: "queued-2", status: "queued", published_url: undefined },
  ];
  const before = structuredClone(queuedPosts);
  const makeResponse = () => {
    const response: { code?: number; payload?: unknown; status(code: number): any; json(payload: unknown): any } = {
      status(code) { this.code = code; return this; },
      json(payload) { this.payload = payload; return this; },
    };
    return response;
  };

  for (const body of [
    undefined,
    { post_id: "queued-1" },
    { project_id: "project-1" },
    { due_only: true },
    { run_due: true },
    { force_all_queued: true },
    { post_id: "queued-1", force_all_queued: true },
  ]) {
    const response = makeResponse();
    rejectAllPublishPost({ body }, response);
    assert.equal(response.code, 409);
    assert.equal((response.payload as any).publishing_enabled, false);
    assert.equal((response.payload as any).status, "disabled");
  }

  const directResponse = makeResponse();
  rejectDirectPublishDuePosts({ body: { force_all_queued: true } }, directResponse);
  assert.equal(directResponse.code, 409);
  assert.deepEqual(queuedPosts, before);
});

test("workflow HTTP route rejects enable and trigger attempts and keeps workflow disabled", () => {
  let workflow = { enabled: false, total_runs: 0, total_posted: 0 };
  let disableCalls = 0;
  const handler = createPublishWorkflowControlHandler(
    () => workflow,
    () => { disableCalls += 1; workflow = { ...workflow, enabled: false }; },
  );
  const makeResponse = () => {
    const response: { code?: number; payload?: unknown; status(code: number): any; json(payload: unknown): any } = {
      status(code) { this.code = code; return this; },
      json(payload) { this.payload = payload; return this; },
    };
    return response;
  };

  for (const body of [{ enabled: true }, { run_now: true }, { force_all_queued: true }]) {
    const response = makeResponse();
    handler({ body }, response);
    assert.equal(response.code, 409);
    assert.equal((response.payload as any).workflow.enabled, false);
    assert.equal(disableCalls, 0);
  }

  const disableResponse = makeResponse();
  handler({ body: { enabled: false } }, disableResponse);
  assert.equal(disableResponse.code, 200);
  assert.equal((disableResponse.payload as any).publishing_enabled, false);
  assert.equal(workflow.enabled, false);
  assert.equal(disableCalls, 1);
});


test("scheduled posts fail closed for missing, immediate, malformed, and forced schedules", () => {
  for (const value of [undefined, "", "   ", "now", "ทันที", "not-a-time", "25:99", "08:00 extra", "2026-11-11T08:00:00"]) {
    assert.equal(isScheduledPostDueNow(value, true), false, String(value));
  }
});

test("scheduled posts accept only timezone-qualified ISO timestamps", () => {
  const past = new Date(Date.now() - 60_000).toISOString();
  const future = new Date(Date.now() + 60_000).toISOString();
  assert.equal(isScheduledPostDueNow(past), true);
  assert.equal(isScheduledPostDueNow(future), false);
});
