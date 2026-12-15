import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import { test } from "node:test";
import {
  buildSecretConnectionsMetadata,
  registerV2DomainRoutes,
} from "../server/v2DomainRoutes.ts";

test("secret connection metadata requires a verified Supabase owner UUID", () => {
  assert.throws(
    () => buildSecretConnectionsMetadata("usr_01"),
    /Verified Supabase owner UUID is required/
  );
  assert.doesNotThrow(() =>
    buildSecretConnectionsMetadata("11111111-1111-4111-8111-111111111111")
  );
});

async function createTestV2Server() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const tenantHeader = String(req.headers["x-test-tenant"] || "").trim();
    (req as any).tenantId = tenantHeader || "11111111-1111-4111-8111-111111111111";
    (req as any).authUser = { id: (req as any).tenantId, email: "owner@voom.test" };
    next();
  });

  const videoProjects: any[] = [{ id: "vp_test_1", product_name: "Demo Serum", auto_post: false }];
  const scheduledPosts: any[] = [];
  let stateChangeCalls = 0;

  const handle = registerV2DomainRoutes(app, {
    getVideoProjects: () => videoProjects,
    getScheduledPosts: () => scheduledPosts,
    addScheduledPost: (post) => {
      scheduledPosts.unshift(post);
      return post;
    },
    getUsers: () => [],
    getMarketplaceAccounts: () => ({}),
    getPulledAffiliateProducts: () => [],
    getAutoPilotState: () => ({ enabled: false, interval_seconds: 180, recent_logs: [] }),
    getIdeationScheduleState: () => ({ enabled: false }),
    executeContentIdeationBatch: async () => ({ created_projects: [], created_posts: [] }),
    getGitStatus: () => ({ initialized: true, branch: "test", working_tree_clean: true }),
    onStateChange: () => {
      stateChangeCalls += 1;
    },
  });

  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Failed to bind test server");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    scheduledPosts,
    handle,
    getStateChangeCalls: () => stateChangeCalls,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test("v2 backend enforces owner isolation, QR affiliate link tracking, queue-only approvals, and snapshot round-trip", async () => {
  const ctx = await createTestV2Server();
  const ownerA = "11111111-1111-4111-8111-111111111111";
  const ownerB = "22222222-2222-4222-8222-222222222222";

  const api = async (path: string, init?: RequestInit, tenant = ownerA) => {
    const res = await fetch(`${ctx.baseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        "x-test-tenant": tenant,
        ...(init?.headers || {}),
      },
    });
    return { status: res.status, data: (await res.json()) as any };
  };

  try {
    // 1. Products CRUD & validation & owner boundary
    const badProd = await api("/api/v2/products", { method: "POST", body: JSON.stringify({}) });
    assert.equal(badProd.status, 400);

    const createdProd = await api("/api/v2/products", {
      method: "POST",
      body: JSON.stringify({
        product_name: "Vitamin C Serum Pro",
        marketplace: "shopee",
        price: "฿590",
        commission_rate_num: 20,
      }),
    });
    assert.equal(createdProd.status, 201);
    assert.equal(createdProd.data.product.owner_id, ownerA);
    assert.equal(createdProd.data.product.estimated_commission_thb, 118);
    assert.equal(createdProd.data.product.record_source, "user_created");
    const productList = await api("/api/v2/products");
    assert.equal(productList.status, 200);
    assert.ok(productList.data.products.some((p: any) => p.id === createdProd.data.product.id));
    assert.ok(productList.data.products.every((p: any) => p.record_source !== "demo_seed"));

    const prodId = createdProd.data.product.id;
    const foreignUpdate = await api(
      `/api/v2/products/${prodId}`,
      { method: "PUT", body: JSON.stringify({ product_name: "Hijacked" }) },
      ownerB
    );
    assert.equal(foreignUpdate.status, 403);

    const validUpdate = await api(`/api/v2/products/${prodId}`, {
      method: "PUT",
      body: JSON.stringify({ brand: "VOOM Lab" }),
    });
    assert.equal(validUpdate.status, 200);
    assert.equal(validUpdate.data.product.brand, "VOOM Lab");

    // 2. Affiliate links + real PNG QR code + click tracking
    const badLink = await api("/api/v2/affiliate-links", {
      method: "POST",
      body: JSON.stringify({ product_link: "javascript:alert(1)" }),
    });
    assert.equal(badLink.status, 400);

    const createdLink = await api("/api/v2/affiliate-links", {
      method: "POST",
      body: JSON.stringify({
        product_id: prodId,
        product_link: "https://shopee.co.th/product/100/200",
        marketplace: "shopee",
        sub_id: "camp-serum-01",
      }),
    });
    assert.equal(createdLink.status, 201);
    assert.match(createdLink.data.link.qr_data_url, /^data:image\/png;base64,/);
    assert.match(createdLink.data.link.short_url, /^https:\/\/voom\.link\/shopee\//);

    const clickedLink = await api(`/api/v2/affiliate-links/${createdLink.data.link.id}/click`, {
      method: "POST",
    });
    assert.equal(clickedLink.status, 200);
    assert.equal(clickedLink.data.link.click_count, 1);

    // 3. Campaigns CRUD & owner isolation
    const createdCamp = await api("/api/v2/campaigns", {
      method: "POST",
      body: JSON.stringify({ name: "Flash Sale 12.12", budget_thb: 5000 }),
    });
    assert.equal(createdCamp.status, 201);
    assert.equal(createdCamp.data.campaign.record_source, "user_created");
    const campaignList = await api("/api/v2/campaigns");
    assert.equal(campaignList.status, 200);
    assert.ok(campaignList.data.campaigns.some((campaign: any) => campaign.id === createdCamp.data.campaign.id));
    assert.ok(campaignList.data.campaigns.every((campaign: any) => campaign.record_source !== "demo_seed"));
    const campId = createdCamp.data.campaign.id;

    const foreignDeleteCamp = await api(`/api/v2/campaigns/${campId}`, { method: "DELETE" }, ownerB);
    assert.equal(foreignDeleteCamp.status, 403);

    // 4. Approval queue submit -> approve -> queue-only ScheduledPost invariant
    const queuedDraft = await api("/api/v2/approval-queue", {
      method: "POST",
      body: JSON.stringify({
        product_name: "Vitamin C Serum Pro",
        marketplace: "shopee",
        target_platforms: ["tiktok", "instagram"],
        caption: "รีวิวเซรั่มวิตามินซี #ปักตะกร้า",
      }),
    });
    assert.equal(queuedDraft.status, 201);
    const draftId = queuedDraft.data.item.id;

    const approved = await api(`/api/v2/approval-queue/${draftId}/approve`, { method: "POST" });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.item.approval_status, "approved");
    assert.equal(approved.data.queued_posts.length, 2);
    for (const post of ctx.scheduledPosts) {
      assert.equal(post.status, "queued");
      assert.equal(post.published_url, undefined);
    }

    // 5. Analytics & Ops endpoints reflect live counts
    const analytics = await api("/api/analytics/performance?range=30d");
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.data_status, "unavailable");
    assert.equal(analytics.data.data_quality.code, "NO_VERIFIED_ANALYTICS_SOURCE");
    assert.equal(analytics.data.data_quality.demo_data_included, false);
    assert.equal(analytics.data.totals, null);
    assert.deepEqual(analytics.data.daily_trends, []);
    assert.deepEqual(analytics.data.platform_breakdown, []);
    assert.deepEqual(analytics.data.top_products, []);

    const ops = await api("/api/ops/status");
    assert.equal(ops.status, 200);
    assert.equal(ops.data.status, "ONLINE");
    assert.equal(ops.data.safety_mode.queue_only, true);

    // 6. Snapshot serialization & hydration round-trip
    assert.ok(ctx.getStateChangeCalls() > 0);
    const snapshot = ctx.handle.getV2StateSnapshot();
    assert.ok(Array.isArray(snapshot.products) && snapshot.products.some((p: any) => p.id === prodId));

    ctx.handle.hydrateV2StateSnapshot(null, { clearDefaultsWhenEmpty: true });
    const emptyOps = await api("/api/ops/status");
    assert.equal(emptyOps.data.counts.products, 0);

    ctx.handle.hydrateV2StateSnapshot(snapshot);
    const restoredOps = await api("/api/ops/status");
    assert.ok(restoredOps.data.counts.products > 0);
  } finally {
    await ctx.close();
  }
});
